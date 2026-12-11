import {NextRequest,NextResponse} from "next/server";
import {randomUUID} from "node:crypto";
import {db} from "@/lib/db";
import {getCurrentUser,canAccessArea} from "@/lib/auth";
import {supplierInput,purchaseOrderInput,goodsReceiptInput,calculatePurchaseOrderTotal} from "@/lib/engines/procurement";
import {applyInventoryMovement,stockMovementInput} from "@/lib/engines/inventory";
export const runtime="nodejs";
const fail=(message:string,status=400)=>NextResponse.json({error:message},{status});
export async function GET(){
 const user=await getCurrentUser();if(!user)return fail("Authentication required",401);
 if(!canAccessArea(user,"procurement",false))return NextResponse.json({error:"Your workspace role does not have read access to procurement."},{status:403});
 const suppliers=db.prepare("SELECT id,code,name,contact_name as contactName,phone,email,gst_number as gstNumber,payment_terms_days as paymentTermsDays,category,address,city,state,lead_time_days as leadTimeDays,rating,active,created_at as createdAt FROM suppliers WHERE user_id=? AND outlet_id=? ORDER BY name").all(user.id,user.outletId);
 const orders=db.prepare(`SELECT p.id,p.po_number as poNumber,p.status,p.order_date as orderDate,p.expected_date as expectedDate,p.subtotal,p.notes,s.name as supplierName,
 (SELECT COUNT(*) FROM purchase_order_lines l WHERE l.po_id=p.id) as lineCount,
 (SELECT COALESCE(SUM(received_qty*unit_cost),0) FROM purchase_order_lines l WHERE l.po_id=p.id) as receivedValue
 FROM purchase_orders p JOIN suppliers s ON s.id=p.supplier_id WHERE p.user_id=? AND p.outlet_id=? ORDER BY p.created_at DESC LIMIT 200`).all(user.id,user.outletId);
 const lines=db.prepare("SELECT l.id as lineId,l.po_id as poId,l.item_id as itemId,i.name as itemName,i.sku,l.ordered_qty as orderedQty,l.received_qty as receivedQty,l.unit_cost as unitCost,l.line_total as lineTotal FROM purchase_order_lines l JOIN inventory_items i ON i.id=l.item_id JOIN purchase_orders p ON p.id=l.po_id WHERE p.user_id=? AND p.outlet_id=? ORDER BY l.rowid").all(user.id,user.outletId);
 return NextResponse.json({suppliers,orders,lines});
}
export async function POST(req:NextRequest){
 const user=await getCurrentUser();if(!user)return fail("Authentication required",401);
 if(!canAccessArea(user,"procurement",true))return NextResponse.json({error:"Your workspace role does not have write access to procurement."},{status:403});
 let raw:any;try{raw=await req.json()}catch{return fail("Invalid JSON body");}
 if(raw?.action==="supplier"){
  const parsed=supplierInput.safeParse(raw.data);if(!parsed.success)return fail(parsed.error.issues[0]?.message||"Invalid supplier");
  const d=parsed.data,id=randomUUID();
  try{db.prepare("INSERT INTO suppliers(id,user_id,outlet_id,code,name,contact_name,phone,email,gst_number,payment_terms_days,category,address,city,state,lead_time_days,rating) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)").run(id,user.id,user.outletId,d.code,d.name,d.contactName??null,d.phone??null,d.email??null,d.gstNumber??null,d.paymentTermsDays,d.category,d.address??null,d.city??null,d.state??null,d.leadTimeDays,d.rating);return NextResponse.json({id},{status:201});}
  catch(e){return fail(e instanceof Error&&e.message.includes("UNIQUE")?"Supplier code already exists.":"Could not create supplier.",409);}
 }
 if(raw?.action==="purchase-order"){
  const parsed=purchaseOrderInput.safeParse(raw.data);if(!parsed.success)return fail(parsed.error.issues[0]?.message||"Invalid purchase order");
  const d=parsed.data,id=randomUUID(),total=calculatePurchaseOrderTotal(d.lines);
  try{db.transaction(()=>{
   if(!db.prepare("SELECT id FROM suppliers WHERE id=? AND user_id=? AND outlet_id=? AND active=1").get(d.supplierId,user.id,user.outletId))throw new Error("Active supplier not found.");
   const itemIds=[...new Set(d.lines.map(x=>x.itemId))];
   for(const itemId of itemIds)if(!db.prepare("SELECT id FROM inventory_items WHERE id=? AND user_id=? AND outlet_id=?").get(itemId,user.id,user.outletId))throw new Error("Inventory item not found.");
   db.prepare("INSERT INTO purchase_orders(id,user_id,outlet_id,po_number,supplier_id,status,order_date,expected_date,notes,subtotal) VALUES(?,?,?,?,?,'draft',?,?,?,?)").run(id,user.id,user.outletId,d.poNumber,d.supplierId,d.orderDate,d.expectedDate??null,d.notes??null,total);
   const insert=db.prepare("INSERT INTO purchase_order_lines(id,po_id,item_id,ordered_qty,unit_cost,line_total) VALUES(?,?,?,?,?,?)");
   for(const line of d.lines)insert.run(randomUUID(),id,line.itemId,line.quantity,line.unitCost,line.quantity*line.unitCost);
  })();return NextResponse.json({id,total,status:"draft"},{status:201});}
  catch(e){return fail(e instanceof Error?e.message:"Could not create purchase order.",409);}
 }
 if(raw?.action==="approve"){
  const id=typeof raw.id==="string"?raw.id:"";
  const result=db.prepare("UPDATE purchase_orders SET status='approved',updated_at=CURRENT_TIMESTAMP WHERE id=? AND user_id=? AND outlet_id=? AND status='draft'").run(id,user.id,user.outletId);
  return result.changes?NextResponse.json({ok:true,status:"approved"}):fail("Draft purchase order not found.",404);
 }
 if(raw?.action==="cancel"){
  const id=typeof raw.id==="string"?raw.id:"";
  const result=db.prepare("UPDATE purchase_orders SET status='cancelled',updated_at=CURRENT_TIMESTAMP WHERE id=? AND user_id=? AND outlet_id=? AND status IN ('draft','approved')").run(id,user.id,user.outletId);
  return result.changes?NextResponse.json({ok:true,status:"cancelled"}):fail("Order cannot be cancelled after receipt or current status.",409);
 }
 if(raw?.action==="receive"){
  const parsed=goodsReceiptInput.safeParse(raw.data);if(!parsed.success)return fail(parsed.error.issues[0]?.message||"Invalid goods receipt");
  const d=parsed.data,id=randomUUID();
  try{
   const result=db.transaction(()=>{
    const po=db.prepare("SELECT id,status FROM purchase_orders WHERE id=? AND user_id=? AND outlet_id=?").get(d.poId,user.id,user.outletId) as {id:string;status:string}|undefined;
    if(!po||!["approved","part_received"].includes(po.status))throw new Error("Only approved purchase orders can receive goods.");
    const lineRows=d.lines.map(line=>{
     const row=db.prepare("SELECT l.id,l.item_id as itemId,l.ordered_qty as orderedQty,l.received_qty as receivedQty,l.unit_cost as unitCost,i.current_quantity as currentQty,i.average_unit_cost as averageCost FROM purchase_order_lines l JOIN inventory_items i ON i.id=l.item_id WHERE l.id=? AND l.po_id=?").get(line.poLineId,d.poId) as any;
     if(!row)throw new Error("Purchase order line not found.");
     if(line.quantity>row.orderedQty-row.receivedQty+1e-8)throw new Error("Received quantity exceeds outstanding ordered quantity.");
     return {line,row,unitCost:line.unitCost??row.unitCost};
    });
    db.prepare("INSERT INTO goods_receipts(id,user_id,outlet_id,grn_number,po_id,received_date,invoice_number,notes) VALUES(?,?,?,?,?,?,?,?)").run(id,user.id,user.outletId,d.grnNumber,d.poId,d.receivedDate,d.invoiceNumber??null,d.notes??null);
    for(const {line,row,unitCost} of lineRows){
     const input=stockMovementInput.parse({itemId:row.itemId,type:"receipt",quantity:line.quantity,unitCost,batchCode:line.batchCode,expiryDate:line.expiryDate,reference:d.grnNumber,notes:d.invoiceNumber?("Supplier invoice "+d.invoiceNumber):"Goods receipt"});
     const next=applyInventoryMovement(row.currentQty,row.averageCost,input);
     db.prepare("UPDATE inventory_items SET current_quantity=?,average_unit_cost=?,updated_at=CURRENT_TIMESTAMP WHERE id=? AND user_id=? AND outlet_id=?").run(next.nextQty,next.nextAverageCost,row.itemId,user.id,user.outletId);
     db.prepare("INSERT INTO inventory_movements(id,user_id,outlet_id,item_id,movement_type,quantity,unit_cost,quantity_after,value,reference,batch_code,expiry_date,notes) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)").run(randomUUID(),user.id,user.outletId,row.itemId,"receipt",line.quantity,unitCost,next.nextQty,next.movementValue,d.grnNumber,line.batchCode??null,line.expiryDate??null,d.invoiceNumber?("Invoice "+d.invoiceNumber):"Goods receipt");
     db.prepare("INSERT INTO inventory_batches(id,user_id,outlet_id,item_id,batch_code,received_date,expiry_date,received_quantity,remaining_quantity,unit_cost,source_reference) VALUES(?,?,?,?,?,?,?,?,?,?,?)").run(randomUUID(),user.id,user.outletId,row.itemId,line.batchCode??null,d.receivedDate,line.expiryDate??null,line.quantity,line.quantity,unitCost,d.grnNumber);
     db.prepare("UPDATE purchase_order_lines SET received_qty=received_qty+? WHERE id=?").run(line.quantity,row.id);
     db.prepare("INSERT INTO goods_receipt_lines(id,grn_id,po_line_id,item_id,received_qty,unit_cost,batch_code,expiry_date,line_total) VALUES(?,?,?,?,?,?,?,?,?)").run(randomUUID(),id,row.id,row.itemId,line.quantity,unitCost,line.batchCode??null,line.expiryDate??null,line.quantity*unitCost);
    }
    const remaining=db.prepare("SELECT COUNT(*) n FROM purchase_order_lines WHERE po_id=? AND received_qty<ordered_qty-0.00000001").get(d.poId) as {n:number};
    const status=remaining.n===0?"received":"part_received";
    db.prepare("UPDATE purchase_orders SET status=?,updated_at=CURRENT_TIMESTAMP WHERE id=?").run(status,d.poId);
    return {id,status,receivedLines:lineRows.length};
   });
   return NextResponse.json(result,{status:201});
  }catch(e){return fail(e instanceof Error?e.message:"Could not post goods receipt.",409);}
 }
 return fail("Unknown procurement action.");
}
