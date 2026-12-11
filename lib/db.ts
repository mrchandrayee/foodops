import "server-only";
import Database from "better-sqlite3";
import fs from "node:fs";
import path from "node:path";
const dbPath=process.env.DATABASE_PATH||"./storage/foodops.sqlite";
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


CREATE TABLE IF NOT EXISTS suppliers(
 id TEXT PRIMARY KEY,user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 code TEXT NOT NULL,name TEXT NOT NULL,contact_name TEXT,phone TEXT,email TEXT,gst_number TEXT,
 category TEXT NOT NULL DEFAULT 'General',address TEXT,city TEXT,state TEXT,payment_terms_days INTEGER NOT NULL DEFAULT 0,
 lead_time_days REAL NOT NULL DEFAULT 0,rating REAL NOT NULL DEFAULT 0,active INTEGER NOT NULL DEFAULT 1,
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 UNIQUE(user_id,code)
);
CREATE TABLE IF NOT EXISTS purchase_orders(
 id TEXT PRIMARY KEY,user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 po_number TEXT NOT NULL,supplier_id TEXT NOT NULL REFERENCES suppliers(id),status TEXT NOT NULL DEFAULT 'draft',
 order_date TEXT NOT NULL,expected_date TEXT,notes TEXT,subtotal REAL NOT NULL DEFAULT 0,
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,UNIQUE(user_id,po_number)
);
CREATE TABLE IF NOT EXISTS purchase_order_lines(
 id TEXT PRIMARY KEY,po_id TEXT NOT NULL REFERENCES purchase_orders(id) ON DELETE CASCADE,
 item_id TEXT NOT NULL REFERENCES inventory_items(id),ordered_qty REAL NOT NULL,received_qty REAL NOT NULL DEFAULT 0,
 unit_cost REAL NOT NULL,line_total REAL NOT NULL
);
CREATE TABLE IF NOT EXISTS goods_receipts(
 id TEXT PRIMARY KEY,user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 grn_number TEXT NOT NULL,po_id TEXT NOT NULL REFERENCES purchase_orders(id),received_date TEXT NOT NULL,
 invoice_number TEXT,notes TEXT,created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,UNIQUE(user_id,grn_number)
);
CREATE TABLE IF NOT EXISTS goods_receipt_lines(
 id TEXT PRIMARY KEY,grn_id TEXT NOT NULL REFERENCES goods_receipts(id) ON DELETE CASCADE,
 po_line_id TEXT NOT NULL REFERENCES purchase_order_lines(id),item_id TEXT NOT NULL REFERENCES inventory_items(id),
 received_qty REAL NOT NULL,unit_cost REAL NOT NULL,batch_code TEXT,expiry_date TEXT,line_total REAL NOT NULL
);
CREATE TABLE IF NOT EXISTS procurement_requisitions(
 id TEXT PRIMARY KEY,user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 request_number TEXT NOT NULL,requested_by TEXT NOT NULL,department TEXT NOT NULL,needed_by TEXT NOT NULL,
 business_justification TEXT NOT NULL,priority TEXT NOT NULL DEFAULT 'normal',
 status TEXT NOT NULL DEFAULT 'pending',estimated_total REAL NOT NULL DEFAULT 0,approved_by TEXT,approved_at TEXT,
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,UNIQUE(user_id,request_number)
);
CREATE TABLE IF NOT EXISTS procurement_requisition_lines(
 id TEXT PRIMARY KEY,requisition_id TEXT NOT NULL REFERENCES procurement_requisitions(id) ON DELETE CASCADE,
 item_id TEXT NOT NULL REFERENCES inventory_items(id),quantity REAL NOT NULL,estimated_unit_cost REAL NOT NULL
);
CREATE TABLE IF NOT EXISTS vendor_quotes(
 id TEXT PRIMARY KEY,user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 supplier_id TEXT NOT NULL REFERENCES suppliers(id),item_id TEXT NOT NULL REFERENCES inventory_items(id),
 quote_date TEXT NOT NULL,valid_until TEXT,unit_price REAL NOT NULL,minimum_order_qty REAL NOT NULL DEFAULT 1,
 delivery_days REAL NOT NULL DEFAULT 0,quality_score REAL NOT NULL DEFAULT 3,payment_terms_days INTEGER NOT NULL DEFAULT 0,
 freight_cost REAL NOT NULL DEFAULT 0,notes TEXT,created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS vendor_negotiations(
 id TEXT PRIMARY KEY,user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 supplier_id TEXT NOT NULL REFERENCES suppliers(id),item_id TEXT REFERENCES inventory_items(id),
 negotiation_date TEXT NOT NULL,round INTEGER NOT NULL DEFAULT 1,quoted_price REAL NOT NULL,target_price REAL,
 agreed_price REAL,discount_percent REAL NOT NULL DEFAULT 0,terms TEXT,next_action TEXT,status TEXT NOT NULL DEFAULT 'open',
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS vendor_payables(
 id TEXT PRIMARY KEY,user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 supplier_id TEXT NOT NULL REFERENCES suppliers(id),po_id TEXT REFERENCES purchase_orders(id),
 invoice_number TEXT NOT NULL,invoice_date TEXT NOT NULL,due_date TEXT NOT NULL,amount REAL NOT NULL,
 paid_amount REAL NOT NULL DEFAULT 0,status TEXT NOT NULL DEFAULT 'unpaid',notes TEXT,
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,UNIQUE(user_id,supplier_id,invoice_number)
);
CREATE TABLE IF NOT EXISTS vendor_scorecards(
 id TEXT PRIMARY KEY,user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 supplier_id TEXT NOT NULL REFERENCES suppliers(id),period_start TEXT NOT NULL,period_end TEXT NOT NULL,
 price_score REAL NOT NULL,quality_score REAL NOT NULL,delivery_score REAL NOT NULL,service_score REAL NOT NULL,
 compliance_score REAL NOT NULL,weighted_score REAL NOT NULL,comments TEXT,created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS purchase_returns(
 id TEXT PRIMARY KEY,user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 supplier_id TEXT NOT NULL REFERENCES suppliers(id),po_id TEXT REFERENCES purchase_orders(id),
 return_number TEXT NOT NULL,return_date TEXT NOT NULL,status TEXT NOT NULL DEFAULT 'open',
 reason TEXT NOT NULL,credit_amount REAL NOT NULL DEFAULT 0,notes TEXT,created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 UNIQUE(user_id,return_number)
);
CREATE TABLE IF NOT EXISTS purchase_return_lines(
 id TEXT PRIMARY KEY,return_id TEXT NOT NULL REFERENCES purchase_returns(id) ON DELETE CASCADE,
 item_id TEXT NOT NULL REFERENCES inventory_items(id),quantity REAL NOT NULL,unit_cost REAL NOT NULL,line_total REAL NOT NULL
);
CREATE TABLE IF NOT EXISTS vendor_contracts(
 id TEXT PRIMARY KEY,user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 supplier_id TEXT NOT NULL REFERENCES suppliers(id),contract_number TEXT NOT NULL,title TEXT NOT NULL,
 start_date TEXT NOT NULL,end_date TEXT NOT NULL,renewal_notice_days INTEGER NOT NULL DEFAULT 30,
 value REAL NOT NULL DEFAULT 0,status TEXT NOT NULL DEFAULT 'active',terms TEXT,document_url TEXT,
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,UNIQUE(user_id,contract_number)
);
CREATE TABLE IF NOT EXISTS vendor_alternates(
 id TEXT PRIMARY KEY,user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 item_id TEXT NOT NULL REFERENCES inventory_items(id),primary_supplier_id TEXT NOT NULL REFERENCES suppliers(id),
 alternate_supplier_id TEXT NOT NULL REFERENCES suppliers(id),priority INTEGER NOT NULL DEFAULT 1,
 notes TEXT,created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,UNIQUE(user_id,item_id,alternate_supplier_id)
);
CREATE TABLE IF NOT EXISTS market_prices(
 id TEXT PRIMARY KEY,user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 item_id TEXT NOT NULL REFERENCES inventory_items(id),source_name TEXT NOT NULL,market_type TEXT NOT NULL,
 observed_date TEXT NOT NULL,unit_price REAL NOT NULL,market_location TEXT,notes TEXT,
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS supplier_user_idx ON suppliers(user_id,active,name);
CREATE INDEX IF NOT EXISTS procurement_requisitions_idx ON procurement_requisitions(user_id,status,needed_by);
CREATE INDEX IF NOT EXISTS vendor_quotes_item_idx ON vendor_quotes(user_id,item_id,quote_date DESC);
CREATE INDEX IF NOT EXISTS vendor_payables_due_idx ON vendor_payables(user_id,due_date,status);
CREATE INDEX IF NOT EXISTS vendor_contracts_end_idx ON vendor_contracts(user_id,end_date,status);

`);

db.exec(`

CREATE TABLE IF NOT EXISTS sales_reconciliations(
 id TEXT PRIMARY KEY,user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 business_date TEXT NOT NULL,channel TEXT NOT NULL,method TEXT NOT NULL,
 system_amount REAL NOT NULL,actual_amount REAL NOT NULL,variance REAL NOT NULL,
 reference TEXT,notes TEXT,recorded_by TEXT NOT NULL,created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 UNIQUE(user_id,business_date,channel,method)
);
CREATE INDEX IF NOT EXISTS sales_recon_user_date_idx ON sales_reconciliations(user_id,business_date);
CREATE TABLE IF NOT EXISTS cash_count_lines(
 id TEXT PRIMARY KEY,closing_id TEXT NOT NULL REFERENCES daily_cash_closings(id) ON DELETE CASCADE,
 denomination REAL NOT NULL CHECK(denomination>0),piece_count INTEGER NOT NULL CHECK(piece_count>=0),
 line_total REAL NOT NULL CHECK(line_total>=0),UNIQUE(closing_id,denomination)
);

`);

db.exec(`

CREATE TABLE IF NOT EXISTS gst_transactions(
 id TEXT PRIMARY KEY,user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 document_type TEXT NOT NULL CHECK(document_type IN ('sale','purchase','credit_note','debit_note')),
 document_number TEXT NOT NULL,document_date TEXT NOT NULL,financial_year TEXT NOT NULL,tax_period TEXT NOT NULL,
 party_name TEXT NOT NULL,party_gstin TEXT,place_of_supply_state TEXT NOT NULL,
 reverse_charge INTEGER NOT NULL DEFAULT 0,export_supply INTEGER NOT NULL DEFAULT 0,
 taxable_value REAL NOT NULL,cgst_rate REAL NOT NULL,sgst_rate REAL NOT NULL,igst_rate REAL NOT NULL,
 cgst_amount REAL NOT NULL,sgst_amount REAL NOT NULL,igst_amount REAL NOT NULL,total_tax REAL NOT NULL,grand_total REAL NOT NULL,
 hsn_sac TEXT NOT NULL,description TEXT NOT NULL,quantity REAL NOT NULL,unit TEXT NOT NULL,
 itc_eligible INTEGER NOT NULL DEFAULT 0,itc_blocked_reason TEXT,claimed_itc REAL NOT NULL DEFAULT 0,
 gstr2b_tax REAL,tds_section TEXT,tds_rate REAL,tds_amount REAL,
 eway_required INTEGER NOT NULL DEFAULT 0,eway_bill_number TEXT,eway_status TEXT,
 notes TEXT,created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 UNIQUE(user_id,document_type,document_number)
);
CREATE INDEX IF NOT EXISTS gst_transactions_user_period_idx ON gst_transactions(user_id,tax_period,document_type);
CREATE INDEX IF NOT EXISTS gst_transactions_user_date_idx ON gst_transactions(user_id,document_date DESC);

`);

db.exec(`

CREATE TABLE IF NOT EXISTS staff_members(
 id TEXT PRIMARY KEY,user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 staff_code TEXT NOT NULL,name TEXT NOT NULL,department TEXT NOT NULL,designation TEXT NOT NULL,
 joining_date TEXT NOT NULL,employment_type TEXT NOT NULL CHECK(employment_type IN ('full_time','part_time','contract','temporary','intern')),
 status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active','on_leave','exited')),
 monthly_salary REAL NOT NULL CHECK(monthly_salary>=0),phone TEXT,email TEXT,address TEXT,
 gender TEXT,emergency_contact TEXT,bank_account_last4 TEXT,notes TEXT,
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 UNIQUE(user_id,staff_code)
);
CREATE INDEX IF NOT EXISTS staff_members_user_status_idx ON staff_members(user_id,status,department);
CREATE TABLE IF NOT EXISTS staff_attendance(
 id TEXT PRIMARY KEY,user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 staff_id TEXT NOT NULL REFERENCES staff_members(id) ON DELETE CASCADE,
 attendance_date TEXT NOT NULL,status TEXT NOT NULL CHECK(status IN ('present','absent','half_day','paid_leave','unpaid_leave','weekly_off','holiday')),
 check_in TEXT,check_out TEXT,break_minutes INTEGER NOT NULL DEFAULT 0 CHECK(break_minutes>=0),
 overtime_minutes INTEGER NOT NULL DEFAULT 0 CHECK(overtime_minutes>=0),notes TEXT,
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 UNIQUE(user_id,staff_id,attendance_date)
);
CREATE INDEX IF NOT EXISTS staff_attendance_user_date_idx ON staff_attendance(user_id,attendance_date,staff_id);
CREATE TABLE IF NOT EXISTS staff_shifts(
 id TEXT PRIMARY KEY,user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 staff_id TEXT NOT NULL REFERENCES staff_members(id) ON DELETE CASCADE,
 shift_date TEXT NOT NULL,start_time TEXT NOT NULL,end_time TEXT NOT NULL,role TEXT,notes TEXT,
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,UNIQUE(user_id,staff_id,shift_date)
);
CREATE TABLE IF NOT EXISTS staff_leave_requests(
 id TEXT PRIMARY KEY,user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 staff_id TEXT NOT NULL REFERENCES staff_members(id) ON DELETE CASCADE,
 leave_type TEXT NOT NULL,start_date TEXT NOT NULL,end_date TEXT NOT NULL,days REAL NOT NULL CHECK(days>0),
 status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','approved','rejected')),
 paid INTEGER NOT NULL DEFAULT 0,reason TEXT,approved_by TEXT,created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS staff_payroll_runs(
 id TEXT PRIMARY KEY,user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 staff_id TEXT NOT NULL REFERENCES staff_members(id) ON DELETE RESTRICT,
 period TEXT NOT NULL,working_days REAL NOT NULL,payable_days REAL NOT NULL,
 base_salary REAL NOT NULL,prorated_salary REAL NOT NULL,overtime_pay REAL NOT NULL,
 incentives REAL NOT NULL,tips REAL NOT NULL,gross_pay REAL NOT NULL,
 pf_employee REAL NOT NULL DEFAULT 0,esi_employee REAL NOT NULL DEFAULT 0,
 professional_tax REAL NOT NULL DEFAULT 0,other_deductions REAL NOT NULL DEFAULT 0,
 advances_recovered REAL NOT NULL DEFAULT 0,net_pay REAL NOT NULL,
 employer_pf REAL NOT NULL DEFAULT 0,employer_esi REAL NOT NULL DEFAULT 0,
 status TEXT NOT NULL DEFAULT 'draft' CHECK(status IN ('draft','approved','paid')),
 paid_at TEXT,created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 UNIQUE(user_id,staff_id,period)
);
CREATE TABLE IF NOT EXISTS staff_advances(
 id TEXT PRIMARY KEY,user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 staff_id TEXT NOT NULL REFERENCES staff_members(id) ON DELETE CASCADE,
 advance_date TEXT NOT NULL,amount REAL NOT NULL CHECK(amount>0),
 recovered_amount REAL NOT NULL DEFAULT 0 CHECK(recovered_amount>=0),
 purpose TEXT NOT NULL,status TEXT NOT NULL DEFAULT 'open' CHECK(status IN ('open','settled')),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

`);

db.exec(`

CREATE TABLE IF NOT EXISTS fssai_licenses(
 id TEXT PRIMARY KEY,user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 business_name TEXT NOT NULL,site_name TEXT NOT NULL,location TEXT NOT NULL,
 license_type TEXT NOT NULL CHECK(license_type IN ('registration','state','central')),
 license_number TEXT NOT NULL,issue_date TEXT,validity_mode TEXT NOT NULL DEFAULT 'perpetual' CHECK(validity_mode IN ('perpetual','fixed')),
 expiry_date TEXT,status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active','suspended','cancelled','surrendered','pending')),
 application_reference TEXT,foSCoS_url TEXT,notes TEXT,
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 UNIQUE(user_id,license_number),
 CHECK((validity_mode='perpetual' AND expiry_date IS NULL) OR validity_mode='fixed')
);
CREATE INDEX IF NOT EXISTS fssai_licenses_user_idx ON fssai_licenses(user_id,status,expiry_date);
CREATE TABLE IF NOT EXISTS fssai_documents(
 id TEXT PRIMARY KEY,user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 license_id TEXT NOT NULL REFERENCES fssai_licenses(id) ON DELETE CASCADE,
 document_type TEXT NOT NULL,required INTEGER NOT NULL DEFAULT 1 CHECK(required IN (0,1)),
 status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','received','verified','rejected','not_applicable')),
 file_name TEXT,file_reference TEXT,remarks TEXT,updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 UNIQUE(user_id,license_id,document_type)
);
CREATE INDEX IF NOT EXISTS fssai_documents_license_idx ON fssai_documents(user_id,license_id,status);

`);

db.exec(`

CREATE TABLE IF NOT EXISTS platform_order_entries(
 id TEXT PRIMARY KEY,user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 order_date TEXT NOT NULL,platform TEXT NOT NULL,external_order_id TEXT NOT NULL,
 brand TEXT NOT NULL DEFAULT 'Main',outlet TEXT NOT NULL DEFAULT 'Main',
 gross_order_value REAL NOT NULL CHECK(gross_order_value>=0),restaurant_discount REAL NOT NULL DEFAULT 0 CHECK(restaurant_discount>=0),
 platform_discount REAL NOT NULL DEFAULT 0 CHECK(platform_discount>=0),commission_rate REAL NOT NULL CHECK(commission_rate>=0 AND commission_rate<=100),
 commission_amount REAL NOT NULL CHECK(commission_amount>=0),commission_gst_rate REAL NOT NULL DEFAULT 18 CHECK(commission_gst_rate>=0 AND commission_gst_rate<=100),
 commission_gst REAL NOT NULL DEFAULT 0,payment_fee REAL NOT NULL DEFAULT 0,other_fees REAL NOT NULL DEFAULT 0,
 ad_deduction REAL NOT NULL DEFAULT 0,refund_deduction REAL NOT NULL DEFAULT 0,tds REAL NOT NULL DEFAULT 0,tcs REAL NOT NULL DEFAULT 0,
 expected_payout REAL NOT NULL,actual_payout REAL,settlement_date TEXT,status TEXT NOT NULL DEFAULT 'unsettled' CHECK(status IN ('unsettled','settled','disputed')),
 notes TEXT,created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 UNIQUE(user_id,platform,external_order_id)
);
CREATE INDEX IF NOT EXISTS platform_orders_user_date_idx ON platform_order_entries(user_id,order_date DESC,platform);
CREATE TABLE IF NOT EXISTS platform_payout_batches(
 id TEXT PRIMARY KEY,user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 platform TEXT NOT NULL,period_start TEXT NOT NULL,period_end TEXT NOT NULL,
 gross_sales REAL NOT NULL,expected_payout REAL NOT NULL,actual_payout REAL NOT NULL,
 bank_reference TEXT,bank_credit_date TEXT,notes TEXT,status TEXT NOT NULL DEFAULT 'open' CHECK(status IN ('open','matched','variance','disputed')),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 UNIQUE(user_id,platform,period_start,period_end)
);
CREATE INDEX IF NOT EXISTS platform_payouts_user_period_idx ON platform_payout_batches(user_id,period_end DESC);

`);


// Multi-tenant workspace foundation. Existing user_id values remain the tenant data key,
// preserving all legacy records while allowing authorized members to share the owner's data.
db.exec(`
CREATE TABLE IF NOT EXISTS organizations(
 id TEXT PRIMARY KEY,name TEXT NOT NULL,slug TEXT NOT NULL UNIQUE,owner_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS organization_members(
 id TEXT PRIMARY KEY,organization_id TEXT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
 user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,role TEXT NOT NULL DEFAULT 'staff',
 status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active','invited','suspended')),
 permissions_json TEXT NOT NULL DEFAULT '{}',joined_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 UNIQUE(organization_id,user_id)
);
CREATE INDEX IF NOT EXISTS org_members_user_idx ON organization_members(user_id,status);
CREATE TABLE IF NOT EXISTS outlets(
 id TEXT PRIMARY KEY,organization_id TEXT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
 name TEXT NOT NULL,code TEXT NOT NULL,address TEXT,city TEXT,state TEXT,pincode TEXT,
 status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active','inactive')),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 UNIQUE(organization_id,code)
);
CREATE TABLE IF NOT EXISTS outlet_members(
 outlet_id TEXT NOT NULL REFERENCES outlets(id) ON DELETE CASCADE,
 member_id TEXT NOT NULL REFERENCES organization_members(id) ON DELETE CASCADE,
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 PRIMARY KEY(outlet_id,member_id)
);
CREATE TABLE IF NOT EXISTS workspace_invitations(
 id TEXT PRIMARY KEY,organization_id TEXT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
 email TEXT NOT NULL,role TEXT NOT NULL,token_hash TEXT NOT NULL UNIQUE,
 invited_by TEXT NOT NULL REFERENCES users(id),expires_at INTEGER NOT NULL,
 accepted_at TEXT,created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS workspace_invites_org_idx ON workspace_invitations(organization_id,created_at DESC);
CREATE TABLE IF NOT EXISTS workspace_audit_logs(
 id TEXT PRIMARY KEY,organization_id TEXT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
 actor_user_id TEXT NOT NULL REFERENCES users(id),action TEXT NOT NULL,resource_type TEXT NOT NULL,
 resource_id TEXT,metadata_json TEXT NOT NULL DEFAULT '{}',created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS workspace_audit_org_idx ON workspace_audit_logs(organization_id,created_at DESC);
`);

// Backfill every existing account into its own private organization and default outlet.
const legacyUsers=db.prepare("SELECT id,name FROM users WHERE NOT EXISTS (SELECT 1 FROM organization_members m WHERE m.user_id=users.id)").all() as {id:string;name:string}[];
const insertOrg=db.prepare("INSERT OR IGNORE INTO organizations(id,name,slug,owner_user_id) VALUES(?,?,?,?)");
const insertMember=db.prepare("INSERT OR IGNORE INTO organization_members(id,organization_id,user_id,role,status) VALUES(?,?,?,?, 'active')");
const insertOutlet=db.prepare("INSERT OR IGNORE INTO outlets(id,organization_id,name,code) VALUES(?,?,?,?)");
for(const u of legacyUsers){
 const orgId="org_"+u.id;
 const slug=("biz-"+u.id).toLowerCase().replace(/[^a-z0-9-]/g,"").slice(0,60);
 insertOrg.run(orgId,u.name+" Business",slug,u.id);
 insertMember.run("mem_"+u.id,orgId,u.id,"owner");
 insertOutlet.run("out_"+u.id,orgId,"Main Outlet","MAIN");
}


// Outlet ownership for operational data. Existing records are assigned to each
// account's Main Outlet; subsequent API writes must always supply the session outlet.
const OUTLET_SCOPED_TABLES = [
 "records","inventory_items","inventory_movements","inventory_batches",
 "menu_items","recipes","sales_orders","sales_order_stock_allocations","sales_payments",
 "sales_refunds","finance_expenses","cashbook_entries","daily_cash_closings",
 "food_safety_logs","food_safety_corrective_actions","food_safety_checklist_templates",
 "food_safety_checklist_runs","tax_invoices","pos_audit_events","suppliers","purchase_orders",
 "goods_receipts","procurement_requisitions","vendor_quotes","vendor_negotiations",
 "vendor_payables","vendor_scorecards","purchase_returns","vendor_contracts","vendor_alternates",
 "market_prices","sales_reconciliations","gst_transactions","staff_members","staff_attendance",
 "staff_shifts","staff_leave_requests","staff_payroll_runs","staff_advances","fssai_licenses",
 "fssai_documents","crm_customers","crm_visits","crm_feedback","crm_complaints","crm_offers","crm_loyalty_ledger","crm_marketing_spend","platform_order_entries","platform_payout_batches"
] as const;
for (const table of OUTLET_SCOPED_TABLES) {
 const columns=db.prepare(`PRAGMA table_info(${table})`).all() as Array<{name:string}>;
 if(!columns.length || !columns.some(column=>column.name==="user_id"))continue;
 if(!columns.some(column=>column.name==="outlet_id"))db.exec(`ALTER TABLE ${table} ADD COLUMN outlet_id TEXT REFERENCES outlets(id)`);
 db.prepare(`UPDATE ${table} SET outlet_id=(SELECT o.id FROM organization_members m JOIN outlets o ON o.organization_id=m.organization_id WHERE m.user_id=${table}.user_id AND m.role='owner' ORDER BY o.created_at LIMIT 1) WHERE outlet_id IS NULL`).run();
 db.exec(`CREATE INDEX IF NOT EXISTS ${table}_outlet_user_idx ON ${table}(user_id,outlet_id)`);
}

 
// Rebuild outlet-keyed finance tables once so their uniqueness constraints are
// outlet-aware. Keep child cash_count_lines references intact while rebuilding.
const dailyClosingSchema=db.prepare("SELECT sql FROM sqlite_master WHERE type='table' AND name='daily_cash_closings'").get() as {sql:string}|undefined;
const reconciliationSchema=db.prepare("SELECT sql FROM sqlite_master WHERE type='table' AND name='sales_reconciliations'").get() as {sql:string}|undefined;
if(dailyClosingSchema?.sql && !dailyClosingSchema.sql.includes("UNIQUE(user_id,outlet_id,business_date)")){
 db.pragma("foreign_keys = OFF");
 try{
  db.exec(`
   DROP TABLE IF EXISTS daily_cash_closings_outlet_migration;
   CREATE TABLE daily_cash_closings_outlet_migration(
    id TEXT PRIMARY KEY,user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    outlet_id TEXT NOT NULL REFERENCES outlets(id) ON DELETE CASCADE,
    business_date TEXT NOT NULL,opening_float REAL NOT NULL CHECK(opening_float>=0),
    expected_cash REAL NOT NULL,actual_cash REAL NOT NULL CHECK(actual_cash>=0),
    variance REAL NOT NULL,closed_by TEXT NOT NULL,notes TEXT,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(user_id,outlet_id,business_date)
   );
   INSERT INTO daily_cash_closings_outlet_migration(id,user_id,outlet_id,business_date,opening_float,expected_cash,actual_cash,variance,closed_by,notes,created_at)
    SELECT id,user_id,outlet_id,business_date,opening_float,expected_cash,actual_cash,variance,closed_by,notes,created_at FROM daily_cash_closings;
   DROP TABLE daily_cash_closings;
   ALTER TABLE daily_cash_closings_outlet_migration RENAME TO daily_cash_closings;
   CREATE INDEX IF NOT EXISTS daily_cash_user_date_idx ON daily_cash_closings(user_id,business_date);
   CREATE INDEX IF NOT EXISTS daily_cash_outlet_date_idx ON daily_cash_closings(user_id,outlet_id,business_date);
  `);
 }finally{db.pragma("foreign_keys = ON");}
}
if(reconciliationSchema?.sql && !reconciliationSchema.sql.includes("UNIQUE(user_id,outlet_id,business_date,channel,method)")){
 db.pragma("foreign_keys = OFF");
 try{
  db.exec(`
   DROP TABLE IF EXISTS sales_reconciliations_outlet_migration;
   CREATE TABLE sales_reconciliations_outlet_migration(
    id TEXT PRIMARY KEY,user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    outlet_id TEXT NOT NULL REFERENCES outlets(id) ON DELETE CASCADE,
    business_date TEXT NOT NULL,channel TEXT NOT NULL,method TEXT NOT NULL,
    system_amount REAL NOT NULL,actual_amount REAL NOT NULL,variance REAL NOT NULL,
    reference TEXT,notes TEXT,recorded_by TEXT NOT NULL,created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(user_id,outlet_id,business_date,channel,method)
   );
   INSERT INTO sales_reconciliations_outlet_migration(id,user_id,outlet_id,business_date,channel,method,system_amount,actual_amount,variance,reference,notes,recorded_by,created_at)
    SELECT id,user_id,outlet_id,business_date,channel,method,system_amount,actual_amount,variance,reference,notes,recorded_by,created_at FROM sales_reconciliations;
   DROP TABLE sales_reconciliations;
   ALTER TABLE sales_reconciliations_outlet_migration RENAME TO sales_reconciliations;
   CREATE INDEX IF NOT EXISTS sales_recon_user_date_idx ON sales_reconciliations(user_id,business_date);
   CREATE INDEX IF NOT EXISTS sales_recon_outlet_date_idx ON sales_reconciliations(user_id,outlet_id,business_date);
  `);
 }finally{db.pragma("foreign_keys = ON");}
}
