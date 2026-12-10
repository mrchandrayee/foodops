import {NextRequest,NextResponse} from "next/server";
import {randomUUID} from "node:crypto";
import {db} from "@/lib/db";
import {getCurrentUser} from "@/lib/auth";
import {menuItemInput,recipeInput,posOrderInput,calculateOrderLines,aggregateRecipeDepletion} from "@/lib/engines/pos";
import {applyInventoryMovement,stockMovementInput} from "@/lib/engines/inventory";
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
    db.prepare("INSERT INTO sales_orders(id,user_id,order_number,channel,status,payment_status,subtotal,notes) VALUES(?,?,?,?,'confirmed','pending',?,?)").run(id,user.id,d.orderNumber,d.channel,subtotal,d.notes??null);
    const insertLine=db.prepare("INSERT INTO sales_order_lines(id,order_id,menu_item_id,item_name,quantity,unit_price,line_total) VALUES(?,?,?,?,?,?,?)");
    for(const line of orderLines)insertLine.run(randomUUID(),id,line.menuItemId,line.itemName,line.quantity,line.unitPrice,line.lineTotal);
    for(const {itemId,quantity,row} of stockRows){
      const batches=db.prepare("SELECT id,batch_code as batchCode,expiry_date as expiryDate,remaining_quantity as remainingQuantity,unit_cost as unitCost FROM inventory_batches WHERE user_id=? AND item_id=? AND remaining_quantity>0 ORDER BY CASE WHEN expiry_date IS NULL THEN 1 ELSE 0 END,expiry_date,received_date,id").all(user.id,itemId) as Array<{id:string;batchCode:string|null;expiryDate:string|null;remainingQuantity:number;unitCost:number}>;
      const trackedTotal=batches.reduce((sum,b)=>sum+b.remainingQuantity,0);
      let untracked=Math.max(0,row.quantity-trackedTotal);
      const today=new Date().toISOString().slice(0,10);
      const eligible=batches.filter(b=>!b.expiryDate||b.expiryDate>=today);
      const available=eligible.reduce((sum,b)=>sum+b.remainingQuantity,0)+untracked;
      if(quantity>available+1e-8)throw new Error("Insufficient non-expired batch stock. Quarantine expired stock before sale.");
      let remaining=quantity,quantityAfter=row.quantity;
      for(const batch of eligible){
       if(remaining<=1e-8)break;
       const used=Math.min(remaining,batch.remainingQuantity);
       if(used<=0)continue;
       quantityAfter=Math.round((quantityAfter-used+Number.EPSILON)*10000)/10000;
       db.prepare("UPDATE inventory_batches SET remaining_quantity=remaining_quantity-? WHERE id=? AND user_id=?").run(used,batch.id,user.id);
       db.prepare("INSERT INTO inventory_movements(id,user_id,item_id,movement_type,quantity,unit_cost,quantity_after,value,reference,batch_code,expiry_date,notes) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)").run(randomUUID(),user.id,itemId,"issue",used,batch.unitCost,quantityAfter,used*batch.unitCost,d.orderNumber,batch.batchCode,batch.expiryDate,"POS recipe consumption (FEFO)");
       remaining-=used;
      }
      if(remaining>1e-8){
       const used=Math.min(remaining,untracked);
       quantityAfter=Math.round((quantityAfter-used+Number.EPSILON)*10000)/10000;
       db.prepare("INSERT INTO inventory_movements(id,user_id,item_id,movement_type,quantity,unit_cost,quantity_after,value,reference,notes) VALUES(?,?,?,?,?,?,?,?,?,?)").run(randomUUID(),user.id,itemId,"issue",used,row.averageCost,quantityAfter,used*row.averageCost,d.orderNumber,"POS recipe consumption (legacy unbatched stock)");
       remaining-=used;
      }
      if(remaining>1e-8)throw new Error("Batch allocation could not fulfil the requested quantity.");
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
