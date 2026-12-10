import {z} from "zod";
const pct=z.number().min(0).max(100),money=z.number().min(0).max(100000000);
export const platformOrderInput=z.object({
 orderDate:z.string().date(),platform:z.string().trim().min(2).max(60),externalOrderId:z.string().trim().min(2).max(100),
 brand:z.string().trim().min(1).max(100).default("Main"),outlet:z.string().trim().min(1).max(120).default("Main"),
 grossOrderValue:money,restaurantDiscount:money.default(0),platformDiscount:money.default(0),
 commissionRate:pct,commissionGstRate:pct.default(18),paymentFee:money.default(0),otherFees:money.default(0),
 adDeduction:money.default(0),refundDeduction:money.default(0),tds:money.default(0),tcs:money.default(0),
 actualPayout:money.optional(),settlementDate:z.string().date().optional(),notes:z.string().trim().max(1000).optional()
}).strict().superRefine((d,c)=>{if(d.restaurantDiscount>d.grossOrderValue)c.addIssue({code:"custom",path:["restaurantDiscount"],message:"Restaurant discount cannot exceed gross order value."});if(d.platformDiscount>d.grossOrderValue)c.addIssue({code:"custom",path:["platformDiscount"],message:"Platform discount cannot exceed gross order value."});if(d.actualPayout!==undefined&&!d.settlementDate)c.addIssue({code:"custom",path:["settlementDate"],message:"Settlement date is required when actual payout is entered."});});
export function calculatePlatformPayout(d:{grossOrderValue:number;restaurantDiscount:number;commissionRate:number;commissionGstRate:number;paymentFee:number;otherFees:number;adDeduction:number;refundDeduction:number;tds:number;tcs:number}){
 const round=(n:number)=>Math.round((n+Number.EPSILON)*100)/100;
 const commissionBase=Math.max(0,d.grossOrderValue-d.restaurantDiscount);
 const commission=round(commissionBase*d.commissionRate/100);
 const commissionGst=round(commission*d.commissionGstRate/100);
 const fees=round(d.paymentFee+d.otherFees);
 const deductions=round(d.restaurantDiscount+commission+commissionGst+fees+d.adDeduction+d.refundDeduction+d.tds+d.tcs);
 return {commissionBase,commission,commissionGst,feeTotal:fees,totalDeductions:deductions,expectedPayout:round(d.grossOrderValue-deductions)};
}
export const payoutBatchInput=z.object({platform:z.string().trim().min(2).max(60),periodStart:z.string().date(),periodEnd:z.string().date(),grossSales:money,expectedPayout:money,actualPayout:money,bankReference:z.string().trim().max(120).optional(),bankCreditDate:z.string().date().optional(),notes:z.string().trim().max(1000).optional()}).strict().superRefine((d,c)=>{if(d.periodEnd<d.periodStart)c.addIssue({code:"custom",path:["periodEnd"],message:"Period end must not precede period start."});});
