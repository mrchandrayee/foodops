import {z} from "zod";
const dateTime=z.string().datetime({offset:true});
export const safetyLogInput=z.object({
 logType:z.enum(["temperature","cleaning","hygiene","pest_control","water_quality","oil_quality","health_check","general"]),
 subject:z.string().trim().min(2).max(160),observedAt:dateTime,
 readingValue:z.number().finite().optional(),readingUnit:z.string().trim().max(24).optional(),
 result:z.enum(["pass","fail","na"]),notes:z.string().trim().max(1000).optional(),
 recordedBy:z.string().trim().min(2).max(100)
}).strict().superRefine((d,ctx)=>{
 if(d.logType==="temperature"&&d.readingValue===undefined)ctx.addIssue({code:"custom",path:["readingValue"],message:"Temperature logs require a numeric reading."});
 if(d.readingValue!==undefined&&!d.readingUnit)ctx.addIssue({code:"custom",path:["readingUnit"],message:"A unit is required with a numeric reading."});
});
export const correctiveActionInput=z.object({
 logId:z.string().uuid(),action:z.string().trim().min(5).max(1000),
 owner:z.string().trim().min(2).max(100),dueAt:dateTime
}).strict();
export const actionUpdateInput=z.object({
 actionId:z.string().uuid(),status:z.enum(["open","in_progress","closed"]),
 resolution:z.string().trim().min(5).max(1000).optional()
}).strict().superRefine((d,ctx)=>{
 if(d.status==="closed"&&!d.resolution)ctx.addIssue({code:"custom",path:["resolution"],message:"Resolution is required to close a corrective action."});
});
export const checklistTemplateInput=z.object({
 name:z.string().trim().min(3).max(120),frequency:z.enum(["daily","weekly","monthly","per_shift"]),
 items:z.array(z.string().trim().min(2).max(160)).min(1).max(100)
}).strict().superRefine((d,ctx)=>{
 if(new Set(d.items.map(x=>x.toLowerCase())).size!==d.items.length)ctx.addIssue({code:"custom",path:["items"],message:"Checklist items must be unique."});
});
export const checklistRunInput=z.object({
 templateId:z.string().uuid(),completedBy:z.string().trim().min(2).max(100),
 completedAt:dateTime,answers:z.array(z.object({item:z.string().min(2),status:z.enum(["pass","fail","na"]),notes:z.string().max(500).optional()}).strict()).min(1).max(100),
 notes:z.string().trim().max(1000).optional()
}).strict();
export function checklistPassed(answers:Array<{status:"pass"|"fail"|"na"}>){return answers.every(x=>x.status!=="fail");}

