import test from "node:test";
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {mkdtempSync,mkdirSync,readFileSync,readdirSync,rmSync,statSync,symlinkSync,writeFileSync} from "node:fs";
import {tmpdir} from "node:os";
import {dirname,join,resolve} from "node:path";
import {spawnSync} from "node:child_process";
import {fileURLToPath} from "node:url";
import {
 PILOT_REPO,PILOT_WORKFLOW,PILOT_MANIFEST,PILOT_PLAN_PATH,PILOT_PLAN_SHA256,PILOT_DAY8_PLAN_PATH,PILOT_DAY8_PLAN_SHA256,PILOT_DAY6_PLAN_PATH,PILOT_DAY6_PLAN_SHA256,PILOT_DAY7_PLAN_PATH,PILOT_DAY7_PLAN_SHA256,PILOT_CALENDAR,PILOT_PRESERVATION_SQL,
 DAY8_R3_TEST,DAY8_R3_T6,DAY8_R3_T90,DAY8_R3_MAIN,validateDistinctR3Grant,distinctR3PriorScopes,validateDistinctR3PriorWaves,requireDistinctR3PriorEvidence,readProspectivePilotScope,projectProspectivePilotReadiness,makeProspectivePilotChildInputs,
 projectProspectivePilotPreservation,readProspectivePilotOwner,runProspectivePilotOwner,dispatchProspectivePilotWaveOnce,prospectivePilotGithubEnv,prospectivePilotProductionDatabaseUrl
} from "../scripts/v39_phase5b_prospective_source_pilot_owner.mjs";

const HEAD="a".repeat(40),H=x=>createHash("sha256").update(x).digest("hex"),ROOT="repos/"+PILOT_REPO;
const PRE_FLAGS={P6_PRIVATE_LATER_ENROLL_ENABLED:"1",P6_PRIVATE_LATER_ENROLL_SCHEDULE_ENABLED:"1",P6_PRIVATE_T24_ENROLL_ENABLED:"1",P6_PRIVATE_T24_ENROLL_SCHEDULE_ENABLED:"1",
 P6_PRIVATE_CURRENT_PRE_SCHEDULE_ENABLED:"1",P5_CD_GH_PRE_SCHEDULE_ENABLED:"1",P6_PRIVATE_T24_EXECUTION_ENABLED:"1",P5_CD_GH_T24_SCHEDULE_ENABLED:"1",P6_T24_CUSTODY_ENABLED:"1",P5_T24_AUTO_DISPATCH_ENABLED:"false"};
const SCOPE=readProspectivePilotScope("T-24h"),NOW=Date.parse("2026-11-29T14:30:00.000Z"),AT=new Date(NOW).toISOString();
const PRESERVED_AT="2026-11-29T16:15:00.000Z";
const raw=x=>Buffer.from(JSON.stringify(x));
function preparedRows(){return SCOPE.queryKeys.map((key,i)=>({query_digest:H(key),query_key:key,manifest_sha256:PILOT_MANIFEST,
 run_day_index:5,slot_id:key.split(".")[2],horizon:"T-24h",state:"PREPARED",github_run_id:"00000",planned_dispatch_utc:SCOPE.plannedDispatchUtc,
 hard_latest_dispatch_utc:"2026-11-29T15:47:00.000Z",prediction_cutoff_utc:"2026-11-29T16:00:00.000Z",api_units_per_attempt:2,max_physical_attempts:1,
 existing_attempt_sha256:null,existing_prearm_sha256:null,existing_original_population_query_id:null}));}
function fixturePlanning(){
 const queries=preparedRows(),path="data-collection/phase5/frozen/source_day05_t24_first_fixture.json";
 const registry={schema:"v39.phase5.signed-per-day-source-batch-readonly.v1",runDayIndex:5,manifestSha256:PILOT_MANIFEST,
  entries:queries.map(q=>({filePath:"data-collection/phase5/frozen/sourceq_day05_"+q.slot_id+"_first_fixture.json",expectedPacketSha256:H("packet"+q.query_key),expectedQueryDigestSha256:q.query_digest}))};
 const regBytes=raw(registry),entry={lane:"SOURCE",runDayIndex:5,shardIndex:1,filePath:path,fileSha256:H(regBytes),
  publishedAtUtc:"2026-11-29T04:00:00.000Z",notBeforeUtc:"2026-11-29T13:45:00.000Z",hardLatestUtc:"2026-11-29T16:15:00.000Z",
  reviewEvidenceSha256:H("evidence"),sourceRegistryFilePath:null,sourceRegistrySha256:null};
 const index={schema:"v39.phase6.run-day-scoped-append-only-index.v1",runDayIndex:5,revision:1,previousIndexSha256:null,
  manifestSha256:PILOT_MANIFEST,calendarSha256:H("calendar"),reviewedCodeSha:"9c9cddb1aaeb04934d94af2937ee158e6d991f6c",
  reviewedReleaseSha256:H("release"),reviewedRightsSha256:H("rights"),entries:[entry]};
 const bytes=raw(index),review={runDayIndex:5,indexRevision:1,indexSha256:H(bytes),previousIndexSha256:null,
  manifestSha256:PILOT_MANIFEST,calendarSha256:index.calendarSha256,reviewedCodeSha:index.reviewedCodeSha,
  releaseSha256:index.reviewedReleaseSha256,rightsSha256:index.reviewedRightsSha256,
  reviewedAtUtc:"2026-11-29T04:00:00.000Z",validUntilUtc:"2026-12-01T20:00:00.000Z",retentionNotAfterUtc:"2026-12-01T20:00:00.000Z"};
 const base={run_day_index:5,manifest_sha256:PILOT_MANIFEST,committed_at_utc:"2026-11-29T04:00:01.000Z",retention_not_after_utc:review.retentionNotAfterUtc};
 return {queries,indexRow:{...base,revision:1,content_sha256:H(bytes),payload_bytes:bytes,review_wire_bytes:raw({review,signatureBase64:"shape-is-not-signer-authority"})},
  registryRows:[{...base,logical_path:path,shard_index:1,kind:"SOURCE_DAY_REGISTRY",content_sha256:H(regBytes),payload_bytes:regBytes}]};
}
function observation(){
 const f=fixturePlanning(),r=projectProspectivePilotReadiness(SCOPE,f.queries,AT,4,288);
 return Object.freeze(Object.defineProperty(r,"privateChildInputs",{value:makeProspectivePilotChildInputs(SCOPE,f.queries,f.indexRow,f.registryRows,AT),enumerable:false}));
}
function preservationRows(){return preparedRows().map((q,i)=>({query_digest:q.query_digest,query_key:q.query_key,reserved:true,reserved_units:2,bound:true,timely_bound:true,
 pre_rows:i===0?1:0,cutoff_safe_pre_rows:i===0?1:0,verified_pre_rows:i===0?1:0,durable_packet_b_rows:i===0?1:0,
 conditional_packet_b_rows:i===0?1:0,witnessed_conditional_packet_b_rows:i===0?1:0,witnessed_packet_b_rows:i===0?1:0,bound_member_observations:3,uncertain_rows:0,
 evidence_expires_at_utc:i===0?"2026-11-30T14:45:00.000Z":null}));}
function emptyPreservationRows(){return preservationRows().map(r=>({...r,reserved:false,reserved_units:0,bound:false,timely_bound:false,
 pre_rows:0,cutoff_safe_pre_rows:0,verified_pre_rows:0,durable_packet_b_rows:0,conditional_packet_b_rows:0,witnessed_conditional_packet_b_rows:0,witnessed_packet_b_rows:0,bound_member_observations:null,evidence_expires_at_utc:null}));}

