import {z} from "zod";
const n=z.number().nonnegative(),label=z.string().trim().min(1),round=(v:number)=>Math.round((v+Number.EPSILON)*100)/100;
const rows=<T extends z.ZodTypeAny>(x:T)=>z.array(x).min(1).max(2000);
export function runFinanceCatalogTool(name:string,input:unknown):any{
 switch(name){
 case "Monthly P&L Statement":
 case "Quarterly P&L Statement":{
  const d=z.object({periods:rows(z.object({period:label,revenue:n,discounts:n.default(0),refunds:n.default(0),foodCost:n,laborCost:n,platformFees:n.default(0),marketing:n.default(0),rent:n.default(0),utilities:n.default(0),otherExpenses:n.default(0),tax:n.default(0)}).strict())}).strict().parse(input);
  const data=d.periods.map(x=>{const netSales=x.revenue-x.discounts-x.refunds;if(netSales<0)throw new Error("Discounts and refunds cannot exceed gross revenue.");const grossProfit=netSales-x.foodCost,operatingExpenses=x.laborCost+x.platformFees+x.marketing+x.rent+x.utilities+x.otherExpenses,operatingProfit=grossProfit-operatingExpenses,netProfit=operatingProfit-x.tax;return {...x,netSales:round(netSales),grossProfit:round(grossProfit),grossMarginPercent:netSales?round(grossProfit/netSales*100):0,operatingExpenses:round(operatingExpenses),operatingProfit:round(operatingProfit),operatingMarginPercent:netSales?round(operatingProfit/netSales*100):0,netProfit:round(netProfit),netMarginPercent:netSales?round(netProfit/netSales*100):0};});
  const t=data.reduce((a,x)=>({sales:a.sales+x.netSales,gross:a.gross+x.grossProfit,operating:a.operating+x.operatingProfit,net:a.net+x.netProfit}),{sales:0,gross:0,operating:0,net:0});
  return {periods:data,totalNetSales:round(t.sales),grossProfit:round(t.gross),grossMarginPercent:t.sales?round(t.gross/t.sales*100):0,operatingProfit:round(t.operating),operatingMarginPercent:t.sales?round(t.operating/t.sales*100):0,netProfit:round(t.net),netMarginPercent:t.sales?round(t.net/t.sales*100):0};
 }
 case "Break-even Analysis Calculator":{
  const d=z.object({fixedCosts:n,sellingPricePerUnit:z.number().positive(),variableCostPerUnit:n,expectedSalesUnits:n}).strict().parse(input);
  if(d.variableCostPerUnit>=d.sellingPricePerUnit)throw new Error("Variable cost per unit must be lower than selling price to achieve break-even.");
  const contribution=d.sellingPricePerUnit-d.variableCostPerUnit,beUnits=Math.ceil(d.fixedCosts/contribution),beRevenue=beUnits*d.sellingPricePerUnit,expectedContribution=d.expectedSalesUnits*contribution;
  return {contributionPerUnit:round(contribution),contributionMarginPercent:round(contribution/d.sellingPricePerUnit*100),breakEvenUnits:beUnits,breakEvenRevenue:round(beRevenue),expectedSalesUnits:d.expectedSalesUnits,expectedOperatingProfit:round(expectedContribution-d.fixedCosts),marginOfSafetyUnits:d.expectedSalesUnits-beUnits,marginOfSafetyPercent:d.expectedSalesUnits?round((d.expectedSalesUnits-beUnits)/d.expectedSalesUnits*100):null};
 }
 case "Fixed vs Variable Cost Tracker":{
  const d=z.object({period:label,entries:rows(z.object({category:label,costType:z.enum(["Fixed","Variable","Semi-variable"]),amount:n,notes:z.string().max(500).default("")}).strict())}).strict().parse(input);
  const total=d.entries.reduce((s,x)=>s+x.amount,0),sum=(type:string)=>d.entries.filter(x=>x.costType===type).reduce((s,x)=>s+x.amount,0);
  return {period:d.period,entries:d.entries,totalCost:round(total),fixedCost:round(sum("Fixed")),variableCost:round(sum("Variable")),semiVariableCost:round(sum("Semi-variable")),fixedSharePercent:total?round(sum("Fixed")/total*100):0,variableSharePercent:total?round(sum("Variable")/total*100):0};
 }
 case "Cash Flow Projector (Monthly)":
 case "Cash Flow Projector (Weekly)":{
  const d=z.object({periods:rows(z.object({period:label,openingBalance:n,inflows:rows(z.object({source:label,amount:n}).strict()),outflows:rows(z.object({category:label,amount:n}).strict())}).strict())}).strict().parse(input);
  let prior:number|null=null;const periods=d.periods.map(x=>{if(prior!==null&&Math.abs(x.openingBalance-prior)>0.01)throw new Error("Each period opening balance must match the previous period closing balance.");const inflows=x.inflows.reduce((s,y)=>s+y.amount,0),outflows=x.outflows.reduce((s,y)=>s+y.amount,0),closing=x.openingBalance+inflows-outflows;prior=closing;return {...x,totalInflows:round(inflows),totalOutflows:round(outflows),netCashFlow:round(inflows-outflows),closingBalance:round(closing)};});
  return {periods,openingBalance:periods[0].openingBalance,closingBalance:periods[periods.length-1].closingBalance,lowestClosingBalance:Math.min(...periods.map(x=>x.closingBalance)),negativeCashPeriods:periods.filter(x=>x.closingBalance<0).map(x=>x.period)};
 }
 case "Working Capital Calculator":{
  const d=z.object({cash:n,bankBalance:n,receivables:n,inventory:n,otherCurrentAssets:n,payables:n,shortTermLoans:n,accruedExpenses:n}).strict().parse(input);
  const currentAssets=d.cash+d.bankBalance+d.receivables+d.inventory+d.otherCurrentAssets,currentLiabilities=d.payables+d.shortTermLoans+d.accruedExpenses,quickAssets=currentAssets-d.inventory;
  return {currentAssets:round(currentAssets),currentLiabilities:round(currentLiabilities),netWorkingCapital:round(currentAssets-currentLiabilities),currentRatio:currentLiabilities?round(currentAssets/currentLiabilities):null,quickRatio:currentLiabilities?round(quickAssets/currentLiabilities):null,cashAndBank:round(d.cash+d.bankBalance),inventory:round(d.inventory),receivables:round(d.receivables),payables:round(d.payables)};
 }
 case "Profit Margin Dashboard":{
  const d=z.object({periods:rows(z.object({period:label,revenue:n,foodCost:n,laborCost:n,platformFees:n,packaging:n,otherOperatingCosts:n,tax:n.default(0)}).strict())}).strict().parse(input);
  const periods=d.periods.map(x=>{const gross=x.revenue-x.foodCost,operating=gross-x.laborCost-x.platformFees-x.packaging-x.otherOperatingCosts,net=operating-x.tax;return {...x,grossProfit:round(gross),grossMarginPercent:x.revenue?round(gross/x.revenue*100):0,operatingProfit:round(operating),operatingMarginPercent:x.revenue?round(operating/x.revenue*100):0,netProfit:round(net),netMarginPercent:x.revenue?round(net/x.revenue*100):0};});
  const revenue=periods.reduce((s,x)=>s+x.revenue,0),net=periods.reduce((s,x)=>s+x.netProfit,0);
  return {periods,totalRevenue:round(revenue),totalNetProfit:round(net),weightedNetMarginPercent:revenue?round(net/revenue*100):0};
 }
 case "Cost Per Cover Calculator":{
  const d=z.object({periods:rows(z.object({period:label,covers:z.number().int().nonnegative(),foodCost:n,laborCost:n,otherCosts:n}).strict())}).strict().parse(input);
  const periods=d.periods.map(x=>{const total=x.foodCost+x.laborCost+x.otherCosts;return {...x,totalCost:round(total),foodCostPerCover:x.covers?round(x.foodCost/x.covers):null,laborCostPerCover:x.covers?round(x.laborCost/x.covers):null,totalCostPerCover:x.covers?round(total/x.covers):null};});
  const covers=periods.reduce((s,x)=>s+x.covers,0),cost=periods.reduce((s,x)=>s+x.totalCost,0);
  return {periods,totalCovers:covers,totalCost:round(cost),weightedCostPerCover:covers?round(cost/covers):null};
 }
 case "Average Order Value Tracker":{
  const d=z.object({periods:rows(z.object({period:label,orders:z.number().int().nonnegative(),grossSales:n,discounts:n,refunds:n}).strict())}).strict().parse(input);
  const periods=d.periods.map((x,i)=>{const net=x.grossSales-x.discounts-x.refunds;if(net<0)throw new Error("Discounts and refunds cannot exceed gross sales.");const previous=d.periods[i-1];const aov=x.orders?net/x.orders:null,prev=previous&&previous.orders?(previous.grossSales-previous.discounts-previous.refunds)/previous.orders:null;return {...x,netSales:round(net),averageOrderValue:aov===null?null:round(aov),aovChangePercent:aov!==null&&prev?round((aov-prev)/prev*100):null};});
  const orders=periods.reduce((s,x)=>s+x.orders,0),sales=periods.reduce((s,x)=>s+x.netSales,0);
  return {periods,totalOrders:orders,totalNetSales:round(sales),weightedAverageOrderValue:orders?round(sales/orders):null};
 }
 case "Daily/Weekly/Monthly Revenue Tracker":{
  const d=z.object({periods:rows(z.object({date:label,channel:label,revenue:n,orders:z.number().int().nonnegative(),target:n.default(0)}).strict())}).strict().parse(input);
  const periods=d.periods.map((x,i)=>{const previous=d.periods[i-1];return {...x,targetVariance:round(x.revenue-x.target),targetAchievementPercent:x.target?round(x.revenue/x.target*100):null,revenueGrowthPercent:previous&&previous.revenue?round((x.revenue-previous.revenue)/previous.revenue*100):null,averageOrderValue:x.orders?round(x.revenue/x.orders):null};});
  const total=periods.reduce((s,x)=>s+x.revenue,0),target=periods.reduce((s,x)=>s+x.target,0),orders=periods.reduce((s,x)=>s+x.orders,0);
  return {periods,totalRevenue:round(total),totalTarget:round(target),targetAchievementPercent:target?round(total/target*100):null,totalOrders:orders,weightedAverageOrderValue:orders?round(total/orders):null,byChannel:[...new Set(periods.map(x=>x.channel))].map(channel=>({channel,revenue:round(periods.filter(x=>x.channel===channel).reduce((s,x)=>s+x.revenue,0))}))};
 }
 case "Expense Categorization Sheet":{
  const d=z.object({period:label,entries:rows(z.object({date:z.string().date(),category:z.enum(["Food purchases","Payroll","Rent","Utilities","Marketing","Delivery","Repairs","Software","Taxes","Other"]),vendor:z.string().default(""),description:label,amount:n,tax:n.default(0),paid:z.boolean(),reference:z.string().default("")}).strict())}).strict().parse(input);
  const rowsOut=d.entries.map(x=>({...x,total:round(x.amount+x.tax)})),total=rowsOut.reduce((s,x)=>s+x.total,0);
  return {period:d.period,entries:rowsOut,totalExpense:round(total),paidExpense:round(rowsOut.filter(x=>x.paid).reduce((s,x)=>s+x.total,0)),unpaidExpense:round(rowsOut.filter(x=>!x.paid).reduce((s,x)=>s+x.total,0)),byCategory:[...new Set(rowsOut.map(x=>x.category))].map(category=>({category,amount:round(rowsOut.filter(x=>x.category===category).reduce((s,x)=>s+x.total,0)),sharePercent:total?round(rowsOut.filter(x=>x.category===category).reduce((s,x)=>s+x.total,0)/total*100):0}))};
 }
 case "Petty Cash Management":{
  const d=z.object({openingBalance:n,transactions:rows(z.object({date:z.string().date(),type:z.enum(["Inflow","Outflow"]),category:label,description:label,amount:z.number().positive(),reference:z.string().default(""),approvedBy:label}).strict())}).strict().parse(input);
  let balance=d.openingBalance;const transactions=d.transactions.map(x=>{balance+=x.type==="Inflow"?x.amount:-x.amount;if(balance<0)throw new Error("Petty cash balance cannot become negative.");return {...x,runningBalance:round(balance)};});
  return {openingBalance:round(d.openingBalance),transactions,closingBalance:round(balance),totalInflows:round(d.transactions.filter(x=>x.type==="Inflow").reduce((s,x)=>s+x.amount,0)),totalOutflows:round(d.transactions.filter(x=>x.type==="Outflow").reduce((s,x)=>s+x.amount,0))};
 }
 case "Bank Reconciliation Sheet":{
  const d=z.object({statementDate:label,openingBankBalance:n,ledgerOpeningBalance:n,entries:rows(z.object({reference:label,description:label,transactionDate:z.string().date(),bankDate:z.string().date().optional(),ledgerAmount:z.number(),bankAmount:z.number().optional(),status:z.enum(["Matched","Outstanding in bank","Outstanding in books","Investigate"])}).strict())}).strict().parse(input);
  const rowsOut=d.entries.map(x=>({...x,variance:round((x.bankAmount??0)-x.ledgerAmount)})),ledger=d.ledgerOpeningBalance+rowsOut.reduce((s,x)=>s+x.ledgerAmount,0),bank=d.openingBankBalance+rowsOut.reduce((s,x)=>s+(x.bankAmount??0),0);
  return {statementDate:d.statementDate,ledgerClosingBalance:round(ledger),bankClosingBalance:round(bank),closingBalanceVariance:round(bank-ledger),matched:rowsOut.filter(x=>x.status==="Matched").length,unmatched:rowsOut.filter(x=>x.status!=="Matched").map(x=>x.reference),entries:rowsOut};
 }
 case "ROI Calculator (Equipment/Renovation)":{
  const d=z.object({investmentCost:z.number().positive(),monthlyIncrementalProfit:n,monthlySavings:n,monthlyMaintenance:n,usefulLifeMonths:z.number().int().positive(),residualValue:n,discountRatePercent:z.number().min(0).max(100).default(0)}).strict().parse(input);
  if(d.residualValue>d.investmentCost)throw new Error("Residual value cannot exceed investment cost.");
  const monthlyNet=d.monthlyIncrementalProfit+d.monthlySavings-d.monthlyMaintenance,totalBenefit=monthlyNet*d.usefulLifeMonths+d.residualValue,netGain=totalBenefit-d.investmentCost,payback=monthlyNet>0?d.investmentCost/monthlyNet:null;
  const rate=d.discountRatePercent/1200,npv=rate===0?monthlyNet*d.usefulLifeMonths:monthlyNet*(1-Math.pow(1+rate,-d.usefulLifeMonths))/rate;
  return {monthlyNetBenefit:round(monthlyNet),totalLifeCycleBenefit:round(totalBenefit),netGain:round(netGain),roiPercent:round(netGain/d.investmentCost*100),paybackMonths:payback===null?null:round(payback),simpleAnnualizedROI:round(monthlyNet*12/d.investmentCost*100),npv:round(npv+d.residualValue/Math.pow(1+rate,d.usefulLifeMonths)-d.investmentCost),usefulLifeMonths:d.usefulLifeMonths};
 }
 case "Loan & EMI Tracker":{
  const d=z.object({principal:z.number().positive(),annualInterestRate:z.number().min(0).max(100),tenureMonths:z.number().int().positive().max(600),startDate:z.string().date(),extraMonthlyPayment:n.default(0)}).strict().parse(input);
  const r=d.annualInterestRate/1200,emi=r===0?d.principal/d.tenureMonths:d.principal*r*Math.pow(1+r,d.tenureMonths)/(Math.pow(1+r,d.tenureMonths)-1);
  let balance=d.principal,totalInterest=0,totalPaid=0,month=0;const schedule=[] as Array<{month:number;openingBalance:number;emi:number;interest:number;principal:number;extraPayment:number;closingBalance:number}>;
  while(balance>0.01&&month<d.tenureMonths+120){month++;const interest=balance*r,basePayment=Math.min(emi,balance+interest),extra=Math.min(d.extraMonthlyPayment,Math.max(0,balance+interest-basePayment)),principalPaid=basePayment-interest+extra,closing=Math.max(0,balance-principalPaid);totalInterest+=interest;totalPaid+=basePayment+extra;schedule.push({month,openingBalance:round(balance),emi:round(basePayment),interest:round(interest),principal:round(basePayment-interest),extraPayment:round(extra),closingBalance:round(closing)});balance=closing;}
  return {principal:d.principal,scheduledEmi:round(emi),actualTenureMonths:month,totalInterest:round(totalInterest),totalPaid:round(totalPaid),interestRatePercent:d.annualInterestRate,prepaymentSavingsMonths:d.tenureMonths-month,extraMonthlyPayment:d.extraMonthlyPayment,schedule};
 }
 default:throw new Error("No verified Financial Management catalogue workflow exists for this tool.");
 }
}