const catalogDate=z.string().date(),catalogText=z.string().trim().min(1).max(240),catalogMoney=z.number().nonnegative();
const catalogToday=()=>new Date().toISOString().slice(0,10);
const daysTo=(date:string)=>Math.ceil((Date.parse(date+"T00:00:00Z")-Date.parse(catalogToday()+"T00:00:00Z"))/86400000);
const pct2=(x:number)=>Math.round((x+Number.EPSILON)*100)/100;
export function runFoodSafetyCatalogTool(name:string,input:unknown):any{
 switch(name){
 case "FSSAI License Register":{
  const d=z.object({licenses:z.array(z.object({businessName:catalogText,site:catalogText,licenseType:z.enum(["Registration","State","Central"]),licenseNumber:catalogText,issueDate:catalogDate,validityMode:z.enum(["Perpetual","Fixed"]),expiryDate:catalogDate.optional(),status:z.enum(["Active","Pending","Suspended","Cancelled"]),documentsComplete:z.boolean(),owner:catalogText}).strict()).min(1).max(500)}).strict().parse(input);
  const rows=d.licenses.map(x=>{if(x.validityMode==="Fixed"&&!x.expiryDate)throw new Error("Fixed-validity licences require an expiry date.");const days=x.expiryDate?daysTo(x.expiryDate):null;return {...x,daysToExpiry:days,complianceStatus:x.status!=="Active"?x.status:days!==null&&days<0?"Expired":days!==null&&days<=30?"Renewal Due":x.documentsComplete?"Current":"Documents Incomplete"};});
  return {licenses:rows,licenseCount:rows.length,activeCount:rows.filter(x=>x.status==="Active").length,renewalDue:rows.filter(x=>x.complianceStatus==="Renewal Due"||x.complianceStatus==="Expired").map(x=>x.licenseNumber),documentGaps:rows.filter(x=>!x.documentsComplete).map(x=>x.licenseNumber)};
 }
 case "Food Handler Health Register":{
  const d=z.object({handlers:z.array(z.object({staffCode:catalogText,name:catalogText,site:catalogText,fitForFoodHandling:z.enum(["Fit","Restricted","Not Cleared"]),certificateDate:catalogDate,certificateExpiry:catalogDate,trainingCompleted:z.boolean(),trainingDate:catalogDate.optional(),reviewedBy:catalogText,notes:z.string().max(500).default("")}).strict()).min(1).max(1000)}).strict().parse(input);
  const rows=d.handlers.map(x=>({...x,certificateDaysRemaining:daysTo(x.certificateExpiry),certificateStatus:daysTo(x.certificateExpiry)<0?"Expired":daysTo(x.certificateExpiry)<=30?"Renewal Due":"Current",workStatus:x.fitForFoodHandling==="Fit"&&daysTo(x.certificateExpiry)>=0&&x.trainingCompleted?"Cleared":"Action Required"}));
  return {handlers:rows,handlerCount:rows.length,cleared:rows.filter(x=>x.workStatus==="Cleared").length,actionRequired:rows.filter(x=>x.workStatus==="Action Required").map(x=>({staffCode:x.staffCode,name:x.name,reason:[x.fitForFoodHandling!=="Fit"?"Fitness status not cleared":null,x.certificateStatus==="Expired"?"Certificate expired":x.certificateStatus==="Renewal Due"?"Certificate renewal due":null,!x.trainingCompleted?"Training incomplete":null].filter(Boolean)})),note:"Record fitness clearance and certificate administration only; do not enter diagnoses or unnecessary medical details."};
 }
 case "Allergen Register":{
  const d=z.object({items:z.array(z.object({menuItem:catalogText,ingredients:z.string().trim().min(1),contains:z.array(z.enum(["Gluten","Crustaceans","Eggs","Fish","Peanuts","Soybeans","Milk","Tree nuts","Celery","Mustard","Sesame","Sulphites","Lupin","Molluscs"])),mayContain:z.array(z.string().trim().min(1)).default([]),crossContactControls:z.string().max(1000).default(""),menuDeclaration:z.boolean(),staffBriefed:z.boolean(),lastReviewed:catalogDate,owner:catalogText}).strict()).min(1).max(2000)}).strict().parse(input);
  const rows=d.items.map(x=>({...x,allergens:[...new Set([...x.contains,...x.mayContain])],riskStatus:!x.menuDeclaration||!x.staffBriefed?"Action Required":"Reviewed"}));
  return {items:rows,itemCount:rows.length,declaredItems:rows.filter(x=>x.menuDeclaration).length,missingMenuDeclarations:rows.filter(x=>!x.menuDeclaration).map(x=>x.menuItem),staffBriefingGaps:rows.filter(x=>!x.staffBriefed).map(x=>x.menuItem),crossContactControlGaps:rows.filter(x=>x.allergens.length>0&&!x.crossContactControls.trim()).map(x=>x.menuItem),note:"Confirm allergen declarations against supplier specifications, recipe changes and applicable food-labelling requirements."};
 }
 case "Food Recall Plan":{
  const d=z.object({recallId:catalogText,product:catalogText,batchCode:catalogText,reason:catalogText,initiatedDate:catalogDate,distributedQuantity:catalogMoney,recoveredQuantity:catalogMoney,affectedOutlets:z.array(catalogText).min(1),customerNotificationStatus:z.enum(["Not Started","In Progress","Completed","Not Required"]),authorityNotificationStatus:z.enum(["Not Started","In Progress","Completed","Not Required"]),disposition:z.enum(["Quarantined","Returned","Destroyed","Pending"]),recallOwner:catalogText,status:z.enum(["Draft","Active","Monitoring","Closed"])}).strict().parse(input);
  if(d.recoveredQuantity>d.distributedQuantity)throw new Error("Recovered quantity cannot exceed distributed quantity.");
  const remaining=d.distributedQuantity-d.recoveredQuantity;
  return {...d,remainingQuantity:pct2(remaining),recoveryRatePercent:d.distributedQuantity?pct2(d.recoveredQuantity/d.distributedQuantity*100):0,notificationGaps:[...(d.customerNotificationStatus!=="Completed"&&d.customerNotificationStatus!=="Not Required"?["Customer notification"]:[]),...(d.authorityNotificationStatus!=="Completed"&&d.authorityNotificationStatus!=="Not Required"?["Authority notification"]:[])],recallComplete:remaining<=0&&["Completed","Not Required"].includes(d.customerNotificationStatus)&&["Completed","Not Required"].includes(d.authorityNotificationStatus)&&d.status==="Closed"};
 }
 case "Incident Register":{
  const d=z.object({incidents:z.array(z.object({incidentId:catalogText,date:catalogDate,type:z.enum(["Food contamination","Foodborne illness complaint","Foreign object","Temperature breach","Pest activity","Allergen incident","Injury","Other"]),severity:z.enum(["Low","Medium","High","Critical"]),site:catalogText,product:z.string().default(""),affectedPeople:z.number().int().nonnegative(),estimatedLoss:catalogMoney,status:z.enum(["Open","Investigating","Corrective Action","Closed"]),owner:catalogText,correctiveAction:z.string().max(1000).default(""),dueDate:catalogDate.optional(),closedDate:catalogDate.optional()}).strict()).min(1).max(1000)}).strict().parse(input);
  const rows=d.incidents.map(x=>{if(x.closedDate&&x.closedDate<x.date)throw new Error("Incident close date cannot precede incident date.");const overdue=x.status!=="Closed"&&!!x.dueDate&&daysTo(x.dueDate)<0;return {...x,ageDays:Math.max(0,-daysTo(x.date)),overdue};});
  return {incidents:rows,incidentCount:rows.length,openIncidents:rows.filter(x=>x.status!=="Closed").length,criticalOpen:rows.filter(x=>x.status!=="Closed"&&x.severity==="Critical").map(x=>x.incidentId),overdueActions:rows.filter(x=>x.overdue).map(x=>x.incidentId),totalEstimatedLoss:pct2(rows.reduce((s,x)=>s+x.estimatedLoss,0)),totalAffectedPeople:rows.reduce((s,x)=>s+x.affectedPeople,0)};
 }
 case "FSSAI Renewal Tracker":{
  const d=z.object({renewals:z.array(z.object({licenseNumber:catalogText,site:catalogText,licenseType:z.enum(["Registration","State","Central"]),expiryDate:catalogDate,renewalLeadDays:z.number().int().nonnegative().max(365),applicationStatus:z.enum(["Not Started","Preparing","Submitted","Approved","Rejected"]),documentsComplete:z.boolean(),owner:catalogText,feeBudget:catalogMoney}).strict()).min(1).max(500)}).strict().parse(input);
  const rows=d.renewals.map(x=>({...x,daysToExpiry:daysTo(x.expiryDate),renewalWindowOpen:daysTo(x.expiryDate)<=x.renewalLeadDays,actionRequired:x.applicationStatus!=="Approved"&&daysTo(x.expiryDate)<=x.renewalLeadDays,renewalStatus:daysTo(x.expiryDate)<0&&x.applicationStatus!=="Approved"?"Expired":daysTo(x.expiryDate)<=x.renewalLeadDays&&x.applicationStatus!=="Approved"?"Renewal Action":"Current"}));
  return {renewals:rows,licenseCount:rows.length,renewalActions:rows.filter(x=>x.actionRequired).length,expired:rows.filter(x=>x.renewalStatus==="Expired").length,missingDocuments:rows.filter(x=>!x.documentsComplete).map(x=>x.licenseNumber),renewalBudget: pct2(rows.filter(x=>x.actionRequired).reduce((s,x)=>s+x.feeBudget,0))};
 }
 default:throw new Error("No verified Food Safety catalogue workflow exists for this tool.");
 }
}
