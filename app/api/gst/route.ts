import {NextRequest,NextResponse} from "next/server";
import {randomUUID} from "node:crypto";
import {db} from "@/lib/db";
import {getCurrentUser,canAccessArea} from "@/lib/auth";
import {gstTransactionInput,calculateGST,buildGstr1Summary,buildGstr3bSummary} from "@/lib/engines/gst";
export const runtime="nodejs";
const fail=(message:string,status=400)=>NextResponse.json({error:message},{status});
const columns="id,document_type as documentType,document_number as documentNumber,document_date as documentDate,financial_year as financialYear,tax_period as taxPeriod,party_name as partyName,party_gstin as partyGstin,place_of_supply_state as placeOfSupplyState,reverse_charge as reverseCharge,export_supply as exportSupply,taxable_value as taxableValue,cgst_rate as cgstRate,sgst_rate as sgstRate,igst_rate as igstRate,cgst_amount as cgstAmount,sgst_amount as sgstAmount,igst_amount as igstAmount,total_tax as totalTax,grand_total as grandTotal,hsn_sac as hsnSac,description,quantity,unit,itc_eligible as itcEligible,itc_blocked_reason as itcBlockedReason,claimed_itc as claimedItc,gstr2b_tax as gstr2bTax,tds_section as tdsSection,tds_rate as tdsRate,tds_amount as tdsAmount,eway_required as ewayRequired,eway_bill_number as ewayBillNumber,eway_status as ewayStatus,notes,created_at as createdAt";
export async function GET(req:NextRequest){
 const user=await getCurrentUser();if(!user)return fail("Authentication required",401);
 if(!canAccessArea(user,"gst",false))return NextResponse.json({error:"Your workspace role does not have read access to gst."},{status:403});
 const from=req.nextUrl.searchParams.get("from")||new Date().toISOString().slice(0,7),to=req.nextUrl.searchParams.get("to")||from;
 if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(from)||!/^\d{4}-(0[1-9]|1[0-2])$/.test(to)||from>to)return fail("Invalid tax period range.");
 const rows=db.prepare("SELECT "+columns+" FROM gst_transactions WHERE user_id=? AND tax_period BETWEEN ? AND ? ORDER BY document_date DESC,created_at DESC").all(user.id,from,to) as any[];
 const clean=rows.map(x=>({...x,reverseCharge:Boolean(x.reverseCharge),exportSupply:Boolean(x.exportSupply),itcEligible:Boolean(x.itcEligible),ewayRequired:Boolean(x.ewayRequired)}));
 const gstr1=buildGstr1Summary(clean),gstr3b=buildGstr3bSummary(clean);
 const tds=clean.filter(x=>x.tdsAmount>0).reduce((s,x)=>s+x.tdsAmount,0);
 return NextResponse.json({from,to,transactions:clean,gstr1,gstr3b,tdsSummary:{deducted:tds,count:clean.filter(x=>x.tdsAmount>0).length},itcSummary:{eligible:clean.filter(x=>x.documentType==="purchase"&&x.itcEligible).reduce((s,x)=>s+x.totalTax,0),claimed:clean.reduce((s,x)=>s+x.claimedItc,0),pending:clean.filter(x=>x.documentType==="purchase"&&x.itcEligible).reduce((s,x)=>s+Math.max(0,x.totalTax-x.claimedItc),0),gstr2bMismatch:clean.filter(x=>x.documentType==="purchase"&&x.gstr2bTax!==null&&Math.abs(x.gstr2bTax-x.totalTax)>0.01).length}});
}
export async function POST(req:NextRequest){
 const user=await getCurrentUser();if(!user)return fail("Authentication required",401);
 if(!canAccessArea(user,"gst",true))return NextResponse.json({error:"Your workspace role does not have write access to gst."},{status:403});
 if(user.role==="viewer"||u?.role==="viewer")return NextResponse.json({error:"Read-only workspace role cannot modify business data"},{status:403});
 let raw:any;try{raw=await req.json()}catch{return fail("Invalid JSON body");}
 if(raw?.action==="delete"){const id=String(raw.id||"");const r=db.prepare("DELETE FROM gst_transactions WHERE id=? AND user_id=?").run(id,user.id);return r.changes?NextResponse.json({deleted:true}):fail("GST document not found.",404);}
 const p=gstTransactionInput.safeParse(raw?.data);if(!p.success)return fail(p.error.issues[0]?.message||"Invalid GST document.");
 const d=p.data,calc=calculateGST({taxableValue:d.taxableValue,cgstRate:d.cgstRate,sgstRate:d.sgstRate,igstRate:d.igstRate,documentType:d.documentType});
 const tax=calc.totalTax,grand=calc.grandTotal;
 const tdsAmount=d.tdsRate?Math.round((d.taxableValue*d.tdsRate/100+Number.EPSILON)*100)/100:0;
 const id=randomUUID();
 try{
  db.prepare("INSERT INTO gst_transactions(id,user_id,document_type,document_number,document_date,financial_year,tax_period,party_name,party_gstin,place_of_supply_state,reverse_charge,export_supply,taxable_value,cgst_rate,sgst_rate,igst_rate,cgst_amount,sgst_amount,igst_amount,total_tax,grand_total,hsn_sac,description,quantity,unit,itc_eligible,itc_blocked_reason,claimed_itc,gstr2b_tax,tds_section,tds_rate,tds_amount,eway_required,eway_bill_number,eway_status,notes) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)").run(id,user.id,d.documentType,d.documentNumber,d.documentDate,d.financialYear,d.taxPeriod,d.partyName,d.partyGstin||null,d.placeOfSupplyState,d.reverseCharge?1:0,d.exportSupply?1:0,calc.taxableValue,d.cgstRate,d.sgstRate,d.igstRate,calc.cgstAmount,calc.sgstAmount,calc.igstAmount,tax,grand,d.hsnSac,d.description,d.quantity,d.unit,d.itcEligible?1:0,d.itcBlockedReason||null,d.claimedItc,d.gstr2bTax??null,d.tdsSection||null,d.tdsRate??null,tdsAmount,d.ewayRequired?1:0,d.ewayBillNumber||null,d.ewayStatus,d.notes||null);
 }catch(e:any){if(String(e?.message||"").includes("UNIQUE"))return fail("This document number already exists for this document type.",409);throw e;}
 return NextResponse.json({id,...calc,tdsAmount},{status:201});
}