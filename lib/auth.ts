import "server-only";
import {cookies} from "next/headers";
import {SignJWT,jwtVerify} from "jose";
import {db} from "@/lib/db";
import {randomUUID} from "node:crypto";
function getSessionSecret(){
 const value=process.env.SESSION_SECRET;
 if(process.env.NODE_ENV==="production" && (!value || value.length<32)) throw new Error("SESSION_SECRET must be set to a random value of at least 32 characters in production.");
 return new TextEncoder().encode(value||"development-only-change-this-secret-please-32chars");
}
const COOKIE="foodops_session";
export type User={id:string;memberId:string;name:string;email:string;role:string;organizationId:string;organizationName:string;outletId:string|null;permissions:Record<string,boolean>};
export async function createSession(user:{id:string;name:string;email:string;role:string},organizationId?:string,outletId?:string){
 const membership=(organizationId
  ? db.prepare("SELECT m.organization_id organizationId,m.role FROM organization_members m WHERE m.user_id=? AND m.organization_id=? AND m.status='active'").get(user.id,organizationId)
  : db.prepare("SELECT m.organization_id organizationId,m.role FROM organization_members m WHERE m.user_id=? AND m.status='active' ORDER BY CASE m.role WHEN 'owner' THEN 0 ELSE 1 END,m.joined_at LIMIT 1").get(user.id)) as {organizationId:string;role:string}|undefined;
 if(!membership)throw new Error("No active business workspace is assigned to this account.");
 const selected=(outletId
  ? db.prepare("SELECT id FROM outlets WHERE id=? AND organization_id=? AND status='active'").get(outletId,membership.organizationId)
  : db.prepare("SELECT id FROM outlets WHERE organization_id=? AND status='active' ORDER BY created_at LIMIT 1").get(membership.organizationId)) as {id:string}|undefined;
 if(!selected)throw new Error("No active outlet is available in this workspace.");
 if(!["owner","admin"].includes(membership.role)){
  const assigned=db.prepare("SELECT 1 FROM outlet_members om JOIN organization_members m ON m.id=om.member_id WHERE om.outlet_id=? AND m.user_id=? AND m.organization_id=? AND m.status='active'").get(selected.id,user.id,membership.organizationId);
  if(!assigned)throw new Error("You do not have access to the selected outlet.");
 }
 const sid=randomUUID(),expires=Math.floor(Date.now()/1000)+1209600;
 db.prepare("INSERT INTO sessions(id,user_id,expires_at) VALUES(?,?,?)").run(sid,user.id,expires);
 const token=await new SignJWT({sid,sub:user.id,org:membership.organizationId,out:selected.id}).setProtectedHeader({alg:"HS256"}).setIssuedAt().setExpirationTime(expires).sign(getSessionSecret());
 (await cookies()).set(COOKIE,token,{httpOnly:true,secure:process.env.NODE_ENV==="production",sameSite:"lax",path:"/",expires:new Date(expires*1000)});
}
export async function getCurrentUser():Promise<User|null>{
 const token=(await cookies()).get(COOKIE)?.value;if(!token)return null;
 try{
  const {payload}=await jwtVerify(token,getSessionSecret());
  const row=db.prepare(`SELECT owner.id,member.id memberId,member.name,member.email,m.role,m.organization_id organizationId,
   o.name organizationName,om.permissions_json permissionsJson,x.id outletId
   FROM sessions s JOIN users member ON member.id=s.user_id
   JOIN organization_members om ON om.user_id=member.id AND om.organization_id=? AND om.status='active'
   JOIN organizations o ON o.id=om.organization_id JOIN users owner ON owner.id=o.owner_user_id
   JOIN organization_members m ON m.user_id=member.id AND m.organization_id=o.id
   JOIN outlets x ON x.organization_id=o.id AND x.status='active' AND x.id=?
   WHERE s.id=? AND s.user_id=? AND s.expires_at>? AND member.disabled=0`).get(String(payload.org||""),String(payload.out||""),String(payload.sid),String(payload.sub),Math.floor(Date.now()/1000)) as any;
  if(!row)return null;
  if(!["owner","admin"].includes(row.role)){
   const assigned=db.prepare("SELECT 1 FROM outlet_members om JOIN organization_members m ON m.id=om.member_id WHERE om.outlet_id=? AND m.user_id=? AND m.organization_id=? AND m.status='active'").get(row.outletId,row.memberId,row.organizationId);
   if(!assigned)return null;
  }
  let permissions:Record<string,boolean>={};try{permissions=JSON.parse(row.permissionsJson||"{}")}catch{}
  return {id:row.id,memberId:row.memberId,name:row.name,email:row.email,role:row.role,organizationId:row.organizationId,organizationName:row.organizationName,outletId:row.outletId||null,permissions};
 }catch{return null;}
}
export async function destroySession(){const token=(await cookies()).get(COOKIE)?.value;if(token){try{const {payload}=await jwtVerify(token,getSessionSecret());db.prepare("DELETE FROM sessions WHERE id=?").run(String(payload.sid));}catch{}}(await cookies()).delete(COOKIE);}


export type WorkspaceArea="inventory"|"pos"|"staff"|"finance"|"procurement"|"customers"|"foodSafety"|"gst"|"platforms"|"tax";
const ROLE_ACCESS:Record<string,{read:WorkspaceArea[];write:WorkspaceArea[]}> = {
 owner:{read:["inventory","pos","staff","finance","procurement","customers","foodSafety","gst","platforms","tax"],write:["inventory","pos","staff","finance","procurement","customers","foodSafety","gst","platforms","tax"]},
 admin:{read:["inventory","pos","staff","finance","procurement","customers","foodSafety","gst","platforms","tax"],write:["inventory","pos","staff","finance","procurement","customers","foodSafety","gst","platforms","tax"]},
 manager:{read:["inventory","pos","staff","procurement","customers","foodSafety"],write:["inventory","pos","staff","procurement","customers","foodSafety"]},
 accountant:{read:["finance","gst","platforms","tax"],write:["finance","gst","platforms","tax"]},
 inventory_manager:{read:["inventory","procurement"],write:["inventory","procurement"]},
 staff:{read:["pos","customers","foodSafety"],write:["pos","foodSafety"]},
 viewer:{read:["inventory","pos","staff","finance","procurement","customers","foodSafety","gst","platforms","tax"],write:[]}
};
export function canAccessArea(user:Pick<User,"role">,area:WorkspaceArea,write=false){
 const policy=ROLE_ACCESS[user.role]||ROLE_ACCESS.viewer;
 return (write?policy.write:policy.read).includes(area);
}
