import {z} from "zod";
const n=z.number().nonnegative(),s=z.string().trim().min(1),round=(v:number)=>Math.round((v+Number.EPSILON)*100)/100;
const list=<T extends z.ZodTypeAny>(x:T)=>z.array(x).min(1).max(500);
const day=z.object({date:s,sales:n,covers:n,foodCost:n,categorySales:z.array(z.object({category:s,sales:n})).default([])});
export function runOwnerDashboardTool(name:string,input:unknown){
 switch(name){
 case "Daily Business Snapshot Dashboard":{
 const d=z.object({days:list(day)}).parse(input);const a=d.days[d.days.length-1],p=d.days[d.days.length-2];
 const categories=new Map<string,number>();for(const x of a.categorySales)categories.set(x.category,(categories.get(x.category)||0)+x.sales);
 const totalCategorySales=[...categories.values()].reduce((x,y)=>x+y,0);
 return {date:a.date,totalSales:round(a.sales),totalCovers:a.covers,averageBill:a.covers?round(a.sales/a.covers):0,foodCostPercent:a.sales?round(a.foodCost/a.sales*100):0,salesChangePercent:p&&p.sales?round((a.sales-p.sales)/p.sales*100):null,coversChangePercent:p&&p.covers?round((a.covers-p.covers)/p.covers*100):null,averageBillChangePercent:p&&p.covers&&p.sales?round(((a.covers?a.sales/a.covers:0)-(p.sales/p.covers))/(p.sales/p.covers)*100):null,foodCostChangePercentagePoints:p&&p.sales?round(a.foodCost/a.sales*100-p.foodCost/p.sales*100):null,categoryBreakdown:[...categories].map(([category,sales])=>({category,sales:round(sales),sharePercent:totalCategorySales?round(sales/totalCategorySales*100):0}))};
 }
 case "Weekly Performance Dashboard":{
 const d=z.object({days:list(day)}).parse(input);const total=d.days.reduce((a,x)=>({sales:a.sales+x.sales,covers:a.covers+x.covers,foodCost:a.foodCost+x.foodCost}),{sales:0,covers:0,foodCost:0});const daily=d.days.map(x=>({date:x.date,sales:x.sales,covers:x.covers,averageBill:x.covers?round(x.sales/x.covers):0}));return {days:d.days.length,totalSales:round(total.sales),totalCovers:total.covers,averageBill:total.covers?round(total.sales/total.covers):0,foodCostPercent:total.sales?round(total.foodCost/total.sales*100):0,daily};
 }
 case "Monthly KPI Dashboard":{
 const d=z.object({months:list(z.object({month:s,revenue:n,orders:n,covers:n,foodCost:n,laborCost:n,expenses:n,marketingSpend:n,newCustomers:n}))}).parse(input);const t=d.months.reduce<{revenue:number;orders:number;covers:number;food:number;labor:number;expenses:number;marketing:number;customers:number}>((a,x)=>({revenue:a.revenue+x.revenue,orders:a.orders+x.orders,covers:a.covers+x.covers,food:a.food+x.foodCost,labor:a.labor+x.laborCost,expenses:a.expenses+x.expenses,marketing:a.marketing+x.marketingSpend,customers:a.customers+x.newCustomers}),{revenue:0,orders:0,covers:0,food:0,labor:0,expenses:0,marketing:0,customers:0});return {months:d.months.length,totalRevenue:round(t.revenue),totalOrders:t.orders,totalCovers:t.covers,averageOrderValue:t.orders?round(t.revenue/t.orders):0,foodCostPercent:t.revenue?round(t.food/t.revenue*100):0,laborCostPercent:t.revenue?round(t.labor/t.revenue*100):0,operatingCosts:round(t.expenses),marketingSpend:round(t.marketing),newCustomers:t.customers,monthly:d.months.map(x=>({...x,foodCostPercent:x.revenue?round(x.foodCost/x.revenue*100):0,laborCostPercent:x.revenue?round(x.laborCost/x.revenue*100):0}))};
 }
 case "Multi-location Comparison Dashboard":{
 const d=z.object({locations:list(z.object({location:s,revenue:n,orders:n,foodCost:n,laborCost:n,expenses:n,covers:n}))}).parse(input);const rows=d.locations.map(x=>({...x,foodCostPercent:x.revenue?round(x.foodCost/x.revenue*100):0,laborCostPercent:x.revenue?round(x.laborCost/x.revenue*100):0,averageOrderValue:x.orders?round(x.revenue/x.orders):0,estimatedOperatingProfit:round(x.revenue-x.foodCost-x.laborCost-x.expenses)}));return {locations:rows,topRevenueLocation:[...rows].sort((a,b)=>b.revenue-a.revenue)[0].location,topProfitLocation:[...rows].sort((a,b)=>b.estimatedOperatingProfit-a.estimatedOperatingProfit)[0].location,totalRevenue:round(rows.reduce((a,x)=>a+x.revenue,0)),totalOperatingProfit:round(rows.reduce((a,x)=>a+x.estimatedOperatingProfit,0))};
 }
 case "Top-selling Items Dashboard":{
 const d=z.object({items:list(z.object({item:s,category:s,unitsSold:n,revenue:n,foodCost:n}))}).parse(input);const rows=d.items.map(x=>({...x,averageSellingPrice:x.unitsSold?round(x.revenue/x.unitsSold):0,foodCostPercent:x.revenue?round(x.foodCost/x.revenue*100):0,contribution:round(x.revenue-x.foodCost)})).sort((a,b)=>b.unitsSold-a.unitsSold);return {items:rows,topByUnits:rows[0].item,topByRevenue:[...rows].sort((a,b)=>b.revenue-a.revenue)[0].item,totalUnits:round(rows.reduce((a,x)=>a+x.unitsSold,0)),totalRevenue:round(rows.reduce((a,x)=>a+x.revenue,0)),totalContribution:round(rows.reduce((a,x)=>a+x.contribution,0))};
 }
 case "Cost Control Dashboard":{
 const d=z.object({costs:list(z.object({category:s,budget:n,actual:n,period:s}))}).parse(input);const rows=d.costs.map(x=>({...x,variance:round(x.budget-x.actual),variancePercent:x.budget?round((x.budget-x.actual)/x.budget*100):null,status:x.actual>x.budget?"Over Budget":x.actual<x.budget?"Under Budget":"On Budget"}));return {costs:rows,totalBudget:round(rows.reduce((a,x)=>a+x.budget,0)),totalActual:round(rows.reduce((a,x)=>a+x.actual,0)),totalVariance:round(rows.reduce((a,x)=>a+x.budget-x.actual,0)),overBudgetCategories:rows.filter(x=>x.status==="Over Budget").map(x=>x.category)};
 }
 case "Staff Productivity Dashboard":{
 const d=z.object({staff:list(z.object({staffName:s,role:s,sales:n,orders:n,hours:n,laborCost:n}))}).parse(input);const rows=d.staff.map(x=>({...x,salesPerHour:x.hours?round(x.sales/x.hours):0,ordersPerHour:x.hours?round(x.orders/x.hours):0,laborCostPercent:x.sales?round(x.laborCost/x.sales*100):0})).sort((a,b)=>b.salesPerHour-a.salesPerHour);return {staff:rows,totalSales:round(rows.reduce((a,x)=>a+x.sales,0)),totalLaborCost:round(rows.reduce((a,x)=>a+x.laborCost,0)),averageSalesPerHour:round(rows.reduce((a,x)=>a+x.sales,0)/Math.max(1,rows.reduce((a,x)=>a+x.hours,0))),topSalesPerHour:rows[0].staffName};
 }
 case "Customer Satisfaction Dashboard":{
 const d=z.object({feedback:list(z.object({customer:s,date:s,rating:z.number().min(1).max(5),nps:z.number().int().min(0).max(10),channel:s,comment:z.string().max(1000).default("")}))}).parse(input);const avg=d.feedback.reduce((a,x)=>a+x.rating,0)/d.feedback.length,p=d.feedback.filter(x=>x.nps>=9).length,det=d.feedback.filter(x=>x.nps<=6).length;return {responses:d.feedback.length,averageRating:round(avg),fiveStarCount:d.feedback.filter(x=>x.rating===5).length,promoters:p,passives:d.feedback.filter(x=>x.nps>=7&&x.nps<=8).length,detractors:det,nps:round((p-det)/d.feedback.length*100),feedback:d.feedback};
 }
 case "Cash vs Digital Payment Ratio":{
 const d=z.object({period:s,payments:list(z.object({method:z.enum(["Cash","UPI","Card","Wallet","Bank Transfer","Other"]),amount:n,transactions:n}))}).parse(input);const total=d.payments.reduce((a,x)=>a+x.amount,0);return {period:d.period,totalCollections:round(total),payments:d.payments.map(x=>({...x,sharePercent:total?round(x.amount/total*100):0,averageTransaction:x.transactions?round(x.amount/x.transactions):0})),cashAmount:round(d.payments.filter(x=>x.method==="Cash").reduce((a,x)=>a+x.amount,0)),digitalAmount:round(d.payments.filter(x=>x.method!=="Cash").reduce((a,x)=>a+x.amount,0)),cashPercent:total?round(d.payments.filter(x=>x.method==="Cash").reduce((a,x)=>a+x.amount,0)/total*100):0,digitalPercent:total?round(d.payments.filter(x=>x.method!=="Cash").reduce((a,x)=>a+x.amount,0)/total*100):0};
 }
 case "Revenue Per Square Foot Calculator":{
 const d=z.object({period:s,revenue:n,areaSqFt:z.number().positive(),operatingDays:z.number().positive().optional()}).parse(input);return {period:d.period,revenue:d.revenue,areaSqFt:d.areaSqFt,revenuePerSquareFoot:round(d.revenue/d.areaSqFt),operatingDays:d.operatingDays??null,dailyRevenuePerSquareFoot:d.operatingDays?round(d.revenue/d.operatingDays/d.areaSqFt):null};
 }
 case "Labor Cost % of Revenue Dashboard":{
 const d=z.object({periods:list(z.object({period:s,revenue:n,laborCost:n,targetPercent:z.number().min(0).max(100)}))}).parse(input);const rows=d.periods.map(x=>({...x,laborCostPercent:x.revenue?round(x.laborCost/x.revenue*100):0,variancePercentagePoints:x.revenue?round(x.laborCost/x.revenue*100-x.targetPercent):null,status:x.revenue&&x.laborCost/x.revenue*100<=x.targetPercent?"At/Below Target":"Above Target"}));const revenue=rows.reduce((a,x)=>a+x.revenue,0),labor=rows.reduce((a,x)=>a+x.laborCost,0);return {periods:rows,totalRevenue:round(revenue),totalLaborCost:round(labor),weightedLaborCostPercent:revenue?round(labor/revenue*100):0,overTargetPeriods:rows.filter(x=>x.status==="Above Target").map(x=>x.period)};
 }
 case "Prime Cost Tracker":{
 const d=z.object({periods:list(z.object({period:s,foodCost:n,beverageCost:n,laborCost:n,sales:n,targetPercent:z.number().min(0).max(100)}))}).parse(input);const rows=d.periods.map(x=>({...x,primeCost:round(x.foodCost+x.beverageCost+x.laborCost),primeCostPercent:x.sales?round((x.foodCost+x.beverageCost+x.laborCost)/x.sales*100):0,variancePercentagePoints:x.sales?round((x.foodCost+x.beverageCost+x.laborCost)/x.sales*100-x.targetPercent):null,status:x.sales&&(x.foodCost+x.beverageCost+x.laborCost)/x.sales*100<=x.targetPercent?"At/Below Target":"Above Target"}));const sales=rows.reduce((a,x)=>a+x.sales,0),prime=rows.reduce((a,x)=>a+x.primeCost,0);return {periods:rows,totalSales:round(sales),totalPrimeCost:round(prime),weightedPrimeCostPercent:sales?round(prime/sales*100):0,averagePrimeCostPercent:round(rows.reduce((a,x)=>a+x.primeCostPercent,0)/rows.length),targetPrimeCost:round(rows.reduce((a,x)=>a+x.sales*x.targetPercent/100,0)),variance:round(prime-rows.reduce((a,x)=>a+x.sales*x.targetPercent/100,0)),overTargetPeriods:rows.filter(x=>x.status==="Above Target").map(x=>x.period)};
 }
 default:throw new Error("No verified Owner Dashboard workflow exists for this tool.");
 }
}

