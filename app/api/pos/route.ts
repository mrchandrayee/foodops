import {NextRequest,NextResponse} from "next/server";
import {randomUUID} from "node:crypto";
import {db} from "@/lib/db";
import {getCurrentUser,canAccessArea} from "@/lib/auth";
import {menuItemInput,recipeInput,posOrderInput,paymentInput,refundInput,voidOrderInput,calculateOrderLines,aggregateRecipeDepletion} from "@/lib/engines/pos";
import {allocateFefo} from "@/lib/engines/batches";
export const runtime="nodejs";
const fail=(message:string,status=400)=>NextResponse.json({error:message},{status});

export async function GET(){
 const user=await getCurrentUser();if(!user)return fail("Authentication required",401);
 if(!canAccessArea(user,"pos",false))return NextResponse.json({error:"Your workspace role does not have read access to pos."},{status:403});
 const menu=db.prepare("SELECT id,sku,name,description,price,active,created_at as createdAt FROM menu_items WHERE user_id=? AND outlet_id=? ORDER BY name").all(user.id,user.outletId);
 const recipes=db.prepare(`SELECT r.id,r.menu_item_id as menuItemId,r.version,r.yield_quantity as yieldQuantity,r.instructions,
 l.item_id as itemId,i.name as ingredientName,i.unit,l.quantity
 FROM recipes r JOIN recipe_lines l ON l.recipe_id=r.id JOIN inventory_items i ON i.id=l.item_id
 WHERE r.user_id=? AND r.outlet_id=? AND i.outlet_id=? AND r.active=1 ORDER BY r.created_at DESC`).all(user.id,user.outletId,user.outletId);
 const orders=db.prepare(`SELECT o.id,o.order_number as orderNumber,o.channel,o.status,o.payment_status as paymentStatus,o.subtotal,o.created_at as createdAt,
 COALESCE((SELECT SUM(p.amount) FROM sales_payments p WHERE p.order_id=o.id AND p.user_id=o.user_id AND p.outlet_id=o.outlet_id AND p.status='captured'),0) as paidAmount,
 COALESCE((SELECT SUM(r.amount) FROM sales_refunds r WHERE r.order_id=o.id AND r.user_id=o.user_id AND r.outlet_id=o.outlet_id AND r.status='processed'),0) as refundedAmount,
 ROUND(COALESCE((SELECT SUM(p.amount) FROM sales_payments p WHERE p.order_id=o.id AND p.user_id=o.user_id AND p.outlet_id=o.outlet_id AND p.status='captured'),0)-COALESCE((SELECT SUM(r.amount) FROM sales_refunds r WHERE r.order_id=o.id AND r.user_id=o.user_id AND r.outlet_id=o.outlet_id AND r.status='processed'),0),2) as netPaid,
 ROUND(o.subtotal-COALESCE((SELECT SUM(p.amount) FROM sales_payments p WHERE p.order_id=o.id AND p.user_id=o.user_id AND p.outlet_id=o.outlet_id AND p.status='captured'),0),2) as balance,
 k.id as ticketId,k.status as kitchenStatus FROM sales_orders o LEFT JOIN kitchen_tickets k ON k.order_id=o.id
 WHERE o.user_id=? AND o.outlet_id=? ORDER BY o.created_at DESC LIMIT 100`).all(user.id,user.outletId);
 const payments=db.prepare("SELECT p.id,p.order_id as orderId,o.order_number as orderNumber,p.amount,p.method,p.reference,p.status,p.created_at as createdAt FROM sales_payments p JOIN sales_orders o ON o.id=p.order_id WHERE p.user_id=? AND p.outlet_id=? ORDER BY p.created_at DESC LIMIT 100").all(user.id,user.outletId);
 const auditEvents=db.prepare("SELECT a.id,a.order_id as orderId,o.order_number as orderNumber,a.event_type as eventType,a.reason,a.metadata,a.created_at as createdAt FROM pos_audit_events a JOIN sales_orders o ON o.id=a.order_id WHERE a.user_id=? AND a.outlet_id=? ORDER BY a.created_at DESC LIMIT 100").all(user.id,user.outletId);
 const refunds=db.prepare("SELECT r.id,r.order_id as orderId,o.order_number as orderNumber,r.amount,r.method,r.reference,r.reason,r.status,r.created_at as createdAt FROM sales_refunds r JOIN sales_orders o ON o.id=r.order_id WHERE r.user_id=? AND r.outlet_id=? ORDER BY r.created_at DESC LIMIT 100").all(user.id,user.outletId);
 return NextResponse.json({menu,recipes,orders,payments,refunds,auditEvents});
}

