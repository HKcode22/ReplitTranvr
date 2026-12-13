// I244/T241/C008 — actual protected FREE ADS-B worker, no paid credentials.
// A signature + owner-installed exact scope digest + restricted SQL actors
// are required. No automatic promotion of conditional positions to labels.
import pg from "pg";
import {createHash,createPublicKey,verify} from "node:crypto";
import {pathToFileURL} from "node:url";
import {sameP6NeonDatabaseEndpoint} from "../server/lib/disruption/phase6SameNeonEndpoint_v39.ts";
import {makeP5Stage28DedicatedRolePool} from "../server/lib/disruption/phase5Stage28DedicatedRolePool_v39.ts";
import {readAdsbConditionalStudyRosterV39} from "../server/lib/disruption/phase6AdsbConditionalStudyRoster_v39.mjs";
import {createAdsbStudyLedgerPortsV39,runAdsbStudyRuntimeAreaV39} from "../server/lib/disruption/phase6AdsbStudyTransport_v39.mjs";
import {createAdsbConditionalCandidatePortsV39} from "../server/lib/disruption/phase6AdsbCandidateCustody_v39.mjs";
const SHA=/^[a-f0-9]{64}$/,CODE=/^[a-f0-9]{40}$/;
const hash=b=>createHash("sha256").update(b).digest("hex");
const hold=()=>{throw Error("ADSB_PROTECTED_WORKER_HOLD");};
const instant=v=>typeof v==="string"&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString()===v?Date.parse(v):NaN;
const one=x=>x?.rows?.length===1?x.rows[0]:hold();
const groups=["phase6_adsb_writer_v39","phase6_adsb_reader_v39","phase6_adsb_expiry_v39"];
const login=role=>role.replace("_v39","_login_v39");
function decode(v,max){
 if(typeof v!=="string"||v.length<1||v.length>max*2||!/^[A-Za-z0-9+/]+={0,2}$/.test(v))hold();
 const b=Buffer.from(v,"base64");if(b.length>max||b.toString("base64")!==v)hold();return b;
}
// Signed scope verification does not need the transport credential. Only
// the actual collecting worker must authenticate an ADHOC key.
export function verifyAdsbLiveScopeDocumentV39(env,nowUtc){
 const b=decode(env.P6_ADSB_SCOPE_BASE64,16000),sig=decode(env.P6_ADSB_SCOPE_SIGNATURE_BASE64,64);
 const key=createPublicKey(decode(env.P6_ADSB_SCOPE_REVIEWER_PUBLIC_KEY_BASE64,4000));
 if(sig.length!==64||key.asymmetricKeyType!=="ed25519"||hash(key.export({type:"spki",format:"der"}))!==env.P6_ADSB_SCOPE_REVIEWER_FINGERPRINT_SHA256||
  hash(b)!==env.P6_ADSB_SCOPE_SHA256||!verify(null,b,key,sig))hold();
 const s=JSON.parse(b.toString("utf8")),now=instant(nowUtc);
 const allowed=["schema","manifestSha256","fidsRightsReviewSha256","conditionalProtocolSha256","sourceRightsReviewSha256","retentionReviewSha256","validFromUtc","validUntilUtc","dailyMax","areas","apiMode","odblAndFidsUseRightsVerified","liveSourceAccessVerified","allowConditionalServiceCandidateTracking"];
 if(!s||Object.keys(s).sort().join("|")!==allowed.sort().join("|")||s.schema!=="v39.phase6b.adsb.live-scope.v1"||
  !["manifestSha256","fidsRightsReviewSha256","conditionalProtocolSha256","sourceRightsReviewSha256","retentionReviewSha256"].every(k=>SHA.test(s[k]??""))||
  s.manifestSha256!==env.V39_P5_MANIFEST_SHA256||s.fidsRightsReviewSha256!==env.V39_P5_RIGHTS_SHA256||
  s.odblAndFidsUseRightsVerified!==true||s.liveSourceAccessVerified!==true||s.allowConditionalServiceCandidateTracking!==true||
  !Number.isFinite(now)||!(instant(s.validFromUtc)<=now&&now<instant(s.validUntilUtc))||
  instant(s.validUntilUtc)-instant(s.validFromUtc)>32*86400000||
  !Number.isSafeInteger(s.dailyMax)||s.dailyMax<1||s.dailyMax>384||
  !["KEYLESS","ADHOC"].includes(s.apiMode)||!Array.isArray(s.areas)||s.areas.length<1||s.areas.length>4||
  new Set(s.areas.map(a=>a?.areaId)).size!==s.areas.length||
  !s.areas.every(a=>a&&Object.keys(a).sort().join("|")==="airportIcao|areaId|lat|lon|radiusNm"&&/^[A-Z]{4}$/.test(a.airportIcao)&&/^[A-Z0-9_-]{1,32}$/.test(a.areaId)&&Number.isFinite(a.lat)&&Math.abs(a.lat)<=90&&Number.isFinite(a.lon)&&Math.abs(a.lon)<=180&&Number.isFinite(a.radiusNm)&&a.radiusNm>0&&a.radiusNm<=250))hold();
 return Object.freeze({...s,reviewSha256:hash(b),independentlyVerified:true,stopClear:true});
}
export function authenticateAdsbLiveScopeV39(env,nowUtc){
 const s=verifyAdsbLiveScopeDocumentV39(env,nowUtc);
 const apiKey=env.P6_ADSB_LOL_API_KEY??"";
 // Installing a future adhoc key must not break an already reviewed keyless
 // scope. The transport only receives the key when that scope says ADHOC.
 if(s.apiMode==="ADHOC"&&(typeof apiKey!=="string"||! /^[A-Za-z0-9._~+\/=-]{8,512}$/.test(apiKey)))hold();
 return s;
}
export function admitAdsbProtectedWorkerV39(env,mode){
 if(!["collect","expire","verify-actors"].includes(mode)||env.GITHUB_ACTIONS!=="true"||env.GITHUB_REPOSITORY!=="HKcode22/ReplitTranvr"||
  env.GITHUB_REF!=="refs/heads/main"||env.GITHUB_RUN_ATTEMPT!=="1"||env.GITHUB_ACTOR!=="HKcode22"||env.GITHUB_TRIGGERING_ACTOR!=="HKcode22"||
  !["schedule","workflow_dispatch"].includes(env.GITHUB_EVENT_NAME)||!CODE.test(env.GITHUB_SHA??"")||
  env.P6_PHASE5B_RUNTIME_EXECUTABLE_SHA!==env.GITHUB_SHA||env.P6_ADSB_EXPIRY_ENABLED!=="true"||
  env.ADB_AUTO_COLLECT!=="0"||env.V39_PHASE6_PROCESS_ARMED!=="0"||env.V39_PHASE6_OWNER_APPROVED!=="0"||env.NODE_TLS_REJECT_UNAUTHORIZED==="0"||
  [env.DATABASE_URL,env.DATABASE_RUNTIME_URL,env.V39_DATABASE_RUNTIME_URL,env.AERODATABOX_API_KEY,env.RAPIDAPI_KEY,env.AERODATABOX_WEBHOOK_SECRET].some(Boolean))hold();
 if(mode==="collect"){
  if(env.P6_ADSB_COLLECT_ENABLED!=="true"||env.P6_ADSB_EXPIRY_DATABASE_URL)hold();
 }else if(mode==="verify-actors"){
  // Explicit manual metadata-only commissioning, never collection or expiry.
  if(env.GITHUB_EVENT_NAME!=="workflow_dispatch"||!["","false",undefined].includes(env.P6_ADSB_COLLECT_ENABLED)||
     !env.P6_ADSB_WRITER_DATABASE_URL||!env.P6_ADSB_READER_DATABASE_URL||
     [env.P6_ADSB_EXPIRY_DATABASE_URL,env.V39_P5_SOURCE_DATABASE_URL,env.V39_P5_MANIFEST_SHA256,env.V39_P5_RIGHTS_SHA256,
      env.P6_ADSB_LOL_API_KEY,env.P6_ADSB_SCOPE_BASE64,env.P6_ADSB_SCOPE_SIGNATURE_BASE64,env.P6_ADSB_SCOPE_REVIEWER_PUBLIC_KEY_BASE64,
      env.P6_ADSB_SCOPE_SHA256,env.P6_ADSB_SCOPE_REVIEWER_FINGERPRINT_SHA256].some(Boolean))hold();
 }else if([env.P6_ADSB_WRITER_DATABASE_URL,env.V39_P5_SOURCE_DATABASE_URL,env.P6_ADSB_LOL_API_KEY,env.P6_ADSB_SCOPE_BASE64,env.P6_ADSB_SCOPE_SIGNATURE_BASE64].some(Boolean))hold();
}
function checkedUrl(raw,expected,anchor){
 const u=new URL(raw??"");
 if(!sameP6NeonDatabaseEndpoint(u,anchor??u)||decodeURIComponent(u.username)!==expected||!u.password||
  u.searchParams.getAll("sslmode").length!==1||!["require","verify-full"].includes(u.searchParams.get("sslmode"))||
  [...u.searchParams.keys()].some(k=>!["sslmode","channel_binding"].includes(k))||
  (u.searchParams.has("channel_binding")&&(u.searchParams.getAll("channel_binding").length!==1||u.searchParams.get("channel_binding")!=="require")))hold();
 u.searchParams.set("sslmode","verify-full");return u;
}
async function connectActor(raw,role,anchor,readOnly=false){
 const url=checkedUrl(raw,login(role),anchor);
 const c=new pg.Client({connectionString:url.toString(),connectionTimeoutMillis:8000,query_timeout:25000,...(readOnly?{options:"-c default_transaction_read_only=on"}:{})});
 try{
  await c.connect();
  const a=one(await c.query("SELECT current_database()='neondb' db,current_user=session_user AND session_user=$1 exact,NOT pg_is_in_recovery() primary,current_setting('server_version_num')::int version,rolcanlogin AND NOT rolsuper AND NOT rolcreatedb AND NOT rolcreaterole AND NOT rolreplication AND NOT rolbypassrls AND NOT rolinherit restricted,(SELECT count(*)::int FROM pg_auth_members m WHERE m.member=r.oid) memberships,EXISTS(SELECT 1 FROM pg_auth_members m JOIN pg_roles g ON g.oid=m.roleid WHERE m.member=r.oid AND g.rolname=$2 AND NOT g.rolcanlogin AND NOT g.rolsuper AND NOT g.rolcreaterole AND NOT g.rolbypassrls AND NOT m.admin_option AND NOT m.inherit_option AND m.set_option) member FROM pg_roles r WHERE r.rolname=session_user",[login(role),role]));
  if(!a.db||!a.exact||!a.primary||a.version<160000||a.version>=170000||!a.restricted||a.memberships!==1||!a.member)hold();
  const reach=one(await c.query("SELECT count(*)::int n FROM pg_roles WHERE rolname=ANY($1::text[]) AND (pg_has_role(session_user,oid,'SET') OR pg_has_role(session_user,oid,'USAGE'))",[groups]));if(reach.n!==1)hold();
  await c.query("SET ROLE "+role);
  const v=one(await c.query("SELECT current_user=$1 exact,NOT has_schema_privilege(current_user,'phase6_private','CREATE') AND NOT has_schema_privilege(current_user,'clean','CREATE') AND NOT has_database_privilege(current_user,current_database(),'CREATE') isolated,NOT EXISTS(SELECT 1 FROM pg_class t JOIN pg_namespace n ON n.oid=t.relnamespace WHERE n.nspname IN ('clean','phase6_private') AND t.relkind IN ('r','p','v','m','f') AND (has_any_column_privilege(current_user,t.oid,'SELECT,INSERT,UPDATE,REFERENCES') OR has_table_privilege(current_user,t.oid,'DELETE,TRUNCATE,TRIGGER'))) no_direct_tables",[role]));
  if(!v.exact||!v.isolated||!v.no_direct_tables)hold();
  return {c,url};
 }catch(e){await c.end().catch(()=>{});throw e;}
}
// Exact reviewed V0128 function capability set, not a synthetic scope or
// an execution test of a mutation. Query catalog privileges only.
const adsbActorFunctionGroups=Object.freeze({
 writer:Object.freeze(["adsb_live_reserve_v39(text,text,text,timestamptz,date,integer)","adsb_live_finish_v39(text,text,text,timestamptz,date,integer,text,text,timestamptz)","adsb_live_commit_v39(text,text,text,timestamptz,date,integer,text,text,jsonb)"]),
 reader:Object.freeze(["adsb_live_admitted_v39(text,text,text,integer,text)","adsb_live_verify_reservation_v39(text,text,text,timestamptz,date,integer,text)","adsb_live_verify_finished_v39(text,text,text,timestamptz,date,integer,text,text,timestamptz)","adsb_live_verify_commit_v39(text,text,text,timestamptz,date,integer,text,integer)","adsb_live_status_v39()"]),
 expiry:Object.freeze(["adsb_live_expire_v39()"])
});
export async function verifyAdsbActorFunctionsV39(c,actor){
 if(!["writer","reader"].includes(actor))hold();
 const all=Object.values(adsbActorFunctionGroups).flat().map(n=>"phase6_private."+n),
  allowed=new Set(adsbActorFunctionGroups[actor].map(n=>"phase6_private."+n));
 const rows=(await c.query(`SELECT q.name,p.oid IS NOT NULL AS present,
  coalesce(has_function_privilege(current_user,p.oid,'EXECUTE'),false) AS executable,
  current_setting('transaction_read_only')='on' AS readonly
  FROM unnest($1::text[]) AS q(name)
  LEFT JOIN pg_proc p ON p.oid=to_regprocedure(q.name)`,[all])).rows;
 if(!Array.isArray(rows)||rows.length!==all.length||new Set(rows.map(x=>x?.name)).size!==all.length||
    rows.some(x=>!all.includes(x?.name)||x.present!==true||x.readonly!==true||x.executable!==allowed.has(x.name)))hold();
 return allowed.size;
}
// Adapt the already tested fixed SQL calls to the exact live definer
// wrappers. Any unknown statement is rejected, not passed through.
const map=Object.freeze({
 adsb_study_reserve_v39:"adsb_live_reserve_v39",
 adsb_study_verify_reservation_v39:"adsb_live_verify_reservation_v39",
 adsb_study_finish_v39:"adsb_live_finish_v39",
 adsb_study_verify_finished_v39:"adsb_live_verify_finished_v39",
 adsb_candidate_commit_v39:"adsb_live_commit_v39",
 adsb_candidate_verify_v39:"adsb_live_verify_commit_v39"
});
export function adsbLiveSqlPortV39(client){
 return {query(sql,p){
  const names=String(sql).match(/phase6_private\.[a-z0-9_]+/g);
  if(!names||names.length!==1)hold();const n=names[0].split(".")[1];if(!Object.hasOwn(map,n))hold();
  return client.query(sql.replace(names[0],"phase6_private."+map[n]),p);
 }};
}
const clock=async c=>new Date(one(await c.query("SELECT clock_timestamp() at")).at).toISOString();
const status=async c=>one(await c.query("SELECT phase6_private.adsb_live_status_v39() v")).v;
// PostgreSQL jsonb_build_object emits timestamptz text with an explicit
// offset. Accept that representation, but never a missing, malformed,
// ambiguous local or nonfinite receipt clock.
const receiptClock=v=>typeof v==="string"&&/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,6})?(?:Z|[+-]\d{2}:\d{2})$/.test(v)?Date.parse(v):NaN;
export function verifyAdsbExpiryReadbackV39(before,startedUtc,deleted,after){
 const start=receiptClock(startedUtc),previous=receiptClock(before?.observedAtUtc),
  observed=receiptClock(after?.observedAtUtc),last=receiptClock(after?.lastExpiryUtc);
 const count=typeof deleted==="number"?deleted:typeof deleted==="string"&&/^\d+$/.test(deleted)?Number(deleted):NaN;
 if(![start,previous,observed,last].every(Number.isFinite)||previous>start||last<start||last>observed||
    !Number.isSafeInteger(count)||count<0||!Number.isSafeInteger(before?.dueCandidates)||before.dueCandidates<0||
    after?.dueCandidates!==0||after.lastDeletedCandidates!==count)hold();
 return count;
}
const admitted=async(c,s,area)=>one(await c.query("SELECT phase6_private.adsb_live_admitted_v39($1,$2,$3,$4,$5) ok",[s.manifestSha256,s.reviewSha256,area,s.dailyMax,s.fidsRightsReviewSha256])).ok===true;
export function applyAdsbExpiryMarginV39(roster,scope,nowUtc){
 const now=instant(nowUtc);if(!Number.isFinite(now)||!Array.isArray(roster))hold();
 return roster.flatMap(r=>{
  const deadline=Math.min(instant(r.sourceExpiresAtUtc)-30*60000,instant(r.observeUntilUtc),instant(scope.validUntilUtc));
  if(!Number.isFinite(deadline)||deadline<=now)return [];
  const expires=Math.min(instant(r.sourceExpiresAtUtc)-30*60000,instant(scope.validUntilUtc));
  return [{...r,observeUntilUtc:new Date(deadline).toISOString(),sourceExpiresAtUtc:new Date(expires).toISOString()}];
 });
}
// Separate a known duplicate slot from shared provider quota/backoff and
// genuinely uncertain acknowledgement. Never retry an area in its slot.
export function classifyAdsbAreaResultV39(r){
 if(!r||typeof r.status!=="string")return "HOLD";
 if(r.status==="ADSB_RESERVATION_NOT_NEW_OR_UNKNOWN_NO_REPLAY"){
  if(r.reservationDisposition==="HOLD_ALREADY_RESERVED_NO_REPLAY")return "CONTINUE";
  if(["HOLD_SHARED_PROVIDER_BACKOFF","HOLD_PROJECT_DAILY_LIMIT"].includes(r.reservationDisposition))return "STOP_NORMAL";
  return "HOLD";
 }
 if(r.sharedBackoffCommitted===true)return "STOP_NORMAL";
 // Local elapsed-target outcomes can continue to another area ONLY
 // after the existing request ledger has independently read back the
 // exact terminal outcome. Unknown ACK, slot, STOP, transport, source
 // or shared admission failures are not local elapsed-target outcomes.
 if(r.status==="ADSB_RESERVED_TARGETS_ELAPSED_NO_GET_NO_REPLAY")
  return r.publicGetAttempts===0&&r.requestLedgerOutcome==="NO_GET"&&r.requestLedgerReadbackVerified===true&&r.sharedBackoffCommitted===false?"CONTINUE":"HOLD";
 if(r.status==="ADSB_ALL_MATCHES_ELAPSED_NO_COMMIT_NO_REPLAY")
  return r.publicGetAttempts===1&&r.requestLedgerOutcome==="HTTP_RESPONSE"&&r.requestLedgerReadbackVerified===true&&r.sharedBackoffCommitted===false&&
   Number.isSafeInteger(r.matched)&&r.matched>0&&r.expiredBeforeCommit===r.matched&&r.candidateRowsVerified===undefined?"CONTINUE":"HOLD";
 if(["ADSB_NO_LINKED_STUDY_TARGETS","ADSB_NO_UNAMBIGUOUS_MATCH_NO_REPLAY","ADSB_CANDIDATE_COMMIT_READBACK_VERIFIED"].includes(r.status))return "CONTINUE";
 return "HOLD";
}
export async function runAdsbProtectedWorkerV39(env,mode){
 admitAdsbProtectedWorkerV39(env,mode);
 let reader,writer,expiry,source;
 try{
  reader=await connectActor(env.P6_ADSB_READER_DATABASE_URL,groups[1],undefined,mode==="verify-actors");
  if(mode==="verify-actors"){
   writer=await connectActor(env.P6_ADSB_WRITER_DATABASE_URL,groups[0],reader.url,true);
   const readerFunctions=await verifyAdsbActorFunctionsV39(reader.c,"reader");
   const writerFunctions=await verifyAdsbActorFunctionsV39(writer.c,"writer");
   return {status:"ADSB_RESTRICTED_WRITER_READER_METADATA_VERIFIED",observedAtUtc:await clock(reader.c),
    readerFunctions,writerFunctions,actualRestrictedLoginAuthenticationVerified:true,exactListedFunctionAclVerified:true,
    actualWriteVerified:false,actualScopeSignatureVerified:false,providerCalls:0,databaseWrites:0};
  }
  if(mode==="expire"){
   expiry=await connectActor(env.P6_ADSB_EXPIRY_DATABASE_URL,groups[2],reader.url);
   const before=await status(reader.c);
   const started=await clock(reader.c);
   const deleted=one(await expiry.c.query("SELECT phase6_private.adsb_live_expire_v39() n")).n;
   const after=await status(reader.c);
   const verifiedDeleted=verifyAdsbExpiryReadbackV39(before,started,deleted,after);
   return {status:"ADSB_DUE_ONLY_EXPIRY_READBACK_VERIFIED",deleted:verifiedDeleted,beforeDue:before.dueCandidates,after,providerCalls:0};
  }
  const s=authenticateAdsbLiveScopeV39(env,await clock(reader.c));
  // Refuse network before any durable reservation unless the exact scope is
  // installed and the separate retention heartbeat is fresh.
  for(const area of s.areas)if(!await admitted(reader.c,s,area.areaId))hold();
  writer=await connectActor(env.P6_ADSB_WRITER_DATABASE_URL,groups[0],reader.url);
  const src=checkedUrl(env.V39_P5_SOURCE_DATABASE_URL,"phase5_p5_source_login_20261108",reader.url);
  source=new pg.Pool({connectionString:src.toString(),max:1,connectionTimeoutMillis:8000,query_timeout:25000});
  const pool=makeP5Stage28DedicatedRolePool(source,{group:"source",reviewedDedicatedLogin:"phase5_p5_source_login_20261108",forbiddenApplicationLogin:"phase5_runtime_application_login"});
  const actual=await readAdsbConditionalStudyRosterV39(pool,s);
  const roster=applyAdsbExpiryMarginV39(actual.privateRoster,s,await clock(reader.c));
  const w=adsbLiveSqlPortV39(writer.c),r=adsbLiveSqlPortV39(reader.c);
  const ledger=createAdsbStudyLedgerPortsV39(w,r),candidate=createAdsbConditionalCandidatePortsV39(w,r,s);
  const results=[];
  for(const area of s.areas){
   const custody={...candidate,readAuthenticatedScope:async()=>await admitted(reader.c,s,area.areaId)?s:null,
    readScopedOriginalRoster:async()=>roster,clockUtc:()=>clock(reader.c),
    verifyStillAdmitted:async k=>await admitted(reader.c,s,k.areaId)};
   const result=await runAdsbStudyRuntimeAreaV39({custody,ledger,apiKey:s.apiMode==="ADHOC"?env.P6_ADSB_LOL_API_KEY:undefined},area.areaId);
   results.push({areaId:area.areaId,...result});
   if(classifyAdsbAreaResultV39(result)!=="CONTINUE")break;
  }
  const final=await status(reader.c);
  return {status:"ADSB_STUDY_TICK_OBSERVED",rosterCounts:actual.counts,eligibleRowsAfterMargin:roster.length,
   publicGetAttempts:results.reduce((n,r)=>n+r.publicGetAttempts,0),candidateRowsVerified:results.reduce((n,r)=>n+(r.candidateRowsVerified??0),0),
   results,ledger:final,paidProviderCalls:0,actualMovementOrEtaCertified:false,physicalOutcomeCertified:false};
 }finally{await Promise.allSettled([reader?.c.end(),writer?.c.end(),expiry?.c.end(),source?.end()]);}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 try{
  if(process.argv.length!==3)hold();
  const r=await runAdsbProtectedWorkerV39(process.env,process.argv[2]);console.log(JSON.stringify(r));
  if(r.status==="ADSB_STUDY_TICK_OBSERVED"&&r.results.some(x=>classifyAdsbAreaResultV39(x)==="HOLD"))process.exitCode=2;
 }catch{console.error("ADSB_PROTECTED_WORKER_HOLD_NO_AUTO_REPLAY");process.exitCode=2;}
}
