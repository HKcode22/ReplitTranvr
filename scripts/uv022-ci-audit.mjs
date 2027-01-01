// One-shot, READ-ONLY GitHub CI triage for the current UV022 branch.
// No schedule, CI dispatch, cancel, production mutation, provider or payment.
import {RELEASE_BRANCH} from "./uv022-release-branch.mjs";
import {readFileSync} from "node:fs";
import {execFileSync} from "node:child_process";
import {pathToFileURL} from "node:url";
const branch=RELEASE_BRANCH,sha=/^[a-f0-9]{40}$/;
const names=new Set(["UV022 offline regression","UV022 focused offline CI"]);
const requiredJobs=Object.freeze(["regression","pg16-disposable","pg16-authentic-sql-contracts","complete-main-offline","pg16-day-publication"]);
const repoUrl="https://api.github.com/repos/HKcode22/ReplitTranvr/actions";
const states=new Set(["queued","pending","requested","waiting","in_progress","completed"]);
const conclusions=new Set(["success","failure","cancelled","skipped","timed_out","action_required","neutral",null]);
const deny=x=>{throw Error("UV022_CI_AUDIT_"+x)};
// A green workflow can contain skipped jobs. Only actual latest-attempt
// job receipts for this exact run and SHA establish the four offline results.
export function summarizeUv022CiJobs(input,{headSha,runId}={}){
 if(!sha.test(headSha??"")||!Number.isSafeInteger(runId)||runId<=0)deny("JOB_SCOPE");
 if(!input||!Array.isArray(input.jobs)||!Number.isSafeInteger(input.total_count)||
    input.total_count!==input.jobs.length||input.jobs.length>100)return null;
 const seen=new Set(),ids=new Set(),jobs=[];
 for(const j of input.jobs){
  if(!j||!Number.isSafeInteger(j.id)||j.id<=0||ids.has(j.id)||j.run_id!==runId||
     j.head_sha!==headSha||typeof j.name!=="string"||seen.has(j.name)||
     !states.has(j.status)||!conclusions.has(j.conclusion??null)||
     (j.status==="completed")!==(j.conclusion!==null&&j.conclusion!==undefined))return null;
  seen.add(j.name);ids.add(j.id);
  if(requiredJobs.includes(j.name))jobs.push(Object.freeze({name:j.name,id:j.id,
   status:j.status,conclusion:j.conclusion??null,
   url:"https://github.com/HKcode22/ReplitTranvr/actions/runs/"+runId+"/job/"+j.id}));
 }
 return Object.freeze({runId,headSha,complete:requiredJobs.every(n=>jobs.some(j=>j.name===n)),
  jobs:Object.freeze(jobs)});
}
export function summarizeUv022CiRuns(input,{headSha,jobEvidence}={}){
 if(!sha.test(headSha??""))deny("HEAD_SCOPE");
 const raw=Array.isArray(input)?input:input?.workflow_runs;
 if(!Array.isArray(raw)||raw.length>100)deny("RUNS_SCOPE");
 const runs=[];
 for(const x of raw){
  if(!x||typeof x!=="object"||Array.isArray(x))deny("RUN_SHAPE");
  if(x.head_branch!==branch||!names.has(x.name))continue;
  if(!Number.isSafeInteger(x.id)||x.id<=0||!sha.test(x.head_sha??"")||
   !states.has(x.status)||!conclusions.has(x.conclusion??null)||
   (x.status==="completed")!==(x.conclusion!==null&&x.conclusion!==undefined))deny("RUN_FIELDS");
  runs.push(Object.freeze({id:x.id,name:x.name,headSha:x.head_sha,
   status:x.status,conclusion:x.conclusion??null}));
 }
 const curr=runs.filter(x=>x.headSha===headSha),older=runs.filter(x=>x.headSha!==headSha);
 const failed=x=>["failure","timed_out","action_required"].includes(x.conclusion);
 // GitHub can rerun a failed or cancelled workflow at the SAME exact
 // commit. Such older run history must remain visible but must not veto
 // a newer complete successful run. Run IDs are increasing and never
 // derived from an arbitrary array order supplied by the REST response.
 const newest=new Map();
 for(const x of curr){
  const old=newest.get(x.name);
  if(!old||x.id>old.id)newest.set(x.name,x);
 }
 const currentHead=[...newest.values()].sort((a,b)=>a.id-b.id);
 // A focused diagnostic success is not proof that the four primary jobs
 // passed. Check the newest primary run and its actual job receipts.
 const primary=newest.get("UV022 offline regression");
 const workflowPass=primary?.status==="completed"&&primary.conclusion==="success"&&
  currentHead.every(x=>x.status==="completed"&&x.conclusion==="success");
 const jobs=workflowPass&&jobEvidence!==undefined?
  summarizeUv022CiJobs(jobEvidence,{headSha,runId:primary.id}):null;
 const jobFailed=jobs?.jobs.some(x=>failed(x));
 const allPass=workflowPass&&jobs?.complete&&
  jobs.jobs.every(x=>x.status==="completed"&&x.conclusion==="success");
 return Object.freeze({
  schema:"v39.uv022.readonly-ci-audit.v1",headSha,branch,
  status:currentHead.some(failed)||jobFailed?"EXACT_HEAD_FAILED":allPass?"EXACT_HEAD_ALL_OBSERVED_SUCCESS":
   workflowPass?"EXACT_HEAD_JOBS_UNVERIFIED":
   curr.length?"EXACT_HEAD_PENDING_OR_PARTIAL":"EXACT_HEAD_RUN_UNOBSERVED",
  jobEvidence:jobs,
  // Preserve every returned exact-head run for diagnostics; show the
  // authoritative newest result per workflow separately and count older
  // same-SHA runs instead of silently dropping them from the evidence.
  current:Object.freeze(curr.map(x=>Object.freeze({runId:x.id,name:x.name,
   status:x.status,conclusion:x.conclusion}))),
  newestCurrent:Object.freeze(currentHead.map(x=>Object.freeze({runId:x.id,name:x.name,
   status:x.status,conclusion:x.conclusion}))),
  supersededCurrentRunCount:curr.length-currentHead.length,
  stale:Object.freeze({
   pending:older.filter(x=>x.status!=="completed").length,
   cancelled:older.filter(x=>x.conclusion==="cancelled").length,
   failures:older.filter(failed).length,
   successes:older.filter(x=>x.conclusion==="success").length
  }),
  runnerCapacityVerifiedHere:false,paidGo:false,scientificAcceptance:false
 });
}
async function fetchUv022CiJson(url,{fetchImpl=fetch,token,signal}={}){
 if(typeof fetchImpl!=="function")deny("FETCH_SCOPE");
 const headers={accept:"application/vnd.github+json"};
 if(token!==undefined){
  if(typeof token!=="string"||token.length<8||token.length>4096)deny("TOKEN_SCOPE");
  headers.authorization="Bearer "+token;
 }
 let response;
 try{response=await fetchImpl(url,{method:"GET",redirect:"error",headers,signal})}
 catch{deny("READ_UNAVAILABLE")}
 if(response?.status!==200)deny("READ_UNAVAILABLE");
 try{return await response.json()}catch{deny("RESPONSE_JSON")}
}
export async function fetchUv022CiRunsOnce(options={}){
 return fetchUv022CiJson(repoUrl+"/runs?branch="+encodeURIComponent(branch)+"&per_page=100",options);
}
export async function fetchUv022CiJobsOnce(runId,options={}){
 if(!Number.isSafeInteger(runId)||runId<=0)deny("JOB_SCOPE");
 return fetchUv022CiJson(repoUrl+"/runs/"+runId+"/jobs?per_page=100",options);
}
async function main(){
 const git=args=>execFileSync("git",args,{encoding:"utf8",
  stdio:["ignore","pipe","ignore"],timeout:5000}).trim();
 if(git(["branch","--show-current"])!==branch)deny("WRONG_BRANCH");
 const headSha=git(["rev-parse","HEAD"]);
 let input,jobEvidence;
 if(process.argv.length===4&&process.argv[2]==="--input")
  input=JSON.parse(readFileSync(process.argv[3],"utf8"));
 else if(process.argv.length===3&&process.argv[2]==="--live"){
  const c=new AbortController(),timer=setTimeout(()=>c.abort(),8000);
  try{
   const options={token:process.env.GH_TOKEN||process.env.GITHUB_TOKEN||undefined,signal:c.signal};
   input=await fetchUv022CiRunsOnce(options);
   const summary=summarizeUv022CiRuns(input,{headSha});
   const primary=summary.newestCurrent.find(x=>x.name==="UV022 offline regression");
   if(primary?.status==="completed"&&primary.conclusion==="success"){
    try{jobEvidence=await fetchUv022CiJobsOnce(primary.runId,options)}
    catch{/* Workflow success alone is never job proof. */}
   }
  }finally{clearTimeout(timer)}
 }else deny("USAGE");
 // Saved API exports may include both workflow_runs and the selected
 // run's jobs response. A run list alone remains explicitly unverified.
 if(jobEvidence===undefined&&input?.jobEvidence!==undefined)jobEvidence=input.jobEvidence;
 console.log(JSON.stringify(summarizeUv022CiRuns(input,{headSha,jobEvidence})));
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url)
 main().catch(()=>{console.error("UV022_CI_AUDIT_REFUSED");process.exitCode=2});
