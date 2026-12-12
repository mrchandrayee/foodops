import {z} from "zod";
const n=z.number().nonnegative();
const pct=z.number().min(0).max(100);
const text=z.string().trim().min(1).max(200);
const round=(v:number)=>Math.round((v+Number.EPSILON)*100)/100;
const rows=<T extends z.ZodTypeAny>(schema:T)=>z.array(schema).min(1).max(500);
export function runTechnologyTool(name:string,input:unknown){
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
 default: throw new Error("No verified Technology & POS workflow exists for this tool.");
 }
}
