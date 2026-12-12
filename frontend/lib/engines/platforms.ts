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

const boundedCount=z.number().int().nonnegative().max(100000000);
const finiteMinutes=z.number().finite().min(0).max(1440);
const rounded=(n:number)=>Math.round((n+Number.EPSILON)*100)/100;

export const deliveryPerformanceInput=z.object({
 orders:z.array(z.object({orderId:z.string().trim().min(1).max(100),promisedMinutes:finiteMinutes,actualMinutes:finiteMinutes}).strict()).min(1).max(100000),
 onTimeToleranceMinutes:finiteMinutes.default(0)
}).strict();
export function calculateDeliveryPerformance(input:unknown){
 const d=deliveryPerformanceInput.parse(input);
 const delays=d.orders.map(o=>o.actualMinutes-o.promisedMinutes);
 const sorted=[...delays].sort((a,b)=>a-b);
 const onTime=d.orders.filter(o=>o.actualMinutes<=o.promisedMinutes+d.onTimeToleranceMinutes).length;
 return {orders:d.orders.length,onTimeOrders:onTime,lateOrders:d.orders.length-onTime,onTimeRatePercent:rounded(onTime/d.orders.length*100),averageActualMinutes:rounded(d.orders.reduce((s,o)=>s+o.actualMinutes,0)/d.orders.length),averageDelayMinutes:rounded(delays.reduce((s,v)=>s+v,0)/delays.length),averageLateMinutes:rounded(delays.filter(v=>v>0).reduce((s,v)=>s+v,0)/Math.max(1,delays.filter(v=>v>0).length)),medianDelayMinutes:rounded(sorted[Math.floor((sorted.length-1)/2)]),worstDelayMinutes:rounded(Math.max(...delays))};
}

export const orderAcceptanceInput=z.object({offeredOrders:boundedCount,acceptedOrders:boundedCount,rejectedOrders:boundedCount,autoRejectedOrders:boundedCount.default(0)}).strict().superRefine((d,c)=>{if(d.acceptedOrders+d.rejectedOrders>d.offeredOrders)c.addIssue({code:"custom",message:"Accepted plus rejected orders cannot exceed offered orders."});if(d.autoRejectedOrders>d.rejectedOrders)c.addIssue({code:"custom",path:["autoRejectedOrders"],message:"Auto-rejected orders cannot exceed total rejected orders."});});
export function calculateOrderAcceptance(input:unknown){
 const d=orderAcceptanceInput.parse(input),responded=d.acceptedOrders+d.rejectedOrders,unanswered=d.offeredOrders-responded;
 return {offeredOrders:d.offeredOrders,acceptedOrders:d.acceptedOrders,rejectedOrders:d.rejectedOrders,autoRejectedOrders:d.autoRejectedOrders,unansweredOrders:unanswered,acceptanceRatePercent:d.offeredOrders?rounded(d.acceptedOrders/d.offeredOrders*100):0,rejectionRatePercent:d.offeredOrders?rounded(d.rejectedOrders/d.offeredOrders*100):0,autoRejectionSharePercent:d.rejectedOrders?rounded(d.autoRejectedOrders/d.rejectedOrders*100):0,responseRatePercent:d.offeredOrders?rounded(responded/d.offeredOrders*100):0};
}

export const cancellationInput=z.object({totalOrders:boundedCount,cancelledOrders:boundedCount,restaurantCancelled:boundedCount,customerCancelled:boundedCount,platformCancelled:boundedCount}).strict().superRefine((d,c)=>{if(d.cancelledOrders>d.totalOrders)c.addIssue({code:"custom",path:["cancelledOrders"],message:"Cancelled orders cannot exceed total orders."});if(d.restaurantCancelled+d.customerCancelled+d.platformCancelled!==d.cancelledOrders)c.addIssue({code:"custom",message:"Cancellation reason counts must add up exactly to cancelled orders."});});
export function calculateCancellation(input:unknown){
 const d=cancellationInput.parse(input),rate=(n:number)=>d.totalOrders?rounded(n/d.totalOrders*100):0;
 return {totalOrders:d.totalOrders,cancelledOrders:d.cancelledOrders,completedOrders:d.totalOrders-d.cancelledOrders,cancellationRatePercent:rate(d.cancelledOrders),restaurantCancellationRatePercent:rate(d.restaurantCancelled),customerCancellationRatePercent:rate(d.customerCancelled),platformCancellationRatePercent:rate(d.platformCancelled),reasonMix:{restaurant:d.restaurantCancelled,customer:d.customerCancelled,platform:d.platformCancelled}};
}

export const platformRatingInput=z.object({reviews:z.array(z.object({reviewId:z.string().trim().min(1).max(100),stars:z.number().int().min(1).max(5),replied:z.boolean().default(false)}).strict()).min(1).max(100000)}).strict();
export function calculatePlatformRatings(input:unknown){
 const d=platformRatingInput.parse(input),distribution=[1,2,3,4,5].map(stars=>({stars,count:d.reviews.filter(r=>r.stars===stars).length}));
 const total=d.reviews.length,replied=d.reviews.filter(r=>r.replied).length;
 return {reviewCount:total,averageRating:rounded(d.reviews.reduce((s,r)=>s+r.stars,0)/total),distribution,repliedReviews:replied,unrepliedReviews:total-replied,responseRatePercent:rounded(replied/total*100),oneAndTwoStarReviews:distribution[0].count+distribution[1].count};
}