test("frozen Day5 timing and exact four-slot original request cap remain unchanged",()=>{
 assert.equal(H(readFileSync(PILOT_PLAN_PATH)),PILOT_PLAN_SHA256);
 for(const [h,first] of [["T-24h","2026-11-29T15:45:00.000Z"],["T-6h","2026-11-30T09:45:00.000Z"],["T-90m","2026-11-30T14:15:00.000Z"]]){
  const s=readProspectivePilotScope(h);assert.equal(s.plannedDispatchUtc,first);assert.equal(s.maximumChildDispatches,4);assert.equal(s.maximumApiUnits,8);
  assert.equal(s.queryKeys.length,4);assert.equal(s.preparationOpensUtc,"2026-11-29T03:45:00.000Z");
 }
 const changed=JSON.parse(readFileSync(PILOT_PLAN_PATH));changed.templates[0].scheduledRequestUtc=AT;
 assert.throws(()=>readProspectivePilotScope("T-24h",raw(changed)),/EXACT_PLANNING_BYTES/);
 assert.throws(()=>readProspectivePilotScope("T24"),/FROZEN_DAY5_PLAN/);
});
test("Day8 SOURCE pilot scope follows exact paired plan bytes and original windows",()=>{
 assert.equal(H(readFileSync(PILOT_DAY8_PLAN_PATH)),PILOT_DAY8_PLAN_SHA256);
 const scope=readProspectivePilotScope("T-24h",undefined,8);
 assert.equal(scope.runDayIndex,8);assert.equal(scope.preparedTemplateCount,192);
 assert.equal(scope.serviceStartUtc,"2026-12-03T04:00:00.000Z");
 assert.equal(scope.plannedDispatchUtc,"2026-12-02T03:45:00.000Z");
 assert.equal(scope.preparationOpensUtc,"2026-12-01T16:00:00.000Z");
 assert.equal(scope.prearmOpensUtc,"2026-12-02T02:15:00.000Z");
 assert.equal(scope.prearmClosesUtc,"2026-12-02T03:30:00.000Z");
 const rows=scope.queryKeys.map((key,i)=>({query_digest:H(key),query_key:key,manifest_sha256:PILOT_MANIFEST,run_day_index:8,
  slot_id:key.split(".")[2],horizon:"T-24h",state:"PREPARED",github_run_id:"00000",planned_dispatch_utc:scope.plannedDispatchUtc,
  hard_latest_dispatch_utc:"2026-12-02T03:57:00.000Z",prediction_cutoff_utc:"2026-12-02T04:00:00.000Z",api_units_per_attempt:2,max_physical_attempts:1,
  existing_attempt_sha256:null,existing_prearm_sha256:null,existing_original_population_query_id:null}));
 const readiness=projectProspectivePilotReadiness(scope,rows,scope.prearmOpensUtc,4,192);
 assert.equal(readiness.status,"READY_FIRST_WINDOW_CHILD_ADMISSION_REQUIRED");
 assert.equal(readiness.eligibleForDispatch,true);
 assert.equal(readProspectivePilotScope("T-24h").runDayIndex,5,"Day5 remains the default scope");
});
test("preparation and prearm waits never retime or invent an already prepared day",()=>{
 assert.equal(projectProspectivePilotReadiness(SCOPE,[],AT,0,0).status,"WAIT_ORIGINAL_EARLY_DRAW");
 assert.equal(projectProspectivePilotReadiness(SCOPE,[],AT,4,0).status,"WAIT_ORIGINAL_DAY_PREPARATION");
 const first=projectProspectivePilotReadiness(SCOPE,preparedRows(),"2026-11-29T14:14:59.999Z",4,288);
 assert.equal(first.eligibleForDispatch,false);assert.equal(first.nextEligibleAtUtc,SCOPE.prearmOpensUtc);
 assert.equal(projectProspectivePilotReadiness(SCOPE,preparedRows(),SCOPE.prearmOpensUtc,4,288).eligibleForDispatch,true);
 assert.equal(projectProspectivePilotReadiness(SCOPE,preparedRows(),SCOPE.prearmClosesUtc,4,288).eligibleForDispatch,true);
 assert.equal(projectProspectivePilotReadiness(SCOPE,preparedRows(),"2026-11-29T15:30:00.001Z",4,288).status,"MISSED_ORIGINAL_PREARM_WINDOW_NO_BACKFILL");
});
for(const [name,mutate] of [
 ["one missing slot",a=>a.pop()],["duplicate digest",a=>{a[1].query_digest=a[0].query_digest;}],
 ["changed signed query",a=>{a[0].query_key="p6.d5.HUB.T-24h.s1.p1.r2";}],
 ["historical day",a=>{a[0].run_day_index=4;}],["extra unit",a=>{a[0].api_units_per_attempt=3;}],
 ["second attempt",a=>{a[0].max_physical_attempts=2;}],["retimed source",a=>{a[0].planned_dispatch_utc=AT;}],
 ["missing no-replay fact",a=>{delete a[0].existing_prearm_sha256;}]
])test("first-window selection refuses "+name,()=>{
 const rows=preparedRows();mutate(rows);assert.throws(()=>projectProspectivePilotReadiness(SCOPE,rows,AT,4,288),/HOLD_P5B_PROSPECTIVE_PILOT_/);
});
for(const field of ["existing_attempt_sha256","existing_prearm_sha256","existing_original_population_query_id"])
 test("existing "+field+" makes the whole pilot read-only, never retries other slots",()=>{
  const rows=preparedRows();rows[0][field]=H("existing");const r=projectProspectivePilotReadiness(SCOPE,rows,AT,4,288);
  assert.equal(r.eligibleForDispatch,false);assert.equal(r.status,"EXISTING_OR_STOPPED_FIRST_WINDOW_NO_REPLAY");
 });
test("exact retained SOURCE routing hints keep original stored-child admission",()=>{
 const f=fixturePlanning(),inputs=makeProspectivePilotChildInputs(SCOPE,f.queries,f.indexRow,f.registryRows,AT);
 assert.equal(inputs.length,4);for(const x of inputs){assert.equal(x.private_transport,"stored");assert.equal(x.day_index_sha256,f.indexRow.content_sha256);assert.equal(x.confirm,"ONE_SIGNED_SOURCE_CHILD_MAX_ONE_PAID_GET");}
 const entry=JSON.parse(f.indexRow.payload_bytes).entries[0];
 assert.equal(inputs[0].routing_intent_sha256,H(JSON.stringify(["phase6-reviewed-shard-handoff-v39","SOURCE",5,1,entry.filePath,entry.fileSha256,null,null,entry.notBeforeUtc,entry.hardLatestUtc])));
 assert.equal(JSON.stringify(observation()).includes("privateChildInputs"),false);
});
for(const [name,mutate] of [
 ["expired index",f=>{f.indexRow.retention_not_after_utc=AT;}],
 ["mutated index",f=>{f.indexRow.payload_bytes=Buffer.from(f.indexRow.payload_bytes.toString()+" ");}],
 ["wrong retained registry",f=>{f.registryRows[0].content_sha256=H("wrong");}],
 ["wrong source day",f=>{f.registryRows[0].run_day_index=4;}],
 ["missing source registry",f=>{f.registryRows=[];}],
 ["duplicate selected query",f=>{f.queries[1]=f.queries[0];}]
])test("routing hints refuse "+name,()=>{
 const f=fixturePlanning();mutate(f);assert.throws(()=>makeProspectivePilotChildInputs(SCOPE,f.queries,f.indexRow,f.registryRows,AT),/HOLD_/);
});
test("owner readback requires actual verified task, durable Packet B and T24 postcommit witness",()=>{
 const r=projectProspectivePilotPreservation(SCOPE,preservationRows(),PRESERVED_AT);
 assert.equal(r.status,"ACTUAL_CONDITIONAL_PRE_PACKET_B_OWNER_READBACK_CORROBORATED");assert.equal(r.reserved_units,8);
 assert.equal(r.actualPostEvidence,false);assert.equal(r.scientificFamilyClosureGranted,false);
 for(const k of ["witnessed_conditional_packet_b_rows","conditional_packet_b_rows","durable_packet_b_rows","verified_pre_rows"]){
  const rows=preservationRows(),keys=["pre_rows","cutoff_safe_pre_rows","verified_pre_rows","durable_packet_b_rows","conditional_packet_b_rows","witnessed_conditional_packet_b_rows"];
  for(const x of keys.slice(keys.indexOf(k)))rows[0][x]=0;
  rows[0].witnessed_packet_b_rows=rows[0].witnessed_conditional_packet_b_rows;
  assert.equal(projectProspectivePilotPreservation(SCOPE,rows,PRESERVED_AT).status,"ACTUAL_FIRST_WINDOW_SCIENTIFIC_EVIDENCE_STILL_OPEN");
 }
 const uncertain=preservationRows();uncertain[2].uncertain_rows=1;
 assert.equal(projectProspectivePilotPreservation(SCOPE,uncertain,PRESERVED_AT).status,"ACTUAL_FIRST_WINDOW_SCIENTIFIC_EVIDENCE_STILL_OPEN");
 assert.match(PILOT_PRESERVATION_SQL,/task_uncertainty/);assert.match(PILOT_PRESERVATION_SQL,/encode\(sha256\(f.packet_bytes\),'hex'\)/);
 assert.match(PILOT_PRESERVATION_SQL,/w.post_pre_commit_db_observed_at_utc<s.prediction_cutoff_utc/);
});
test("readback cannot count unreserved originals, extra queries or more fragments than verified PRE",()=>{
 for(const mutate of [a=>{a[0].reserved=false;a[0].reserved_units=0;},a=>a.push({...a[0]}),a=>{a[0].verified_pre_rows=0;}]){
  const rows=preservationRows();mutate(rows);assert.throws(()=>projectProspectivePilotPreservation(SCOPE,rows,PRESERVED_AT),/READBACK_/);
 }
});
test("positive readback cannot precede the signed source request or outlive live evidence",()=>{
 assert.throws(()=>projectProspectivePilotPreservation(SCOPE,preservationRows(),AT),/BEFORE_ORIGINAL_SOURCE/);
 const expired=preservationRows();expired[0].evidence_expires_at_utc=PRESERVED_AT;
 assert.throws(()=>projectProspectivePilotPreservation(SCOPE,expired,PRESERVED_AT),/EVIDENCE_EXPIRED/);
 assert.equal(projectProspectivePilotPreservation(SCOPE,emptyPreservationRows(),AT).reservations,0);
});

