import test from "node:test";
import assert from "node:assert/strict";
import {summarizeUv022CiRuns,summarizeUv022CiJobs,fetchUv022CiRunsOnce,fetchUv022CiJobsOnce} from "../scripts/uv022-ci-audit.mjs";
const a="a".repeat(40),b="b".repeat(40),branch="phase6b/uv022-clean-restart";
const run=(id,sha,status,conclusion,name="UV022 offline regression")=>({
 id,head_sha:sha,head_branch:branch,name,status,conclusion});
test("S011: old queued, cancelled and failed runs are not latest-head code failures",()=>{
 const x=summarizeUv022CiRuns([run(1,a,"queued",null),
  run(2,b,"completed","failure"),run(3,b,"completed","cancelled"),
  run(4,b,"queued",null),{...run(5,a,"completed","failure"),head_branch:"main"}],{headSha:a});
 assert.equal(x.status,"EXACT_HEAD_PENDING_OR_PARTIAL");
 assert.equal(x.current[0].runId,1);
 assert.deepEqual(x.stale,{pending:1,cancelled:1,failures:1,successes:0});
 assert.equal(x.runnerCapacityVerifiedHere,false);
});
test("C009: a genuine exact-head failure is not hidden by a queued peer",()=>{
 const x=summarizeUv022CiRuns([run(1,a,"completed","failure"),
  run(2,a,"queued",null,"UV022 focused offline CI")],{headSha:a});
 assert.equal(x.status,"EXACT_HEAD_FAILED");
 assert.equal(summarizeUv022CiRuns([run(3,a,"completed","success")],
  {headSha:a}).status,"EXACT_HEAD_JOBS_UNVERIFIED");
 assert.equal(summarizeUv022CiRuns([],{headSha:a}).status,"EXACT_HEAD_RUN_UNOBSERVED");
 // Focused tests do not run complete-main or the authentic PG16 contract.
 assert.equal(summarizeUv022CiRuns([run(4,a,"completed","success",
  "UV022 focused offline CI")],{headSha:a}).status,
  "EXACT_HEAD_PENDING_OR_PARTIAL");
 assert.equal(summarizeUv022CiRuns([run(5,a,"completed","success"),
  run(6,a,"completed","success","UV022 focused offline CI")],{headSha:a}).status,
  "EXACT_HEAD_JOBS_UNVERIFIED");
});
test("C009: invalid statuses, run IDs and incomplete receipts are rejected",()=>{
 for(const r of [run(-1,a,"completed","success"),run(2,a,"queued","failure"),
  run(3,a,"completed",null)])
  assert.throws(()=>summarizeUv022CiRuns([r],{headSha:a}),/UV022_CI_AUDIT/);
});
test("C009: one direct read-only GitHub GET, token never appears in result",async()=>{
 let calls=0;
 const x=await fetchUv022CiRunsOnce({token:"read-only-token",
  fetchImpl:async(url,opts)=>{calls++;assert.match(url,/^https:\/\/api\.github\.com\//);
   assert.equal(opts.method,"GET");assert.equal(opts.redirect,"error");
   assert.equal(opts.headers.authorization,"Bearer read-only-token");
   return {status:200,json:async()=>({workflow_runs:[run(1,a,"queued",null)]})};
  }});
 assert.equal(calls,1);
 assert.equal(summarizeUv022CiRuns(x,{headSha:a}).current.length,1);
});

test("S009/S011: same-SHA older failed and cancelled runs remain history but cannot veto a newer all-three-job success",()=>{
 const x=summarizeUv022CiRuns([
  run(10,a,"completed","failure"),
  run(11,a,"completed","cancelled"),
  run(12,a,"completed","success"),
  run(13,a,"completed","success","UV022 focused offline CI")
 ],{headSha:a});
 assert.equal(x.status,"EXACT_HEAD_JOBS_UNVERIFIED");
 assert.equal(x.supersededCurrentRunCount,2);
 assert.deepEqual(x.newestCurrent.map(y=>[y.runId,y.conclusion]),[
  [12,"success"],[13,"success"]]);
 assert.equal(x.current.length,4,"failed histories are still inspectable");
 assert.equal(x.scientificAcceptance,false);
 assert.equal(x.paidGo,false);
});
test("S011: later exact-head regression failure overrides previous green for that same workflow",()=>{
 const failed=summarizeUv022CiRuns([run(20,a,"completed","success"),
  run(21,a,"completed","failure")],{headSha:a});
 assert.equal(failed.status,"EXACT_HEAD_FAILED");
 assert.deepEqual(failed.newestCurrent.map(x=>x.runId),[21]);
 assert.equal(failed.supersededCurrentRunCount,1);
 const pending=summarizeUv022CiRuns([run(22,a,"completed","success"),
  run(23,a,"in_progress",null)],{headSha:a});
 assert.equal(pending.status,"EXACT_HEAD_PENDING_OR_PARTIAL");
 assert.equal(pending.newestCurrent[0].runId,23);
 const diagnostic=summarizeUv022CiRuns([run(30,a,"completed","success"),
  run(31,a,"completed","failure","UV022 focused offline CI")],{headSha:a});
 assert.equal(diagnostic.status,"EXACT_HEAD_FAILED",
  "a latest diagnostic failure remains visible, not hidden behind primary green");
});


const jobNames=["regression","pg16-disposable","pg16-authentic-sql-contracts","complete-main-offline","pg16-day-publication"];
const jobSet=(runId=12,headSha=a)=>({total_count:4,jobs:jobNames.map((name,i)=>({
 id:100+i,run_id:runId,head_sha:headSha,name,status:"completed",conclusion:"success"
}))});
test("C009/S011: exact workflow success requires all four actual job receipts",()=>{
 const runs=[run(12,a,"completed","success")],jobs=jobSet();
 const x=summarizeUv022CiRuns(runs,{headSha:a,jobEvidence:jobs});
 assert.equal(x.status,"EXACT_HEAD_ALL_OBSERVED_SUCCESS");
 assert.equal(x.jobEvidence.complete,true);assert.equal(x.jobEvidence.jobs.length,5);
 assert.match(x.jobEvidence.jobs[0].url,/runs\/12\/job\/100$/);
 for(const change of [
  j=>j.jobs.pop(),j=>j.jobs[0].head_sha=b,j=>j.jobs[0].run_id=13,
  j=>j.jobs[0].conclusion="skipped",j=>j.jobs[0].name=j.jobs[1].name
 ]){
  const copy=structuredClone(jobs);change(copy);
  assert.equal(summarizeUv022CiRuns(runs,{headSha:a,jobEvidence:copy}).status,"EXACT_HEAD_JOBS_UNVERIFIED");
 }
 const failed=structuredClone(jobs);failed.jobs[1].conclusion="failure";
 assert.equal(summarizeUv022CiRuns(runs,{headSha:a,jobEvidence:failed}).status,"EXACT_HEAD_FAILED");
 assert.equal(summarizeUv022CiJobs(jobs,{headSha:b,runId:12}),null);
});
test("C009: job retrieval is an exact read-only run request",async()=>{
 let url,opts;
 const result=await fetchUv022CiJobsOnce(12,{token:"read-only-token",fetchImpl:async(u,o)=>{
  url=u;opts=o;return {status:200,json:async()=>jobSet()};
 }});
 assert.match(url,/actions\/runs\/12\/jobs\?per_page=100$/);
 assert.equal(opts.method,"GET");assert.equal(opts.redirect,"error");
 assert.equal(result.jobs.length,5);
 await assert.rejects(()=>fetchUv022CiJobsOnce(-1),/JOB_SCOPE/);
});
