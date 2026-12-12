"use client";
import {useEffect,useMemo,useState,type FormEvent} from "react";
import {CalendarDays,ChartNoAxesCombined,Download,Plus,RefreshCw,Trash2,TrendingUp,Wallet,Users,Instagram,Facebook,CheckCircle2} from "lucide-react";

type Tool={id:string;moduleId:number;moduleName:string;name:string};
type RecordRow={id:string;toolId:string;moduleId:number;title:string;payload:Record<string,any>;createdAt:string};
const toolNames=[
"Social Media Content Calendar","Instagram/Facebook Post Planner","Promotion & Discount ROI Tracker","Festival/Seasonal Campaign Planner","Influencer Collaboration Tracker","Local Marketing Budget Planner","Flyer/Poster Distribution Tracker","WhatsApp Broadcast Campaign Tracker","Referral Program Tracker","Combo Offer Performance Tracker","Happy Hour/Time-based Offer Planner","Brand Photography Checklist","Menu Photography Checklist","Marketing Spend vs Revenue Tracker","Competitor Pricing Tracker","SWOT Analysis Template"
];
const descriptions=[
"Plan content by date, platform, format, caption and publishing status.",
"Track Instagram and Facebook posts, creative readiness and engagement goals.",
"Measure offer spend, attributed revenue, discount cost and return on investment.",
"Schedule seasonal campaigns, budgets, offers and campaign outcomes.",
"Track creator deliverables, fees, reach, engagement and attributed orders.",
"Plan local promotions by area, channel, budget and results.",
"Track flyer batches, distribution locations, quantities and responses.",
"Log WhatsApp audience, sends, delivery, replies, clicks and conversions.",
"Measure referral codes, referrers, referred customers and reward cost.",
"Compare combo offer sales, discount, revenue and contribution.",
"Schedule time-window offers and compare sales in the offer window.",
"Track brand photography shot lists, owner, due date and approval.",
"Track menu item photography, image readiness and publishing status.",
"Compare marketing spend with attributable revenue by period and channel.",
"Record competitor menu prices, item, outlet, source and observation date.",
"Capture strengths, weaknesses, opportunities and threats with action owners."
];
const today=()=>new Date().toISOString().slice(0,10);
const money=(v:number)=>new Intl.NumberFormat("en-IN",{style:"currency",currency:"INR",maximumFractionDigits:0}).format(v||0);
const n=(v:any)=>Number(v)||0;
export default function MarketingWorkspace({tool}:{tool:Tool}){
 const [active,setActive]=useState(toolNames.includes(tool.name)?tool.name:toolNames[0]);
 const [calendarMonth,setCalendarMonth]=useState(new Date());
 const [records,setRecords]=useState<RecordRow[]>([]),[loading,setLoading]=useState(true),[busy,setBusy]=useState(false),[error,setError]=useState(""),[notice,setNotice]=useState("");
 const [form,setForm]=useState({title:"",date:today(),endDate:"",platform:"Instagram",postType:"Food Photo",caption:"",hashtags:"",campaign:"",status:"Draft",designStatus:"Not Started",budget:"",spend:"",revenue:"",discount:"",reach:"",engagement:"",leads:"",conversions:"",audience:"",audienceSize:"",location:"",partner:"",quantity:"",unitCost:"",competitor:"",item:"",ourPrice:"",competitorPrice:"",strengths:"",weaknesses:"",opportunities:"",threats:"",owner:"",notes:""});
 const activeIndex=toolNames.indexOf(active),activeToolId=`9-${activeIndex}`;
 async function refresh(){setError("");try{const r=await fetch("/api/records",{credentials:"same-origin"});const d=await r.json();if(!r.ok)throw new Error(d.error||"Unable to load marketing records");setRecords((d.records||[]).filter((x:RecordRow)=>x.moduleId===9));}catch(e:any){setError(e.message||"Unable to load records");}finally{setLoading(false);}}
 useEffect(()=>{void refresh();},[]);
 const rows=useMemo(()=>records.filter(r=>r.toolId===activeToolId).sort((a,b)=>String(b.payload.date||"").localeCompare(String(a.payload.date||""))),[records,activeToolId]);
 const totals=useMemo(()=>records.reduce((a,r)=>({spend:a.spend+n(r.payload.spend),revenue:a.revenue+n(r.payload.revenue),budget:a.budget+n(r.payload.budget),posts:a.posts+1,scheduled:a.scheduled+(String(r.payload.status).toLowerCase()==="scheduled"?1:0),engagement:a.engagement+n(r.payload.engagement),leads:a.leads+n(r.payload.leads),conversions:a.conversions+n(r.payload.conversions)}),{spend:0,revenue:0,budget:0,posts:0,scheduled:0,engagement:0,leads:0,conversions:0}),[records]);
 const roi=totals.spend>0?((totals.revenue-totals.spend)/totals.spend)*100:0;
 const platformRows=useMemo(()=>["Instagram","Facebook","WhatsApp","Google","Zomato","Local","Other"].map(platform=>({platform,count:records.filter(r=>r.payload.platform===platform).length})),[records]);
 const calendarDays=useMemo(()=>{const y=calendarMonth.getFullYear(),m=calendarMonth.getMonth(),first=new Date(y,m,1),start=new Date(y,m,1-first.getDay());return Array.from({length:42},(_,i)=>{const date=new Date(start);date.setDate(start.getDate()+i);const key=[date.getFullYear(),String(date.getMonth()+1).padStart(2,"0"),String(date.getDate()).padStart(2,"0")].join("-");return {date,key,inMonth:date.getMonth()===m,entries:records.filter(r=>r.moduleId===9&&r.payload.date===key)};});},[calendarMonth,records]);
 function set<K extends keyof typeof form>(key:K,value:string){setForm(v=>({...v,[key]:value}));}
 async function save(e:FormEvent){e.preventDefault();setBusy(true);setError("");setNotice("");try{
  const payload={...form,budget:n(form.budget),spend:n(form.spend),revenue:n(form.revenue),discount:n(form.discount),reach:n(form.reach),engagement:n(form.engagement),leads:n(form.leads),conversions:n(form.conversions),audienceSize:n(form.audienceSize),quantity:n(form.quantity),unitCost:n(form.unitCost),ourPrice:n(form.ourPrice),competitorPrice:n(form.competitorPrice),toolName:active};
  const calculationResponse=await fetch("/api/tools/calculate",{method:"POST",credentials:"same-origin",headers:{"Content-Type":"application/json"},body:JSON.stringify({toolId:activeToolId,input:payload})});
  const calculationData=await calculationResponse.json();if(!calculationResponse.ok)throw new Error(calculationData.error||"Marketing calculation failed");
  const savedPayload={...payload,calculation:calculationData.result};
  const res=await fetch("/api/records",{method:"POST",credentials:"same-origin",headers:{"Content-Type":"application/json"},body:JSON.stringify({toolId:activeToolId,moduleId:9,title:form.title||form.campaign||active,payload:savedPayload})});
  const d=await res.json();if(!res.ok)throw new Error(d.error||"Unable to save marketing record");
  setNotice("Record saved to your FoodOps workspace.");setForm({title:"",date:today(),endDate:"",platform:"Instagram",postType:"Food Photo",caption:"",hashtags:"",campaign:"",status:"Draft",designStatus:"Not Started",budget:"",spend:"",revenue:"",discount:"",reach:"",engagement:"",leads:"",conversions:"",audience:"",audienceSize:"",location:"",partner:"",quantity:"",unitCost:"",competitor:"",item:"",ourPrice:"",competitorPrice:"",strengths:"",weaknesses:"",opportunities:"",threats:"",owner:"",notes:""});
  await refresh();
 }catch(e:any){setError(e.message||"Unable to save record");}finally{setBusy(false);}}
 async function remove(id:string){if(!window.confirm("Delete this marketing record?"))return;const r=await fetch(`/api/records?id=${encodeURIComponent(id)}`,{method:"DELETE",credentials:"same-origin"});const d=await r.json();if(!r.ok){setError(d.error||"Unable to delete record");return;}await refresh();setNotice("Record deleted.");}
 function exportCsv(){const data=records.map(r=>({tool:r.payload.toolName||r.title,...r.payload}));const keys=Array.from(new Set(data.flatMap(x=>Object.keys(x))));const csv=[keys.join(","),...data.map(row=>keys.map(k=>`"${String((row as any)[k]??"").replaceAll('"','""')}"`).join(","))].join("\n");const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([csv],{type:"text/csv"}));a.download="foodops-marketing-records.csv";a.click();URL.revokeObjectURL(a.href);}
 const isContent=activeIndex<=1, isOffer=[2,3,9,10].includes(activeIndex),isCreator=activeIndex===4,isLocal=[5,6].includes(activeIndex),isWhatsApp=activeIndex===7,isReferral=activeIndex===8,isPhoto=[11,12].includes(activeIndex),isSpend=activeIndex===13,isCompetitor=activeIndex===14,isSwot=activeIndex===15;
 return <section className="marketing-workspace">
  <header className="marketing-banner"><div className="marketing-brand"><ChartNoAxesCombined size={25}/><span>FOODOPS<small>MARKETING & PROMOTIONS</small></span></div><div className="marketing-banner-copy"><small>PLAN · PROMOTE · MEASURE</small><h1>{active}</h1><p>{descriptions[activeIndex]}</p></div><button className="marketing-refresh" onClick={()=>void refresh()}><RefreshCw size={15}/> Refresh</button></header>
  <div className="marketing-kpis"><div><CalendarDays/><small>TRACKED ACTIVITIES</small><b>{totals.posts}</b></div><div><Wallet/><small>MARKETING SPEND</small><b>{money(totals.spend)}</b></div><div><TrendingUp/><small>ATTRIBUTED REVENUE</small><b>{money(totals.revenue)}</b></div><div><ChartNoAxesCombined/><small>SPEND ROI</small><b>{totals.spend?roi.toFixed(1)+"%":"—"}</b></div></div>
  <nav className="marketing-tabs">{toolNames.map((name,i)=><button key={name} className={active===name?"active":""} onClick={()=>setActive(name)}><span>{String(i+1).padStart(2,"0")}</span>{name}</button>)}</nav>
  {error&&<p className="marketing-alert error">{error}</p>}{notice&&<p className="marketing-alert success"><CheckCircle2 size={15}/>{notice}</p>}{loading&&<p className="marketing-muted">Loading saved marketing records…</p>}
  {activeIndex===0&&<section className="marketing-calendar"><div className="marketing-calendar-head"><div><small>MONTHLY PUBLISHING PLAN</small><h2>{calendarMonth.toLocaleDateString("en-IN",{month:"long",year:"numeric"})}</h2></div><div><button type="button" onClick={()=>setCalendarMonth(v=>new Date(v.getFullYear(),v.getMonth()-1,1))}>←</button><button type="button" onClick={()=>setCalendarMonth(new Date())}>Today</button><button type="button" onClick={()=>setCalendarMonth(v=>new Date(v.getFullYear(),v.getMonth()+1,1))}>→</button></div></div><div className="marketing-calendar-grid">{["Sun","Mon","Tue","Wed","Thu","Fri","Sat"].map(d=><b className="weekday" key={d}>{d}</b>)}{calendarDays.map(day=><button type="button" key={day.key} className={day.inMonth?"":"outside"} onClick={()=>set("date",day.key)}><strong>{day.date.getDate()}</strong>{day.entries.slice(0,2).map(entry=><span key={entry.id}>{entry.payload.postType||entry.title}</span>)}{day.entries.length>2&&<small>+{day.entries.length-2} more</small>}</button>)}</div><p>Click any date to use it in the new activity form. Calendar entries come from saved records only.</p></section>}
  <div className="marketing-layout">
   <form className="marketing-form" onSubmit={save}><div className="marketing-form-head"><div><small>NEW WORKSPACE ENTRY</small><h2>{active}</h2></div><Plus size={20}/></div>
    <div className="marketing-fields">
     <label className="wide">Title / activity name<input value={form.title} onChange={e=>set("title",e.target.value)} placeholder={active} required/></label><label className="wide">Campaign / promotion name<input value={form.campaign} onChange={e=>set("campaign",e.target.value)} placeholder="Campaign name for reporting"/></label>
     <label>Start / post date<input type="date" value={form.date} onChange={e=>set("date",e.target.value)} required/></label>
     <label>End date<input type="date" value={form.endDate} onChange={e=>set("endDate",e.target.value)}/></label>
     <label>Platform / channel<select value={form.platform} onChange={e=>set("platform",e.target.value)}>{["Instagram","Facebook","WhatsApp","Google","Zomato","Swiggy","Website","In-store","Flyer","Influencer","Local","Other"].map(x=><option key={x}>{x}</option>)}</select></label>
     <label>Status<select value={form.status} onChange={e=>set("status",e.target.value)}>{["Draft","Scheduled","In Progress","Published","Completed","Paused","Cancelled"].map(x=><option key={x}>{x}</option>)}</select></label>
     {(isContent||isOffer)&&<><label>Post / offer type<select value={form.postType} onChange={e=>set("postType",e.target.value)}>{["Food Photo","Promo","Event","Behind the Scenes","Tip / Educational","Image","Carousel","Video","Reel","Story","Combo","Discount","Happy Hour","Seasonal"].map(x=><option key={x}>{x}</option>)}</select></label><label>Design readiness<select value={form.designStatus} onChange={e=>set("designStatus",e.target.value)}><option>Not Started</option><option>In Progress</option><option>Ready</option><option>Approved</option></select></label></>}
     {isCreator&&<label>Influencer / creator<input value={form.partner} onChange={e=>set("partner",e.target.value)} placeholder="Creator name / handle"/></label>}
     {(isLocal||isWhatsApp||isReferral)&&<label>Target audience<input value={form.audience} onChange={e=>set("audience",e.target.value)} placeholder="Audience / segment"/></label>}
     {isLocal&&<label>Area / location<input value={form.location} onChange={e=>set("location",e.target.value)}/></label>}
     {isCompetitor&&<><label>Competitor / outlet<input value={form.competitor} onChange={e=>set("competitor",e.target.value)}/></label><label>Menu item<input value={form.item} onChange={e=>set("item",e.target.value)}/></label><label>Our price (₹)<input type="number" min="0" step=".01" value={form.ourPrice} onChange={e=>set("ourPrice",e.target.value)}/></label><label>Competitor price (₹)<input type="number" min="0" step=".01" value={form.competitorPrice} onChange={e=>set("competitorPrice",e.target.value)}/></label></>}
     {isSwot&&<>{(["strengths","weaknesses","opportunities","threats"] as const).map(k=><label className="wide" key={k}>{k[0].toUpperCase()+k.slice(1)}<textarea value={form[k]} onChange={e=>set(k,e.target.value)} rows={2}/></label>)}</>}
     {(isContent||isOffer)&&<><label className="wide">Caption / offer details<textarea value={form.caption} onChange={e=>set("caption",e.target.value)} rows={3}/></label><label className="wide">Hashtags / coupon / offer code<input value={form.hashtags} onChange={e=>set("hashtags",e.target.value)} placeholder="#Foodie #LocalRestaurant / code"/></label></>}
     {(isContent||isWhatsApp||isReferral||isLocal)&&<label>Audience size / recipients<input type="number" min="0" value={form.audienceSize} onChange={e=>set("audienceSize",e.target.value)}/></label>}
     {isPhoto&&<><label>Shot list / menu item<input value={form.item} onChange={e=>set("item",e.target.value)}/></label><label>Owner / photographer<input value={form.owner} onChange={e=>set("owner",e.target.value)}/></label></>}
     <label>Planned budget (₹)<input type="number" min="0" step=".01" value={form.budget} onChange={e=>set("budget",e.target.value)}/></label>
     <label>Actual spend / cost (₹)<input type="number" min="0" step=".01" value={form.spend} onChange={e=>set("spend",e.target.value)}/></label>
     <label>Attributed revenue (₹)<input type="number" min="0" step=".01" value={form.revenue} onChange={e=>set("revenue",e.target.value)}/></label>
     <label>Discount / reward cost (₹)<input type="number" min="0" step=".01" value={form.discount} onChange={e=>set("discount",e.target.value)}/></label>
     <label>Reach / recipients<input type="number" min="0" value={form.reach} onChange={e=>set("reach",e.target.value)}/></label>
     <label>Engagement / replies / clicks<input type="number" min="0" value={form.engagement} onChange={e=>set("engagement",e.target.value)}/></label>
     <label>Leads / referrals<input type="number" min="0" value={form.leads} onChange={e=>set("leads",e.target.value)}/></label>
     <label>Orders / conversions<input type="number" min="0" value={form.conversions} onChange={e=>set("conversions",e.target.value)}/></label>
     {isLocal&&<label>Quantity distributed<input type="number" min="0" value={form.quantity} onChange={e=>set("quantity",e.target.value)}/></label>}
     <label className="wide">Owner / next action<input value={form.owner} onChange={e=>set("owner",e.target.value)} placeholder="Responsible person / follow-up"/></label>
     <label className="wide">Notes<textarea rows={3} value={form.notes} onChange={e=>set("notes",e.target.value)}/></label>
    </div>
    <button className="marketing-primary" disabled={busy}>{busy?"Saving…":"Save marketing record"} <Plus size={15}/></button>
   </form>
   <aside className="marketing-side"><section className="marketing-panel"><small>PERFORMANCE SNAPSHOT</small><div className="marketing-metric"><span>ROI</span><b>{totals.spend?roi.toFixed(1)+"%":"Not enough data"}</b></div><div className="marketing-metric"><span>Budget used</span><b>{money(totals.spend)} / {money(totals.budget)}</b></div><div className="marketing-metric"><span>Engagements</span><b>{totals.engagement.toLocaleString("en-IN")}</b></div><div className="marketing-metric"><span>Leads → conversions</span><b>{totals.leads.toLocaleString("en-IN")} → {totals.conversions.toLocaleString("en-IN")}</b></div><p>ROI = (attributed revenue − actual marketing spend) ÷ actual marketing spend × 100. Use consistent attribution windows and avoid double-counting revenue.</p></section>
    <section className="marketing-panel"><small>ACTIVITY BY PLATFORM</small>{platformRows.map(x=><div className="marketing-platform" key={x.platform}><span>{x.platform==="Instagram"?<Instagram size={14}/>:x.platform==="Facebook"?<Facebook size={14}/>:null}{x.platform}</span><b>{x.count}</b></div>)}</section>
    <section className="marketing-panel"><small>WORKFLOW NOTES</small><ul><li>Track planned and actual spend separately.</li><li>Enter attributable revenue only when supported by coupon, campaign or order data.</li><li>Scheduled is a planning status, not proof of publication.</li><li>Photography and SWOT entries can be tracked without financial values.</li></ul></section></aside>
  </div>
  <section className="marketing-records"><div className="marketing-records-head"><div><small>SAVED REGISTER</small><h2>{active} · {rows.length} entries</h2></div><button className="marketing-export" onClick={exportCsv}><Download size={15}/> Export all CSV</button></div>
   <div className="marketing-table-wrap"><table className="marketing-table"><thead><tr><th>Date</th><th>Activity / campaign</th><th>Platform</th><th>Type</th><th>Status</th><th>Spend</th><th>Revenue</th><th>ROI</th><th>Actions</th></tr></thead><tbody>{rows.map(r=>{const p=r.payload,spend=n(p.spend),rev=n(p.revenue),rval=spend?((rev-spend)/spend)*100:null;return <tr key={r.id}><td>{p.date||"—"}</td><td><b>{r.title}</b><small>{p.caption||p.notes||""}</small></td><td>{p.platform||"—"}</td><td>{p.postType||p.toolName||"—"}</td><td><span className={"marketing-status "+String(p.status||"draft").toLowerCase().replaceAll(" ","-")}>{p.status||"Draft"}</span></td><td>{money(spend)}</td><td>{money(rev)}</td><td>{rval===null?"—":rval.toFixed(1)+"%"}</td><td><button className="marketing-delete" onClick={()=>void remove(r.id)} title="Delete record"><Trash2 size={14}/></button></td></tr>})}</tbody></table>{!rows.length&&<p className="marketing-empty">No entries for this tool yet. Add the first record to start tracking actual activity.</p>}</div>
  </section>
  <footer className="marketing-footnote">Records are private to the signed-in FoodOps workspace. Dashboard figures are calculated from saved entries; no sample campaigns, reach, sales or engagement figures are inserted. External publishing, WhatsApp delivery and ad-platform spend imports are not triggered from this tracker.</footer>
 </section>;
}
