import {test} from "node:test";
import assert from "node:assert/strict";
import {performance} from "node:perf_hooks";
import {runP7ExpiryOnce} from "../server/collection/research-expiry.mjs";
const readerRole="phase7_expiry_reader_prod20261120",writerRole="phase7_expiry_writer_prod20261120";
const fixture=({backlog=3,links=0,unknown=false,rollbackUnknown=false,publicGrant=false,clockRegression=false,abortOnCommit=false,zeroLinkSweepOnce=false,overclaimResearchDeletion=false,noProgressResearch=false}={})=>{
 const controller=new AbortController();let due=backlog,dueLinks=links,commits=0,sweeps=0,reads=0,writerOpens=0,rollbackAttempts=0,skipFirstLinkSweep=zeroLinkSweepOnce;
 const pool=read=>({connect:async()=>{
  if(!read)writerOpens++;
  return {release(){},query:async(sql,args)=>{
   if(sql.startsWith("SELECT current_user"))return {rowCount:1,rows:[{actor:read?readerRole:writerRole,login:read?readerRole:writerRole,db:"neondb",ver:160000,ro:read?"on":"off",replica:false,rolcanlogin:true,rolinherit:false,rolsuper:false,rolcreatedb:false,rolcreaterole:false,rolbypassrls:false,rolreplication:false,member:false,can_use:true,can_create:false,direct:false}]};
   if(sql.startsWith("SELECT x.sig"))return {rowCount:4,rows:args[0].map((sig,i)=>({sig,ok:read?i<2:i>=2,public_execute:publicGrant&&i===0,definer:true}))};
   if(sql.startsWith("SELECT phase7_private.pre_link_expiry_status")){
    reads++;const at=new Date(Date.UTC(2026,11,16,0,0,clockRegression?-reads:reads)).toISOString(),base={observedAtUtc:at,providerCalls:0,databaseWrites:0,phase6PaidGo:false};
    return {rowCount:1,rows:[{links:{...base,schema:"v39.phase7.pre-link-expiry-status.v1",liveLinks:0,dueLinks,dueNextHour:0},research:{...base,schema:"v39.phase7.research-expiry-status.v1",dueLinks,dueBundles:due,dueFragments:0,liveLinksOnDueFragments:0}}]};
   }
   if(sql.startsWith("SELECT phase7_private.sweep_due_pre_links")){sweeps++;const n=skipFirstLinkSweep?0:Math.min(dueLinks,args[0]);skipFirstLinkSweep=false;dueLinks-=n;return {rowCount:1,rows:[{n}]}}
   if(sql.startsWith("SELECT * FROM phase7_private.sweep_due_research")){
    const n=noProgressResearch?0:Math.min(due,args[0]),actuallyDeleted=overclaimResearchDeletion?Math.max(0,n-1):n;
    due-=actuallyDeleted;
    return {rowCount:1,rows:[{bundle_rows:n,fragment_rows:0}]};
   }
   if(sql==="COMMIT"){commits++;if(abortOnCommit)controller.abort();if(unknown)throw Error("unknown")}
   if(sql==="ROLLBACK"){rollbackAttempts++;if(rollbackUnknown)throw Error("fixture lost read-only ROLLBACK ACK")}
   return {rowCount:0,rows:[]};
  }};
 }});
 return {reader:pool(true),writer:pool(false),controller,counts:()=>({commits,sweeps,reads,writerOpens}),rollbackAttempts:()=>rollbackAttempts};
};
test("F015/S040: research expiry reuses due-only SQL, independent readback for each bounded commit",async()=>{
 const f=fixture();const r=await runP7ExpiryOnce(f.reader,f.writer,"APPLY_DUE_ONLY",{limit:2});
 assert.equal(r.status,"P7_EXPIRY_DUE_ONLY_INDEPENDENT_READBACK");assert.equal(r.deletedBundles,3);assert.equal(r.after.dueBundles,0);
 assert.equal(r.initialHardOverdue,3);assert.equal(r.hardOverdue,0);assert.equal(r.deadlineEvidenceHold,true);
 assert.deepEqual(f.counts(),{commits:2,sweeps:0,reads:3,writerOpens:3});
});
test("research verify-only never opens writer; empty apply authenticates writer",async()=>{
 const f=fixture({backlog:0});const v=await runP7ExpiryOnce(f.reader,undefined,"VERIFY_ONLY");assert.equal(v.status,"P7_EXPIRY_VERIFY_ONLY_NO_GO");assert.equal(v.initialHardOverdue,0);assert.equal(v.hardOverdue,0);assert.equal(v.deadlineEvidenceHold,false);assert.equal(f.counts().writerOpens,0);
 await runP7ExpiryOnce(f.reader,f.writer,"APPLY_DUE_ONLY");assert.equal(f.counts().writerOpens,1);assert.equal(f.counts().sweeps,0);
});
test("unknown commit, public grant, regressed clock and invalid bounds never retry",async()=>{
 for(const cfg of [{unknown:true},{publicGrant:true},{clockRegression:true}]){
  const f=fixture(cfg);await assert.rejects(runP7ExpiryOnce(f.reader,f.writer,"APPLY_DUE_ONLY",{limit:1}));assert.ok(f.counts().sweeps<=1);
 }
 const f=fixture();await assert.rejects(runP7ExpiryOnce(f.reader,f.writer,"APPLY_DUE_ONLY",{limit:1001}));assert.equal(f.counts().writerOpens,0);
});
test("owner cancellation after commit still reads back the acknowledged batch and preserves backlog",async()=>{
 const f=fixture({abortOnCommit:true});const r=await runP7ExpiryOnce(f.reader,f.writer,"APPLY_DUE_ONLY",{signal:f.controller.signal,limit:1});
 assert.equal(r.status,"P7_EXPIRY_BACKLOG_HOLD");assert.equal(r.deletedBundles,1);assert.equal(r.after.dueBundles,2);assert.equal(r.initialHardOverdue,3);assert.equal(r.hardOverdue,2);assert.equal(r.deadlineEvidenceHold,true);assert.deepEqual(f.counts(),{commits:1,sweeps:0,reads:2,writerOpens:2});
});

