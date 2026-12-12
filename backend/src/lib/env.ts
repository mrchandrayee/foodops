import { z } from "zod";
const envSchema = z.object({ NODE_ENV: z.enum(["development","test","production"]).default("development"), DATABASE_URL: z.string().url().optional(), SESSION_SECRET: z.string().min(32).optional(), ALLOW_SIGNUPS: z.enum(["true","false"]).default("true"), FRONTEND_ORIGIN: z.string().url().optional() });
export const env = envSchema.parse(process.env);
if (env.NODE_ENV === "production" && !env.DATABASE_URL) throw new Error("DATABASE_URL must be configured in production.");
if (env.NODE_ENV === "production" && !env.SESSION_SECRET) throw new Error("SESSION_SECRET must be configured in production.");
if (env.NODE_ENV === "production" && !env.FRONTEND_ORIGIN) throw new Error("FRONTEND_ORIGIN must be configured in production.");