function dbFixture(fault=""){
 const f=fixturePlanning(),calls=[];let rollback=0;
 if(fault==="fullDayIndex"){
  const index=JSON.parse(f.indexRow.payload_bytes),first=index.entries[0];
  for(let i=1;i<14;i++){
   const start=i===1?Date.parse("2026-11-29T11:00:00.000Z"):Date.parse("2026-11-29T16:00:00.000Z")+i*3600000;
   index.entries.push({...first,shardIndex:i+1,filePath:`data-collection/phase5/frozen/source_day05_other_shard_${i}.json`,fileSha256:H("other-shard"+i),
    notBeforeUtc:new Date(start).toISOString(),hardLatestUtc:new Date(start+180*60000).toISOString()});
  }
  f.indexRow.payload_bytes=raw(index);f.indexRow.content_sha256=H(f.indexRow.payload_bytes);
  const wire=JSON.parse(f.indexRow.review_wire_bytes);wire.review.indexSha256=f.indexRow.content_sha256;f.indexRow.review_wire_bytes=raw(wire);
 }
 const client={query:async(sql,args)=>{
  calls.push({sql,args});let rows=[];
  if(sql.startsWith("BEGIN")){if(fault==="beginAck")throw Error("lost BEGIN ACK fixture");}
  else if(sql==="ROLLBACK"){rollback++;if(fault==="rollbackAck")throw Error("lost ROLLBACK ACK fixture");}
  else if(sql.startsWith("SET LOCAL")){if(fault==="setupAck")throw Error("lost setup ACK fixture");}
  else if(sql.startsWith("SELECT current_database()"))rows=[{db:"neondb",actor:"neondb_owner",login:"neondb_owner",version:160008,ro:"on",replica:false,at:AT}];
  else if(sql.startsWith("SELECT manifest_sha256"))rows=[{manifest_sha256:PILOT_MANIFEST,calendar_hash:H("calendar")}];
  else if(sql.includes("adb_incident_stop"))rows=[{n:fault==="stop"?1:0}];
  else if(sql.startsWith("SELECT c.scheduled_start_utc"))rows=[{scheduled_start_utc:SCOPE.serviceStartUtc,calendar_hash:H("calendar"),draw_count:4,prepared_count:288}];
  else if(sql.startsWith("SELECT q.query_digest"))rows=f.queries;
  else if(sql.includes("FROM phase6_private.signed_run_day_index_revision_v39"))rows=[f.indexRow];
  else if(sql.includes("FROM phase6_private.frozen_native_packet_v39"))rows=f.registryRows;
  else if(sql===PILOT_PRESERVATION_SQL)rows=emptyPreservationRows();
  else if(sql==="SELECT clock_timestamp() at")rows=[{at:fault==="stale"?"2026-11-29T14:31:00.001Z":AT}];
  else throw Error("unknown fixture query");
  return {rows,rowCount:rows.length};
 }};
 return {client,calls,rollbacks:()=>rollback};
}
test("actual owner reader stays read-only and acknowledges rollback before exposing routing hints",async()=>{
 const f=dbFixture(),r=await readProspectivePilotOwner(f.client,SCOPE,{routing:true});
 assert.equal(r.eligibleForDispatch,true);assert.equal(r.privateChildInputs.length,4);assert.equal(f.rollbacks(),1);
 assert.ok(f.calls.every(x=>/^(?:BEGIN|SET LOCAL|SELECT|ROLLBACK)/.test(x.sql)));
 assert.deepEqual(f.calls.filter(x=>x.sql.startsWith("SET LOCAL")).map(x=>x.sql),["SET LOCAL statement_timeout='25000ms'; SET LOCAL lock_timeout='2000ms'"]);
 assert.equal(JSON.stringify(r).includes("sourceq_"),false);
 const read=dbFixture(),out=await readProspectivePilotOwner(read.client,SCOPE,{readback:true});
 assert.equal(out.witnessed_conditional_packet_b_rows,0);assert.equal(out.privateChildInputs,undefined);
});
test("full Day5 index may contain fourteen SOURCE shards while only due registries are read",async()=>{
 const f=dbFixture("fullDayIndex"),out=await readProspectivePilotOwner(f.client,SCOPE,{routing:true});
 assert.equal(out.privateChildInputs.length,4);
 const reads=f.calls.filter(c=>c.sql.includes("FROM phase6_private.frozen_native_packet_v39"));
 assert.equal(reads.length,1);assert.deepEqual(reads[0].args,[["data-collection/phase5/frozen/source_day05_t24_first_fixture.json"]]);
 assert.equal(reads[0].args[0].some(path=>path.includes("other_shard")),false);
});
for(const fault of ["beginAck","setupAck","rollbackAck","stale","stop"])
 test("owner reader "+fault+" cannot expose dispatchable evidence",async()=>{
  const f=dbFixture(fault);await assert.rejects(readProspectivePilotOwner(f.client,SCOPE,{routing:true}));assert.equal(f.rollbacks(),1);
  if(fault==="setupAck")assert.deepEqual(f.calls.map(x=>x.sql.split(" ")[0]),["BEGIN","SET","ROLLBACK"]);
 });
test("GH subprocess gets only GitHub/OS capability and explicit local STOP",()=>{
 const e=prospectivePilotGithubEnv({PATH:"/fixture/bin",HOME:"/fixture",GH_TOKEN:"fixture-gh",DATABASE_URL:"fixture-db",AERODATABOX_API_KEY:"fixture-provider",
  P6_PHASE7_PRE_LANE_EVIDENCE_AUTHORITY_PRIVATE_KEY_BASE64:"fixture-signer",NODE_OPTIONS:"unsafe-node-option",V39_PHASE6_PROCESS_ARMED:"1",GH_HOST:"unreviewed.invalid"});
 assert.equal(e.GH_TOKEN,"fixture-gh");assert.equal(e.V39_PHASE6_PROCESS_ARMED,"0");assert.equal(e.DATABASE_URL,undefined);assert.equal(e.AERODATABOX_API_KEY,undefined);
 assert.equal(e.P6_PHASE7_PRE_LANE_EVIDENCE_AUTHORITY_PRIVATE_KEY_BASE64,undefined);assert.equal(e.NODE_OPTIONS,undefined);assert.equal(e.GH_HOST,"github.com");
});
const productionEnv=()=>({DATABASE_URL:"postgresql://neondb_owner:fixture-password@fixture.neon.tech/neondb?sslmode=require&channel_binding=require",ADB_AUTO_COLLECT:"0",V39_PHASE6_PROCESS_ARMED:"0",V39_PHASE6_OWNER_APPROVED:"0",GITHUB_ACTIONS:"false"});
test("standalone owner CLI upgrades the existing Neon owner connection to verified TLS",()=>{
 const u=new URL(prospectivePilotProductionDatabaseUrl(productionEnv()));assert.equal(u.searchParams.get("sslmode"),"verify-full");assert.equal(u.hostname,"fixture.neon.tech");
});
for(const [label,mutation] of [
 ["local database",e=>{e.DATABASE_URL="postgres://neondb_owner:fixture@localhost/neondb?sslmode=require";}],
 ["runtime role",e=>{e.DATABASE_URL=e.DATABASE_URL.replace("neondb_owner:","restricted_runtime:");}],
 ["wrong database",e=>{e.DATABASE_URL=e.DATABASE_URL.replace("/neondb?","/other?");}],
 ["missing TLS",e=>{e.DATABASE_URL=e.DATABASE_URL.replace("sslmode=require&","");}],
 ["weakened TLS",e=>{e.DATABASE_URL=e.DATABASE_URL.replace("sslmode=require","sslmode=disable");}],
 ["duplicate TLS",e=>{e.DATABASE_URL+="&sslmode=verify-full";}],
 ["connection override",e=>{e.DATABASE_URL+="&host=localhost";}],
 ["disabled verification",e=>{e.NODE_TLS_REJECT_UNAUTHORIZED="0";}],
 ["Actions actor",e=>{e.GITHUB_ACTIONS="true";}],
 ["armed local actor",e=>{e.V39_PHASE6_PROCESS_ARMED="1";}],
 ["missing local STOP",e=>{delete e.V39_PHASE6_OWNER_APPROVED;}],
 ["provider capability",e=>{e.AERODATABOX_API_KEY="fixture-provider";}],
 ["runtime database capability",e=>{e.V39_DATABASE_RUNTIME_URL="fixture-runtime";}],
 ])test("standalone owner boundary rejects "+label+" before opening a client",()=>{const e=productionEnv();mutation(e);assert.throws(()=>prospectivePilotProductionDatabaseUrl(e),/^Error: HOLD_P5B_PROSPECTIVE_PILOT_(?:EXISTING_OWNER_TLS|OWNER_NO_PROVIDER_SCOPE)$/);});
test("actual CLI rejects a local fixture or provider capability before loading pg or invoking gh",()=>{
 const dir=temporary(),script=resolve(dirname(fileURLToPath(import.meta.url)),"../scripts/v39_phase5b_prospective_source_pilot_owner.mjs");
 try{for(const env of [{...productionEnv(),DATABASE_URL:"postgres://neondb_owner:secret-fixture@localhost/neondb?sslmode=require"},{...productionEnv(),RAPIDAPI_KEY:"secret-fixture"}]){
  const r=spawnSync(process.execPath,[script,"READBACK",HEAD,"T-6h",join(dir,"receipts")],{cwd:dir,env,encoding:"utf8",timeout:5000});
  assert.equal(r.status,2);assert.match(r.stderr,/^HOLD_P5B_PROSPECTIVE_PILOT_(?:EXISTING_OWNER_TLS|OWNER_NO_PROVIDER_SCOPE)\n$/);assert.equal(r.stdout,"");assert.equal(r.stderr.includes("secret-fixture"),false);assert.deepEqual(readdirSync(dir),[]);
 }}finally{rmSync(dir,{recursive:true,force:true});}
});

