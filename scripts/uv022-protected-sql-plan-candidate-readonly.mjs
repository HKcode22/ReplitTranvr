import {protectedUv022WorkflowRefApproved} from "./uv022-branch-workflow-identity.mjs";
// Owner-facing S090 precommissioning candidate: actual protected PG16 actor catalog.
// NO independent approval, provider, DB writes, role grant, new key or scheduler.
// Review candidate before installation; never print credential URL or signed trust.
import {createHash} from "node:crypto";
import {execFileSync} from "node:child_process";
import {mkdirSync,readFileSync,writeFileSync} from "node:fs";
import {join} from "node:path";
import {createRestrictedRolePool,inspectRestrictedContracts,productionActors} from "../server/collection/roles.mjs";
import {loadProtectedRolePlan} from "../server/collection/protected-runtime.mjs";
import {enrollmentFunctionPins} from "../server/collection/production.mjs";
import {installedScientificReaderPins} from "./uv022-scientific-reader-contracts.mjs";
import {readBranchPinnedSignedSourceTrust} from "./uv022-branch-source-runtime.mjs";

const fail=why=>{throw Error("UV022_ROLE_CANDIDATE_"+why)};
const sha=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x);
const sha40=x=>typeof x==="string"&&/^[a-f0-9]{40}$/.test(x);
const h=x=>createHash("sha256").update(x).digest("hex");
const freeze=x=>Object.freeze(x);
const SRC="V39_P5_SOURCE_DATABASE_URL",READER="P6_PRIVATE_READER_DATABASE_URL",
 PRE="P5_V39_PRE_DATABASE_URL",FRAGMENT="P6_PHASE7_PRE_READBACK_DATABASE_URL";
