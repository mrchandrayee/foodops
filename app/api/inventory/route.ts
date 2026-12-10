import {NextRequest,NextResponse} from "next/server";
import {randomUUID} from "node:crypto";
import {z} from "zod";
import {db} from "@/lib/db";
import {getCurrentUser} from "@/lib/auth";
import {inventoryItemInput,stockMovementInput,applyInventoryMovement,inventoryValuation} from "@/lib/engines/inventory";
export const runtime="nodejs";
const fail=(message:string,status=400)=>NextResponse.json({error:message},{status});
export async function GET(){
 const user=await getCurrentUser();if(!user)return fail("Authentication required",401);
 const items=db.prepare("SELECT id,sku,name,category,unit,reorder_level as reorderLevel,current_quantity as currentQuantity,average_unit_cost as averageUnitCost,created_at as createdAt,updated_at as updatedAt FROM inventory_items WHERE user_id=? ORDER BY name").all(user.id) as any[];
 const movements=db.prepare("SELECT m.id,m.item_id as itemId,i.name as itemName,m.movement_type as type,m.quantity,m.unit_cost as unitCost,m.quantity_after as quantityAfter,m.value,m.reference,m.batch_code as batchCode,m.expiry_date as expiryDate,m.notes,m.created_at as createdAt FROM inventory_movements m JOIN inventory_items i ON i.id=m.item_id WHERE m.user_id=? ORDER BY m.created_at DESC LIMIT 200").all(user.id);
 const batches=db.prepare("SELECT b.id,b.item_id as itemId,i.name as itemName,i.unit,b.batch_code as batchCode,b.received_date as receivedDate,b.expiry_date as expiryDate,b.received_quantity as receivedQuantity,b.remaining_quantity as remainingQuantity,b.unit_cost as unitCost,b.source_reference as sourceReference FROM inventory_batches b JOIN inventory_items i ON i.id=b.item_id WHERE b.user_id=? AND b.remaining_quantity>0 ORDER BY CASE WHEN b.expiry_date IS NULL THEN 1 ELSE 0 END,b.expiry_date,b.received_date").all(user.id) as any[];
 const today=new Date().toISOString().slice(0,10),expiryLimit=new Date(Date.now()+30*86400000).toISOString().slice(0,10);
 const summary={itemCount:items.length,totalStockValue:items.reduce((s,i)=>s+inventoryValuation(i.currentQuantity,i.averageUnitCost).stockValue,0),lowStock:items.filter(i=>i.currentQuantity<=i.reorderLevel).length,expiringBatches:batches.filter(b=>b.expiryDate&&b.expiryDate>=today&&b.expiryDate<=expiryLimit).length,expiredBatchQuantity:batches.filter(b=>b.expiryDate&&b.expiryDate<today).reduce((s,b)=>s+b.remainingQuantity,0),trackedBatchQuantity:batches.reduce((s,b)=>s+b.remainingQuantity,0)};
 return NextResponse.json({items,movements,batches,summary});
}
const itemAction=z.object({action:z.literal("item"),data:inventoryItemInput});
const movementAction=z.object({action:z.literal("movement"),data:stockMovementInput});
export async function POST(req:NextRequest){
 const user=await getCurrentUser();if(!user)return fail("Authentication required",401);
 let raw:unknown;try{raw=await req.json()}catch{return fail("Invalid JSON body");}
 const item=itemAction.safeParse(raw);
 if(item.success){
  const d=item.data.data,id=randomUUID();
  try{
   const create=db.transaction(()=>{
    db.prepare("INSERT INTO inventory_items(id,user_id,sku,name,category,unit,reorder_level,current_quantity,average_unit_cost) VALUES(?,?,?,?,?,?,?,?,?)")
     .run(id,user.id,d.sku,d.name,d.category,d.unit,d.reorderLevel,d.openingQuantity,d.openingUnitCost);
    if(d.openingQuantity>0)db.prepare("INSERT INTO inventory_movements(id,user_id,item_id,movement_type,quantity,unit_cost,quantity_after,value,reference,notes) VALUES(?,?,?,?,?,?,?,?,?,?)")
     .run(randomUUID(),user.id,id,"receipt",d.openingQuantity,d.openingUnitCost,d.openingQuantity,d.openingQuantity*d.openingUnitCost,"OPENING","Opening stock balance");
    if(d.openingQuantity>0)db.prepare("INSERT INTO inventory_batches(id,user_id,item_id,received_date,received_quantity,remaining_quantity,unit_cost,source_reference) VALUES(?,?,?,date('now'),?,?,?,?)").run(randomUUID(),user.id,id,d.openingQuantity,d.openingQuantity,d.openingUnitCost,"OPENING");
   });create();
   return NextResponse.json({id},{status:201});
  }catch(e){return fail(e instanceof Error&&e.message.includes("UNIQUE")?"SKU already exists in your workspace.":"Could not create inventory item.",409);}
 }
 const movement=movementAction.safeParse(raw);
 if(!movement.success)return fail("Invalid inventory action or input.");
 const d=movement.data.data;
 try{
  const id=randomUUID();
  const result=db.transaction(()=>{
   const row=db.prepare("SELECT current_quantity as quantity,average_unit_cost as averageCost FROM inventory_items WHERE id=? AND user_id=?").get(d.itemId,user.id) as {quantity:number;averageCost:number}|undefined;
   if(!row)throw new Error("Inventory item not found.");
   const next=applyInventoryMovement(row.quantity,row.averageCost,d);
   const unitCost=d.type==="receipt"||d.type==="adjustment"?(d.unitCost??row.averageCost):row.averageCost;
   db.prepare("UPDATE inventory_items SET current_quantity=?,average_unit_cost=?,updated_at=CURRENT_TIMESTAMP WHERE id=? AND user_id=?").run(next.nextQty,next.nextAverageCost,d.itemId,user.id);
   db.prepare("INSERT INTO inventory_movements(id,user_id,item_id,movement_type,quantity,unit_cost,quantity_after,value,reference,batch_code,expiry_date,notes) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)")
    .run(id,user.id,d.itemId,d.type,d.quantity,unitCost,next.nextQty,next.movementValue,d.reference??null,d.batchCode??null,d.expiryDate??null,d.notes??null);
   if(d.type==="receipt")db.prepare("INSERT INTO inventory_batches(id,user_id,item_id,batch_code,received_date,expiry_date,received_quantity,remaining_quantity,unit_cost,source_reference) VALUES(?,?,?,?,date('now'),?,?,?,?,?)").run(randomUUID(),user.id,d.itemId,d.batchCode??null,d.expiryDate??null,d.quantity,d.quantity,unitCost,d.reference??null);
   return {id,...next};
  });
  return NextResponse.json(result,{status:201});
 }catch(e){return fail(e instanceof Error?e.message:"Could not post stock movement.",e instanceof Error&&e.message==="Inventory item not found."?404:400);}
}
