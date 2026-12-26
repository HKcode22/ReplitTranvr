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
 // Earlier authentic PRE tests share this disposable database. Preserve
 // their existing live rows rather than treating this fixture as empty.
 const readLinks=async()=>(await db.query("SELECT snapshot_id::text,row_id::text,expires_at_utc::text,expires_at_utc>clock_timestamp() AS live FROM phase7_private.pre_source_link_v39 ORDER BY snapshot_id")).rows;
 const readFragments=async()=>(await db.query("SELECT row_id::text,packet_sha256,research_expiry_utc::text,research_expiry_utc>clock_timestamp() AS live FROM phase7_private.pre_fragment_v39 ORDER BY row_id")).rows;
 const priorLinks=await readLinks(),priorFragments=await readFragments();
 assert.ok(priorLinks.length>=1,"earlier authentic PRE contract must retain a live source link");
 const priorDueLinks=priorLinks.filter(x=>!x.live),priorLiveLinks=priorLinks.filter(x=>x.live);
 assert.ok(priorFragments.every(x=>x.live),"unexpected earlier due fragment in disposable fixture");
 // A PRE row may already have an authentic source link; the installed
 // table has a UNIQUE(row_id) invariant. Seed only previously unlinked
 // retained fragments, never repoint or overwrite a valid existing link.
 const linkedRowIds=new Set(priorLinks.map(x=>x.row_id));
 const fragments=priorFragments.filter(x=>!linkedRowIds.has(x.row_id)).slice(0,2);
 assert.equal(fragments.length,2,"existing PG16 PRE storage should provide two independent unlinked source-link hosts");
 await db.query("INSERT INTO phase7_private.pre_source_link_v39(snapshot_id,row_id,expires_at_utc) VALUES (900001,$1,clock_timestamp()-interval '1 hour'),(900002,$2,clock_timestamp()+interval '1 hour')",[fragments[0].row_id,fragments[1].row_id]);
 const seededLinks=await readLinks(),expectedLiveLinks=seededLinks.filter(x=>x.live),expectedDueLinks=seededLinks.filter(x=>!x.live);
 assert.equal(seededLinks.length,priorLinks.length+2);
 assert.equal(expectedLiveLinks.length,priorLiveLinks.length+1);
 assert.equal(expectedDueLinks.length,priorDueLinks.length+1);
 assert.deepEqual(expectedDueLinks.map(x=>x.snapshot_id).sort(),[...priorDueLinks.map(x=>x.snapshot_id),"900001"].sort());
 assert.deepEqual(expectedLiveLinks.filter(x=>x.snapshot_id!=="900002"),priorLiveLinks);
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
 assert.equal(v.after.dueBundles,2);assert.equal(v.after.dueLinks,expectedDueLinks.length);assert.equal(v.after.liveLinks,expectedLiveLinks.length);
 assert.equal(v.deletedBundles,0);assert.equal(v.deletedLinks,0);assert.equal(v.initialHardOverdue,2+expectedDueLinks.length);assert.equal(v.deadlineEvidenceHold,true);
 // G16: real elapsed wall-clock time against authentic PG16, not a mock
 // clock. A single-status read must stay far inside the 150s soft mark.
 assert.ok(Number.isSafeInteger(v.elapsedMs)&&v.elapsedMs>=0&&v.elapsedMs<150000,`expected real sub-soft-budget elapsedMs, got ${v.elapsedMs}`);
 assert.equal(v.softBudgetExceeded,false);
 // With limit=2, each restricted transaction may remove at most one
 // due link plus one research output; independent readback is required
 // before another sweep. This used to overrun the combined budget.
 const r=await runP7ExpiryOnce(reader,writer,"APPLY_DUE_ONLY",{limit:2,maxBatches:8});
 assert.equal(r.status,"P7_EXPIRY_DUE_ONLY_INDEPENDENT_READBACK");assert.equal(r.deletedLinks,expectedDueLinks.length);assert.equal(r.deletedBundles,2);
 assert.equal(r.after.dueBundles,0);assert.equal(r.after.dueFragments,0);assert.equal(r.after.dueLinks,0);assert.equal(r.after.liveLinks,expectedLiveLinks.length);
 assert.equal(r.initialHardOverdue,2+expectedDueLinks.length);assert.equal(r.hardOverdue,0);assert.equal(r.deadlineEvidenceHold,true);
 // G16: a real multi-batch sweep on authentic PG16, measured end to end.
 assert.ok(Number.isSafeInteger(r.elapsedMs)&&r.elapsedMs>=0&&r.elapsedMs<150000,`expected real sub-soft-budget elapsedMs, got ${r.elapsedMs}`);
 assert.equal(r.softBudgetExceeded,false);
 assert.deepEqual(await readLinks(),expectedLiveLinks,"all exact unexpired source links must survive; only the seeded due link may disappear");
 assert.deepEqual(await readFragments(),priorFragments,"all exact unexpired derived PRE fragments must survive");
 assert.ok((await db.query("SELECT count(*)::int n FROM phase7_private.derived_release_bundle_v39 WHERE research_expiry_utc>clock_timestamp()")).rows[0].n>0);
 console.log("UV022_AUTHENTIC_PG16_MIXED_LINK_AND_RESEARCH_EXPIRY_BOUNDED_READBACK_PASS");
}finally{await Promise.allSettled([db.end(),reader.end(),writer.end()])}
