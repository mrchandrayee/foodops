import {z} from "zod";
const s=z.string().trim().min(1).max(200),n=z.number().nonnegative(),round=(x:number)=>Math.round((x+Number.EPSILON)*100)/100;
const list=<T extends z.ZodTypeAny>(x:T)=>z.array(x).min(1).max(2000);
function duration(start:string,end:string,breakMinutes:number){const [sh,sm]=start.split(":").map(Number),[eh,em]=end.split(":").map(Number);if([sh,sm,eh,em].some(x=>!Number.isInteger(x))||sh>23||eh>23||sm>59||em>59)throw new Error("Enter valid 24-hour shift times.");let minutes=eh*60+em-(sh*60+sm);if(minutes<=0)minutes+=1440;if(breakMinutes>=minutes)throw new Error("Break must be shorter than the shift.");return minutes-breakMinutes;}
export function runStaffCatalogTool(name:string,input:unknown):any{
 switch(name){
 case "Shift Roster":{
  const d=z.object({weekStart:z.string().date(),shifts:list(z.object({staffCode:s,name:s,role:s,date:z.string().date(),startTime:z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),endTime:z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),breakMinutes:z.number().int().nonnegative(),location:s}).strict())}).strict().parse(input);
  const rows=d.shifts.map(x=>({...x,paidMinutes:duration(x.startTime,x.endTime,x.breakMinutes),hours:round(duration(x.startTime,x.endTime,x.breakMinutes)/60)}));
  const byStaff=[...new Set(rows.map(x=>x.staffCode))].map(staffCode=>{const shifts=rows.filter(x=>x.staffCode===staffCode),sorted=[...shifts].sort((a,b)=>(a.date+a.startTime).localeCompare(b.date+b.startTime));for(let i=1;i<sorted.length;i++)if(sorted[i].date===sorted[i-1].date&&sorted[i].startTime<sorted[i-1].endTime)throw new Error("Overlapping shifts detected for "+staffCode+".");return {staffCode,name:shifts[0].name,shiftCount:shifts.length,totalHours:round(shifts.reduce((sum,x)=>sum+x.hours,0)),dates:[...new Set(shifts.map(x=>x.date))]};});
  return {weekStart:d.weekStart,shifts:rows,staff:byStaff,totalShifts:rows.length,totalScheduledHours:round(rows.reduce((sum,x)=>sum+x.hours,0)),staffCount:byStaff.length};
 }
 case "Overtime Calculator":{
  const d=z.object({employees:list(z.object({staffCode:s,name:s,monthlySalary:n,workingDays:z.number().positive(),standardHoursPerDay:z.number().positive(),overtimeMinutes:n,overtimeMultiplier:z.number().positive().max(5)}).strict())}).strict().parse(input);
  const employees=d.employees.map(x=>{const hourly=x.monthlySalary/(x.workingDays*x.standardHoursPerDay),hours=x.overtimeMinutes/60;return {...x,regularHourlyRate:round(hourly),overtimeHours:round(hours),overtimePay:round(hourly*hours*x.overtimeMultiplier)};});
  return {employees,totalOvertimeHours:round(employees.reduce((s,x)=>s+x.overtimeHours,0)),totalOvertimePay:round(employees.reduce((s,x)=>s+x.overtimePay,0))};
 }
 case "Leave Register":{
  const d=z.object({employees:list(z.object({staffCode:s,name:s,annualEntitlement:n,usedBeforePeriod:n.default(0),requests:z.array(z.object({leaveType:z.enum(["Annual","Sick","Casual","Unpaid","Other"]),startDate:z.string().date(),endDate:z.string().date(),workingDays:z.number().positive(),paid:z.boolean(),status:z.enum(["Pending","Approved","Rejected"])}).strict()).max(500)}).strict())}).strict().parse(input);
  const employees=d.employees.map(x=>{for(const r of x.requests)if(r.endDate<r.startDate)throw new Error("Leave end date cannot precede start date.");const approved=x.requests.filter(r=>r.status==="Approved"),pending=x.requests.filter(r=>r.status==="Pending"),used=approved.filter(r=>r.paid).reduce((s,r)=>s+r.workingDays,0),remaining=x.annualEntitlement-x.usedBeforePeriod-used;return {...x,approvedDays:round(used),pendingDays:round(pending.reduce((s,r)=>s+r.workingDays,0)),remainingEntitlement:round(remaining),overdrawn:remaining<0};});
  return {employees,totalApprovedDays:round(employees.reduce((s,x)=>s+x.approvedDays,0)),pendingRequests:employees.reduce((s,x)=>s+x.requests.filter(r=>r.status==="Pending").length,0),overdrawnEmployees:employees.filter(x=>x.overdrawn).map(x=>x.staffCode)};
 }
 case "Payroll Summary":{
  const d=z.object({period:s,payrolls:list(z.object({staffCode:s,name:s,baseSalary:n,grossPay:n,employeeDeductions:n,employerContributions:n,netPay:n,status:z.enum(["Draft","Approved","Paid"])}).strict())}).strict().parse(input);
  for(const p of d.payrolls)if(p.netPay>p.grossPay+0.01||p.employeeDeductions>p.grossPay+0.01||Math.abs(p.netPay-(p.grossPay-p.employeeDeductions))>0.01)throw new Error("Payroll net pay must equal gross pay less employee deductions for "+p.staffCode+".");
  return {period:d.period,payrolls:d.payrolls,employeeCount:d.payrolls.length,totalBaseSalary:round(d.payrolls.reduce((s,x)=>s+x.baseSalary,0)),totalGrossPay:round(d.payrolls.reduce((s,x)=>s+x.grossPay,0)),totalEmployeeDeductions:round(d.payrolls.reduce((s,x)=>s+x.employeeDeductions,0)),totalEmployerContributions:round(d.payrolls.reduce((s,x)=>s+x.employerContributions,0)),totalNetPay:round(d.payrolls.reduce((s,x)=>s+x.netPay,0)),paidCount:d.payrolls.filter(x=>x.status==="Paid").length,unpaidCount:d.payrolls.filter(x=>x.status!=="Paid").length};
 }
 case "Role & Responsibility Matrix":{
  const d=z.object({roles:list(z.object({role:s,department:s,accessLevel:z.enum(["View","Operate","Approve","Admin"]),responsibilities:list(z.object({task:s,owner:s,backup:z.string().default(""),frequency:z.enum(["Per shift","Daily","Weekly","Monthly","As needed"]),documented:z.boolean()}).strict()),mandatoryTraining:z.array(s).max(200)}).strict())}).strict().parse(input);
  const rows=d.roles.map(x=>{const documented=x.responsibilities.filter(r=>r.documented).length;return {...x,documentedTasks:documented,totalTasks:x.responsibilities.length,documentationPercent:round(documented/x.responsibilities.length*100),missingBackups:x.responsibilities.filter(r=>!r.backup).map(r=>r.task)};});
  return {roles:rows,roleCount:rows.length,totalResponsibilities:rows.reduce((s,x)=>s+x.totalTasks,0),undocumentedTasks:rows.reduce((s,x)=>s+x.totalTasks-x.documentedTasks,0)};
 }
 case "Staff Performance Review":{
  const d=z.object({reviews:list(z.object({staffCode:s,name:s,period:s,attendanceScore:z.number().min(0).max(5),qualityScore:z.number().min(0).max(5),productivityScore:z.number().min(0).max(5),teamworkScore:z.number().min(0).max(5),complianceScore:z.number().min(0).max(5),goalsAchieved:z.number().int().nonnegative(),goalsTotal:z.number().int().positive(),reviewer:s,status:z.enum(["Draft","Discussed","Acknowledged"])}).strict())}).strict().parse(input);
  const reviews=d.reviews.map(x=>{const score=(x.attendanceScore*0.15+x.qualityScore*0.25+x.productivityScore*0.25+x.teamworkScore*0.15+x.complianceScore*0.2);return {...x,weightedScore:round(score),goalCompletionPercent:round(x.goalsAchieved/x.goalsTotal*100),rating:score>=4.5?"Outstanding":score>=3.8?"Strong":score>=3?"Meets expectations":"Improvement required"};});
  return {reviews,reviewCount:reviews.length,averageScore:round(reviews.reduce((s,x)=>s+x.weightedScore,0)/reviews.length),acknowledged:reviews.filter(x=>x.status==="Acknowledged").length,improvementPlans:reviews.filter(x=>x.weightedScore<3).map(x=>x.staffCode)};
 }
 case "Training Tracker":{
  const d=z.object({courses:list(z.object({course:s,category:s,mandatory:z.boolean(),assignedCount:z.number().int().nonnegative(),completedCount:z.number().int().nonnegative(),dueDate:z.string().date(),owner:s,certificateRequired:z.boolean(),certificateExpiry:z.string().date().optional()}).strict())}).strict().parse(input);
  const courses=d.courses.map(x=>{if(x.completedCount>x.assignedCount)throw new Error("Completed training count cannot exceed assigned count.");return {...x,completionPercent:x.assignedCount?round(x.completedCount/x.assignedCount*100):100,pendingCount:x.assignedCount-x.completedCount,overdue:x.completedCount<x.assignedCount&&x.dueDate<new Date().toISOString().slice(0,10),certificateExpired:!!x.certificateExpiry&&x.certificateExpiry<new Date().toISOString().slice(0,10)};});
  return {courses,courseCount:courses.length,assignedSeats:courses.reduce((s,x)=>s+x.assignedCount,0),completedSeats:courses.reduce((s,x)=>s+x.completedCount,0),overdueCourses:courses.filter(x=>x.overdue).map(x=>x.course),expiredCertificates:courses.filter(x=>x.certificateExpired).map(x=>x.course)};
 }
 case "Tip Distribution":{
  const d=z.object({period:s,poolAmount:n,method:z.enum(["Equal","Hours","Points"]),staff:list(z.object({staffCode:s,name:s,hoursWorked:n,points:n,eligible:z.boolean()}).strict())}).strict().parse(input);
  const eligible=d.staff.filter(x=>x.eligible),weight=(x:{hoursWorked:number;points:number})=>d.method==="Equal"?1:d.method==="Hours"?x.hoursWorked:x.points,totalWeight=eligible.reduce((sum,x)=>sum+weight(x),0);
  if(eligible.length&&totalWeight<=0)throw new Error("Eligible staff must have positive allocation weight.");
  const shares=eligible.map(x=>({...x,weight:weight(x),tipShare:round(d.poolAmount*weight(x)/totalWeight)}));
  if(shares.length){const delta=round(d.poolAmount-shares.reduce((sum,x)=>sum+x.tipShare,0));shares[shares.length-1].tipShare=round(shares[shares.length-1].tipShare+delta);}
  return {period:d.period,poolAmount:d.poolAmount,method:d.method,eligibleCount:eligible.length,shares,allocatedAmount:round(shares.reduce((sum,x)=>sum+x.tipShare,0)),unallocatedAmount:round(d.poolAmount-shares.reduce((sum,x)=>sum+x.tipShare,0))};
 }
 case "New Hire Checklist":{
  const d=z.object({hires:list(z.object({staffCode:s,name:s,joiningDate:z.string().date(),department:s,checklist:list(z.object({task:s,mandatory:z.boolean(),status:z.enum(["Pending","In Progress","Done","Not Applicable"]),owner:s,dueDate:z.string().date().optional(),evidence:z.string().max(500).default("")}).strict())}).strict())}).strict().parse(input);
  const hires=d.hires.map(x=>{const required=x.checklist.filter(t=>t.mandatory&&t.status!=="Not Applicable"),done=required.filter(t=>t.status==="Done");return {...x,completionPercent:required.length?round(done.length/required.length*100):100,openTasks:required.filter(t=>t.status!=="Done").map(t=>t.task),overdueTasks:required.filter(t=>t.status!=="Done"&&t.dueDate&&t.dueDate<new Date().toISOString().slice(0,10)).map(t=>t.task)};});
  return {hires,hireCount:hires.length,fullyOnboarded:hires.filter(x=>x.completionPercent===100).length,openTasks:hires.reduce((s,x)=>s+x.openTasks.length,0)};
 }
 case "Exit Checklist":{
  const d=z.object({exits:list(z.object({staffCode:s,name:s,lastWorkingDate:z.string().date(),reason:s,tasks:list(z.object({task:s,mandatory:z.boolean(),status:z.enum(["Pending","Done","Not Applicable"]),owner:s,evidence:z.string().default("")}).strict()),assetsReturned:z.boolean(),accessRevoked:z.boolean(),finalSettlement:n,noDuesConfirmed:z.boolean()}).strict())}).strict().parse(input);
  const exits=d.exits.map(x=>{const open=x.tasks.filter(t=>t.mandatory&&t.status!=="Done"&&t.status!=="Not Applicable");return {...x,openTasks:open.map(t=>t.task),exitClearanceComplete:open.length===0&&x.assetsReturned&&x.accessRevoked&&x.finalSettlement>=0&&x.noDuesConfirmed};});
  return {exits,exitCount:exits.length,cleared:exits.filter(x=>x.exitClearanceComplete).length,pendingClearance:exits.filter(x=>!x.exitClearanceComplete).map(x=>x.staffCode)};
 }
 case "Staff Cost % Dashboard":{
  const d=z.object({periods:list(z.object({period:s,revenue:n,wages:n,overtime:n,incentives:n,employerContributions:n,benefits:n,agencyStaffCost:n,targetPercent:z.number().min(0).max(100)}).strict())}).strict().parse(input);
  const periods=d.periods.map(x=>{const labor=x.wages+x.overtime+x.incentives+x.employerContributions+x.benefits+x.agencyStaffCost;return {...x,totalLaborCost:round(labor),staffCostPercent:x.revenue?round(labor/x.revenue*100):null,variancePercentagePoints:x.revenue?round(labor/x.revenue*100-x.targetPercent):null,status:x.revenue&&labor/x.revenue*100<=x.targetPercent?"At/Below target":"Above target"};});
  const revenue=periods.reduce((s,x)=>s+x.revenue,0),labor=periods.reduce((s,x)=>s+x.totalLaborCost,0);
  return {periods,totalRevenue:round(revenue),totalLaborCost:round(labor),weightedStaffCostPercent:revenue?round(labor/revenue*100):null,overTargetPeriods:periods.filter(x=>x.status==="Above target").map(x=>x.period)};
 }
 case "Weekly Off Planner":{
  const d=z.object({weekStart:z.string().date(),requiredOffDays:z.number().int().min(1).max(2).default(1),staff:list(z.object({staffCode:s,name:s,days:list(z.object({date:z.string().date(),shift:z.string().default(""),weeklyOff:z.boolean(),plannedHours:n}).strict())}).strict())}).strict().parse(input);
  const staff=d.staff.map(x=>{const offs=x.days.filter(y=>y.weeklyOff).length,hours=x.days.reduce((sum,y)=>sum+y.plannedHours,0);return {...x,weeklyOffCount:offs,totalPlannedHours:round(hours),status:offs>=d.requiredOffDays?"Compliant":"Weekly off shortfall"};});
  return {weekStart:d.weekStart,staff,staffCount:staff.length,compliantStaff:staff.filter(x=>x.status==="Compliant").length,shortfall:staff.filter(x=>x.status!=="Compliant").map(x=>({staffCode:x.staffCode,missingOffDays:d.requiredOffDays-x.weeklyOffCount}))};
 }
 case "Incentive Calculator":{
  const d=z.object({employees:list(z.object({staffCode:s,name:s,targetSales:n,actualSales:n,baseIncentive:n,commissionRatePercent:z.number().min(0).max(100),qualityGateMet:z.boolean(),cap:n.default(1000000)}).strict())}).strict().parse(input);
  const employees=d.employees.map(x=>{const achievement=x.targetSales?x.actualSales/x.targetSales*100:0,earned=x.qualityGateMet&&x.actualSales>=x.targetSales?x.baseIncentive+Math.max(0,x.actualSales-x.targetSales)*x.commissionRatePercent/100:0;return {...x,achievementPercent:round(achievement),earnedIncentive:round(Math.min(x.cap,earned)),eligible:x.qualityGateMet&&x.actualSales>=x.targetSales};});
  return {employees,totalIncentive:round(employees.reduce((s,x)=>s+x.earnedIncentive,0)),eligibleCount:employees.filter(x=>x.eligible).length,averageAchievementPercent:round(employees.reduce((s,x)=>s+x.achievementPercent,0)/employees.length)};
 }
 default:throw new Error("No verified Staff & HR catalogue workflow exists for this tool.");
 }
}
