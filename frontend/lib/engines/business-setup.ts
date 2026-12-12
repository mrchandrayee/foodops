const round=(x:number)=>Math.round((x+Number.EPSILON)*100)/100;
const n=(v:unknown)=>{const x=Number(v??0);if(!Number.isFinite(x)||x<0)throw new Error("Business planning amounts and quantities must be non-negative numbers.");return x;};
const percent=(v:unknown,label:string)=>{const x=n(v);if(x>100)throw new Error(label+" cannot exceed 100%.");return x;};
const sum=(d:Record<string,unknown>,keys:string[])=>round(keys.reduce((s,k)=>s+n(d[k]),0));
export function runBusinessSetupTool(name:string,input:unknown):any{
 const d=input as Record<string,any>;
 if(!d||typeof d!=="object")throw new Error("Business planning inputs are required.");
 switch(name){
 case "Restaurant Business Plan Template":{
 const revenue=n(d.ordersPerDay)*n(d.averageOrderValue)*n(d.operatingDays),foodCost=revenue*percent(d.foodCostPercent,"Food cost")/100;
 return {businessName:d.businessName||"",city:d.city||"",cuisine:d.cuisine||"",monthlyRevenue:round(revenue),annualRevenue:round(revenue*12),foodCost:round(foodCost),estimatedGrossProfit:round(revenue-foodCost),grossMarginPercent:revenue?round((revenue-foodCost)/revenue*100):0,planSections:["Executive summary","Business model","Market and customer","Operations and capacity","Marketing and sales","Management and staffing","Financial assumptions"],assumptions:"Forecast uses entered daily orders, average order value and operating days; excludes unentered costs and seasonality."};}
 case "Cloud Kitchen Business Plan Template":{
 const revenue=n(d.ordersPerDay)*n(d.averageOrderValue)*n(d.operatingDays),food=revenue*percent(d.foodCostPercent,"Food cost")/100,commission=revenue*percent(d.deliveryMix,"Delivery mix")/100*percent(d.platformCommission,"Platform commission")/100,packaging=n(d.ordersPerDay)*n(d.operatingDays)*n(d.packagingPerOrder),fixed=n(d.monthlyRent)+n(d.monthlyPayroll),contribution=round(revenue-food-commission-packaging-fixed);
 return {monthlyRevenue:round(revenue),foodCost:round(food),platformCommission:round(commission),packaging:round(packaging),fixed:round(fixed),contribution,contributionMarginPercent:revenue?round(contribution/revenue*100):0,planSections:["Concept and delivery model","Demand and channels","Kitchen operations","Menu and packaging","Staffing and occupancy","Financial forecast"]};}
 case "Startup Cost Calculator":{
 const subtotal=sum(d,["kitchen","deposit","licences","inventory","packaging","technology","marketing","workingCapital"]),contingencyPercent=percent(d.contingencyPercent,"Contingency");
 return {subtotal,contingency:round(subtotal*contingencyPercent/100),total:round(subtotal*(1+contingencyPercent/100))};}
 case "Location Analysis & Footfall Estimator":{
 const dailyOrders=n(d.footfall)*percent(d.conversion,"Conversion")/100,monthlyRevenue=dailyOrders*30*n(d.averageOrderValue),score=(n(d.targetAudience)+n(d.visibility)+n(d.access)+n(d.deliveryDemand))/20*100;
 return {dailyOrders:round(dailyOrders),monthlyRevenue:round(monthlyRevenue),score:round(Math.max(0,Math.min(100,score))),occupancyRatio:n(d.rent)>0?round(n(d.rent)/Math.max(1,monthlyRevenue)*100):0,assumptions:"30 calendar operating days; validate footfall, conversion, rent and seasonality with a site survey."};}
 case "Rent vs Revenue Ratio Calculator":{
 const occupancy=n(d.monthlyRent)+n(d.maintenance)+n(d.propertyTax),ratio=n(d.monthlyRevenue)>0?occupancy/n(d.monthlyRevenue)*100:0,target=percent(d.targetRatio,"Target rent ratio");
 return {occupancy:round(occupancy),ratio:round(ratio),target,headroom:round(target-ratio),withinTarget:ratio<=target};}
 case "Licensing Checklist (All Licenses)":{
 const statuses:Array<string>=Array.isArray(d.checklistStatuses)?d.checklistStatuses:[],approved=statuses.filter(x=>["Approved","Verified","Not applicable"].includes(x)).length;
 return {items:statuses.length,ready:approved,pending:statuses.length-approved,completion:statuses.length?round(approved/statuses.length*100):0,canLaunch:statuses.length>0&&approved===statuses.length};}
 case "Kitchen Equipment Setup Cost Estimator":{
 const subtotal=sum(d,["equipment","refrigeration","exhaust","prep","dishwashing","smallwares","installation"]),contingencyPercent=percent(d.contingencyPercent,"Contingency");
 return {subtotal,contingency:round(subtotal*contingencyPercent/100),total:round(subtotal*(1+contingencyPercent/100))};}
 case "Interior/Renovation Budget Planner":{
 const subtotal=sum(d,["civil","plumbing","electrical","interior","signage","design","permits"]),contingencyPercent=percent(d.contingencyPercent,"Contingency");
 return {subtotal,contingency:round(subtotal*contingencyPercent/100),total:round(subtotal*(1+contingencyPercent/100))};}
 case "Break-even Timeline Projector":{
 const aov=n(d.averageOrderValue),variablePercent=percent(d.variableCostPercent,"Variable cost"),contribution=aov*(1-variablePercent/100),fixed=n(d.fixedCost),breakEvenOrders=contribution>0?fixed/contribution:null,breakEvenRevenue=breakEvenOrders===null?null:breakEvenOrders*aov,targetProfit=n(d.monthlyTargetOrders)*contribution-fixed,payback=targetProfit>0?n(d.startupInvestment)/targetProfit:null;
 return {contributionPerOrder:round(contribution),breakEvenOrders:breakEvenOrders===null?null:round(breakEvenOrders),breakEvenRevenue:breakEvenRevenue===null?null:round(breakEvenRevenue),targetProfit:round(targetProfit),paybackMonths:payback===null?null:round(payback),viable:contribution>0};}
 case "Funding Requirement Calculator":{
 const project=sum(d,["equipment","deposit","licences","inventory","marketing"]),reserve=n(d.workingCapitalMonths)*n(d.monthlyBurn),requirement=round(project+reserve),available=n(d.ownContribution)+n(d.loan);
 return {project,reserve,requirement,ownContribution:n(d.ownContribution),loan:n(d.loan),gap:round(Math.max(0,requirement-available)),surplus:round(Math.max(0,available-requirement))};}
 case "Vendor Onboarding Plan":{
 const required=["documents","quality","commercial","bank"],complete=required.filter(k=>["Verified","Approved"].includes(d[k])).length;
 return {checks:required.length,complete,readiness:round(complete/required.length*100),canActivate:complete===required.length&&d.status==="Approved",missing:required.filter(k=>!["Verified","Approved"].includes(d[k]))};}
 case "Soft Launch Checklist":
 case "Grand Opening Checklist":{
 const items=Array.isArray(d.items)?d.items:[],complete=items.filter((x:any)=>x.completed===true||x.status==="Completed").length;
 const status=d.status||"Not started";
 return {checklistItems:items.length,complete,pending:items.length-complete,completionPercent:items.length?round(complete/items.length*100):status==="Completed"?100:0,blocked:status==="Blocked",ready:items.length>0&&complete===items.length&&status!=="Blocked"};}
 case "Year 1 Milestone Tracker":{
 const completion=percent(d.completionPercent,"Milestone completion"),budget=n(d.budget),actualCost=n(d.actualCost),targetDate=String(d.targetDate||""),asOfDate=String(d.asOfDate||new Date().toISOString().slice(0,10));
 if(targetDate&&!/^\d{4}-\d{2}-\d{2}$/.test(targetDate))throw new Error("Milestone target date must be a valid date.");
 return {completion,budget,actualCost,variance:round(actualCost-budget),overBudget:actualCost>budget,overdue:!!targetDate&&targetDate<asOfDate&&d.status!=="Completed",daysUntilTarget:targetDate?Math.ceil((Date.parse(targetDate+"T00:00:00Z")-Date.parse(asOfDate+"T00:00:00Z"))/86400000):null};}
 default:throw new Error("No verified business setup workflow exists for this tool.");
 }
}
