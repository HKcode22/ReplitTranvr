import test from "node:test";
import assert from "node:assert/strict";
import {JOBS,run,describeJob,expiryNumber} from "../scripts/uv022-owner-cron-lease.mjs";

const UNTIL="2027-01-17T08:00:00.000Z";
const SECRET="Bearer github_pat_"+"s".repeat(40);
const job=(x,extra={})=>({jobId:x.jobId,title:x.title,enabled:true,requestMethod:1,saveResponses:true,requestTimeout:30,
  redirectSuccess:false,nextExecution:1,schedule:{timezone:"UTC",expiresAt:20261230080000,minutes:[4]},
  notification:{onFailure:true,onFailureCount:1,onSuccess:true,onDisable:true,mode:1},
  extendedData:{headers:{Authorization:SECRET,Accept:"a","Content-Type":"b","X-GitHub-Api-Version":"c"},body:"{}"},...extra});

function cron(jobs,{corrupt=false}={}){
  const patches=[];
  return {patches,request:async(method,path,body)=>{
    const j=jobs.find(x=>path==="/jobs/"+x.jobId);
    if(method==="PATCH"){patches.push(body);j.schedule=body.job.schedule;j.nextExecution++;if(corrupt)j.enabled=false;return {};}
    return {jobDetails:structuredClone(j)};
  }};
}

test("the report writes nothing and never carries the credential",async()=>{
  const c=cron(JOBS.map(x=>job(x))),out=[];
  const r=await run({request:c.request,until:UNTIL,apply:false,emit:x=>out.push(x)});
  assert.equal(r.status,"REPORT_ONLY_NOTHING_WRITTEN");
  assert.equal(c.patches.length,0);
  assert.equal(JSON.stringify(out).includes("github_pat_"),false);
  assert.deepEqual(out[0].unexpected,[]);
});

test("apply changes only the expiry and reads it back",async()=>{
  const c=cron(JOBS.map(x=>job(x)));
  const r=await run({request:c.request,until:UNTIL,apply:true,emit:()=>{}});
  assert.equal(r.status,"BOTH_CRON_JOBS_EXTENDED_AND_READ_BACK");
  assert.equal(c.patches.length,2);
  assert.deepEqual(Object.keys(c.patches[0].job),["schedule"]);
  assert.equal(c.patches[0].job.schedule.expiresAt,expiryNumber(UNTIL));
});

test("a drifted setting is named",()=>{
  const d=describeJob(job(JOBS[0],{notification:{onFailure:true,onFailureCount:1,onDisable:true}}));
  assert.deepEqual(d.unexpected,["notification.onSuccess=undefined","notification.mode=undefined"]);
});

test("refuses a shorter date, a switched-off job, a different job, or a changed read-back",async()=>{
  const go=(jobs,until=UNTIL,opts)=>run({request:cron(jobs,opts).request,until,apply:true,emit:()=>{}});
  await assert.rejects(go(JOBS.map(x=>job(x)),"2026-12-28T00:00:00.000Z"),/WOULD_SHORTEN/);
  await assert.rejects(go(JOBS.map(x=>job(x,{enabled:false}))),/SWITCHED_OFF/);
  await assert.rejects(go(JOBS.map(x=>job(x,{title:"other"}))),/NOT_THE_EXPECTED_JOB/);
  await assert.rejects(go(JOBS.map(x=>job(x)),UNTIL,{corrupt:true}),/READ_BACK_DIFFERS/);
});
