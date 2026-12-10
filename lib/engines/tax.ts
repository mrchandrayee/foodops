import {z} from "zod";

export const taxProfileInput=z.object({
 legalName:z.string().trim().min(2).max(160),address:z.string().trim().min(5).max(500),
 gstin:z.string().trim().toUpperCase().regex(/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/).optional().or(z.literal("")),
 stateCode:z.string().regex(/^([0-9]{2})$/),registrationType:z.enum(["regular","composition","unregistered"]),
 defaultTaxRate:z.number().min(0).max(100),taxInclusive:z.boolean().default(false)
}).strict().superRefine((d,ctx)=>{
 if(d.registrationType==="regular"&&!d.gstin)ctx.addIssue({code:"custom",path:["gstin"],message:"GSTIN is required for regular registration."});
 if(d.registrationType!=="regular"&&d.defaultTaxRate!==0)ctx.addIssue({code:"custom",path:["defaultTaxRate"],message:"Composition and unregistered profiles cannot collect GST separately."});
 if(d.gstin&&d.gstin.slice(0,2)!==d.stateCode)ctx.addIssue({code:"custom",path:["stateCode"],message:"GSTIN state code must match supplier state code."});
});
export const invoiceInput=z.object({
 orderId:z.string().uuid(),recipientName:z.string().trim().max(160).optional(),recipientAddress:z.string().trim().max(500).optional(),
 recipientGstin:z.string().trim().toUpperCase().regex(/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/).optional().or(z.literal("")),
 placeOfSupplyState:z.string().regex(/^([0-9]{2})$/)
}).strict();
export function calculateTaxInvoice(args:{subtotal:number;taxRate:number;taxInclusive:boolean;supplierState:string;placeOfSupplyState:string;registrationType:"regular"|"composition"|"unregistered"}){
 const round=(n:number)=>Math.round((n+Number.EPSILON)*100)/100;
 if(!Number.isFinite(args.subtotal)||args.subtotal<0)throw new Error("Invoice subtotal must be non-negative.");
 if(!Number.isFinite(args.taxRate)||args.taxRate<0||args.taxRate>100)throw new Error("Invalid configured GST rate.");
 if(args.registrationType!=="regular"&&args.taxRate!==0)throw new Error("Composition and unregistered profiles cannot collect GST separately.");
 const taxableValue=args.taxInclusive?round(args.subtotal/(1+args.taxRate/100)):round(args.subtotal);
 const totalTax=args.registrationType==="regular"?round(args.taxInclusive?args.subtotal-taxableValue:taxableValue*args.taxRate/100):0;
 const grandTotal=round(args.taxInclusive?args.subtotal:taxableValue+totalTax);
 const interstate=args.supplierState!==args.placeOfSupplyState;
 const cgstAmount=interstate?0:round(totalTax/2),sgstAmount=interstate?0:round(totalTax-cgstAmount),igstAmount=interstate?totalTax:0;
 return {taxableValue,cgstRate:interstate?0:args.taxRate/2,sgstRate:interstate?0:args.taxRate/2,igstRate:interstate?args.taxRate:0,cgstAmount,sgstAmount,igstAmount,totalTax,grandTotal};
}
export function financialYear(date=new Date()){const year=date.getFullYear(),month=date.getMonth()+1,start=month>=4?year:year-1;return `${start}-${String(start+1).slice(-2)}`;}
export function nextInvoiceNumber(last:number,fy:string){return `FO/${fy}/${String(last+1).padStart(6,"0")}`;}
