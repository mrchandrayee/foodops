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
