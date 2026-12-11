import {NextRequest,NextResponse} from "next/server";
import {randomUUID} from "node:crypto";
import {db} from "@/lib/db";
import {getCurrentUser,canAccessArea} from "@/lib/auth";
import {taxProfileInput,invoiceInput,calculateTaxInvoice,financialYear,nextInvoiceNumber} from "@/lib/engines/tax";
export const runtime="nodejs";
const fail=(message:string,status=400)=>NextResponse.json({error:message},{status});
export async function GET(){
 const user=await getCurrentUser();if(!user)return fail("Authentication required",401);
 if(!canAccessArea(user,"tax",false))return NextResponse.json({error:"Your workspace role does not have read access to tax."},{status:403});
 const profile=db.prepare("SELECT legal_name as legalName,address,gstin,state_code as stateCode,registration_type as registrationType,default_tax_rate as defaultTaxRate,tax_inclusive as taxInclusive,updated_at as updatedAt FROM tax_profiles WHERE user_id=?").get(user.id);
 const invoiceRows=db.prepare("SELECT id,order_id as orderId,document_number as documentNumber,financial_year as financialYear,document_type as documentType,supplier_snapshot as supplierSnapshot,recipient_snapshot as recipientSnapshot,place_of_supply_state as placeOfSupplyState,taxable_value as taxableValue,cgst_rate as cgstRate,sgst_rate as sgstRate,igst_rate as igstRate,cgst_amount as cgstAmount,sgst_amount as sgstAmount,igst_amount as igstAmount,total_tax as totalTax,grand_total as grandTotal,created_at as createdAt FROM tax_invoices WHERE user_id=? AND outlet_id=? ORDER BY created_at DESC LIMIT 100").all(user.id,user.outletId) as any[];
 const invoices=invoiceRows.map(invoice=>({...invoice,supplierSnapshot:JSON.parse(invoice.supplierSnapshot),recipientSnapshot:JSON.parse(invoice.recipientSnapshot),lines:db.prepare("SELECT description,quantity,unit_price as unitPrice,taxable_value as taxableValue FROM tax_invoice_lines l JOIN tax_invoices i ON i.id=l.invoice_id WHERE l.invoice_id=? AND i.user_id=? AND i.outlet_id=? ORDER BY l.rowid").all(invoice.id,user.id,user.outletId)}));
 return NextResponse.json({profile,invoices});
}
export async function POST(req:NextRequest){
 const user=await getCurrentUser();if(!user)return fail("Authentication required",401);
 if(!canAccessArea(user,"tax",true))return NextResponse.json({error:"Your workspace role does not have write access to tax."},{status:403});
 let raw:any;try{raw=await req.json()}catch{return fail("Invalid JSON body");}
 if(raw?.action==="profile"){
  const p=taxProfileInput.safeParse(raw.data);if(!p.success)return fail(p.error.issues[0]?.message||"Invalid tax profile.");
  const d=p.data;
  try{
   db.prepare(`INSERT INTO tax_profiles(user_id,legal_name,address,gstin,state_code,registration_type,default_tax_rate,tax_inclusive,updated_at)
    VALUES(?,?,?,?,?,?,?,?,CURRENT_TIMESTAMP) ON CONFLICT(user_id) DO UPDATE SET legal_name=excluded.legal_name,address=excluded.address,gstin=excluded.gstin,state_code=excluded.state_code,registration_type=excluded.registration_type,default_tax_rate=excluded.default_tax_rate,tax_inclusive=excluded.tax_inclusive,updated_at=CURRENT_TIMESTAMP`)
    .run(user.id,d.legalName,d.address,d.gstin||null,d.stateCode,d.registrationType,d.defaultTaxRate,d.taxInclusive?1:0);
   return NextResponse.json({saved:true});
  }catch(e){return fail(e instanceof Error?e.message:"Could not save tax profile.",409);}
 }
 if(raw?.action==="issue-invoice"){
  const p=invoiceInput.safeParse(raw.data);if(!p.success)return fail(p.error.issues[0]?.message||"Invalid invoice request.");
  const d=p.data;
  try{
   const result=db.transaction(()=>{
    const profile=db.prepare("SELECT legal_name as legalName,address,gstin,state_code as stateCode,registration_type as registrationType,default_tax_rate as taxRate,tax_inclusive as taxInclusive FROM tax_profiles WHERE user_id=?").get(user.id) as any;
    if(!profile)throw new Error("Configure the business tax profile before issuing an invoice.");
    const order=db.prepare("SELECT id,order_number as orderNumber,subtotal,status FROM sales_orders WHERE id=? AND user_id=? AND outlet_id=?").get(d.orderId,user.id,user.outletId) as any;
    if(!order)throw new Error("Order not found.");
    if(order.status==="voided")throw new Error("Cannot issue an invoice for a voided order.");
    if(db.prepare("SELECT id FROM tax_invoices WHERE user_id=? AND outlet_id=? AND order_id=?").get(user.id,user.outletId,d.orderId))throw new Error("An invoice already exists for this order. Use a credit note workflow for corrections.");
    const paid=db.prepare("SELECT COALESCE(SUM(amount),0) as amount FROM sales_payments WHERE user_id=? AND outlet_id=? AND order_id=? AND status='captured'").get(user.id,user.outletId,d.orderId) as {amount:number};
    const calculation=calculateTaxInvoice({subtotal:order.subtotal,taxRate:profile.taxRate,taxInclusive:!!profile.taxInclusive,supplierState:profile.stateCode,placeOfSupplyState:d.placeOfSupplyState,registrationType:profile.registrationType});
    if(paid.amount>0&&Math.abs(calculation.grandTotal-order.subtotal)>0.009)throw new Error("Invoice tax changes the order total, but payment has already been captured. Configure tax before taking payment.");
    const fy=financialYear(),last=db.prepare("SELECT COUNT(*) as count FROM tax_invoices WHERE user_id=? AND outlet_id=? AND financial_year=?").get(user.id,user.outletId,fy) as {count:number};
    const number=nextInvoiceNumber(last.count,fy),id=randomUUID();
    const docType=profile.registrationType==="regular"?"tax_invoice":"bill_of_supply";
    const recipient={name:d.recipientName||"Walk-in customer",address:d.recipientAddress||"",gstin:d.recipientGstin||null};
    const supplier={legalName:profile.legalName,address:profile.address,gstin:profile.gstin||null,registrationType:profile.registrationType};
    db.prepare(`INSERT INTO tax_invoices(id,user_id,outlet_id,order_id,document_number,financial_year,document_type,supplier_snapshot,recipient_snapshot,place_of_supply_state,taxable_value,cgst_rate,sgst_rate,igst_rate,cgst_amount,sgst_amount,igst_amount,total_tax,grand_total)
     VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`).run(id,user.id,user.outletId,d.orderId,number,fy,docType,JSON.stringify(supplier),JSON.stringify(recipient),d.placeOfSupplyState,calculation.taxableValue,calculation.cgstRate,calculation.sgstRate,calculation.igstRate,calculation.cgstAmount,calculation.sgstAmount,calculation.igstAmount,calculation.totalTax,calculation.grandTotal);
    const lines=db.prepare("SELECT item_name as description,quantity,unit_price as unitPrice,line_total as lineTotal FROM sales_order_lines l JOIN sales_orders o ON o.id=l.order_id WHERE l.order_id=? AND o.user_id=? AND o.outlet_id=?").all(d.orderId,user.id,user.outletId) as Array<{description:string;quantity:number;unitPrice:number;lineTotal:number}>;
    const insert=db.prepare("INSERT INTO tax_invoice_lines(id,invoice_id,description,quantity,unit_price,taxable_value) VALUES(?,?,?,?,?,?)");
    for(const line of lines){const lineTaxable=profile.taxInclusive?line.lineTotal/(1+profile.taxRate/100):line.lineTotal;insert.run(randomUUID(),id,line.description,line.quantity,line.unitPrice,Math.round((lineTaxable+Number.EPSILON)*100)/100);}
    if(Math.abs(calculation.grandTotal-order.subtotal)>0.009)db.prepare("UPDATE sales_orders SET subtotal=?,updated_at=CURRENT_TIMESTAMP WHERE id=? AND user_id=? AND outlet_id=?").run(calculation.grandTotal,d.orderId,user.id,user.outletId);
    db.prepare("INSERT INTO pos_audit_events(id,user_id,outlet_id,order_id,event_type,metadata) VALUES(?,?,?,?,?,?)").run(randomUUID(),user.id,user.outletId,d.orderId,"tax_document_issued",JSON.stringify({invoiceId:id,documentNumber:number,documentType:docType,grandTotal:calculation.grandTotal}));
    return {id,documentNumber:number,documentType:docType,...calculation};
   })();
   return NextResponse.json(result,{status:201});
  }catch(e){return fail(e instanceof Error?e.message:"Could not issue invoice.",409);}
 }
 return fail("Unknown tax action.");
}
