// Owner-run, on the owner's own computer: report on the two cron-job.org jobs
// that wake the clock relay, and move ONLY their expiry date later.
// The account key comes from the environment and is never printed; neither is
// the stored GitHub credential. Without --apply nothing is written.
import {pathToFileURL} from "node:url";

export const JOBS=Object.freeze([
  {jobId:8890475,title:"Travnr isolated primary expiry recovery"},
  {jobId:8890476,title:"Travnr isolated rolling root recovery"},
]);
const API="https://api.cron-job.org";

export function expiryNumber(utc){
  const ms=Date.parse(utc);
  if(!Number.isFinite(ms)||new Date(ms).toISOString()!==utc)throw new Error("EXPIRY_MUST_LOOK_LIKE_2027-01-17T08:00:00.000Z");
  return Number(utc.slice(0,19).replace(/[-:T]/g,""));
}

/** Plain facts about one stored job. No credential value leaves this function. */
export function describeJob(job){
  const headers=job?.extendedData?.headers??{};
  const auth=Object.entries(headers).find(([k])=>k.toLowerCase()==="authorization")?.[1];
  const n=job?.notification??{};
  const unexpected=[];
  const expect=(name,actual,wanted)=>{if(actual!==wanted)unexpected.push(name+"="+JSON.stringify(actual));};
  expect("requestMethod",job?.requestMethod,1);
  expect("saveResponses",job?.saveResponses,true);
  expect("requestTimeout",job?.requestTimeout,30);
  expect("redirectSuccess",job?.redirectSuccess,false);
  expect("notification.onFailure",n.onFailure,true);
  expect("notification.onFailureCount",n.onFailureCount,1);
  expect("notification.onSuccess",n.onSuccess,true);
  expect("notification.onDisable",n.onDisable,true);
  expect("notification.mode",n.mode,1);
  expect("headerCount",Object.keys(headers).length,4);
  expect("credentialShapeOk",/^Bearer github_pat_[A-Za-z0-9_]{25,}$/.test(auth??""),true);
  return {jobId:job?.jobId,title:job?.title,enabled:job?.enabled,expiresAt:job?.schedule?.expiresAt,unexpected};
}

// Fields cron-job.org changes by itself between two reads.
const stored=job=>JSON.stringify({...job,lastStatus:0,lastDuration:0,lastExecution:0,nextExecution:0,
  schedule:{...job?.schedule,expiresAt:0}});

export async function run({request,until,apply,emit}){
  const wanted=expiryNumber(until),rows=[];
  for(const want of JOBS){
    const job=(await request("GET","/jobs/"+want.jobId)).jobDetails;
    if(job?.jobId!==want.jobId||job.title!==want.title)throw new Error("NOT_THE_EXPECTED_JOB_"+want.jobId);
    emit({step:"FOUND",...describeJob(job)});
    if(job.enabled!==true)throw new Error("JOB_IS_SWITCHED_OFF_"+want.jobId);
    if(wanted<job.schedule.expiresAt)throw new Error("WOULD_SHORTEN_THE_EXPIRY_"+want.jobId);
    rows.push(job);
  }
  if(!apply)return {status:"REPORT_ONLY_NOTHING_WRITTEN"};
  for(const before of rows){
    if(before.schedule.expiresAt!==wanted)
      await request("PATCH","/jobs/"+before.jobId,{job:{schedule:{...before.schedule,expiresAt:wanted}}});
    const after=(await request("GET","/jobs/"+before.jobId)).jobDetails;
    if(after?.schedule?.expiresAt!==wanted||stored(after)!==stored(before))throw new Error("READ_BACK_DIFFERS_"+before.jobId);
    emit({step:"VERIFIED",jobId:after.jobId,enabled:after.enabled,expiresAt:after.schedule.expiresAt});
  }
  return {status:"BOTH_CRON_JOBS_EXTENDED_AND_READ_BACK",until};
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const key=process.env.CRONJOB_API_KEY??"";
  const until=process.argv.find(a=>a.startsWith("--until="))?.slice(8)??"";
  const request=async(method,path,body)=>{
    const r=await fetch(API+path,{method,headers:{Authorization:"Bearer "+key,"Content-Type":"application/json"},
      redirect:"error",signal:AbortSignal.timeout(15000),...(body?{body:JSON.stringify(body)}:{})});
    if(!r.ok)throw new Error("CRON_HTTP_"+r.status);
    await new Promise(done=>setTimeout(done,1100));
    return r.json();
  };
  try{
    if(key.length<16)throw new Error("SET_CRONJOB_API_KEY_FIRST");
    console.log(JSON.stringify(await run({request,until,apply:process.argv.includes("--apply"),
      emit:x=>console.log(JSON.stringify(x))})));
  }catch(e){
    console.error("STOPPED: "+(/^[A-Z0-9_.:-]+$/.test(e?.message??"")?e.message:"UNEXPECTED_ERROR"));
    process.exitCode=2;
  }
}
