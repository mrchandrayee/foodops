import {z} from "zod";
const n=z.number().nonnegative();
const pct=z.number().min(0).max(100);
const base=z.object({date:z.string().min(1),outlet:z.string().trim().min(1).max(100)}).passthrough();
const r=(x:number)=>Math.round((x+Number.EPSILON)*100)/100;
export function runBeverageTool(name:string,input:unknown){
 switch(name){
 case "Bar Inventory Tracker":{
 const d=base.extend({brand:z.string().min(1),category:z.string().min(1),openingMl:n,purchasedMl:n,pouredMl:n,closingMl:n,bottleCost:n}).parse(input);
 const available=d.openingMl+d.purchasedMl,expected=available-d.pouredMl,variance=d.closingMl-expected,variancePct=available?r(variance/available*100):0;
 return {currency:"INR",availableMl:available,theoreticalClosingMl:r(expected),actualClosingMl:d.closingMl,varianceMl:r(variance),variancePercent:variancePct,varianceCost:r(variance*d.bottleCost/Math.max(available,1)),status:Math.abs(variancePct)<=1?"Within tolerance":"Investigate variance"};
 }
 case "Liquor License Compliance Checklist":{
 const d=z.object({outlet:z.string().min(1),checkedBy:z.string().min(1),checklistDate:z.string().min(1),licenseNumber:z.string().min(1),expiryDate:z.string().min(1),permittedHours:z.boolean(),displayedLicense:z.boolean(),validRecords:z.boolean(),ageChecks:z.boolean(),authorizedArea:z.boolean(),purchaseSalesRegister:z.boolean(),stockRegister:z.boolean(),staffBriefed:z.boolean(),advertisingCompliant:z.boolean(),remarks:z.string().max(2000).default("")}).parse(input);
 const checks=["permittedHours","displayedLicense","validRecords","ageChecks","authorizedArea","purchaseSalesRegister","stockRegister","staffBriefed","advertisingCompliant"] as const;
 const done=checks.filter(k=>d[k]).length,expired=d.expiryDate<d.checklistDate;
 return {completedChecks:done,totalChecks:checks.length,completionPercent:r(done/checks.length*100),licenseExpired:expired,complianceStatus:expired?"LICENSE EXPIRED":done===checks.length?"Ready for supervisor sign-off":"Action required",openItems:checks.filter(k=>!d[k])};
 }
 case "Drink Recipe/Costing Card":
 case "Mocktail/Beverage Costing Sheet":{
 const d=z.object({drinkName:z.string().min(1),sellingPrice:n,ingredients:z.array(z.object({name:z.string().min(1),quantity:n,unitCost:n})).min(1),garnishCost:n,iceCost:n,packagingCost:n,labourCost:n,targetCostPercent:pct}).parse(input);
 const ingredientCost=d.ingredients.reduce((s,x)=>s+x.quantity*x.unitCost,0),cost=ingredientCost+d.garnishCost+d.iceCost+d.packagingCost+d.labourCost;
 return {currency:"INR",ingredientCost:r(ingredientCost),totalDrinkCost:r(cost),costPercent:d.sellingPrice?r(cost/d.sellingPrice*100):null,contribution:r(d.sellingPrice-cost),suggestedPrice:d.targetCostPercent?r(cost/(d.targetCostPercent/100)):null};
 }
 case "Bar Wastage (Spillage/Breakage) Tracker":{
 const d=base.extend({item:z.string().min(1),eventType:z.enum(["Spillage","Breakage","Comp","Expiry","Other"]),quantity:n,unitCost:n,reason:z.string().min(1),approvedBy:z.string().min(1)}).parse(input);
 return {currency:"INR",wasteQuantity:d.quantity,lossValue:r(d.quantity*d.unitCost),eventType:d.eventType,approvalRecorded:!!d.approvedBy};
 }
 case "Beverage Menu Pricing Calculator":{
 const d=z.object({drinkName:z.string().min(1),unitCost:n,targetCostPercent:z.number().gt(0).lte(100),currentPrice:n,roundingIncrement:z.number().positive().default(1)}).parse(input);
 const raw=d.unitCost/(d.targetCostPercent/100),suggested=r(Math.ceil(raw/d.roundingIncrement)*d.roundingIncrement);
 return {currency:"INR",unitCost:r(d.unitCost),suggestedPrice:suggested,currentPrice:d.currentPrice,actualCostPercent:d.currentPrice?r(d.unitCost/d.currentPrice*100):null,contributionAtCurrentPrice:r(d.currentPrice-d.unitCost)};
 }
 case "Bar Sales Reconciliation Sheet":{
 const d=base.extend({cash:n,card:n,upi:n,aggregator:n,comps:n,voids:n,openingFloat:n,expectedCash:n,actualCash:n}).parse(input);
 const takings=d.cash+d.card+d.upi+d.aggregator,netSales=takings-d.comps-d.voids,expected=d.openingFloat+d.cash,variance=d.actualCash-expected;
 return {currency:"INR",grossCollections:r(takings),compsAndVoids:r(d.comps+d.voids),netSales:r(netSales),expectedCash:r(expected),actualCash:d.actualCash,cashVariance:r(variance),status:Math.abs(variance)<0.01?"Balanced":"Cash variance — investigate"};
 }
 case "Excise Duty Tracker":{
 const d=base.extend({product:z.string().min(1),quantity:n,unit:z.string().min(1),dutyRate:n,otherLevy:n,invoiceReference:z.string().min(1),dueDate:z.string().min(1),paidAmount:n}).parse(input);
 const duty=r(d.quantity*d.dutyRate+d.otherLevy),balance=r(duty-d.paidAmount);
 return {currency:"INR",assessableQuantity:d.quantity,dutyPayable:duty,paidAmount:d.paidAmount,balanceDue:balance,paymentStatus:balance<=0?"Paid":"Outstanding"};
 }
 case "Bar Staff Shift & Till Reconciliation":{
 const d=base.extend({staffName:z.string().min(1),shift:z.string().min(1),openingFloat:n,cashSales:n,cashRefunds:n,cashPaidOut:n,closingCash:n,cardSales:n,upiSales:n,declaredTips:n}).parse(input);
 const expected=d.openingFloat+d.cashSales-d.cashRefunds-d.cashPaidOut,variance=r(d.closingCash-expected);
 return {currency:"INR",expectedCash:r(expected),actualCash:d.closingCash,cashVariance:variance,cardAndUpi:r(d.cardSales+d.upiSales),declaredTips:d.declaredTips,status:Math.abs(variance)<0.01?"Balanced":"Variance — manager review"};
 }
 case "Happy Hour/Time-based Offer Planner":{
 const d=base.extend({drinkName:z.string().min(1),regularPrice:n,offerPrice:n,unitsSold:n,unitCost:n,discountFunding:z.enum(["Outlet","Supplier","Shared"]),supplierFunding:n}).parse(input);
 const funding=d.discountFunding==="Supplier"?d.supplierFunding:d.discountFunding==="Shared"?d.supplierFunding/2:0,netPrice=d.offerPrice+funding,contribution=(netPrice-d.unitCost)*d.unitsSold;
 return {currency:"INR",discountPerUnit:r(d.regularPrice-d.offerPrice),discountPercent:d.regularPrice?r((d.regularPrice-d.offerPrice)/d.regularPrice*100):0,netRealizedPerUnit:r(netPrice),totalContribution:r(contribution),totalDiscount:r((d.regularPrice-d.offerPrice)*d.unitsSold),profitable:contribution>=0};
 }
 case "Wine/Liquor Stock Valuation":{
 const d=z.object({items:z.array(z.object({name:z.string().min(1),quantity:n,unitCost:n,retailPrice:n})).min(1)}).parse(input);
 const rows=d.items.map(x=>({...x,costValue:r(x.quantity*x.unitCost),retailValue:r(x.quantity*x.retailPrice)}));
 return {currency:"INR",items:rows,totalCostValue:r(rows.reduce((s,x)=>s+x.costValue,0)),potentialRetailValue:r(rows.reduce((s,x)=>s+x.retailValue,0)),potentialGrossMargin:r(rows.reduce((s,x)=>s+x.retailValue-x.costValue,0))};
 }
 case "Ice & Consumables Tracker":{
 const d=base.extend({item:z.string().min(1),openingQty:n,receivedQty:n,usedQty:n,closingQty:n,unit:z.string().min(1),unitCost:n,reorderLevel:n}).parse(input);
 const expected=d.openingQty+d.receivedQty-d.usedQty,variance=d.closingQty-expected;
 return {currency:"INR",expectedClosingQty:r(expected),actualClosingQty:d.closingQty,variance:r(variance),closingStockValue:r(d.closingQty*d.unitCost),reorderRequired:d.closingQty<=d.reorderLevel};
 }
 default: throw new Error("No verified beverage workflow exists for this tool.");
 }
}
