import {z} from "zod";

export const supplierInput=z.object({
 code:z.string().trim().min(1).max(32),name:z.string().trim().min(2).max(120),
 contactName:z.string().trim().max(100).optional(),phone:z.string().trim().max(24).optional(),
 email:z.email().optional(),gstNumber:z.string().trim().max(15).optional(),
 paymentTermsDays:z.number().int().min(0).max(365).default(0),
 category:z.string().trim().max(80).default("General"),address:z.string().trim().max(250).optional(),city:z.string().trim().max(100).optional(),state:z.string().trim().max(100).optional(),leadTimeDays:z.number().nonnegative().default(0),rating:z.number().min(0).max(5).default(0)
}).strict();
export const purchaseOrderInput=z.object({
 poNumber:z.string().trim().min(1).max(40),supplierId:z.string().uuid(),
 orderDate:z.string().date(),expectedDate:z.string().date().optional(),notes:z.string().trim().max(500).optional(),
 lines:z.array(z.object({itemId:z.string().uuid(),quantity:z.number().positive(),unitCost:z.number().nonnegative()}).strict()).min(1).max(100)
}).strict().superRefine((d,ctx)=>{if(d.expectedDate&&d.expectedDate<d.orderDate)ctx.addIssue({code:"custom",path:["expectedDate"],message:"Expected date cannot be before order date."});});
export const goodsReceiptInput=z.object({
 grnNumber:z.string().trim().min(1).max(40),poId:z.string().uuid(),receivedDate:z.string().date(),
 invoiceNumber:z.string().trim().max(80).optional(),notes:z.string().trim().max(500).optional(),
 lines:z.array(z.object({poLineId:z.string().uuid(),quantity:z.number().positive(),unitCost:z.number().nonnegative().optional(),batchCode:z.string().trim().max(80).optional(),expiryDate:z.string().date().optional()}).strict()).min(1).max(100)
}).strict().superRefine((d,ctx)=>{
 for(const [index,line] of d.lines.entries()){
  if(line.expiryDate&&line.expiryDate<d.receivedDate)ctx.addIssue({code:"custom",path:["lines",index,"expiryDate"],message:"Expiry date cannot be before goods received date."});
 }
});
export function calculatePurchaseOrderTotal(lines:Array<{quantity:number;unitCost:number}>){
 return round(lines.reduce((sum,line)=>sum+line.quantity*line.unitCost,0));
}
function round(n:number){return Math.round((n+Number.EPSILON)*100)/100;}

export const purchaseReturnInput=z.object({
 supplierId:z.string().uuid(),poId:z.string().uuid().optional(),returnNumber:z.string().trim().min(1).max(80),returnDate:z.string().date(),
 reason:z.enum(["Damaged","Expired","Incorrect item","Quality rejection","Excess supply","Other"]),notes:z.string().trim().max(1000).optional(),
 lines:z.array(z.object({itemId:z.string().uuid(),quantity:z.number().positive(),unitCost:z.number().nonnegative().optional(),batchCode:z.string().trim().max(80).optional()}).strict()).min(1).max(200)
}).strict();
export function calculatePurchaseReturnTotal(lines:Array<{quantity:number;unitCost:number}>){
 return round(lines.reduce((sum,line)=>sum+line.quantity*line.unitCost,0));
}

