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



CREATE TABLE IF NOT EXISTS finance_expenses(
 id TEXT PRIMARY KEY,user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 expense_date TEXT NOT NULL,category TEXT NOT NULL,description TEXT NOT NULL,
 amount REAL NOT NULL CHECK(amount>0),payment_method TEXT NOT NULL CHECK(payment_method IN ('cash','upi','card','bank','credit')),
 vendor TEXT,reference TEXT,notes TEXT,created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS finance_expenses_user_date_idx ON finance_expenses(user_id,expense_date DESC);
CREATE TABLE IF NOT EXISTS cashbook_entries(
 id TEXT PRIMARY KEY,user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 entry_date TEXT NOT NULL,entry_type TEXT NOT NULL CHECK(entry_type IN ('cash_in','cash_out','bank_deposit','bank_withdrawal','adjustment')),
 amount REAL NOT NULL CHECK(amount>0),category TEXT NOT NULL,description TEXT NOT NULL,
 reference TEXT,created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS cashbook_user_date_idx ON cashbook_entries(user_id,entry_date DESC);
CREATE TABLE IF NOT EXISTS daily_cash_closings(
 id TEXT PRIMARY KEY,user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 business_date TEXT NOT NULL,opening_float REAL NOT NULL CHECK(opening_float>=0),
 expected_cash REAL NOT NULL,actual_cash REAL NOT NULL CHECK(actual_cash>=0),
 variance REAL NOT NULL,closed_by TEXT NOT NULL,notes TEXT,
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,UNIQUE(user_id,business_date)
);
CREATE TABLE IF NOT EXISTS food_safety_logs(
 id TEXT PRIMARY KEY,user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 log_type TEXT NOT NULL CHECK(log_type IN ('temperature','cleaning','hygiene','pest_control','water_quality','oil_quality','health_check','general')),
 subject TEXT NOT NULL,observed_at TEXT NOT NULL,reading_value REAL,reading_unit TEXT,
 result TEXT NOT NULL CHECK(result IN ('pass','fail','na')),
 notes TEXT,recorded_by TEXT NOT NULL,created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS food_safety_logs_user_time_idx ON food_safety_logs(user_id,observed_at DESC);
CREATE TABLE IF NOT EXISTS food_safety_corrective_actions(
 id TEXT PRIMARY KEY,user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 log_id TEXT NOT NULL REFERENCES food_safety_logs(id) ON DELETE RESTRICT,
 action TEXT NOT NULL,owner TEXT NOT NULL,due_at TEXT NOT NULL,
 status TEXT NOT NULL DEFAULT 'open' CHECK(status IN ('open','in_progress','closed','overdue')),
 resolution TEXT,closed_at TEXT,created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS food_safety_actions_user_status_idx ON food_safety_corrective_actions(user_id,status,due_at);
CREATE TABLE IF NOT EXISTS food_safety_checklist_templates(
 id TEXT PRIMARY KEY,user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 name TEXT NOT NULL,frequency TEXT NOT NULL CHECK(frequency IN ('daily','weekly','monthly','per_shift')),
 items_json TEXT NOT NULL,active INTEGER NOT NULL DEFAULT 1,
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,UNIQUE(user_id,name)
);
CREATE TABLE IF NOT EXISTS food_safety_checklist_runs(
 id TEXT PRIMARY KEY,user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 template_id TEXT NOT NULL REFERENCES food_safety_checklist_templates(id) ON DELETE RESTRICT,
 completed_by TEXT NOT NULL,completed_at TEXT NOT NULL,answers_json TEXT NOT NULL,
 passed INTEGER NOT NULL CHECK(passed IN (0,1)),notes TEXT,created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS food_safety_check_runs_user_time_idx ON food_safety_checklist_runs(user_id,completed_at DESC);
CREATE TABLE IF NOT EXISTS tax_profiles(
 user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
 legal_name TEXT NOT NULL,address TEXT NOT NULL,gstin TEXT,state_code TEXT NOT NULL,
 registration_type TEXT NOT NULL CHECK(registration_type IN ('regular','composition','unregistered')),
 default_tax_rate REAL NOT NULL DEFAULT 0 CHECK(default_tax_rate>=0 AND default_tax_rate<=100),
 tax_inclusive INTEGER NOT NULL DEFAULT 0 CHECK(tax_inclusive IN (0,1)),
 updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS tax_invoices(
 id TEXT PRIMARY KEY,user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 order_id TEXT NOT NULL REFERENCES sales_orders(id) ON DELETE RESTRICT,
 document_number TEXT NOT NULL,financial_year TEXT NOT NULL,
 document_type TEXT NOT NULL CHECK(document_type IN ('tax_invoice','bill_of_supply')),
 supplier_snapshot TEXT NOT NULL,recipient_snapshot TEXT NOT NULL,
 place_of_supply_state TEXT NOT NULL,taxable_value REAL NOT NULL,
 cgst_rate REAL NOT NULL,sgst_rate REAL NOT NULL,igst_rate REAL NOT NULL,
 cgst_amount REAL NOT NULL,sgst_amount REAL NOT NULL,igst_amount REAL NOT NULL,
 total_tax REAL NOT NULL,grand_total REAL NOT NULL,
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 UNIQUE(user_id,document_number),UNIQUE(user_id,order_id)
);
CREATE INDEX IF NOT EXISTS tax_invoices_user_date_idx ON tax_invoices(user_id,created_at DESC);
CREATE TABLE IF NOT EXISTS tax_invoice_lines(
 id TEXT PRIMARY KEY,invoice_id TEXT NOT NULL REFERENCES tax_invoices(id) ON DELETE CASCADE,
 description TEXT NOT NULL,quantity REAL NOT NULL,unit_price REAL NOT NULL,taxable_value REAL NOT NULL
);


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
