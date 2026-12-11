import {NextRequest,NextResponse} from "next/server";
import {randomUUID} from "node:crypto";
import {db} from "@/lib/db";
import {getCurrentUser,canAccessArea} from "@/lib/auth";
import {staffInput,attendanceInput,payrollInput,calculateAttendanceSummary,calculatePayroll} from "@/lib/engines/staff";
export const runtime="nodejs";
const fail=(message:string,status=400)=>NextResponse.json({error:message},{status});
export async function GET(req:NextRequest){
 const user=await getCurrentUser();if(!user)return fail("Authentication required",401);
 if(!canAccessArea(user,"staff",false))return NextResponse.json({error:"Your workspace role does not have read access to staff."},{status:403});
 const month=req.nextUrl.searchParams.get("month")||new Date().toISOString().slice(0,7);
 if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(month))return fail("Invalid attendance month.");
 const staff=db.prepare("SELECT id,staff_code as staffCode,name,department,designation,joining_date as joiningDate,employment_type as employmentType,status,monthly_salary as monthlySalary,phone,email,address,gender,emergency_contact as emergencyContact,notes FROM staff_members WHERE user_id=? AND outlet_id=? ORDER BY status,department,name").all(user.id,user.outletId);
 const attendance=db.prepare("SELECT a.id,a.staff_id as staffId,a.attendance_date as attendanceDate,a.status,a.check_in as checkIn,a.check_out as checkOut,a.break_minutes as breakMinutes,a.overtime_minutes as overtimeMinutes,a.notes FROM staff_attendance a JOIN staff_members s ON s.id=a.staff_id WHERE a.user_id=? AND a.outlet_id=? AND a.attendance_date LIKE ? ORDER BY a.attendance_date,s.name").all(user.id,user.outletId,month+"-%");
 const payroll=db.prepare("SELECT p.*,s.name as staffName,s.staff_code as staffCode FROM staff_payroll_runs p JOIN staff_members s ON s.id=p.staff_id WHERE p.user_id=? AND p.outlet_id=? AND p.period=? ORDER BY s.name").all(user.id,user.outletId,month);
 const advances=db.prepare("SELECT a.id,a.staff_id as staffId,s.name as staffName,a.advance_date as advanceDate,a.amount,a.recovered_amount as recoveredAmount,a.purpose,a.status FROM staff_advances a JOIN staff_members s ON s.id=a.staff_id WHERE a.user_id=? AND a.outlet_id=? ORDER BY a.advance_date DESC LIMIT 200").all(user.id,user.outletId);
 const summaries=(staff as any[]).map(s=>({staffId:s.id,...calculateAttendanceSummary((attendance as any[]).filter(a=>a.staffId===s.id),new Date(Number(month.slice(0,4)),Number(month.slice(5,7)),0).getDate())}));
 return NextResponse.json({staff,attendance,payroll,advances,summaries,month});
}
export async function POST(req:NextRequest){
 const user=await getCurrentUser();if(!user)return fail("Authentication required",401);
 if(!canAccessArea(user,"staff",true))return NextResponse.json({error:"Your workspace role does not have write access to staff."},{status:403});
 let raw:any;try{raw=await req.json()}catch{return fail("Invalid JSON body");}
 if(raw?.action==="staff"){
  const p=staffInput.safeParse(raw.data);if(!p.success)return fail(p.error.issues[0]?.message||"Invalid staff details");
  const d=p.data,id=randomUUID();
  try {
   db.prepare("INSERT INTO staff_members(id,user_id,outlet_id,staff_code,name,department,designation,joining_date,employment_type,status,monthly_salary,phone,email,address,gender,emergency_contact,notes) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)").run(id,user.id,user.outletId,d.staffCode,d.name,d.department,d.designation,d.joiningDate,d.employmentType,d.status,d.monthlySalary,d.phone||null,d.email||null,d.address||null,d.gender||null,d.emergencyContact||null,d.notes||null);
   return NextResponse.json({id},{status:201});
  } catch(e:any) {
   return fail(String(e?.message).includes("UNIQUE")?"Staff ID already exists.":"Could not create staff record.",409);
  }
 }
 if(raw?.action==="attendance"){
  const p=attendanceInput.safeParse(raw.data);if(!p.success)return fail(p.error.issues[0]?.message||"Invalid attendance entry");
  const d=p.data,id=randomUUID();if(!db.prepare("SELECT id FROM staff_members WHERE id=? AND user_id=? AND outlet_id=? AND status!='exited'") .get(d.staffId,user.id,user.outletId))return fail("Staff member not found or exited.",404);
  db.prepare("INSERT INTO staff_attendance(id,user_id,outlet_id,staff_id,attendance_date,status,check_in,check_out,break_minutes,overtime_minutes,notes) VALUES(?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT(user_id,staff_id,attendance_date) DO UPDATE SET status=excluded.status,check_in=excluded.check_in,check_out=excluded.check_out,break_minutes=excluded.break_minutes,overtime_minutes=excluded.overtime_minutes,notes=excluded.notes,updated_at=CURRENT_TIMESTAMP").run(id,user.id,user.outletId,d.staffId,d.attendanceDate,d.status,d.checkIn||null,d.checkOut||null,d.breakMinutes,d.overtimeMinutes,d.notes||null);
  return NextResponse.json({ok:true});
 }
 if(raw?.action==="payroll"){
  const p=payrollInput.safeParse(raw.data);if(!p.success)return fail(p.error.issues[0]?.message||"Invalid payroll inputs");
  const d=p.data,staff=db.prepare("SELECT id,monthly_salary as monthlySalary,status FROM staff_members WHERE id=? AND user_id=? AND outlet_id=?").get(d.staffId,user.id,user.outletId) as any;
  if(!staff||staff.status==="exited")return fail("Active staff member not found.",404);
  const rows=db.prepare("SELECT status,overtime_minutes as overtimeMinutes FROM staff_attendance WHERE user_id=? AND outlet_id=? AND staff_id=? AND attendance_date LIKE ?").all(user.id,user.outletId,d.staffId,d.period+"-%") as any[];
  const days=calculateAttendanceSummary(rows,d.workingDays);
  const outstanding=db.prepare("SELECT COALESCE(SUM(amount-recovered_amount),0) as due FROM staff_advances WHERE user_id=? AND outlet_id=? AND staff_id=? AND status='open'").get(user.id,user.outletId,d.staffId) as any;
  if(d.advancesRecovered>Number(outstanding.due)+0.001)return fail("Advance recovery exceeds the employee's outstanding advance balance.");
  const result=calculatePayroll({monthlySalary:staff.monthlySalary,workingDays:d.workingDays,payableDays:days.payableDays,overtimeMinutes:days.overtimeMinutes,overtimeRatePerHour:d.overtimeRatePerHour,incentives:d.incentives,tips:d.tips,pfEmployeeRate:d.pfEmployeeRate,pfEmployerRate:d.pfEmployerRate,esiEmployeeRate:d.esiEmployeeRate,esiEmployerRate:d.esiEmployerRate,professionalTax:d.professionalTax,otherDeductions:d.otherDeductions,advancesRecovered:d.advancesRecovered});
  const id=randomUUID();
  db.prepare("INSERT INTO staff_payroll_runs(id,user_id,outlet_id,staff_id,period,working_days,payable_days,base_salary,prorated_salary,overtime_pay,incentives,tips,gross_pay,pf_employee,esi_employee,professional_tax,other_deductions,advances_recovered,net_pay,employer_pf,employer_esi) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT(user_id,staff_id,period) DO UPDATE SET working_days=excluded.working_days,payable_days=excluded.payable_days,base_salary=excluded.base_salary,prorated_salary=excluded.prorated_salary,overtime_pay=excluded.overtime_pay,incentives=excluded.incentives,tips=excluded.tips,gross_pay=excluded.gross_pay,pf_employee=excluded.pf_employee,esi_employee=excluded.esi_employee,professional_tax=excluded.professional_tax,other_deductions=excluded.other_deductions,advances_recovered=excluded.advances_recovered,net_pay=excluded.net_pay,employer_pf=excluded.employer_pf,employer_esi=excluded.employer_esi WHERE staff_payroll_runs.status='draft'").run(id,user.id,user.outletId,d.staffId,d.period,d.workingDays,days.payableDays,staff.monthlySalary,result.proratedSalary,result.overtimePay,d.incentives,d.tips,result.grossPay,result.pfEmployee,result.esiEmployee,d.professionalTax,d.otherDeductions,d.advancesRecovered,result.netPay,result.pfEmployer,result.esiEmployer);
  const saved=db.prepare("SELECT id FROM staff_payroll_runs WHERE user_id=? AND outlet_id=? AND staff_id=? AND period=?").get(user.id,user.outletId,d.staffId,d.period) as any;

  return NextResponse.json({id:saved.id,...days,...result},{status:201});
 }
 if(raw?.action==="payroll-status"){
  const status=raw.status;if(!["approved","paid"].includes(status))return fail("Invalid payroll status.");
  const run=db.prepare("SELECT id,status FROM staff_payroll_runs WHERE id=? AND user_id=? AND outlet_id=?").get(raw.id,user.id,user.outletId) as any;
  if(!run)return fail("Payroll run not found.",404);if(run.status==="paid")return fail("Paid payroll is locked.",409);if(status==="paid"&&run.status!=="approved")return fail("Approve payroll before marking it paid.",409);
  if(status==="paid"){const p=db.prepare("SELECT staff_id as staffId,advances_recovered as advancesRecovered FROM staff_payroll_runs WHERE id=? AND user_id=? AND outlet_id=?").get(raw.id,user.id,user.outletId) as any;if(p.advancesRecovered>0){let remaining=p.advancesRecovered;const adv=db.prepare("SELECT id,amount,recovered_amount as recovered FROM staff_advances WHERE user_id=? AND outlet_id=? AND staff_id=? AND status='open' ORDER BY advance_date,id").all(user.id,user.outletId,p.staffId) as any[];const update=db.prepare("UPDATE staff_advances SET recovered_amount=?,status=? WHERE id=? AND user_id=? AND outlet_id=?");for(const a of adv){if(remaining<=0)break;const take=Math.min(remaining,a.amount-a.recovered),next=a.recovered+take;update.run(next,next>=a.amount-0.001?"settled":"open",a.id,user.id,user.outletId);remaining-=take;}if(remaining>0.001)return fail("Outstanding advance balance changed; recalculate payroll before payment.",409);}}db.prepare("UPDATE staff_payroll_runs SET status=?,paid_at=CASE WHEN ?='paid' THEN CURRENT_TIMESTAMP ELSE paid_at END WHERE id=? AND user_id=? AND outlet_id=?").run(status,status,raw.id,user.id,user.outletId);return NextResponse.json({ok:true,status});
 }
 if(raw?.action==="advance"){
  const d=raw.data||{};if(typeof d.staffId!=="string"||typeof d.purpose!=="string"||!d.purpose.trim()||!Number.isFinite(d.amount)||d.amount<=0||!/^\d{4}-\d{2}-\d{2}$/.test(d.advanceDate))return fail("Enter a valid staff advance.");
  if(!db.prepare("SELECT id FROM staff_members WHERE id=? AND user_id=? AND outlet_id=?").get(d.staffId,user.id,user.outletId))return fail("Staff member not found.",404);
  const id=randomUUID();db.prepare("INSERT INTO staff_advances(id,user_id,outlet_id,staff_id,advance_date,amount,purpose) VALUES(?,?,?,?,?,?,?)").run(id,user.id,user.outletId,d.staffId,d.advanceDate,d.amount,d.purpose.trim());return NextResponse.json({id},{status:201});
 }
 return fail("Unknown HR action.");
}