export async function POST(req:NextRequest){
 const user=await getCurrentUser();if(!user)return fail("Authentication required",401);
 if(!canAccessArea(user,"pos",true))return NextResponse.json({error:"Your workspace role does not have write access to pos."},{status:403});
 let raw:any;try{raw=await req.json()}catch{return fail("Invalid JSON body");}
 if(raw?.action==="menu-item"){
  const p=menuItemInput.safeParse(raw.data);if(!p.success)return fail(p.error.issues[0]?.message||"Invalid menu item");
  const d=p.data,id=randomUUID();
  try{db.prepare("INSERT INTO menu_items(id,user_id,outlet_id,sku,name,description,price) VALUES(?,?,?,?,?,?,?)").run(id,user.id,user.outletId,d.sku,d.name,d.description??null,d.price);return NextResponse.json({id},{status:201});}
  catch(e){return fail(e instanceof Error&&e.message.includes("UNIQUE")?"Menu SKU already exists.":"Could not create menu item.",409);}
 }
 if(raw?.action==="recipe"){
  const p=recipeInput.safeParse(raw.data);if(!p.success)return fail(p.error.issues[0]?.message||"Invalid recipe");
  const d=p.data,id=randomUUID();
  try{db.transaction(()=>{
   if(!db.prepare("SELECT id FROM menu_items WHERE id=? AND user_id=? AND outlet_id=?").get(d.menuItemId,user.id,user.outletId))throw new Error("Menu item not found.");
   for(const line of d.lines)if(!db.prepare("SELECT id FROM inventory_items WHERE id=? AND user_id=? AND outlet_id=?").get(line.itemId,user.id,user.outletId))throw new Error("Ingredient not found in this workspace.");
   const versionRow=db.prepare("SELECT COALESCE(MAX(version),0)+1 as version FROM recipes WHERE user_id=? AND outlet_id=? AND menu_item_id=?").get(user.id,user.outletId,d.menuItemId) as {version:number};
   db.prepare("UPDATE recipes SET active=0 WHERE user_id=? AND outlet_id=? AND menu_item_id=?").run(user.id,user.outletId,d.menuItemId);
   db.prepare("INSERT INTO recipes(id,user_id,outlet_id,menu_item_id,version,yield_quantity,instructions) VALUES(?,?,?,?,?,?,?)").run(id,user.id,user.outletId,d.menuItemId,versionRow.version,d.yieldQuantity,d.instructions??null);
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
    const menu=[...new Set(d.lines.map(x=>x.menuItemId))].map(menuItemId=>db.prepare("SELECT id,name,price FROM menu_items WHERE id=? AND user_id=? AND outlet_id=? AND active=1").get(menuItemId,user.id,user.outletId) as any).filter(Boolean);
    if(menu.length!==new Set(d.lines.map(x=>x.menuItemId)).size)throw new Error("One or more menu items are inactive or unavailable.");
    const orderLines=calculateOrderLines(d.lines,menu);
    const recipeRows=db.prepare(`SELECT r.menu_item_id as menuItemId,r.yield_quantity as yieldQuantity,l.item_id as itemId,l.quantity
      FROM recipes r JOIN recipe_lines l ON l.recipe_id=r.id JOIN menu_items m ON m.id=r.menu_item_id
      WHERE r.user_id=? AND r.outlet_id=? AND m.outlet_id=? AND r.active=1 AND m.active=1`).all(user.id,user.outletId,user.outletId) as any[];
    const depletion=aggregateRecipeDepletion(d.lines,recipeRows);
    const stockRows=depletion.map(x=>{
      const row=db.prepare("SELECT current_quantity as quantity,average_unit_cost as averageCost FROM inventory_items WHERE id=? AND user_id=? AND outlet_id=?").get(x.itemId,user.id,user.outletId) as any;
      if(!row)throw new Error("Recipe ingredient not found.");
      if(x.quantity>row.quantity+1e-8)throw new Error("Insufficient ingredient stock. Order not confirmed.");
      return {...x,row};
    });
    const subtotal=orderLines.reduce((s,x)=>s+x.lineTotal,0);
    db.prepare("INSERT INTO sales_orders(id,user_id,outlet_id,order_number,channel,status,payment_status,subtotal,notes) VALUES(?,?,?,?,?,'confirmed','pending',?,?)").run(id,user.id,user.outletId,d.orderNumber,d.channel,subtotal,d.notes??null);
    const insertLine=db.prepare("INSERT INTO sales_order_lines(id,order_id,menu_item_id,item_name,quantity,unit_price,line_total) VALUES(?,?,?,?,?,?,?)");
    for(const line of orderLines)insertLine.run(randomUUID(),id,line.menuItemId,line.itemName,line.quantity,line.unitPrice,line.lineTotal);
    db.prepare("INSERT INTO pos_audit_events(id,user_id,outlet_id,order_id,event_type,metadata) VALUES(?,?,?,?,?,?)").run(randomUUID(),user.id,user.outletId,id,"order_confirmed",JSON.stringify({channel:d.channel,lines:orderLines.length,subtotal}));
    for(const {itemId,quantity,row} of stockRows){
      const rawBatches=db.prepare("SELECT id,batch_code as batchCode,expiry_date as expiryDate,received_date as receivedDate,remaining_quantity as remainingQuantity,unit_cost as unitCost FROM inventory_batches WHERE user_id=? AND outlet_id=? AND item_id=? AND remaining_quantity>0 ORDER BY CASE WHEN expiry_date IS NULL THEN 1 ELSE 0 END,expiry_date,received_date,id").all(user.id,user.outletId,itemId) as Array<{id:string;batchCode:string|null;expiryDate:string|null;receivedDate:string;remainingQuantity:number;unitCost:number}>;
      let trackedCapacity=row.quantity;
      const batches=rawBatches.map(batch=>{const usable=Math.min(batch.remainingQuantity,Math.max(0,trackedCapacity));trackedCapacity-=usable;return {...batch,remainingQuantity:usable};}).filter(batch=>batch.remainingQuantity>0);
      const trackedTotal=batches.reduce((sum,batch)=>sum+batch.remainingQuantity,0);
      const untracked=Math.max(0,row.quantity-trackedTotal);
      const allocations=allocateFefo(quantity,batches,untracked,row.averageCost,new Date().toISOString().slice(0,10));
      let quantityAfter=row.quantity;
      for(const allocation of allocations){
       quantityAfter=Math.round((quantityAfter-allocation.quantity+Number.EPSILON)*10000)/10000;
       if(allocation.batchId)db.prepare("UPDATE inventory_batches SET remaining_quantity=remaining_quantity-? WHERE id=? AND user_id=? AND outlet_id=?").run(allocation.quantity,allocation.batchId,user.id,user.outletId);
       db.prepare("INSERT INTO inventory_movements(id,user_id,outlet_id,item_id,movement_type,quantity,unit_cost,quantity_after,value,reference,batch_code,expiry_date,notes) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)").run(randomUUID(),user.id,user.outletId,itemId,"issue",allocation.quantity,allocation.unitCost,quantityAfter,allocation.quantity*allocation.unitCost,d.orderNumber,allocation.batchCode,allocation.expiryDate,allocation.batchId?"POS recipe consumption (FEFO)":"POS recipe consumption (legacy unbatched stock)");
       db.prepare("INSERT INTO sales_order_stock_allocations(id,user_id,outlet_id,order_id,item_id,batch_id,quantity,unit_cost) VALUES(?,?,?,?,?,?,?,?)").run(randomUUID(),user.id,user.outletId,id,itemId,allocation.batchId,allocation.quantity,allocation.unitCost);
      }
      db.prepare("UPDATE inventory_items SET current_quantity=?,updated_at=CURRENT_TIMESTAMP WHERE id=? AND user_id=? AND outlet_id=?").run(quantityAfter,itemId,user.id,user.outletId);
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
    const ticket=db.prepare("SELECT k.status,o.id as orderId FROM kitchen_tickets k JOIN sales_orders o ON o.id=k.order_id WHERE k.id=? AND o.user_id=? AND o.outlet_id=?").get(id,user.id,user.outletId) as any;
    if(!ticket)throw new Error("Kitchen ticket not found.");
    const allowed:Record<string,string>={queued:"preparing",preparing:"ready",ready:"served"};
    if(allowed[ticket.status]!==next)throw new Error("Invalid kitchen transition.");
    const timeColumn=next==="preparing"?"started_at":next==="ready"?"ready_at":"completed_at";
    db.prepare(`UPDATE kitchen_tickets SET status=?,${timeColumn}=CURRENT_TIMESTAMP,updated_at=CURRENT_TIMESTAMP WHERE id=? AND order_id IN (SELECT id FROM sales_orders WHERE user_id=? AND outlet_id=?)`).run(next,id,user.id,user.outletId);
    if(next==="served")db.prepare("UPDATE sales_orders SET status='served',updated_at=CURRENT_TIMESTAMP WHERE id=? AND user_id=? AND outlet_id=?").run(ticket.orderId,user.id,user.outletId);
    return {id,status:next};
   })();return NextResponse.json(result);
  }catch(e){return fail(e instanceof Error?e.message:"Could not update kitchen ticket.",409);}
 }
 if(raw?.action==="payment"){
  const p=paymentInput.safeParse(raw.data);if(!p.success)return fail(p.error.issues[0]?.message||"Invalid payment.");
  const d=p.data;
  try{
   const result=db.transaction(()=>{
    const order=db.prepare("SELECT id,subtotal,status,payment_status as paymentStatus FROM sales_orders WHERE id=? AND user_id=? AND outlet_id=?").get(d.orderId,user.id,user.outletId) as any;
    if(!order)throw new Error("Order not found.");
    if(!["confirmed","served"].includes(order.status))throw new Error("Only confirmed or served orders can receive payment.");
    if(order.paymentStatus==="paid")throw new Error("Order is already fully paid.");
    const paid=db.prepare("SELECT COALESCE(SUM(amount),0) as amount FROM sales_payments WHERE order_id=? AND user_id=? AND outlet_id=? AND status='captured'").get(d.orderId,user.id,user.outletId) as {amount:number};
    const balance=Math.round((order.subtotal-paid.amount+Number.EPSILON)*100)/100;
    if(d.amount>balance+0.001)throw new Error("Payment exceeds the outstanding balance.");
    const paymentId=randomUUID();
    db.prepare("INSERT INTO sales_payments(id,user_id,outlet_id,order_id,amount,method,reference,status) VALUES(?,?,?,?,?,?,?,'captured')").run(paymentId,user.id,user.outletId,d.orderId,d.amount,d.method,d.reference??null);
    const total=Math.round((paid.amount+d.amount+Number.EPSILON)*100)/100;
    const paymentStatus=total>=order.subtotal-0.001?"paid":"partial";
    db.prepare("UPDATE sales_orders SET payment_status=?,updated_at=CURRENT_TIMESTAMP WHERE id=? AND user_id=? AND outlet_id=?").run(paymentStatus,d.orderId,user.id,user.outletId);
    db.prepare("INSERT INTO pos_audit_events(id,user_id,outlet_id,order_id,event_type,metadata) VALUES(?,?,?,?,?,?)").run(randomUUID(),user.id,user.outletId,d.orderId,"payment_captured",JSON.stringify({paymentId,amount:d.amount,method:d.method,balanceAfter:Math.max(0,order.subtotal-total)}));
    return {paymentId,paymentStatus,paid:total,balance:Math.max(0,order.subtotal-total)};
   })();return NextResponse.json(result,{status:201});
  }catch(e){return fail(e instanceof Error?e.message:"Could not capture payment.",409);}
 }
 if(raw?.action==="refund"){
  const p=refundInput.safeParse(raw.data);if(!p.success)return fail(p.error.issues[0]?.message||"Invalid refund.");
  const d=p.data;
  try{
   const result=db.transaction(()=>{
    const order=db.prepare("SELECT id,order_number as orderNumber,subtotal,status FROM sales_orders WHERE id=? AND user_id=? AND outlet_id=?").get(d.orderId,user.id,user.outletId) as any;
    if(!order)throw new Error("Order not found.");
    if(order.status==="voided")throw new Error("A voided order cannot be refunded.");
    const captured=db.prepare("SELECT COALESCE(SUM(amount),0) as amount FROM sales_payments WHERE order_id=? AND user_id=? AND outlet_id=? AND status='captured'").get(d.orderId,user.id,user.outletId) as {amount:number};
    const refunded=db.prepare("SELECT COALESCE(SUM(amount),0) as amount FROM sales_refunds WHERE order_id=? AND user_id=? AND outlet_id=? AND status='processed'").get(d.orderId,user.id,user.outletId) as {amount:number};
    const refundable=Math.round((captured.amount-refunded.amount+Number.EPSILON)*100)/100;
    if(refundable<=0)throw new Error("No captured payment remains available for refund.");
    if(d.amount>refundable+0.001)throw new Error("Refund exceeds the remaining captured amount.");
    const refundId=randomUUID();
    db.prepare("INSERT INTO sales_refunds(id,user_id,outlet_id,order_id,amount,method,reference,reason,status) VALUES(?,?,?,?,?,?,?,?,'processed')").run(refundId,user.id,user.outletId,d.orderId,d.amount,d.method,d.reference??null,d.reason);
    const newRefunded=Math.round((refunded.amount+d.amount+Number.EPSILON)*100)/100;
    const paymentStatus=newRefunded>=captured.amount-0.001?"refunded":"partially_refunded";
    db.prepare("UPDATE sales_orders SET payment_status=?,updated_at=CURRENT_TIMESTAMP WHERE id=? AND user_id=? AND outlet_id=?").run(paymentStatus,d.orderId,user.id,user.outletId);
    db.prepare("INSERT INTO pos_audit_events(id,user_id,outlet_id,order_id,event_type,reason,metadata) VALUES(?,?,?,?,?,?,?)").run(randomUUID(),user.id,user.outletId,d.orderId,"refund_processed",d.reason,JSON.stringify({refundId,amount:d.amount,method:d.method,remainingRefundable:Math.max(0,captured.amount-newRefunded)}));
    return {refundId,paymentStatus,refunded:newRefunded,remainingRefundable:Math.max(0,captured.amount-newRefunded)};
   })();return NextResponse.json(result,{status:201});
  }catch(e){return fail(e instanceof Error?e.message:"Could not process refund.",409);}
 }
 if(raw?.action==="void-order"){
  const p=voidOrderInput.safeParse(raw.data);if(!p.success)return fail(p.error.issues[0]?.message||"Invalid void request.");
  const d=p.data;
  try{
   const result=db.transaction(()=>{
    const order=db.prepare("SELECT id,order_number as orderNumber,status,payment_status as paymentStatus FROM sales_orders WHERE id=? AND user_id=? AND outlet_id=?").get(d.orderId,user.id,user.outletId) as any;
    if(!order)throw new Error("Order not found.");
    if(order.paymentStatus!=="pending")throw new Error("A paid or partially paid order cannot be voided. Use the refund workflow.");
    if(!["confirmed"].includes(order.status))throw new Error("Only unserved confirmed orders can be voided.");
    const ticket=db.prepare("SELECT id,status FROM kitchen_tickets k JOIN sales_orders o ON o.id=k.order_id WHERE k.order_id=? AND o.user_id=? AND o.outlet_id=?").get(d.orderId,user.id,user.outletId) as any;
    if(ticket&&ticket.status==="served")throw new Error("Served orders cannot be voided.");
    const allocations=db.prepare("SELECT id,item_id as itemId,batch_id as batchId,quantity,unit_cost as unitCost FROM sales_order_stock_allocations WHERE order_id=? AND user_id=? AND outlet_id=? AND reversed_at IS NULL").all(d.orderId,user.id,user.outletId) as Array<{id:string;itemId:string;batchId:string|null;quantity:number;unitCost:number}>;
    const byItem=new Map<string,{quantity:number;value:number}>();
    for(const allocation of allocations){
     const current=byItem.get(allocation.itemId)||{quantity:0,value:0};
     current.quantity+=allocation.quantity;current.value+=allocation.quantity*allocation.unitCost;byItem.set(allocation.itemId,current);
     if(allocation.batchId)db.prepare("UPDATE inventory_batches SET remaining_quantity=remaining_quantity+? WHERE id=? AND user_id=? AND outlet_id=?").run(allocation.quantity,allocation.batchId,user.id,user.outletId);
     db.prepare("UPDATE sales_order_stock_allocations SET reversed_at=CURRENT_TIMESTAMP WHERE id=? AND user_id=? AND outlet_id=? AND reversed_at IS NULL").run(allocation.id,user.id,user.outletId);
    }
    for(const [itemId,restore] of byItem){
     const stock=db.prepare("SELECT current_quantity as quantity,average_unit_cost as averageCost FROM inventory_items WHERE id=? AND user_id=? AND outlet_id=?").get(itemId,user.id,user.outletId) as any;
     if(!stock)throw new Error("Stock item missing during void reversal.");
     const nextQty=stock.quantity+restore.quantity;
     const nextCost=nextQty>0?((stock.quantity*stock.averageCost)+restore.value)/nextQty:0;
     db.prepare("UPDATE inventory_items SET current_quantity=?,average_unit_cost=?,updated_at=CURRENT_TIMESTAMP WHERE id=? AND user_id=? AND outlet_id=?").run(nextQty,nextCost,itemId,user.id,user.outletId);
     db.prepare("INSERT INTO inventory_movements(id,user_id,outlet_id,item_id,movement_type,quantity,unit_cost,quantity_after,value,reference,notes) VALUES(?,?,?,?,?,?,?,?,?,?,?)").run(randomUUID(),user.id,user.outletId,itemId,"void_reversal",restore.quantity,restore.quantity?restore.value/restore.quantity:0,nextQty,restore.value,order.orderNumber,"POS void stock reversal: "+d.reason);
    }
    db.prepare("UPDATE sales_orders SET status='voided',updated_at=CURRENT_TIMESTAMP WHERE id=? AND user_id=? AND outlet_id=?").run(d.orderId,user.id,user.outletId);
    if(ticket)db.prepare("UPDATE kitchen_tickets SET status='cancelled',updated_at=CURRENT_TIMESTAMP WHERE id=? AND order_id IN (SELECT id FROM sales_orders WHERE user_id=? AND outlet_id=?)").run(ticket.id,user.id,user.outletId);
    db.prepare("INSERT INTO pos_audit_events(id,user_id,outlet_id,order_id,event_type,reason,metadata) VALUES(?,?,?,?,?,?,?)").run(randomUUID(),user.id,user.outletId,d.orderId,"order_voided",d.reason,JSON.stringify({restoredIngredientItems:byItem.size,restoredAllocations:allocations.length}));
    return {orderId:d.orderId,status:"voided",restoredIngredientItems:byItem.size,reason:d.reason};
   })();return NextResponse.json(result);
  }catch(e){return fail(e instanceof Error?e.message:"Could not void order.",409);}
 }
 return fail("Unknown POS action.");
}
