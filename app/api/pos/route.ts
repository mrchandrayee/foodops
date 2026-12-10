import {NextRequest,NextResponse} from "next/server";
import {randomUUID} from "node:crypto";
import {db} from "@/lib/db";
import {getCurrentUser} from "@/lib/auth";
import {menuItemInput,recipeInput,posOrderInput,paymentInput,voidOrderInput,calculateOrderLines,aggregateRecipeDepletion} from "@/lib/engines/pos";
import {allocateFefo} from "@/lib/engines/batches";
export const runtime="nodejs";
const fail=(message:string,status=400)=>NextResponse.json({error:message},{status});

export async function GET(){
 const user=await getCurrentUser();if(!user)return fail("Authentication required",401);
 const menu=db.prepare("SELECT id,sku,name,description,price,active,created_at as createdAt FROM menu_items WHERE user_id=? ORDER BY name").all(user.id);
 const recipes=db.prepare(`SELECT r.id,r.menu_item_id as menuItemId,r.version,r.yield_quantity as yieldQuantity,r.instructions,
 l.item_id as itemId,i.name as ingredientName,i.unit,l.quantity
 FROM recipes r JOIN recipe_lines l ON l.recipe_id=r.id JOIN inventory_items i ON i.id=l.item_id
 WHERE r.user_id=? AND r.active=1 ORDER BY r.created_at DESC`).all(user.id);
 const orders=db.prepare(`SELECT o.id,o.order_number as orderNumber,o.channel,o.status,o.payment_status as paymentStatus,o.subtotal,o.created_at as createdAt,
 k.id as ticketId,k.status as kitchenStatus FROM sales_orders o LEFT JOIN kitchen_tickets k ON k.order_id=o.id
 WHERE o.user_id=? ORDER BY o.created_at DESC LIMIT 100`).all(user.id);
 return NextResponse.json({menu,recipes,orders});
}