function ownerFixture(dir,{historyCount=0,fault="",pageMutation,observationOverride,variableMutation}={}){
 const calls=[],posts=[],variablePages=[],historyPages=[];
 const variables={P6_PRIVATE_SOURCE_STORED_DISPATCH_ENABLED:"false",P6_PRIVATE_POST_PARENT_ENABLED:"false",P6_NONPAID_SOURCE_SCHEDULE_ENABLED:"false",
  P6_PHASE5B_RUNTIME_EXECUTABLE_SHA:HEAD,P5_PRIMARY_FIDS_EXPIRY_APPROVED_MAIN_SHA:HEAD,P7_EXPIRY_APPROVED_MAIN_SHA:HEAD,...PRE_FLAGS};
 const tables=[variables,{...variables}];for(const v of tables)for(let i=0;Object.keys(v).length<67;i++)v["A_PADDING_"+String(i).padStart(3,"0")]="value";
 variableMutation?.(tables);
 if(fault==="shadow")tables[1].P6_PRIVATE_SOURCE_STORED_DISPATCH_ENABLED="true";
 const runs=Array.from({length:historyCount},(_,i)=>({id:100+i,display_title:"P5 SOURCE "+H("prior"+i),status:"completed"}));
 if(fault==="prior")runs.push({id:999,display_title:"P5 SOURCE "+preparedRows()[0].query_digest,status:"completed"});
 if(fault==="active")runs.push({id:999,display_title:"P5 SOURCE "+H("active"),status:"in_progress"});
 let clock=NOW;
 const gh=async(args,input)=>{
  calls.push(args);const path=args[3];
  if(args[2]==="POST"){
   const b=JSON.parse(input);assert.equal(b.ref,"main");assert.equal(b.return_run_details,true);
   const files=readdirSync(dir);assert.ok(files.some(x=>x.endsWith("first-window.json")),"intent is durable before every POST");
   const intent=JSON.parse(readFileSync(join(dir,files.find(x=>x.endsWith("first-window.json"))),"utf8"));
   assert.equal(intent.queryDigests.length,4);posts.push(b.inputs);
   if(fault==="lostAck")throw Error("unknown response may contain secret fixture");
   if(fault==="emptyAck")return null;
   if(fault==="slowFirst"&&posts.length===1)clock+=60001;
   if(fault==="stopPreAfterFirst"&&posts.length===1)tables[0].P6_PRIVATE_T24_EXECUTION_ENABLED="0";
   if(fault==="ackCollision"&&posts.length===1)writeFileSync(join(dir,"ack-"+b.inputs.query_digest+".json"),"{}\n",{flag:"wx",mode:0o600});
   const id=8000+posts.length;runs.push({id,display_title:"P5 SOURCE "+b.inputs.query_digest,status:"queued",head_sha:HEAD,head_branch:"main",
    path:".github/workflows/"+PILOT_WORKFLOW,event:"workflow_dispatch",run_attempt:1,actor:{login:"HKcode22"},triggering_actor:{login:"HKcode22"},created_at:AT});
   return {workflow_run_id:id,run_url:"https://api.github.com/"+ROOT+"/actions/runs/"+id,html_url:"https://github.com/"+PILOT_REPO+"/actions/runs/"+id};
  }
  assert.equal(args[2],"GET");
  if(path==="user")return {login:"HKcode22"};
  if(path===ROOT+"/git/ref/heads/main")return {object:{sha:fault==="head"?"b".repeat(40):HEAD}};
  if(path.includes("/variables?")){
   const u=new URL("https://api.github.com/"+path),page=Number(u.searchParams.get("page")),size=Number(u.searchParams.get("per_page"));
   assert.equal(size,30);const table=tables[Number(path.includes("/environments/"))],rows=Object.entries(table).sort(([a],[b])=>a.localeCompare(b)).map(([name,value])=>({name,value}));
   const r={total_count:rows.length,variables:rows.slice((page-1)*30,page*30)};pageMutation?.(r,page);
   variablePages.push({page,size,count:r.variables?.length});return r;
  }
  if(path.includes("/runs?")){
   const u=new URL("https://api.github.com/"+path),page=Number(u.searchParams.get("page")),size=Number(u.searchParams.get("per_page"));
   assert.equal(size,100);historyPages.push(page);return {total_count:runs.length,workflow_runs:runs.slice((page-1)*100,page*100)};
  }
  throw Error("unhandled GH fixture "+path);
 };
 const readOwner=async(scope,options)=>options?.readback?projectProspectivePilotPreservation(scope,emptyPreservationRows(),AT):observationOverride??observation();
 return {calls,posts,runs,variablePages,historyPages,tables,run:mode=>runProspectivePilotOwner({mode:mode??"DISPATCH_FIRST_WINDOW_ONCE",head:HEAD,horizon:"T-24h",receiptDirectory:dir},{gh,readOwner,now:()=>clock})};
}
function temporary(){return mkdtempSync(join(tmpdir(),"phase5b-pilot-test-"));}
test("complete 30-row variables and 100-row history admit exactly four existing original children",async()=>{
 const dir=temporary();try{
  const f=ownerFixture(dir,{historyCount:137}),r=await f.run();assert.equal(r.workflowDispatches,4);assert.equal(f.posts.length,4);
  assert.equal(new Set(f.posts.map(x=>x.query_digest)).size,4);assert.ok(f.variablePages.some(x=>x.page===3&&x.count===7));assert.deepEqual(f.historyPages,[1,2]);
  assert.equal(f.calls.some(a=>["PATCH","PUT","DELETE"].includes(a[2])),false);
  assert.equal(r.paidGetsCertified,false);assert.equal(r.scientificFamilyClosureGranted,false);
  for(const file of readdirSync(dir))assert.equal(statSync(join(dir,file)).mode&0o777,0o600);
  const prior=await f.run();assert.equal(prior.status,"PRIOR_INTENT_READONLY_RECONCILIATION_NO_REPLAY");assert.equal(prior.dispatchIdentityReconciled,true);assert.equal(prior.readiness.eligibleForDispatch,false);assert.equal(f.posts.length,4);
  const inspection=await f.run("INSPECT");assert.equal(inspection.priorIntentPresent,true);assert.equal(inspection.readiness.eligibleForDispatch,false);assert.equal(f.posts.length,4);
 }finally{rmSync(dir,{recursive:true,force:true});}
});
for(const fault of ["shadow","prior","active","head"])
 test("owner guard "+fault+" prevents every dispatch and intent",async()=>{
  const dir=temporary();try{const f=ownerFixture(dir,{historyCount:101,fault});await assert.rejects(f.run());assert.equal(f.posts.length,0);assert.deepEqual(readdirSync(dir),[]);}finally{rmSync(dir,{recursive:true,force:true});}
 });
for(const flag of Object.keys(PRE_FLAGS).filter(k=>k!=="P5_T24_AUTO_DISPATCH_ENABLED"))
 test("new SOURCE requires existing independent preservation schedule "+flag,async()=>{
  for(const shadow of [false,true]){const dir=temporary();try{
   const f=ownerFixture(dir,{variableMutation:tables=>{if(shadow)tables[1][flag]="0";else delete tables[0][flag];}});
   await assert.rejects(f.run(),/EXISTING_PRE_PRESERVATION_SCHEDULE_REQUIRED/);assert.equal(f.posts.length,0);assert.deepEqual(readdirSync(dir),[]);
  }finally{rmSync(dir,{recursive:true,force:true});}}
 });
test("legacy automatic T24 cannot compete with original private witnessed PRE",async()=>{
 const dir=temporary();try{const f=ownerFixture(dir,{variableMutation:t=>{t[1].P5_T24_AUTO_DISPATCH_ENABLED="true";}});await assert.rejects(f.run(),/LEGACY_T24_ROUTE_ENABLED/);assert.equal(f.posts.length,0);assert.deepEqual(readdirSync(dir),[]);}finally{rmSync(dir,{recursive:true,force:true});}
});
test("stopped PRE schedule blocks remaining new SOURCE children without losing acknowledged custody",async()=>{
 const dir=temporary();try{const f=ownerFixture(dir,{fault:"stopPreAfterFirst"});await assert.rejects(f.run(),/EXISTING_PRE_PRESERVATION_SCHEDULE_REQUIRED/);assert.equal(f.posts.length,1);
  const prior=await f.run();assert.equal(prior.workflowDispatches,0);assert.equal(prior.dispatchIdentityReconciled,false);assert.equal(f.posts.length,1);
  assert.equal((await f.run("READBACK")).status,"READONLY_ACTUAL_FIRST_WINDOW_EVIDENCE");
 }finally{rmSync(dir,{recursive:true,force:true});}
});
test("actual historical readback remains available when independent PRE schedules have stopped",async()=>{
 const dir=temporary();try{const f=ownerFixture(dir,{variableMutation:t=>{for(const k of Object.keys(PRE_FLAGS))delete t[0][k];}});assert.equal((await f.run("READBACK")).workflowDispatches,0);assert.equal(f.posts.length,0);}finally{rmSync(dir,{recursive:true,force:true});}
});
for(const [name,mutation] of [["short middle page",r=>r.variables.pop()],["changed total",r=>r.total_count++],["duplicate",r=>{r.variables[0]={name:"A_PADDING_000",value:"value"};}]])
 test("paginated variable "+name+" fails before intent or POST",async()=>{
  const dir=temporary();try{const f=ownerFixture(dir,{pageMutation:(r,p)=>{if(p===2)mutation(r);}});await assert.rejects(f.run(),/VARIABLE_/);assert.equal(f.posts.length,0);assert.deepEqual(readdirSync(dir),[]);}finally{rmSync(dir,{recursive:true,force:true});}
 });
