import {NextRequest,NextResponse} from "next/server";
import {randomUUID} from "node:crypto";
import {z} from "zod";
import {db} from "@/lib/db";
import {getCurrentUser,canAccessArea} from "@/lib/auth";
import {inventoryItemInput,stockMovementInput,applyInventoryMovement,inventoryValuation} from "@/lib/engines/inventory";
import {allocateFefo} from "@/lib/engines/batches";
import {calculateConsumption,calculateFifoValuation,calculateStockAging,classifyInventoryABC,calculateStockVariance,calculateReorderPlan} from "@/lib/engines/inventory-reports";
export const runtime="nodejs";
const fail=(message:string,status=400)=>NextResponse.json({error:message},{status});
export async function GET(req:NextRequest){
 const user=await getCurrentUser();if(!user)return fail("Authentication required",401);
 if(!canAccessArea(user,"inventory",false))return NextResponse.json({error:"Your workspace role does not have read access to inventory."},{status:403});
 const items=db.prepare("SELECT id,sku,name,category,unit,reorder_level as reorderLevel,current_quantity as currentQuantity,average_unit_cost as averageUnitCost,created_at as createdAt,updated_at as updatedAt FROM inventory_items WHERE user_id=? AND outlet_id=? ORDER BY name").all(user.id,user.outletId) as any[];
 const movements=db.prepare("SELECT m.id,m.item_id as itemId,i.name as itemName,m.movement_type as type,m.quantity,m.unit_cost as unitCost,m.quantity_after as quantityAfter,m.value,m.reference,m.batch_code as batchCode,m.expiry_date as expiryDate,m.notes,m.created_at as createdAt FROM inventory_movements m JOIN inventory_items i ON i.id=m.item_id WHERE m.user_id=? AND m.outlet_id=? ORDER BY m.created_at DESC LIMIT 200").all(user.id,user.outletId);
 const batches=db.prepare("SELECT b.id,b.item_id as itemId,i.name as itemName,i.unit,b.batch_code as batchCode,b.received_date as receivedDate,b.expiry_date as expiryDate,b.received_quantity as receivedQuantity,b.remaining_quantity as remainingQuantity,b.unit_cost as unitCost,b.source_reference as sourceReference FROM inventory_batches b JOIN inventory_items i ON i.id=b.item_id WHERE b.user_id=? AND b.outlet_id=? AND b.remaining_quantity>0 ORDER BY CASE WHEN b.expiry_date IS NULL THEN 1 ELSE 0 END,b.expiry_date,b.received_date").all(user.id,user.outletId) as any[];
 const today=new Date().toISOString().slice(0,10),expiryLimit=new Date(Date.now()+30*86400000).toISOString().slice(0,10);
 const summary={itemCount:items.length,totalStockValue:items.reduce((s,i)=>s+inventoryValuation(i.currentQuantity,i.averageUnitCost).stockValue,0),lowStock:items.filter(i=>i.currentQuantity<=i.reorderLevel).length,expiringBatches:batches.filter(b=>b.expiryDate&&b.expiryDate>=today&&b.expiryDate<=expiryLimit).length,expiredBatchQuantity:batches.filter(b=>b.expiryDate&&b.expiryDate<today).reduce((s,b)=>s+b.remainingQuantity,0),trackedBatchQuantity:batches.reduce((s,b)=>s+b.remainingQuantity,0)};
 const from=req.nextUrl.searchParams.get("from")||new Date(Date.now()-30*86400000).toISOString().slice(0,10),to=req.nextUrl.searchParams.get("to")||today;
 const allMovements=db.prepare("SELECT item_id as itemId,movement_type as type,quantity,unit_cost as unitCost,created_at as createdAt FROM inventory_movements WHERE user_id=? AND outlet_id=? AND date(created_at) BETWEEN ? AND ? ORDER BY created_at").all(user.id,user.outletId,from,to) as Array<{itemId:string;type:string;quantity:number;unitCost:number;createdAt:string}>;
 const consumptionByItem=new Map<string,ReturnType<typeof calculateConsumption>>();
 for(const item of items)consumptionByItem.set(item.id,calculateConsumption(allMovements.filter(m=>m.itemId===item.id)));
 const lastMoves=db.prepare("SELECT item_id as itemId,MAX(created_at) as lastMovementAt FROM inventory_movements WHERE user_id=? AND outlet_id=? GROUP BY item_id").all(user.id,user.outletId) as Array<{itemId:string;lastMovementAt:string}>;
 const lastByItem=new Map(lastMoves.map(x=>[x.itemId,x.lastMovementAt]));
 const fifoByItem=new Map<string,ReturnType<typeof calculateFifoValuation>>();
 for(const item of items){const layers=db.prepare("SELECT id,received_date as receivedDate,expiry_date as expiryDate,received_quantity as receivedQuantity,remaining_quantity as remainingQuantity,unit_cost as unitCost FROM inventory_batches WHERE user_id=? AND outlet_id=? AND item_id=? AND remaining_quantity>0").all(user.id,user.outletId,item.id) as any[];const tracked=layers.reduce((s,x)=>s+x.remainingQuantity,0),untracked=Math.max(0,item.currentQuantity-tracked);const fifo=calculateFifoValuation(layers);fifo.quantity+=untracked;fifo.stockValue+=untracked*item.averageUnitCost;fifo.fifoUnitCost=fifo.quantity?fifo.stockValue/fifo.quantity:0;fifoByItem.set(item.id,fifo);}
 const abc=classifyInventoryABC(items.map(i=>({id:i.id,name:i.name,quantity:i.currentQuantity,unitCost:i.averageUnitCost})));
 const aging=calculateStockAging(batches.map(b=>({id:b.id,receivedDate:b.receivedDate,expiryDate:b.expiryDate,receivedQuantity:b.receivedQuantity,remainingQuantity:b.remainingQuantity,unitCost:b.unitCost})),today);
 const reportItems=items.map(i=>({...i,stockValue:i.currentQuantity*i.averageUnitCost,lastMovementAt:lastByItem.get(i.id)||null,consumption:consumptionByItem.get(i.id),fifoValuation:fifoByItem.get(i.id),abc:abc.find(x=>x.id===i.id)?.class||"C"}));
 const reorderSuggestions=items.filter(i=>i.currentQuantity<=i.reorderLevel).map(i=>({itemId:i.id,name:i.name,unit:i.unit,currentStock:i.currentQuantity,reorderLevel:i.reorderLevel,suggestedOrderQuantity:Math.max(0,i.reorderLevel-i.currentQuantity)}));
 const vendorPurchases=db.prepare("SELECT gr.received_date as receivedDate,gr.grn_number as grnNumber,gr.invoice_number as invoiceNumber,s.name as vendorName,i.name as itemName,i.sku,grl.received_qty as quantity,grl.unit_cost as unitCost,grl.line_total as lineTotal,grl.batch_code as batchCode,grl.expiry_date as expiryDate FROM goods_receipt_lines grl JOIN goods_receipts gr ON gr.id=grl.grn_id JOIN purchase_orders po ON po.id=gr.po_id JOIN suppliers s ON s.id=po.supplier_id JOIN inventory_items i ON i.id=grl.item_id WHERE gr.user_id=? AND gr.outlet_id=? AND gr.received_date BETWEEN ? AND ? ORDER BY gr.received_date DESC,gr.created_at DESC LIMIT 500").all(user.id,user.outletId,from,to);

 const summaryExtended={...summary,totalOpeningStock:items.reduce((s,i)=>s+i.currentQuantity,0),totalStockIn:allMovements.filter(m=>m.type==="receipt").reduce((s,m)=>s+m.quantity,0),totalStockOut:allMovements.filter(m=>m.type==="issue").reduce((s,m)=>s+m.quantity,0),totalWaste:allMovements.filter(m=>m.type==="waste").reduce((s,m)=>s+m.quantity,0),totalWasteValue:allMovements.filter(m=>m.type==="waste").reduce((s,m)=>s+m.quantity*m.unitCost,0),expiredBatches:batches.filter(b=>b.expiryDate&&b.expiryDate<today).length};
 return NextResponse.json({items:reportItems,movements,batches,summary:summaryExtended,reports:{from,to,vendorPurchases,reorderSuggestions,abc,aging,consumption:items.map(i=>({itemId:i.id,name:i.name,unit:i.unit,...consumptionByItem.get(i.id)})),fifo:Array.from(fifoByItem.entries()).map(([itemId,value])=>({itemId,...value})),deadStock:reportItems.filter(i=>i.currentQuantity>0&&(!i.lastMovementAt||Date.now()-new Date(i.lastMovementAt+"Z").getTime()>30*86400000)),lowStock:reportItems.filter(i=>i.currentQuantity<=i.reorderLevel),stockValueByItem:reportItems.map(i=>({itemId:i.id,name:i.name,quantity:i.currentQuantity,unit:i.unit,stockValue:i.stockValue}))}});
}
const itemAction=z.object({action:z.literal("item"),data:inventoryItemInput});
const movementAction=z.object({action:z.literal("movement"),data:stockMovementInput});
export async function POST(req:NextRequest){
 const user=await getCurrentUser();if(!user)return fail("Authentication required",401);
 if(!canAccessArea(user,"inventory",true))return NextResponse.json({error:"Your workspace role does not have write access to inventory."},{status:403});
 let raw:unknown;try{raw=await req.json()}catch{return fail("Invalid JSON body");}
 const item=itemAction.safeParse(raw);
 if(item.success){
  const d=item.data.data,id=randomUUID();
  try{
   const create=db.transaction(()=>{
    db.prepare("INSERT INTO inventory_items(id,user_id,outlet_id,sku,name,category,unit,reorder_level,current_quantity,average_unit_cost) VALUES(?,?,?,?,?,?,?,?,?,?)")
     .run(id,user.id,user.outletId,d.sku,d.name,d.category,d.unit,d.reorderLevel,d.openingQuantity,d.openingUnitCost);
    if(d.openingQuantity>0)db.prepare("INSERT INTO inventory_movements(id,user_id,outlet_id,item_id,movement_type,quantity,unit_cost,quantity_after,value,reference,notes) VALUES(?,?,?,?,?,?,?,?,?,?,?)")
     .run(randomUUID(),user.id,user.outletId,id,"receipt",d.openingQuantity,d.openingUnitCost,d.openingQuantity,d.openingQuantity*d.openingUnitCost,"OPENING","Opening stock balance");
    if(d.openingQuantity>0)db.prepare("INSERT INTO inventory_batches(id,user_id,outlet_id,item_id,received_date,received_quantity,remaining_quantity,unit_cost,source_reference) VALUES(?,?,?,?,date('now'),?,?,?,?)").run(randomUUID(),user.id,user.outletId,id,d.openingQuantity,d.openingQuantity,d.openingUnitCost,"OPENING");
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
   const row=db.prepare("SELECT current_quantity as quantity,average_unit_cost as averageCost FROM inventory_items WHERE id=? AND user_id=? AND outlet_id=?").get(d.itemId,user.id,user.outletId) as {quantity:number;averageCost:number}|undefined;
   if(!row)throw new Error("Inventory item not found.");
   const next=applyInventoryMovement(row.quantity,row.averageCost,d);
   const unitCost=d.type==="receipt"||d.type==="adjustment"?(d.unitCost??row.averageCost):row.averageCost;
   const batches=db.prepare("SELECT id,batch_code as batchCode,expiry_date as expiryDate,received_date as receivedDate,remaining_quantity as remainingQuantity,unit_cost as unitCost FROM inventory_batches WHERE user_id=? AND outlet_id=? AND item_id=? AND remaining_quantity>0 ORDER BY CASE WHEN expiry_date IS NULL THEN 1 ELSE 0 END,expiry_date,received_date,id").all(user.id,user.outletId,d.itemId) as Array<{id:string;batchCode:string|null;expiryDate:string|null;receivedDate:string;remainingQuantity:number;unitCost:number}>;
   let capacity=row.quantity;
   const tracked=batches.map(batch=>{const remaining=Math.min(batch.remainingQuantity,Math.max(0,capacity));capacity-=remaining;return {...batch,remainingQuantity:remaining};}).filter(batch=>batch.remainingQuantity>0);
   const trackedTotal=tracked.reduce((sum,batch)=>sum+batch.remainingQuantity,0);
   const untracked=Math.max(0,row.quantity-trackedTotal);
   if(d.type==="receipt"){
    db.prepare("INSERT INTO inventory_batches(id,user_id,outlet_id,item_id,batch_code,received_date,expiry_date,received_quantity,remaining_quantity,unit_cost,source_reference) VALUES(?,?,?,?,?,date('now'),?,?,?,?,?)").run(randomUUID(),user.id,user.outletId,d.itemId,d.batchCode??null,d.expiryDate??null,d.quantity,d.quantity,unitCost,d.reference??null);
   }else if(d.type==="issue"||d.type==="waste"){
    const allocations=allocateFefo(d.quantity,tracked,untracked,row.averageCost,d.type==="waste"?"9999-12-31":new Date().toISOString().slice(0,10));
    let quantityAfter=row.quantity;
    for(const allocation of allocations){
     quantityAfter=Math.round((quantityAfter-allocation.quantity+Number.EPSILON)*10000)/10000;
     if(allocation.batchId)db.prepare("UPDATE inventory_batches SET remaining_quantity=remaining_quantity-? WHERE id=? AND user_id=? AND outlet_id=?").run(allocation.quantity,allocation.batchId,user.id,user.outletId);
     db.prepare("INSERT INTO inventory_movements(id,user_id,outlet_id,item_id,movement_type,quantity,unit_cost,quantity_after,value,reference,batch_code,expiry_date,notes) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)").run(randomUUID(),user.id,user.outletId,d.itemId,d.type,allocation.quantity,allocation.unitCost,quantityAfter,allocation.quantity*allocation.unitCost,d.reference??null,allocation.batchCode,allocation.expiryDate,d.notes??(d.type==="waste"?"Stock waste":"Stock issue"));
    }
   }else if(d.quantity<row.quantity){
    const allocations=allocateFefo(row.quantity-d.quantity,tracked,untracked,row.averageCost,"9999-12-31");
    for(const allocation of allocations)if(allocation.batchId)db.prepare("UPDATE inventory_batches SET remaining_quantity=remaining_quantity-? WHERE id=? AND user_id=? AND outlet_id=?").run(allocation.quantity,allocation.batchId,user.id,user.outletId);
   }else if(d.quantity>row.quantity){
    const added=d.quantity-row.quantity;
    db.prepare("INSERT INTO inventory_batches(id,user_id,outlet_id,item_id,batch_code,received_date,expiry_date,received_quantity,remaining_quantity,unit_cost,source_reference) VALUES(?,?,?,?,?,date('now'),?,?,?,?,?)").run(randomUUID(),user.id,user.outletId,d.itemId,d.batchCode??null,d.expiryDate??null,added,added,unitCost,d.reference??"STOCK_ADJUSTMENT");
   }
   db.prepare("UPDATE inventory_items SET current_quantity=?,average_unit_cost=?,updated_at=CURRENT_TIMESTAMP WHERE id=? AND user_id=? AND outlet_id=?").run(next.nextQty,next.nextAverageCost,d.itemId,user.id,user.outletId);
   if(d.type==="receipt"||d.type==="adjustment")db.prepare("INSERT INTO inventory_movements(id,user_id,outlet_id,item_id,movement_type,quantity,unit_cost,quantity_after,value,reference,batch_code,expiry_date,notes) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)").run(id,user.id,user.outletId,d.itemId,d.type,d.quantity,unitCost,next.nextQty,next.movementValue,d.reference??null,d.batchCode??null,d.expiryDate??null,d.notes??null);
   return {id,...next};
  });
  return NextResponse.json(result,{status:201});
 }catch(e){return fail(e instanceof Error?e.message:"Could not post stock movement.",e instanceof Error&&e.message==="Inventory item not found."?404:400);}
}
