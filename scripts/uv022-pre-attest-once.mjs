// One attestation pass: sign, then publish, as two separate processes. The
// signing half never sees the publisher's database login; the publishing half
// never sees the signing key or the source logins. Repeated by the session loop,
// because a record can only be attested between its write and its cutoff, about
// three minutes apart.
import {spawnSync} from "node:child_process";
import {createPrivateKey,createPublicKey} from "node:crypto";
import {rmSync} from "node:fs";
import {join} from "node:path";
import {pathToFileURL} from "node:url";

export const SIGNING_KEY="P6_PHASE7_PRE_ATTESTATION_PRIVATE_KEY_BASE64";
export const PUBLIC_KEY="UV022_DETACHED_PRE_ATTESTATION_PUBLIC_KEY_BASE64";
export const WITHHELD=Object.freeze({
 "--issue":Object.freeze(["P6_PRIVATE_PUBLISHER_DATABASE_URL"]),
 "--publish":Object.freeze([SIGNING_KEY,"V39_P5_SOURCE_DATABASE_URL","P6_PHASE7_POST_SCOPED_DATABASE_URL"]),
});

export function stageEnvironment(env,mode){
 const out={...env};
 // The public half goes to both stages so both compose the same policy.
 if(env[SIGNING_KEY]){
  const pem=createPublicKey(createPrivateKey(Buffer.from(env[SIGNING_KEY],"base64"))).export({type:"spki",format:"pem"});
  out[PUBLIC_KEY]=Buffer.from(pem).toString("base64");
 }
 for(const name of WITHHELD[mode])delete out[name];
 return out;
}

export function runOnce(env,spawn){
 const handoff=join(env.RUNNER_TEMP??"","uv022-pre-attestation-"+(env.GITHUB_RUN_ID??"")+".json");
 try{
  const issued=spawn("--issue",stageEnvironment(env,"--issue"));
  if(issued!==0)return issued;
  return spawn("--publish",stageEnvironment(env,"--publish"));
 }finally{
  if(env.RUNNER_TEMP)rmSync(handoff,{force:true});
 }
}

if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
 process.exitCode=runOnce(process.env,(mode,env)=>
  spawnSync(process.execPath,["scripts/uv022-pre-attest-execution.mjs",mode],{stdio:"inherit",env}).status??2);
}
