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
 // In a disposable PG16 fixture, reproduce mixed due work across BOTH
 // existing installed Phase7 sweep functions. No original or live rights
 // clock is changed in production; other retained bundles stay untouched.
 const q=await db.query("UPDATE phase7_private.derived_release_bundle_v39 SET created_at_utc=clock_timestamp()-interval '2 hours',research_expiry_utc=clock_timestamp()-interval '1 hour' WHERE packet_id IN (SELECT packet_id FROM phase7_private.derived_release_bundle_v39 ORDER BY packet_id LIMIT 2)");
 assert.equal(q.rowCount,2,"two distinct committed research outputs required");
 const fragments=(await db.query("SELECT row_id FROM phase7_private.pre_fragment_v39 ORDER BY row_id LIMIT 2")).rows;
 assert.equal(fragments.length,2,"existing PG16 PRE storage should provide two independent source-link hosts");
 await db.query("INSERT INTO phase7_private.pre_source_link_v39(snapshot_id,row_id,expires_at_utc) VALUES (900001,$1,clock_timestamp()-interval '1 hour'),(900002,$2,clock_timestamp()+interval '1 hour')",[fragments[0].row_id,fragments[1].row_id]);
 // Real restricted PG16 reader: lose the terminal response only AFTER its
 // read-only transaction is rolled back. One attempt; no retry or writer.
 let lostAckRollbacks=0,lostAckReleases=0;
 const lostRollbackReader={connect:async()=>{
  const c=await reader.connect();
  return {release:discard=>{assert.equal(discard,true);lostAckReleases++;c.release(discard)},query:async(sql,args)=>{
   const result=await c.query(sql,args);
   if(sql==="ROLLBACK"){lostAckRollbacks++;throw Error("fixture lost restricted read-only rollback ACK")}
   return result;
  }};
 }};
 await assert.rejects(runP7ExpiryOnce(lostRollbackReader,undefined,"VERIFY_ONLY"),/fixture lost restricted read-only rollback ACK/);
 assert.equal(lostAckRollbacks,1);assert.equal(lostAckReleases,1);
 const v=await runP7ExpiryOnce(reader,undefined,"VERIFY_ONLY");
 assert.equal(v.after.dueBundles,2);assert.equal(v.after.dueLinks,1);assert.equal(v.after.liveLinks,1);
 assert.equal(v.deletedBundles,0);assert.equal(v.deletedLinks,0);assert.equal(v.initialHardOverdue,3);assert.equal(v.deadlineEvidenceHold,true);
 // With limit=2, each restricted transaction may remove at most one
 // due link plus one research output; independent readback is required
 // before another sweep. This used to overrun the combined budget.
 const r=await runP7ExpiryOnce(reader,writer,"APPLY_DUE_ONLY",{limit:2,maxBatches:8});
 assert.equal(r.status,"P7_EXPIRY_DUE_ONLY_INDEPENDENT_READBACK");assert.equal(r.deletedLinks,1);assert.equal(r.deletedBundles,2);
 assert.equal(r.after.dueBundles,0);assert.equal(r.after.dueFragments,0);assert.equal(r.after.dueLinks,0);assert.equal(r.after.liveLinks,1);
 assert.equal(r.initialHardOverdue,3);assert.equal(r.hardOverdue,0);assert.equal(r.deadlineEvidenceHold,true);
 assert.equal((await db.query("SELECT count(*)::int n FROM phase7_private.pre_source_link_v39")).rows[0].n,1,"unexpired source link must survive");
 assert.equal((await db.query("SELECT count(*)::int n FROM phase7_private.pre_fragment_v39")).rows[0].n,2,"unexpired derived PRE fragments must survive");
 assert.ok((await db.query("SELECT count(*)::int n FROM phase7_private.derived_release_bundle_v39 WHERE research_expiry_utc>clock_timestamp()")).rows[0].n>0);
 console.log("UV022_AUTHENTIC_PG16_MIXED_LINK_AND_RESEARCH_EXPIRY_BOUNDED_READBACK_PASS");
}finally{await Promise.allSettled([db.end(),reader.end(),writer.end()])}
