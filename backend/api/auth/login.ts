import type { VercelRequest,VercelResponse } from "@vercel/node";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { getPool } from "../../src/db/index.js";
import { createSessionCookie } from "../../src/auth/session.js";
import { setCors } from "../../src/lib/http.js";

const input=z.object({email:z.email(),password:z.string().min(1).max(128)});
export default async function handler(req:VercelRequest,res:VercelResponse){
  setCors(req,res);res.setHeader("Cache-Control","no-store");
  if(req.method==="OPTIONS")return res.status(204).end();
  if(req.method!=="POST"){res.setHeader("Allow","POST, OPTIONS");return res.status(405).json({error:"Method not allowed"});}
  const parsed=input.safeParse(req.body);
  if(!parsed.success)return res.status(400).json({error:"Enter a valid email and password."});
  try{
    const result=await getPool().query<{id:string;name:string;email:string;password_hash:string;disabled:boolean}>(
      "SELECT id,name,email,password_hash,disabled FROM users WHERE lower(email)=lower($1) LIMIT 1",
      [parsed.data.email.trim()],
    );
    const user=result.rows[0];
    if(!user||user.disabled||!(await bcrypt.compare(parsed.data.password,user.password_hash))){
      return res.status(401).json({error:"Incorrect email or password."});
    }
    const cookie=await createSessionCookie(user.id);
    res.setHeader("Set-Cookie",cookie);
    return res.status(200).json({user:{id:user.id,name:user.name,email:user.email}});
  }catch{
    return res.status(503).json({error:"Sign-in is temporarily unavailable."});
  }
}