test("F015/S040: verify-only preserves the observed expiry deadline concern without deleting",async()=>{
 const f=fixture({backlog:2});const r=await runP7ExpiryOnce(f.reader,undefined,"VERIFY_ONLY");
 assert.equal(r.initialHardOverdue,2);assert.equal(r.hardOverdue,2);assert.equal(r.deadlineEvidenceHold,true);assert.equal(r.deletedBundles,0);assert.equal(f.counts().writerOpens,0);
});

test("F015/S040: shared Phase7 batch budget fairly advances due links and research without rollback",async()=>{
 const f=fixture({backlog:3,links:3});
 const r=await runP7ExpiryOnce(f.reader,f.writer,"APPLY_DUE_ONLY",{limit:2,maxBatches:6});
 assert.equal(r.status,"P7_EXPIRY_DUE_ONLY_INDEPENDENT_READBACK");
 assert.equal(r.deletedLinks,3);assert.equal(r.deletedBundles,3);
 assert.equal(r.initialHardOverdue,6);assert.equal(r.hardOverdue,0);
 assert.equal(r.deadlineEvidenceHold,true,"late cleanup must retain its deadline incident");
 assert.deepEqual(f.counts(),{commits:3,sweeps:3,reads:4,writerOpens:4});
});
test("F015/S040: one-slot mixed expiry alternates peers rather than indefinitely starving a lane",async()=>{
 const f=fixture({backlog:2,links:2});
 const r=await runP7ExpiryOnce(f.reader,f.writer,"APPLY_DUE_ONLY",{limit:1,maxBatches:6});
 assert.equal(r.status,"P7_EXPIRY_DUE_ONLY_INDEPENDENT_READBACK");
 assert.equal(r.deletedLinks,2);assert.equal(r.deletedBundles,2);
 assert.equal(r.after.dueLinks,0);assert.equal(r.after.dueBundles,0);
 assert.deepEqual(f.counts(),{commits:4,sweeps:2,reads:5,writerOpens:5});
});

