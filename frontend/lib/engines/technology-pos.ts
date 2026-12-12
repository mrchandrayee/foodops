import {z} from "zod";
const n=z.number().nonnegative();
const pct=z.number().min(0).max(100);
const text=z.string().trim().min(1).max(200);
const round=(v:number)=>Math.round((v+Number.EPSILON)*100)/100;
const rows=<T extends z.ZodTypeAny>(schema:T)=>z.array(schema).min(1).max(500);
export function runTechnologyTool(name:string,input:unknown):any{
 switch(name){
 case "POS System Comparison Checklist":{
  const d=z.object({vendors:rows(z.object({vendor:text,monthlyFee:n,setupFee:n,hardwareCost:n,criteria:rows(z.object({criterion:text,weight:z.number().positive(),score:z.number().min(1).max(5)}))}))}).parse(input);
  const results=d.vendors.map(v=>{const weight=v.criteria.reduce((s,x)=>s+x.weight,0);const score=weight?round(v.criteria.reduce((s,x)=>s+x.weight*x.score,0)/weight):0;return {vendor:v.vendor,weightedScore:score,firstYearCost:round(v.setupFee+v.hardwareCost+v.monthlyFee*12),monthlyRecurringCost:v.monthlyFee,criteriaCount:v.criteria.length};}).sort((a,b)=>b.weightedScore-a.weightedScore||a.firstYearCost-b.firstYearCost);
  return {vendors:results,recommendedVendor:results[0]?.vendor??null,selectionNote:"Compare weighted functional score with first-year total cost; confirm security, support and contract terms before purchase."};
 }
 case "Daily POS Sales Report Template":{
  const d=z.object({businessDate:z.string().min(1),outlet:text,grossSales:n,discounts:n,refunds:n,voids:n,taxCollected:n,netSales:n,openingCash:n,cashCollected:n,cardCollected:n,upiCollected:n,otherCollected:n,expectedCash:n,actualCash:n}).parse(input);
  const calculated=round(d.grossSales-d.discounts-d.refunds-d.voids),tenders=round(d.cashCollected+d.cardCollected+d.upiCollected+d.otherCollected),cashVariance=round(d.actualCash-(d.openingCash+d.cashCollected));
  return {businessDate:d.businessDate,outlet:d.outlet,calculatedNetSales:calculated,enteredNetSales:d.netSales,netSalesVariance:round(d.netSales-calculated),tenderTotal:tenders,tenderVsNetSalesVariance:round(tenders-d.netSales),taxCollected:d.taxCollected,expectedCash:round(d.openingCash+d.cashCollected),actualCash:d.actualCash,cashVariance,status:Math.abs(calculated-d.netSales)<0.01&&Math.abs(tenders-d.netSales)<0.01&&Math.abs(cashVariance)<0.01?"Reconciled":"Review variances"};
 }
 case "POS-to-Accounting Reconciliation":{
  const d=z.object({periodStart:z.string().min(1),periodEnd:z.string().min(1),pos:rows(z.object({method:text,amount:n})),ledger:rows(z.object({method:text,amount:n}))}).parse(input);
  if(d.periodEnd<d.periodStart)throw new Error("Period end must be on or after period start.");
  const methods=[...new Set([...d.pos.map(x=>x.method),...d.ledger.map(x=>x.method)])];
  const lines=methods.map(method=>{const p=d.pos.filter(x=>x.method===method).reduce((s,x)=>s+x.amount,0),l=d.ledger.filter(x=>x.method===method).reduce((s,x)=>s+x.amount,0);return {method,posAmount:round(p),ledgerAmount:round(l),variance:round(p-l),status:Math.abs(p-l)<0.01?"Matched":"Investigate"};});
  return {periodStart:d.periodStart,periodEnd:d.periodEnd,lines,posTotal:round(lines.reduce((s,x)=>s+x.posAmount,0)),ledgerTotal:round(lines.reduce((s,x)=>s+x.ledgerAmount,0)),netVariance:round(lines.reduce((s,x)=>s+x.variance,0)),matchedMethods:lines.filter(x=>x.status==="Matched").length,unmatchedMethods:lines.filter(x=>x.status!=="Matched").map(x=>x.method),status:lines.every(x=>x.status==="Matched")?"Reconciled":"Unreconciled"};
 }
 case "Digital Menu QR Code Tracker":{
  const d=z.object({periodStart:z.string().min(1),periodEnd:z.string().min(1),outlets:rows(z.object({outlet:text,qrCodeId:text,active:z.boolean(),scans:n,menuViews:n,orders:n,revenue:n,printedCopies:n,lastTested:z.string().optional()}))}).parse(input);
  const total=d.outlets.reduce((s,x)=>({scans:s.scans+x.scans,views:s.views+x.menuViews,orders:s.orders+x.orders,revenue:s.revenue+x.revenue}),{scans:0,views:0,orders:0,revenue:0});
  return {outlets:d.outlets.map(x=>({...x,scanToOrderPercent:x.scans?round(x.orders/x.scans*100):0,averageOrderValue:x.orders?round(x.revenue/x.orders):0,status:!x.active?"Inactive":!x.lastTested?"Test QR code":"Active"})),...{totalScans:total.scans,totalMenuViews:total.views,totalOrders:total.orders,totalRevenue:round(total.revenue),scanToOrderPercent:total.scans?round(total.orders/total.scans*100):0},inactiveQrCodes:d.outlets.filter(x=>!x.active).map(x=>x.qrCodeId)};
 }
 case "Online Ordering Website Performance":{
  const d=z.object({periodStart:z.string().min(1),periodEnd:z.string().min(1),sessions:n,menuViews:n,addToCarts:n,checkouts:n,orders:n,grossRevenue:n,cancelledOrders:n,refundValue:n,marketingSpend:n}).parse(input);
  if(d.periodEnd<d.periodStart)throw new Error("Period end must be on or after period start.");
  return {sessions:d.sessions,menuViews:d.menuViews,addToCarts:d.addToCarts,checkouts:d.checkouts,orders:d.orders,grossRevenue:d.grossRevenue,netRevenue:round(d.grossRevenue-d.refundValue),sessionToOrderPercent:d.sessions?round(d.orders/d.sessions*100):0,menuViewRate:d.sessions?round(d.menuViews/d.sessions*100):0,cartRate:d.menuViews?round(d.addToCarts/d.menuViews*100):0,checkoutCompletionPercent:d.checkouts?round(d.orders/d.checkouts*100):0,cancellationRate:d.orders?round(d.cancelledOrders/d.orders*100):0,averageOrderValue:d.orders?round(d.grossRevenue/d.orders):0,marketingReturn:d.marketingSpend?round((d.grossRevenue-d.marketingSpend)/d.marketingSpend*100):null};
 }
 case "Payment Gateway Reconciliation":{
  const d=z.object({settlementDate:z.string().min(1),gateway:text,transactions:rows(z.object({reference:text,orderId:text,grossAmount:n,fee:n,taxOnFee:n,refund:n,settledAmount:n,status:z.enum(["Captured","Settled","Refunded","Failed","Pending"])}))}).parse(input);
  const lines=d.transactions.map(x=>{const expected=round(x.grossAmount-x.fee-x.taxOnFee-x.refund);return {...x,expectedSettlement:expected,variance:round(x.settledAmount-expected),reconciliationStatus:x.status==="Failed"?"Failed":x.status==="Pending"?"Pending":Math.abs(x.settledAmount-expected)<0.01?"Matched":"Mismatch"};});
  return {gateway:d.gateway,settlementDate:d.settlementDate,transactionCount:lines.length,grossAmount:round(lines.reduce((s,x)=>s+x.grossAmount,0)),fees:round(lines.reduce((s,x)=>s+x.fee+x.taxOnFee,0)),refunds:round(lines.reduce((s,x)=>s+x.refund,0)),expectedSettlement:round(lines.reduce((s,x)=>s+x.expectedSettlement,0)),actualSettlement:round(lines.reduce((s,x)=>s+x.settledAmount,0)),netVariance:round(lines.reduce((s,x)=>s+x.variance,0)),matched:lines.filter(x=>x.reconciliationStatus==="Matched").length,exceptions:lines.filter(x=>!["Matched"].includes(x.reconciliationStatus)),lines};
 }
 case "Software Subscription Cost Tracker":{
  const d=z.object({subscriptions:rows(z.object({software:text,vendor:text,plan:text,billingCycle:z.enum(["Monthly","Quarterly","Annual"]),amount:n,users:n,renewalDate:z.string().min(1),autoRenew:z.boolean(),businessPurpose:text,owner:text,status:z.enum(["Active","Cancelled","Trial","On Hold"])}))}).parse(input);
  const active=d.subscriptions.filter(x=>x.status==="Active"),factor=(x:{billingCycle:string;amount:number})=>x.billingCycle==="Monthly"?12:x.billingCycle==="Quarterly"?4:1;
  const rowsOut=d.subscriptions.map(x=>({...x,annualizedCost:round(x.amount*factor(x)),costPerUser:x.users?round(x.amount*factor(x)/x.users):null}));
  return {subscriptions:rowsOut,activeCount:active.length,annualizedActiveSpend:round(rowsOut.filter(x=>x.status==="Active").reduce((s,x)=>s+x.annualizedCost,0)),renewalsNext30Days:rowsOut.filter(x=>x.status==="Active"&&x.renewalDate>=new Date().toISOString().slice(0,10)&&x.renewalDate<=new Date(Date.now()+30*86400000).toISOString().slice(0,10)).map(x=>({software:x.software,renewalDate:x.renewalDate,annualizedCost:x.annualizedCost}))};
 }
 case "Data Backup Checklist":{
  const d=z.object({system:text,owner:text,backups:rows(z.object({backupDate:z.string().min(1),backupType:z.enum(["Full","Incremental","Database","Files"]),destination:text,status:z.enum(["Success","Failed","Partial"]),sizeGb:n,encrypted:z.boolean(),offsite:z.boolean(),restoreTested:z.boolean(),restoreTestDate:z.string().optional(),notes:z.string().max(1000).default("")}))}).parse(input);
  return {system:d.system,backupCount:d.backups.length,successful:d.backups.filter(x=>x.status==="Success").length,failed:d.backups.filter(x=>x.status==="Failed").length,encryptedCount:d.backups.filter(x=>x.encrypted).length,offsiteCount:d.backups.filter(x=>x.offsite).length,restoreTestedCount:d.backups.filter(x=>x.restoreTested).length,totalBackupSizeGb:round(d.backups.reduce((s,x)=>s+x.sizeGb,0)),actions:d.backups.filter(x=>x.status!=="Success"||!x.encrypted||!x.offsite||!x.restoreTested).map(x=>({backupDate:x.backupDate,backupType:x.backupType,issues:[...(x.status!=="Success"?["Backup not successful"]:[]),...(!x.encrypted?["Encryption missing"]:[]),...(!x.offsite?["Offsite copy missing"]:[]),...(!x.restoreTested?["Restore test due"]:[])]}))};
 }
 case "Staff POS Training Checklist":{
  const d=z.object({staffName:text,staffId:text,trainer:text,trainingDate:z.string().min(1),skills:rows(z.object({skill:text,weight:z.number().positive(),score:z.number().min(0).max(5),passed:z.boolean(),remarks:z.string().max(500).default("")}))}).parse(input);
  const weight=d.skills.reduce((s,x)=>s+x.weight,0),score=weight?round(d.skills.reduce((s,x)=>s+x.weight*x.score/5,0)/weight*100):0,failed=d.skills.filter(x=>!x.passed||x.score<3).map(x=>x.skill);
  return {staffName:d.staffName,weightedReadinessPercent:score,totalSkills:d.skills.length,passedSkills:d.skills.length-failed.length,failedSkills:failed,readyForIndependentPOSUse:failed.length===0&&score>=80,recommendation:failed.length===0&&score>=80?"Ready for supervised sign-off":"Refresher training required"};
 }
 case "Tech Troubleshooting Log":{
  const d=z.object({outlet:text,incidents:rows(z.object({incidentId:text,reportedAt:z.string().min(1),system:text,category:z.enum(["POS","Network","Printer","Payment","Ordering","Hardware","Software","Security","Other"]),severity:z.enum(["Low","Medium","High","Critical"]),description:z.string().min(3).max(2000),owner:text,responseAt:z.string().optional(),resolvedAt:z.string().optional(),status:z.enum(["Open","In Progress","Resolved","Closed"]),rootCause:z.string().max(1000).default(""),resolution:z.string().max(2000).default("")}))}).parse(input);
  const duration=(a:string,b:string)=>{const ms=new Date(b).getTime()-new Date(a).getTime();if(!Number.isFinite(ms)||ms<0)throw new Error("Incident timestamps must be valid and chronological.");return round(ms/60000);};
  const rowsOut=d.incidents.map(x=>({...x,responseMinutes:x.responseAt?duration(x.reportedAt,x.responseAt):null,resolutionMinutes:x.resolvedAt?duration(x.reportedAt,x.resolvedAt):null}));
  const resolved=rowsOut.filter(x=>x.resolutionMinutes!==null);
  return {outlet:d.outlet,totalIncidents:rowsOut.length,openIncidents:rowsOut.filter(x=>x.status==="Open"||x.status==="In Progress").length,criticalIncidents:rowsOut.filter(x=>x.severity==="Critical").length,averageResponseMinutes:round(rowsOut.filter(x=>x.responseMinutes!==null).reduce((s,x)=>s+(x.responseMinutes||0),0)/Math.max(1,rowsOut.filter(x=>x.responseMinutes!==null).length)),averageResolutionMinutes:round(resolved.reduce((s,x)=>s+(x.resolutionMinutes||0),0)/Math.max(1,resolved.length)),incidents:rowsOut};
 }

 case "POS Readiness Checklist":{
  const d=z.object({outlet:text,auditDate:z.string().min(1),checks:rows(z.object({area:z.enum(["Hardware","Network","Billing","Inventory","Payments","Tax","Security","Backup","Training","Support"]),control:text,critical:z.boolean(),status:z.enum(["Pass","Partial","Fail","Not applicable"]),evidence:z.string().max(1000).default(""),owner:z.string().max(120).default("")}))}).parse(input);
  const applicable=d.checks.filter(x=>x.status!=="Not applicable"),passed=applicable.filter(x=>x.status==="Pass").length,failed=applicable.filter(x=>x.status==="Fail"||x.status==="Partial");
  return {outlet:d.outlet,auditDate:d.auditDate,totalChecks:d.checks.length,applicableChecks:applicable.length,passedChecks:passed,partialChecks:applicable.filter(x=>x.status==="Partial").length,failedChecks:applicable.filter(x=>x.status==="Fail").length,readinessPercent:applicable.length?round(passed/applicable.length*100):null,criticalBlockers:failed.filter(x=>x.critical).map(x=>x.control),actionItems:failed.map(x=>({area:x.area,control:x.control,owner:x.owner,evidence:x.evidence}))};
 }
 case "POS Device Register":{
  const d=z.object({devices:rows(z.object({deviceId:text,deviceType:z.enum(["POS terminal","KDS","Receipt printer","Barcode scanner","Cash drawer","Router","Tablet","Other"]),brand:text,model:text,serialNumber:text,outlet:text,purchaseDate:z.string().min(1),purchaseCost:n,warrantyEnd:z.string().min(1),status:z.enum(["Active","Under repair","Spare","Retired"]),lastServiceDate:z.string().optional()}))}).parse(input);
  const today=new Date().toISOString().slice(0,10),rowsOut=d.devices.map(x=>({...x,warrantyStatus:x.warrantyEnd<today?"Expired":x.warrantyEnd<=new Date(Date.now()+30*86400000).toISOString().slice(0,10)?"Expires within 30 days":"In warranty"}));
  return {devices:rowsOut,deviceCount:rowsOut.length,activeDevices:rowsOut.filter(x=>x.status==="Active").length,underRepair:rowsOut.filter(x=>x.status==="Under repair").length,totalAcquisitionCost:round(rowsOut.reduce((s,x)=>s+x.purchaseCost,0)),expiredWarranty:rowsOut.filter(x=>x.warrantyStatus==="Expired").map(x=>x.deviceId),warrantyDueSoon:rowsOut.filter(x=>x.warrantyStatus==="Expires within 30 days").map(x=>x.deviceId)};
 }
 case "Software Subscription Register": return runTechnologyTool("Software Subscription Cost Tracker",input);
 case "Integration Credentials Register":{
  const d=z.object({integrations:rows(z.object({integration:text,provider:text,environment:z.enum(["Production","Sandbox","Development"]),owner:text,credentialVault:z.boolean(),lastRotated:z.string().date().optional(),rotationDue:z.string().date().optional(),lastTested:z.string().date().optional(),status:z.enum(["Active","Inactive","Pending","Failed"]),notes:z.string().max(500).default("")}))}).parse(input);
  const today=new Date().toISOString().slice(0,10),rowsOut=d.integrations.map(x=>({...x,rotationStatus:!x.credentialVault?"Secret storage not verified":!x.rotationDue?"Rotation date missing":x.rotationDue<today?"Rotation overdue":x.rotationDue<=new Date(Date.now()+30*86400000).toISOString().slice(0,10)?"Rotation due soon":"Current"}));
  return {integrations:rowsOut,totalIntegrations:rowsOut.length,activeProduction:rowsOut.filter(x=>x.environment==="Production"&&x.status==="Active").length,credentialsNotVaulted:rowsOut.filter(x=>!x.credentialVault).map(x=>x.integration),rotationActions:rowsOut.filter(x=>x.rotationStatus!=="Current").map(x=>({integration:x.integration,status:x.rotationStatus,owner:x.owner})),securityNote:"Never enter API keys, passwords, tokens or private keys in this register. Store secrets only in an approved secrets manager."};
 }
 case "Printer & Network Checklist":{
  const d=z.object({outlet:text,auditDate:z.string().min(1),checks:rows(z.object({asset:text,area:z.enum(["Internet","Router","Switch","Wi-Fi","POS LAN","Receipt printer","KDS","Power/UPS"]),status:z.enum(["Pass","Degraded","Fail","Not tested"]),critical:z.boolean(),measuredValue:z.string().max(120).default(""),notes:z.string().max(500).default("")}))}).parse(input);
  const failures=d.checks.filter(x=>x.status==="Fail"||x.status==="Degraded");
  return {outlet:d.outlet,auditDate:d.auditDate,checks:d.checks.length,passed:d.checks.filter(x=>x.status==="Pass").length,failed:d.checks.filter(x=>x.status==="Fail").length,degraded:d.checks.filter(x=>x.status==="Degraded").length,criticalIssues:failures.filter(x=>x.critical).map(x=>x.asset),followUp:failures.map(x=>({asset:x.asset,area:x.area,status:x.status,notes:x.notes}))};
 }
 case "API Integration Tracker":{
  const d=z.object({integrations:rows(z.object({name:text,provider:text,environment:z.enum(["Production","Sandbox","Development"]),method:z.enum(["GET","POST","PUT","PATCH","DELETE"]),endpoint:text,status:z.enum(["Healthy","Degraded","Down","Not monitored"]),lastChecked:z.string().min(1),latencyMs:n,errorRatePercent:pct,monthlyCalls:n,owner:text}).strict())}).parse(input);
  const calls=d.integrations.reduce((s,x)=>s+x.monthlyCalls,0);
  return {integrations:d.integrations.map(x=>({...x,healthScore:round((x.status==="Healthy"?100:x.status==="Degraded"?60:x.status==="Down"?0:50)*(1-x.errorRatePercent/100)),risk:x.status==="Down"||x.errorRatePercent>=5?"High":x.status==="Degraded"||x.errorRatePercent>1?"Medium":"Low"})),integrationCount:d.integrations.length,healthyCount:d.integrations.filter(x=>x.status==="Healthy").length,downCount:d.integrations.filter(x=>x.status==="Down").length,totalMonthlyCalls:calls,weightedErrorRatePercent:calls?round(d.integrations.reduce((s,x)=>s+x.monthlyCalls*x.errorRatePercent/100,0)/calls*100):0};
 }
 case "Cybersecurity Checklist":{
  const d=z.object({outlet:text,auditDate:z.string().min(1),controls:rows(z.object({domain:z.enum(["Identity & access","Endpoint","Network","Data protection","Application","Payments","Backup","Incident response","Staff awareness","Vendor security"]),control:text,critical:z.boolean(),status:z.enum(["Implemented","Partial","Missing","Not applicable"]),evidence:z.string().max(1000).default(""),owner:z.string().max(120).default("")}))}).parse(input);
  const applicable=d.controls.filter(x=>x.status!=="Not applicable"),implemented=applicable.filter(x=>x.status==="Implemented").length,risks=applicable.filter(x=>x.status==="Missing"||x.status==="Partial");
  return {outlet:d.outlet,auditDate:d.auditDate,controlsReviewed:d.controls.length,applicableControls:applicable.length,implementedControls:implemented,partialControls:risks.filter(x=>x.status==="Partial").length,missingControls:risks.filter(x=>x.status==="Missing").length,implementationPercent:applicable.length?round(implemented/applicable.length*100):null,criticalGaps:risks.filter(x=>x.critical).map(x=>x.control),remediation:risks.map(x=>({domain:x.domain,control:x.control,critical:x.critical,owner:x.owner,evidence:x.evidence}))};
 }
 case "POS Downtime Log":{
  const d=z.object({outlet:text,incidents:rows(z.object({incidentId:text,system:text,startedAt:z.string().min(1),restoredAt:z.string().optional(),severity:z.enum(["Low","Medium","High","Critical"]),affectedTerminals:n,estimatedLostOrders:n,estimatedLostSales:n,rootCause:text,status:z.enum(["Open","Investigating","Restored","Closed"])}))}).parse(input);
  const incidents=d.incidents.map(x=>{const start=Date.parse(x.startedAt),end=x.restoredAt?Date.parse(x.restoredAt):Date.now();if(!Number.isFinite(start)||!Number.isFinite(end)||end<start)throw new Error("Downtime timestamps must be valid and chronological.");return {...x,downtimeMinutes:round((end-start)/60000)}}),totalMinutes=incidents.reduce((s,x)=>s+x.downtimeMinutes,0);
  return {outlet:d.outlet,incidentCount:incidents.length,openIncidents:incidents.filter(x=>!["Restored","Closed"].includes(x.status)).length,totalDowntimeMinutes:round(totalMinutes),totalDowntimeHours:round(totalMinutes/60),estimatedLostOrders:incidents.reduce((s,x)=>s+x.estimatedLostOrders,0),estimatedLostSales:round(incidents.reduce((s,x)=>s+x.estimatedLostSales,0)),criticalIncidents:incidents.filter(x=>x.severity==="Critical").length,incidents};
 }
 case "IT Asset Register":{
  const d=z.object({assets:rows(z.object({assetId:text,asset:text,category:z.enum(["Computer","Network","POS","Printer","Security","Other"]),serialNumber:text,outlet:text,purchaseDate:z.string().date(),purchaseCost:n,residualValue:n,usefulLifeMonths:z.number().int().positive(),status:z.enum(["In service","Under repair","Disposed","Lost"]),warrantyEnd:z.string().date().optional()}))}).parse(input);
  const today=new Date().toISOString().slice(0,10),assets=d.assets.map(x=>{if(x.residualValue>x.purchaseCost)throw new Error("Residual value cannot exceed purchase cost.");const elapsed=Math.max(0,(Date.now()-Date.parse(x.purchaseDate+"T00:00:00Z"))/(30.4375*86400000)),monthly=(x.purchaseCost-x.residualValue)/x.usefulLifeMonths,accumulated=Math.min(x.purchaseCost-x.residualValue,monthly*elapsed);return {...x,monthlyDepreciation:round(monthly),accumulatedDepreciation:round(accumulated),netBookValue:round(x.purchaseCost-accumulated),warrantyExpired:x.warrantyEnd?x.warrantyEnd<today:null};});
  return {assets,assetCount:assets.length,totalPurchaseCost:round(assets.reduce((s,x)=>s+x.purchaseCost,0)),totalNetBookValue:round(assets.reduce((s,x)=>s+x.netBookValue,0)),monthlyDepreciation:round(assets.filter(x=>x.status!=="Disposed"&&x.status!=="Lost").reduce((s,x)=>s+x.monthlyDepreciation,0)),underRepair:assets.filter(x=>x.status==="Under repair").length};
 }
 default: throw new Error("No verified Technology & POS workflow exists for this tool.");
 }
}
