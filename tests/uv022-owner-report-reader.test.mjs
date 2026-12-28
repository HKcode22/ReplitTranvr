// The owner runs this by hand on a fresh clone, so it must start with plain node.
import assert from "node:assert/strict";
import {execFileSync,spawnSync} from "node:child_process";
import test from "node:test";
import {ownerDatabaseUrl} from "../scripts/uv022-owner-report-reader.mjs";

const script=new URL("../scripts/uv022-owner-report-reader.mjs",import.meta.url).pathname;

test("plain node prints what would be granted, with no database and no write",()=>{
 const out=execFileSync(process.execPath,[script],{env:{PATH:process.env.PATH}}).toString("utf8");
 assert.match(out,/GRANT SELECT ON clean\.adb_phase6_authorization/);
 assert.doesNotMatch(out,/INSERT|UPDATE|DELETE/);
});

test("a missing or placeholder database address is named, before anything is touched",()=>{
 const run=spawnSync(process.execPath,[script,"--apply"],{env:{PATH:process.env.PATH,UV022_OWNER_DATABASE_URL:"PASTE_OWNER_DATABASE_URL"}});
 assert.equal(run.status,2);
 assert.equal(run.stderr.toString("utf8").trim(),"UV022_REPORT_READER_DATABASE_URL_MISSING");
 assert.throws(()=>ownerDatabaseUrl("postgresql://a:b@localhost/neondb?sslmode=require"),/NOT_TLS_NEONDB/);
 assert.equal(ownerDatabaseUrl("postgresql://a:b@x.neon.tech/neondb?sslmode=require").startsWith("postgresql:"),true);
});
