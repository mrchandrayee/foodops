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
export type User={id:string;name:string;email:string;role:string};
export async function createSession(user:User){
 const sid=randomUUID(),expires=Math.floor(Date.now()/1000)+1209600;
 db.prepare("INSERT INTO sessions(id,user_id,expires_at) VALUES(?,?,?)").run(sid,user.id,expires);
 const token=await new SignJWT({sid,sub:user.id,role:user.role}).setProtectedHeader({alg:"HS256"}).setIssuedAt().setExpirationTime(expires).sign(getSessionSecret());
 (await cookies()).set(COOKIE,token,{httpOnly:true,secure:process.env.NODE_ENV==="production",sameSite:"lax",path:"/",expires:new Date(expires*1000)});
}
export async function getCurrentUser():Promise<User|null>{
 const token=(await cookies()).get(COOKIE)?.value;if(!token)return null;
 try{const {payload}=await jwtVerify(token,getSessionSecret());const row=db.prepare("SELECT u.id,u.name,u.email,u.role FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.id=? AND s.user_id=? AND s.expires_at>? AND u.disabled=0").get(String(payload.sid),String(payload.sub),Math.floor(Date.now()/1000)) as User|undefined;return row||null;}catch{return null;}
}
export async function destroySession(){const token=(await cookies()).get(COOKIE)?.value;if(token){try{const {payload}=await jwtVerify(token,getSessionSecret());db.prepare("DELETE FROM sessions WHERE id=?").run(String(payload.sid));}catch{}}(await cookies()).delete(COOKIE);}
