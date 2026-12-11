import {NextRequest,NextResponse} from "next/server";
import {randomUUID,createHash} from "node:crypto";import bcrypt from "bcryptjs";import {z} from "zod";
import {db} from "@/lib/db";import {allTools,modules} from "@/lib/catalog";import {createSession,destroySession,getCurrentUser} from "@/lib/auth";
export const runtime="nodejs";
const fail=(message:string,status=400)=>NextResponse.json({error:message},{status});
async function body(req:NextRequest){try{return await req.json()}catch{return null}}
const reg=z.object({name:z.string().min(2).max(80),email:z.email(),password:z.string().min(10).max(128)});
const login=z.object({email:z.email(),password:z.string().min(1).max(128)});\nconst slugify=(s:string)=>s.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"").slice(0,48)||"business";\nconst audit=(org:string,actor:string,action:string,type:string,id?:string,metadata:unknown={})=>db.prepare("INSERT INTO workspace_audit_logs(id,organization_id,actor_user_id,action,resource_type,resource_id,metadata_json) VALUES(?,?,?,?,?,?,?)").run(randomUUID(),org,actor,action,type,id||null,JSON.stringify(metadata));\nconst canManage=(u:any)=>u&&["owner","admin"].includes(u.role);
export async function GET(req:NextRequest){
 const p=req.nextUrl.pathname;
 if(p.endsWith("/api/health"))return NextResponse.json({ok:true,database:"sqlite",catalogTools:allTools.length});
 const user=await getCurrentUser();if(!user)return fail("Authentication required",401);
 if(p.endsWith("/api/me"))return NextResponse.json({user});
 if(p.endsWith("/api/catalog"))return NextResponse.json({modules,tools:allTools});
 if(p.endsWith("/api/records")){const rows=db.prepare("SELECT id,tool_id as toolId,module_id as moduleId,title,payload,created_at as createdAt FROM records WHERE user_id=? ORDER BY created_at DESC").all(user.id) as any[];return NextResponse.json({records:rows.map(r=>({...r,payload:JSON.parse(r.payload)}))});}
 return fail("Not found",404);
}
export async function POST(req:NextRequest){
 const p=req.nextUrl.pathname,d=await body(req);
 if(p.endsWith("/api/auth/register")){
  if(process.env.ALLOW_SIGNUPS==="false")return fail("Registration is disabled",403);
  const v=reg.safeParse(d);if(!v.success)return fail(v.error.issues[0]?.message||"Invalid input");
  const {name,email,password}=v.data;
  if(!process.env.SESSION_SECRET || process.env.SESSION_SECRET.length<32) {
   console.error("FoodOps registration blocked: SESSION_SECRET is missing or shorter than 32 characters.");
   return fail("Server setup incomplete. Please contact the administrator: SESSION_SECRET is not configured.",500);
  }
  if(db.prepare("SELECT id FROM users WHERE email=?").get(email))return fail("Email already registered",409);
  const count=(db.prepare("SELECT COUNT(*) n FROM users").get() as any).n;const user={id:randomUUID(),name,email:email.toLowerCase(),role:count===0?"owner":"member"};
  db.prepare("INSERT INTO users(id,name,email,password_hash,role) VALUES(?,?,?,?,?)").run(user.id,name,user.email,await bcrypt.hash(password,12),user.role);await createSession(user);return NextResponse.json({user},{status:201});
 }
 if(p.endsWith("/api/auth/login")){
  const v=login.safeParse(d);if(!v.success)return fail("Enter a valid email and password");
  const row=db.prepare("SELECT id,name,email,password_hash passwordHash,role,disabled FROM users WHERE email=?").get(v.data.email.toLowerCase()) as any;
  if(!row||row.disabled||!(await bcrypt.compare(v.data.password,row.passwordHash)))return fail("Incorrect email or password",401);
  const user={id:row.id,name:row.name,email:row.email,role:row.role};await createSession(user);return NextResponse.json({user});
 }
 const user=await getCurrentUser();if(!user)return fail("Authentication required",401);
 if(p.endsWith("/api/records")){
  const schema=z.object({toolId:z.string(),moduleId:z.number().int().min(0).max(28),title:z.string().min(1).max(160),payload:z.record(z.string(),z.unknown())});
  const v=schema.safeParse(d);if(!v.success)return fail("Invalid record");const t=allTools.find(x=>x.id===v.data.toolId&&x.moduleId===v.data.moduleId);if(!t)return fail("Unknown tool");
  const id=randomUUID();db.prepare("INSERT INTO records(id,user_id,tool_id,module_id,title,payload) VALUES(?,?,?,?,?,?)").run(id,user.id,t.id,t.moduleId,v.data.title,JSON.stringify(v.data.payload));return NextResponse.json({id},{status:201});
 }
 if(p.endsWith("/api/auth/logout")){await destroySession();return NextResponse.json({ok:true});}
 return fail("Not found",404);
}
export async function DELETE(req:NextRequest){const user=await getCurrentUser();if(!user)return fail("Authentication required",401);const id=req.nextUrl.searchParams.get("id");if(!id)return fail("Record id required");const r=db.prepare("DELETE FROM records WHERE id=? AND user_id=?").run(id,user.id);return r.changes?NextResponse.json({ok:true}):fail("Record not found",404);}
