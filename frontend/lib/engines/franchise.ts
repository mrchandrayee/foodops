const round=(x:number)=>Math.round((x+Number.EPSILON)*100)/100;
const n=(d:Record<string,any>,k:string)=>{const x=Number(d[k]??0);if(!Number.isFinite(x)||x<0)throw new Error(k+" must be a non-negative number.");return x;};
const pct=(d:Record<string,any>,k:string)=>{const x=n(d,k);if(x>100)throw new Error(k+" cannot exceed 100%.");return x;};
const currency=(x:number)=>round(x);
export function runFranchiseTool(name:string,input:unknown,savedComparisons:Array<{outletA?:string;outletB?:string;revenueA:number;revenueB:number;cogsA:number;cogsB:number;opexA:number;opexB:number}>=[]):any{
 const d=input as Record<string,any>;if(!d||typeof d!=="object")throw new Error("Franchise planning inputs are required.");
 switch(name){
 case "Franchise Cost Calculator":{
 const keys=["franchiseFee","interior","equipment","deposit","preopening","licence","workingCapital"],parts=keys.map(k=>n(d,k)),subtotal=parts.reduce((a,b)=>a+b,0),contingency=subtotal*pct(d,"contingency")/100,total=subtotal+contingency,max=Math.max(...parts);
 return {baseProjectCost:currency(subtotal),contingencyReserve:currency(contingency),totalInitialInvestment:currency(total),largestCostComponent:keys[parts.indexOf(max)],costBreakdown:Object.fromEntries(keys.map((k,i)=>[k,parts[i]]))};}
 case "Franchise ROI Projector":{
 const investment=n(d,"initialInvestment"),growth=pct(d,"annualGrowth")/100,cogs=pct(d,"cogs")/100,opex=pct(d,"operatingExpense")/100,tax=pct(d,"tax")/100,dep=n(d,"depreciation"),years=Math.max(1,Math.min(10,Math.trunc(n(d,"years")||5)));
 let cumulative=-investment,paybackYears:number|null=null,totalProfit=0;
 const projections=Array.from({length:years},(_,i)=>{const year=i+1,revenue=n(d,"monthlyRevenue")*12*Math.pow(1+growth,i),gross=revenue*(1-cogs),ebitda=gross-revenue*opex,ebit=Math.max(0,ebitda-dep),taxAmount=ebit*tax,net=ebitda-dep-taxAmount,cash=net+dep,openingCash=cumulative;cumulative+=cash;totalProfit+=net;if(paybackYears===null&&cumulative>=0){paybackYears=investment<=0?0:(year-1)+(-openingCash/Math.max(cash,1));}return {year,revenue:round(revenue),cogs:round(revenue*cogs),ebitda:round(ebitda),netProfit:round(net),cashFlow:round(cash),cumulativeCashFlow:round(cumulative)};});
 return {initialInvestment:investment,yearOneRevenue:projections[0].revenue,projectionYears:years,cumulativeCashFlow:round(cumulative),paybackYears:paybackYears===null?null:round(paybackYears),cumulativeNetProfit:round(totalProfit),projections,assumptions:"Illustrative projection; excludes financing and working-capital timing unless entered."};}
 case "Multi-outlet Performance Dashboard":{
 const saved=savedComparisons.map(x=>({revenue:n(x,"revenueA")+n(x,"revenueB"),profit:n(x,"revenueA")+n(x,"revenueB")-n(x,"cogsA")-n(x,"cogsB")-n(x,"opexA")-n(x,"opexB"),names:[x.outletA,x.outletB].filter(Boolean)}));
 const hasSaved=saved.length>0,revenue=hasSaved?saved.reduce((s,x)=>s+x.revenue,0):n(d,"totalRevenue"),profit=hasSaved?saved.reduce((s,x)=>s+x.profit,0):revenue-n(d,"totalCogs")-n(d,"totalOpex");
 return {activeOutlets:hasSaved?new Set(saved.flatMap(x=>x.names)).size:n(d,"outletCount"),combinedRevenue:round(revenue),operatingProfit:round(profit),operatingMarginPercent:revenue?round(profit/revenue*100):0,orders:n(d,"totalOrders"),averageOrderValue:n(d,"totalOrders")?round(revenue/n(d,"totalOrders")):0,vsTargetMargin:round((revenue?profit/revenue*100:0)-n(d,"targetMargin")),savedComparisons:saved.length};}
 case "Outlet-wise P&L Comparator":{
 const a=n(d,"revenueA"),b=n(d,"revenueB"),pa=a-n(d,"cogsA")-n(d,"opexA"),pb=b-n(d,"cogsB")-n(d,"opexB");
 return {outletA:{name:d.outletA||"Outlet A",revenue:a,operatingProfit:round(pa),marginPercent:a?round(pa/a*100):0},outletB:{name:d.outletB||"Outlet B",revenue:b,operatingProfit:round(pb),marginPercent:b?round(pb/b*100):0},revenueDifference:round(a-b),profitDifference:round(pa-pb)};}
 case "Central Kitchen Cost Allocation Sheet":{
 const cost=n(d,"totalKitchenCost"),basis=d.basis||"Production units",outlets=[1,2,3].map(i=>({name:String(d["outlet"+i]||"Outlet "+i),units:n(d,"basis"+i)})).filter(x=>x.name.trim()&&(basis==="Equal split"||x.units>0)),equal=basis==="Equal split",totalUnits=outlets.reduce((s,x)=>s+x.units,0),allocations=outlets.map(x=>({outlet:x.name,driverUnits:x.units,allocatedCost:round(equal?cost/Math.max(1,outlets.length):totalUnits?cost*x.units/totalUnits:0)})),allocated=round(allocations.reduce((s,x)=>s+x.allocatedCost,0));
 return {totalKitchenCost:cost,basis,allocations,allocatedCost:allocated,unallocatedCost:round(Math.max(0,cost-allocated))};}
 case "Franchise Agreement Checklist":{
 const keys=["territory","fees","term","ip","training","disputes"],done=keys.filter(k=>d[k]==="Yes").length;
 return {reviewCompletionPercent:round(done/keys.length*100),confirmedClauses:done,totalClauses:keys.length,reviewStatus:d.status||"Not started",legalReviewRequired:true,warning:"Operational checklist only; obtain qualified legal review."};}
 case "New Outlet Feasibility Study":{
 const orders=n(d,"footfall")*pct(d,"conversion")/100,days=n(d,"operatingDays")||30,monthly=orders*n(d,"averageOrder")*days,food=monthly*pct(d,"foodCost")/100,fixed=n(d,"monthlyRent")+n(d,"monthlyPayroll")+n(d,"monthlyOther"),profit=monthly-food-fixed,setup=n(d,"setupCost"),payback=profit>0?setup/profit:null,breakEvenRevenue=(1-pct(d,"foodCost")/100)>0?fixed/(1-pct(d,"foodCost")/100):0;
 return {estimatedOrdersPerDay:round(orders),estimatedMonthlyRevenue:round(monthly),monthlyOperatingContribution:round(profit),breakEvenMonthlyRevenue:round(breakEvenRevenue),setupPaybackMonths:payback===null?null:round(payback),operatingMarginPercent:monthly?round(profit/monthly*100):0,assumptions:"Site screening estimate; validate footfall, conversion, costs and seasonality."};}
 case "Territory Mapping Sheet":{
 const density=n(d,"targetPopulation")?n(d,"population")/n(d,"targetPopulation"):0,score=Math.max(0,Math.min(100,50+density*15-n(d,"competitors")*4-n(d,"existingOutlets")*6+n(d,"distance")*.5));
 return {catchmentRatio:round(density),directCompetitors:n(d,"competitors"),nearbyOwnOutlets:n(d,"existingOutlets"),indicativeTerritoryScore:round(score),warning:"This heuristic screening score is not demographic proof or an exclusivity determination."};}
 case "Franchise Royalty Calculator":{
 const eligible=Math.max(0,n(d,"grossSales")-n(d,"exclusions")),royalty=eligible*pct(d,"royaltyRate")/100,marketing=eligible*pct(d,"marketingRate")/100,total=royalty+marketing+n(d,"fixedFee");
 return {eligibleNetSales:round(eligible),royaltyDue:round(royalty),marketingLevy:round(marketing),fixedFee:n(d,"fixedFee"),totalPayable:round(total),effectiveFeeRatePercent:eligible?round(total/eligible*100):0,warning:"Apply the sales definition, tax treatment and exclusions in the signed agreement."};}
 case "Multi-brand Cloud Kitchen Comparator":{
 const calc=(suffix:"A"|"B")=>{const revenue=n(d,"orders"+suffix)*n(d,"aov"+suffix),contribution=revenue*(1-pct(d,"food"+suffix)/100-pct(d,"commission"+suffix)/100)-n(d,"opex"+suffix);return {brand:d["brand"+suffix]||"Brand "+suffix,revenue:round(revenue),contribution:round(contribution),marginPercent:revenue?round(contribution/revenue*100):0};};
 const a=calc("A"),b=calc("B");return {brands:[a,b],combinedContribution:round(a.contribution+b.contribution)};}
 case "Expansion Budget Planner":{
 const keys=["franchiseFee","fitout","equipment","deposit","technology","launch","workingCapital"],base=keys.reduce((s,k)=>s+n(d,k),0),cont=base*pct(d,"contingency")/100,total=base+cont,secured=n(d,"ownFunds")+n(d,"funding");
 return {baseExpansionBudget:round(base),contingency:round(cont),totalProjectRequirement:round(total),securedFunding:round(secured),fundingGap:round(Math.max(0,total-secured)),fundingSurplus:round(Math.max(0,secured-total))};}
 case "Outlet Standardization Checklist":{
 const keys=["foodSafety","recipe","service","brand","inventory","staff","equipment","records"],done=keys.filter(k=>["Pass","N/A"].includes(d[k])).length,issues=keys.filter(k=>d[k]==="Action required");
 return {standardCompliancePercent:round(done/keys.length*100),passedOrNotApplicable:done,totalStandards:keys.length,actionRequired:issues,correctiveActionNeeded:issues.length>0,auditStatus:issues.length?"Corrective action needed":done===keys.length?"Ready for sign-off":"In progress"};}
 default:throw new Error("No verified franchise workflow exists for this tool.");
 }
}