export const platformAdsRoiInput=z.object({adSpend:money,attributedSales:money,contributionMarginPercent:pct,attributedOrders:boundedCount.default(0)}).strict();
export function calculatePlatformAdsRoi(input:unknown){
 const d=platformAdsRoiInput.parse(input),contribution=d.attributedSales*d.contributionMarginPercent/100;
 return {currency:"INR",adSpend:rounded(d.adSpend),attributedSales:rounded(d.attributedSales),roas:d.adSpend?rounded(d.attributedSales/d.adSpend):null,attributedContribution:rounded(contribution),netContributionAfterAds:rounded(contribution-d.adSpend),roiPercent:d.adSpend?rounded((contribution-d.adSpend)/d.adSpend*100):null,costPerAttributedOrder:d.attributedOrders?rounded(d.adSpend/d.attributedOrders):null};
}

export const discountImpactInput=z.object({baselineOrders:boundedCount,baselineAverageOrderValue:money,discountedOrders:boundedCount,discountedAverageOrderValue:money,contributionMarginPercent:pct,discountFunding:z.enum(["restaurant","platform","shared"])}).strict();
export function calculateDiscountImpact(input:unknown){
 const d=discountImpactInput.parse(input),baseSales=d.baselineOrders*d.baselineAverageOrderValue,offerSales=d.discountedOrders*d.discountedAverageOrderValue;
 const baseContribution=baseSales*d.contributionMarginPercent/100,offerContribution=offerSales*d.contributionMarginPercent/100;
 return {currency:"INR",baselineSales:rounded(baseSales),offerPeriodSales:rounded(offerSales),salesChange:rounded(offerSales-baseSales),salesChangePercent:baseSales?rounded((offerSales-baseSales)/baseSales*100):null,baselineContribution:rounded(baseContribution),offerPeriodContributionBeforeOfferFunding:rounded(offerContribution),contributionChangeBeforeOfferFunding:rounded(offerContribution-baseContribution),discountFunding:d.discountFunding,warning:"Incremental offer funding and cannibalization must be reconciled separately; this comparison is not causal attribution."};
}

export const peakHourInput=z.object({hours:z.array(z.object({hour:z.number().int().min(0).max(23),orders:boundedCount,revenue:money,averagePrepMinutes:finiteMinutes.optional()}).strict()).min(1).max(24)}).strict().superRefine((d,c)=>{const hours=d.hours.map(h=>h.hour);if(new Set(hours).size!==hours.length)c.addIssue({code:"custom",message:"Each hour can appear only once."});});
export function calculatePeakHourAnalysis(input:unknown){
 const d=peakHourInput.parse(input),totalOrders=d.hours.reduce((s,h)=>s+h.orders,0),totalRevenue=d.hours.reduce((s,h)=>s+h.revenue,0);
 const ranked=[...d.hours].sort((a,b)=>b.orders-a.orders||b.revenue-a.revenue);
 return {totalOrders,totalRevenue:rounded(totalRevenue),peakHourByOrders:ranked[0].hour,peakHourByRevenue:[...d.hours].sort((a,b)=>b.revenue-a.revenue)[0].hour,hours:d.hours.map(h=>({...h,orderSharePercent:totalOrders?rounded(h.orders/totalOrders*100):0,averageOrderValue:h.orders?rounded(h.revenue/h.orders):0})).sort((a,b)=>a.hour-b.hour)};
}

export const orderAccuracyInput=z.object({auditedOrders:boundedCount,accurateOrders:boundedCount,missingItems:boundedCount.default(0),wrongItems:boundedCount.default(0),packagingErrors:boundedCount.default(0),otherErrors:boundedCount.default(0)}).strict().superRefine((d,c)=>{if(d.accurateOrders>d.auditedOrders)c.addIssue({code:"custom",path:["accurateOrders"],message:"Accurate orders cannot exceed audited orders."});if(d.missingItems+d.wrongItems+d.packagingErrors+d.otherErrors>d.auditedOrders-d.accurateOrders)c.addIssue({code:"custom",message:"Error-category counts cannot exceed the number of inaccurate orders."});});
export function calculateOrderAccuracy(input:unknown){
 const d=orderAccuracyInput.parse(input),errors=d.auditedOrders-d.accurateOrders;
 return {auditedOrders:d.auditedOrders,accurateOrders:d.accurateOrders,inaccurateOrders:errors,accuracyPercent:d.auditedOrders?rounded(d.accurateOrders/d.auditedOrders*100):0,errorRatePercent:d.auditedOrders?rounded(errors/d.auditedOrders*100):0,errorBreakdown:{missingItems:d.missingItems,wrongItems:d.wrongItems,packagingErrors:d.packagingErrors,otherErrors:d.otherErrors}};
}
