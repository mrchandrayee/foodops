import type { VercelRequest,VercelResponse } from "@vercel/node";
import { randomUUID,createHash } from "node:crypto";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { getPool } from "../../src/db/index.js";
import { getSessionUser,createSessionCookie } from "../../src/auth/session.js";
import { setCors } from "../../src/lib/http.js";

const roles=["admin","manager","accountant","inventory_manager","staff","viewer"] as const;
const manage=(role:string)=>role==="owner"||role==="admin";
const audit=async(org:string,actor:string,action:string,type:string,id:string,metadata:unknown={})=>
  getPool().query(
    "INSERT INTO workspace_audit_logs(id,organization_id,actor_user_id,action,resource_type,resource_id,metadata_json) VALUES($1,$2,$3,$4,$5,$6,$7::jsonb)",
    [randomUUID(),org,actor,action,type,id,JSON.stringify(metadata)],
  );
const escapeHtml=(s:string)=>s.replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]||c));

export default async function handler(req:VercelRequest,res:VercelResponse){
  setCors(req,res);res.setHeader("Cache-Control","no-store");
  if(req.method==="OPTIONS")return res.status(204).end();
  if(req.method!=="POST"){res.setHeader("Allow","POST, OPTIONS");return res.status(405).json({error:"Method not allowed"});}
  const path=Array.isArray(req.query.path)?req.query.path.join("/"):String(req.query.path||"");
  const body=req.body&&typeof req.body==="object"?req.body:{};
  const pool=getPool();

  try{
    if(path==="invitations/accept"){
      const current=await getSessionUser(req);
      const schema=current
        ? z.object({token:z.string().min(20)})
        : z.object({token:z.string().min(20),name:z.string().trim().min(2).max(80),password:z.string().min(10).max(128)});
      const parsed=schema.safeParse(body);
      if(!parsed.success)return res.status(400).json({error:"Invitation token and required account details are invalid."});
      const token=parsed.data.token;
      const tokenHash=createHash("sha256").update(token).digest("hex");
      const inviteResult=await pool.query(
        "SELECT * FROM workspace_invitations WHERE token_hash=$1 AND accepted_at IS NULL AND expires_at>now() LIMIT 1",
        [tokenHash],
      );
      const invite=inviteResult.rows[0];
      if(!invite)return res.status(404).json({error:"Invitation is invalid or expired."});
      let userId:string;
      const client=await pool.connect();
      try{
        await client.query("BEGIN");
        if(current){
          if(String(invite.email).toLowerCase()!==current.email.toLowerCase()){
            await client.query("ROLLBACK");return res.status(403).json({error:"Sign in using the invited email address."});
          }
          userId=current.memberId;
          const membershipId=randomUUID();
          await client.query(
            "INSERT INTO organization_members(id,organization_id,user_id,role,status) VALUES($1,$2,$3,$4,'active') ON CONFLICT(organization_id,user_id) DO UPDATE SET status='active',role=EXCLUDED.role",
            [membershipId,invite.organization_id,userId,invite.role],
          );
        }else{
          if(process.env.ALLOW_SIGNUPS==="false") {await client.query("ROLLBACK");return res.status(403).json({error:"Registration is disabled."});}
          if(!process.env.SESSION_SECRET||process.env.SESSION_SECRET.length<32){await client.query("ROLLBACK");return res.status(503).json({error:"Server setup is incomplete."});}
          const email=String(invite.email).toLowerCase();
          const existing=await client.query("SELECT id FROM users WHERE lower(email)=lower($1) LIMIT 1",[email]);
          if(existing.rowCount){await client.query("ROLLBACK");return res.status(409).json({error:"An account already exists for this email. Sign in first, then accept the invitation."});}
          userId=randomUUID();
          const invitePassword=String((body as Record<string,unknown>).password);
          const inviteName=String((body as Record<string,unknown>).name);
          const passwordHash=await bcrypt.hash(invitePassword,12);
          await client.query("INSERT INTO users(id,name,email,password_hash,role) VALUES($1,$2,$3,$4,'member')",[userId,inviteName,email,passwordHash]);
          const membershipId=randomUUID();
          await client.query("INSERT INTO organization_members(id,organization_id,user_id,role,status) VALUES($1,$2,$3,$4,'active')",[membershipId,invite.organization_id,userId,invite.role]);
        }
        await client.query(
          `INSERT INTO outlet_members(outlet_id,member_id)
           SELECT outlet.id,membership.id FROM outlets outlet
           JOIN organization_members membership ON membership.organization_id=outlet.organization_id
           WHERE outlet.organization_id=$1 AND membership.user_id=$2
           ON CONFLICT(outlet_id,member_id) DO NOTHING`,
          [invite.organization_id,userId],
        );
        await client.query("UPDATE workspace_invitations SET accepted_at=now() WHERE id=$1",[invite.id]);
        await client.query(
          "INSERT INTO workspace_audit_logs(id,organization_id,actor_user_id,action,resource_type,resource_id,metadata_json) VALUES($1,$2,$3,'invitation.accepted','invitation',$4,$5::jsonb)",
          [randomUUID(),invite.organization_id,userId,invite.id,JSON.stringify({role:invite.role})],
        );
        await client.query("COMMIT");
      }catch(error){await client.query("ROLLBACK");throw error;}finally{client.release();}
      const cookie=await createSessionCookie(userId,String(invite.organization_id));
      res.setHeader("Set-Cookie",cookie);
      return res.status(201).json({ok:true,organizationId:invite.organization_id});
    }

    const user=await getSessionUser(req);
    if(!user)return res.status(401).json({error:"Authentication required."});

    if(path==="switch"){
      const parsed=z.object({organizationId:z.string().uuid()}).safeParse(body);
      if(!parsed.success)return res.status(400).json({error:"Invalid workspace."});
      const cookie=await createSessionCookie(user.memberId,parsed.data.organizationId);
      res.setHeader("Set-Cookie",cookie);
      return res.status(200).json({ok:true});
    }
    if(path==="outlets/switch"){
      const parsed=z.object({outletId:z.string().uuid()}).safeParse(body);
      if(!parsed.success)return res.status(400).json({error:"Invalid outlet."});
      const cookie=await createSessionCookie(user.memberId,user.organizationId,parsed.data.outletId);
      res.setHeader("Set-Cookie",cookie);
      return res.status(200).json({ok:true,outletId:parsed.data.outletId});
    }
    if(path==="outlets"){
      if(!manage(user.role))return res.status(403).json({error:"Only business owners and admins can manage outlets."});
      const parsed=z.object({
        name:z.string().trim().min(2).max(100),
        code:z.string().trim().min(2).max(20).regex(/^[A-Za-z0-9_-]+$/),
        address:z.string().max(240).optional(),city:z.string().max(80).optional(),
        state:z.string().max(80).optional(),pincode:z.string().max(12).optional(),
      }).safeParse(body);
      if(!parsed.success)return res.status(400).json({error:parsed.error.issues[0]?.message||"Invalid outlet."});
      const id=randomUUID(),v=parsed.data;
      await pool.query(
        "INSERT INTO outlets(id,organization_id,name,code,address,city,state,pincode) VALUES($1,$2,$3,$4,$5,$6,$7,$8)",
        [id,user.organizationId,v.name,v.code.toUpperCase(),v.address||null,v.city||null,v.state||null,v.pincode||null],
      );
      await audit(user.organizationId,user.memberId,"outlet.created","outlet",id,v);
      return res.status(201).json({id});
    }
    if(path==="invitations"){
      if(!manage(user.role))return res.status(403).json({error:"Only business owners and admins can invite members."});
      const parsed=z.object({email:z.email(),role:z.enum(roles)}).safeParse(body);
      if(!parsed.success)return res.status(400).json({error:parsed.error.issues[0]?.message||"Invalid invitation."});
      const email=parsed.data.email.toLowerCase();
      const existing=await pool.query(
        "SELECT membership.id FROM users account JOIN organization_members membership ON membership.user_id=account.id WHERE lower(account.email)=lower($1) AND membership.organization_id=$2",
        [email,user.organizationId],
      );
      if(existing.rowCount)return res.status(409).json({error:"This person is already a workspace member."});
      const token=randomUUID()+randomUUID(),id=randomUUID(),hash=createHash("sha256").update(token).digest("hex");
      const expiresAt=new Date(Date.now()+7*24*60*60*1000);
      await pool.query(
        "INSERT INTO workspace_invitations(id,organization_id,email,role,token_hash,invited_by,expires_at) VALUES($1,$2,$3,$4,$5,$6,$7)",
        [id,user.organizationId,email,parsed.data.role,hash,user.memberId,expiresAt],
      );
      await audit(user.organizationId,user.memberId,"member.invited","invitation",id,{email,role:parsed.data.role});
      let emailSent=false;
      if(process.env.RESEND_API_KEY&&process.env.EMAIL_FROM){
        const base=(process.env.APP_URL||"").replace(/\/+$/,"");
        const inviteUrl=base+"/invite?token="+encodeURIComponent(token);
        try{
          const response=await fetch("https://api.resend.com/emails",{
            method:"POST",
            headers:{"Authorization":"Bearer "+process.env.RESEND_API_KEY,"Content-Type":"application/json"},
            body:JSON.stringify({
              from:process.env.EMAIL_FROM,to:[email],subject:"You're invited to join "+user.organizationName+" on FoodOps",
              html:`<div style="font-family:Arial,sans-serif;max-width:560px;margin:auto;padding:28px;color:#1f2937"><h2>Join ${escapeHtml(user.organizationName)} on FoodOps</h2><p>You have been invited as <b>${escapeHtml(parsed.data.role)}</b>.</p><p><a href="${escapeHtml(inviteUrl)}">Accept invitation</a></p><p>This invitation expires in 7 days.</p></div>`,
            }),
          });
          emailSent=response.ok;
        }catch{emailSent=false;}
      }
      return res.status(201).json({id,email,role:parsed.data.role,token:emailSent?undefined:token,emailSent,expiresAt:Math.floor(expiresAt.getTime()/1000)});
    }
    if(path==="members"){
      if(!manage(user.role))return res.status(403).json({error:"Only business owners and admins can manage members."});
      const parsed=z.object({membershipId:z.string().uuid(),action:z.enum(["suspend","activate","remove"]),role:z.enum(roles).optional()}).safeParse(body);
      if(!parsed.success)return res.status(400).json({error:"Invalid member update."});
      const member=await pool.query(
        "SELECT id,role FROM organization_members WHERE id=$1 AND organization_id=$2 LIMIT 1",
        [parsed.data.membershipId,user.organizationId],
      );
      if(!member.rowCount)return res.status(404).json({error:"Member not found."});
      if(member.rows[0].role==="owner")return res.status(403).json({error:"The business owner cannot be changed here."});
      if(parsed.data.action==="remove"){
        await pool.query("DELETE FROM organization_members WHERE id=$1",[parsed.data.membershipId]);
      }else{
        await pool.query("UPDATE organization_members SET status=$1,role=COALESCE($2,role) WHERE id=$3",
          [parsed.data.action==="suspend"?"suspended":"active",parsed.data.role||null,parsed.data.membershipId]);
      }
      await audit(user.organizationId,user.memberId,"member."+parsed.data.action,"member",parsed.data.membershipId,{role:parsed.data.role||member.rows[0].role});
      return res.status(200).json({ok:true});
    }
    return res.status(404).json({error:"Workspace action not found."});
  }catch(error){
    if((error as {code?:string})?.code==="23505")return res.status(409).json({error:"The requested workspace value already exists."});
    return res.status(503).json({error:"Workspace service is temporarily unavailable."});
  }
}