for(const fault of ["lostAck","emptyAck"])
 test(fault+" preserves intent and a new invocation only reconciles read-only",async()=>{
  const dir=temporary();try{const f=ownerFixture(dir,{fault}),r=await f.run();assert.equal(r.status,"DISPATCH_ACK_UNKNOWN_NO_REPLAY");assert.equal(f.posts.length,1);
   const fresh=ownerFixture(dir);const recovered=await fresh.run();assert.equal(recovered.workflowDispatches,0);assert.equal(recovered.status,"PRIOR_INTENT_READONLY_RECONCILIATION_NO_REPLAY");assert.equal(recovered.dispatchIdentityReconciled,false);assert.equal(recovered.readiness.eligibleForDispatch,false);assert.equal(fresh.posts.length,0);
  }finally{rmSync(dir,{recursive:true,force:true});}
 });
test("slow first acknowledged POST prevents remaining requests without deleting intent",async()=>{
 const dir=temporary();try{const f=ownerFixture(dir,{fault:"slowFirst"});await assert.rejects(f.run(),/FRESHNESS_INTENT_PRESERVED/);assert.equal(f.posts.length,1);assert.equal(readdirSync(dir).length,2);
  const prior=await f.run();assert.equal(prior.dispatchIdentityReconciled,false);assert.equal(prior.readiness.eligibleForDispatch,false);assert.equal(f.posts.length,1);
  assert.deepEqual(prior.verifiedMatchingRunIds,[8001]);assert.equal(prior.unresolvedOriginalQueryCount,3);assert.equal(prior.workflowDispatches,0);
 }finally{rmSync(dir,{recursive:true,force:true});}
});
test("prior-intent reconciliation requires four unique original first-attempt owner run identities",async()=>{
 for(const mutate of [r=>{r.pop();},r=>{r[1].display_title=r[0].display_title;},r=>{r[0].head_sha="b".repeat(40);},r=>{r[0].event="schedule";},
  r=>{r[0].run_attempt=2;},r=>{r[0].actor.login="foreign";},r=>{r[0].path=".github/workflows/foreign.yml";},r=>{r[0].created_at=new Date(NOW-1000).toISOString();}]){
  const dir=temporary();try{const f=ownerFixture(dir);await f.run();mutate(f.runs);const r=await f.run();
   assert.equal(r.dispatchIdentityReconciled,false);assert.equal(r.workflowDispatches,0);assert.equal(r.readiness.eligibleForDispatch,false);assert.equal(f.posts.length,4);
  }finally{rmSync(dir,{recursive:true,force:true});}
 }
});
test("foreign original-window or future durable intent remains a no-replay hold",async()=>{
 for(const createdAtUtc of [new Date(Date.parse(SCOPE.prearmOpensUtc)-1).toISOString(),new Date(NOW+1).toISOString()]){
  const dir=temporary();try{const f=ownerFixture(dir);await f.run();const file=join(dir,readdirSync(dir).find(x=>x.endsWith("first-window.json")));
   const intent=JSON.parse(readFileSync(file,"utf8"));writeFileSync(file,JSON.stringify({...intent,createdAtUtc}));await assert.rejects(f.run(),/INTENT/);assert.equal(f.posts.length,4);
  }finally{rmSync(dir,{recursive:true,force:true});}
 }
});
test("waiting/inspection/readback never dispatch or create an intent",async()=>{
 const dir=temporary();try{
  const wait=ownerFixture(dir,{observationOverride:{status:"WAIT_ORIGINAL_PREARM_WINDOW",eligibleForDispatch:false,observedAtUtc:AT}});
  assert.equal((await wait.run()).workflowDispatches,0);
  const f=ownerFixture(dir);assert.equal((await f.run("INSPECT")).workflowDispatches,0);assert.equal((await f.run("READBACK")).readback.witnessed_conditional_packet_b_rows,0);
  assert.deepEqual(readdirSync(dir),[]);assert.equal(f.posts.length,0);
 }finally{rmSync(dir,{recursive:true,force:true});}
});

test("real CLI subprocess lost-ACK restart keeps private intent and never replays",()=>{
 const dir=temporary(),repo=resolve(dirname(fileURLToPath(import.meta.url)),".."),script=join(repo,"scripts/v39_phase5b_prospective_source_pilot_owner.mjs");
 try{
  mkdirSync(join(dir,"data-collection/phase5/planning"),{recursive:true});writeFileSync(join(dir,PILOT_PLAN_PATH),readFileSync(join(repo,PILOT_PLAN_PATH)));
  mkdirSync(join(dir,"node_modules/pg"),{recursive:true});writeFileSync(join(dir,"package.json"),'{}');
  const planning=fixturePlanning(),fixture={...planning,at:AT,scope:SCOPE,manifest:PILOT_MANIFEST,calendar:H("calendar"),head:HEAD,preFlags:PRE_FLAGS};
  writeFileSync(join(dir,"fixture.json"),JSON.stringify(fixture));
  writeFileSync(join(dir,"node_modules/pg/index.js"),`const fs=require('node:fs');const f=JSON.parse(fs.readFileSync(process.env.PILOT_FIXTURE,'utf8'),(k,v)=>v&&v.type==='Buffer'?Buffer.from(v.data):v);exports.Client=class{async connect(){}async end(){}async query(s){let rows=[];if(s.startsWith('SELECT current_database()'))rows=[{db:'neondb',actor:'neondb_owner',login:'neondb_owner',version:160008,ro:'on',replica:false,at:f.at}];else if(s.startsWith('SELECT manifest_sha256'))rows=[{manifest_sha256:f.manifest,calendar_hash:f.calendar}];else if(s.includes('adb_incident_stop'))rows=[{n:0}];else if(s.startsWith('SELECT c.scheduled_start_utc'))rows=[{scheduled_start_utc:f.scope.serviceStartUtc,calendar_hash:f.calendar,draw_count:4,prepared_count:288}];else if(s.startsWith('SELECT q.query_digest'))rows=f.queries;else if(s.includes('FROM phase6_private.signed_run_day_index_revision_v39'))rows=[f.indexRow];else if(s.includes('FROM phase6_private.frozen_native_packet_v39'))rows=f.registryRows;else if(s==='SELECT clock_timestamp() at')rows=[{at:f.at}];else if(s.includes('WITH chosen AS MATERIALIZED'))rows=f.queries.map(q=>({query_digest:q.query_digest,query_key:q.query_key,reserved:false,reserved_units:0,bound:false,timely_bound:false,pre_rows:0,cutoff_safe_pre_rows:0,verified_pre_rows:0,durable_packet_b_rows:0,conditional_packet_b_rows:0,witnessed_conditional_packet_b_rows:0,witnessed_packet_b_rows:0,bound_member_observations:null,uncertain_rows:0}));else if(!/^(BEGIN|SET LOCAL|ROLLBACK)/.test(s))throw Error('unexpected SQL');return {rows,rowCount:rows.length};}};`);
  mkdirSync(join(dir,"bin"));writeFileSync(join(dir,"bin/gh"),`#!/usr/bin/env node
const fs=require('node:fs');if(process.env.DATABASE_URL||process.env.AERODATABOX_API_KEY||process.env.P6_PHASE7_PRE_LANE_EVIDENCE_AUTHORITY_PRIVATE_KEY_BASE64||process.env.NODE_OPTIONS||process.env.V39_PHASE6_PROCESS_ARMED!=='0')process.exit(17);
const a=process.argv.slice(2),p=a[3],f=JSON.parse(fs.readFileSync(${JSON.stringify(join(dir,"fixture.json"))}));let out;
if(a[2]==='POST'){fs.appendFileSync(${JSON.stringify(join(dir,"posts.txt"))},'POST\\n');process.exit(1);}
if(p==='user')out={login:'HKcode22'};else if(p.endsWith('/git/ref/heads/main'))out={object:{sha:f.head}};else if(p.includes('/variables?')){const v={P6_PRIVATE_SOURCE_STORED_DISPATCH_ENABLED:'false',P6_PRIVATE_POST_PARENT_ENABLED:'false',P6_NONPAID_SOURCE_SCHEDULE_ENABLED:'false',P6_PHASE5B_RUNTIME_EXECUTABLE_SHA:f.head,P5_PRIMARY_FIDS_EXPIRY_APPROVED_MAIN_SHA:f.head,P7_EXPIRY_APPROVED_MAIN_SHA:f.head,...f.preFlags};for(let i=0;Object.keys(v).length<67;i++)v['A_'+String(i).padStart(3,'0')]='fixture';const q=new URL('https://api.github.com/'+p).searchParams;if(q.get('per_page')!=='30')process.exit(9);const n=Number(q.get('page')),rows=Object.entries(v).sort(([a],[b])=>a.localeCompare(b)).map(([name,value])=>({name,value}));out={total_count:rows.length,variables:rows.slice((n-1)*30,n*30)};}else if(p.includes('/runs?')){const q=new URL('https://api.github.com/'+p).searchParams;if(q.get('per_page')!=='100')process.exit(9);const n=Number(q.get('page')),rows=Array.from({length:101},(_,i)=>({id:100+i,display_title:'fixture prior '+i,status:'completed'}));out={total_count:101,workflow_runs:rows.slice((n-1)*100,n*100)};}else process.exit(8);process.stdout.write(JSON.stringify(out));
`,{mode:0o700});
  writeFileSync(join(dir,"clock.mjs"),`Date.now=()=>${NOW};`);const receipts=join(dir,"receipts");
  const env={...productionEnv(),PATH:join(dir,"bin")+":"+process.env.PATH,P6_PHASE7_PRE_LANE_EVIDENCE_AUTHORITY_PRIVATE_KEY_BASE64:"fixture-signer",PILOT_FIXTURE:join(dir,"fixture.json"),NODE_OPTIONS:"--import "+join(dir,"clock.mjs")};
  const argv=[script,"DISPATCH_FIRST_WINDOW_ONCE",HEAD,"T-24h",receipts],one=spawnSync(process.execPath,argv,{cwd:dir,env,encoding:"utf8",timeout:20000});
  assert.equal(one.status,2,one.stderr);assert.equal(JSON.parse(one.stdout).status,"DISPATCH_ACK_UNKNOWN_NO_REPLAY");
  const two=spawnSync(process.execPath,argv,{cwd:dir,env,encoding:"utf8",timeout:20000});assert.equal(two.status,2,two.stderr);
  assert.equal(JSON.parse(two.stdout).status,"PRIOR_INTENT_READONLY_RECONCILIATION_NO_REPLAY");assert.equal(readFileSync(join(dir,"posts.txt"),"utf8"),"POST\n");
  assert.equal((one.stdout+one.stderr+two.stdout+two.stderr).includes("postgres://"),false);
 }finally{rmSync(dir,{recursive:true,force:true});}
});

