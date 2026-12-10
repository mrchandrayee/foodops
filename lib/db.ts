import "server-only";
import Database from "better-sqlite3";
import fs from "node:fs";
import path from "node:path";
const dbPath=process.env.DATABASE_PATH||"./data/foodops.sqlite";
const absolute=path.resolve(dbPath);
fs.mkdirSync(path.dirname(absolute),{recursive:true});
const globalForDb=globalThis as unknown as {foodopsDb?:Database.Database};
export const db=globalForDb.foodopsDb??new Database(absolute);
if(process.env.NODE_ENV!=="production")globalForDb.foodopsDb=db;
db.pragma("journal_mode = WAL"); db.pragma("foreign_keys = ON"); db.pragma("busy_timeout = 5000");
db.exec(`
CREATE TABLE IF NOT EXISTS users(id TEXT PRIMARY KEY,name TEXT NOT NULL,email TEXT NOT NULL UNIQUE COLLATE NOCASE,password_hash TEXT NOT NULL,role TEXT NOT NULL DEFAULT 'member',created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,disabled INTEGER NOT NULL DEFAULT 0);
CREATE TABLE IF NOT EXISTS sessions(id TEXT PRIMARY KEY,user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,expires_at INTEGER NOT NULL,created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS records(id TEXT PRIMARY KEY,user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,tool_id TEXT NOT NULL,module_id INTEGER NOT NULL,title TEXT NOT NULL,payload TEXT NOT NULL,created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
CREATE INDEX IF NOT EXISTS records_user_tool_idx ON records(user_id,tool_id);
CREATE INDEX IF NOT EXISTS sessions_expiry_idx ON sessions(expires_at);
CREATE TABLE IF NOT EXISTS inventory_items(
 id TEXT PRIMARY KEY,user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 sku TEXT NOT NULL,name TEXT NOT NULL,category TEXT NOT NULL DEFAULT 'General',
 unit TEXT NOT NULL,reorder_level REAL NOT NULL DEFAULT 0,
 current_quantity REAL NOT NULL DEFAULT 0,average_unit_cost REAL NOT NULL DEFAULT 0,
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 UNIQUE(user_id,sku)
);
CREATE INDEX IF NOT EXISTS inventory_items_user_name_idx ON inventory_items(user_id,name);
CREATE TABLE IF NOT EXISTS inventory_movements(
 id TEXT PRIMARY KEY,user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 item_id TEXT NOT NULL REFERENCES inventory_items(id) ON DELETE CASCADE,
 movement_type TEXT NOT NULL,quantity REAL NOT NULL,unit_cost REAL NOT NULL DEFAULT 0,
 quantity_after REAL NOT NULL,value REAL NOT NULL,reference TEXT,batch_code TEXT,expiry_date TEXT,notes TEXT,
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS inventory_movements_user_item_idx ON inventory_movements(user_id,item_id,created_at DESC);

`);

