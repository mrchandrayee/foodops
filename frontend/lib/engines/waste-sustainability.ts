import {z} from "zod";

const text=z.string().trim().min(1).max(160);
const nonnegative=z.number().nonnegative();
const positive=z.number().positive();
const round=(n:number)=>Math.round((n+Number.EPSILON)*100)/100;
const dated=z.string().regex(/^\\d{4}-\\d{2}-\\d{2}$/,"Use YYYY-MM-DD dates.");

export function runWasteTool(name:string,input:unknown):any{
 switch(name){
  case "Waste Register":{
   const d=z.object({entries:z.array(z.object({date:dated,item:text,category:z.enum(["Food","Packaging","Oil","General","Other"]),quantity:positive,unit:z.enum(["kg","g","litre","unit"]),unitCost:nonnegative,disposalMethod:z.enum(["Compost","Recycle","Donation","Authorized disposal","Landfill","Other"])}).strict()).min(1).max(1000)}).strict().parse(input);
   const entries=d.entries.map(x=>({...x,cost:round(x.quantity*x.unitCost),estimatedValue:round(x.quantity*x.unitCost)}));
   const totalCost=round(entries.reduce((s,x)=>s+x.estimatedValue,0));
   const categoryTotals=new Map<string,{quantity:number;cost:number;unit:string}>(),methodTotals=new Map<string,{quantity:number;unit:string}>();
   for(const row of entries){const categoryKey=row.category+"|"+row.unit,old=categoryTotals.get(categoryKey)||{quantity:0,cost:0,unit:row.unit};categoryTotals.set(categoryKey,{quantity:old.quantity+row.quantity,cost:old.cost+row.estimatedValue,unit:row.unit});const methodKey=row.disposalMethod+"|"+row.unit,methodOld=methodTotals.get(methodKey)||{quantity:0,unit:row.unit};methodTotals.set(methodKey,{quantity:methodOld.quantity+row.quantity,unit:row.unit})}
   return {entryCount:entries.length,totalWasteCost:totalCost,byCategory:[...categoryTotals].map(([key,v])=>({category:key.split("|")[0],quantity:round(v.quantity),unit:v.unit,cost:round(v.cost)})),byDisposalMethod:[...methodTotals].map(([key,v])=>({method:key.split("|")[0],quantity:round(v.quantity),unit:v.unit})),entries};
  }
  case "Food Waste Cost Calculator":{
   const d=z.object({periodStart:dated,periodEnd:dated,openingFoodStockValue:nonnegative,purchasesValue:nonnegative,closingFoodStockValue:nonnegative,edibleSalesValue:nonnegative,wasteKg:nonnegative,averageCostPerKg:nonnegative}).strict().parse(input);
   if(d.periodEnd<d.periodStart)throw new Error("Period end must be on or after period start.");
   const consumed=d.openingFoodStockValue+d.purchasesValue-d.closingFoodStockValue;
   if(consumed<0)throw new Error("Closing food stock cannot exceed opening stock plus purchases.");
   const wasteCost=d.wasteKg*d.averageCostPerKg;
   return {periodStart:d.periodStart,periodEnd:d.periodEnd,foodConsumedCost:round(consumed),estimatedWasteCost:round(wasteCost),foodWasteCostPercentOfConsumption:consumed?round(wasteCost/consumed*100):0,wasteKg:d.wasteKg,foodCostPercentOfSales:d.edibleSalesValue?round(consumed/d.edibleSalesValue*100):null,netFoodCostAfterWasteExclusion:round(Math.max(0,consumed-wasteCost)),note:"Waste cost is an estimate based on the entered average cost per kg; reconcile it to item-level inventory valuation."};
  }
  case "Waste Segregation Log":{
   const d=z.object({entries:z.array(z.object({date:dated,stream:z.enum(["Wet/Organic","Dry recyclable","Reject/non-recyclable","Used cooking oil","E-waste","Hazardous"]),quantityKg:nonnegative,contaminatedKg:nonnegative,destination:z.enum(["Composting","Recycler","Authorized handler","Municipal collection","Landfill","Other"])}).strict()).min(1).max(1000)}).strict().parse(input);
   for(const x of d.entries)if(x.contaminatedKg>x.quantityKg)throw new Error("Contaminated weight cannot exceed total stream weight.");
   const total=d.entries.reduce((s,x)=>s+x.quantityKg,0),contaminated=d.entries.reduce((s,x)=>s+x.contaminatedKg,0);
   const recovered=d.entries.filter(x=>["Composting","Recycler","Authorized handler"].includes(x.destination)).reduce((s,x)=>s+x.quantityKg-x.contaminatedKg,0);
   return {totalWasteKg:round(total),contaminatedKg:round(contaminated),recoverableOrDivertedKg:round(recovered),diversionRatePercent:total?round(recovered/total*100):0,landfillKg:round(d.entries.filter(x=>x.destination==="Landfill").reduce((s,x)=>s+x.quantityKg,0)),entries:d.entries};
  }
  case "Composting Tracker":{
   const d=z.object({batches:z.array(z.object({batchId:text,startDate:dated,endDate:dated,inputKg:positive,compostOutputKg:nonnegative,rejectedKg:nonnegative}).strict()).min(1).max(500)}).strict().parse(input);
   const rows=d.batches.map(x=>{if(x.endDate<x.startDate)throw new Error("Composting batch end date cannot precede start date.");if(x.compostOutputKg+x.rejectedKg>x.inputKg)throw new Error("Compost output plus rejects cannot exceed input weight.");const days=Math.round((Date.parse(x.endDate+"T00:00:00Z")-Date.parse(x.startDate+"T00:00:00Z"))/86400000)+1;return {...x,cycleDays:days,yieldPercent:round(x.compostOutputKg/x.inputKg*100),massLossKg:round(x.inputKg-x.compostOutputKg-x.rejectedKg)}});
   const inputKg=rows.reduce((s,x)=>s+x.inputKg,0),output=rows.reduce((s,x)=>s+x.compostOutputKg,0);
   return {batchCount:rows.length,totalInputKg:round(inputKg),compostProducedKg:round(output),weightedYieldPercent:inputKg?round(output/inputKg*100):0,averageCycleDays:round(rows.reduce((s,x)=>s+x.cycleDays,0)/rows.length),batches:rows};
  }
  case "Water Usage Tracker":{
   const d=z.object({readings:z.array(z.object({date:dated,meterStart:nonnegative,meterEnd:nonnegative,unit:z.enum(["litre","kilolitre"]),covers:nonnegative,periodSales:nonnegative}).strict()).min(1).max(500)}).strict().parse(input);
   const rows=d.readings.map(x=>{if(x.meterEnd<x.meterStart)throw new Error("Meter end must be greater than or equal to meter start.");const factor=x.unit==="kilolitre"?1000:1;const litres=(x.meterEnd-x.meterStart)*factor;return {...x,usageLitres:round(litres),litresPerCover:x.covers?round(litres/x.covers):null,litresPerThousandSales:x.periodSales?round(litres/x.periodSales*1000):null}});
   const total=rows.reduce((s,x)=>s+x.usageLitres,0),covers=rows.reduce((s,x)=>s+x.covers,0),sales=rows.reduce((s,x)=>s+x.periodSales,0);
   return {periodCount:rows.length,totalWaterLitres:round(total),totalWaterKilolitres:round(total/1000),litresPerCover:covers?round(total/covers):null,litresPerThousandSales:sales?round(total/sales*1000):null,readings:rows};
  }
  case "Energy Consumption":{
   const d=z.object({readings:z.array(z.object({date:dated,meterStart:nonnegative,meterEnd:nonnegative,unit:z.enum(["kWh","MWh"]),tariffPerKwh:nonnegative,revenue:nonnegative}).strict()).min(1).max(500)}).strict().parse(input);
   const rows=d.readings.map(x=>{if(x.meterEnd<x.meterStart)throw new Error("Meter end must be greater than or equal to meter start.");const kwh=(x.meterEnd-x.meterStart)*(x.unit==="MWh"?1000:1);return {...x,consumptionKwh:round(kwh),energyCost:round(kwh*x.tariffPerKwh),energyCostPercentOfRevenue:x.revenue?round(kwh*x.tariffPerKwh/x.revenue*100):null}});
   const kwh=rows.reduce((s,x)=>s+x.consumptionKwh,0),cost=rows.reduce((s,x)=>s+x.energyCost,0),revenue=rows.reduce((s,x)=>s+x.revenue,0);
   return {periodCount:rows.length,totalConsumptionKwh:round(kwh),totalEnergyCost:round(cost),weightedCostPerKwh:kwh?round(cost/kwh):0,energyCostPercentOfRevenue:revenue?round(cost/revenue*100):null,readings:rows};
  }
  case "Packaging Waste Tracker":{
   const d=z.object({entries:z.array(z.object({date:dated,material:text,unitsUsed:nonnegative,unitWeightGrams:nonnegative,unitCost:nonnegative,recyclableUnits:nonnegative,compostableUnits:nonnegative}).strict()).min(1).max(1000)}).strict().parse(input);
   const rows=d.entries.map(x=>{if(x.recyclableUnits+x.compostableUnits>x.unitsUsed)throw new Error("Recyclable plus compostable units cannot exceed units used.");return {...x,totalWeightKg:round(x.unitsUsed*x.unitWeightGrams/1000),cost:round(x.unitsUsed*x.unitCost),divertibleUnits:x.recyclableUnits+x.compostableUnits}});
   const units=rows.reduce((s,x)=>s+x.unitsUsed,0),divertible=rows.reduce((s,x)=>s+x.divertibleUnits,0);
   return {entries:rows,unitsUsed:units,totalPackagingWeightKg:round(rows.reduce((s,x)=>s+x.totalWeightKg,0)),totalPackagingCost:round(rows.reduce((s,x)=>s+x.cost,0)),recyclableOrCompostableUnits:divertible,divertibleSharePercent:units?round(divertible/units*100):0};
  }
  case "Waste Target Dashboard":{
   const d=z.object({periods:z.array(z.object({period:text,wasteKg:nonnegative,sales:nonnegative,covers:nonnegative,targetKg:nonnegative,baselineWasteKg:nonnegative.optional()}).strict()).min(1).max(120)}).strict().parse(input);
   const rows=d.periods.map(x=>({...x,wastePerCover:x.covers?round(x.wasteKg/x.covers):null,wastePerThousandSales:x.sales?round(x.wasteKg/x.sales*1000):null,varianceToTargetKg:round(x.wasteKg-x.targetKg),targetStatus:x.wasteKg<=x.targetKg?"On target":"Above target",reductionVsBaselinePercent:x.baselineWasteKg&&x.baselineWasteKg>0?round((x.baselineWasteKg-x.wasteKg)/x.baselineWasteKg*100):null}));
   const total=rows.reduce((s,x)=>s+x.wasteKg,0),target=rows.reduce((s,x)=>s+x.targetKg,0);
   return {periods:rows,totalWasteKg:round(total),totalTargetKg:round(target),varianceToTargetKg:round(total-target),periodsOnTarget:rows.filter(x=>x.targetStatus==="On target").length,weightedWastePerThousandSales:rows.reduce((s,x)=>s+x.sales,0)?round(total/rows.reduce((s,x)=>s+x.sales,0)*1000):null};
  }
  case "Donation Register":{
   const d=z.object({donations:z.array(z.object({date:dated,item:text,quantity:positive,unit:z.enum(["kg","litre","portion","unit"]),estimatedValue:nonnegative,recipient:text,dispatchReference:text,temperatureControlled:z.boolean(),handoverConfirmed:z.boolean()}).strict()).min(1).max(1000)}).strict().parse(input);
   const unconfirmed=d.donations.filter(x=>!x.handoverConfirmed);
   return {donationCount:d.donations.length,totalQuantity:round(d.donations.reduce((s,x)=>s+x.quantity,0)),estimatedValue:round(d.donations.reduce((s,x)=>s+x.estimatedValue,0)),confirmedHandoverCount:d.donations.length-unconfirmed.length,pendingHandoverCount:unconfirmed.length,temperatureControlRequiredCount:d.donations.filter(x=>x.temperatureControlled).length,unconfirmedReferences:unconfirmed.map(x=>x.dispatchReference),donations:d.donations,note:"Record food safety checks, time/temperature controls and recipient handover evidence under your applicable food-safety procedures."};
  }
  case "Sustainability Audit":{
   const d=z.object({auditDate:dated,site:text,items:z.array(z.object({area:z.enum(["Food waste","Water","Energy","Packaging","Segregation","Procurement","Compliance","Training"]),control:text,critical:z.boolean(),status:z.enum(["Compliant","Partial","Non-compliant","Not applicable"]),evidence:z.string().max(1000).default(""),owner:z.string().max(120).default(""),dueDate:dated.optional()}).strict()).min(1).max(300)}).strict().parse(input);
   const applicable=d.items.filter(x=>x.status!=="Not applicable"),passed=applicable.filter(x=>x.status==="Compliant").length,open=applicable.filter(x=>x.status==="Partial"||x.status==="Non-compliant");
   return {auditDate:d.auditDate,site:d.site,controlsReviewed:d.items.length,applicableControls:applicable.length,compliantControls:passed,partialControls:applicable.filter(x=>x.status==="Partial").length,nonCompliantControls:applicable.filter(x=>x.status==="Non-compliant").length,compliancePercent:applicable.length?round(passed/applicable.length*100):null,criticalOpenFindings:open.filter(x=>x.critical).length,actionRequired:open.map(x=>({area:x.area,control:x.control,critical:x.critical,owner:x.owner,dueDate:x.dueDate??null,evidence:x.evidence})),items:d.items};
  }
  default:throw new Error("No verified Waste & Sustainability workflow exists for this tool.");
 }
}