export function runOwnerCatalogTool(name:string,input:unknown):any{
 const money=z.number().nonnegative(),label=z.string().trim().min(1),list=<T extends z.ZodTypeAny>(schema:T)=>z.array(schema).min(1).max(500);
 switch(name){
 case "Owner KPI Dashboard":{
  const d=z.object({periods:list(z.object({period:label,revenue:money,orders:money,covers:money,foodCost:money,laborCost:money,otherCosts:money,targetRevenue:money}).strict())}).strict().parse(input);
  const t=d.periods.reduce((a,x)=>({revenue:a.revenue+x.revenue,orders:a.orders+x.orders,covers:a.covers+x.covers,food:a.food+x.foodCost,labor:a.labor+x.laborCost,costs:a.costs+x.otherCosts,target:a.target+x.targetRevenue}),{revenue:0,orders:0,covers:0,food:0,labor:0,costs:0,target:0});
  const previous=d.periods.length>1?d.periods[d.periods.length-2]:null,current=d.periods[d.periods.length-1];
  return {periodCount:d.periods.length,totalRevenue:round(t.revenue),revenueTarget:round(t.target),targetAchievementPercent:t.target?round(t.revenue/t.target*100):null,totalOrders:t.orders,totalCovers:t.covers,averageOrderValue:t.orders?round(t.revenue/t.orders):0,foodCostPercent:t.revenue?round(t.food/t.revenue*100):0,laborCostPercent:t.revenue?round(t.labor/t.revenue*100):0,operatingContribution:round(t.revenue-t.food-t.labor-t.costs),salesChangePercent:previous&&previous.revenue?round((current.revenue-previous.revenue)/previous.revenue*100):null,periods:d.periods};
 }
 case "Daily Sales Summary":{
  const d=z.object({date:label,channels:list(z.object({channel:label,orders:money,sales:money,discounts:money,refunds:money}).strict()),payments:list(z.object({method:label,amount:money}).strict())}).strict().parse(input);
  const gross=d.channels.reduce((s,x)=>s+x.sales,0),net=d.channels.reduce((s,x)=>s+x.sales-x.discounts-x.refunds,0),orders=d.channels.reduce((s,x)=>s+x.orders,0),payments=d.payments.reduce((s,x)=>s+x.amount,0);
  return {date:d.date,grossSales:round(gross),discounts:round(d.channels.reduce((s,x)=>s+x.discounts,0)),refunds:round(d.channels.reduce((s,x)=>s+x.refunds,0)),netSales:round(net),orders,covers:null,averageOrderValue:orders?round(net/orders):0,paymentCollections:round(payments),paymentVariance:round(payments-net),channels:d.channels.map(x=>({...x,netSales:round(x.sales-x.discounts-x.refunds)})),payments:d.payments.map(x=>({...x,sharePercent:payments?round(x.amount/payments*100):0}))};
 }
 case "Monthly Business Review":{
  const d=z.object({months:list(z.object({month:label,revenue:money,foodCost:money,laborCost:money,marketingSpend:money,operatingExpenses:money,orders:money,newCustomers:money}).strict())}).strict().parse(input);
  const rows=d.months.map((x,i)=>{const contribution=x.revenue-x.foodCost-x.laborCost-x.marketingSpend-x.operatingExpenses,prev=d.months[i-1];return {...x,contribution:round(contribution),contributionMarginPercent:x.revenue?round(contribution/x.revenue*100):0,foodCostPercent:x.revenue?round(x.foodCost/x.revenue*100):0,laborCostPercent:x.revenue?round(x.laborCost/x.revenue*100):0,revenueGrowthPercent:prev&&prev.revenue?round((x.revenue-prev.revenue)/prev.revenue*100):null,averageOrderValue:x.orders?round(x.revenue/x.orders):0,cac:x.newCustomers?round(x.marketingSpend/x.newCustomers):null};});
  const revenue=rows.reduce((s,x)=>s+x.revenue,0),contribution=rows.reduce((s,x)=>s+x.contribution,0);
  return {months:rows,totalRevenue:round(revenue),totalContribution:round(contribution),weightedContributionMarginPercent:revenue?round(contribution/revenue*100):0,totalOrders:rows.reduce((s,x)=>s+x.orders,0),newCustomers:rows.reduce((s,x)=>s+x.newCustomers,0)};
 }
 case "Outlet Comparison":{
  const d=z.object({outlets:list(z.object({outlet:label,revenue:money,foodCost:money,laborCost:money,expenses:money,orders:money,covers:money}).strict())}).strict().parse(input);
  const rows=d.outlets.map(x=>{const contribution=x.revenue-x.foodCost-x.laborCost-x.expenses;return {...x,contribution:round(contribution),contributionMarginPercent:x.revenue?round(contribution/x.revenue*100):0,foodCostPercent:x.revenue?round(x.foodCost/x.revenue*100):0,laborCostPercent:x.revenue?round(x.laborCost/x.revenue*100):0,averageOrderValue:x.orders?round(x.revenue/x.orders):0,revenuePerCover:x.covers?round(x.revenue/x.covers):0};});
  return {outlets:[...rows].sort((a,b)=>b.contribution-a.contribution),topRevenueOutlet:[...rows].sort((a,b)=>b.revenue-a.revenue)[0].outlet,topContributionOutlet:[...rows].sort((a,b)=>b.contribution-a.contribution)[0].outlet,totalRevenue:round(rows.reduce((s,x)=>s+x.revenue,0)),totalContribution:round(rows.reduce((s,x)=>s+x.contribution,0))};
 }
 case "Channel Performance":{
  const d=z.object({channels:list(z.object({channel:label,grossSales:money,orders:money,discounts:money,refunds:money,commission:money,adSpend:money,foodCost:money,packagingCost:money}).strict())}).strict().parse(input);
  const rows=d.channels.map(x=>{const net=x.grossSales-x.discounts-x.refunds,cost=x.commission+x.adSpend+x.foodCost+x.packagingCost;return {...x,netSales:round(net),totalVariableCost:round(cost),contribution:round(net-cost),contributionMarginPercent:net?round((net-cost)/net*100):null,averageOrderValue:x.orders?round(net/x.orders):0};});
  return {channels:rows,totalNetSales:round(rows.reduce((s,x)=>s+x.netSales,0)),totalContribution:round(rows.reduce((s,x)=>s+x.contribution,0)),bestContributionChannel:[...rows].sort((a,b)=>b.contribution-a.contribution)[0].channel};
 }
 case "Food Cost Dashboard":{
  const d=z.object({periods:list(z.object({period:label,openingInventory:money,purchases:money,closingInventory:money,netSales:money,targetPercent:z.number().min(0).max(100)}).strict())}).strict().parse(input);
  const rows=d.periods.map(x=>{const consumed=x.openingInventory+x.purchases-x.closingInventory;if(consumed<0)throw new Error("Closing inventory cannot exceed opening inventory plus purchases.");const percent=x.netSales?consumed/x.netSales*100:0;return {...x,foodConsumed:round(consumed),foodCostPercent:round(percent),variancePercentagePoints:round(percent-x.targetPercent),status:percent<=x.targetPercent?"At/Below target":"Above target"};});
  const sales=rows.reduce((s,x)=>s+x.netSales,0),consumed=rows.reduce((s,x)=>s+x.foodConsumed,0);
  return {periods:rows,totalFoodConsumed:round(consumed),totalNetSales:round(sales),weightedFoodCostPercent:sales?round(consumed/sales*100):0,overTargetPeriods:rows.filter(x=>x.status==="Above target").map(x=>x.period)};
 }
 case "Staff Cost Dashboard":{
  const d=z.object({periods:list(z.object({period:label,revenue:money,laborCost:money,targetPercent:z.number().min(0).max(100),staffCount:money}).strict())}).strict().parse(input);
  const rows=d.periods.map(x=>({...x,laborCostPercent:x.revenue?round(x.laborCost/x.revenue*100):0,variancePercentagePoints:x.revenue?round(x.laborCost/x.revenue*100-x.targetPercent):null,costPerStaff:x.staffCount?round(x.laborCost/x.staffCount):null,status:x.revenue&&x.laborCost/x.revenue*100<=x.targetPercent?"At/Below target":"Above target"}));
  const revenue=rows.reduce((s,x)=>s+x.revenue,0),labor=rows.reduce((s,x)=>s+x.laborCost,0);
  return {periods:rows,totalRevenue:round(revenue),totalLaborCost:round(labor),weightedLaborCostPercent:revenue?round(labor/revenue*100):0,overTargetPeriods:rows.filter(x=>x.status==="Above target").map(x=>x.period)};
 }
 case "Cash Position Dashboard":{
  const d=z.object({asOf:label,openingCash:money,inflows:list(z.object({source:label,amount:money}).strict()),outflows:list(z.object({category:label,amount:money}).strict()),minimumCashBuffer:money}).strict().parse(input);
  const inflows=d.inflows.reduce((s,x)=>s+x.amount,0),outflows=d.outflows.reduce((s,x)=>s+x.amount,0),closing=d.openingCash+inflows-outflows;
  return {asOf:d.asOf,openingCash:round(d.openingCash),totalInflows:round(inflows),totalOutflows:round(outflows),closingCash:round(closing),minimumCashBuffer:round(d.minimumCashBuffer),bufferHeadroom:round(closing-d.minimumCashBuffer),bufferStatus:closing>=d.minimumCashBuffer?"Above minimum buffer":"Below minimum buffer",inflows:d.inflows,outflows:d.outflows};
 }
 case "Profitability Summary":{
  const d=z.object({periods:list(z.object({period:label,revenue:money,foodCost:money,laborCost:money,platformFees:money,packagingCost:money,otherOperatingCosts:money}).strict())}).strict().parse(input);
  const rows=d.periods.map(x=>{const costs=x.foodCost+x.laborCost+x.platformFees+x.packagingCost+x.otherOperatingCosts;return {...x,totalCosts:round(costs),operatingContribution:round(x.revenue-costs),contributionMarginPercent:x.revenue?round((x.revenue-costs)/x.revenue*100):0};});
  const revenue=rows.reduce((s,x)=>s+x.revenue,0),costs=rows.reduce((s,x)=>s+x.totalCosts,0);
  return {periods:rows,totalRevenue:round(revenue),totalCosts:round(costs),operatingContribution:round(revenue-costs),contributionMarginPercent:revenue?round((revenue-costs)/revenue*100):0};
 }
 case "Exception & Alert Center":{
  const d=z.object({metrics:list(z.object({metric:label,value:z.number(),threshold:z.number(),direction:z.enum(["above","below"]),severity:z.enum(["Info","Warning","Critical"]),owner:z.string().default(""),period:z.string().default("")}).strict())}).strict().parse(input);
  const alerts=d.metrics.filter(x=>x.direction==="above"?x.value>x.threshold:x.value<x.threshold).map(x=>({...x,variance:round(x.value-x.threshold),status:"Triggered"}));
  return {metricsReviewed:d.metrics.length,alertCount:alerts.length,criticalAlerts:alerts.filter(x=>x.severity==="Critical").length,warningAlerts:alerts.filter(x=>x.severity==="Warning").length,alerts};
 }
 case "Weekly Owner Report":{
  const d=z.object({days:list(z.object({date:label,revenue:money,orders:money,covers:money,foodCost:money,laborCost:money}).strict())}).strict().parse(input);
  const t=d.days.reduce((a,x)=>({revenue:a.revenue+x.revenue,orders:a.orders+x.orders,covers:a.covers+x.covers,food:a.food+x.foodCost,labor:a.labor+x.laborCost}),{revenue:0,orders:0,covers:0,food:0,labor:0});
  return {days:d.days.length,totalRevenue:round(t.revenue),totalOrders:t.orders,totalCovers:t.covers,averageOrderValue:t.orders?round(t.revenue/t.orders):0,foodCostPercent:t.revenue?round(t.food/t.revenue*100):0,laborCostPercent:t.revenue?round(t.labor/t.revenue*100):0,daily:d.days.map(x=>({...x,averageOrderValue:x.orders?round(x.revenue/x.orders):0}))};
 }
 case "Business Health Score":{
  const d=z.object({metrics:list(z.object({metric:label,score:z.number().min(0).max(100),weight:z.number().positive(),status:z.enum(["Good","Watch","Poor"]),owner:z.string().default("")}).strict())}).strict().parse(input);
  const weight=d.metrics.reduce((s,x)=>s+x.weight,0),score=weight?round(d.metrics.reduce((s,x)=>s+x.score*x.weight,0)/weight):0;
  return {healthScore:score,band:score>=80?"Healthy":score>=60?"Needs attention":"At risk",metricCount:d.metrics.length,goodMetrics:d.metrics.filter(x=>x.status==="Good").length,watchMetrics:d.metrics.filter(x=>x.status==="Watch").length,poorMetrics:d.metrics.filter(x=>x.status==="Poor").length,priorityActions:d.metrics.filter(x=>x.status==="Poor").map(x=>({metric:x.metric,owner:x.owner,score:x.score}))};
 }
 default:throw new Error("No verified Owner Dashboard catalogue workflow exists for this tool.");
 }
}
