import {NextRequest,NextResponse} from "next/server";
import {randomUUID} from "node:crypto";
import {z} from "zod";
import {db} from "@/lib/db";
import {getCurrentUser,canAccessArea} from "@/lib/auth";
import {purchaseReturnInput,calculatePurchaseReturnTotal} from "@/lib/engines/procurement";
import {applyInventoryMovement,stockMovementInput} from "@/lib/engines/inventory";
export const runtime="nodejs";
const bad=(m:string,s=400)=>NextResponse.json({error:m},{status:s});
export async function POST(req:NextRequest){
 const u=await getCurrentUser();if(!u)return bad("Authentication required",401);
 if(!canAccessArea(u,"procurement",true))return NextResponse.json({error:"Your workspace role does not have write access to procurement."},{status:403});
 let body:any;try{body=await req.json()}catch{return bad("Invalid JSON");}
 const a=body.action,d=body.data||{},id=()=>randomUUID();
 const own=(table:string,key:string)=>db.prepare("SELECT id FROM "+table+" WHERE id=? AND user_id=? AND outlet_id=?").get(key,u.id,u.outletId);
 const add=(table:string,cols:string[],vals:any[])=>{const x=id();db.prepare("INSERT INTO "+table+"(id,user_id,outlet_id,"+cols.join(",")+") VALUES(?,?,?,"+cols.map(()=>"?").join(",")+")") .run(x,u.id,u.outletId,...vals);return x;};
 const supplier=z.string().uuid(),date=z.string().date();
 if(a==="return"){
  const p=purchaseReturnInput.safeParse(d);
  if(!p.success)return bad(p.error.issues[0].message);const x=p.data;
  if(!own("suppliers",x.supplierId))return bad("Vendor not found",404);
  if(x.poId){const po=db.prepare("SELECT id,supplier_id FROM purchase_orders WHERE id=? AND user_id=? AND outlet_id=?").get(x.poId,u.id,u.outletId) as any;if(!po||po.supplier_id!==x.supplierId)return bad("Purchase order does not belong to the selected vendor",404);}
  const rid=id();
  try{
   const result=db.transaction(()=>{
    const availableByItem=new Map<string,number>();const prepared=x.lines.map(line=>{const item=db.prepare("SELECT id,current_quantity,average_unit_cost FROM inventory_items WHERE id=? AND user_id=? AND outlet_id=?").get(line.itemId,u.id,u.outletId) as any;if(!item)throw Error("Inventory item not found in this outlet.");const available=availableByItem.get(line.itemId)??item.current_quantity;if(line.quantity>available+1e-8)throw Error("Return quantity exceeds available stock for item "+line.itemId+".");availableByItem.set(line.itemId,available-line.quantity);if(x.poId){const received=Number((db.prepare("SELECT COALESCE(SUM(received_qty),0) qty FROM purchase_order_lines WHERE po_id=? AND item_id=?").get(x.poId,line.itemId) as any).qty);const alreadyReturned=Number((db.prepare("SELECT COALESCE(SUM(l.quantity),0) qty FROM purchase_return_lines l JOIN purchase_returns r ON r.id=l.return_id WHERE r.po_id=? AND r.user_id=? AND r.outlet_id=? AND l.item_id=?").get(x.poId,u.id,u.outletId,line.itemId) as any).qty);const sameReturn=x.lines.filter(x=>x.itemId===line.itemId).reduce((sum,x)=>sum+x.quantity,0);if(received<=0||sameReturn+alreadyReturned>received+1e-8)throw Error("Return quantity exceeds the received quantity for this purchase order item.");}return {line,item,unitCost:line.unitCost??item.average_unit_cost,availableQty:available};});
    const expectedCredit=calculatePurchaseReturnTotal(prepared.map(row=>({quantity:row.line.quantity,unitCost:row.unitCost})));
    db.prepare("INSERT INTO purchase_returns(id,user_id,outlet_id,supplier_id,po_id,return_number,return_date,status,reason,credit_amount,notes) VALUES(?,?,?,?,?,?,?,'open',?,?,?)").run(rid,u.id,u.outletId,x.supplierId,x.poId??null,x.returnNumber,x.returnDate,x.reason,expectedCredit,x.notes??null);
    for(const {line,item,unitCost,availableQty} of prepared){
     const movement=stockMovementInput.parse({itemId:line.itemId,type:"issue",quantity:line.quantity,unitCost,reference:x.returnNumber,notes:"Vendor return: "+x.reason});
     const next=applyInventoryMovement(availableQty,item.average_unit_cost,movement);
     db.prepare("UPDATE inventory_items SET current_quantity=?,updated_at=CURRENT_TIMESTAMP WHERE id=? AND user_id=? AND outlet_id=?").run(next.nextQty,line.itemId,u.id,u.outletId);
     db.prepare("INSERT INTO inventory_movements(id,user_id,outlet_id,item_id,movement_type,quantity,unit_cost,quantity_after,value,reference,batch_code,notes) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)").run(id(),u.id,u.outletId,line.itemId,"issue",line.quantity,unitCost,next.nextQty,next.movementValue,x.returnNumber,line.batchCode??null,"Vendor return: "+x.reason);
     db.prepare("INSERT INTO purchase_return_lines(id,return_id,item_id,quantity,unit_cost,line_total) VALUES(?,?,?,?,?,?)").run(id(),rid,line.itemId,line.quantity,unitCost,line.quantity*unitCost);
     let remaining=line.quantity;
     const batches=db.prepare("SELECT id,remaining_quantity FROM inventory_batches WHERE item_id=? AND user_id=? AND outlet_id=? AND remaining_quantity>0 AND (? IS NULL OR batch_code=?) ORDER BY CASE WHEN expiry_date IS NULL THEN 1 ELSE 0 END,expiry_date,received_date").all(line.itemId,u.id,u.outletId,line.batchCode??null,line.batchCode??null) as Array<{id:string;remaining_quantity:number}>;
     if(line.batchCode&&batches.reduce((sum,b)=>sum+b.remaining_quantity,0)+1e-8<line.quantity)throw Error("Selected batch does not have enough remaining stock.");for(const batch of batches){if(remaining<=1e-8)break;const used=Math.min(remaining,batch.remaining_quantity);db.prepare("UPDATE inventory_batches SET remaining_quantity=remaining_quantity-? WHERE id=? AND user_id=? AND outlet_id=?").run(used,batch.id,u.id,u.outletId);remaining-=used;}
    }
    return {id:rid,expectedCredit:Math.round(expectedCredit*100)/100,lineCount:prepared.length,status:"open"};
   })();
   return NextResponse.json(result,{status:201});
  }catch(e){return bad(e instanceof Error?e.message:"Could not post vendor return",409)}
 }
 if(a==="return-credit"){
  const returnId=String(body.id||""),amount=Number(d.creditAmount),creditReference=String(d.creditReference||"").trim();
  if(!own("purchase_returns",returnId)||!Number.isFinite(amount)||amount<0||creditReference.length>100)return bad("Invalid vendor return credit");
  try{const result=db.transaction(()=>{const row=db.prepare("SELECT status FROM purchase_returns WHERE id=? AND user_id=? AND outlet_id=?").get(returnId,u.id,u.outletId) as any;if(row.status==="rejected"||row.status==="credited")throw Error("Return is already closed.");const expected=Number((db.prepare("SELECT COALESCE(SUM(line_total),0) amount FROM purchase_return_lines WHERE return_id=?").get(returnId) as any).amount);if(amount>expected+0.01)throw Error("Confirmed credit cannot exceed the expected return value.");const status=amount>=expected-0.01?"credited":"part_credited";db.prepare("UPDATE purchase_returns SET credit_amount=?,status=?,notes=CASE WHEN ?<>'' THEN COALESCE(notes,'') || ? ELSE notes END WHERE id=? AND user_id=? AND outlet_id=?").run(amount,status,creditReference,creditReference?"\nCredit note reference: "+creditReference:"",returnId,u.id,u.outletId);return {status,creditAmount:amount,outstandingCredit:Math.max(0,expected-amount)};})();return NextResponse.json(result)}catch(e){return bad(e instanceof Error?e.message:"Could not record vendor credit",409)}
 }
 if(a==="quote"){
  const p=z.object({supplierId:supplier,itemId:z.string().uuid(),quoteDate:date,validUntil:date.optional(),unitPrice:z.number().nonnegative(),minimumOrderQty:z.number().positive().default(1),deliveryDays:z.number().nonnegative().default(0),qualityScore:z.number().min(0).max(5).default(3),paymentTermsDays:z.number().int().min(0).max(365).default(0),freightCost:z.number().nonnegative().default(0),notes:z.string().max(500).optional()}).safeParse(d);
  if(!p.success)return bad(p.error.issues[0].message);const x=p.data;if(!own("suppliers",x.supplierId)||!db.prepare("SELECT id FROM inventory_items WHERE id=? AND user_id=? AND outlet_id=?").get(x.itemId,u.id,u.outletId))return bad("Vendor/item not found",404);
  return NextResponse.json({id:add("vendor_quotes",["supplier_id","item_id","quote_date","valid_until","unit_price","minimum_order_qty","delivery_days","quality_score","payment_terms_days","freight_cost","notes"],[x.supplierId,x.itemId,x.quoteDate,x.validUntil||null,x.unitPrice,x.minimumOrderQty,x.deliveryDays,x.qualityScore,x.paymentTermsDays,x.freightCost,x.notes||null])},{status:201});
 }
 if(a==="requisition"){
  const p=z.object({requestNumber:z.string().min(1),requestedBy:z.string().min(1),department:z.string().min(1),neededBy:date,businessJustification:z.string().min(5),priority:z.enum(["low","normal","high","urgent"]).default("normal"),lines:z.array(z.object({itemId:z.string().uuid(),quantity:z.number().positive(),estimatedUnitCost:z.number().nonnegative()})).min(1)}).safeParse(d);
  if(!p.success)return bad(p.error.issues[0].message);const x=p.data,total=x.lines.reduce((s,l)=>s+l.quantity*l.estimatedUnitCost,0),rid=id();
  try{db.transaction(()=>{for(const l of x.lines)if(!db.prepare("SELECT id FROM inventory_items WHERE id=? AND user_id=? AND outlet_id=?").get(l.itemId,u.id,u.outletId))throw Error("Item not found");db.prepare("INSERT INTO procurement_requisitions(id,user_id,outlet_id,request_number,requested_by,department,needed_by,business_justification,priority,estimated_total) VALUES(?,?,?,?,?,?,?,?,?,?)").run(rid,u.id,u.outletId,x.requestNumber,x.requestedBy,x.department,x.neededBy,x.businessJustification,x.priority,total);for(const l of x.lines)db.prepare("INSERT INTO procurement_requisition_lines(id,requisition_id,item_id,quantity,estimated_unit_cost) VALUES(?,?,?,?,?)").run(id(),rid,l.itemId,l.quantity,l.estimatedUnitCost)})();return NextResponse.json({id:rid,total,status:"pending"},{status:201})}catch(e){return bad(e instanceof Error?e.message:"Requisition failed",409)}
 }
 if(a==="requisition-decision"){
  const status=d.status;if(!["approved","rejected"].includes(status)||!own("procurement_requisitions",d.id))return bad("Invalid requisition",404);
  const r=db.prepare("UPDATE procurement_requisitions SET status=?,approved_by=?,approved_at=CURRENT_TIMESTAMP WHERE id=? AND user_id=? AND outlet_id=? AND status='pending'").run(status,String(d.approvedBy||u.id),d.id,u.id,u.outletId);return r.changes?NextResponse.json({ok:true,status}):bad("Already processed",409);
 }
 if(a==="negotiation"){
  const p=z.object({supplierId:supplier,itemId:z.string().uuid().optional(),negotiationDate:date,round:z.number().int().min(1).default(1),quotedPrice:z.number().nonnegative(),targetPrice:z.number().nonnegative().optional(),agreedPrice:z.number().nonnegative().optional(),discountPercent:z.number().min(0).max(100).default(0),terms:z.string().max(500).optional(),nextAction:z.string().max(300).optional(),status:z.enum(["open","agreed","rejected","on_hold"]).default("open")}).safeParse(d);
  if(!p.success)return bad(p.error.issues[0].message);const x=p.data;if(!own("suppliers",x.supplierId))return bad("Vendor not found",404);
  return NextResponse.json({id:add("vendor_negotiations",["supplier_id","item_id","negotiation_date","round","quoted_price","target_price","agreed_price","discount_percent","terms","next_action","status"],[x.supplierId,x.itemId||null,x.negotiationDate,x.round,x.quotedPrice,x.targetPrice??null,x.agreedPrice??null,x.discountPercent,x.terms||null,x.nextAction||null,x.status])},{status:201});
 }
 if(a==="payable"){
  const p=z.object({supplierId:supplier,poId:z.string().uuid().optional(),invoiceNumber:z.string().min(1),invoiceDate:date,dueDate:date,amount:z.number().positive(),notes:z.string().optional()}).safeParse(d);
  if(!p.success)return bad(p.error.issues[0].message);const x=p.data;if(!own("suppliers",x.supplierId))return bad("Vendor not found",404);
  return NextResponse.json({id:add("vendor_payables",["supplier_id","po_id","invoice_number","invoice_date","due_date","amount","notes"],[x.supplierId,x.poId||null,x.invoiceNumber,x.invoiceDate,x.dueDate,x.amount,x.notes||null])},{status:201});
 }
 if(a==="payment"){
  const amount=Number(d.amount);if(!own("vendor_payables",String(d.id))||!Number.isFinite(amount)||amount<=0)return bad("Invalid payment");
  try{const out=db.transaction(()=>{const p=db.prepare("SELECT amount,paid_amount FROM vendor_payables WHERE id=? AND user_id=? AND outlet_id=?").get(d.id,u.id,u.outletId) as any;if(amount>p.amount-p.paid_amount+1e-8)throw Error("Payment exceeds outstanding balance");const paid=p.paid_amount+amount;db.prepare("UPDATE vendor_payables SET paid_amount=?,status=? WHERE id=? AND user_id=? AND outlet_id=?").run(paid,paid>=p.amount-1e-8?"paid":"part_paid",d.id,u.id,u.outletId);return {paidAmount:paid,outstanding:p.amount-paid}})();return NextResponse.json(out)}catch(e){return bad(e instanceof Error?e.message:"Payment failed",409)}
 }
 if(a==="scorecard"){
  const p=z.object({supplierId:supplier,periodStart:date,periodEnd:date,priceScore:z.number().min(0).max(100),qualityScore:z.number().min(0).max(100),deliveryScore:z.number().min(0).max(100),serviceScore:z.number().min(0).max(100),complianceScore:z.number().min(0).max(100),weights:z.object({price:z.number().nonnegative(),quality:z.number().nonnegative(),delivery:z.number().nonnegative(),service:z.number().nonnegative(),compliance:z.number().nonnegative()}),comments:z.string().max(1000).optional()}).safeParse(d);
  if(!p.success)return bad(p.error.issues[0].message);const x=p.data,w=x.weights,sum=Object.values(w).reduce((s,n)=>s+n,0);if(x.periodEnd<x.periodStart||sum<=0)return bad("Invalid period or weights");if(!own("suppliers",x.supplierId))return bad("Vendor not found",404);
  const score=(x.priceScore*w.price+x.qualityScore*w.quality+x.deliveryScore*w.delivery+x.serviceScore*w.service+x.complianceScore*w.compliance)/sum;
  return NextResponse.json({id:add("vendor_scorecards",["supplier_id","period_start","period_end","price_score","quality_score","delivery_score","service_score","compliance_score","weighted_score","comments"],[x.supplierId,x.periodStart,x.periodEnd,x.priceScore,x.qualityScore,x.deliveryScore,x.serviceScore,x.complianceScore,score,x.comments||null]),weightedScore:Math.round(score*100)/100},{status:201});
 }
 if(a==="contract"){
  const p=z.object({supplierId:supplier,contractNumber:z.string().min(1),title:z.string().min(2),startDate:date,endDate:date,renewalNoticeDays:z.number().int().min(0).max(365).default(30),value:z.number().nonnegative(),terms:z.string().max(3000).optional(),documentUrl:z.string().url().optional()}).safeParse(d);
  if(!p.success)return bad(p.error.issues[0].message);const x=p.data;if(x.endDate<x.startDate||!own("suppliers",x.supplierId))return bad("Invalid contract dates or vendor");
  return NextResponse.json({id:add("vendor_contracts",["supplier_id","contract_number","title","start_date","end_date","renewal_notice_days","value","terms","document_url"],[x.supplierId,x.contractNumber,x.title,x.startDate,x.endDate,x.renewalNoticeDays,x.value,x.terms||null,x.documentUrl||null])},{status:201});
 }
 if(a==="alternate"){
  const p=z.object({itemId:z.string().uuid(),primarySupplierId:supplier,alternateSupplierId:supplier,priority:z.number().int().min(1).default(1),notes:z.string().optional()}).safeParse(d);
  if(!p.success)return bad(p.error.issues[0].message);const x=p.data;if(x.primarySupplierId===x.alternateSupplierId||!own("suppliers",x.primarySupplierId)||!own("suppliers",x.alternateSupplierId)||!db.prepare("SELECT id FROM inventory_items WHERE id=? AND user_id=? AND outlet_id=?").get(x.itemId,u.id,u.outletId))return bad("Invalid alternate vendor mapping");
  return NextResponse.json({id:add("vendor_alternates",["item_id","primary_supplier_id","alternate_supplier_id","priority","notes"],[x.itemId,x.primarySupplierId,x.alternateSupplierId,x.priority,x.notes||null])},{status:201});
 }
 if(a==="market-price"){
  const p=z.object({itemId:z.string().uuid(),sourceName:z.string().min(1),marketType:z.enum(["local","wholesale","online","mandi"]),observedDate:date,unitPrice:z.number().nonnegative(),marketLocation:z.string().optional(),notes:z.string().optional()}).safeParse(d);
  if(!p.success)return bad(p.error.issues[0].message);const x=p.data;if(!db.prepare("SELECT id FROM inventory_items WHERE id=? AND user_id=? AND outlet_id=?").get(x.itemId,u.id,u.outletId))return bad("Item not found",404);
  return NextResponse.json({id:add("market_prices",["item_id","source_name","market_type","observed_date","unit_price","market_location","notes"],[x.itemId,x.sourceName,x.marketType,x.observedDate,x.unitPrice,x.marketLocation||null,x.notes||null])},{status:201});
 }
 if(a==="bulk-savings"){
  const p=z.object({quantity:z.number().positive(),currentUnitPrice:z.number().nonnegative(),bulkUnitPrice:z.number().nonnegative(),additionalCost:z.number().nonnegative().default(0),wastagePercent:z.number().min(0).max(100).default(0)}).safeParse(d);if(!p.success)return bad(p.error.issues[0].message);const x=p.data,current=x.quantity*x.currentUnitPrice,bulk=x.quantity*x.bulkUnitPrice+x.additionalCost,usable=x.quantity*(1-x.wastagePercent/100);return NextResponse.json({currentCost:current,bulkCost:bulk,grossSavings:current-bulk,savingsPercent:current?100*(current-bulk)/current:0,usableQuantity:usable,effectiveCostPerUsableUnit:usable?bulk/usable:0});
 }
 return bad("Unknown vendor procurement action");
}
export async function GET(){
 const u=await getCurrentUser();if(!u)return bad("Authentication required",401);
 if(!canAccessArea(u,"procurement",false))return NextResponse.json({error:"Your workspace role does not have read access to procurement."},{status:403});
 const q=(sql:string)=>db.prepare(sql.replace("WHERE user_id=?","WHERE user_id=? AND outlet_id=?")).all(u.id,u.outletId);
 return NextResponse.json({
 requisitions:q("SELECT * FROM procurement_requisitions WHERE user_id=? AND outlet_id=? ORDER BY created_at DESC"),
 quotes:db.prepare("SELECT q.*,s.name supplierName,i.name itemName FROM vendor_quotes q JOIN suppliers s ON s.id=q.supplier_id JOIN inventory_items i ON i.id=q.item_id WHERE q.user_id=? AND q.outlet_id=? ORDER BY q.quote_date DESC").all(u.id,u.outletId),
 negotiations:db.prepare("SELECT n.*,s.name supplierName,i.name itemName FROM vendor_negotiations n JOIN suppliers s ON s.id=n.supplier_id LEFT JOIN inventory_items i ON i.id=n.item_id WHERE n.user_id=? AND n.outlet_id=? ORDER BY n.negotiation_date DESC").all(u.id,u.outletId),
 payables:db.prepare("SELECT p.*,s.name supplierName FROM vendor_payables p JOIN suppliers s ON s.id=p.supplier_id WHERE p.user_id=? AND p.outlet_id=? ORDER BY p.due_date").all(u.id,u.outletId),
 scorecards:db.prepare("SELECT v.*,s.name supplierName FROM vendor_scorecards v JOIN suppliers s ON s.id=v.supplier_id WHERE v.user_id=? AND v.outlet_id=? ORDER BY v.period_end DESC").all(u.id,u.outletId),
 contracts:db.prepare("SELECT c.*,s.name supplierName FROM vendor_contracts c JOIN suppliers s ON s.id=c.supplier_id WHERE c.user_id=? AND c.outlet_id=? ORDER BY c.end_date").all(u.id,u.outletId),
 returns:db.prepare("SELECT r.*,s.name supplierName FROM purchase_returns r JOIN suppliers s ON s.id=r.supplier_id WHERE r.user_id=? AND r.outlet_id=? ORDER BY r.return_date DESC").all(u.id,u.outletId),
 alternates:db.prepare("SELECT a.*,i.name itemName,p.name primaryVendor,x.name alternateVendor FROM vendor_alternates a JOIN inventory_items i ON i.id=a.item_id JOIN suppliers p ON p.id=a.primary_supplier_id JOIN suppliers x ON x.id=a.alternate_supplier_id WHERE a.user_id=? AND a.outlet_id=? ORDER BY i.name,a.priority").all(u.id,u.outletId),
 marketPrices:db.prepare("SELECT m.*,i.name itemName FROM market_prices m JOIN inventory_items i ON i.id=m.item_id WHERE m.user_id=? AND m.outlet_id=? ORDER BY m.observed_date DESC").all(u.id,u.outletId)
 });
}