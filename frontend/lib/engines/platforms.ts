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
 return {orders:d.orders.length,onTimeOrders:onTime,lateOrders:d.orders.length-onTime,onTimeRatePercent:rounded(onTime/d.orders.length*100),averageActualMinutes:rounded(d.orders.reduce((s,o)=>s+o.actualMinutes,0)/d.orders.length),averageDelayMinutes:rounded(delays.reduce((s,v)=>s+v,0)/delays.length),averageLateMinutes:rounded(delays.filter(v=>v>0).reduce((s,v)=>s+v,0)/Math.max(1,delays.filter(v=>v>0).length)),medianDelayMinutes:rounded(sorted.length%2?sorted[(sorted.length-1)/2]:(sorted[sorted.length/2-1]+sorted[sorted.length/2])/2),worstDelayMinutes:rounded(Math.max(0,...delays))};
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

export const orderAccuracyInput=z.object({auditedOrders:boundedCount,accurateOrders:boundedCount,missingItems:boundedCount.default(0),wrongItems:boundedCount.default(0),packagingErrors:boundedCount.default(0),otherErrors:boundedCount.default(0)}).strict().superRefine((d,c)=>{if(d.accurateOrders>d.auditedOrders)c.addIssue({code:"custom",path:["accurateOrders"],message:"Accurate orders cannot exceed audited orders."});});
export function calculateOrderAccuracy(input:unknown){
 const d=orderAccuracyInput.parse(input),errors=d.auditedOrders-d.accurateOrders;
 return {auditedOrders:d.auditedOrders,accurateOrders:d.accurateOrders,inaccurateOrders:errors,accuracyPercent:d.auditedOrders?rounded(d.accurateOrders/d.auditedOrders*100):0,errorRatePercent:d.auditedOrders?rounded(errors/d.auditedOrders*100):0,errorBreakdown:{missingItems:d.missingItems,wrongItems:d.wrongItems,packagingErrors:d.packagingErrors,otherErrors:d.otherErrors}};
}


const outletRow=z.object({platform:z.string().trim().min(2).max(60),outlet:z.string().trim().min(1).max(120),grossSales:money,restaurantDiscount:money.default(0),commission:money,commissionGst:money.default(0),otherFees:money.default(0),adSpend:money.default(0),refunds:money.default(0),packagingCost:money.default(0),foodCost:money,laborCost:money.default(0),otherDirectCost:money.default(0)}).strict();
export function calculatePlatformProfitability(input:unknown){
 const d=z.object({rows:z.array(outletRow).min(1).max(500)}).strict().parse(input);
 const rows=d.rows.map(x=>{const netSales=x.grossSales-x.restaurantDiscount-x.refunds;const platformCost=x.commission+x.commissionGst+x.otherFees+x.adSpend;const directCost=x.foodCost+x.packagingCost+x.laborCost+x.otherDirectCost;const contribution=netSales-platformCost-directCost;return {...x,netSales:rounded(netSales),platformCost:rounded(platformCost),directCost:rounded(directCost),contribution:rounded(contribution),contributionMarginPercent:netSales?rounded(contribution/netSales*100):null,platformCostPercent:netSales?rounded(platformCost/netSales*100):null};});
 const total=rows.reduce((a,x)=>({sales:a.sales+x.netSales,contribution:a.contribution+x.contribution}),{sales:0,contribution:0});
 return {rows,totalNetSales:rounded(total.sales),totalContribution:rounded(total.contribution),weightedContributionMarginPercent:total.sales?rounded(total.contribution/total.sales*100):null,mostProfitable: [...rows].sort((a,b)=>b.contribution-a.contribution)[0].platform+" · "+[...rows].sort((a,b)=>b.contribution-a.contribution)[0].outlet};
}

