import {z} from "zod";
const amount=z.number().finite().nonnegative();
const gstin=z.string().trim().regex(/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/i).optional().or(z.literal(""));
export const gstTransactionInput=z.object({
 documentType:z.enum(["sale","purchase","credit_note","debit_note"]),documentNumber:z.string().trim().min(1).max(40),
 documentDate:z.string().date(),financialYear:z.string().regex(/^\d{4}-\d{2}$/),taxPeriod:z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/),
 partyName:z.string().trim().min(2).max(160),partyGstin:gstin,placeOfSupplyState:z.string().trim().min(2).max(80),
 reverseCharge:z.boolean().default(false),exportSupply:z.boolean().default(false),
 taxableValue:amount,cgstRate:z.number().min(0).max(100),sgstRate:z.number().min(0).max(100),igstRate:z.number().min(0).max(100),
 hsnSac:z.string().trim().min(4).max(12),description:z.string().trim().min(2).max(240),
 quantity:z.number().positive().finite(),unit:z.string().trim().min(1).max(20),
 itcEligible:z.boolean().default(false),itcBlockedReason:z.string().trim().max(240).optional(),claimedItc:amount.default(0),gstr2bTax:amount.optional(),
 tdsSection:z.string().trim().max(20).optional(),tdsRate:z.number().min(0).max(100).optional(),
 ewayRequired:z.boolean().default(false),ewayBillNumber:z.string().trim().max(32).optional(),ewayStatus:z.enum(["not_required","pending","generated","cancelled"]).default("not_required"),
 notes:z.string().trim().max(500).optional()
}).strict().superRefine((d,ctx)=>{
 const rates=[d.cgstRate,d.sgstRate,d.igstRate],intra=d.cgstRate>0||d.sgstRate>0,inter=d.igstRate>0;
 if(intra&&inter)ctx.addIssue({code:"custom",message:"Use CGST+SGST for intra-state or IGST for inter-state supply, not both."});
 if(intra&&Math.abs(d.cgstRate-d.sgstRate)>0.0001)ctx.addIssue({code:"custom",message:"CGST and SGST rates must be equal."});
 if(d.documentType==="purchase"&&!d.itcEligible&&d.claimedItc>0)ctx.addIssue({code:"custom",message:"Ineligible purchase cannot have claimed ITC."});
 if(d.documentType!=="purchase"&&d.claimedItc>0)ctx.addIssue({code:"custom",message:"ITC claim is only valid on purchase documents."});
 if(d.documentType==="purchase"&&d.itcEligible&&d.gstr2bTax===undefined)ctx.addIssue({code:"custom",message:"Record the matching GSTR-2B tax amount before marking ITC eligible."});
 if(d.ewayStatus==="generated"&&!d.ewayBillNumber)ctx.addIssue({code:"custom",message:"Enter the e-way bill number when status is generated."});
});
const round=(n:number)=>Math.round((n+Number.EPSILON)*100)/100;
export function calculateGST(input:{taxableValue:number;cgstRate:number;sgstRate:number;igstRate:number;documentType?:string}){
 const {taxableValue,cgstRate,sgstRate,igstRate}=input;
 if([taxableValue,cgstRate,sgstRate,igstRate].some(x=>!Number.isFinite(x)||x<0)||[cgstRate,sgstRate,igstRate].some(x=>x>100))throw new Error("Invalid GST calculation inputs.");
 if((cgstRate>0||sgstRate>0)&&igstRate>0)throw new Error("CGST/SGST and IGST cannot apply together.");
 if(cgstRate!==sgstRate)throw new Error("CGST and SGST rates must be equal.");
 const cgst=round(taxableValue*cgstRate/100),sgst=round(taxableValue*sgstRate/100),igst=round(taxableValue*igstRate/100),tax=round(cgst+sgst+igst);
 const sign=input.documentType==="credit_note"?-1:1;
 return {taxableValue:round(taxableValue)*sign,cgstAmount:cgst*sign,sgstAmount:sgst*sign,igstAmount:igst*sign,totalTax:tax*sign,grandTotal:round((taxableValue+tax)*sign)};
}
export function buildGstr1Summary(rows:any[]){
 const map=new Map<string,any>();for(const x of rows.filter(x=>x.documentType==="sale"||x.documentType==="credit_note")){const key=[x.taxPeriod,x.hsnSac,x.cgstRate,x.sgstRate,x.igstRate,x.partyGstin?"B2B":"B2C"].join("|");const r=map.get(key)||{taxPeriod:x.taxPeriod,hsnSac:x.hsnSac,supplyType:x.partyGstin?"B2B":"B2C",cgstRate:x.cgstRate,sgstRate:x.sgstRate,igstRate:x.igstRate,taxableValue:0,cgst:0,sgst:0,igst:0,totalTax:0,documents:0};for(const [k,v] of [["taxableValue",x.taxableValue],["cgst",x.cgstAmount],["sgst",x.sgstAmount],["igst",x.igstAmount],["totalTax",x.totalTax]] as [string,number][])r[k]+=v;r.documents++;map.set(key,r);}return [...map.values()].map(x=>Object.fromEntries(Object.entries(x).map(([k,v])=>[k,typeof v==="number"?round(v):v])));
}
export function buildGstr3bSummary(rows:any[]){
 const outward=rows.filter(x=>x.documentType==="sale"||x.documentType==="credit_note"),purchase=rows.filter(x=>x.documentType==="purchase");
 const sum=(xs:any[],key:string)=>round(xs.reduce((s,x)=>s+Number(x[key]||0),0));
 const eligible=purchase.filter(x=>x.itcEligible);
 return {outwardTaxableValue:sum(outward,"taxableValue"),outwardCgst:sum(outward,"cgstAmount"),outwardSgst:sum(outward,"sgstAmount"),outwardIgst:sum(outward,"igstAmount"),outwardTax:sum(outward,"totalTax"),eligibleItcCgst:sum(eligible,"cgstAmount"),eligibleItcSgst:sum(eligible,"sgstAmount"),eligibleItcIgst:sum(eligible,"igstAmount"),eligibleItc:sum(eligible,"totalTax"),ineligibleItc:sum(purchase.filter(x=>!x.itcEligible),"totalTax"),netTaxAfterItc:round(sum(outward,"totalTax")-sum(eligible,"claimedItc")),purchaseTax:sum(purchase,"totalTax"),purchaseCount:purchase.length,outwardCount:outward.length};
}
