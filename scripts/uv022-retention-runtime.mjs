// Entry for an eventually reviewed replacement inside the EXISTING
// protected primary expiry job. No branch workflow or schedule added.
// Reuse the exact historical owner admission and complete SQL/ACL verifier.
import {execFileSync} from "node:child_process";
import {pathToFileURL} from "node:url";
import {runAdmittedRetentionWake} from "../server/collection/protected-runtime.mjs";
// The aggregate classifier is the single exit-code authority. Do not
// reimplement an older per-lane predicate and lose due-count holds.
export const retentionWakeExitCode=r=>["RETENTION_WAKE_COMPLETE","RETENTION_WAKE_VERIFY_ONLY_NO_DELETION"].includes(r?.status)?0:2;
async function main(){
 const env=process.env;
 if(process.argv.length!==3||process.argv[2]!=="--once"||env.GITHUB_ACTIONS!=="true"||env.GITHUB_REPOSITORY!=="HKcode22/ReplitTranvr"||env.GITHUB_REF!=="refs/heads/main"||!/^[a-f0-9]{40}$/.test(env.GITHUB_SHA??"")||env.P5_PRIMARY_FIDS_EXPIRY_APPROVED_MAIN_SHA!==env.GITHUB_SHA)throw Error("PROTECTED_MAIN_REQUIRED");
 if(execFileSync("git",["rev-parse","HEAD"],{encoding:"utf8",stdio:["ignore","pipe","ignore"]}).trim()!==env.GITHUB_SHA)throw Error("EXECUTABLE_DRIFT");
 // The clean branch deliberately has no legacy runner. It must never
 // activate this path; full-main integration retains the existing verifier.
 const {admitP5PrimaryExpiryGithub,verifyP5PrimaryExpiryActor}=await import("./v39_phase5_primary_fids_expiry_github_v39.mjs");
 const admission=admitP5PrimaryExpiryGithub(env),controller=new AbortController(),stop=()=>controller.abort();
 process.once("SIGINT",stop);process.once("SIGTERM",stop);
 try{
  const r=await runAdmittedRetentionWake({admission,endpointSha256:env.P5_PRIMARY_FIDS_EXPECTED_ENDPOINT_SHA256,verifyActor:verifyP5PrimaryExpiryActor,signal:controller.signal});
  console.log(JSON.stringify(r));
  process.exitCode=retentionWakeExitCode(r);
 }finally{process.removeListener("SIGINT",stop);process.removeListener("SIGTERM",stop)}
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url)main().catch(()=>{console.error("UV022_PROTECTED_RETENTION_REFUSED_NO_REPLAY");process.exitCode=2});
