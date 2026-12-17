// One-shot, READ-ONLY GitHub CI triage for the current UV022 branch.
// No schedule, CI dispatch, cancel, production mutation, provider or payment.
import {readFileSync} from "node:fs";
import {execFileSync} from "node:child_process";
import {pathToFileURL} from "node:url";
const branch="phase6b/uv022-clean-restart",sha=/^[a-f0-9]{40}$/;
const names=new Set(["UV022 offline regression","UV022 focused offline CI"]);
const states=new Set(["queued","pending","requested","waiting","in_progress","completed"]);
const conclusions=new Set(["success","failure","cancelled","skipped","timed_out","action_required","neutral",null]);
const deny=x=>{throw Error("UV022_CI_AUDIT_"+x)};
export function summarizeUv022CiRuns(input,{headSha}={}){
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
 // A focused diagnostic success is NOT proof that all three primary
 // offline jobs passed. Only the complete offline workflow can establish
 // the exact-head regression, PG16 contract and complete-main result.
 const allPass=curr.some(x=>x.name==="UV022 offline regression")&&
  curr.every(x=>x.status==="completed"&&x.conclusion==="success");
 return Object.freeze({
  schema:"v39.uv022.readonly-ci-audit.v1",headSha,branch,
  status:curr.some(failed)?"EXACT_HEAD_FAILED":allPass?"EXACT_HEAD_ALL_OBSERVED_SUCCESS":
   curr.length?"EXACT_HEAD_PENDING_OR_PARTIAL":"EXACT_HEAD_RUN_UNOBSERVED",
  current:Object.freeze(curr.map(x=>Object.freeze({runId:x.id,name:x.name,
   status:x.status,conclusion:x.conclusion}))),
  stale:Object.freeze({
   pending:older.filter(x=>x.status!=="completed").length,
   cancelled:older.filter(x=>x.conclusion==="cancelled").length,
   failures:older.filter(failed).length,
   successes:older.filter(x=>x.conclusion==="success").length
  }),
  runnerCapacityVerifiedHere:false,paidGo:false,scientificAcceptance:false
 });
}
export async function fetchUv022CiRunsOnce({fetchImpl=fetch,token,signal}={}){
 if(typeof fetchImpl!=="function")deny("FETCH_SCOPE");
 const headers={accept:"application/vnd.github+json"};
 if(token!==undefined){
  if(typeof token!=="string"||token.length<8||token.length>4096)deny("TOKEN_SCOPE");
  headers.authorization="Bearer "+token;
 }
 let response;
 try{response=await fetchImpl(
  "https://api.github.com/repos/HKcode22/ReplitTranvr/actions/runs?branch="+
  encodeURIComponent(branch)+"&per_page=100",
  {method:"GET",redirect:"error",headers,signal})}
 catch{deny("READ_UNAVAILABLE")}
 if(response?.status!==200)deny("READ_UNAVAILABLE");
 try{return await response.json()}catch{deny("RESPONSE_JSON")}
}
async function main(){
 const git=args=>execFileSync("git",args,{encoding:"utf8",
  stdio:["ignore","pipe","ignore"],timeout:5000}).trim();
 if(git(["branch","--show-current"])!==branch)deny("WRONG_BRANCH");
 const headSha=git(["rev-parse","HEAD"]);
 let input;
 if(process.argv.length===4&&process.argv[2]==="--input")
  input=JSON.parse(readFileSync(process.argv[3],"utf8"));
 else if(process.argv.length===3&&process.argv[2]==="--live"){
  const c=new AbortController(),timer=setTimeout(()=>c.abort(),8000);
  try{input=await fetchUv022CiRunsOnce({token:process.env.GH_TOKEN||
   process.env.GITHUB_TOKEN||undefined,signal:c.signal})}
  finally{clearTimeout(timer)}
 }else deny("USAGE");
 console.log(JSON.stringify(summarizeUv022CiRuns(input,{headSha})));
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url)
 main().catch(()=>{console.error("UV022_CI_AUDIT_REFUSED");process.exitCode=2});