export function calculatePackagingCost(input:unknown){
 const d=z.object({entries:z.array(z.object({date:z.string().date(),platform:z.string().trim().min(2),outlet:z.string().trim().min(1),orders:boundedCount,materials:z.array(z.object({material:z.string().trim().min(1),quantity:boundedCount,unitCost:money}).strict()).min(1).max(100)}).strict()).min(1).max(1000)}).strict().parse(input);
 const rows=d.entries.map(x=>{const cost=x.materials.reduce((s,m)=>s+m.quantity*m.unitCost,0);return {...x,packagingCost:rounded(cost),costPerOrder:x.orders?rounded(cost/x.orders):null,unitsUsed:x.materials.reduce((s,m)=>s+m.quantity,0)};});
 const orders=rows.reduce((s,x)=>s+x.orders,0),cost=rows.reduce((s,x)=>s+x.packagingCost,0);
 return {entries:rows,totalOrders:orders,totalPackagingCost:rounded(cost),weightedPackagingCostPerOrder:orders?rounded(cost/orders):null,totalPackagingUnits:rows.reduce((s,x)=>s+x.unitsUsed,0)};
}

export function calculateMenuListingChecklist(input:unknown){
 const d=z.object({listings:z.array(z.object({item:z.string().trim().min(1),platform:z.string().trim().min(2),available:z.boolean(),correctCategory:z.boolean(),accurateName:z.boolean(),descriptionComplete:z.boolean(),currentImages:z.boolean(),priceVerified:z.boolean(),modifiersConfigured:z.boolean(),dietaryAllergensDeclared:z.boolean(),prepTimeSet:z.boolean()}).strict()).min(1).max(1000)}).strict().parse(input);
 const checks=["available","correctCategory","accurateName","descriptionComplete","currentImages","priceVerified","modifiersConfigured","dietaryAllergensDeclared","prepTimeSet"] as const;
 const rows=d.listings.map(x=>{const passed=checks.filter(k=>x[k]).length;return {...x,checksPassed:passed,totalChecks:checks.length,readinessPercent:rounded(passed/checks.length*100),missingActions:checks.filter(k=>!x[k])};});
 return {listings:rows,totalListings:rows.length,averageReadinessPercent:rounded(rows.reduce((s,x)=>s+x.readinessPercent,0)/rows.length),readyListings:rows.filter(x=>x.readinessPercent===100).length,blockedListings:rows.filter(x=>!x.available||!x.priceVerified||!x.dietaryAllergensDeclared).map(x=>x.item)};
}

export function calculatePayoutCycle(input:unknown){
 const d=z.object({cycles:z.array(z.object({platform:z.string().trim().min(2),periodStart:z.string().date(),periodEnd:z.string().date(),expectedPayout:money,actualPayout:money,creditedDate:z.string().date().optional(),bankReference:z.string().trim().max(120).optional()}).strict()).min(1).max(500)}).strict().parse(input);
 const rows=d.cycles.map(x=>{if(x.periodEnd<x.periodStart)throw new Error("Payout period end cannot precede period start.");if(x.creditedDate&&x.creditedDate<x.periodEnd)throw new Error("Bank credit date cannot precede payout period end.");const variance=rounded(x.actualPayout-x.expectedPayout),daysOutstanding=x.creditedDate?Math.max(0,Math.round((Date.parse(x.creditedDate)-Date.parse(x.periodEnd))/86400000)):Math.max(0,Math.round((Date.now()-Date.parse(x.periodEnd))/86400000));return {...x,variance,daysToCredit:x.creditedDate?daysOutstanding:null,daysOutstanding:x.creditedDate?0:daysOutstanding,status:!x.creditedDate?"Awaiting credit":Math.abs(variance)<0.01?"Reconciled":"Variance"};});
 return {cycles:rows,totalExpected:rounded(rows.reduce((s,x)=>s+x.expectedPayout,0)),totalActual:rounded(rows.reduce((s,x)=>s+x.actualPayout,0)),totalVariance:rounded(rows.reduce((s,x)=>s+x.variance,0)),awaitingCredit:rows.filter(x=>!x.creditedDate).length,varianceCycles:rows.filter(x=>x.status==="Variance").length};
}