db.exec(`
CREATE TABLE IF NOT EXISTS menu_items(
 id TEXT PRIMARY KEY,user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 sku TEXT NOT NULL,name TEXT NOT NULL,description TEXT,price REAL NOT NULL CHECK(price>=0),
 active INTEGER NOT NULL DEFAULT 1,created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 UNIQUE(user_id,sku)
);
CREATE TABLE IF NOT EXISTS recipes(
 id TEXT PRIMARY KEY,user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 menu_item_id TEXT NOT NULL REFERENCES menu_items(id) ON DELETE CASCADE,
 version INTEGER NOT NULL DEFAULT 1, yield_quantity REAL NOT NULL DEFAULT 1,
 instructions TEXT,active INTEGER NOT NULL DEFAULT 1,created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 UNIQUE(user_id,menu_item_id,version)
);
CREATE TABLE IF NOT EXISTS recipe_lines(
 id TEXT PRIMARY KEY,recipe_id TEXT NOT NULL REFERENCES recipes(id) ON DELETE CASCADE,
 item_id TEXT NOT NULL REFERENCES inventory_items(id) ON DELETE RESTRICT,
 quantity REAL NOT NULL CHECK(quantity>0),created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 UNIQUE(recipe_id,item_id)
);
CREATE TABLE IF NOT EXISTS sales_orders(
 id TEXT PRIMARY KEY,user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 order_number TEXT NOT NULL,channel TEXT NOT NULL DEFAULT 'counter',
 status TEXT NOT NULL DEFAULT 'confirmed',payment_status TEXT NOT NULL DEFAULT 'pending',
 subtotal REAL NOT NULL DEFAULT 0,notes TEXT,created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 UNIQUE(user_id,order_number)
);
CREATE TABLE IF NOT EXISTS sales_order_lines(
 id TEXT PRIMARY KEY,order_id TEXT NOT NULL REFERENCES sales_orders(id) ON DELETE CASCADE,
 menu_item_id TEXT NOT NULL REFERENCES menu_items(id) ON DELETE RESTRICT,
 item_name TEXT NOT NULL,quantity REAL NOT NULL CHECK(quantity>0),unit_price REAL NOT NULL,line_total REAL NOT NULL
);
CREATE TABLE IF NOT EXISTS kitchen_tickets(
 id TEXT PRIMARY KEY,order_id TEXT NOT NULL UNIQUE REFERENCES sales_orders(id) ON DELETE CASCADE,
 status TEXT NOT NULL DEFAULT 'queued',queued_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 started_at TEXT,ready_at TEXT,completed_at TEXT,updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS menu_items_user_idx ON menu_items(user_id,active,name);
CREATE INDEX IF NOT EXISTS recipes_user_menu_idx ON recipes(user_id,menu_item_id,active);
CREATE INDEX IF NOT EXISTS sales_orders_user_created_idx ON sales_orders(user_id,created_at DESC);
CREATE INDEX IF NOT EXISTS kitchen_tickets_status_idx ON kitchen_tickets(status,queued_at);
CREATE TABLE IF NOT EXISTS sales_order_stock_allocations(
 id TEXT PRIMARY KEY,user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 order_id TEXT NOT NULL REFERENCES sales_orders(id) ON DELETE CASCADE,
 item_id TEXT NOT NULL REFERENCES inventory_items(id) ON DELETE RESTRICT,
 batch_id TEXT REFERENCES inventory_batches(id) ON DELETE RESTRICT,
 quantity REAL NOT NULL CHECK(quantity>0),unit_cost REAL NOT NULL CHECK(unit_cost>=0),
 reversed_at TEXT,created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS sales_order_allocations_order_idx ON sales_order_stock_allocations(user_id,order_id);
CREATE TABLE IF NOT EXISTS sales_payments(
 id TEXT PRIMARY KEY,user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 order_id TEXT NOT NULL REFERENCES sales_orders(id) ON DELETE RESTRICT,
 amount REAL NOT NULL CHECK(amount>0),method TEXT NOT NULL,reference TEXT,
 status TEXT NOT NULL DEFAULT 'captured',created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS sales_payments_order_idx ON sales_payments(user_id,order_id,created_at);

CREATE TABLE IF NOT EXISTS sales_refunds(
 id TEXT PRIMARY KEY,user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 order_id TEXT NOT NULL REFERENCES sales_orders(id) ON DELETE RESTRICT,
 amount REAL NOT NULL CHECK(amount>0),method TEXT NOT NULL,reference TEXT,
 reason TEXT NOT NULL,status TEXT NOT NULL DEFAULT 'processed',
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS sales_refunds_order_idx ON sales_refunds(user_id,order_id,created_at);

CREATE TABLE IF NOT EXISTS pos_audit_events(
 id TEXT PRIMARY KEY,user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 order_id TEXT NOT NULL REFERENCES sales_orders(id) ON DELETE CASCADE,
 event_type TEXT NOT NULL,reason TEXT,metadata TEXT,created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS pos_audit_order_idx ON pos_audit_events(user_id,order_id,created_at);


CREATE TABLE IF NOT EXISTS inventory_batches(
 id TEXT PRIMARY KEY,user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 item_id TEXT NOT NULL REFERENCES inventory_items(id) ON DELETE CASCADE,
 batch_code TEXT,received_date TEXT NOT NULL,expiry_date TEXT,received_quantity REAL NOT NULL CHECK(received_quantity>0),
 remaining_quantity REAL NOT NULL CHECK(remaining_quantity>=0),unit_cost REAL NOT NULL CHECK(unit_cost>=0),
 source_reference TEXT,created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS inventory_batches_fefo_idx ON inventory_batches(user_id,item_id,expiry_date,received_date);

`);
