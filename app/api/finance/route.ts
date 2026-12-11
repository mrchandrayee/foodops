import {NextRequest,NextResponse} from "next/server";
import {randomUUID} from "node:crypto";
import {z} from "zod";
import {db} from "@/lib/db";
import {getCurrentUser,canAccessArea} from "@/lib/auth";
import {expenseInput,cashbookInput,cashClosingInput,calculateCashExpected,calculateCashVariance} from "@/lib/engines/finance";
export const runtime="nodejs";
const fail=(message:string,status=400)=>NextResponse.json({error:message},{status});
export async function GET(req:NextRequest){
 const user=await getCurrentUser();if(!user)return fail("Authentication required",401);
 if(!canAccessArea(user,"finance",false))return NextResponse.json({error:"Your workspace role does not have read access to finance."},{status:403});
 const from=req.nextUrl.searchParams.get("from")||new Date().toISOString().slice(0,8)+"01";
 const to=req.nextUrl.searchParams.get("to")||new Date().toISOString().slice(0,10);
 if(!/^\d{4}-\d{2}-\d{2}$/.test(from)||!/^\d{4}-\d{2}-\d{2}$/.test(to)||from>to)return fail("Invalid report date range.");
 const expenses=db.prepare("SELECT id,expense_date as expenseDate,category,description,amount,payment_method as paymentMethod,vendor,reference,notes FROM finance_expenses WHERE user_id=? AND outlet_id=? AND expense_date BETWEEN ? AND ? ORDER BY expense_date DESC,created_at DESC LIMIT 500").all(user.id,user.outletId,from,to);
 const cashbook=db.prepare("SELECT id,entry_date as entryDate,entry_type as entryType,amount,category,description,reference FROM cashbook_entries WHERE user_id=? AND outlet_id=? AND entry_date BETWEEN ? AND ? ORDER BY entry_date DESC,created_at DESC LIMIT 500").all(user.id,user.outletId,from,to);
 const closings=db.prepare("SELECT id,business_date as businessDate,opening_float as openingFloat,expected_cash as expectedCash,actual_cash as actualCash,variance,closed_by as closedBy,notes FROM daily_cash_closings WHERE user_id=? AND outlet_id=? AND business_date BETWEEN ? AND ? ORDER BY business_date DESC").all(user.id,user.outletId,from,to);
 const revenue=db.prepare("SELECT COALESCE(SUM(subtotal),0) as netSales,COUNT(*) as orders FROM sales_orders WHERE user_id=? AND outlet_id=? AND status<>'voided' AND date(created_at) BETWEEN ? AND ?").get(user.id,user.outletId,from,to) as any;
 const payments=db.prepare("SELECT COALESCE(SUM(CASE WHEN method='cash' THEN amount ELSE 0 END),0) as cashCollected,COALESCE(SUM(CASE WHEN method<>'cash' THEN amount ELSE 0 END),0) as digitalCollected FROM sales_payments WHERE user_id=? AND outlet_id=? AND status='captured' AND date(created_at) BETWEEN ? AND ?").get(user.id,user.outletId,from,to) as any;
 const refunds=db.prepare("SELECT COALESCE(SUM(amount),0) as totalRefunds,COALESCE(SUM(CASE WHEN method='cash' THEN amount ELSE 0 END),0) as cashRefunds FROM sales_refunds WHERE user_id=? AND outlet_id=? AND status='processed' AND date(created_at) BETWEEN ? AND ?") .get(user.id,user.outletId,from,to) as any;
 const cogs=db.prepare("SELECT COALESCE(SUM(a.quantity*a.unit_cost),0) as cogs FROM sales_order_stock_allocations a JOIN sales_orders o ON o.id=a.order_id WHERE a.user_id=? AND a.outlet_id=? AND a.reversed_at IS NULL AND date(o.created_at) BETWEEN ? AND ?").get(user.id,user.outletId,from,to) as any;

 const paymentRows=db.prepare("SELECT o.channel,p.method,SUM(p.amount) as amount FROM sales_payments p JOIN sales_orders o ON o.id=p.order_id WHERE p.user_id=? AND p.outlet_id=? AND o.outlet_id=? AND p.status='captured' AND date(p.created_at) BETWEEN ? AND ? AND o.status<>'voided' GROUP BY o.channel,p.method").all(user.id,user.outletId,user.outletId,from,to) as any[];
 const refundRows=db.prepare("SELECT o.channel,r.method,SUM(r.amount) as amount FROM sales_refunds r JOIN sales_orders o ON o.id=r.order_id WHERE r.user_id=? AND r.outlet_id=? AND o.outlet_id=? AND r.status='processed' AND date(r.created_at) BETWEEN ? AND ? GROUP BY o.channel,r.method").all(user.id,user.outletId,user.outletId,from,to) as any[];
 const salesMap=new Map<string,any>();for(const x of paymentRows){const k=x.channel+"|"+x.method;salesMap.set(k,{channel:x.channel,method:x.method,systemAmount:Number(x.amount),refunds:0});}
 for(const x of refundRows){const k=x.channel+"|"+x.method;const row=salesMap.get(k)||{channel:x.channel,method:x.method,systemAmount:0,refunds:0};row.refunds=Number(x.amount);salesMap.set(k,row);}
 const salesRows=[...salesMap.values()].map(x=>({...x,systemAmount:Math.round((x.systemAmount-x.refunds+Number.EPSILON)*100)/100}));
 const reconciliations=db.prepare("SELECT id,business_date as businessDate,channel,method,system_amount as systemAmount,actual_amount as actualAmount,variance,reference,notes,recorded_by as recordedBy FROM sales_reconciliations WHERE user_id=? AND outlet_id=? AND business_date BETWEEN ? AND ? ORDER BY business_date DESC,channel,method").all(user.id,user.outletId,from,to);
 const denominationRows=db.prepare("SELECT c.business_date as businessDate,l.denomination,l.piece_count as count,l.line_total as lineTotal FROM cash_count_lines l JOIN daily_cash_closings c ON c.id=l.closing_id WHERE c.user_id=? AND c.outlet_id=? AND c.business_date BETWEEN ? AND ? ORDER BY c.business_date DESC,l.denomination DESC").all(user.id,user.outletId,from,to);
 const expenseTotal=(expenses as any[]).reduce((s,x)=>s+x.amount,0);
 const cashIn=(cashbook as any[]).filter(x=>x.entryType==="cash_in").reduce((s,x)=>s+x.amount,0);
 const cashOut=(cashbook as any[]).filter(x=>x.entryType==="cash_out").reduce((s,x)=>s+x.amount,0)+(expenses as any[]).filter(x=>x.paymentMethod==="cash").reduce((s,x)=>s+x.amount,0);
 const bankDeposits=(cashbook as any[]).filter(x=>x.entryType==="bank_deposit").reduce((s,x)=>s+x.amount,0);
 const bankWithdrawals=(cashbook as any[]).filter(x=>x.entryType==="bank_withdrawal").reduce((s,x)=>s+x.amount,0);
 const netSales=revenue.netSales-refunds.totalRefunds,grossProfit=netSales-cogs.cogs,operatingResult=grossProfit-expenseTotal;
 return NextResponse.json({from,to,expenses,cashbook,closings,salesRows,reconciliations,denominationRows,summary:{orders:revenue.orders,netSales, cashCollected:payments.cashCollected,digitalCollected:payments.digitalCollected,refunds:refunds.totalRefunds,cogs:cogs.cogs,grossProfit,expenses:expenseTotal,operatingResult,foodCostPercent:netSales>0?cogs.cogs/netSales*100:0,cashbookIn:cashIn,cashbookOut:cashOut,bankDeposits,bankWithdrawals}});
}
export async function POST(req:NextRequest){
 const user=await getCurrentUser();if(!user)return fail("Authentication required",401);
 if(!canAccessArea(user,"finance",true))return NextResponse.json({error:"Your workspace role does not have write access to finance."},{status:403});
 let raw:any;try{raw=await req.json()}catch{return fail("Invalid JSON body");}

 if(raw?.action==="sales-reconcile"){
  const schema=z.object({businessDate:z.string().date(),recordedBy:z.string().trim().min(2).max(100),lines:z.array(z.object({channel:z.enum(["counter","dine_in","takeaway","online","delivery"]),method:z.enum(["cash","upi","card","bank_transfer","wallet","other"]),actualAmount:z.number().nonnegative().finite(),reference:z.string().trim().max(120).optional(),notes:z.string().trim().max(300).optional()}).strict()).min(1).max(100)}).strict().superRefine((d,ctx)=>{const keys=d.lines.map(x=>x.channel+"|"+x.method);if(new Set(keys).size!==keys.length)ctx.addIssue({code:"custom",message:"Each channel/payment method can appear only once."});});
  const p=schema.safeParse(raw.data);if(!p.success)return fail(p.error.issues[0]?.message||"Invalid sales reconciliation.");
  const d=p.data;const write=db.transaction(()=>{const result=[];for(const line of d.lines){const system=db.prepare("SELECT COALESCE((SELECT SUM(p.amount) FROM sales_payments p JOIN sales_orders o ON o.id=p.order_id WHERE p.user_id=? AND p.outlet_id=? AND o.outlet_id=? AND o.channel=? AND p.method=? AND p.status='captured' AND o.status<>'voided' AND date(p.created_at)=?),0)-COALESCE((SELECT SUM(r.amount) FROM sales_refunds r JOIN sales_orders o ON o.id=r.order_id WHERE r.user_id=? AND r.outlet_id=? AND o.outlet_id=? AND o.channel=? AND r.method=? AND r.status='processed' AND date(r.created_at)=?),0) as amount").get(user.id,user.outletId,user.outletId,line.channel,line.method,d.businessDate,user.id,user.outletId,user.outletId,line.channel,line.method,d.businessDate) as any;const systemAmount=Math.round((Number(system.amount)+Number.EPSILON)*100)/100,variance=Math.round((line.actualAmount-systemAmount+Number.EPSILON)*100)/100;const id=randomUUID();db.prepare("INSERT INTO sales_reconciliations(id,user_id,outlet_id,business_date,channel,method,system_amount,actual_amount,variance,reference,notes,recorded_by) VALUES(?,?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT(user_id,outlet_id,business_date,channel,method) DO UPDATE SET system_amount=excluded.system_amount,actual_amount=excluded.actual_amount,variance=excluded.variance,reference=excluded.reference,notes=excluded.notes,recorded_by=excluded.recorded_by,created_at=CURRENT_TIMESTAMP").run(id,user.id,user.outletId,d.businessDate,line.channel,line.method,systemAmount,line.actualAmount,variance,line.reference??null,line.notes??null,d.recordedBy);result.push({channel:line.channel,method:line.method,systemAmount,actualAmount:line.actualAmount,variance});}return result;})();return NextResponse.json({businessDate:d.businessDate,lines:write,totalVariance:Math.round((write.reduce((s,x)=>s+x.variance,0)+Number.EPSILON)*100)/100},{status:201});
 }
 if(raw?.action==="expense"){
  const p=expenseInput.safeParse(raw.data);if(!p.success)return fail(p.error.issues[0]?.message||"Invalid expense.");
  const d=p.data,id=randomUUID();
  db.prepare("INSERT INTO finance_expenses(id,user_id,outlet_id,expense_date,category,description,amount,payment_method,vendor,reference,notes) VALUES(?,?,?,?,?,?,?,?,?,?,?)").run(id,user.id,user.outletId,d.expenseDate,d.category,d.description,d.amount,d.paymentMethod,d.vendor??null,d.reference??null,d.notes??null);
  return NextResponse.json({id},{status:201});
 }
 if(raw?.action==="cashbook"){
  const p=cashbookInput.safeParse(raw.data);if(!p.success)return fail(p.error.issues[0]?.message||"Invalid cashbook entry.");
  const d=p.data,id=randomUUID();
  db.prepare("INSERT INTO cashbook_entries(id,user_id,outlet_id,entry_date,entry_type,amount,category,description,reference) VALUES(?,?,?,?,?,?,?,?,?)").run(id,user.id,user.outletId,d.entryDate,d.entryType,d.amount,d.category,d.description,d.reference??null);
  return NextResponse.json({id},{status:201});
 }
 if(raw?.action==="close-day"){
  const p=cashClosingInput.safeParse(raw.data);if(!p.success)return fail(p.error.issues[0]?.message||"Invalid cash closing.");
  const d=p.data;
  const result=db.transaction(()=>{
   const existing=db.prepare("SELECT id FROM daily_cash_closings WHERE user_id=? AND outlet_id=? AND business_date=?") .get(user.id,user.outletId,d.businessDate);
   if(existing)throw new Error("This business date is already closed. Reopen through an audited correction workflow.");
   const sales=db.prepare("SELECT COALESCE(SUM(p.amount),0) as amount FROM sales_payments p JOIN sales_orders o ON o.id=p.order_id WHERE p.user_id=? AND p.outlet_id=? AND o.outlet_id=? AND p.method='cash' AND p.status='captured' AND date(p.created_at)=? AND o.status<>'voided'")     .get(user.id,user.outletId,user.outletId,d.businessDate) as any;
   const refunds=db.prepare("SELECT COALESCE(SUM(amount),0) as amount FROM sales_refunds WHERE user_id=? AND outlet_id=? AND method='cash' AND status='processed' AND date(created_at)=?").get(user.id,user.outletId,d.businessDate) as any;
   const entries=db.prepare("SELECT entry_type as type,COALESCE(SUM(amount),0) as amount FROM cashbook_entries WHERE user_id=? AND outlet_id=? AND entry_date=? GROUP BY entry_type").all(user.id,user.outletId,d.businessDate) as Array<{type:string;amount:number}>;
   const total=(type:string)=>entries.find(x=>x.type===type)?.amount||0;
   const expected=calculateCashExpected({openingFloat:d.openingFloat,cashSales:sales.amount,cashIn:total("cash_in"),cashOut:total("cash_out"),cashRefunds:refunds.amount,bankDeposits:total("bank_deposit"),bankWithdrawals:total("bank_withdrawal")});
   const variance=calculateCashVariance(expected,d.actualCash),id=randomUUID();
   db.prepare("INSERT INTO daily_cash_closings(id,user_id,outlet_id,business_date,opening_float,expected_cash,actual_cash,variance,closed_by,notes) VALUES(?,?,?,?,?,?,?,?,?,?)").run(id,user.id,user.outletId,d.businessDate,d.openingFloat,expected,d.actualCash,variance,d.closedBy,d.notes??null);
   const countInsert=db.prepare("INSERT INTO cash_count_lines(id,closing_id,denomination,piece_count,line_total) VALUES(?,?,?,?,?)");for(const x of d.cashCounts??[])countInsert.run(randomUUID(),id,x.denomination,x.count,x.denomination*x.count);
   return {id,expectedCash:expected,actualCash:d.actualCash,variance,denominationTotal:(d.cashCounts??[]).reduce((s,x)=>s+x.denomination*x.count,0)};
  });
  try{return NextResponse.json(result,{status:201})}catch(e){return fail(e instanceof Error?e.message:"Could not close cash day.",409);}
 }
 return fail("Unknown finance action.");
}