export function calculateKitchenBrandComparison(input:unknown){
 const d=z.object({units:z.array(z.object({brand:z.string().trim().min(1),kitchen:z.string().trim().min(1),platform:z.string().trim().min(2),sales:money,orders:boundedCount,foodCost:money,packagingCost:money,commissionAndFees:money,laborCost:money,occupancyAndOtherCost:money}).strict()).min(1).max(500)}).strict().parse(input);
 const rows=d.units.map(x=>{const cost=x.foodCost+x.packagingCost+x.commissionAndFees+x.laborCost+x.occupancyAndOtherCost;return {...x,totalOperatingCost:rounded(cost),contribution:rounded(x.sales-cost),contributionMarginPercent:x.sales?rounded((x.sales-cost)/x.sales*100):null,averageOrderValue:x.orders?rounded(x.sales/x.orders):null,costPerOrder:x.orders?rounded(cost/x.orders):null};});
 const sales=rows.reduce((s,x)=>s+x.sales,0),contribution=rows.reduce((s,x)=>s+x.contribution,0);
 return {units:rows,totalSales:rounded(sales),totalContribution:rounded(contribution),weightedContributionMarginPercent:sales?rounded(contribution/sales*100):null,topContributionUnit:[...rows].sort((a,b)=>b.contribution-a.contribution)[0]};
}

export function calculateDarkStorePerformance(input:unknown){
 const d=z.object({locations:z.array(z.object({location:z.string().trim().min(1),period:z.string().trim().min(1),sales:money,orders:boundedCount,foodCost:money,platformFees:money,packagingCost:money,deliveryCost:money,laborCost:money,rentAndUtilities:money,areaSqFt:z.number().positive(),averageDeliveryMinutes:finiteMinutes,onTimeOrders:boundedCount}).strict()).min(1).max(300)}).strict();
 const data=d.parse(input);
 const rows=data.locations.map(x=>{if(x.onTimeOrders>x.orders)throw new Error("On-time orders cannot exceed total orders.");const cost=x.foodCost+x.platformFees+x.packagingCost+x.deliveryCost+x.laborCost+x.rentAndUtilities;return {...x,totalCost:rounded(cost),contribution:rounded(x.sales-cost),contributionMarginPercent:x.sales?rounded((x.sales-cost)/x.sales*100):null,revenuePerSqFt:rounded(x.sales/x.areaSqFt),costPerOrder:x.orders?rounded(cost/x.orders):null,onTimeRatePercent:x.orders?rounded(x.onTimeOrders/x.orders*100):null};});
 return {locations:rows,topContributionLocation:[...rows].sort((a,b)=>b.contribution-a.contribution)[0].location,totalSales:rounded(rows.reduce((s,x)=>s+x.sales,0)),totalContribution:rounded(rows.reduce((s,x)=>s+x.contribution,0))};
}

export function calculateAggregatorDisputes(input:unknown){
 const d=z.object({cases:z.array(z.object({caseId:z.string().trim().min(1),platform:z.string().trim().min(2),raisedDate:z.string().date(),reason:z.enum(["Missing payout","Incorrect commission","Refund dispute","Cancellation penalty","Ad billing","Order issue","Other"]),claimedAmount:money,recoveredAmount:money,status:z.enum(["Open","Under review","Resolved","Rejected","Withdrawn"]),resolvedDate:z.string().date().optional(),reference:z.string().trim().max(120).optional()}).strict()).min(1).max(2000)}).strict().parse(input);
 const rows=d.cases.map(x=>{if(x.recoveredAmount>x.claimedAmount)throw new Error("Recovered amount cannot exceed claimed amount.");if(x.resolvedDate&&x.resolvedDate<x.raisedDate)throw new Error("Resolution date cannot precede raised date.");const ageDays=Math.max(0,Math.round(((x.resolvedDate?Date.parse(x.resolvedDate):Date.now())-Date.parse(x.raisedDate))/86400000));return {...x,outstandingAmount:rounded(x.claimedAmount-x.recoveredAmount),ageDays};});
 const claimed=rows.reduce((s,x)=>s+x.claimedAmount,0),recovered=rows.reduce((s,x)=>s+x.recoveredAmount,0);
 return {cases:rows,caseCount:rows.length,claimedAmount:rounded(claimed),recoveredAmount:rounded(recovered),outstandingAmount:rounded(claimed-recovered),recoveryRatePercent:claimed?rounded(recovered/claimed*100):0,openCases:rows.filter(x=>["Open","Under review"].includes(x.status)).length,over30Days:rows.filter(x=>["Open","Under review"].includes(x.status)&&x.ageDays>30).map(x=>x.caseId)};
}