// T166: exact four-query denominator and no admission fallback on lost custody.
test("T166 distinguishes observed member counts, unbound slots and all-tier witnesses",()=>{
 const rows=preservationRows();rows[0].conditional_packet_b_rows=0;rows[0].witnessed_conditional_packet_b_rows=0;
 Object.assign(rows[3],emptyPreservationRows()[3]);
 const r=projectProspectivePilotPreservation(SCOPE,rows,PRESERVED_AT);
 assert.equal(r.status,"ACTUAL_FIRST_WINDOW_SCIENTIFIC_EVIDENCE_STILL_OPEN");
 assert.equal(r.witnessed_packet_b_rows,1);assert.equal(r.witnessed_conditional_packet_b_rows,0);
 assert.equal(r.bound_member_observations,9);assert.equal(r.source_opportunities,4);assert.equal(r.unbound_query_count,1);
 assert.equal(r.all_selected_queries_have_original_member_counts,false);assert.equal(r.eligible_member_denominator_certified,false);
 assert.equal(r.member_counts_are_distinct_flights,false);assert.equal(r.perQuery.length,4);assert.equal(r.perQuery[3].bound_member_observations,null);
 assert.equal(r.minimumEvidenceExpiryUtc,rows[0].evidence_expires_at_utc);
});
for(const change of [r=>{r[0].witnessed_packet_b_rows=0;},r=>{r[0].bound_member_observations=0;},r=>{delete r[0].bound_member_observations;},r=>{r[0].witnessed_packet_b_rows=2;}])test("T166 rejects contradictory witness or member denominator",()=>{
 const rows=preservationRows();change(rows);assert.throws(()=>projectProspectivePilotPreservation(SCOPE,rows,PRESERVED_AT),/READBACK_COUNTS_OR_IDENTITY/);
});
test("T166 read-only prior reconciliation requires authentic existing intent and never dispatches",async()=>{
 const dir=temporary();try{
  const f=ownerFixture(dir);await assert.rejects(f.run("RECONCILE_PRIOR_INTENT_READONLY"),/PRIOR_INTENT_REQUIRED_NO_REPLAY/);
  assert.equal(f.posts.length,0);assert.deepEqual(readdirSync(dir),[]);
  await f.run();const prior=await f.run("RECONCILE_PRIOR_INTENT_READONLY");assert.equal(prior.dispatchIdentityReconciled,true);assert.equal(prior.workflowDispatches,0);assert.equal(f.posts.length,4);
  const intent=readdirSync(dir).find(x=>x.endsWith("first-window.json"));rmSync(join(dir,intent));
  await assert.rejects(f.run("RECONCILE_PRIOR_INTENT_READONLY"),/PRIOR_INTENT_REQUIRED_NO_REPLAY/);assert.equal(f.posts.length,4);
 }finally{rmSync(dir,{recursive:true,force:true});}
});


test("I169/T166 missing draw or preparation after the original prearm deadline is terminal, not a wait",()=>{
 for(const day of [5,6,7,8])for(const draw of [0,4]){
  const scope=readProspectivePilotScope("T-24h",undefined,day);
  const past=new Date(Date.parse(scope.prearmClosesUtc)+1).toISOString();
  const result=projectProspectivePilotReadiness(scope,[],past,draw,0);
  assert.equal(result.status,"MISSED_ORIGINAL_PREARM_WINDOW_NO_BACKFILL");
  assert.equal(result.missingReason,draw===0?"ORIGINAL_DRAW_MISSING":"ORIGINAL_PREPARATION_MISSING");
  assert.equal(result.nextEligibleAtUtc,null);assert.equal(result.eligibleForDispatch,false);
  assert.equal(projectProspectivePilotReadiness(scope,[],scope.prearmClosesUtc,draw,0).status,draw===0?"WAIT_ORIGINAL_EARLY_DRAW":"WAIT_ORIGINAL_DAY_PREPARATION");
 }
});
for(const [day,path,sha,times] of [
 [6,PILOT_DAY6_PLAN_PATH,PILOT_DAY6_PLAN_SHA256,["2026-11-30T19:45:00.000Z","2026-12-01T13:45:00.000Z","2026-12-01T18:15:00.000Z"]],
 [7,PILOT_DAY7_PLAN_PATH,PILOT_DAY7_PLAN_SHA256,["2026-11-30T23:45:00.000Z","2026-12-01T17:45:00.000Z","2026-12-01T22:15:00.000Z"]]
]){
 test("I169/T166 exact earlier Day"+day+" plan can be assessed, never admitted by this helper",()=>{
  assert.equal(H(readFileSync(path)),sha);
  for(const [i,horizon] of ["T-24h","T-6h","T-90m"].entries()){
   const scope=readProspectivePilotScope(horizon,undefined,day);
   assert.equal(scope.plannedDispatchUtc,times[i]);assert.equal(scope.readOnlyAssessment,true);assert.equal(scope.preparationOpensUtc,null);
   assert.equal(scope.preparedTemplateCount,192);assert.equal(scope.queryKeys.length,4);
   const rows=scope.queryKeys.map(key=>({query_digest:H(key),query_key:key,manifest_sha256:PILOT_MANIFEST,run_day_index:day,
    slot_id:key.split(".")[2],horizon,state:"PREPARED",github_run_id:"00000",planned_dispatch_utc:scope.plannedDispatchUtc,
    hard_latest_dispatch_utc:new Date(Date.parse(scope.plannedDispatchUtc)+120000).toISOString(),
    prediction_cutoff_utc:new Date(Date.parse(scope.plannedDispatchUtc)+900000).toISOString(),api_units_per_attempt:2,max_physical_attempts:1,
    existing_attempt_sha256:null,existing_prearm_sha256:null,existing_original_population_query_id:null}));
   const r=projectProspectivePilotReadiness(scope,rows,scope.prearmOpensUtc,4,192);
   assert.equal(r.status,"READONLY_FIRST_WINDOW_READY_FOR_SEPARATE_REVIEW");assert.equal(r.unusedQueries,4);assert.equal(r.eligibleForDispatch,false);
   assert.throws(()=>makeProspectivePilotChildInputs(scope,rows,null,[],scope.prearmOpensUtc),/ASSESSMENT_ONLY_NO_ROUTING/);
   rows[0].existing_attempt_sha256=H("prior");
   assert.equal(projectProspectivePilotReadiness(scope,rows,scope.prearmOpensUtc,4,192).status,"EXISTING_OR_STOPPED_FIRST_WINDOW_NO_REPLAY");
  }
  const changed=Buffer.concat([readFileSync(path),Buffer.from(" ")]);
  assert.throws(()=>readProspectivePilotScope("T-24h",changed,day),/EXACT_PLANNING_BYTES/);
 });
 test("earlier Day"+day+" assessment cannot reach routing or owner dispatch/intent code",async()=>{
  const scope=readProspectivePilotScope("T-24h",undefined,day);let calls=0;
  const forbidden=async()=>{calls++;throw Error("unexpected effect");};
  await assert.rejects(readProspectivePilotOwner({query:forbidden},scope,{routing:true}),/ASSESSMENT_ONLY_NO_ROUTING/);
  for(const mode of ["INSPECT","DISPATCH_FIRST_WINDOW_ONCE","RECONCILE_PRIOR_INTENT_READONLY","READBACK"]){
   await assert.rejects(runProspectivePilotOwner({mode,head:HEAD,horizon:"T-24h",receiptDirectory:"/should-not-be-created",runDayIndex:day},{gh:forbidden,readOwner:forbidden}),/ASSESSMENT_ONLY_NO_OWNER_PILOT/);
  }
  assert.equal(calls,0);
 });
 test("earlier Day"+day+" actual read-only reader requires exact commissioned calendar",async()=>{
  const scope=readProspectivePilotScope("T-24h",undefined,day),at="2026-11-30T01:27:10.000Z";
  for(const calendar of [PILOT_CALENDAR,H("foreign calendar")]){
   const calls=[],client={query:async(sql,args)=>{
    calls.push(sql);let rows=[];
    if(sql.startsWith("SELECT current_database()"))rows=[{db:"neondb",actor:"neondb_owner",login:"neondb_owner",version:160008,ro:"on",replica:false,at}];
    else if(sql.startsWith("SELECT manifest_sha256"))rows=[{manifest_sha256:PILOT_MANIFEST,calendar_hash:calendar}];
    else if(sql.includes("adb_incident_stop"))rows=[{n:0}];
    else if(sql.startsWith("SELECT c.scheduled_start_utc"))rows=[{scheduled_start_utc:scope.serviceStartUtc,calendar_hash:calendar,draw_count:0,prepared_count:0}];
    else if(sql==="SELECT clock_timestamp() at")rows=[{at}];
    else if(!/^(BEGIN|SET LOCAL|SELECT q.query_digest|ROLLBACK)/.test(sql))throw Error("unexpected query");
    return {rows,rowCount:rows.length};
   }};
   if(calendar===PILOT_CALENDAR){
    const r=await readProspectivePilotOwner(client,scope);assert.equal(r.status,"WAIT_ORIGINAL_EARLY_DRAW");assert.equal(r.eligibleForDispatch,false);assert.equal(r.privateChildInputs,undefined);
   }else await assert.rejects(readProspectivePilotOwner(client,scope),/ACTUAL_STUDY_AUTHORIZATION/);
   assert.equal(calls.at(-1),"ROLLBACK");assert(calls.every(x=>/^(BEGIN|SET LOCAL|SELECT|ROLLBACK)/.test(x)));
  }
 });
}