export async function POST(req:NextRequest){
 const user=await getCurrentUser();if(!user)return fail("Authentication required",401);
 let raw:any;try{raw=await req.json()}catch{return fail("Invalid JSON body");}
 if(raw?.action==="menu-item"){
  const p=menuItemInput.safeParse(raw.data);if(!p.success)return fail(p.error.issues[0]?.message||"Invalid menu item");
  const d=p.data,id=randomUUID();
  try{db.prepare("INSERT INTO menu_items(id,user_id,sku,name,description,price) VALUES(?,?,?,?,?,?)").run(id,user.id,d.sku,d.name,d.description??null,d.price);return NextResponse.json({id},{status:201});}
  catch(e){return fail(e instanceof Error&&e.message.includes("UNIQUE")?"Menu SKU already exists.":"Could not create menu item.",409);}
 }
 if(raw?.action==="recipe"){
  const p=recipeInput.safeParse(raw.data);if(!p.success)return fail(p.error.issues[0]?.message||"Invalid recipe");
  const d=p.data,id=randomUUID();
  try{db.transaction(()=>{
   if(!db.prepare("SELECT id FROM menu_items WHERE id=? AND user_id=?").get(d.menuItemId,user.id))throw new Error("Menu item not found.");
   for(const line of d.lines)if(!db.prepare("SELECT id FROM inventory_items WHERE id=? AND user_id=?").get(line.itemId,user.id))throw new Error("Ingredient not found in this workspace.");
   const versionRow=db.prepare("SELECT COALESCE(MAX(version),0)+1 as version FROM recipes WHERE user_id=? AND menu_item_id=?").get(user.id,d.menuItemId) as {version:number};
   db.prepare("UPDATE recipes SET active=0 WHERE user_id=? AND menu_item_id=?").run(user.id,d.menuItemId);
   db.prepare("INSERT INTO recipes(id,user_id,menu_item_id,version,yield_quantity,instructions) VALUES(?,?,?,?,?,?)").run(id,user.id,d.menuItemId,versionRow.version,d.yieldQuantity,d.instructions??null);
   const insert=db.prepare("INSERT INTO recipe_lines(id,recipe_id,item_id,quantity) VALUES(?,?,?,?)");
   for(const line of d.lines)insert.run(randomUUID(),id,line.itemId,line.quantity);
  })();return NextResponse.json({id},{status:201});}
  catch(e){return fail(e instanceof Error?e.message:"Could not save recipe.",409);}
 }
 if(raw?.action==="order"){
  const p=posOrderInput.safeParse(raw.data);if(!p.success)return fail(p.error.issues[0]?.message||"Invalid POS order");
  const d=p.data,id=randomUUID(),ticketId=randomUUID();
  try{
   const result=db.transaction(()=>{
    const menu=[...new Set(d.lines.map(x=>x.menuItemId))].map(menuItemId=>db.prepare("SELECT id,name,price FROM menu_items WHERE id=? AND user_id=? AND active=1").get(menuItemId,user.id) as any).filter(Boolean);
    if(menu.length!==new Set(d.lines.map(x=>x.menuItemId)).size)throw new Error("One or more menu items are inactive or unavailable.");
    const orderLines=calculateOrderLines(d.lines,menu);
    const recipeRows=db.prepare(`SELECT r.menu_item_id as menuItemId,r.yield_quantity as yieldQuantity,l.item_id as itemId,l.quantity
      FROM recipes r JOIN recipe_lines l ON l.recipe_id=r.id JOIN menu_items m ON m.id=r.menu_item_id
      WHERE r.user_id=? AND r.active=1 AND m.active=1`).all(user.id) as any[];
    const depletion=aggregateRecipeDepletion(d.lines,recipeRows);
    const stockRows=depletion.map(x=>{
      const row=db.prepare("SELECT current_quantity as quantity,average_unit_cost as averageCost FROM inventory_items WHERE id=? AND user_id=?").get(x.itemId,user.id) as any;
      if(!row)throw new Error("Recipe ingredient not found.");
      if(x.quantity>row.quantity+1e-8)throw new Error("Insufficient ingredient stock. Order not confirmed.");
      return {...x,row};
    });
    const subtotal=orderLines.reduce((s,x)=>s+x.lineTotal,0);
    db.prepare("INSERT INTO pos_audit_events(id,user_id,order_id,event_type,metadata) VALUES(?,?,?, ?,?)").run(randomUUID(),user.id,id,"order_confirmed",JSON.stringify({channel:d.channel,lines:orderLines.length,subtotal}));
    db.prepare("INSERT INTO sales_orders(id,user_id,order_number,channel,status,payment_status,subtotal,notes) VALUES(?,?,?,?,'confirmed','pending',?,?)").run(id,user.id,d.orderNumber,d.channel,subtotal,d.notes??null);
    const insertLine=db.prepare("INSERT INTO sales_order_lines(id,order_id,menu_item_id,item_name,quantity,unit_price,line_total) VALUES(?,?,?,?,?,?,?)");
    for(const line of orderLines)insertLine.run(randomUUID(),id,line.menuItemId,line.itemName,line.quantity,line.unitPrice,line.lineTotal);
    for(const {itemId,quantity,row} of stockRows){
      const rawBatches=db.prepare("SELECT id,batch_code as batchCode,expiry_date as expiryDate,received_date as receivedDate,remaining_quantity as remainingQuantity,unit_cost as unitCost FROM inventory_batches WHERE user_id=? AND item_id=? AND remaining_quantity>0 ORDER BY CASE WHEN expiry_date IS NULL THEN 1 ELSE 0 END,expiry_date,received_date,id").all(user.id,itemId) as Array<{id:string;batchCode:string|null;expiryDate:string|null;receivedDate:string;remainingQuantity:number;unitCost:number}>;
      let trackedCapacity=row.quantity;
      const batches=rawBatches.map(batch=>{const usable=Math.min(batch.remainingQuantity,Math.max(0,trackedCapacity));trackedCapacity-=usable;return {...batch,remainingQuantity:usable};}).filter(batch=>batch.remainingQuantity>0);
      const trackedTotal=batches.reduce((sum,batch)=>sum+batch.remainingQuantity,0);
      const untracked=Math.max(0,row.quantity-trackedTotal);
      const allocations=allocateFefo(quantity,batches,untracked,row.averageCost,new Date().toISOString().slice(0,10));
      let quantityAfter=row.quantity;
      for(const allocation of allocations){
       quantityAfter=Math.round((quantityAfter-allocation.quantity+Number.EPSILON)*10000)/10000;
       if(allocation.batchId)db.prepare("UPDATE inventory_batches SET remaining_quantity=remaining_quantity-? WHERE id=? AND user_id=?").run(allocation.quantity,allocation.batchId,user.id);
       db.prepare("INSERT INTO inventory_movements(id,user_id,item_id,movement_type,quantity,unit_cost,quantity_after,value,reference,batch_code,expiry_date,notes) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)").run(randomUUID(),user.id,itemId,"issue",allocation.quantity,allocation.unitCost,quantityAfter,allocation.quantity*allocation.unitCost,d.orderNumber,allocation.batchCode,allocation.expiryDate,allocation.batchId?"POS recipe consumption (FEFO)":"POS recipe consumption (legacy unbatched stock)");
       db.prepare("INSERT INTO sales_order_stock_allocations(id,user_id,order_id,item_id,batch_id,quantity,unit_cost) VALUES(?,?,?,?,?,?,?)").run(randomUUID(),user.id,id,itemId,allocation.batchId,allocation.quantity,allocation.unitCost);
      }
      db.prepare("UPDATE inventory_items SET current_quantity=?,updated_at=CURRENT_TIMESTAMP WHERE id=? AND user_id=?").run(quantityAfter,itemId,user.id);
    }
    db.prepare("INSERT INTO kitchen_tickets(id,order_id,status) VALUES(?,?,'queued')").run(ticketId,id);
    return {id,ticketId,orderNumber:d.orderNumber,subtotal,status:"confirmed",kitchenStatus:"queued",depleted:depletion};
   });
   return NextResponse.json(result,{status:201});
  }catch(e){return fail(e instanceof Error?e.message:"Could not confirm POS order.",409);}
 }
 if(raw?.action==="kitchen-status"){
  const id=typeof raw.id==="string"?raw.id:"",next=raw.status;
  if(!["preparing","ready","served"].includes(next))return fail("Invalid kitchen status.");
  try{
   const result=db.transaction(()=>{
    const ticket=db.prepare("SELECT k.status,o.id as orderId FROM kitchen_tickets k JOIN sales_orders o ON o.id=k.order_id WHERE k.id=? AND o.user_id=?").get(id,user.id) as any;
    if(!ticket)throw new Error("Kitchen ticket not found.");
    const allowed:Record<string,string>={queued:"preparing",preparing:"ready",ready:"served"};
    if(allowed[ticket.status]!==next)throw new Error("Invalid kitchen transition.");
    const timeColumn=next==="preparing"?"started_at":next==="ready"?"ready_at":"completed_at";
    db.prepare(`UPDATE kitchen_tickets SET status=?,${timeColumn}=CURRENT_TIMESTAMP,updated_at=CURRENT_TIMESTAMP WHERE id=?`).run(next,id);
    if(next==="served")db.prepare("UPDATE sales_orders SET status='served',updated_at=CURRENT_TIMESTAMP WHERE id=?").run(ticket.orderId);
    return {id,status:next};
   })();return NextResponse.json(result);
  }catch(e){return fail(e instanceof Error?e.message:"Could not update kitchen ticket.",409);}
 }
 if(raw?.action==="payment"){
  const id=typeof raw.id==="string"?raw.id:"";
  const result=db.prepare("UPDATE sales_orders SET payment_status='paid',updated_at=CURRENT_TIMESTAMP WHERE id=? AND user_id=? AND payment_status='pending' AND status IN ('confirmed','served')").run(id,user.id);
  return result.changes?NextResponse.json({ok:true,paymentStatus:"paid"}):fail("Order not found or payment is already settled.",409);
 }
 return fail("Unknown POS action.");
}
