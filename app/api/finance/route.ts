import {NextRequest,NextResponse} from "next/server";
import {randomUUID} from "node:crypto";
import {db} from "@/lib/db";
import {getCurrentUser} from "@/lib/auth";
import {expenseInput,cashbookInput,cashClosingInput,calculateCashExpected,calculateCashVariance} from "@/lib/engines/finance";
export const runtime="nodejs";
const fail=(message:string,status=400)=>NextResponse.json({error:message},{status});
export async function GET(req:NextRequest){
 const user=await getCurrentUser();if(!user)return fail("Authentication required",401);
 const from=req.nextUrl.searchParams.get("from")||new Date().toISOString().slice(0,8)+"01";
 const to=req.nextUrl.searchParams.get("to")||new Date().toISOString().slice(0,10);
 if(!/^\d{4}-\d{2}-\d{2}$/.test(from)||!/^\d{4}-\d{2}-\d{2}$/.test(to)||from>to)return fail("Invalid report date range.");
 const expenses=db.prepare("SELECT id,expense_date as expenseDate,category,description,amount,payment_method as paymentMethod,vendor,reference,notes FROM finance_expenses WHERE user_id=? AND expense_date BETWEEN ? AND ? ORDER BY expense_date DESC,created_at DESC LIMIT 500").all(user.id,from,to);
 const cashbook=db.prepare("SELECT id,entry_date as entryDate,entry_type as entryType,amount,category,description,reference FROM cashbook_entries WHERE user_id=? AND entry_date BETWEEN ? AND ? ORDER BY entry_date DESC,created_at DESC LIMIT 500").all(user.id,from,to);
 const closings=db.prepare("SELECT id,business_date as businessDate,opening_float as openingFloat,expected_cash as expectedCash,actual_cash as actualCash,variance,closed_by as closedBy,notes FROM daily_cash_closings WHERE user_id=? AND business_date BETWEEN ? AND ? ORDER BY business_date DESC").all(user.id,from,to);
 const revenue=db.prepare("SELECT COALESCE(SUM(subtotal),0) as netSales,COUNT(*) as orders FROM sales_orders WHERE user_id=? AND status<>'voided' AND date(created_at) BETWEEN ? AND ?").get(user.id,from,to) as any;
 const payments=db.prepare("SELECT COALESCE(SUM(CASE WHEN method='cash' THEN amount ELSE 0 END),0) as cashCollected,COALESCE(SUM(CASE WHEN method<>'cash' THEN amount ELSE 0 END),0) as digitalCollected FROM sales_payments WHERE user_id=? AND status='captured' AND date(created_at) BETWEEN ? AND ?").get(user.id,from,to) as any;
 const refunds=db.prepare("SELECT COALESCE(SUM(amount),0) as totalRefunds,COALESCE(SUM(CASE WHEN method='cash' THEN amount ELSE 0 END),0) as cashRefunds FROM sales_refunds WHERE user_id=? AND status='processed' AND date(created_at) BETWEEN ? AND ?").get(user.id,from,to) as any;
 const cogs=db.prepare("SELECT COALESCE(SUM(a.quantity*a.unit_cost),0) as cogs FROM sales_order_stock_allocations a JOIN sales_orders o ON o.id=a.order_id WHERE a.user_id=? AND a.reversed_at IS NULL AND date(o.created_at) BETWEEN ? AND ?").get(user.id,from,to) as any;
 const expenseTotal=(expenses as any[]).reduce((s,x)=>s+x.amount,0);
 const cashIn=(cashbook as any[]).filter(x=>x.entryType==="cash_in").reduce((s,x)=>s+x.amount,0);
 const cashOut=(cashbook as any[]).filter(x=>x.entryType==="cash_out").reduce((s,x)=>s+x.amount,0);
 const bankDeposits=(cashbook as any[]).filter(x=>x.entryType==="bank_deposit").reduce((s,x)=>s+x.amount,0);
 const bankWithdrawals=(cashbook as any[]).filter(x=>x.entryType==="bank_withdrawal").reduce((s,x)=>s+x.amount,0);
 const netSales=revenue.netSales-refunds.totalRefunds,grossProfit=netSales-cogs.cogs,operatingResult=grossProfit-expenseTotal;
 return NextResponse.json({from,to,expenses,cashbook,closings,summary:{orders:revenue.orders,netSales, cashCollected:payments.cashCollected,digitalCollected:payments.digitalCollected,refunds:refunds.totalRefunds,cogs:cogs.cogs,grossProfit,expenses:expenseTotal,operatingResult,foodCostPercent:netSales>0?cogs.cogs/netSales*100:0,cashbookIn:cashIn,cashbookOut:cashOut,bankDeposits,bankWithdrawals}});
}
export async function POST(req:NextRequest){
 const user=await getCurrentUser();if(!user)return fail("Authentication required",401);
 let raw:any;try{raw=await req.json()}catch{return fail("Invalid JSON body");}
 if(raw?.action==="expense"){
  const p=expenseInput.safeParse(raw.data);if(!p.success)return fail(p.error.issues[0]?.message||"Invalid expense.");
  const d=p.data,id=randomUUID();
  db.prepare("INSERT INTO finance_expenses(id,user_id,expense_date,category,description,amount,payment_method,vendor,reference,notes) VALUES(?,?,?,?,?,?,?,?,?,?)").run(id,user.id,d.expenseDate,d.category,d.description,d.amount,d.paymentMethod,d.vendor??null,d.reference??null,d.notes??null);
  return NextResponse.json({id},{status:201});
 }
 if(raw?.action==="cashbook"){
  const p=cashbookInput.safeParse(raw.data);if(!p.success)return fail(p.error.issues[0]?.message||"Invalid cashbook entry.");
  const d=p.data,id=randomUUID();
  db.prepare("INSERT INTO cashbook_entries(id,user_id,entry_date,entry_type,amount,category,description,reference) VALUES(?,?,?,?,?,?,?,?)").run(id,user.id,d.entryDate,d.entryType,d.amount,d.category,d.description,d.reference??null);
  return NextResponse.json({id},{status:201});
 }
 if(raw?.action==="close-day"){
  const p=cashClosingInput.safeParse(raw.data);if(!p.success)return fail(p.error.issues[0]?.message||"Invalid cash closing.");
  const d=p.data;
  const result=db.transaction(()=>{
   const existing=db.prepare("SELECT id FROM daily_cash_closings WHERE user_id=? AND business_date=?").get(user.id,d.businessDate);
   if(existing)throw new Error("This business date is already closed. Reopen through an audited correction workflow.");
   const sales=db.prepare("SELECT COALESCE(SUM(p.amount),0) as amount FROM sales_payments p JOIN sales_orders o ON o.id=p.order_id WHERE p.user_id=? AND p.method='cash' AND p.status='captured' AND date(p.created_at)=? AND o.status<>'voided'").get(user.id,d.businessDate) as any;
   const refunds=db.prepare("SELECT COALESCE(SUM(amount),0) as amount FROM sales_refunds WHERE user_id=? AND method='cash' AND status='processed' AND date(created_at)=?").get(user.id,d.businessDate) as any;
   const entries=db.prepare("SELECT entry_type as type,COALESCE(SUM(amount),0) as amount FROM cashbook_entries WHERE user_id=? AND entry_date=? GROUP BY entry_type").all(user.id,d.businessDate) as Array<{type:string;amount:number}>;
   const total=(type:string)=>entries.find(x=>x.type===type)?.amount||0;
   const expected=calculateCashExpected({openingFloat:d.openingFloat,cashSales:sales.amount,cashIn:total("cash_in"),cashOut:total("cash_out"),cashRefunds:refunds.amount,bankDeposits:total("bank_deposit"),bankWithdrawals:total("bank_withdrawal")});
   const variance=calculateCashVariance(expected,d.actualCash),id=randomUUID();
   db.prepare("INSERT INTO daily_cash_closings(id,user_id,business_date,opening_float,expected_cash,actual_cash,variance,closed_by,notes) VALUES(?,?,?,?,?,?,?,?,?)").run(id,user.id,d.businessDate,d.openingFloat,expected,d.actualCash,variance,d.closedBy,d.notes??null);
   return {id,expectedCash:expected,actualCash:d.actualCash,variance};
  });
  try{return NextResponse.json(result,{status:201})}catch(e){return fail(e instanceof Error?e.message:"Could not close cash day.",409);}
 }
 return fail("Unknown finance action.");
}
