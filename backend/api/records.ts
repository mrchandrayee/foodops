import type { VercelRequest,VercelResponse } from "@vercel/node";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { getPool } from "../src/db/index.js";
import { getSessionUser,canAccessArea } from "../src/auth/session.js";
import { setCors } from "../src/lib/http.js";

const recordInput=z.object({
  toolId:z.string().trim().min(1).max(120),
  moduleId:z.number().int().min(0).max(28),
  title:z.string().trim().min(1).max(160),
  payload:z.record(z.string(),z.unknown()),
});
const fail=(res:VercelResponse,status:number,message:string)=>res.status(status).json({error:message});

export default async function handler(req:VercelRequest,res:VercelResponse){
  setCors(req,res);res.setHeader("Cache-Control","no-store");
  if(req.method==="OPTIONS")return res.status(204).end();
  if(!["GET","POST","DELETE"].includes(req.method||"")){
    res.setHeader("Allow","GET, POST, DELETE, OPTIONS");return fail(res,405,"Method not allowed.");
  }
  try{
    const user=await getSessionUser(req);
    if(!user)return fail(res,401,"Authentication required.");
    const pool=getPool();

    if(req.method==="GET"){
      if(!canAccessArea(user,"pos",false))return fail(res,403,"Your workspace role does not have read access.");
      const result=await pool.query(
        `SELECT id,tool_id AS "toolId",module_id AS "moduleId",title,payload,
          created_at AS "createdAt"
         FROM records
         WHERE user_id=$1 AND organization_id=$2 AND outlet_id=$3
         ORDER BY created_at DESC LIMIT 1000`,
        [user.id,user.organizationId,user.outletId],
      );
      return res.status(200).json({records:result.rows});
    }

    if(req.method==="POST"){
      if(!canAccessArea(user,"pos",true)||user.role==="viewer")return fail(res,403,"Your workspace role cannot create records.");
      const parsed=recordInput.safeParse(req.body);
      if(!parsed.success)return fail(res,400,parsed.error.issues[0]?.message||"Invalid record.");
      const id=randomUUID();
      await pool.query(
        `INSERT INTO records(id,organization_id,outlet_id,user_id,tool_id,module_id,title,payload)
         VALUES($1,$2,$3,$4,$5,$6,$7,$8::jsonb)`,
        [id,user.organizationId,user.outletId,user.id,parsed.data.toolId,parsed.data.moduleId,parsed.data.title,JSON.stringify(parsed.data.payload)],
      );
      return res.status(201).json({id});
    }

    if(user.role==="viewer")return fail(res,403,"Read-only role cannot delete records.");
    const id=typeof req.query.id==="string"?req.query.id:"";
    if(!id)return fail(res,400,"Record id required.");
    const deleted=await pool.query(
      "DELETE FROM records WHERE id=$1 AND user_id=$2 AND organization_id=$3 AND outlet_id=$4 RETURNING id",
      [id,user.id,user.organizationId,user.outletId],
    );
    return deleted.rowCount?res.status(200).json({ok:true}):fail(res,404,"Record not found.");
  }catch{
    return fail(res,503,"Records service is temporarily unavailable.");
  }
}
