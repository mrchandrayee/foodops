import type { VercelRequest } from "@vercel/node";
import { jwtVerify } from "jose";
import { getPool } from "../db/index.js";

const COOKIE_NAME = "foodops_session";
const getSecret = () => {
  const secret = process.env.SESSION_SECRET;
  if (!secret || secret.length < 32) throw new Error("SESSION_SECRET must contain at least 32 characters.");
  return new TextEncoder().encode(secret);
};

function cookieValue(req: VercelRequest, name: string): string | null {
  const direct = req.cookies?.[name];
  if (direct) return direct;
  const header = req.headers.cookie;
  if (!header) return null;
  for (const part of header.split(";")) {
    const separator = part.indexOf("=");
    if (separator < 0) continue;
    if (part.slice(0, separator).trim() === name) {
      try { return decodeURIComponent(part.slice(separator + 1).trim()); } catch { return null; }
    }
  }
  return null;
}

export type SessionUser = {
  id: string;
  memberId: string;
  name: string;
  email: string;
  role: string;
  organizationId: string;
  organizationName: string;
  outletId: string;
  permissions: Record<string, boolean>;
};

export async function getSessionUser(req: VercelRequest): Promise<SessionUser | null> {
  const token = cookieValue(req, COOKIE_NAME);
  if (!token) return null;

  let claims: { sid: string; sub: string; org: string; out: string };
  try {
    const verified = await jwtVerify(token, getSecret(), { algorithms: ["HS256"] });
    const { sid, sub, org, out } = verified.payload;
    if (![sid, sub, org, out].every(value => typeof value === "string" && value.length > 0)) return null;
    claims = { sid: sid as string, sub: sub as string, org: org as string, out: out as string };
  } catch {
    return null;
  }

  const result = await getPool().query<{
    owner_id: string; member_id: string; name: string; email: string; role: string;
    organization_id: string; organization_name: string; outlet_id: string;
    permissions_json: Record<string, boolean> | string | null;
  }>(
    `SELECT owner.id AS owner_id, member.id AS member_id, member.name, member.email,
       membership.role, organization.id AS organization_id, organization.name AS organization_name,
       outlet.id AS outlet_id, membership.permissions_json
     FROM sessions session
     JOIN users member ON member.id=session.user_id AND member.disabled=false
     JOIN organization_members membership
       ON membership.user_id=member.id AND membership.organization_id=session.organization_id
       AND membership.status='active'
     JOIN organizations organization ON organization.id=membership.organization_id
     JOIN users owner ON owner.id=organization.owner_user_id
     JOIN outlets outlet ON outlet.id=session.outlet_id
       AND outlet.organization_id=organization.id AND outlet.status='active'
     WHERE session.id=$1 AND session.user_id=$2 AND session.organization_id=$3
       AND session.outlet_id=$4 AND session.expires_at>now()
     LIMIT 1`,
    [claims.sid, claims.sub, claims.org, claims.out],
  );
  const row = result.rows[0];
  if (!row) return null;

  if (!["owner", "admin"].includes(row.role)) {
    const assigned = await getPool().query(
      `SELECT 1 FROM outlet_members assignment
       JOIN organization_members membership ON membership.id=assignment.member_id
       WHERE assignment.outlet_id=$1 AND membership.user_id=$2
         AND membership.organization_id=$3 AND membership.status='active' LIMIT 1`,
      [row.outlet_id, row.member_id, row.organization_id],
    );
    if (!assigned.rowCount) return null;
  }

  let permissions: Record<string, boolean> = {};
  try {
    permissions = typeof row.permissions_json === "string"
      ? JSON.parse(row.permissions_json)
      : row.permissions_json ?? {};
  } catch {
    permissions = {};
  }
  return {
    id: row.owner_id,
    memberId: row.member_id,
    name: row.name,
    email: row.email,
    role: row.role,
    organizationId: row.organization_id,
    organizationName: row.organization_name,
    outletId: row.outlet_id,
    permissions,
  };
}

export function canAccessArea(user: Pick<SessionUser, "role">, area: string, write = false): boolean {
  const all = ["inventory","pos","staff","finance","procurement","customers","foodSafety","gst","platforms","tax"];
  const access: Record<string, { read: string[]; write: string[] }> = {
    owner: { read: all, write: all },
    admin: { read: all, write: all },
    manager: { read: ["inventory","pos","staff","procurement","customers","foodSafety"], write: ["inventory","pos","staff","procurement","customers","foodSafety"] },
    accountant: { read: ["finance","gst","platforms","tax"], write: ["finance","gst","platforms","tax"] },
    inventory_manager: { read: ["inventory","procurement"], write: ["inventory","procurement"] },
    staff: { read: ["pos","customers","foodSafety"], write: ["pos","foodSafety"] },
    viewer: { read: all, write: [] },
  };
  const policy = access[user.role] ?? access.viewer;
  return (write ? policy.write : policy.read).includes(area);
}