test("T166 incomplete original SOURCE reconciliation exposes only individually verified unique identities, never new authority",async()=>{
 for(const [change,expected] of [
  [r=>r.pop(),[8001,8002,8003]],
  [r=>{r[1].display_title=r[0].display_title;},[8003,8004]],
  [r=>{r[1].head_sha="b".repeat(40);},[8001,8003,8004]],
  [r=>{r[1].run_attempt=2;},[8001,8003,8004]]
 ]){
  const dir=temporary();try{
   const f=ownerFixture(dir);await f.run();change(f.runs);const observed=await f.run("RECONCILE_PRIOR_INTENT_READONLY");
   assert.equal(observed.dispatchIdentityReconciled,false);assert.deepEqual(observed.verifiedMatchingRunIds,expected);
   assert.equal(observed.unresolvedOriginalQueryCount,4-expected.length);assert.equal(observed.workflowDispatches,0);
   assert.equal(observed.readback.independentOwnerReadback,true);assert.equal(observed.readback.source_opportunities,4);
   assert.equal(observed.readback.eligible_member_denominator_certified,false);
   assert.equal(f.posts.length,4);assert.equal(observed.paidGetsCertified,false);
  }finally{rmSync(dir,{recursive:true,force:true});}
 }
});


test("S009 common original-wave primitive requires an exact durable intent readback and exact ACK readback before each next POST",async()=>{
 const inputs=observation().privateChildInputs,events=[],prior=[];
 const ports={
  clock:()=>NOW,guard:async()=>{events.push("GUARD");},
  commitIntent:async v=>{events.push("INTENT");return structuredClone(v);},
  submit:async p=>{events.push("POST");const id=9000+events.filter(x=>x==="POST").length;
   return {workflow_run_id:id,run_url:"https://api.github.com/"+ROOT+"/actions/runs/"+id,html_url:"https://github.com/"+PILOT_REPO+"/actions/runs/"+id};},
  commitAck:async v=>{events.push("ACK");return structuredClone(v);}
 };
 const call=overrides=>dispatchProspectivePilotWaveOnce({scope:SCOPE,head:HEAD,inputs,prior,freshAt:NOW},{...ports,...overrides});
 let out=await call({});
 assert.equal(out.workflowDispatches,4);assert.deepEqual(out.acknowledgedRunIds,[9001,9002,9003,9004]);
 assert.deepEqual(events,["INTENT",...Array.from({length:4},()=>["GUARD","POST","ACK"]).flat()]);
 events.length=0;
 await assert.rejects(call({commitIntent:async()=>null}),/INTENT_DURABLE_READBACK_NO_REPLAY/);
 assert.deepEqual(events,[]);
 for(const commitAck of [async()=>null,async()=>{throw Error("private");},async v=>({...v,runId:123})]){
  events.length=0;out=await call({commitAck});
  assert.equal(out.status,"DISPATCH_ACK_UNKNOWN_NO_REPLAY");assert.equal(out.workflowDispatches,1);
  assert.deepEqual(out.acknowledgedRunIds,[]);assert.deepEqual(events,["INTENT","GUARD","POST"]);
 }
 events.length=0;
 await assert.rejects(dispatchProspectivePilotWaveOnce({scope:SCOPE,head:HEAD,inputs,prior:[{id:9000,display_title:"P5 SOURCE "+inputs[0].query_digest,status:"completed"}],freshAt:NOW},ports),/ALREADY_SUBMITTED_NO_REPLAY/);
 assert.deepEqual(events,[]);
});

test("S009 actual owner ACK-file collision retains intent, observes exact original read-only, never sends another request",async()=>{
 const dir=temporary();try{
  const f=ownerFixture(dir,{fault:"ackCollision"}),out=await f.run();
  assert.equal(out.status,"DISPATCH_ACK_UNKNOWN_NO_REPLAY");assert.equal(out.workflowDispatches,1);
  assert.deepEqual(out.acknowledgedRunIds,[]);
  const r=await f.run();assert.equal(r.status,"PRIOR_INTENT_READONLY_RECONCILIATION_NO_REPLAY");
  assert.equal(r.unresolvedOriginalQueryCount,3);assert.equal(f.posts.length,1);
 }finally{rmSync(dir,{recursive:true,force:true});}
});

test("S009 dangling original intent cannot be treated as absent or reconstructed",async()=>{
 const dir=temporary();try{
  symlinkSync(join(dir,"absent"),join(dir,"day5-T24h-first-window.json"));
  const f=ownerFixture(dir);await assert.rejects(f.run(),/INTENT_FILE/);assert.equal(f.posts.length,0);
 }finally{rmSync(dir,{recursive:true,force:true});}
});

test("Day8 actual owner reader rejects a self-consistent but foreign authorization/calendar before querying the source queue",async()=>{
 const scope=readProspectivePilotScope("T-24h",undefined,8),at="2026-12-01T16:00:00.000Z",calls=[];
 const client={query:async sql=>{
  calls.push(sql);let rows=[];
  if(sql.includes("current_database()"))rows=[{db:"neondb",actor:"neondb_owner",login:"neondb_owner",version:160016,ro:"on",replica:false,at}];
  else if(sql.startsWith("SELECT manifest_sha256"))rows=[{manifest_sha256:PILOT_MANIFEST,calendar_hash:H("foreign day8 calendar")}];
  else if(!/^(BEGIN|SET LOCAL|ROLLBACK)/.test(sql))throw Error("unexpected query");
  return {rows,rowCount:rows.length};
 }};
 await assert.rejects(readProspectivePilotOwner(client,scope),/ACTUAL_STUDY_AUTHORIZATION/);
 assert.equal(calls.at(-1),"ROLLBACK");assert(!calls.some(x=>x.startsWith("SELECT q.query_digest")));
});


test("S009 existing null or array intent is invalid custody, never authentic absence",async()=>{
 for(const raw of ["null","[]","\"missing\""]){
  const dir=temporary();try{
   writeFileSync(join(dir,"day5-T24h-first-window.json"),raw,{mode:0o600,flag:"wx"});
   const f=ownerFixture(dir);await assert.rejects(f.run(),/INTENT_JSON/);assert.equal(f.posts.length,0);
  }finally{rmSync(dir,{recursive:true,force:true});}
 }
});
test("S009 common wave freezes the admitted original inputs across durable ports",async()=>{
 const inputs=observation().privateChildInputs.map(p=>({...p})),original=inputs.map(p=>p.query_digest),sent=[];
 const out=await dispatchProspectivePilotWaveOnce({scope:SCOPE,head:HEAD,inputs,prior:[],freshAt:NOW},{
  clock:()=>NOW,guard:async()=>{},commitIntent:async v=>{inputs[1].query_digest=H("drift");return v;},
  submit:async p=>{sent.push(p.query_digest);const id=9000+sent.length;return {workflow_run_id:id,run_url:"https://api.github.com/"+ROOT+"/actions/runs/"+id,html_url:"https://github.com/"+PILOT_REPO+"/actions/runs/"+id};},
  commitAck:async v=>v});
 assert.equal(out.workflowDispatches,4);assert.deepEqual(sent,original);
});

