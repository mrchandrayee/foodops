import { sql } from "drizzle-orm";
import { boolean, integer, jsonb, pgTable, text, timestamp, uniqueIndex, index } from "drizzle-orm/pg-core";

/**
 * Core tenancy and identity schema. Domain entities remain represented in the
 * reviewed legacy-import staging table until each module receives a typed
 * schema and a tested repository migration.
 */
export const users = pgTable("users", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull(),
  passwordHash: text("password_hash").notNull(),
  role: text("role").notNull().default("member"),
  disabled: boolean("disabled").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => ({
  emailUnique: uniqueIndex("users_email_lower_unique").on(sql`lower(${t.email})`),
}));

export const organizations = pgTable("organizations", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  slug: text("slug").notNull(),
  ownerUserId: text("owner_user_id").notNull().references(() => users.id, { onDelete: "restrict" }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => ({
  slugUnique: uniqueIndex("organizations_slug_unique").on(t.slug),
  ownerIdx: index("organizations_owner_idx").on(t.ownerUserId),
}));

export const organizationMembers = pgTable("organization_members", {
  id: text("id").primaryKey(),
  organizationId: text("organization_id").notNull().references(() => organizations.id, { onDelete: "cascade" }),
  userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  role: text("role").notNull(),
  status: text("status").notNull().default("active"),
  permissions: jsonb("permissions_json").$type<Record<string, boolean>>().notNull().default({}),
  joinedAt: timestamp("joined_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => ({
  orgUserUnique: uniqueIndex("organization_members_org_user_unique").on(t.organizationId, t.userId),
  userStatusIdx: index("organization_members_user_status_idx").on(t.userId, t.status),
}));

export const outlets = pgTable("outlets", {
  id: text("id").primaryKey(),
  organizationId: text("organization_id").notNull().references(() => organizations.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  code: text("code").notNull(),
  address: text("address"),
  city: text("city"),
  state: text("state"),
  pincode: text("pincode"),
  status: text("status").notNull().default("active"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => ({
  orgCodeUnique: uniqueIndex("outlets_org_code_unique").on(t.organizationId, t.code),
  orgStatusIdx: index("outlets_org_status_idx").on(t.organizationId, t.status),
}));

export const outletMembers = pgTable("outlet_members", {
  outletId: text("outlet_id").notNull().references(() => outlets.id, { onDelete: "cascade" }),
  memberId: text("member_id").notNull().references(() => organizationMembers.id, { onDelete: "cascade" }),
}, (t) => ({
  outletMemberUnique: uniqueIndex("outlet_members_outlet_member_unique").on(t.outletId, t.memberId),
}));

export const sessions = pgTable("sessions", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  organizationId: text("organization_id").notNull().references(() => organizations.id, { onDelete: "cascade" }),
  outletId: text("outlet_id").notNull().references(() => outlets.id, { onDelete: "cascade" }),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => ({
  sessionUserIdx: index("sessions_user_expiry_idx").on(t.userId, t.expiresAt),
}));

export const records = pgTable("records", {
  id: text("id").primaryKey(),
  organizationId: text("organization_id").notNull().references(() => organizations.id, { onDelete: "cascade" }),
  outletId: text("outlet_id").notNull().references(() => outlets.id, { onDelete: "cascade" }),
  userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  toolId: text("tool_id").notNull(),
  moduleId: integer("module_id").notNull(),
  title: text("title").notNull(),
  payload: jsonb("payload").$type<Record<string, unknown>>().notNull().default({}),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => ({
  orgOutletDateIdx: index("records_org_outlet_created_idx").on(t.organizationId, t.outletId, t.createdAt),
  userToolIdx: index("records_user_tool_idx").on(t.userId, t.toolId),
}));

export const workspaceAuditLogs = pgTable("workspace_audit_logs", {
  id: text("id").primaryKey(),
  organizationId: text("organization_id").notNull().references(() => organizations.id, { onDelete: "cascade" }),
  actorUserId: text("actor_user_id").notNull().references(() => users.id, { onDelete: "restrict" }),
  action: text("action").notNull(),
  resourceType: text("resource_type").notNull(),
  resourceId: text("resource_id"),
  metadata: jsonb("metadata_json").$type<Record<string, unknown>>().notNull().default({}),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => ({
  orgCreatedIdx: index("workspace_audit_logs_org_created_idx").on(t.organizationId, t.createdAt),
}));

export const workspaceInvitations = pgTable("workspace_invitations", {
  id: text("id").primaryKey(),
  organizationId: text("organization_id").notNull().references(() => organizations.id, { onDelete: "cascade" }),
  email: text("email").notNull(),
  role: text("role").notNull(),
  tokenHash: text("token_hash").notNull(),
  invitedBy: text("invited_by").notNull().references(() => users.id, { onDelete: "restrict" }),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  acceptedAt: timestamp("accepted_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => ({
  tokenUnique: uniqueIndex("workspace_invitations_token_hash_unique").on(t.tokenHash),
  orgEmailIdx: index("workspace_invitations_org_email_idx").on(t.organizationId, t.email),
}));

// Import staging is intentionally generic until legacy ownership mapping and
// per-domain PostgreSQL constraints are reviewed and verified.
export const legacyImportRows = pgTable("foodops_legacy_import_rows", {
  sourceTable: text("source_table").notNull(),
  sourceId: text("source_id").notNull(),
  organizationId: text("organization_id"),
  outletId: text("outlet_id"),
  userId: text("user_id"),
  payload: jsonb("payload").$type<Record<string, unknown>>().notNull(),
  importedAt: timestamp("imported_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => ({
  sourceRowUnique: uniqueIndex("foodops_legacy_import_rows_pk").on(t.sourceTable, t.sourceId),
  tenantIdx: index("foodops_legacy_import_tenant_idx").on(t.organizationId, t.outletId, t.sourceTable),
}));

export const schema = {
  users,
  organizations,
  organizationMembers,
  outlets,
  outletMembers,
  sessions,
  records,
  workspaceAuditLogs,
  workspaceInvitations,
  legacyImportRows,
};
