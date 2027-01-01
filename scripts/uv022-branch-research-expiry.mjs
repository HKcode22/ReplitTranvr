// Deletes due research data (the third deletion that ran only on main) from the
// production branch: the two existing expiry logins, due rows only, no provider.
// Uses server/collection/research-expiry.mjs, which reads back what it deleted.
import {execFileSync} from "node:child_process";
import {pathToFileURL} from "node:url";
import {protectedUv022WorkflowRefApproved,UV022_LEGACY_WORKFLOW_REF} from "./uv022-branch-workflow-identity.mjs";
import {VERIFY_CONFIRM,APPLY_CONFIRM} from "./uv022-branch-retention-runtime.mjs";
import {createRestrictedRolePool,parseRestrictedDatabaseUrl} from "../server/collection/roles.mjs";
import {runP7ExpiryOnce} from "../server/collection/research-expiry.mjs";

const need=(v,c)=>{if(!v)throw Error("UV022_BRANCH_RESEARCH_EXPIRY_"+c)};
const ALLOWED=new Set(["P7_EXPIRY_READER_DATABASE_URL","P7_EXPIRY_WRITER_DATABASE_URL"]);

export function admitBranchResearchExpiry(e,code){
 need(e&&/^[a-f0-9]{40}$/.test(code??"")&&e.GITHUB_ACTIONS==="true"&&e.GITHUB_REPOSITORY==="HKcode22/ReplitTranvr"&&
  protectedUv022WorkflowRefApproved(e,UV022_LEGACY_WORKFLOW_REF)&&e.GITHUB_EVENT_NAME==="workflow_dispatch"&&
  e.GITHUB_JOB==="protected-branch-research-expiry"&&e.GITHUB_RUN_ATTEMPT==="1"&&e.GITHUB_SHA===code&&
  e.UV022_BRANCH_RETENTION_APPROVED_CODE_SHA===code&&[VERIFY_CONFIRM,APPLY_CONFIRM].includes(e.UV022_BRANCH_RETENTION_CONFIRM),"EXACT_HOST_OR_PIN");
 need(e.NODE_TLS_REJECT_UNAUTHORIZED!=="0"&&!Object.entries(e).some(([k,v])=>v&&((k.endsWith("DATABASE_URL")&&!ALLOWED.has(k))||
  k.includes("PRIVATE_KEY")||["AERODATABOX_API_KEY","RAPIDAPI_KEY"].includes(k))),"NONPAID_SCOPE");
 const apply=e.UV022_BRANCH_RETENTION_CONFIRM===APPLY_CONFIRM;
 need(!apply||(e.UV022_BRANCH_RETENTION_APPLY_ENABLED==="1"&&e.P7_EXPIRY_ENABLED==="true"&&
  e.P7_EXPIRY_APPROVAL==="APPLY_P7_DUE_ONLY_NO_PROVIDER"),"INDEPENDENT_APPLY_APPROVAL");
 const endpointSha256=e.P5_PRIMARY_FIDS_EXPECTED_ENDPOINT_SHA256;
 const reader={actor:"RESEARCH_EXPIRY_READER",raw:e.P7_EXPIRY_READER_DATABASE_URL,endpointSha256,maxConnections:1};
 const writer={actor:"RESEARCH_EXPIRY_WRITER",raw:e.P7_EXPIRY_WRITER_DATABASE_URL,endpointSha256,maxConnections:1};
 parseRestrictedDatabaseUrl(reader);
 if(apply)parseRestrictedDatabaseUrl(writer);
 return {apply,reader,writer};
}

async function main(){
 const code=execFileSync("git",["rev-parse","HEAD"],{encoding:"utf8",timeout:5000}).trim();
 const a=admitBranchResearchExpiry(process.env,code);
 const reader=createRestrictedRolePool(a.reader),writer=a.apply?createRestrictedRolePool(a.writer):undefined;
 try{
  const r=await runP7ExpiryOnce(reader,writer,a.apply?"APPLY_DUE_ONLY":"VERIFY_ONLY");
  console.log(JSON.stringify({...r,branchRetention:true,reviewedCodeSha:code}));
  // As on main: only rows left behind fail the run.
  if(r.status==="P7_EXPIRY_BACKLOG_HOLD")process.exitCode=2;
 }finally{await Promise.allSettled([reader.end(),writer?.end()].filter(Boolean))}
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url)
 main().catch(e=>{console.error(/^(UV022|HOLD)_[A-Z0-9_]+$/.test(e?.message??"")?e.message:"UV022_BRANCH_RESEARCH_EXPIRY_FAILED_NO_REPLAY");process.exitCode=2});