test("distinct Day8 r3 preserves frozen clocks and retired r1",()=>{
 const x=readProspectivePilotScope("T-24h",undefined,8,DAY8_R3_TEST),old=readProspectivePilotScope("T-24h",undefined,8);
 assert.equal(x.plannedDispatchUtc,"2026-12-02T04:15:00.000Z");
 assert.equal(x.prearmOpensUtc,"2026-12-02T02:45:00.000Z");
 assert.equal(x.prearmClosesUtc,"2026-12-02T04:00:00.000Z");
 assert.equal(x.maximumApiUnits,8);assert.equal(x.maximumChildDispatches,4);
 assert(x.queryKeys.every(k=>k.endsWith(".s1.p1.r3")));assert(old.queryKeys.every(k=>k.endsWith(".s1.p1.r1")));
 for(const [h,day,wave] of [["T-6h",8,DAY8_R3_TEST],["T-24h",7,DAY8_R3_TEST],["T-24h",8,"r4"]])
  assert.throws(()=>readProspectivePilotScope(h,undefined,day,wave),/EXPLICIT_DISTINCT_TEST_SCOPE/);
 const rows=x.queryKeys.map(key=>({query_digest:H(key),query_key:key,manifest_sha256:PILOT_MANIFEST,run_day_index:8,slot_id:key.split(".")[2],horizon:"T-24h",state:"PREPARED",github_run_id:"00000",planned_dispatch_utc:x.plannedDispatchUtc,
 hard_latest_dispatch_utc:"2026-12-02T04:27:00.000Z",prediction_cutoff_utc:"2026-12-02T04:30:00.000Z",api_units_per_attempt:2,max_physical_attempts:1,existing_attempt_sha256:null,existing_prearm_sha256:null,existing_original_population_query_id:null}));
 assert.equal(projectProspectivePilotReadiness(x,rows,x.prearmOpensUtc,4,192).eligibleForDispatch,true);
 assert.equal(projectProspectivePilotReadiness(x,rows,"2026-12-02T04:00:00.001Z",4,192).eligibleForDispatch,false);
 assert.throws(()=>projectProspectivePilotReadiness(old,rows,x.prearmOpensUtc,4,192),/ORIGINAL_FIRST_WINDOW_QUERY_DRIFT/);
 rows[0].existing_prearm_sha256=H("prior");assert.equal(projectProspectivePilotReadiness(x,rows,x.prearmOpensUtc,4,192).eligibleForDispatch,false);
});
test("distinct r3 rejects wrong receiver, stale grant, STOP and insufficient category budget",()=>{
 const x=readProspectivePilotScope("T-24h",undefined,8,DAY8_R3_TEST),at=Date.parse(x.prearmOpensUtc);
 const budget={manifestSha256:PILOT_MANIFEST,calendarSha256:PILOT_CALENDAR,readOnlyRepeatableRead:true,unresolvedDatabaseStops:0,elapsedWindowsReusable:false,providerBillingVerified:false,observedAtUtc:x.prearmOpensUtc,day8SourceBaseBudgetCells:[{day:"2026-12-02",category:"FIDS_BASE_UNITS",plannedUnits:8,reservedUnits:0}]};
 const account={observedAtUtc:x.prearmOpensUtc},receiver={schema:"v39.phase2f-workspace-runtime.v1",status:"PASS",git_head:"2367eab27f4f61e02ba4ca4ab33bf934ba5aaa5f",published_deployment:true,runtime_owner_mode:"replit-published-deployment",gate05_durable_custody_ready:true,provider_mutation:false};
 assert.equal(validateDistinctR3Grant(x,DAY8_R3_MAIN,budget,account,receiver,at).expiresAt,at+120000);
 assert.throws(()=>validateDistinctR3Grant(x,DAY8_R3_MAIN,budget,account,{...receiver,git_head:HEAD},at),/PUBLISHED_RECEIVER/);
 assert.throws(()=>validateDistinctR3Grant(x,DAY8_R3_MAIN,{...budget,unresolvedDatabaseStops:1},account,receiver,at),/LEDGER/);
 assert.throws(()=>validateDistinctR3Grant(x,DAY8_R3_MAIN,{...budget,day8SourceBaseBudgetCells:[{...budget.day8SourceBaseBudgetCells[0],reservedUnits:1}]},account,receiver,at),/CATEGORY_CELL/);
 assert.throws(()=>validateDistinctR3Grant(x,DAY8_R3_MAIN,budget,account,receiver,at+120000),/GRANT_STALE/);
});

test("same original r3 follow-on scopes and prior evidence never retime or fall back",()=>{
 const t24=readProspectivePilotScope("T-24h",undefined,8,DAY8_R3_TEST);
 const t6=readProspectivePilotScope("T-6h",undefined,8,DAY8_R3_T6),t90=readProspectivePilotScope("T-90m",undefined,8,DAY8_R3_T90);
 assert.equal(t6.plannedDispatchUtc,"2026-12-02T22:15:00.000Z");assert.equal(t90.plannedDispatchUtc,"2026-12-03T02:45:00.000Z");
 assert.equal(t6.prearmOpensUtc,"2026-12-02T20:45:00.000Z");assert.equal(t90.prearmOpensUtc,"2026-12-03T01:15:00.000Z");
 assert.deepEqual(distinctR3PriorScopes(t6),[t24]);assert.deepEqual(distinctR3PriorScopes(t90),[t24,t6]);
 assert.throws(()=>validateDistinctR3PriorWaves(t6,[]),/PRIOR_JOURNALS/);
 const operations=t24.queryKeys.map((key,i)=>({queryDigest:H(key),runId:46797440000+i}));
 const intent={schema:"v39.phase5b.prospective-source-pilot-intent.v1",reviewedMainSha:DAY8_R3_MAIN,scopeSha256:H(JSON.stringify(t24)),createdAtUtc:t24.prearmOpensUtc,queryDigests:operations.map(o=>o.queryDigest),dispatchAttempted:true,automaticRetry:false};
 const g={scope:t24,intent,operations};assert.deepEqual(validateDistinctR3PriorWaves(t6,[g]),[g]);
 assert.throws(()=>validateDistinctR3PriorWaves(t6,[{...g,operations:[operations[0],operations[0],...operations.slice(2)]}]),/PRIOR_JOURNALS/);
 const rows=operations.map((o,i)=>({query_digest:o.queryDigest,query_key:t24.queryKeys[i],github_run_id:String(o.runId),prearm_run_id:String(o.runId),attempt_run_id:String(o.runId),bound:true}));
 const evidence=rows.map((r,i)=>({...preservationRows()[i],query_digest:r.query_digest,query_key:r.query_key,evidence_expires_at_utc:i===0?"2026-12-03T04:15:00.000Z":null}));
 const at=t6.prearmOpensUtc;
 assert.equal(requireDistinctR3PriorEvidence(g,rows,evidence,at).witnessed_conditional_packet_b_rows,1);
  const partialRows=rows.map((r,i)=>i>=2?{...r,bound:false}:r);
  const partialEvidence=evidence.map((r,i)=>i>=2?{...r,bound:false,timely_bound:false,bound_member_observations:null}:r);
  const partial=requireDistinctR3PriorEvidence(g,partialRows,partialEvidence,at);
  assert.equal(partial.reservations,4);assert.equal(partial.bindings,2);
  assert.equal(partial.unbound_query_count,2);assert.equal(partial.witnessed_conditional_packet_b_rows,1);
  assert.throws(()=>requireDistinctR3PriorEvidence(g,partialRows.map((r,i)=>i===2?{...r,attempt_run_id:"foreign"}:r),partialEvidence,at),/PRIOR_ORIGINAL_LEDGER/);
  assert.throws(()=>requireDistinctR3PriorEvidence(g,partialRows,partialEvidence.map((r,i)=>i===2?{...r,bound_member_observations:0}:r),at),/READBACK_COUNTS_OR_IDENTITY/);
  assert.throws(()=>requireDistinctR3PriorEvidence(g,partialRows,partialEvidence.map((r,i)=>i===1?{...r,uncertain_rows:1}:r),at),/PRIOR_PRESERVATION_REQUIRED/);
  assert.throws(()=>requireDistinctR3PriorEvidence(g,partialRows,partialEvidence.map(r=>({...r,witnessed_conditional_packet_b_rows:0,witnessed_packet_b_rows:0})),at),/PRIOR_PRESERVATION_REQUIRED/);
 assert.throws(()=>requireDistinctR3PriorEvidence(g,rows.map((r,i)=>i===0?{...r,attempt_run_id:"wrong"}:r),evidence,at),/PRIOR_ORIGINAL_LEDGER/);
 assert.throws(()=>requireDistinctR3PriorEvidence(g,rows,evidence.map(r=>({...r,witnessed_conditional_packet_b_rows:0,witnessed_packet_b_rows:0})),at),/PRIOR_PRESERVATION_REQUIRED/);
 assert.throws(()=>requireDistinctR3PriorEvidence(g,rows,evidence,t24.plannedDispatchUtc),/PRIOR_ORIGINAL_LEDGER/);
});
