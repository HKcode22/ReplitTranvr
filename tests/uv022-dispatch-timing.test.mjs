import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {loadDispatchTiming,plannedRequestTimes,collectionActive} from "../scripts/uv022-dispatch-timing.mjs";
import {runSession} from "../scripts/uv022-session-loop.mjs";
import {chooseBoundedSourceChildren} from "../scripts/uv022-branch-source-batch.mjs";
import {signedSourceSelectionFromConfirm,summarizeSourceGroup} from "../scripts/uv022-branch-source-runtime.mjs";

// Past-failure class: work that is valid for minutes, checked by a clock
// that wakes about every ten minutes.
const times=plannedRequestTimes();
const missed=(leadSeconds,wakeMinutes,startDelaySeconds)=>{
 const sorted=[...new Set(times)].sort((a,b)=>a-b),step=wakeMinutes*60000;
 return sorted.filter(at=>{
  // A request is picked up by a wake that sees it inside the lead and still
  // has time to start a child before it closes (planned + 50 seconds).
  for(let w=Math.ceil((at-leadSeconds*1000-sorted[0])/step)*step+sorted[0];w<=at+50000;w+=step)
   if(w+startDelaySeconds*1000<=at+50000&&w>=at-leadSeconds*1000)return false;
  return true;
 }).length/sorted.length;
};
test("asking only for already-due requests would lose most of them; the configured lead loses none",t=>{
 if(!times.length)return t.skip("no committed cycle plan here");
 assert.ok(missed(0,10,180)>0.9);
 const lead=loadDispatchTiming().sourceLeadSeconds;
 for(const wake of [10,12,15,20])assert.equal(missed(lead,wake,240),0,"wake every "+wake+" minutes");
});
test("both source callers ask ahead by the configured lead and the job outlives the wait",t=>{
 for(const f of ["scripts/uv022-branch-source-runtime.mjs","scripts/uv022-branch-source-batch.mjs"])
  assert.doesNotMatch(readFileSync(f,"utf8"),/prearmLeadSeconds:0\b/);
 if(import.meta.url.includes("/.uv022-main/"))return t.skip("complete-main overlay: branch workflow not present");
 const w=readFileSync(".github/workflows/phase6-private-transport-two-login-readonly-manual.yml","utf8");
 const job=w.split("\n  protected-branch-signed-source-one-get:\n")[1];
 assert.ok(Number(job.match(/timeout-minutes: (\d+)/)[1])*60>=loadDispatchTiming().sourceLeadSeconds+600);
});
const d=c=>c.repeat(64),row=(c,at)=>({queryDigestSha256:d(c),runDayIndex:1,plannedStartMs:at,hardLatestMs:at+60000,state:"PREPARED"});
const due=rows=>({status:"SOURCE_DUE_SELECTION_READ_ONLY",selected:rows.length,providerCalls:0,databaseWrites:0,privateCandidates:rows});
test("requests of one instant share a child of at most four",()=>{
 const got=chooseBoundedSourceChildren(due([..."abcdef"].map(c=>row(c,1000)).concat(row("1",2000))));
 assert.deepEqual(got.map(x=>x.split(".").length),[4,2,1]);
 assert.equal(signedSourceSelectionFromConfirm("UV022_ONE_SIGNED_SOURCE_"+got[0]).kind,"group");
 for(const bad of [d("a")+"."+d("a"),d("a")+".",[..."abcde"].map(d).join(".")])
  assert.equal(signedSourceSelectionFromConfirm("UV022_ONE_SIGNED_SOURCE_"+bad),null);
});
test("a group is complete only when every member was verified",()=>{
 const ok={status:"fulfilled",value:{status:"ORIGINAL_BOUND",originalVerified:true}};
 assert.equal(summarizeSourceGroup([ok,ok]).originalVerified,true);
 const partly=summarizeSourceGroup([ok,{status:"rejected",reason:Error("secret")}]);
 assert.equal(partly.originalVerified,false);assert.equal(partly.verified,1);
 assert.doesNotMatch(JSON.stringify(partly),/secret/);
 const why=summarizeSourceGroup([ok,{status:"fulfilled",value:{status:"SOURCE_PREFLIGHT_UNAVAILABLE",reason:"SQL_53300"}},{status:"fulfilled",value:{status:"SOURCE_PREFLIGHT_UNAVAILABLE",reason:"password=secret"}}]);
 assert.deepEqual(why.memberReasons,["SQL_53300"]);assert.doesNotMatch(JSON.stringify(why),/secret/);
});
const clock=()=>{let t=0;return {now:()=>t,wait:async ms=>{t+=ms}}};
test("a session keeps watching while collecting, ticks once otherwise, and slows on repeated failure",async()=>{
 const timing={sessionSeconds:720,tickSeconds:30,maxConsecutiveFailures:5};
 assert.equal((await runSession({tick:()=>0,timing,active:true,...clock()})).ticks,24);
 assert.equal((await runSession({tick:()=>0,timing,active:false,...clock()})).ticks,1);
 const bad=await runSession({tick:()=>2,timing,active:true,...clock()});
 // 5 quick ticks, then one every two minutes to the end of the session.
 assert.deepEqual([bad.ticks,bad.failed,bad.exitCode],[9,9,2]);
 const at=clock(),seen=[];
 await runSession({tick:()=>(seen.push(at.now()),2),timing,active:true,...at});
 const gaps=seen.slice(1).map((x,i)=>x-seen[i]);
 assert(Math.max(...gaps)<180000,"a gap as long as the writing window loses records");
 // A session that only fails hands over soon after one wake interval.
 const long=clock();
 const only=await runSession({tick:()=>2,timing:{...timing,sessionSeconds:1800},active:true,...long});
 assert(only.ticks>5&&long.now()>=11*60000&&long.now()<=14*60000,String(long.now()));
 // Work that succeeds again goes back to the normal pace.
 let k=0;const back=await runSession({tick:()=>(++k<=5?2:0),timing,active:true,...clock()});
 assert.deepEqual([back.failed,back.ticks],[5,21]);
 let n=0;const one=await runSession({tick:()=>(++n===3?2:0),timing,active:true,...clock()});
 assert.deepEqual([one.ticks,one.failed,one.exitCode],[24,1,2]);
});
test("collecting means a planned request within the last day or the next hour",()=>{
 assert.equal(collectionActive(0,[3600000]),true);
 assert.equal(collectionActive(90000000,[0]),false);
});
test("a held signed shard is named by a fixed code in the worker's report",async()=>{
 const {mergeRosterReconciliationCodes,validatedRosterReconciliationCodes}=await import("../server/collection/receipt.mjs");
 const codes=mergeRosterReconciliationCodes("",{heldShards:1,heldShardCodes:["SOURCE_PACKET_CLOCK","not a code: secret"]});
 assert.equal(codes,"HELD_SHARDS|SHARD_SOURCE_PACKET_CLOCK");
 assert.equal(validatedRosterReconciliationCodes(codes),codes);
 assert.equal(validatedRosterReconciliationCodes("SHARD_password=1"),undefined);
});
test("an unreadable feature count is reported, and losing four records in ten raises the alarm",async()=>{
 const {assessFeatureFill,yieldAlarmSettings}=await import("../scripts/uv022-collection-yield.mjs");
 const settings=yieldAlarmSettings(process.cwd());
 assert.deepEqual(assessFeatureFill(null,settings.features),[{problem:"FEATURES_UNREADABLE"}]);
 assert.deepEqual(assessFeatureFill(null,{}),[]);
 assert(14<24*settings.minimumShare.preserved,"the 14-of-24 seen on 2026-12-31 must alarm");
});