// S275: Cycle 1 was abandoned by owner decision; the SOURCE rights window is now
// Cycle 2's last service end (2027-02-14T06:00Z = last conservativeEndUtc of the
// 31 reviewed days). Previously 2026-12-27T04:00Z (Cycle 1 end), after which every
// refresh and lane check would have failed.
// A later cycle moves this with the UV022_SOURCE_ACCESS_NOT_AFTER_UTC repository
// variable (its last day plan's conservativeEndUtc), not with a code change.
// Database role expiry is separate and is set when the owner renews the roles.
export function resolveSourceEndUtc(env=process.env){
 const value=env.UV022_SOURCE_ACCESS_NOT_AFTER_UTC||"2027-02-14T06:00:00.000Z";
 const at=Date.parse(value);
 if(!Number.isFinite(at)||new Date(at).toISOString()!==value)throw new Error("HOLD_UV022_SOURCE_ACCESS_NOT_AFTER_INVALID");
 return value;
}
export const sourceEndUtc=resolveSourceEndUtc();
export const scopeSpecs=freeze({
 SOURCE_WRITE:freeze({actor:"SOURCE",url:SRC,functions:["clean.read_phase5_source_live_admission_v39","clean.prearm_phase5_fids_github_query_v39","clean.reserve_phase5_fids_physical_get_v39"],tables:["clean.phase5_fids_allowed_query_v39","clean.phase5_fids_physical_attempt_v39","clean.fids_query_response","clean.phase5_fids_original_binding_v39"]}),
 DAY_READER:freeze({actor:"PRIVATE_READER",url:READER,functions:[],tables:["phase6_private.signed_run_day_index_revision_v39","phase6_private.frozen_native_packet_v39","phase6_private.signed_run_day_epoch_claim_v39"]}),
 HTTP_RECEIPT_READER:freeze({actor:"SOURCE",url:SRC,functions:["clean.read_phase5_http_non200_v39"],tables:["clean.phase5_fids_physical_attempt_v39","clean.fids_query_response"]}),
 SOURCE_READ:freeze({actor:"SOURCE",url:SRC,functions:[],tables:["clean.fids_query_response","clean.phase5_fids_original_binding_v39","clean.phase5_fids_physical_attempt_v39"]}),
 PRE_WRITER:freeze({actor:"PRE",url:PRE,functions:["clean.phase5_cd_claim_signed_roster_prospective_v39","clean.phase5_cd_mark_write_started_v39","clean.phase5_cd_ack_verified_v39"],tables:["clean.phase5_cd_pre_task_v39","clean.flight_snapshots"]}),
 // The original approved Phase7 reader has only phase7_private.pre_fragment_v39
 // SELECT, not arbitrary clean schema/base FIDS columns. Match actual
 // owner-reviewed November 20 provisioning, no new permission request.
 FRAGMENT_READER:freeze({actor:"FRAGMENT_READER",url:FRAGMENT,functions:[],tables:["phase7_private.pre_fragment_v39"]})
});
// S123: complete the six genuinely held existing aliases without granting
// privileges or changing the already accepted six SOURCE/PRE contracts.
// All expected positive/negative ACLs come from native production adapters:
// production.mjs PREPARE and detached POST, signed-day.mjs publisher,
// packet.mjs restricted bundleActor. PREPARE pins four exact original
// overloads; never treat a same-name overload as independent evidence.
const acl=(select,insert)=>freeze({select,insert,update:false,delete:false,truncate:false});
const task="clean.phase5_cd_pre_task_v39",raw="clean.fids_query_response",population="clean.flight_population";
const reviewedCall="clean.phase5_other_rest_reviewed_call_v39",reservation="clean.phase5_other_rest_physical_reservation_v39";
const idx="phase6_private.signed_run_day_index_revision_v39",packet="phase6_private.frozen_native_packet_v39",claim="phase6_private.signed_run_day_epoch_claim_v39";
const bundle="phase7_private.derived_release_bundle_v39";
const prepareSigs=Object.keys(enrollmentFunctionPins);
const normalizeSignature=s=>s.replace(/timestamp with time zone/g,"timestamptz").replace(/, +/g,",");
const readerPins=installedScientificReaderPins();
const scopedTables=["phase7_private.pre_fragment_v39","phase7_private.pre_source_link_v39","phase7_private.pre_preservation_policy_v39","phase7_private.derived_release_bundle_v39","clean.flight_snapshots","clean.flight_population","clean.fids_query_response","clean.phase5_fids_original_binding_v39","clean.phase5_fids_allowed_query_v39","clean.phase5_cd_pre_task_v39","clean.phase5_t24_postcommit_witness_v39"];
const scopedNegatives=Object.fromEntries(scopedTables.map(t=>[t,acl(false,false)]));
export const additionalScopeSpecs=freeze({
 PREPARE:freeze({actor:"PREPARE",url:"P5_V39_PREPARE_DATABASE_URL",functions:[...new Set(prepareSigs.map(s=>s.split("(")[0]))],
  exactSignatures:prepareSigs,bodyPins:enrollmentFunctionPins,expectedOwner:"phase5_cd_source_registration_owner_v39",
  tables:[task,raw,population],tableAcl:{[task]:acl(false,false),[raw]:acl(false,false),[population]:acl(false,false)}}),
 POST_RESERVE:freeze({actor:"POST_RESERVE",url:"P5_V39_OTHER_REST_RESERVE_DATABASE_URL",
  functions:["clean.reserve_phase5_detached_post_once_v39","clean.record_phase5_http_non200_v39"],
  exactSignatures:["clean.reserve_phase5_detached_post_once_v39(text,text,text,text,text,text,text,text,timestamptz,timestamptz)","clean.record_phase5_http_non200_v39(text,text,text,integer)"],
  tables:[reviewedCall,reservation],tableAcl:{[reviewedCall]:acl(false,false),[reservation]:acl(false,false)}}),
 POST_REVIEW:freeze({actor:"POST_REVIEW",url:"P5_V39_OTHER_REST_REVIEW_DATABASE_URL",functions:[],
  tables:[reviewedCall,reservation],tableAcl:{[reviewedCall]:acl(false,true),[reservation]:acl(false,false)}}),
 REVIEW_PUBLISHER:freeze({actor:"PRIVATE_PUBLISHER",url:"P6_PRIVATE_PUBLISHER_DATABASE_URL",functions:[],
  tables:[idx,packet,claim],tableAcl:{[idx]:acl(true,true),[packet]:acl(true,true),[claim]:acl(true,false)}}),
 BUNDLE_READER:freeze({actor:"BUNDLE_READER",url:"P7_BUNDLE_READER_DATABASE_URL",functions:[],tables:[bundle],tableAcl:{[bundle]:acl(true,false)}}),
 BUNDLE_WRITER:freeze({actor:"BUNDLE_WRITER",url:"P7_BUNDLE_WRITER_DATABASE_URL",functions:[],tables:[bundle],tableAcl:{[bundle]:acl(false,true)}}),
 POST_CENSUS:freeze({actor:"SOURCE",url:SRC,functions:[readerPins.POST_CENSUS.signature.split("(")[0]],exactSignatures:[readerPins.POST_CENSUS.signature],bodyPins:{[readerPins.POST_CENSUS.signature]:readerPins.POST_CENSUS.bodySha256},tables:[reviewedCall,reservation],tableAcl:{[reviewedCall]:acl(false,false),[reservation]:acl(false,false)}}),
 POST_SCOPED:freeze({actor:"POST_SCOPED",url:"P6_PHASE7_POST_SCOPED_DATABASE_URL",functions:[readerPins.POST_SCOPED.signature.split("(")[0]],exactSignatures:[readerPins.POST_SCOPED.signature],bodyPins:{[readerPins.POST_SCOPED.signature]:readerPins.POST_SCOPED.bodySha256},tables:scopedTables,tableAcl:scopedNegatives})
});

