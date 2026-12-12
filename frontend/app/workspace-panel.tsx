"use client";
import {useEffect,useState} from "react";
import {Building2,Users,MapPin,Plus,Copy,RefreshCw,ShieldCheck,X} from "lucide-react";
type WorkspaceData={organization:{id:string;name:string};current:{role:string};memberships:{id:string;name:string;role:string}[];outlets:{id:string;name:string;code:string;city?:string;status:string}[];members:{membershipId:string;userId:string;name:string;email:string;role:string;status:string}[];invitations:{id:string;email:string;role:string;expiresAt:number}[]};
export default function WorkspacePanel(){
 const [open,setOpen]=useState(false),[data,setData]=useState<WorkspaceData|null>(null),[error,setError]=useState(""),[busy,setBusy]=useState(false),[invite,setInvite]=useState({email:"",role:"staff"}),[outlet,setOutlet]=useState({name:"",code:"",city:""}),[token,setToken]=useState(""),[newToken,setNewToken]=useState(""),[emailSent,setEmailSent]=useState(false);
 async function api(url:string,body?:unknown){const r=await fetch(url,{method:body?"POST":"GET",headers:{"Content-Type":"application/json"},...(body?{body:JSON.stringify(body)}:{})});const d=await r.json();if(!r.ok)throw new Error(d.error||"Request failed");return d}
 async function load(){try{setData(await api("/api/workspace"));setError("")}catch(e:any){setError(e.message)}}
 useEffect(()=>{if(open)load()},[open]);
 async function run(fn:()=>Promise<unknown>){setBusy(true);setError("");try{await fn();await load()}catch(e:any){setError(e.message)}finally{setBusy(false)}}
 const manage=data&&["owner","admin"].includes(data.current.role);
 return <div className="workspace-control">
  <button className="outline" onClick={()=>setOpen(!open)}><Building2 size={16}/> Business workspace</button>
  {open&&<div className="workspace-popover">
   <div className="workspace-popover-head"><div><b>{data?.organization.name||"Business workspace"}</b><small>{data?.current.role||"Loading"} · team and outlets</small></div><button className="icon-btn" onClick={()=>setOpen(false)}><X size={16}/></button></div>
   {error&&<p className="error">{error}</p>}
   {!data?<button className="outline" onClick={load}><RefreshCw size={14}/> Load workspace</button>:<>
    {data.memberships.length>1&&<label>Switch business<select value={data.organization.id} onChange={e=>run(async()=>{await api("/api/workspace/switch",{organizationId:e.target.value});window.location.reload()})}>{data.memberships.map(m=><option key={m.id} value={m.id}>{m.name}</option>)}</select></label>}
    <div className="workspace-subhead"><b><MapPin size={15}/> Outlets ({data.outlets.length})</b></div>
    {data.outlets.map(o=><div className="workspace-row" key={o.id}><span><b>{o.name}</b><small>{o.code}{o.city?" · "+o.city:""}</small></span><small>{o.status}</small></div>)}
    {manage&&<form onSubmit={e=>{e.preventDefault();run(async()=>{await api("/api/workspace/outlets",outlet);setOutlet({name:"",code:"",city:""})})}} className="workspace-form">
     <b>Add outlet</b><input required minLength={2} placeholder="Outlet name" value={outlet.name} onChange={e=>setOutlet({...outlet,name:e.target.value})}/><div className="workspace-inline"><input required placeholder="Code e.g. BLR01" value={outlet.code} onChange={e=>setOutlet({...outlet,code:e.target.value})}/><input placeholder="City" value={outlet.city} onChange={e=>setOutlet({...outlet,city:e.target.value})}/></div><button className="primary" disabled={busy}><Plus size={14}/> Add outlet</button>
    </form>}
    <div className="workspace-subhead"><b><Users size={15}/> Team ({data.members.length})</b></div>
    {data.members.map(m=><div className="workspace-row" key={m.membershipId}><span><b>{m.name}</b><small>{m.email} · {m.role}</small></span><span className="workspace-member-actions"><small>{m.status}</small>{manage&&m.role!=="owner"&&<><select aria-label={"Role for "+m.name} value={m.role} onChange={e=>run(async()=>{await api("/api/workspace/members",{membershipId:m.membershipId,action:m.status==="active"?"activate":"activate",role:e.target.value})})}><option value="admin">Admin</option><option value="manager">Manager</option><option value="accountant">Accountant</option><option value="inventory_manager">Inventory manager</option><option value="staff">Staff</option><option value="viewer">Viewer</option></select><button className="outline" title={m.status==="active"?"Suspend member":"Activate member"} onClick={()=>run(async()=>{await api("/api/workspace/members",{membershipId:m.membershipId,action:m.status==="active"?"suspend":"activate"})})}>{m.status==="active"?"Suspend":"Activate"}</button><button className="delete-btn" title="Remove member" onClick={()=>run(async()=>{await api("/api/workspace/members",{membershipId:m.membershipId,action:"remove"})})}>×</button></>}</span></div>)}
    {manage&&<form onSubmit={e=>{e.preventDefault();run(async()=>{const d=await api("/api/workspace/invitations",invite);setNewToken(d.token||"");setEmailSent(Boolean(d.emailSent));setInvite({email:"",role:"staff"})})}} className="workspace-form">
     <b>Invite team member</b><input required type="email" placeholder="Employee email" value={invite.email} onChange={e=>setInvite({...invite,email:e.target.value})}/><select value={invite.role} onChange={e=>setInvite({...invite,role:e.target.value})}><option value="admin">Admin</option><option value="manager">Outlet manager</option><option value="accountant">Accountant</option><option value="inventory_manager">Inventory manager</option><option value="staff">Staff</option><option value="viewer">Viewer (read-only)</option></select><button className="primary" disabled={busy}><Plus size={14}/> Generate invitation</button>
     {emailSent&&<div className="workspace-token"><small>Invitation email sent successfully. The link expires in 7 days.</small></div>}{newToken&&<div className="workspace-token"><small>Email was not sent. Share this one-time invitation link/token manually. It expires in 7 days.</small><code>{newToken}</code><button type="button" className="outline" onClick={()=>navigator.clipboard.writeText(newToken)}><Copy size={14}/> Copy token</button></div>}
    </form>}
    <form onSubmit={e=>{e.preventDefault();run(async()=>{await api("/api/workspace/invitations/accept",{token});setToken("");window.location.reload()})}} className="workspace-form">
     <b>Accept an invitation</b><input placeholder="Paste invitation token" value={token} onChange={e=>setToken(e.target.value)}/><button className="outline" disabled={busy||token.length<20}>Join invited business</button>
    </form>
    <div className="workspace-foot"><ShieldCheck size={14}/> Business data is shared with active workspace members.</div>
   </>}
  </div>}
 </div>
}
