// Owner-run cancellation of stale, unstarted UV022 offline Actions only.
// Requires authenticated gh CLI. No main, latest-head, paid, or running jobs.
import {RELEASE_BRANCH} from "./uv022-release-branch.mjs";
import {execFileSync} from "node:child_process";
import {pathToFileURL} from "node:url";
const REPO="HKcode22/ReplitTranvr",BRANCH=RELEASE_BRANCH;
const SHA=/^[a-f0-9]{40}$/,NAMES=new Set(["UV022 offline regression","UV022 focused offline CI"]);
const STATES=new Set(["queued","pending","requested","waiting"]);
const err=x=>{throw Error("UV022_STALE_CI_"+x)};
const run=(bin,args,timeout=30000)=>execFileSync(bin,args,{
 encoding:"utf8",stdio:["ignore","pipe","ignore"],timeout,maxBuffer:16*1024*1024}).trim();
export function selectStaleUv022Runs(rows,head){
 if(!SHA.test(head??"")||!Array.isArray(rows)||rows.length>4000)err("SCOPE");
 const selected=[],seen=new Set();
 for(const x of rows){
  if(!x||typeof x!=="object"||Array.isArray(x))err("RUN_SHAPE");
  if(x.head_branch!==BRANCH||x.repository?.full_name!==REPO||
   !NAMES.has(x.name)||!STATES.has(x.status))continue;
  if(!Number.isSafeInteger(x.id)||x.id<=0||!SHA.test(x.head_sha??""))
   err("RUN_IDENTITY");
  if(x.head_sha===head||seen.has(x.id))continue;
  seen.add(x.id);selected.push(Object.freeze({id:x.id,status:x.status}));
 }
 return Object.freeze(selected);
}
async function main(){
 const mode=process.argv[2];
 if(process.argv.length!==3||!["--dry-run","--execute"].includes(mode))err("USAGE");
 const git=args=>run("git",args),gh=args=>run("gh",args,45000);
 if(git(["branch","--show-current"])!==BRANCH)err("WRONG_BRANCH");
 const head=git(["rev-parse","HEAD"]);
 if(!SHA.test(head))err("HEAD");
 run("git",["fetch","--quiet","origin",BRANCH],60000);
 if(git(["rev-parse","FETCH_HEAD"])!==head)err("STALE_HEAD");
 try{gh(["auth","status","-h","github.com"])}catch{err("GH_AUTH_REQUIRED")}
 const rows=[];let truncated=false;
 for(let page=1;page<=40;page++){
  const path="repos/"+REPO+"/actions/runs?branch="+encodeURIComponent(BRANCH)+
   "&per_page=100&page="+page;
  const response=JSON.parse(gh(["api",path]));
  if(!Array.isArray(response?.workflow_runs)||response.workflow_runs.length>100)err("API_ROWS");
  rows.push(...response.workflow_runs);
  if(response.workflow_runs.length<100)break;
  if(page===40)truncated=true;
 }
 const targets=selectStaleUv022Runs(rows,head);
 console.log("PRESERVED_CURRENT_HEAD "+head);
 console.log("STANDBY_OLD_QUEUED_CANDIDATES "+targets.length);
 if(truncated)console.log("SCANNED_LIMIT_4000");
 let cancelled=0,skipped=0;
 for(const x of targets){
  if(mode==="--dry-run"){console.log("WOULD_CANCEL "+x.id+" "+x.status);continue}
  let now;
  try{now=JSON.parse(gh(["api","repos/"+REPO+"/actions/runs/"+x.id]))}
  catch{skipped++;console.log("SKIP_NOT_VERIFIED "+x.id);continue}
  if(!selectStaleUv022Runs([now],head).some(v=>v.id===x.id)){
   skipped++;console.log("SKIP_CHANGED "+x.id);continue
  }
  try{gh(["api","-X","POST","repos/"+REPO+"/actions/runs/"+x.id+"/cancel"]);
   cancelled++;console.log("CANCEL_REQUESTED "+x.id)}
  catch{skipped++;console.log("SKIP_DENIED_OR_ALREADY_FINISHED "+x.id)}
 }
 console.log("UV022_CANCEL_REQUESTED "+cancelled+" SKIPPED "+skipped);
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url)
 main().catch(e=>{console.error(String(e.message).startsWith("UV022_STALE_CI_")?
  e.message:"UV022_STALE_CI_PREREQUISITE_OR_API_ERROR");process.exitCode=2});
