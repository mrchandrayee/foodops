import type Database from "better-sqlite3";

/** Rebuild legacy finance constraints so identical business dates can exist per outlet. */
export function migrateOutletScopedFinanceConstraints(db: Database.Database) {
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
}
