import type { VercelRequest,VercelResponse } from "@vercel/node";
import { clearSessionCookie } from "../../src/auth/session.js";
import { setCors } from "../../src/lib/http.js";
export default async function handler(req:VercelRequest,res:VercelResponse){
  setCors(req,res);res.setHeader("Cache-Control","no-store");
  if(req.method==="OPTIONS")return res.status(204).end();
  if(req.method!=="POST"){res.setHeader("Allow","POST, OPTIONS");return res.status(405).json({error:"Method not allowed"});}
  try{res.setHeader("Set-Cookie",await clearSessionCookie(req));return res.status(200).json({ok:true});}
  catch{return res.status(503).json({error:"Sign-out is temporarily unavailable."});}
}
