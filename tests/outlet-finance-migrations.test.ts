import {describe,it} from "node:test";
import assert from "node:assert/strict";
import Database from "better-sqlite3";
import {migrateOutletScopedFinanceConstraints} from "../lib/db-outlet-migrations";

describe("outlet-aware finance migrations",()=>{
 it("preserves cash count references and allows same-date closings per outlet",()=>{
  const db=new Database(":memory:");
  try{
   db.pragma("foreign_keys = ON");
   db.exec(`
    CREATE TABLE users(id TEXT PRIMARY KEY);
    CREATE TABLE outlets(id TEXT PRIMARY KEY);
    INSERT INTO users VALUES('owner');
    INSERT INTO outlets VALUES('outlet-a');
    INSERT INTO outlets VALUES('outlet-b');
    CREATE TABLE daily_cash_closings(
     id TEXT PRIMARY KEY,user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
     outlet_id TEXT,business_date TEXT NOT NULL,opening_float REAL NOT NULL,
     expected_cash REAL NOT NULL,actual_cash REAL NOT NULL,variance REAL NOT NULL,
     closed_by TEXT NOT NULL,notes TEXT,created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
     UNIQUE(user_id,business_date)
    );
    CREATE TABLE cash_count_lines(
     id TEXT PRIMARY KEY,closing_id TEXT NOT NULL REFERENCES daily_cash_closings(id) ON DELETE CASCADE,
     denomination REAL NOT NULL,piece_count INTEGER NOT NULL,line_total REAL NOT NULL
    );
    INSERT INTO daily_cash_closings(id,user_id,outlet_id,business_date,opening_float,expected_cash,actual_cash,variance,closed_by)
     VALUES('closing-a','owner','outlet-a','2026-12-11',0,100,100,0,'manager');
    INSERT INTO cash_count_lines VALUES('count-a','closing-a',100,1,100);
    CREATE TABLE sales_reconciliations(
     id TEXT PRIMARY KEY,user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
     outlet_id TEXT,business_date TEXT NOT NULL,channel TEXT NOT NULL,method TEXT NOT NULL,
     system_amount REAL NOT NULL,actual_amount REAL NOT NULL,variance REAL NOT NULL,
     reference TEXT,notes TEXT,recorded_by TEXT NOT NULL,created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
     UNIQUE(user_id,business_date,channel,method)
    );
    INSERT INTO sales_reconciliations(id,user_id,outlet_id,business_date,channel,method,system_amount,actual_amount,variance,recorded_by)
     VALUES('recon-a','owner','outlet-a','2026-12-11','dine-in','cash',100,100,0,'manager');
   `);
   migrateOutletScopedFinanceConstraints(db);
   assert.equal((db.prepare("SELECT outlet_id FROM daily_cash_closings WHERE id='closing-a'").get() as any).outlet_id,"outlet-a");
   assert.equal((db.prepare("SELECT closing_id FROM cash_count_lines WHERE id='count-a'").get() as any).closing_id,"closing-a");
   assert.deepEqual(db.pragma("foreign_key_check"),[]);
   db.prepare("INSERT INTO daily_cash_closings(id,user_id,outlet_id,business_date,opening_float,expected_cash,actual_cash,variance,closed_by) VALUES(?,?,?,?,?,?,?,?,?)")
    .run("closing-b","owner","outlet-b","2026-12-11",0,200,200,0,"manager");
   assert.throws(()=>db.prepare("INSERT INTO daily_cash_closings(id,user_id,outlet_id,business_date,opening_float,expected_cash,actual_cash,variance,closed_by) VALUES(?,?,?,?,?,?,?,?,?)")
    .run("closing-a2","owner","outlet-a","2026-12-11",0,100,100,0,"manager"));
   db.prepare("INSERT INTO sales_reconciliations(id,user_id,outlet_id,business_date,channel,method,system_amount,actual_amount,variance,recorded_by) VALUES(?,?,?,?,?,?,?,?,?,?)")
    .run("recon-b","owner","outlet-b","2026-12-11","dine-in","cash",200,200,0,"manager");
   assert.throws(()=>db.prepare("INSERT INTO sales_reconciliations(id,user_id,outlet_id,business_date,channel,method,system_amount,actual_amount,variance,recorded_by) VALUES(?,?,?,?,?,?,?,?,?,?)")
    .run("recon-a2","owner","outlet-a","2026-12-11","dine-in","cash",100,100,0,"manager"));
   migrateOutletScopedFinanceConstraints(db);
   assert.equal((db.prepare("SELECT COUNT(*) n FROM daily_cash_closings").get() as any).n,2);
   assert.equal((db.prepare("SELECT COUNT(*) n FROM sales_reconciliations").get() as any).n,2);
  }finally{db.close();}
 });
});