// Optional T24 actor, not part of the six original base or eight previously
// reviewed scopes. A current catalog candidate never grants this authority.
export const witnessScopeSpec=freeze({actor:"WITNESS",url:"P5_V39_T24_WITNESS_DATABASE_URL",
 functions:["clean.phase5_cd_t24_witness_profile_v39"],exactSignatures:["clean.phase5_cd_t24_witness_profile_v39(bigint,text)"],expectedOwner:"phase5_cd_queue_function_owner_v39",
 tables:["clean.flight_snapshots","clean.phase5_t24_postcommit_witness_v39","clean.fids_query_response","clean.phase5_fids_original_binding_v39"],
 tableAcl:{"clean.flight_snapshots":acl(true,false),"clean.phase5_t24_postcommit_witness_v39":acl(true,true),"clean.fids_query_response":acl(true,false),"clean.phase5_fids_original_binding_v39":acl(true,false)}});

function host(e){
 const ref="refs/heads/phase6b/uv022-clean-restart",job="protected-branch-existing-actors-readonly";
 const workflow="HKcode22/ReplitTranvr/.github/workflows/phase6-autonomous-gh-controller-heartbeat-no-provider.yml@"+ref;
 const actual=execFileSync("git",["rev-parse","HEAD"],{encoding:"utf8",stdio:["ignore","pipe","ignore"],timeout:5000}).trim();
 if(!sha40(actual)||e.GITHUB_ACTIONS!=="true"||e.GITHUB_REPOSITORY!=="HKcode22/ReplitTranvr"||
 e.GITHUB_REF!==ref||!protectedUv022WorkflowRefApproved(e,workflow)||e.GITHUB_JOB!==job||
 e.GITHUB_EVENT_NAME!=="workflow_dispatch"||e.UV022_EXISTING_ACTORS_CONFIRM!=="UV022_AUDIT_EXISTING_ACTORS_NO_PAID"||
 e.GITHUB_RUN_ATTEMPT!=="1"||e.GITHUB_SHA!==actual||
 e.V39_P5_APPROVED_CODE_SHA!==actual||e.P5_CD_GH_PRE_APPROVED_CODE_SHA!==actual||
 e.ADB_AUTO_COLLECT!=="0"||e.V39_PHASE6_PROCESS_ARMED!=="0"||
 [e.DATABASE_URL,e.V39_DATABASE_RUNTIME_URL,e.AERODATABOX_API_KEY,e.AERODATABOX_WEBHOOK_SECRET,e.RAPIDAPI_KEY,e.GH_TOKEN,e.GITHUB_TOKEN].some(Boolean)||
 e.NODE_TLS_REJECT_UNAUTHORIZED==="0"||!sha(e.P5_PRIMARY_FIDS_EXPECTED_ENDPOINT_SHA256)||
 !e.RUNNER_TEMP||e.RUNNER_TEMP.length>500)fail("HOST_NO_PAID_SCOPE");
 return actual;
}
function login(url,actor,trust){
 if(actor==="PRIVATE_READER")return trust.expectedReaderSessionLogin;
 if(productionActors[actor]?.login)return productionActors[actor].login;
 try{
  const u=new URL(url);
  const user=decodeURIComponent(u.username);
  if(actor==="PRIVATE_PUBLISHER"){if(!/^phase6_private_publisher_login_[a-z0-9_]{6,50}$/.test(user))fail("UNTRUSTED_PUBLISHER_LOGIN");return user;}
  if(!/^phase7_[a-z0-9_]{6,54}$/.test(user)||user===productionActors[actor]?.group)fail("UNTRUSTED_FRAGMENT_LOGIN");
  return user;
 }catch{fail("FRAGMENT_LOGIN")}
}
// How long a stored source response stays readable. A reviewed setting, not a
// code constant: the writer needs that response at each flight's cutoff, which
// is up to about 2.25 hours after the request. The rights review allows 23 hours.
export function reviewedSourceAccessSeconds(read=readFileSync){
 const v=JSON.parse(read(new URL("../config/phase6b/pre-capture.json",import.meta.url),"utf8")).sourceAccessSeconds;
 if(!Number.isSafeInteger(v)||v<1||v>82800)throw new Error("HOLD_UV022_SOURCE_ACCESS_SECONDS_INVALID");
 return v;
}
export function sourceLimits(trust){
 if(!trust||!sha(trust.manifestSha256)||!sha(trust.rightsSha256))fail("SOURCE_PIN");
 return freeze({manifestSha256:trust.manifestSha256,rightsSha256:trust.rightsSha256,
  timeoutMs:15000,maxBodyBytes:4194304,maxRows:1000,sourceAccessSeconds:reviewedSourceAccessSeconds(),
  rightsNotAfterUtc:sourceEndUtc,pacingHeadroomSeconds:15});
}
const fnSql=String.raw`
 SELECT (n.nspname || '.' || p.proname) name,p.oid::regprocedure::text signature,
 pg_get_userbyid(p.proowner) owner,p.prosrc body,p.prosecdef definer,
 has_function_privilege(current_user,p.oid,'EXECUTE') can_execute,
 EXISTS(SELECT 1 FROM aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) a
   WHERE a.grantee=0 AND a.privilege_type='EXECUTE') public_execute
 FROM pg_catalog.pg_proc p JOIN pg_catalog.pg_namespace n ON n.oid=p.pronamespace
 WHERE (n.nspname||'.'||p.proname)=ANY($1::text[])
 ORDER BY signature
`;
const tableSql=String.raw`
 SELECT n.nspname||'.'||c.relname relation,
 has_table_privilege(current_user,c.oid,'SELECT') sel,
 has_table_privilege(current_user,c.oid,'INSERT') ins,
 has_any_column_privilege(current_user,c.oid,'SELECT') sel_any,
 has_any_column_privilege(current_user,c.oid,'INSERT') ins_any,
 has_any_column_privilege(current_user,c.oid,'UPDATE') upd,
 has_table_privilege(current_user,c.oid,'DELETE') del,
 has_table_privilege(current_user,c.oid,'TRUNCATE') trunc
 FROM pg_catalog.pg_class c JOIN pg_catalog.pg_namespace n ON n.oid=c.relnamespace
 WHERE (n.nspname||'.'||c.relname)=ANY($1::text[])
 AND c.relkind IN ('r','p','v','m') ORDER BY relation
`;
export function projectAlias({spec,rows,tableRows}){
 if(!spec||!Array.isArray(rows)||!Array.isArray(tableRows))fail("RESULT_SCOPE");
 const fn=rows.filter(x=>spec.functions.includes(x.name)&&
  /^[a-z][a-z0-9_]{5,62}$/.test(x.owner??"")&&
  typeof x.body==="string"&&x.body.length>0&&
  typeof x.signature==="string"&&/^(clean|phase6_private|phase7_private)\.[a-z0-9_]+\([a-z0-9_, \[\]]*\)$/.test(x.signature)&&
  x.public_execute===false&&typeof x.can_execute==="boolean"&&typeof x.definer==="boolean"
 ).map(x=>({signature:x.signature,owner:x.owner,bodySha256:h(x.body),execute:x.can_execute,securityDefiner:x.definer}));
 const tabs=tableRows.filter(x=>spec.tables.includes(x.relation)&&
  ["sel","ins","sel_any","ins_any","upd","del","trunc"].every(k=>typeof x[k]==="boolean")&&
  x.sel===x.sel_any&&x.ins===x.ins_any
 ).map(x=>({relation:x.relation,select:x.sel,insert:x.ins,update:x.upd,delete:x.del,truncate:x.trunc}));
 const positiveFunctions=fn.filter(x=>x.execute).length,positiveTables=tabs.filter(x=>x.select||x.insert||x.update||x.delete).length;
 const expectedFunctions=spec.exactSignatures??spec.functions;
 const omitted=expectedFunctions.filter(x=>!fn.some(f=>spec.exactSignatures?normalizeSignature(f.signature)===x:f.signature.startsWith(x+"("))).concat(spec.tables.filter(x=>!tabs.some(t=>t.relation===x)));
 // For original signed DAY_READER, all three frozen private tables MUST be
 // SELECTable with zero DML; no optional peer can substitute for a missing table.
 const signedReader=!["PRIVATE_READER","FRAGMENT_READER"].includes(spec.actor)||
  tabs.length===spec.tables.length&&tabs.every(t=>t.select&&!t.insert&&!t.update&&!t.delete&&!t.truncate);
 // Every callable named by the actual SOURCE/PRE executable must exist in
 // the installed production catalog and be executable by its restricted role.
 // A staged migration or other readable tables alone is not proof.
 const expectedAcl=!spec.tableAcl||tabs.every(t=>{const a=spec.tableAcl[t.relation];return a&&Object.keys(a).every(k=>a[k]===t[k]);});
 const pinnedBodies=!spec.exactSignatures||fn.every(x=>x.securityDefiner&&spec.exactSignatures.includes(normalizeSignature(x.signature))&&(!spec.expectedOwner||x.owner===spec.expectedOwner)&&(!spec.bodyPins||spec.bodyPins[normalizeSignature(x.signature)]===x.bodySha256));
 const fullContract=omitted.length===0&&fn.length===expectedFunctions.length&&
  tabs.length===spec.tables.length&&fn.every(x=>x.execute===true)&&expectedAcl&&pinnedBodies;
 return freeze({functions:fn,tables:tabs,positiveFunctions,positiveTables,
  missingAllowlisted:omitted,reviewCandidateUsable:fullContract&&
   positiveFunctions+positiveTables>0&&signedReader});
}
export async function readAlias({spec,raw,expectedLogin,endpointSha256}){
 const pool=createRestrictedRolePool({actor:spec.actor,expectedLogin,raw,endpointSha256,maxConnections:1});
 let c,begun=false;
 try{
  c=await pool.connect();begun=true;await c.query("BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY");
  await c.query("SET LOCAL statement_timeout='12000ms'");
  const [functions,tables]=await Promise.all([
    c.query(fnSql,[spec.functions]),c.query(tableSql,[spec.tables])
  ]);
  // The driver serializes on one connection. Both are strictly SELECT.
  await c.query("ROLLBACK");begun=false;
  return projectAlias({spec,rows:functions.rows,tableRows:tables.rows});
 }finally{if(c){if(begun)try{await c.query("ROLLBACK")}catch{};c.release(true)}await pool.end()}
}
// True only for a complete independently observed lane. Missing PRE
// fragment authority cannot veto a valid SOURCE review candidate.
export function classifyReviewLanes(review,withinRightsWindow){
 const source=["SOURCE_WRITE","DAY_READER","HTTP_RECEIPT_READER"].every(
  name=>review[name]?.reviewCandidateUsable===true)&&withinRightsWindow===true;
 const pre=["DAY_READER","PRE_WRITER","SOURCE_READ","FRAGMENT_READER"].every(
  name=>review[name]?.reviewCandidateUsable===true)&&withinRightsWindow===true;
 return freeze({SOURCE:source,PRE:pre,all:source&&pre});
}
export async function makeCandidate(env=process.env){
 const code=host(env),trust=readBranchPinnedSignedSourceTrust(env,code),
  endpointSha256=env.P5_PRIMARY_FIDS_EXPECTED_ENDPOINT_SHA256;
 const aliases={},review={};
 // One optional/blocked actor must never destroy verified original SOURCE
 // evidence. Keep each lane fail-closed and preserve precise HOLD labels.
 for(const [alias,spec] of Object.entries({...scopeSpecs,...additionalScopeSpecs,WITNESS:witnessScopeSpec})){
  try{
   const raw=env[spec.url];
   if(typeof raw!=="string"||raw.length<30)fail("MISSING_EXISTING_ACTOR_"+alias);
   const expectedLogin=login(raw,spec.actor,trust);
   const observed=await readAlias({spec,raw,expectedLogin,endpointSha256});
   // Never insert a held/partial new contract into the candidate plan.
   if(observed.reviewCandidateUsable)aliases[alias]={actor:spec.actor,databaseUrlEnv:spec.url,endpointSha256,
    expectedLogin,functions:observed.functions,tables:observed.tables,maxConnections:1};
   review[alias]={functionPins:observed.functions.length,tablePins:observed.tables.length,
    positiveFunctions:observed.positiveFunctions,positiveTables:observed.positiveTables,
    missingAllowlisted:observed.missingAllowlisted,
    reviewCandidateUsable:observed.reviewCandidateUsable};
  }catch(err){
   // No account/password or URL in an artifact or log. A failed login,
   // missing protected secret, or catalog mismatch cannot become approval.
   const message=typeof err?.message==="string"?err.message:"";
   const hold=/^UV022_(?:ROLE_CANDIDATE|ROLE|PROTECTED)_[A-Z0-9_]{3,90}$/.test(message)?
    message:"UV022_ROLE_CANDIDATE_ACTOR_UNVERIFIED";
   review[alias]={functionPins:0,tablePins:0,positiveFunctions:0,
    positiveTables:0,missingAllowlisted:[...spec.functions,...spec.tables],
    reviewCandidateUsable:false,hold};
  }
 }
 const plan={schema:"v39.uv022.protected-role-plan.v1",reviewedCodeSha:code,
  roles:aliases,sourceLimits:sourceLimits(trust)};
 const bytes=Buffer.from(JSON.stringify(plan));const digest=h(bytes);
 const lanes=classifyReviewLanes(review,Date.parse(sourceEndUtc)>Date.now());
 // A partially observed candidate is valuable to the reviewer but does not
 // grant new SQL authority. Parse only supported, wholly observed aliases.
 if(Object.keys(aliases).length>0)loadProtectedRolePlan(bytes,digest);
 return {plan,review:{schema:"uv022.role-plan-candidate-review-evidence.v1",
  releaseSha:code,reviewCandidateUsable:lanes.all,lanes,
  ownerApprovalGranted:false,independentCatalogReviewerApproval:false,
  sourceAccessNotAfter:sourceEndUtc,
  sourceRightsIndependentExpiryNotEstablishedHere:true,
  additionalScopeReadiness:Object.fromEntries([...Object.keys(additionalScopeSpecs),"WITNESS"].map(alias=>[alias,review[alias]?.reviewCandidateUsable===true])),
  actorEvidence:review,providerCalls:0,databaseWrites:0,
  secretsReadOnlyInProcess:true,secretValuesPrinted:false}};
}
export async function main(){
 if(process.argv.length!==3||process.argv[2]!=="--read-only-candidate")fail("USAGE");
 let result;try{result=await makeCandidate()}catch(e){
  const code=typeof e?.message==="string"?e.message:"";
  console.log(/^UV022_(?:ROLE_CANDIDATE|ROLE|PROTECTED)_[A-Z0-9_]{3,90}$/.test(code)?
   code:"UV022_ROLE_PLAN_CANDIDATE_READONLY_ERROR_NO_APPROVAL");
  console.log("UV022_ROLE_PLAN_CANDIDATE_HOLD_NO_APPROVAL_NO_PAID");
  if(!/^UV022_(?:ROLE_CANDIDATE|ROLE|PROTECTED)_[A-Z0-9_]{3,90}$/.test(code))process.exitCode=2;
  return;
 }
 // File private within this job until protected artifact transfer. No API
 // keys, DATABASE_URL, password, signing private key or original trust bytes.
 const root=join(process.env.RUNNER_TEMP,"uv022-role-plan-review");
 mkdirSync(root,{mode:0o700});
 const planBytes=Buffer.from(JSON.stringify(result.plan));
 writeFileSync(join(root,"role-plan-CANDIDATE-NOT-APPROVED.json"),planBytes,{mode:0o600,flag:"wx"});
 writeFileSync(join(root,"read-only-review-evidence.json"),
  JSON.stringify(result.review,null,2)+"\n",{mode:0o600,flag:"wx"});
 console.log("UV022_ROLE_PLAN_CANDIDATE_EVIDENCE_WRITTEN_NOT_APPROVAL");
 console.log("UV022_ROLE_PLAN_CANDIDATE_USABLE="+result.review.reviewCandidateUsable);
 console.log("UV022_ROLE_PLAN_SOURCE_REVIEW_CANDIDATE="+result.review.lanes.SOURCE);
 console.log("UV022_ROLE_PLAN_PRE_REVIEW_CANDIDATE="+result.review.lanes.PRE);
 console.log("UV022_ROLE_PLAN_CANDIDATE_ACTORS="+Object.keys(result.review.actorEvidence).length);
 for(const [alias,r] of Object.entries(result.review.actorEvidence))
  console.log("UV022_ROLE_CANDIDATE_ALIAS "+alias+" "+(r.reviewCandidateUsable?"READY_FOR_REVIEW":"HOLD_NEEDS_REVIEW")+
   (r.hold?" "+r.hold:"")+
   " FUNCTION_PINS="+r.functionPins+" TABLE_PINS="+r.tablePins);
 console.log("UV022_ROLE_PLAN_CANDIDATE_NO_PROVIDER_NO_DB_WRITES");
 if(!result.review.reviewCandidateUsable)console.log("UV022_ROLE_PLAN_CANDIDATE_HOLD_NO_APPROVAL_NO_PAID");
}
if(process.argv[1]&&process.argv[1].endsWith("uv022-protected-sql-plan-candidate-readonly.mjs")){
 main().catch(()=>{console.log("UV022_ROLE_PLAN_CANDIDATE_HOLD_NO_SECRETS_PRINTED");process.exitCode=2});
}