export const bulkSavingsSchema=z.object({quantity:z.number().finite().positive(),currentUnitPrice:z.number().finite().nonnegative(),bulkUnitPrice:z.number().finite().nonnegative(),additionalCost:z.number().finite().nonnegative().default(0),wastagePercent:z.number().min(0).max(100).default(0)}).strict();
export function calculateBulkOrderSavings(input:unknown){
 const d=bulkSavingsSchema.parse(input),currentCost=d.quantity*d.currentUnitPrice,bulkCost=d.quantity*d.bulkUnitPrice+d.additionalCost,usableQuantity=d.quantity*(1-d.wastagePercent/100);
 return {currentCost:round(currentCost),bulkCost:round(bulkCost),grossSavings:round(currentCost-bulkCost),savingsPercent:currentCost?round((currentCost-bulkCost)/currentCost*100):0,usableQuantity:round(usableQuantity),effectiveCostPerUsableUnit:usableQuantity?round(bulkCost/usableQuantity):0};
}
const quoteSchema=z.object({supplierName:z.string().trim().min(1),itemId:z.string().trim().min(1),unitPrice:z.number().finite().nonnegative(),minimumOrderQty:z.number().positive(),deliveryDays:z.number().nonnegative(),qualityScore:z.number().min(0).max(5),paymentTermsDays:z.number().int().min(0).max(365),freightCost:z.number().nonnegative()}).strict();
export function calculateVendorQuoteComparison(input:unknown){
 const rows=z.array(quoteSchema).min(1).max(1000).parse(input),groups=new Map<string,typeof rows>();
 for(const row of rows)groups.set(row.itemId,[...(groups.get(row.itemId)||[]),row]);
 return rows.map(row=>{const group=groups.get(row.itemId)!,landedUnitPrice=row.unitPrice+row.freightCost/Math.max(1,row.minimumOrderQty),maxPrice=Math.max(...group.map(x=>x.unitPrice+x.freightCost/Math.max(1,x.minimumOrderQty))),maxLead=Math.max(1,...group.map(x=>x.deliveryDays));const score=(maxPrice?((maxPrice-landedUnitPrice)/maxPrice)*40:0)+(row.qualityScore/5*35)+((maxLead-row.deliveryDays)/maxLead*15)+(Math.min(90,row.paymentTermsDays)/90*10);return {...row,landedUnitPrice:round(landedUnitPrice),weightedScore:round(score)};}).sort((a,b)=>b.weightedScore-a.weightedScore);
}
const scorecardSchema=z.object({priceScore:z.number().min(0).max(100),qualityScore:z.number().min(0).max(100),deliveryScore:z.number().min(0).max(100),serviceScore:z.number().min(0).max(100),complianceScore:z.number().min(0).max(100),weights:z.object({price:z.number().nonnegative(),quality:z.number().nonnegative(),delivery:z.number().nonnegative(),service:z.number().nonnegative(),compliance:z.number().nonnegative()}).strict()}).strict();
export function calculateVendorScorecard(input:unknown){
 const d=scorecardSchema.parse(input),w=d.weights,total=Object.values(w).reduce((s,v)=>s+v,0);if(total<=0)throw new Error("At least one scorecard weight must be greater than zero.");
 return {weightedScore:round((d.priceScore*w.price+d.qualityScore*w.quality+d.deliveryScore*w.delivery+d.serviceScore*w.service+d.complianceScore*w.compliance)/total),totalWeight:round(total)};
}
export function calculateVendorPaymentBalance(input:{amount:number;paidAmount:number;paymentAmount:number}){
 const d=z.object({amount:z.number().nonnegative(),paidAmount:z.number().nonnegative(),paymentAmount:z.number().positive()}).strict().parse(input),outstanding=d.amount-d.paidAmount;
 if(outstanding<0)throw new Error("Paid amount cannot exceed invoice amount.");
 if(d.paymentAmount>outstanding+1e-8)throw new Error("Payment exceeds outstanding balance.");
 const paidAmount=round(d.paidAmount+d.paymentAmount),balance=round(d.amount-paidAmount);
 return {paidAmount,outstanding:balance,status:balance<=0.01?"paid":"part_paid"};
}
export function calculateContractRenewal(input:{startDate:string;endDate:string;renewalNoticeDays:number;asOf:string}){
 const d=z.object({startDate:z.string().date(),endDate:z.string().date(),renewalNoticeDays:z.number().int().min(0).max(365),asOf:z.string().date()}).strict().parse(input);
 if(d.endDate<d.startDate)throw new Error("Contract end date cannot precede start date.");
 const daysToExpiry=Math.ceil((Date.parse(d.endDate+"T00:00:00Z")-Date.parse(d.asOf+"T00:00:00Z"))/86400000);
 return {daysToExpiry,noticeWindowOpen:daysToExpiry<=d.renewalNoticeDays,expired:daysToExpiry<0,status:daysToExpiry<0?"Expired":daysToExpiry<=d.renewalNoticeDays?"Renewal action required":"Active"};
}
export function calculateNegotiationOutcome(input:{quotedPrice:number;targetPrice:number;agreedPrice?:number}){
 const d=z.object({quotedPrice:z.number().nonnegative(),targetPrice:z.number().nonnegative(),agreedPrice:z.number().nonnegative().optional()}).strict().parse(input),finalPrice=d.agreedPrice??d.quotedPrice;
 return {quotedPrice:d.quotedPrice,targetPrice:d.targetPrice,finalPrice,discountFromQuote:round(d.quotedPrice-finalPrice),discountPercent:d.quotedPrice?round((d.quotedPrice-finalPrice)/d.quotedPrice*100):0,targetAchieved:finalPrice<=d.targetPrice};
}
export function calculateRequisitionTotal(lines:{quantity:number;estimatedUnitCost:number}[]){
 const d=z.array(z.object({quantity:z.number().positive(),estimatedUnitCost:z.number().nonnegative()}).strict()).min(1).parse(lines);
 return {lineCount:d.length,totalQuantity:round(d.reduce((s,x)=>s+x.quantity,0)),estimatedTotal:round(d.reduce((s,x)=>s+x.quantity*x.estimatedUnitCost,0))};
}
export function calculateMarketPriceComparison(rows:{sourceName:string;marketType:"local"|"wholesale"|"online"|"mandi";unitPrice:number}[]){
 const d=z.array(z.object({sourceName:z.string().trim().min(1),marketType:z.enum(["local","wholesale","online","mandi"]),unitPrice:z.number().nonnegative()}).strict()).min(1).parse(rows),prices=d.map(x=>x.unitPrice),average=prices.reduce((s,x)=>s+x,0)/prices.length,best=d.reduce((a,b)=>b.unitPrice<a.unitPrice?b:a);
 return {sources:d.length,averagePrice:round(average),lowestPrice:best.unitPrice,lowestSource:best.sourceName,highestPrice:Math.max(...prices),spread:round(Math.max(...prices)-Math.min(...prices)),sourcesCompared:d.map(x=>({...x,varianceToAverage:round(x.unitPrice-average)}))};
}
export function calculatePurchaseOrderTotals(lines:Array<{quantity:number;unitCost:number;taxPercent?:number}>,freightCost=0){
 const d=z.object({lines:z.array(z.object({quantity:z.number().positive(),unitCost:z.number().nonnegative(),taxPercent:z.number().min(0).max(100).default(0)}).strict()).min(1),freightCost:z.number().nonnegative().default(0)}).strict().parse({lines,freightCost});
 const subtotal=d.lines.reduce((s,x)=>s+x.quantity*x.unitCost,0),tax=d.lines.reduce((s,x)=>s+x.quantity*x.unitCost*x.taxPercent/100,0);
 return {lineCount:d.lines.length,subtotal:round(subtotal),tax:round(tax),freightCost:round(d.freightCost),grandTotal:round(subtotal+tax+d.freightCost)};
}
export function calculateGrnVariance(input:{orderedQuantity:number;receivedQuantity:number;acceptedQuantity:number;rejectedQuantity:number}){
 const d=z.object({orderedQuantity:z.number().nonnegative(),receivedQuantity:z.number().nonnegative(),acceptedQuantity:z.number().nonnegative(),rejectedQuantity:z.number().nonnegative()}).strict().parse(input);
 if(Math.abs(d.acceptedQuantity+d.rejectedQuantity-d.receivedQuantity)>1e-8)throw new Error("Accepted plus rejected quantity must equal received quantity.");
 if(d.receivedQuantity>d.orderedQuantity+1e-8)throw new Error("Received quantity cannot exceed ordered quantity without an approved over-delivery.");
 return {shortReceived:round(Math.max(0,d.orderedQuantity-d.receivedQuantity)),acceptedQuantity:d.acceptedQuantity,rejectedQuantity:d.rejectedQuantity,acceptancePercent:d.receivedQuantity?round(d.acceptedQuantity/d.receivedQuantity*100):0,receiptStatus:d.receivedQuantity===d.orderedQuantity?"Complete":d.receivedQuantity===0?"Not received":"Partial"};
}

export function validateAlternateVendorMapping(input:{itemId:string;primarySupplierId:string;alternateSupplierId:string;priority:number}){
 const d=z.object({itemId:z.string().uuid(),primarySupplierId:z.string().uuid(),alternateSupplierId:z.string().uuid(),priority:z.number().int().positive()}).strict().parse(input);
 if(d.primarySupplierId===d.alternateSupplierId)throw new Error("Primary and alternate vendors must be different.");
 return {...d,valid:true};
}