// The wake has been seen 30 minutes apart. A session must bridge that gap, and
// its job must outlive the session.
test("sessions bridge a slow wake and their jobs are not cut off",{skip:import.meta.url.includes("/.uv022-main/")},async()=>{
 const {readFileSync}=await import("node:fs");
 const seconds=loadDispatchTiming().sessionSeconds;
 assert.ok(seconds>=1800,String(seconds));
 const workflow=readFileSync(new URL("../.github/workflows/phase6-private-transport-two-login-readonly-manual.yml",import.meta.url),"utf8");
 const jobs=workflow.split(/\n(?=  [a-z0-9-]+:\n)/).filter(j=>j.includes("uv022-session-loop.mjs"));
 assert.equal(jobs.length,4);
 for(const job of jobs)assert.ok(Number(job.match(/timeout-minutes: (\d+)/)[1])*60>=seconds+600,job.slice(0,60));
});

test("overlong roster reasons retain bounded fixed evidence and explicit truncation",async()=>{
 const {mergeRosterReconciliationCodes:merge,validatedRosterReconciliationCodes:validate}=await import("../server/collection/receipt.mjs");
 const codes=Array.from({length:8},(_,i)=>String(i).padStart(2,"0")+"A".repeat(38));
 const prior=["CLAIMED_DAY_INDEX_UNAVAILABLE_NO_REPLAY","DAY_INDEX_EXPIRED_NO_REPLAY","DAY_INDEX_NOT_PUBLISHED","DAY_REVIEW_EXPIRED_NO_REPLAY","ROSTER_READ_UNAVAILABLE"].sort().join("|");
 const raw=[...codes.map(c=>"SHARD_"+c),"HELD_SHARDS","HELD_DOMAIN"].sort().join("|");
 assert.ok(raw.length>384);assert.equal(validate(raw),undefined);
 const result=merge(prior,{heldShards:8,heldDomains:["opaque"],rejected:1,conflictingMembers:1,unavailableDays:1,heldShardCodes:codes});
 assert.equal(validate(result),result);assert.ok(result.length<=384);
 for(const c of [...prior.split("|"),"HELD_SHARDS","HELD_DOMAIN","REJECTED_MEMBERS","CONFLICTING_MEMBERS","UNAVAILABLE_DAY","SHARD_CODES_TRUNCATED"])assert.ok(result.split("|").includes(c),c);
 assert.equal(merge(prior,{heldShards:8,heldDomains:["opaque"],rejected:1,conflictingMembers:1,unavailableDays:1,heldShardCodes:codes.slice().reverse()}),result);
 const next=merge(result,{heldShardCodes:codes.map(x=>x.replace(/A/g,"B"))});
 assert.equal(validate(next),next);assert.ok(next.split("|").includes("SHARD_CODES_TRUNCATED"));
 assert.equal(merge("",{}),"");
});
