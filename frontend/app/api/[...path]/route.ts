import {NextRequest,NextResponse} from "next/server";
import {randomUUID,createHash} from "node:crypto";
import bcrypt from "bcryptjs";
import {z} from "zod";
import {db} from "@/lib/db";
import {allTools,modules} from "@/lib/catalog";
import {createSession,destroySession,getCurrentUser} from "@/lib/auth";
export const runtime="nodejs";
const fail=(message:string,status=400)=>NextResponse.json({error:message},{status});
async function body(req:NextRequest){try{return await req.json()}catch{return null}}
const reg=z.object({name:z.string().min(2).max(80),email:z.email(),password:z.string().min(10).max(128)});
const login=z.object({email:z.email(),password:z.string().min(1).max(128)});
const slugify=(s:string)=>s.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"").slice(0,48)||"business";
const audit=(org:string,actor:string,action:string,type:string,id?:string,metadata:unknown={})=>db.prepare("INSERT INTO workspace_audit_logs(id,organization_id,actor_user_id,action,resource_type,resource_id,metadata_json) VALUES(?,?,?,?,?,?,?)").run(randomUUID(),org,actor,action,type,id||null,JSON.stringify(metadata));
const canManage=(u:any)=>u&&["owner","admin"].includes(u.role);
function workspaceData(user:any){
 const memberships=db.prepare("SELECT o.id,o.name,o.slug,m.role,m.status FROM organization_members m JOIN organizations o ON o.id=m.organization_id WHERE m.user_id=? AND m.status='active' ORDER BY o.name").all(user.memberId);
 const outlets=db.prepare("SELECT id,name,code,address,city,state,pincode,status,created_at createdAt FROM outlets WHERE organization_id=? ORDER BY name").all(user.organizationId);
 const members=db.prepare("SELECT m.id membershipId,u.id userId,u.name,u.email,m.role,m.status,m.joined_at joinedAt FROM organization_members m JOIN users u ON u.id=m.user_id WHERE m.organization_id=? ORDER BY CASE m.role WHEN 'owner' THEN 0 WHEN 'admin' THEN 1 ELSE 2 END,u.name").all(user.organizationId);
 const invitations=db.prepare("SELECT id,email,role,expires_at expiresAt,created_at createdAt FROM workspace_invitations WHERE organization_id=? AND accepted_at IS NULL AND expires_at>? ORDER BY created_at DESC").all(user.organizationId,Math.floor(Date.now()/1000));
 return {organization:{id:user.organizationId,name:user.organizationName},current:{memberId:user.memberId,role:user.role,outletId:user.outletId},memberships,outlets,members,invitations};
}
export async function GET(req:NextRequest){
 const p=req.nextUrl.pathname;
 if(p.endsWith("/api/health"))return NextResponse.json({ok:true,database:"sqlite",catalogTools:allTools.length,tenancy:"organization-membership"});
 const user=await getCurrentUser();if(!user)return fail("Authentication required",401);
 if(p.endsWith("/api/me"))return NextResponse.json({user});
 if(p.endsWith("/api/workspace"))return NextResponse.json(workspaceData(user));
 if(p.endsWith("/api/catalog"))return NextResponse.json({modules,tools:allTools});
 if(p.endsWith("/api/records")){
  const rows=db.prepare("SELECT id,tool_id as toolId,module_id as moduleId,title,payload,created_at as createdAt FROM records WHERE user_id=? ORDER BY created_at DESC").all(user.id) as any[];
  return NextResponse.json({records:rows.map(r=>({...r,payload:JSON.parse(r.payload)}))});
 }
 return fail("Not found",404);
}
export async function POST(req:NextRequest){
 const p=req.nextUrl.pathname,d=await body(req);
 if(p.endsWith("/api/auth/register")){
  if(process.env.ALLOW_SIGNUPS==="false")return fail("Registration is disabled",403);
  const v=reg.safeParse(d);if(!v.success)return fail(v.error.issues[0]?.message||"Invalid input");
  const {name,email,password}=v.data;
  if(!process.env.SESSION_SECRET||process.env.SESSION_SECRET.length<32)return fail("Server setup incomplete. Please contact the administrator.",500);
  if(db.prepare("SELECT id FROM users WHERE email=?").get(email))return fail("Email already registered",409);
  const user={id:randomUUID(),name,email:email.toLowerCase(),role:"owner"},orgId=randomUUID(),outletId=randomUUID();
  const tx=db.transaction(()=>{
   db.prepare("INSERT INTO users(id,name,email,password_hash,role) VALUES(?,?,?,?,?)").run(user.id,name,user.email,bcrypt.hashSync(password,12),user.role);
   db.prepare("INSERT INTO organizations(id,name,slug,owner_user_id) VALUES(?,?,?,?)").run(orgId,name+" Business",slugify(name)+"-"+orgId.slice(0,8),user.id);
   db.prepare("INSERT INTO organization_members(id,organization_id,user_id,role,status) VALUES(?,?,?,?,?)").run(randomUUID(),orgId,user.id,"owner","active");
   db.prepare("INSERT INTO outlets(id,organization_id,name,code) VALUES(?,?,?,?)").run(outletId,orgId,"Main Outlet","MAIN");
   audit(orgId,user.id,"workspace.created","organization",orgId,{name:name+" Business"});
  });
  tx();await createSession(user,orgId);const current=await getCurrentUser();return NextResponse.json({user:current?{id:current.memberId,name:current.name,email:current.email,role:current.role}:user},{status:201});
 }
 if(p.endsWith("/api/workspace/invitations/accept")&&!await getCurrentUser()){
  const v=z.object({token:z.string().min(20),name:z.string().min(2).max(80),password:z.string().min(10).max(128)}).safeParse(d);
  if(!v.success)return fail(v.error.issues[0]?.message||"Name, password and invitation token are required");
  if(!process.env.SESSION_SECRET||process.env.SESSION_SECRET.length<32)return fail("Server setup incomplete. Please contact the administrator.",500);
  const hash=createHash("sha256").update(v.data.token).digest("hex");
  const invite=db.prepare("SELECT * FROM workspace_invitations WHERE token_hash=? AND accepted_at IS NULL AND expires_at>?").get(hash,Math.floor(Date.now()/1000)) as any;
  if(!invite)return fail("Invitation is invalid or expired",404);
  const email=String(invite.email).toLowerCase();
  let account=db.prepare("SELECT id,name,email,disabled FROM users WHERE email=?").get(email) as any;
  if(account?.disabled)return fail("This account is disabled. Contact the workspace owner.",403);
  if(!account){
   const id=randomUUID();
   const tx=db.transaction(()=>{
    db.prepare("INSERT INTO users(id,name,email,password_hash,role) VALUES(?,?,?,?,?)").run(id,v.data.name,email,bcrypt.hashSync(v.data.password,12),"member");
    db.prepare("INSERT INTO organization_members(id,organization_id,user_id,role,status) VALUES(?,?,?,?,?)").run(randomUUID(),invite.organization_id,id,invite.role,"active");
    db.prepare("INSERT OR IGNORE INTO outlet_members(outlet_id,member_id) SELECT o.id,m.id FROM outlets o JOIN organization_members m ON m.organization_id=o.organization_id WHERE o.organization_id=? AND m.user_id=?").run(invite.organization_id,id);
    db.prepare("UPDATE workspace_invitations SET accepted_at=CURRENT_TIMESTAMP WHERE id=?").run(invite.id);
    audit(invite.organization_id,id,"invitation.accepted","invitation",invite.id,{role:invite.role});
   });tx();account={id,name:v.data.name,email};
  }else{
   return fail("An account already exists for this email. Sign in first, then accept the invitation.",409);
  }
  await createSession({id:account.id,name:account.name,email:account.email,role:invite.role},invite.organization_id);
  return NextResponse.json({ok:true,organizationId:invite.organization_id},{status:201});
 }
 if(p.endsWith("/api/auth/login")){
  const v=login.safeParse(d);if(!v.success)return fail("Enter a valid email and password");
  const row=db.prepare("SELECT id,name,email,password_hash passwordHash,role,disabled FROM users WHERE email=?").get(v.data.email.toLowerCase()) as any;
  if(!row||row.disabled||!(await bcrypt.compare(v.data.password,row.passwordHash)))return fail("Incorrect email or password",401);
  const user={id:row.id,name:row.name,email:row.email,role:row.role};await createSession(user);const current=await getCurrentUser();return NextResponse.json({user:current?{id:current.memberId,name:current.name,email:current.email,role:current.role}:user});
 }
 const user=await getCurrentUser();if(!user)return fail("Authentication required",401);
 if(p.endsWith("/api/workspace/outlets")){
  if(!canManage(user))return fail("Only business owners and admins can manage outlets",403);
  const v=z.object({name:z.string().min(2).max(100),code:z.string().min(2).max(20).regex(/^[A-Za-z0-9_-]+$/),address:z.string().max(240).optional(),city:z.string().max(80).optional(),state:z.string().max(80).optional(),pincode:z.string().max(12).optional()}).safeParse(d);
  if(!v.success)return fail(v.error.issues[0]?.message||"Invalid outlet");
  const id=randomUUID();try{db.prepare("INSERT INTO outlets(id,organization_id,name,code,address,city,state,pincode) VALUES(?,?,?,?,?,?,?,?)").run(id,user.organizationId,v.data.name,v.data.code.toUpperCase(),v.data.address||null,v.data.city||null,v.data.state||null,v.data.pincode||null);audit(user.organizationId,user.memberId,"outlet.created","outlet",id,v.data);return NextResponse.json({id},{status:201});}catch{return fail("Outlet code already exists",409);}
 }
 if(p.endsWith("/api/workspace/invitations/accept")){
  const v=z.object({token:z.string().min(20)}).safeParse(d);if(!v.success)return fail("Invitation token is required");
  const hash=createHash("sha256").update(v.data.token).digest("hex");
  const invite=db.prepare("SELECT * FROM workspace_invitations WHERE token_hash=? AND accepted_at IS NULL AND expires_at>?").get(hash,Math.floor(Date.now()/1000)) as any;
  if(!invite)return fail("Invitation is invalid or expired",404);
  if(invite.email.toLowerCase()!==user.email.toLowerCase())return fail("Sign in using the invited email address",403);
  const tx=db.transaction(()=>{
   db.prepare("INSERT OR IGNORE INTO organization_members(id,organization_id,user_id,role,status) VALUES(?,?,?,?,?)").run(randomUUID(),invite.organization_id,user.memberId,invite.role,"active");
   db.prepare("INSERT OR IGNORE INTO outlet_members(outlet_id,member_id) SELECT o.id,m.id FROM outlets o JOIN organization_members m ON m.organization_id=o.organization_id WHERE o.organization_id=? AND m.user_id=?").run(invite.organization_id,user.memberId);
   db.prepare("UPDATE workspace_invitations SET accepted_at=CURRENT_TIMESTAMP WHERE id=?").run(invite.id);
   audit(invite.organization_id,user.memberId,"invitation.accepted","invitation",invite.id,{role:invite.role});
  });tx();await createSession({id:user.memberId,name:user.name,email:user.email,role:invite.role},invite.organization_id);
  return NextResponse.json({ok:true,organizationId:invite.organization_id});
 }
 if(p.endsWith("/api/workspace/outlets/switch")){
  const v=z.object({outletId:z.string().uuid()}).safeParse(d);if(!v.success)return fail("Invalid outlet");
  try{await createSession({id:user.memberId,name:user.name,email:user.email,role:user.role},user.organizationId,v.data.outletId);return NextResponse.json({ok:true,outletId:v.data.outletId});}
  catch{return fail("Outlet access denied",403);}
 }
 if(p.endsWith("/api/workspace/switch")){
  const v=z.object({organizationId:z.string().uuid()}).safeParse(d);if(!v.success)return fail("Invalid workspace");
  try{await createSession({id:user.memberId,name:user.name,email:user.email,role:user.role},v.data.organizationId);return NextResponse.json({ok:true});}catch{return fail("Workspace access denied",403);}
 }
 if(p.endsWith("/api/workspace/invitations")){
  if(!canManage(user))return fail("Only business owners and admins can invite members",403);
  const v=z.object({email:z.email(),role:z.enum(["admin","manager","accountant","inventory_manager","staff","viewer"])}).safeParse(d);
  if(!v.success)return fail(v.error.issues[0]?.message||"Invalid invitation");
  const email=v.data.email.toLowerCase(),existing=db.prepare("SELECT id FROM users WHERE email=?").get(email);
  if(existing&&db.prepare("SELECT id FROM organization_members WHERE organization_id=? AND user_id=?").get(user.organizationId,(existing as any).id))return fail("This person is already a workspace member",409);
  const token=randomUUID()+randomUUID(),id=randomUUID(),hash=createHash("sha256").update(token).digest("hex"),expires=Math.floor(Date.now()/1000)+604800;
  db.prepare("INSERT INTO workspace_invitations(id,organization_id,email,role,token_hash,invited_by,expires_at) VALUES(?,?,?,?,?,?,?)").run(id,user.organizationId,email,v.data.role,hash,user.memberId,expires);
  audit(user.organizationId,user.memberId,"member.invited","invitation",id,{email,role:v.data.role});
  let emailSent=false;
  if(process.env.RESEND_API_KEY&&process.env.EMAIL_FROM){
   const base=(process.env.APP_URL||req.nextUrl.origin).replace(/\/+$/,"");
   const inviteUrl=base+"/invite?token="+encodeURIComponent(token);
   try{
    const response=await fetch("https://api.resend.com/emails",{method:"POST",headers:{"Authorization":"Bearer "+process.env.RESEND_API_KEY,"Content-Type":"application/json"},body:JSON.stringify({from:process.env.EMAIL_FROM,to:[email],subject:"You're invited to join "+user.organizationName+" on FoodOps",html:`<div style="font-family:Arial,sans-serif;max-width:560px;margin:auto;padding:28px;color:#1f2937"><h2>Join ${user.organizationName} on FoodOps</h2><p>You have been invited as <b>${v.data.role}</b>.</p><p><a href="${inviteUrl}" style="display:inline-block;background:#1f2937;color:white;padding:12px 18px;border-radius:8px;text-decoration:none">Accept invitation</a></p><p>This invitation expires in 7 days. If you were not expecting it, you can ignore this email.</p></div>`})});
    emailSent=response.ok;
   }catch{emailSent=false;}
  }
  return NextResponse.json({id,email,role:v.data.role,token:emailSent?undefined:token,emailSent,expiresAt:expires},{status:201});
 }
 if(p.endsWith("/api/workspace/members")){
  if(!canManage(user))return fail("Only business owners and admins can manage members",403);
  const v=z.object({membershipId:z.string().uuid(),action:z.enum(["suspend","activate","remove"]),role:z.enum(["admin","manager","accountant","inventory_manager","staff","viewer"]).optional()}).safeParse(d);
  if(!v.success)return fail("Invalid member update");
  const member=db.prepare("SELECT id,user_id userId,role FROM organization_members WHERE id=? AND organization_id=?").get(v.data.membershipId,user.organizationId) as any;
  if(!member)return fail("Member not found",404);if(member.role==="owner")return fail("The business owner cannot be changed here",403);
  if(v.data.action==="remove")db.prepare("DELETE FROM organization_members WHERE id=?").run(member.id);
  else db.prepare("UPDATE organization_members SET status=?,role=COALESCE(?,role) WHERE id=?").run(v.data.action==="suspend"?"suspended":"active",v.data.role||null,member.id);
  audit(user.organizationId,user.memberId,"member."+v.data.action,"member",member.id,{role:v.data.role||member.role});
  return NextResponse.json({ok:true});
 }
 if(p.endsWith("/api/records")){
  if(user.role==="viewer")return fail("Read-only role cannot create records",403);
  const schema=z.object({toolId:z.string(),moduleId:z.number().int().min(0).max(28),title:z.string().min(1).max(160),payload:z.record(z.string(),z.unknown())});
  const v=schema.safeParse(d);if(!v.success)return fail("Invalid record");
  const t=allTools.find(x=>x.id===v.data.toolId&&x.moduleId===v.data.moduleId);if(!t)return fail("Unknown tool");
  const id=randomUUID();db.prepare("INSERT INTO records(id,user_id,tool_id,module_id,title,payload) VALUES(?,?,?,?,?,?)").run(id,user.id,t.id,t.moduleId,v.data.title,JSON.stringify(v.data.payload));return NextResponse.json({id},{status:201});
 }
 if(p.endsWith("/api/auth/logout")){await destroySession();return NextResponse.json({ok:true});}
 return fail("Not found",404);
}
export async function DELETE(req:NextRequest){
 const user=await getCurrentUser();if(!user)return fail("Authentication required",401);if(user.role==="viewer")return fail("Read-only role cannot delete records",403);
 const id=req.nextUrl.searchParams.get("id");if(!id)return fail("Record id required");
 const r=db.prepare("DELETE FROM records WHERE id=? AND user_id=?").run(id,user.id);return r.changes?NextResponse.json({ok:true}):fail("Record not found",404);
}
