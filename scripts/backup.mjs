import fs from "node:fs";
import path from "node:path";
import Database from "better-sqlite3";
const src=path.resolve(process.env.DATABASE_PATH||"./storage/foodops.sqlite");
if(!fs.existsSync(src)){console.error("Database missing:",src);process.exit(1)}
const dir=path.resolve("./storage/backups");fs.mkdirSync(dir,{recursive:true});
const dest=path.join(dir,`foodops-${new Date().toISOString().replace(/[:.]/g,"-")}.sqlite`);
const db=new Database(src,{readonly:true});
await db.backup(dest);db.close();console.log("Backup created:",dest);
