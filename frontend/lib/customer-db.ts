import "server-only";
import {db} from "@/lib/db";
db.exec(`
CREATE TABLE IF NOT EXISTS crm_customers(
 id TEXT PRIMARY KEY,user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 customer_code TEXT NOT NULL,full_name TEXT NOT NULL,phone TEXT NOT NULL,email TEXT,
 birthday TEXT,anniversary TEXT,preferred_channel TEXT NOT NULL DEFAULT 'dine-in',
 dietary_preferences TEXT,notes TEXT,created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,UNIQUE(user_id,customer_code),UNIQUE(user_id,phone)
);
CREATE INDEX IF NOT EXISTS crm_customers_user_name_idx ON crm_customers(user_id,full_name);
CREATE TABLE IF NOT EXISTS crm_visits(
 id TEXT PRIMARY KEY,user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 customer_id TEXT NOT NULL REFERENCES crm_customers(id) ON DELETE CASCADE,
 visit_date TEXT NOT NULL,channel TEXT NOT NULL DEFAULT 'dine-in',order_reference TEXT,
 order_value REAL NOT NULL DEFAULT 0 CHECK(order_value>=0),discount REAL NOT NULL DEFAULT 0 CHECK(discount>=0),
 rating INTEGER CHECK(rating BETWEEN 1 AND 5),notes TEXT,created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS crm_visits_user_date_idx ON crm_visits(user_id,visit_date DESC);
CREATE INDEX IF NOT EXISTS crm_visits_customer_idx ON crm_visits(customer_id,visit_date DESC);
CREATE TABLE IF NOT EXISTS crm_feedback(
 id TEXT PRIMARY KEY,user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 customer_id TEXT REFERENCES crm_customers(id) ON DELETE SET NULL,
 feedback_date TEXT NOT NULL,source TEXT NOT NULL,rating INTEGER NOT NULL CHECK(rating BETWEEN 1 AND 5),
 nps_score INTEGER CHECK(nps_score BETWEEN 0 AND 10),comment TEXT NOT NULL,
 action_taken TEXT,owner TEXT,status TEXT NOT NULL DEFAULT 'open' CHECK(status IN ('open','in_progress','closed')),
 response_text TEXT,resolved_at TEXT,created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS crm_feedback_user_date_idx ON crm_feedback(user_id,feedback_date DESC);
CREATE TABLE IF NOT EXISTS crm_complaints(
 id TEXT PRIMARY KEY,user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 customer_id TEXT REFERENCES crm_customers(id) ON DELETE SET NULL,
 logged_at TEXT NOT NULL,category TEXT NOT NULL,severity TEXT NOT NULL DEFAULT 'medium',
 description TEXT NOT NULL,owner TEXT NOT NULL,due_date TEXT NOT NULL,
 status TEXT NOT NULL DEFAULT 'open' CHECK(status IN ('open','in_progress','resolved','closed')),
 resolution TEXT,resolved_at TEXT,created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS crm_complaints_user_status_idx ON crm_complaints(user_id,status,due_date);
CREATE TABLE IF NOT EXISTS crm_loyalty_ledger(
 id TEXT PRIMARY KEY,user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 customer_id TEXT NOT NULL REFERENCES crm_customers(id) ON DELETE CASCADE,
 points_delta INTEGER NOT NULL,reason TEXT NOT NULL,reference TEXT,created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS crm_loyalty_customer_idx ON crm_loyalty_ledger(user_id,customer_id,created_at DESC);
CREATE TABLE IF NOT EXISTS crm_offers(
 id TEXT PRIMARY KEY,user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 customer_id TEXT NOT NULL REFERENCES crm_customers(id) ON DELETE CASCADE,
 offer_type TEXT NOT NULL,offer_code TEXT NOT NULL,offer_value REAL NOT NULL DEFAULT 0,
 sent_at TEXT NOT NULL,redeemed_at TEXT,status TEXT NOT NULL DEFAULT 'sent' CHECK(status IN ('draft','sent','redeemed','expired')),
 notes TEXT,created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS crm_marketing_spend(
 id TEXT PRIMARY KEY,user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 period TEXT NOT NULL,channel TEXT NOT NULL,spend REAL NOT NULL CHECK(spend>=0),
 new_customers INTEGER NOT NULL CHECK(new_customers>=0),created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS crm_marketing_user_period_idx ON crm_marketing_spend(user_id,period DESC);
`);
