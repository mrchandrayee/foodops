import type { VercelRequest,VercelResponse } from "@vercel/node";
import { getPool } from "../../src/db/index.js";
import { getSessionUser } from "../../src/auth/session.js";
import { setCors } from "../../src/lib/http.js";

export default async function handler(req:VercelRequest,res:VercelResponse){
  setCors(req,res);res.setHeader("Cache-Control","no-store");
  if(req.method==="OPTIONS")return res.status(204).end();
  if(req.method!=="GET"){res.setHeader("Allow","GET, OPTIONS");return res.status(405).json({error:"Method not allowed"});}
  try{
    const user=await getSessionUser(req);
    if(!user)return res.status(401).json({error:"Authentication required."});
    const pool=getPool();
    const [memberships,outlets,members,invitations]=await Promise.all([
      pool.query(
        `SELECT organization.id,organization.name,organization.slug,membership.role,membership.status
         FROM organization_members membership JOIN organizations organization ON organization.id=membership.organization_id
         WHERE membership.user_id=$1 AND membership.status='active' ORDER BY organization.name`,
        [user.memberId],
      ),
      pool.query(
        "SELECT id,name,code,address,city,state,pincode,status,created_at AS \"createdAt\" FROM outlets WHERE organization_id=$1 ORDER BY name",
        [user.organizationId],
      ),
      pool.query(
        `SELECT membership.id AS "membershipId",account.id AS "userId",account.name,account.email,
          membership.role,membership.status,membership.joined_at AS "joinedAt"
         FROM organization_members membership JOIN users account ON account.id=membership.user_id
         WHERE membership.organization_id=$1
         ORDER BY CASE membership.role WHEN 'owner' THEN 0 WHEN 'admin' THEN 1 ELSE 2 END,account.name`,
        [user.organizationId],
      ),
      pool.query(
        `SELECT id,email,role,extract(epoch from expires_at)::bigint AS "expiresAt",created_at AS "createdAt"
         FROM workspace_invitations WHERE organization_id=$1 AND accepted_at IS NULL
           AND expires_at>now() ORDER BY created_at DESC`,
        [user.organizationId],
      ),
    ]);
    return res.status(200).json({
      organization:{id:user.organizationId,name:user.organizationName},
      current:{memberId:user.memberId,role:user.role,outletId:user.outletId},
      memberships:memberships.rows,outlets:outlets.rows,members:members.rows,invitations:invitations.rows,
    });
  }catch{return res.status(503).json({error:"Workspace service is temporarily unavailable."});}
}
