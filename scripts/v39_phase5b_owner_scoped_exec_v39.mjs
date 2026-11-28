#!/usr/bin/env node
/** Environment projection for the exact owner bundle; no authorization is
 * inferred here. The caller supplies only its already-reviewed executable. */
import {spawnSync} from "node:child_process";
import {fileURLToPath} from "node:url";
import {resolve} from "node:path";
export function scopedOwnerEnvironment(mode,source){
 if(!["GH_ONLY","DB_AND_GH","FREE_ACCOUNT_ONLY"].includes(mode))throw Error("HOLD_P5B_OWNER_ENV_SCOPE");
 const out={};
 for(const key of ["PATH","HOME","LANG","LC_ALL","TMPDIR","GH_CONFIG_DIR","XDG_CONFIG_HOME","HTTPS_PROXY","HTTP_PROXY","NO_PROXY","SSL_CERT_FILE"])
  if(typeof source[key]==="string")out[key]=source[key];
 if(mode!=="FREE_ACCOUNT_ONLY")for(const key of ["GH_TOKEN","GITHUB_TOKEN"])
  if(typeof source[key]==="string")out[key]=source[key];
 if(mode==="DB_AND_GH"&&typeof source.DATABASE_URL==="string")out.DATABASE_URL=source.DATABASE_URL;
 if(mode==="FREE_ACCOUNT_ONLY"&&typeof source.AERODATABOX_API_KEY==="string")out.AERODATABOX_API_KEY=source.AERODATABOX_API_KEY;
 return {...out,GH_HOST:"github.com",GH_PROMPT_DISABLED:"1",ADB_AUTO_COLLECT:"0",V39_PHASE6_PROCESS_ARMED:"0",V39_PHASE6_OWNER_APPROVED:"0"};
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 try{
  const [mode,command,...args]=process.argv.slice(2);
  if(!["node","bash"].includes(command))throw Error("HOLD_P5B_OWNER_ENV_EXECUTABLE");
  const child=spawnSync(command,args,{env:scopedOwnerEnvironment(mode,process.env),stdio:"inherit"});
  if(child.error||child.signal||!Number.isSafeInteger(child.status))throw Error("HOLD_P5B_OWNER_CHILD_UNVERIFIED_NO_REPLAY");
  process.exitCode=child.status;
 }catch(error){console.error(/^HOLD_P5B_OWNER_[A-Z0-9_]+$/.test(error?.message??"")?error.message:"HOLD_P5B_OWNER_CHILD_REDACTED");process.exitCode=2;}
}
