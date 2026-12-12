"use client";
import {FormEvent,useState} from "react";
import {useSearchParams} from "next/navigation";
import {Building2,CheckCircle2,Loader2} from "lucide-react";
export default function InviteForm(){
 const params=useSearchParams();
 const [name,setName]=useState(""),[password,setPassword]=useState(""),[confirm,setConfirm]=useState(""),[busy,setBusy]=useState(false),[error,setError]=useState(""),[done,setDone]=useState(false);
 async function submit(e:FormEvent){
  e.preventDefault();setError("");
  if(password!==confirm){setError("Passwords do not match.");return;}
  const token=params.get("token")||"";
  if(token.length<20){setError("Invitation link is invalid or incomplete.");return;}
  setBusy(true);
  try{
   const response=await fetch("/api/workspace/invitations/accept",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({token,name,password})});
   const result=await response.json();
   if(!response.ok)throw new Error(result.error||"Could not accept invitation.");
   setDone(true);window.location.assign("/");
  }catch(e){setError(e instanceof Error?e.message:"Could not accept invitation.");}finally{setBusy(false);}
 }
 return <main className="invite-page"><section className="invite-card">
  <div className="invite-icon"><Building2 size={25}/></div>
  <h1>Join your FoodOps workspace</h1>
  <p>Create your account to accept the business invitation. Use a strong password with at least 10 characters.</p>
  {done?<div className="invite-success"><CheckCircle2/> Invitation accepted. Redirecting…</div>:<form onSubmit={submit}>
   <label>Your name<input required minLength={2} maxLength={80} value={name} onChange={e=>setName(e.target.value)} placeholder="Full name"/></label>
   <label>Create password<input required minLength={10} maxLength={128} type="password" value={password} onChange={e=>setPassword(e.target.value)} placeholder="At least 10 characters"/></label>
   <label>Confirm password<input required minLength={10} maxLength={128} type="password" value={confirm} onChange={e=>setConfirm(e.target.value)} placeholder="Repeat password"/></label>
   {error&&<div className="invite-error">{error}</div>}
   <button className="primary" disabled={busy||!params.get("token")}>{busy?<><Loader2 size={16}/> Joining…</>:"Create account & join workspace"}</button>
  </form>}
  <small>Invitation links expire after 7 days. If you already have an account, sign in first and accept the invitation from your workspace panel.</small>
 </section></main>
}
