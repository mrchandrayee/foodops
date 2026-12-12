import type { VercelRequest,VercelResponse } from "@vercel/node";
import bcrypt from "bcryptjs";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { getPool } from "../../src/db/index.js";
import { createSessionCookie } from "../../src/auth/session.js";
import { setCors } from "../../src/lib/http.js";

const input=z.object({name:z.string().trim().min(2).max(80),email:z.email(),password:z.string().min(10).max(128)});
const slugify=(value:string)=>value.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"").slice(0,48)||"business";
export default async function handler(req:VercelRequest,res:VercelResponse){
  setCors(req,res);res.setHeader("Cache-Control","no-store");
  if(req.method==="OPTIONS")return res.status(204).end();
  if(req.method!=="POST"){res.setHeader("Allow","POST, OPTIONS");return res.status(405).json({error:"Method not allowed"});}
  if(process.env.ALLOW_SIGNUPS==="false")return res.status(403).json({error:"Registration is disabled."});
  if(!process.env.SESSION_SECRET||process.env.SESSION_SECRET.length<32)return res.status(503).json({error:"Server setup is incomplete."});
  const parsed=input.safeParse(req.body);
  if(!parsed.success)return res.status(400).json({error:parsed.error.issues[0]?.message||"Invalid registration details."});
  const name=parsed.data.name,email=parsed.data.email.trim().toLowerCase();
  const passwordHash=await bcrypt.hash(parsed.data.password,12);
  const userId=randomUUID(),organizationId=randomUUID(),outletId=randomUUID(),membershipId=randomUUID();
  const pool=getPool(),client=await pool.connect();
  try{
    await client.query("BEGIN");
    await client.query("INSERT INTO users(id,name,email,password_hash,role) VALUES($1,$2,$3,$4,'owner')",[userId,name,email,passwordHash]);
    await client.query("INSERT INTO organizations(id,name,slug,owner_user_id) VALUES($1,$2,$3,$4)",[organizationId,name+" Business",slugify(name)+"-"+organizationId.slice(0,8),userId]);
    await client.query("INSERT INTO organization_members(id,organization_id,user_id,role,status) VALUES($1,$2,$3,'owner','active')",[membershipId,organizationId,userId]);
    await client.query("INSERT INTO outlets(id,organization_id,name,code) VALUES($1,$2,'Main Outlet','MAIN')",[outletId,organizationId]);
    await client.query("INSERT INTO workspace_audit_logs(id,organization_id,actor_user_id,action,resource_type,resource_id,metadata_json) VALUES($1,$2,$3,'workspace.created','organization',$4,$5::jsonb)",[randomUUID(),organizationId,userId,organizationId,JSON.stringify({name:name+" Business"})]);
    await client.query("COMMIT");
    const cookie=await createSessionCookie(userId,organizationId,outletId);
    res.setHeader("Set-Cookie",cookie);
    return res.status(201).json({user:{id:userId,name,email,role:"owner"}});
  }catch(error){
    await client.query("ROLLBACK");
    if((error as {code?:string})?.code==="23505")return res.status(409).json({error:"Email already registered."});
    return res.status(503).json({error:"Registration could not be completed."});
  }finally{client.release();}
}