test("F015/S040: stale zero-delete link census cannot starve still-due research peer",async()=>{
 const f=fixture({backlog:1,links:1,zeroLinkSweepOnce:true});
 // First bounded expiry sweep sees one stale link and deletes nothing.
 // The other due category MUST still be visited within this same wake.
 const r=await runP7ExpiryOnce(f.reader,f.writer,"APPLY_DUE_ONLY",{limit:1,maxBatches:4});
 assert.equal(r.status,"P7_EXPIRY_DUE_ONLY_INDEPENDENT_READBACK");
 assert.equal(r.deletedLinks,1);assert.equal(r.deletedBundles,1);
 assert.equal(r.after.dueLinks,0);assert.equal(r.after.dueBundles,0);
 assert.equal(r.initialHardOverdue,2);assert.equal(r.hardOverdue,0);
 assert.equal(r.deadlineEvidenceHold,true);
 assert.deepEqual(f.counts(),{commits:3,sweeps:2,reads:4,writerOpens:4});
});

test("F015/S040: a lost read-only ROLLBACK acknowledgement is terminal, never a second ROLLBACK",async()=>{
 const f=fixture({rollbackUnknown:true});
 await assert.rejects(runP7ExpiryOnce(f.reader,undefined,"VERIFY_ONLY"),/fixture lost read-only ROLLBACK ACK/);
 assert.equal(f.rollbackAttempts(),1,"uncertain ROLLBACK must not be reissued");
 assert.deepEqual(f.counts(),{commits:0,sweeps:0,reads:1,writerOpens:0});
});

test("F015/S040/F048: Phase7 reported deletes require independent corresponding due-count decrease",async()=>{
 const f=fixture({backlog:3,overclaimResearchDeletion:true});
 await assert.rejects(runP7ExpiryOnce(f.reader,f.writer,"APPLY_DUE_ONLY",
  {limit:2,maxBatches:4}),/READBACK_DELETION_COUNT_UNVERIFIED/);
 assert.equal(f.counts().commits,1,"one already committed sweep must never be replayed after contradictory readback");
 assert.equal(f.counts().reads,2,"one pre-sweep and one independent post-sweep census");
 assert.equal(f.counts().writerOpens,2,"preflight plus one bounded write, no retry");
});

test("F015/S040/W067: two unchanged zero-delete censuses hold backlog without eight wasteful commits",async()=>{
 const f=fixture({backlog:3,noProgressResearch:true});
 const result=await runP7ExpiryOnce(f.reader,f.writer,"APPLY_DUE_ONLY",
  {limit:2,maxBatches:8});
 assert.equal(result.status,"P7_EXPIRY_BACKLOG_HOLD");
 assert.equal(result.deletedBundles,0);
 assert.equal(result.after.dueBundles,3);
 assert.equal(result.initialHardOverdue,3);
 assert.equal(result.deadlineEvidenceHold,true);
 assert.deepEqual(f.counts(),{commits:2,sweeps:0,reads:3,writerOpens:3});
});

test("G16: real elapsedMs and softBudgetExceeded are reported, not enforced, on both branches",async()=>{
 const f=fixture({backlog:0});
 const v=await runP7ExpiryOnce(f.reader,undefined,"VERIFY_ONLY");
 assert.ok(Number.isSafeInteger(v.elapsedMs)&&v.elapsedMs>=0);
 assert.equal(v.softBudgetExceeded,false);
 const f2=fixture({backlog:2});
 const r=await runP7ExpiryOnce(f2.reader,f2.writer,"APPLY_DUE_ONLY",{limit:2,maxBatches:4});
 assert.ok(Number.isSafeInteger(r.elapsedMs)&&r.elapsedMs>=0);
 assert.equal(r.softBudgetExceeded,false);
});

test("G16: softBudgetExceeded flips true past the 150s mark without changing the 180s hard stop",async()=>{
 const real=performance.now;let calls=0;
 // started reads call 1 (t=0); the VERIFY_ONLY elapsed read is call 2
 // (t=151000ms later). Every other caller in this run keeps the real clock.
 performance.now=()=>{calls++;return calls===1?0:calls===2?151000:real.call(performance)};
 try{
  const f=fixture({backlog:0});
  const v=await runP7ExpiryOnce(f.reader,undefined,"VERIFY_ONLY");
  assert.equal(v.softBudgetExceeded,true);
  assert.ok(v.elapsedMs>150000&&v.elapsedMs<180000,"soft mark is advisory only; it must not itself stop work");
 }finally{performance.now=real;}
});
