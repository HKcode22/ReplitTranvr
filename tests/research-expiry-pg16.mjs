// Authentic installed Phase7 SQL, disposable LOCAL fixture only.
import assert from "node:assert/strict";
import pg from "pg";
import {runP7ExpiryOnce} from "../server/collection/research-expiry.mjs";
if(process.env.GITHUB_ACTIONS!=="true"||process.env.PGPASSWORD!=="uv022_disposable_fixture_only"||process.env.DATABASE_URL||process.env.AERODATABOX_API_KEY||process.env.RAPIDAPI_KEY)throw Error("DISPOSABLE_RESEARCH_EXPIRY_ONLY");
const config={host:"127.0.0.1",port:5432,database:"neondb",ssl:false,max:1};
const db=new pg.Client({...config,user:"postgres",password:process.env.PGPASSWORD});
const reader=new pg.Pool({...config,user:"phase7_expiry_reader_prod20261120",password:"uv022_expiry_fixture_only"}),writer=new pg.Pool({...config,user:"phase7_expiry_writer_prod20261120",password:"uv022_expiry_fixture_only"});
try{
 await db.connect();
 const version=(await db.query("SELECT current_database() db,current_setting('server_version_num')::int ver")).rows[0];assert.equal(version.db,"neondb");assert.equal(Math.floor(version.ver/10000),16);
 // Expire one previously committed derived bundle in this local fixture.
 // This is not an operational deadline change or production command.
 const q=await db.query("UPDATE phase7_private.derived_release_bundle_v39 SET created_at_utc=clock_timestamp()-interval '2 hours',research_expiry_utc=clock_timestamp()-interval '1 hour' WHERE packet_id=(SELECT packet_id FROM phase7_private.derived_release_bundle_v39 ORDER BY packet_id LIMIT 1)");assert.equal(q.rowCount,1);
 const v=await runP7ExpiryOnce(reader,undefined,"VERIFY_ONLY");assert.ok(v.after.dueBundles>=1);assert.equal(v.deletedBundles,0);assert.ok(v.initialHardOverdue>=1);assert.equal(v.deadlineEvidenceHold,true);
 const r=await runP7ExpiryOnce(reader,writer,"APPLY_DUE_ONLY",{limit:1,maxBatches:8});
 assert.equal(r.status,"P7_EXPIRY_DUE_ONLY_INDEPENDENT_READBACK");assert.ok(r.deletedBundles>=1);assert.equal(r.after.dueBundles,0);assert.equal(r.after.dueFragments,0);assert.equal(r.after.dueLinks,0);
 assert.ok(r.initialHardOverdue>=1);assert.equal(r.hardOverdue,0);assert.equal(r.deadlineEvidenceHold,true);
 assert.ok((await db.query("SELECT count(*)::int n FROM phase7_private.derived_release_bundle_v39 WHERE research_expiry_utc>clock_timestamp()")).rows[0].n>0);
 console.log("UV022_AUTHENTIC_RESEARCH_EXPIRY_DUE_ONLY_INDEPENDENT_READBACK_PASS");
}finally{await Promise.allSettled([db.end(),reader.end(),writer.end()])}
