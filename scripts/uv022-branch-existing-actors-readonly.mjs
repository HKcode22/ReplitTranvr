// Existing protected GitHub Action: REAL PostgreSQL role-session READBACK,
// with zero provider calls, zero DDL/DML and no additional role-plan secrets.
// This is an actor census only: it never grants paid/source approval, asserts
// an independently reviewed SQL-function pin, or claims full commissioning.
import {createHash} from "node:crypto";
import {execFileSync} from "node:child_process";
import {pathToFileURL} from "node:url";
import {createRestrictedRolePool,productionActors} from "../server/collection/roles.mjs";

const TARGET="HKcode22/ReplitTranvr",BRANCH="phase6b/uv022-clean-restart";
const WF="phase6-autonomous-gh-controller-heartbeat-no-provider.yml";
export const EXISTING_ACTORS_CONFIRM="UV022_AUDIT_EXISTING_ACTORS_NO_PAID";
const sha40=x=>typeof x==="string"&&/^[a-f0-9]{40}$/.test(x);
const sha64=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x);
const need=(ok,stage)=>{if(!ok)throw Error("UV022_EXISTING_ACTORS_"+stage)};
const hash=x=>createHash("sha256").update(x).digest("hex");

// Existing per-role restricted credentials, not generic DATABASE_URL.
// Missing optional groups are reported independently rather than making
// PRIMARY_RETENTION, SOURCE, or PRE inaccessible as a group.
export const existingActorSlots=Object.freeze([
 Object.freeze({name:"SOURCE",actor:"SOURCE",env:"V39_P5_SOURCE_DATABASE_URL"}),
 Object.freeze({name:"PRIVATE_READER",actor:"PRIVATE_READER",env:"P6_PRIVATE_READER_DATABASE_URL"}),
 Object.freeze({name:"PREPARE",actor:"PREPARE",env:"P5_V39_PREPARE_DATABASE_URL"}),
 Object.freeze({name:"PRE",actor:"PRE",env:"P5_V39_PRE_DATABASE_URL"}),
 Object.freeze({name:"POST_REVIEW",actor:"POST_REVIEW",env:"P5_V39_OTHER_REST_REVIEW_DATABASE_URL"}),
 Object.freeze({name:"POST_RESERVE",actor:"POST_RESERVE",env:"P5_V39_OTHER_REST_RESERVE_DATABASE_URL"})
]);
export function protectedExistingActorHost(e,code){
 return !!e&&sha40(code)&&e.GITHUB_ACTIONS==="true"&&e.GITHUB_REPOSITORY===TARGET&&
  e.GITHUB_REF==="refs/heads/"+BRANCH&&e.GITHUB_WORKFLOW_REF===
  TARGET+"/.github/workflows/"+WF+"@refs/heads/"+BRANCH&&
  e.GITHUB_JOB==="protected-branch-existing-actors-readonly"&&
  e.GITHUB_EVENT_NAME==="workflow_dispatch"&&e.GITHUB_RUN_ATTEMPT==="1"&&
  /^[1-9][0-9]{4,24}$/.test(e.GITHUB_RUN_ID??"")&&e.GITHUB_SHA===code&&
  e.UV022_EXISTING_ACTORS_CONFIRM===EXISTING_ACTORS_CONFIRM&&
  e.ADB_AUTO_COLLECT==="0"&&e.V39_PHASE6_PROCESS_ARMED==="0"&&
  e.NODE_TLS_REJECT_UNAUTHORIZED!=="0"&&
  !["DATABASE_URL","V39_DATABASE_RUNTIME_URL","AERODATABOX_API_KEY",
    "AERODATABOX_WEBHOOK_SECRET","RAPIDAPI_KEY","GITHUB_TOKEN","GH_TOKEN"].some(k=>e[k]);
}
// An owner-reviewed endpoint SHA may already exist for the same original
// database. If available, enforce it; absence NEVER creates a new secret
// prerequisite to a read-only actor identity check. A derived SHA below
// validates local URL shape only and is NEVER credited as independent pin.
function endpointScope(raw,reviewed){
 const u=new URL(raw),pin=hash(u.host.toLowerCase()+u.pathname);
 return {pin,reviewed:sha64(reviewed)&&reviewed===pin,
  contradicts:sha64(reviewed)&&reviewed!==pin};
}
export async function observeExistingActorSessions(e,code,{createPool=createRestrictedRolePool}={}){
 need(protectedExistingActorHost(e,code)&&typeof createPool==="function","HOST_NO_GO");
 const pinned=existingActorSlots.map(x=>e[x.env]);
 const endpoint=e.P5_PRIMARY_FIDS_EXPECTED_ENDPOINT_SHA256;
 need(endpoint===undefined||endpoint===""||sha64(endpoint),"EXISTING_ENDPOINT_PIN_INVALID");
 const observations=[];
 for(let i=0;i<existingActorSlots.length;i++){
  const slot=existingActorSlots[i],raw=pinned[i];
  if(!raw){
   observations.push(Object.freeze({actor:slot.name,status:"EXISTING_CREDENTIAL_NOT_EXPOSED_IN_THIS_JOB"}));
   continue;
  }
  let pool=null,c=null,stage="ACTOR_SESSION_HELD";
  try{
   const ep=endpointScope(raw,endpoint);
   if(ep.contradicts){
    observations.push(Object.freeze({actor:slot.name,status:"EXISTING_ENDPOINT_PIN_DIFFERENT_DATABASE_NO_GO"}));
    continue;
   }
   // The existing restricted pool verifies TLS client+server boundary,
   // PostgreSQL 16, no admin attributes, exact original group and login,
   // sole SET ROLE membership and cross-role isolation before returning.
   const login=productionActors[slot.actor].login??decodeURIComponent(new URL(raw).username);
   pool=createPool({actor:slot.actor,expectedLogin:login,raw,
    endpointSha256:endpoint||ep.pin,maxConnections:1});
   c=await pool.connect();
   const query=await c.query("SELECT current_user AS actor,session_user AS login");
   need(query?.rowCount===1&&query.rows?.length===1&&
    query.rows[0].actor===productionActors[slot.actor].group&&
    query.rows[0].login===login,"SESSION_READBACK");
   stage="EXISTING_RESTRICTED_ACTOR_SESSION_VERIFIED";
   observations.push(Object.freeze({actor:slot.name,status:stage,
    existingEndpointPinMatched:ep.reviewed,
    independentFunctionAndTableContractNotVerified:true}));
  }catch{
   observations.push(Object.freeze({actor:slot.name,status:stage}));
  }finally{
   try{c?.release(true)}catch{}
   try{await pool?.end()}catch{}
  }
 }
 // A successful session is NOT full actor commissioning: the original
 // signed function-body and table ACL approvals remain independently scoped.
 return Object.freeze({status:"EXISTING_ACTOR_SESSION_CENSUS_NOT_PAID_GO",
  actors:Object.freeze(observations),
  observed:observations.filter(x=>x.status==="EXISTING_RESTRICTED_ACTOR_SESSION_VERIFIED").length,
  missing:observations.filter(x=>x.status==="EXISTING_CREDENTIAL_NOT_EXPOSED_IN_THIS_JOB").length,
  held:observations.filter(x=>!["EXISTING_RESTRICTED_ACTOR_SESSION_VERIFIED","EXISTING_CREDENTIAL_NOT_EXPOSED_IN_THIS_JOB"].includes(x.status)).length,
  checked:observations.length,
  fullContractAndEndpointCommissioningProven:false,
  providerCalls:0,databaseWrites:0,paidGo:false,
  roleGrantsCreated:false,secretValuesPrinted:false});
}
async function main(){
 need(process.argv.length===3&&process.argv[2]==="--read-only","USAGE");
 const code=execFileSync("git",["rev-parse","HEAD"],{
  encoding:"utf8",timeout:5000,stdio:["ignore","pipe","ignore"]}).trim();
 const out=await observeExistingActorSessions(process.env,code);
 console.log(JSON.stringify(out));
 // Missing session proof never becomes a green all-actors claim.
 if(out.held||out.missing||out.observed!==out.checked)process.exitCode=2;
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url)
 main().catch(()=>{console.error("UV022_EXISTING_ACTOR_READONLY_REFUSED_NO_GO");process.exitCode=2});
