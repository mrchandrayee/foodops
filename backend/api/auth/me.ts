import type { VercelRequest,VercelResponse } from "@vercel/node";
import { getSessionUser } from "../../src/auth/session.js";
import { setCors } from "../../src/lib/http.js";
export default async function handler(req:VercelRequest,res:VercelResponse){
  setCors(req,res);res.setHeader("Cache-Control","no-store");
  if(req.method==="OPTIONS")return res.status(204).end();
  if(req.method!=="GET"){res.setHeader("Allow","GET, OPTIONS");return res.status(405).json({error:"Method not allowed"});}
  try{
    const user=await getSessionUser(req);
    if(!user)return res.status(401).json({error:"Authentication required."});
    return res.status(200).json({user});
  }catch{return res.status(503).json({error:"Session service is temporarily unavailable."});}
}
