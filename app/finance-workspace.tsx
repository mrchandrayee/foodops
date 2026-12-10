"use client";
import {useCallback,useEffect,useState} from "react";
type Tool={name:string};
type Expense={id:string;expenseDate:string;category:string;description:string;amount:number;paymentMethod:string;vendor:string|null};
type Entry={id:string;entryDate:string;entryType:string;amount:number;category:string;description:string};
type Closing={id:string;businessDate:string;openingFloat:number;expectedCash:number;actualCash:number;variance:number;closedBy:string};
const today=()=>new Date().toISOString().slice(0,10),money=(n:number)=>new Intl.NumberFormat("en-IN",{style:"currency",currency:"INR",maximumFractionDigits:2}).format(n);
export default function FinanceWorkspace({tool}:{tool:Tool}){
 const [data,setData]=useState<any>({summary:{}}),[from,setFrom]=useState(today().slice(0,8)+"01"),[to,setTo]=useState(today());
 const [expense,setExpense]=useState({expenseDate:today(),category:"Rent",description:"",amount:"",paymentMethod:"bank",vendor:"",reference:"",notes:""});
 const [entry,setEntry]=useState({entryDate:today(),entryType:"cash_out",amount:"",category:"Petty cash",description:"",reference:""});
 const [closing,setClosing]=useState({businessDate:today(),openingFloat:"",actualCash:"",closedBy:"",notes:""});
 const [busy,setBusy]=useState(false),[error,setError]=useState(""),[notice,setNotice]=useState(""),[closeResult,setCloseResult]=useState<any>(null);
 const refresh=useCallback(async()=>{const r=await fetch("/api/finance?from="+from+"&to="+to),d=await r.json();if(!r.ok)throw new Error(d.error||"Finance report failed");setData(d)},[from,to]);
 useEffect(()=>{void refresh().catch(e=>setError(e.message))},[refresh]);
 async function send(action:string,payload:any){setBusy(true);setError("");setNotice("");try{const r=await fetch("/api/finance",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action,data:payload})}),d=await r.json();if(!r.ok)throw new Error(d.error||"Finance action failed");setNotice(action==="close-day"?"Cash day closed.": "Finance entry saved.");if(action==="close-day")setCloseResult(d);await refresh()}catch(e){setError(e instanceof Error?e.message:"Finance action failed")}finally{setBusy(false)}}
 const s=data.summary||{};
 return <section className="panel inventory-workspace">
  <div className="panel-head"><div><span className="eyebrow">FINANCIAL CONTROL CENTRE</span><h2>{tool.name}</h2><p className="muted">Sales are sourced from posted POS orders and captured payments. COGS is based on actual recipe stock allocations. Expenses are recorded separately to avoid double counting.</p></div><button className="outline" onClick={()=>void refresh()}>Refresh</button></div>
  <div className="field-grid"><label className="data-field">From<input type="date" value={from} onChange={e=>setFrom(e.target.value)}/></label><label className="data-field">To<input type="date" value={to} onChange={e=>setTo(e.target.value)}/></label></div>
  <div className="inventory-kpis">
   <div><small>Net sales</small><b>{money(s.netSales||0)}</b></div><div><small>Food COGS</small><b>{money(s.cogs||0)}</b></div><div><small>Gross profit</small><b>{money(s.grossProfit||0)}</b></div><div><small>Recorded expenses</small><b>{money(s.expenses||0)}</b></div><div><small>Operating result*</small><b>{money(s.operatingResult||0)}</b></div><div><small>Food cost %</small><b>{(s.foodCostPercent||0).toFixed(2)}%</b></div>
  </div><p className="muted">*Operating result here = net sales − allocated food COGS − expenses entered in this period. It is not a statutory P&L: unpaid bills, depreciation, tax, payroll accruals and unallocated costs must also be entered before relying on it.</p>
  {error&&<p className="error">{error}</p>}{notice&&<p className="success-notice">{notice}</p>}
  <div className="inventory-form"><h3>1. Expense register</h3><form onSubmit={e=>{e.preventDefault();void send("expense",{...expense,amount:Number(expense.amount)})}}><div className="field-grid">
   <label className="data-field">Date<input required type="date" value={expense.expenseDate} onChange={e=>setExpense(v=>({...v,expenseDate:e.target.value}))}/></label>
   <label className="data-field">Category<select value={expense.category} onChange={e=>setExpense(v=>({...v,category:e.target.value}))}>{["Rent","Payroll","Utilities","Repairs","Marketing","Packaging","Transport","Professional fees","Software","Other"].map(x=><option key={x}>{x}</option>)}</select></label>
   <label className="data-field">Description<input required minLength={3} value={expense.description} onChange={e=>setExpense(v=>({...v,description:e.target.value}))}/></label>
   <label className="data-field">Amount ₹<input required type="number" min="0.01" step="0.01" value={expense.amount} onChange={e=>setExpense(v=>({...v,amount:e.target.value}))}/></label>
   <label className="data-field">Payment method<select value={expense.paymentMethod} onChange={e=>setExpense(v=>({...v,paymentMethod:e.target.value}))}>{["cash","upi","card","bank","credit"].map(x=><option key={x}>{x}</option>)}</select></label>
   <label className="data-field">Vendor<input value={expense.vendor} onChange={e=>setExpense(v=>({...v,vendor:e.target.value}))}/></label>
   <label className="data-field">Invoice / reference<input value={expense.reference} onChange={e=>setExpense(v=>({...v,reference:e.target.value}))}/></label>
  </div><button className="primary" disabled={busy}>Save expense</button></form></div>
  <div className="inventory-form"><h3>2. Cashbook entry</h3><form onSubmit={e=>{e.preventDefault();void send("cashbook",{...entry,amount:Number(entry.amount)})}}><div className="field-grid">
   <label className="data-field">Date<input type="date" value={entry.entryDate} onChange={e=>setEntry(v=>({...v,entryDate:e.target.value}))}/></label>
   <label className="data-field">Entry type<select value={entry.entryType} onChange={e=>setEntry(v=>({...v,entryType:e.target.value}))}>{["cash_in","cash_out","bank_deposit","bank_withdrawal","adjustment"].map(x=><option key={x}>{x}</option>)}</select></label>
   <label className="data-field">Amount ₹<input type="number" min="0.01" step="0.01" required value={entry.amount} onChange={e=>setEntry(v=>({...v,amount:e.target.value}))}/></label>
   <label className="data-field">Category<input required value={entry.category} onChange={e=>setEntry(v=>({...v,category:e.target.value}))}/></label>
   <label className="data-field">Description<input required minLength={3} value={entry.description} onChange={e=>setEntry(v=>({...v,description:e.target.value}))}/></label>
   <label className="data-field">Reference<input value={entry.reference} onChange={e=>setEntry(v=>({...v,reference:e.target.value}))}/></label>
  </div><button className="primary" disabled={busy}>Post cashbook entry</button></form></div>
  <div className="inventory-form"><h3>3. Daily cash closing</h3><form onSubmit={e=>{e.preventDefault();void send("close-day",{...closing,openingFloat:Number(closing.openingFloat),actualCash:Number(closing.actualCash)})}}><div className="field-grid">
   <label className="data-field">Business date<input type="date" value={closing.businessDate} onChange={e=>setClosing(v=>({...v,businessDate:e.target.value}))}/></label>
   <label className="data-field">Opening float ₹<input type="number" min="0" step="0.01" required value={closing.openingFloat} onChange={e=>setClosing(v=>({...v,openingFloat:e.target.value}))}/></label>
   <label className="data-field">Physical cash counted ₹<input type="number" min="0" step="0.01" required value={closing.actualCash} onChange={e=>setClosing(v=>({...v,actualCash:e.target.value}))}/></label>
   <label className="data-field">Closed by<input required value={closing.closedBy} onChange={e=>setClosing(v=>({...v,closedBy:e.target.value}))}/></label>
  </div><button className="primary" disabled={busy}>Reconcile and close day</button></form>{closeResult&&<p className="success-notice">Expected {money(closeResult.expectedCash)} · Actual {money(closeResult.actualCash)} · Variance {money(closeResult.variance)}</p>}</div>
  <div className="inventory-section"><h3>Expense ledger</h3><div className="table-scroll"><table className="inventory-table"><thead><tr><th>Date</th><th>Category</th><th>Description</th><th>Vendor</th><th>Method</th><th>Amount</th></tr></thead><tbody>{(data.expenses||[]).map((x:Expense)=><tr key={x.id}><td>{x.expenseDate}</td><td>{x.category}</td><td>{x.description}</td><td>{x.vendor||"—"}</td><td>{x.paymentMethod}</td><td>{money(x.amount)}</td></tr>)}</tbody></table></div></div>
  <div className="inventory-section"><h3>Cashbook and daily close</h3><div className="table-scroll"><table className="inventory-table"><thead><tr><th>Date</th><th>Type</th><th>Description</th><th>Category</th><th>Amount</th></tr></thead><tbody>{(data.cashbook||[]).map((x:Entry)=><tr key={x.id}><td>{x.entryDate}</td><td>{x.entryType}</td><td>{x.description}</td><td>{x.category}</td><td>{money(x.amount)}</td></tr>)}</tbody></table></div><h4>Cash closing records</h4><div className="table-scroll"><table className="inventory-table"><thead><tr><th>Date</th><th>Opening</th><th>Expected</th><th>Counted</th><th>Variance</th><th>Closed by</th></tr></thead><tbody>{(data.closings||[]).map((x:Closing)=><tr key={x.id}><td>{x.businessDate}</td><td>{money(x.openingFloat)}</td><td>{money(x.expectedCash)}</td><td>{money(x.actualCash)}</td><td>{money(x.variance)}</td><td>{x.closedBy}</td></tr>)}</tbody></table></div></div>
 </section>;
}
