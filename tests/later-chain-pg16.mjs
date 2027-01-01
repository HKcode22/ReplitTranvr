// One cycle's T-6h path from end to end on a disposable PostgreSQL 16 with the
// historical SQL: a signed source response, then the producer job's two stages,
// enrollment and the PRE writer, exactly as the protected jobs call them.
// Synthetic keys, rules, airports and flights. No network, no provider call.
import assert from "node:assert/strict";
import {createHash,createPrivateKey,generateKeyPairSync,sign} from "node:crypto";
import {setTimeout as sleep} from "node:timers/promises";
import {EventEmitter} from "node:events";
import {Readable} from "node:stream";
import {readFileSync,readdirSync,mkdirSync,writeFileSync,mkdtempSync,cpSync} from "node:fs";
import {execFileSync} from "node:child_process";
import {tmpdir} from "node:os";
import {join} from "node:path";
import pg from "pg";
import {readProductionSignedSourceChild,createProductionLaterPreLanes} from "../server/collection/signed-day.mjs";
import {runProtectedStoredSourceChild} from "../server/collection/protected-runtime.mjs";
import {createProductionDetachedPostLane,existingPostRequestSha} from "../server/collection/production.mjs";
import {researchDigest,loadPacketBPolicy} from "../server/collection/packet.mjs";
import {createDetachedSettlementAuthority} from "../server/collection/association.mjs";
import {preservationRow,installPreservationRow} from "../server/collection/preservation-row.mjs";
import {loadLaterInputs,runLaterStage,stageEnvironment} from "../scripts/uv022-branch-later-runtime.mjs";
import {readProductionSignedT24Roster} from "../server/collection/signed-day.mjs";
import {runEnrollmentPasses,originalReviewedLaterScope} from "../scripts/uv022-prepare-runtime.mjs";
import {runPrePasses,reviewedNativePreProofArchive} from "../scripts/uv022-branch-pre-runtime.mjs";
import {contract,profile,setup,h} from "./packet-fixture.mjs";
import {preAttestContext,preAttestIssueInput} from "../scripts/uv022-pre-attest-execution.mjs";
import {associationReviewSha256,ASSOCIATION_REVIEW_APPROVAL} from "../scripts/uv022-detached-settlement-compose.mjs";
import {PUBLIC_KEY as ATTEST_PUBLIC_KEY,SIGNING_KEY as ATTEST_KEY} from "../scripts/uv022-pre-attest-once.mjs";
import {createStoredProductionDetachedPreAttestationSweep,createProductionDetachedPreAttestationPublisher} from "../server/collection/signed-day.mjs";
import {composeInputs,COMPOSED_NAMES} from "../scripts/uv022-outcome-inputs.mjs";
import {OUTCOME_DAYS_SQL,outcomeReviewSha256,outcomeSettings,OUTCOME_REVIEW_APPROVAL,OUTCOME_SETTINGS_PATH} from "../scripts/uv022-outcome-request-compose.mjs";
import {issueApprovedDetachedPostInventory} from "../scripts/uv022-post-draft-issuer.mjs";
import {readValidatedPostSettlementScope} from "../scripts/uv022-branch-post-settlement-runtime.mjs";
import {assertPostLifecycleAssociation} from "../scripts/uv022-post-archive-scope.mjs";
import {createProductionDetachedPostSupplyPublisher,createProductionDetachedPostRoutePublisher,createProductionDetachedPostRouteReader,createProductionDetachedPostSupplyReader} from "../server/collection/signed-day.mjs";
import {createStoredProductionDetachedSettlementSweep,createProductionDetachedSettlementPublisher,createProductionDetachedSettlementSelector} from "../server/collection/signed-day.mjs";
import {createProductionConditionalSettlementLane} from "../server/collection/packet.mjs";

if(process.env.GITHUB_ACTIONS!=="true"||process.env.PGPASSWORD!=="uv022_disposable_fixture_only"||process.env.DATABASE_URL||process.env.AERODATABOX_API_KEY||process.env.RAPIDAPI_KEY)throw Error("DISPOSABLE_CONTRACT_FIXTURE_ONLY");
const config={host:"127.0.0.1",port:5432,database:"neondb",ssl:false,connectionTimeoutMillis:5000};
const admin=new pg.Pool({...config,user:"postgres",password:process.env.PGPASSWORD,max:2});
const pools=[];
const H=x=>x.repeat(64),hash=x=>createHash("sha256").update(x).digest("hex"),iso=x=>new Date(x).toISOString(),day=x=>iso(x).slice(0,10);
const q=async(sql,args=[])=>admin.query(sql,args);
const row=async(sql,args=[])=>(await q(sql,args)).rows[0];
const n=async(sql,args=[])=>Number(Object.values(await row(sql,args))[0]);
const dbNow=async()=>(await row("SELECT clock_timestamp() t")).t.getTime();
const password="uv022_contract_fixture_only";
const step=name=>console.log("UV022_LATER_CHAIN",name);
// The same chain for either later horizon. Only 6-hour records are verified
// and labelled, so a 90-minute run ends at the kept record.
const HORIZON=process.env.UV022_LATER_HORIZON||"T-6h";
const OFFSET={"T-24h":86400000,"T-6h":21600000,"T-90m":5400000}[HORIZON];
// A 24-hour run also has the collector read the stored packets back, and writes
// the witness beside each record.
const EARLY=HORIZON==="T-24h";
assert.ok(OFFSET,"unknown horizon");
// With a provider key, the same chain runs on real flights (the live rehearsal).
// The database is still disposable, and nothing from a flight may reach this
// public log: only counts, codes and positions in the code.
const LIVE=process.env.UV022_LIVE_PROVIDER_KEY??"";
// Load run: this many flights sharing one cutoff, written as production writes
// them, then stop. FLIGHTS is what the ordinary run uses.
const LOAD=LIVE?0:Number(process.env.UV022_LOAD_FLIGHTS??0),FLIGHTS=LOAD||2;
// With a clock file (Postgres and this process both read it), the chain goes on
// past departure plus two hours, to the kept bundle and its label.
// With a real provider key and a clock started hours back, the flights bought
// have already left, so their real outcome can be asked for and matched at once.
const CLOCK=HORIZON==="T-6h"?process.env.UV022_CLOCK_FILE??"":"";
// With a movable clock the hours are skipped; without one they are waited for.
let moved=CLOCK?Number(readFileSync(CLOCK,"utf8").trim()):0;
async function waitUntil(target){
 if(!CLOCK){const wait=target-await dbNow();if(wait>0)await sleep(wait);return}
 const ahead=target-Date.now();
 if(ahead>0){moved+=Math.ceil(ahead/1000)+1;writeFileSync(CLOCK,(moved<0?"":"+")+moved+"\n");}
 assert.ok(Date.now()>=target,"this process's clock did not move");
 assert.ok(await dbNow()>=target,"the database clock did not move");
}
const report=(name,value)=>console.log("UV022_LIVE",name,JSON.stringify(value));
for(const event of ["uncaughtException","unhandledRejection"])process.on(event,e=>{
 if(!LIVE){console.error(e);process.exit(1)}
 const safe=/^[A-Z0-9_]+$/.test(e?.message??"")?e.message:"(withheld)";
 console.log("UV022_LIVE FAILED",e?.name,e?.code??"",safe,Number.isFinite(e?.actual)?"actual="+e.actual+" expected="+e.expected:"");
 console.log(String(e?.stack??"").split("\n").filter(l=>/^\s+at /.test(l)).slice(0,8).join("\n"));
 process.exit(1);
});
async function makeRole(role,login=role){
 if(login!==role)await q("CREATE ROLE "+role+" NOLOGIN NOINHERIT");
 await q("CREATE ROLE "+login+" LOGIN PASSWORD '"+password+"' NOINHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE");
 if(login!==role)await q("GRANT "+role+" TO "+login+" WITH SET TRUE, INHERIT FALSE, ADMIN FALSE");
 await q("GRANT USAGE ON SCHEMA clean TO "+role);
 return scopedPool(role,login);
}
// A worker that dies part-way: from the chosen database call on, every
// connection it holds is gone and no further call succeeds.
const DIES=Boolean(process.env.UV022_WORKER_DIES);
const fuse={left:Infinity,blown:false};
function mortal(client){
 let gone=false;
 const release=x=>{if(!gone){gone=true;client.release(fuse.blown?true:x)}};
 return {release,query:async(...args)=>{
  if(fuse.blown||fuse.left--<=0){fuse.blown=true;release(true);throw Object.assign(Error("UV022_WORKER_DIED"),{code:"UV022_WORKER_DIED"})}
  return client.query(...args);
 }};
}
// Runs a free step with the worker dying one call later each time, until a run
// gets through untouched. Whatever a dead run left behind must not stop that.
async function survivesDeath(name,run){
 if(!DIES)return run();
 for(let after=0;after<2000;after++){
  fuse.left=after;fuse.blown=false;
  let result,error;
  try{result=await run()}catch(e){error=e}
  const died=fuse.blown;fuse.left=Infinity;fuse.blown=false;
  if(died)continue;
  if(error)throw error;
  console.log("UV022_LATER_CHAIN SURVIVED_"+name,after,"deaths");
  return result;
 }
 throw Error("UV022_NEVER_FINISHED_"+name);
}
function scopedPool(role,login){
 const pool=new pg.Pool({...config,user:login,password,max:2,connectionTimeoutMillis:8000});pools.push(pool);
 // The jobs deliberately hide database errors. Here every value is synthetic,
 // so print them: a refusal is otherwise a status code with no cause.
 return {connect:async()=>{const c=await pool.connect();try{if(login!==role)await c.query("SET ROLE "+role)}catch(e){c.release(true);throw e}
  const worker=mortal(c);
  return {release:worker.release,query:async(...args)=>{try{return await worker.query(...args)}catch(e){if(!fuse.blown)console.log("UV022_LATER_CHAIN_SQL",role,e.code,LIVE?(/^[A-Z0-9_]+$/.test(e.message)?e.message:"(withheld)"):e.message);throw e}}}}};
}
const staged=".uv022-contracts/migrations/staged";
const migration=v=>{const files=readdirSync(staged).filter(x=>x.startsWith(v+"__"));assert.equal(files.length,1);return readFileSync(staged+"/"+files[0],"utf8")};

// The historical enrollment and queue migrations, owned by a non-superuser.
async function installEnrollment(){
 for(const v of ["V0081","V0111","V0087","V0088"])await q(migration(v));
 await q("CREATE ROLE phase5_fids_pre_writer_prod_20261107 NOLOGIN NOINHERIT");
 await q("CREATE ROLE phase5_p30_pre_login_20261107 LOGIN PASSWORD '"+password+"' NOINHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOBYPASSRLS");
 await q("GRANT phase5_fids_pre_writer_prod_20261107 TO phase5_p30_pre_login_20261107 WITH SET TRUE, INHERIT FALSE, ADMIN FALSE");
 await q("GRANT USAGE ON SCHEMA clean TO phase5_fids_pre_writer_prod_20261107");
 await q("CREATE ROLE phase5_cd_ci_owner LOGIN PASSWORD '"+password+"' CREATEROLE NOINHERIT NOSUPERUSER NOCREATEDB NOBYPASSRLS");
 await q("ALTER SCHEMA clean OWNER TO phase5_cd_ci_owner");
 await q("ALTER TABLE clean.phase5_cd_pre_task_v39 OWNER TO phase5_cd_ci_owner");
 await q("ALTER TABLE clean.phase5_cd_pre_admission_receipt_v39 OWNER TO phase5_cd_ci_owner");
 await q("GRANT TRIGGER ON clean.flight_snapshots TO phase5_cd_ci_owner");
 for(const sig of ["phase5_cd_claim_due_v39(text,integer,integer)","phase5_cd_mark_write_started_v39(bigint,text,bigint)","phase5_cd_ack_verified_v39(bigint,text,bigint,bigint,text)","phase5_cd_reap_once_v39(integer)","phase5_cd_admit_stage14_pre_v39(bigint,text,bigint,text,text,text,text,timestamptz,timestamptz,text,text,text)","phase5_cd_scope_snapshot_insert_v39()","phase5_cd_scope_snapshot_immutable_v39()"])
  await q("ALTER FUNCTION clean."+sig+" OWNER TO phase5_cd_ci_owner");
 await q("GRANT SELECT ON clean.phase5_fids_allowed_query_v39,clean.phase5_fids_physical_attempt_v39,clean.phase5_fids_original_binding_v39,clean.fids_query_response,clean.flight_population,clean.flight_snapshots TO phase5_cd_ci_owner WITH GRANT OPTION");
 await q("GRANT SELECT(snapshot_id,flight_instance_id,population_query_id,fids_response_hash,source_query_digest,rights_review_sha256,selected_t_native_utc,selected_t_version,t24_cutoff_utc,frame_hash,config_hash,post_pre_commit_db_observed_at_utc) ON clean.phase5_t24_postcommit_witness_v39 TO phase5_cd_ci_owner WITH GRANT OPTION");
 await q("GRANT USAGE ON SEQUENCE clean.phase5_cd_pre_task_v39_task_id_seq TO phase5_cd_ci_owner WITH GRANT OPTION");
 const owner=new pg.Client({...config,user:"phase5_cd_ci_owner",password});
 await owner.connect();try{for(const v of ["V0089","V0090","V0092","V0091","V0100","V0112","V0114"])await owner.query(migration(v))}finally{await owner.end()}
}
async function installPrivateStore(){
 await q("CREATE ROLE neondb_owner LOGIN PASSWORD '"+password+"' CREATEROLE NOINHERIT NOSUPERUSER NOCREATEDB NOBYPASSRLS");
 await q("GRANT CREATE ON DATABASE neondb TO neondb_owner");
 await q("GRANT USAGE,CREATE ON SCHEMA clean TO neondb_owner");
 await q("GRANT SELECT,UPDATE ON clean.adb_phase6_authorization TO neondb_owner");
 await q("GRANT SELECT ON clean.adb_incident_stop,clean.adb_collection_meta TO neondb_owner");
 const owner=new pg.Client({...config,user:"neondb_owner",password});await owner.connect();
 try{for(const v of ["V0094","V0095","V0097","V0098","V0099","V0101","V0105","V0106","V0108"])await owner.query(migration(v))}finally{await owner.end()}
 await q("REVOKE CREATE ON SCHEMA clean FROM neondb_owner");
 const login="phase6_private_reader_login_uv022_fixture",group="phase6_private_frozen_reader_v39";
 const publisherLogin="phase6_private_publisher_login_uv022_fixture",publisherGroup="phase6_private_frozen_publisher_v39";
 for(const [l,g] of [[login,group],[publisherLogin,publisherGroup]]){
  await q("CREATE ROLE "+l+" LOGIN PASSWORD '"+password+"' NOINHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOBYPASSRLS");
  await q("GRANT "+g+" TO "+l+" WITH SET TRUE, INHERIT FALSE, ADMIN FALSE");
 }
 return {reader:scopedPool(group,login),readerLogin:login,publisher:scopedPool(publisherGroup,publisherLogin),publisherLogin};
}

// The read the attestation job uses in production, installed as its owner did.
async function installAttestationRead(){
 await q(migration("V0115"));
 await q("GRANT USAGE,CREATE ON SCHEMA phase7_private TO neondb_owner");
 await q("GRANT SELECT ON phase7_private.pre_fragment_v39,phase7_private.pre_source_link_v39,phase7_private.pre_preservation_policy_v39,clean.flight_snapshots,clean.phase5_cd_pre_task_v39,clean.phase5_fids_original_binding_v39,clean.phase5_fids_allowed_query_v39,clean.fids_query_response,clean.flight_population,clean.phase5_t24_postcommit_witness_v39 TO neondb_owner");
 await q("ALTER FUNCTION phase7_private.read_bound_conditional_t6_group_v39(text,bigint,text,text,integer,text,text,text) OWNER TO neondb_owner");
 const role="phase7_post_scoped_prod20261120",pool=await makeRole(role);
 await q("GRANT USAGE ON SCHEMA phase7_private TO "+role);
 const installer=new pg.Client({...config,user:"neondb_owner",password});await installer.connect();
 try{
  await installer.query(migration("V0122"));
  await q("GRANT EXECUTE ON FUNCTION phase7_private.read_bound_conditional_t6_group_v39(text,bigint,text,text,integer,text,text,text,text) TO "+role);
  const {scientificReaderInstallSql}=await import("../scripts/uv022-owner-scientific-readers.mjs");
  await installer.query(scientificReaderInstallSql("pre"));
  // The successor that also reads beside a 24-hour record. The chain below
  // must behave exactly as before with it.
  await installer.query(readFileSync("migrations/staged/V0132__phase7_detached_t6_read_beside_t24_v39.sql","utf8"));
  assert.doesNotMatch((await installer.query("SELECT pg_get_functiondef('phase7_private.read_detached_t6_pre_commit_v39(text,text,text,text,integer,text,text,text,text)'::regprocedure) d")).rows[0].d,/T-24h|t24_postcommit/);
 }finally{await installer.end()}
 return pool;
}

try{
 assert.equal(Math.floor(Number((await row("SELECT current_setting('server_version_num') v")).v)/10000),16);
 const sourcePool=await makeRole("phase5_fids_source_prod_20261107","phase5_p5_source_login_20261108");
 const prepare=await makeRole("phase5_fids_prepare_prod_20261107","phase5_p30_prepare_login_20261107");
 const roleSource="phase5_fids_source_prod_20261107";
 await installEnrollment();
 const store=await installPrivateStore();
 await q(readFileSync("migrations/staged/V0130__phase5_http_non200_receipt_v39.sql","utf8"));
 await q("GRANT EXECUTE ON FUNCTION clean.record_phase5_http_non200_v39(text,text,text,integer) TO "+roleSource);
 await q("GRANT EXECUTE ON FUNCTION clean.read_phase5_http_non200_v39(text,text,text),clean.read_phase5_detached_reservation_proof_v39(text,text,text,text,text,text,text,text,timestamptz,timestamptz),clean.read_phase5_source_live_admission_v39(text,text,text,text) TO "+roleSource);
 await q("GRANT SELECT ON clean.phase5_fids_allowed_query_v39,clean.phase5_fids_physical_attempt_v39,clean.phase5_fids_github_prearm_v39 TO "+roleSource);
 await q("GRANT EXECUTE ON FUNCTION clean.prearm_phase5_fids_github_query_v39(text,text,text,text,text,text) TO "+roleSource);
 await q("GRANT SELECT,INSERT ON clean.fids_query_response,clean.flight_population,clean.phase5_fids_original_binding_v39 TO "+roleSource);
 await q("GRANT USAGE ON SEQUENCE clean.flight_population_id_seq TO "+roleSource);
 await q("GRANT EXECUTE ON FUNCTION clean.reserve_phase5_fids_physical_get_v39(text,text,text,text,text,text) TO "+roleSource);

 // The historical ledger blacks out around UTC midnight, and this run lasts
 // about twenty minutes on the real database clock. Wait it out, never shift it.
 // Outcome requests keep clear of UTC midnight, so a run that would ask for one
 // there is held until after it and the second flight's cutoff has passed.
 // With a movable clock, start the run on the far side instead.
 if(CLOCK){const day=86400000,at=Date.now()%day;if(at>22.5*3600000||at<20*60000)await waitUntil(Date.now()-at+(at<20*60000?0:day)+20*60000)}
 let now=await dbNow();
 const midnight=Date.parse(day(now)+"T00:00:00.000Z")+86400000;
 if(midnight-now<40*60000){await sleep(midnight-now+1000);now=await dbNow()}

 // Weather comes first: on real reports it waits two minutes, longer than the
 // source request window below stays open.
 // Weather saved before the source response, on a local copy of the data
 // branch: NOAA itself when live, a made-up report otherwise. The record
 // material reads it the way it does in production.
 {
  const {collectWeather}=await import("../server/collection/weather-store.mjs");
  const {publishWeather}=await import("../scripts/uv022-weather.mjs");
  const root=mkdtempSync(join(tmpdir(),"uv022-chain-weather-")),dir=join(root,"collected"),remote=join(root,"remote.git");
  execFileSync("git",["init","--quiet","--bare",remote]);
  const savedMs=LIVE?Date.now():now-600000;
  const made=[{icaoId:"WSSS",metarType:"METAR",obsTime:Math.floor(savedMs/1000)-300,visib:6,wspd:9,temp:27.4,dewp:24.1,wdir:190,wgst:18,altim:1009.6,wxString:"-TSRA",clouds:[{cover:"FEW",base:1800},{cover:"BKN",base:3200}]}];
  const saved=await collectWeather(["WSSS"],{now:()=>savedMs,...(LIVE?{}:{requestImpl:async()=>({status:200,arrayBuffer:async()=>Buffer.from(JSON.stringify(made))})})});
  mkdirSync(dir);
  for(const [file,bytes] of saved.files)writeFileSync(join(dir,file),bytes);
  writeFileSync(join(dir,"index.json"),JSON.stringify(saved.index));
  process.env.GIT_COMMITTER_DATE=iso(savedMs).replace(/\.\d{3}Z$/,"Z");
  publishWeather({dir,base:root,url:remote});
  delete process.env.GIT_COMMITTER_DATE;
  process.env.UV022_RECORD_WEATHER="1";process.env.UV022_WEATHER_REMOTE=remote;
  // The writer notes its extra inputs here, as the protected job does.
  process.env.UV022_NOTES_FILE=join(root,"notes.jsonl");
  // A snapshot counts only two minutes after it was saved.
  if(LIVE){await sleep(130000);now=await dbNow()}
 }
 // A T-6h source query whose two flights reach their cutoffs about 19 and 23
 // minutes from now: a flight without a leg ID must be reviewed 15 minutes
 // before its cutoff.
 const start=Math.floor(now/1000)*1000-1000,end=start+60000;
 const service=Math.ceil((now+OFFSET+(LIVE?24:19)*60000)/60000)*60000,cutoffFirst=service-OFFSET,cutoffSecond=cutoffFirst+4*60000;
 const manifest=h("manifest"),rights=h("rights"),cal=H("b"),cfg=hash("fixture config"),frame=hash("fixture frame"),draw=H("e"),provider=H("1"),release=H("2"),category=H("3"),price=H("4"),grid=H("5"),range=H("6"),run="12345678910",query=hash("fixture query"),code="9".repeat(40);
 const local=ms=>iso(ms+8*3600000).slice(0,16);
 await q("INSERT INTO clean.adb_phase6_authorization(authorization_id,manifest_sha256,calendar_hash,config_hash,code_sha,schema_version,phase6_start_date,alert_cap_per_parent_day,unsettled_burst_margin_credits,protected_alert_floor,enabled,predecessor_evidence_ids) VALUES('UV022-CHAIN',$1,$2,$3,$4,'v39',$5,1900,10,1000,true,'[\"synthetic-uv022\"]'::jsonb)",[manifest,cal,cfg,code,day(now)]);
 await q("INSERT INTO clean.adb_phase6_calendar_day(run_day_index,budget_day_id,calendar_hash,config_hash,date_utc,utc_slot,time_class,window_shape,evaluation_partition,draw_type,slot_regions,anchor_icao,frozen_draw_seed,scheduled_start_utc,active_duration_minutes,frame_hash) VALUES(1,'P6D01',$1,$2,$3,'CI','CI','4h','CI','NEW_TEMPLATE',$4::jsonb,'WSSS','uv022-ci',$5,240,$6)",[cal,cfg,day(service),JSON.stringify({HUB:"ASIA",MID_A:"MIDDLE_EAST",MID_B:"SOUTH_AMERICA",REGIONAL:"NORTH_AMERICA"}),iso(service),frame]);
 for(const [slot,airport,region] of [["HUB","WSSS","ASIA"],["MID_A","OMAA","MIDDLE_EAST"],["MID_B","SKBO","SOUTH_AMERICA"],["REGIONAL","KGPT","NORTH_AMERICA"]]){
  await q("INSERT INTO clean.adb_sampling_draw(run_day_index,slot_id,target_region,draw_type,selected_icao,frozen_draw_seed,adaptive_state_hash,probability_vector,airport_layer_design_probability,selected_at_utc) VALUES(1,$1,$2,'NEW_TEMPLATE',$3,'uv022-ci',$4,$5::jsonb,$6,$7)",[slot,region,airport,slot==="REGIONAL"?H("9"):null,slot==="REGIONAL"?JSON.stringify([{icao:airport,probability:1,drawScore:1}]):null,slot==="REGIONAL"?1:null,iso(now-25*3600000)]);
 }
 // The moved clock sends the second outcome request on a later day.
 const chargeDays=CLOCK?[day(now),day(now+86400000)]:[day(now)];
 await q("INSERT INTO clean.phase5_fids_cycle_budget_v39(manifest_sha256,cycle_api_ceiling,other_category_reserved_units,protected_api_floor_units) VALUES($1,2000,$2,1000)",[manifest,4*chargeDays.length]);
 await q("INSERT INTO clean.phase5_fids_day_budget_v39(manifest_sha256,run_day_index,budget_day_utc,calendar_hash,config_hash,frame_hash,early_draw_sha256,daily_api_ceiling,daily_other_reserved_units) VALUES($1,1,$2,$3,$4,$5,$6,20,4)",[manifest,day(service),cal,cfg,frame,draw]);
 for(const charge of chargeDays)
  await q("INSERT INTO clean.phase5_fids_utc_charge_budget_v39(manifest_sha256,charge_day_utc,daily_api_ceiling,daily_other_reserved_units) VALUES($1,$2,20,4)",[manifest,charge]);
 await q("INSERT INTO clean.phase5_fids_seven_rest_release_v39(manifest_sha256,reviewed_source_request_grid_sha256,reviewed_provider_range_sha256,verified_provider_max_range_minutes,reviewed_category_budget_sha256) VALUES($1,$2,$3,240,$4)",[manifest,grid,range,category]);
 for(const cat of ["FIDS_BASE_UNITS","FIDS_SPLIT_UNITS","FIDS_RETRY_UNIT_BUDGET","VALIDATION_UNIT_BUDGET","OUTCOME_REST_UNIT_BUDGET","HISTORY_BOOTSTRAP_UNIT_BUDGET","DIAGNOSTIC_UNIT_BUDGET"]){
  // Base units are exactly two per signed source query; this cycle has one.
  const units=cat==="FIDS_BASE_UNITS"?2:cat==="OUTCOME_REST_UNIT_BUDGET"?4:0;
  // The cycle cap covers every charge day together. A later day has no source
  // query of its own, so it plans no base units.
  const planned=chargeDays.map((charge,i)=>[charge,i&&cat==="FIDS_BASE_UNITS"?0:units]);
  await q("INSERT INTO clean.phase5_fids_cycle_rest_category_cap_v39(manifest_sha256,category,ceiling_units) VALUES($1,$2,$3)",[manifest,cat,planned.reduce((sum,[,n])=>sum+n,0)]);
  for(const [charge,n] of planned)
   await q("INSERT INTO clean.phase5_fids_utc_rest_category_budget_v39(manifest_sha256,charge_day_utc,category,planned_units) VALUES($1,$2,$3,$4)",[manifest,charge,cat,n]);
 }
 await q("INSERT INTO clean.phase5_fids_allowed_query_v39(query_digest,manifest_sha256,run_day_index,query_key,slot_id,horizon,airport_icao,early_draw_sha256,reviewed_release_sha256,rights_review_sha256,provider_contract_sha256,github_run_id,service_window_start_utc,service_window_end_utc,from_local,to_local,airport_iana_timezone,provider_api_version,fids_protocol_version,planned_dispatch_utc,planned_charge_utc_date,hard_latest_dispatch_utc,prediction_cutoff_utc,state) VALUES($1,$2,1,'UV022-CHAIN-T6','HUB','"+HORIZON+"','WSSS',$3,$4,$5,$6,'00000',$7,$8,$9,$10,'Asia/Singapore','1.15.4','v39',$11,$12,$13,$14,'PREPARED')",[query,manifest,draw,release,rights,provider,iso(service),iso(service+14400000),local(service),local(service+14400000),iso(start),day(now),iso(end),iso(cutoffFirst)]);
 await q("INSERT INTO clean.phase5_fids_exact_query_partition_v39(query_digest,manifest_sha256,segment_index,partition_index,window_shape,rest_category,reviewed_provider_range_sha256) VALUES($1,$2,1,1,'4h','FIDS_BASE_UNITS',$3)",[query,manifest,range]);
 step("CYCLE_ROWS_READY");

 // The signed day: the source query packet, its registry and index revision 1.
 const keys=Object.fromEntries(["day","query","later","lane","proof","post","attest","route"].map(k=>[k,generateKeyPairSync("ed25519")]));
 const fp=k=>hash(keys[k].publicKey.export({type:"spki",format:"der"})),pem=k=>keys[k].publicKey.export({type:"spki",format:"pem"}).toString();
 const secretKey=k=>Buffer.from(keys[k].privateKey.export({type:"pkcs8",format:"pem"})).toString("base64");
 const stable={independentStudyTrustPinsApproved:true,expectedReaderSessionLogin:store.readerLogin,reviewedCodeSha:code,manifestSha256:manifest,calendarSha256:cal,releaseSha256:release,rightsSha256:rights,dayReviewerFingerprintSha256:fp("day"),dayReviewerPublicKeyPem:pem("day"),queryReviewerFingerprintSha256:fp("query"),queryReviewerPublicKeyPem:pem("query")};
 const wire=(review,k)=>Buffer.from(JSON.stringify({review,signatureBase64:sign(null,Buffer.from(review.audience+":v1\n"+JSON.stringify(review)),keys[k].privateKey).toString("base64")}));
 const registryPath="data-collection/phase5/frozen/source_day01_registry_chain.json",packetPath="data-collection/phase5/frozen/sourceq_day01_chain.json";
 const limits={timeoutMs:LIVE?30000:5000,maxBodyBytes:LIVE||LOAD?4194304:100000,maxRows:LIVE||LOAD?1000:100,sourceAccessSeconds:82800,rightsNotAfterUtc:iso(now+48*3600000)};
 const packet={schema:"v39.phase5.github-source-one-query-template.v2",manifestSha256:manifest,queryDigestSha256:query,plan:{acquisition:{runDayIndex:1,slot:"HUB",horizon:HORIZON,icao:"WSSS",queryKey:"UV022-CHAIN-T6",apiUnitsPerAttempt:2,maxAttempts:1,providerQueryDirection:"Departure",serviceWindowStartUtc:iso(service),serviceWindowEndUtc:iso(service+14400000),scheduledRequestUtc:iso(start),earliestPlannedCutoffUtc:iso(cutoffFirst),plannedAirportSelectionUtc:iso(now-25*3600000),physicalChargeDayUtc:day(now),maxResponseAndPersistSeconds:120},day:{runDayIndex:1,scheduledStartUtc:iso(service)},sourcePartition:{schema:"v39.phase5.amendment-c.source-segment-partition.v1",reviewedProviderRangeEvidenceSha256:range,verifiedProviderMaxRangeMinutes:240,windowShape:"4h",segmentIndex:1,partitionIndex:1},expectedEarlyDrawSha256:draw,reviewedReleaseSha256:release,reviewedProviderRightsSha256:rights,openapiSha256:provider,independentlyApprovedSourceAndRetention:true,githubOnlyOwnerApproved:true,localFrom:local(service),localTo:local(service+14400000),ianaTimezone:"Asia/Singapore",providerApiVersion:"1.15.4",fidsProtocolVersion:"v39",conditionalService:{protocolSha256:h("fixture conditional protocol"),cohortStartUtc:iso(service),effectiveUtc:iso(now-86400000),reviewedConditionalServiceScope:true}}};
 const packetBytes=Buffer.from(JSON.stringify(packet)),registryBytes=Buffer.from(JSON.stringify({schema:"v39.phase5.signed-per-day-source-batch-readonly.v1",manifestSha256:manifest,runDayIndex:1,entries:[{filePath:packetPath,expectedPacketSha256:hash(packetBytes),expectedQueryDigestSha256:query}]}));
 const expiry=iso(now+6*3600000),valid=iso(now+3*3600000),registryEvidence=H("a"),queryEvidence=H("d");
 const queryReview={schema:"v39.phase6.external-source-post-review-ed25519.v1",audience:"HKcode22/ReplitTranvr:PHASE6_PRIVATE_SOURCE_POST_REVIEW",kind:"SOURCE_QUERY_PACKET",logicalPath:packetPath,contentSha256:hash(packetBytes),reviewedCodeSha:code,manifestSha256:manifest,rightsSha256:rights,runDayIndex:1,shardIndex:1,externalReviewEvidenceSha256:queryEvidence,reviewedAtUtc:iso(now-240000),retentionNotAfterUtc:expiry,validUntilUtc:valid,reviewerPublicKeyFingerprintSha256:fp("query")};
 const insertPacket=(path,kind,bytes,evidence,reviewed,committed,reviewWire)=>q("INSERT INTO phase6_private.frozen_native_packet_v39(logical_path,run_day_index,shard_index,kind,content_sha256,reviewed_code_sha,manifest_sha256,rights_sha256,external_review_sha256,externally_reviewed_at_utc,retention_not_after_utc,payload_bytes,committed_at_utc,review_wire_bytes) VALUES($1,1,1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)",[path,kind,hash(bytes),code,manifest,rights,evidence,iso(reviewed),expiry,bytes,iso(committed),reviewWire]);
 await insertPacket(packetPath,"SOURCE_QUERY_PACKET",packetBytes,queryEvidence,now-240000,now-230000,wire(queryReview,"query"));
 await insertPacket(registryPath,"SOURCE_DAY_REGISTRY",registryBytes,registryEvidence,now-220000,now-210000,null);
 const route={lane:"SOURCE",runDayIndex:1,shardIndex:1,filePath:registryPath,fileSha256:hash(registryBytes),publishedAtUtc:iso(now-200000),notBeforeUtc:iso(start-120000),hardLatestUtc:iso(end),reviewEvidenceSha256:registryEvidence,sourceRegistryFilePath:null,sourceRegistrySha256:null};
 const indexBytes=Buffer.from(JSON.stringify({schema:"v39.phase6.run-day-scoped-append-only-index.v1",runDayIndex:1,revision:1,previousIndexSha256:null,manifestSha256:manifest,calendarSha256:cal,reviewedCodeSha:code,reviewedReleaseSha256:release,reviewedRightsSha256:rights,entries:[route]}));
 const indexReview={schema:"v39.phase6.day-epoch-index-external-review-ed25519.v1",audience:"HKcode22/ReplitTranvr:PHASE6_DAY_EPOCH_INDEX_EXTERNAL_REVIEW",runDayIndex:1,indexRevision:1,indexSha256:hash(indexBytes),previousIndexSha256:null,reviewedCodeSha:code,manifestSha256:manifest,calendarSha256:cal,releaseSha256:release,rightsSha256:rights,externalReviewEvidenceSha256:H("c"),reviewedAtUtc:iso(now-99000),validUntilUtc:valid,retentionNotAfterUtc:expiry,reviewerPublicKeyFingerprintSha256:fp("day")};
 {const c=await store.publisher.connect();
  try{await c.query("INSERT INTO phase6_private.signed_run_day_index_revision_v39(run_day_index,revision,previous_index_sha256,content_sha256,reviewed_code_sha,manifest_sha256,calendar_sha256,release_sha256,rights_sha256,external_review_sha256,externally_reviewed_at_utc,retention_not_after_utc,payload_bytes,review_wire_bytes) VALUES(1,1,null,$1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)",[hash(indexBytes),code,manifest,cal,release,rights,H("c"),indexReview.reviewedAtUtc,expiry,indexBytes,wire(indexReview,"day")])}
  finally{c.release(true)}}
 const signedInput={pool:store.reader,trust:stable,runDayIndex:1,indexRevision:1,indexSha256:hash(indexBytes),routingIntentSha256:hash(JSON.stringify(["phase6-reviewed-shard-handoff-v39",route.lane,route.runDayIndex,route.shardIndex,route.filePath,route.fileSha256,route.sourceRegistryFilePath,route.sourceRegistrySha256,route.notBeforeUtc,route.hardLatestUtc])),queryDigestSha256:query,scope:{providerContractSha256:provider,rangeEvidenceSha256:range,conditionalProtocolSha256:h("fixture conditional protocol"),githubRunId:run,maxRangeMinutes:240,limits}};

 // The source response, collected by the real protected child. HTTP is a
 // fixture; one flight has a provider leg id and one does not.
 // Only the fields the provider's published AirportFlightContract has: no leg
 // ID, and no private, charter or general-aviation field.
 const departure=(number,at)=>({number,status:"Expected",codeshareStatus:"IsOperator",isCargo:false,
  departure:{airport:{icao:"WSSS"},scheduledTime:{utc:iso(at)}},arrival:{airport:{icao:"OMAA"},scheduledTime:{utc:iso(at+7*3600000)}},airline:{icao:"SIA",iata:"SQ"}});
 const body=Buffer.from(JSON.stringify({departures:LOAD?Array.from({length:LOAD},(_,i)=>departure("SQ "+(1000+i),service)):[departure("SQ 123",service),departure("SQ 789",service+4*60000)]}));
 let requests=0;
 const requestImpl=(_url,_opts,callback)=>{const req=new EventEmitter();req.destroy=()=>{};req.end=()=>{requests++;const response=Readable.from([body]);response.statusCode=200;response.headers={};callback(response)};return req};
 assert.equal((await readProductionSignedSourceChild(signedInput)).status,"SIGNED_SOURCE_CHILD_BOUND_NO_GO");
 const ports={get:name=>({SOURCE_WRITE:sourcePool,HTTP_RECEIPT_READER:{connect:sourcePool.connect},DAY_READER:store.reader})[name],expectedLogin:name=>name==="DAY_READER"?store.readerLogin:"phase5_p5_source_login_20261108",commission:async()=>true};
 const collected=await runProtectedStoredSourceChild({ports,reader:signedInput,credential:LIVE||"fixture-only",pacingHeadroomSeconds:5,signal:new AbortController().signal,...(LIVE?{}:{requestImpl})});
 assert.equal(collected.status,"ORIGINAL_BOUND_ENROLLMENT_PENDING");
 if(!LIVE){assert.equal(collected.memberCount,FLIGHTS);assert.equal(requests,1);}
 else{
  report("RESPONSE",{members:collected.memberCount});
  report("MEMBERS_BY_KIND",(await q("SELECT codeshare_resolution_status status,scope_classification scope,count(*)::int n,count(*) FILTER (WHERE arr_airport_icao IS NULL)::int no_destination,count(*) FILTER (WHERE arr_scheduled_utc IS NULL)::int no_arrival_time FROM clean.flight_population GROUP BY 1,2 ORDER BY 3 DESC")).rows);
 }
 step("SOURCE_RESPONSE_STORED");

 // The cycle's field rules: flight identifiers are link-only, the rest of the
 // flight fields become coarse buckets.
 const arrival={name:"arrival_delta",bucketCount:4,fieldClass:"approved_derived",transformEvidenceSha256:h("arrival_delta"),nonReconstructable:true};
 // The two inputs this system works out itself, as the cycle's real rules keep them.
 const worked=[["origin_metar_visibility_m","visibility_band",3,[1600,8000]],["airport_congestion_1h","congestion_band",4,[2,8,20]]];
 const chainContract={...contract,features:[...contract.features,arrival,...worked.map(([,name,bucketCount])=>({name,bucketCount,fieldClass:"approved_derived",transformEvidenceSha256:h(name),nonReconstructable:true}))]};
 const chainProfile={...profile,fields:[{sourceField:"scheduled_arrival_utc",outputField:"arrival_delta",role:"feature",kind:"frozen_native_t_delta_bucket",boundaries:[60,180,360],categories:null,bucketCount:4,transformEvidenceSha256:h("arrival_delta"),nonReconstructable:true},...profile.fields,
  ...worked.map(([sourceField,outputField,bucketCount,boundaries])=>({sourceField,outputField,role:"feature",kind:"numeric_threshold_bucket",boundaries,categories:null,bucketCount,transformEvidenceSha256:h(outputField),nonReconstructable:true}))]};
 const linked=["origin_icao","destination_icao","operating_carrier"];
 const base=setup(chainContract,chainProfile);
 const dispositions=base.dispositions.map(d=>{
  const transform=chainProfile.fields.find(f=>f.sourceField===d.field&&f.role==="feature");
  if(transform)return {field:d.field,disposition:"REVIEWED_DERIVED_BUCKET",outputField:transform.outputField,reviewSha256:transform.transformEvidenceSha256};
  return {...d,disposition:linked.includes(d.field)?"PURPOSE_BOUND_REFERENCE_LANE":"INDEPENDENT_SOURCE_EXACT_LANE"};
 });
 const rules=setup(chainContract,chainProfile,dispositions),reviewSha256=researchDigest(rules.review);
 loadPacketBPolicy(rules,reviewSha256);
 const linkPolicy={schema:"v39.phase7.pre-reference-link-purpose-policy.v1",termsReviewSha256:chainProfile.termsReviewSha256,independentPurposeReviewSha256:h("purpose"),scope:"SINGLE_ORIGINAL_MEMBER_LINK_ONLY",allowSubstituteCompilation:false,allowPerFlightTrainingLink:false,
  fields:linked.map(field=>({field,purpose:"link",kind:"airport_icao",fieldReviewSha256:dispositions.find(d=>d.field===field).reviewSha256}))};
 const b64=x=>Buffer.from(typeof x==="string"?x:JSON.stringify(x)).toString("base64");

 // The signed daily calendar, with the later-review settings the job reads.
 const dayPlans=Array.from({length:31},(_,i)=>{
  const at=i===0?now:now+i*86400000;
  return Buffer.from(JSON.stringify({schema:"v39.phase6.reviewed-future-day-source-plan.v1",runDayIndex:i+1,templates:[...Array.from({length:12},()=>({runDayIndex:i+1,horizon:"T-6h",scheduledRequestUtc:iso(at-3600000),earliestPlannedCutoffUtc:iso(at+3600000),serviceWindowEndUtc:iso(at+10*3600000)})),...(EARLY?Array.from({length:12},()=>({runDayIndex:i+1,horizon:"T-24h",scheduledRequestUtc:iso(at-3600000),earliestPlannedCutoffUtc:iso(at+3600000),serviceWindowEndUtc:iso(at+34*3600000)})):[])]}));
 });
 const content=h("content"),standalone=H("2"),conditional=h("fixture conditional protocol");
 const dailyPolicy=Buffer.from(JSON.stringify({schema:"v39.phase6.delegated-daily-source-review-policy.v1",delegatedDailyPacketProductionApproved:true,...(EARLY?{frameSha256:frame,configSha256:cfg}:{}),approvedCodeSha:code,manifestSha256:manifest,calendarSha256:cal,releaseSha256:release,rightsSha256:rights,
  validFromUtc:iso(now-86400000),validUntilUtc:iso(now+40*86400000),dayPlanSha256s:dayPlans.map((b,i)=>({runDayIndex:i+1,sha256:hash(b)})),
  nativeLaterReview:{approved:true,privatePublicationApproved:true,laterReviewerFingerprintSha256:fp("later"),laterReviewerPublicKeyPem:pem("later"),standaloneNoT24ProtocolSha256:standalone,frameSha256:frame,configSha256:cfg,runAndRetentionEvidenceSha256:h("run"),
   ...(EARLY?{nativeT24ReviewApproved:true,independentT24WitnessProtocolReviewed:true,reviewedWitnessOnlyRole:"phase5_fids_t24_witness_prod_20261107",
    t24WitnessDocumentSha256:h("witness"),conditionalT24Scope:{protocolSha256:conditional,externalContentUseReviewSha256:content}}:{}),
   selectedTConfig:{version:"v1",artifactHash:h("time"),semanticsEvidenceSha256:h("time"),verifiedProviderNativeSchedule:true,milestone:"departure.scheduledTime.utc"},
   maximumPopulationStalenessSeconds:10800,maximumPrivateRetentionHours:168,proofReviewLeadSecondsByHorizon:{"T-24h":900,"T-6h":300,"T-90m":300},validFromUtc:iso(now-86400000),validUntilUtc:iso(now+40*86400000)},
  ...(EARLY?{nativePreFeatureReview:{approved:true,rightsSha256:rights,externalContentUseReviewSha256:content}}:{}),
  conditionalPreFeatureReview:{schema:"v39.phase5.conditional-pre-feature-review-policy.v1",approved:true,rightsSha256:rights,protocolSha256:conditional,externalContentUseReviewSha256:content}}));
 const env={GITHUB_SHA:code,P6_PRIVATE_SOURCE_STORED_REVIEW_APPROVED:"1",P6_PRIVATE_SOURCE_STABLE_TRUST_BASE64:b64(stable),
  V39_P5_MANIFEST_SHA256:manifest,V39_P5_RELEASE_SHA256:release,V39_P5_RIGHTS_SHA256:rights,
  P6_PHASE7_PRE_POLICY_BASE64:b64({...rules,reviewSha256}),P6_PHASE7_PRE_PRESERVATION_POLICY_SHA256:reviewSha256,
  P6_PHASE7_PRE_PROOF_REVIEWER_PUBLIC_KEY_BASE64:b64(pem("proof")),P6_PHASE7_PRE_PROOF_REVIEWER_FINGERPRINT_SHA256:fp("proof"),
  P6_PHASE7_PRE_LANE_EVIDENCE_AUTHORITY_PUBLIC_KEY_BASE64:b64(pem("lane")),P6_PHASE7_PRE_LANE_EVIDENCE_AUTHORITY_FINGERPRINT_SHA256:fp("lane"),
  P6_PHASE7_POST_OUTCOME_REVIEWER_FINGERPRINT_SHA256:fp("post"),
  P6_PHASE7_PRE_REFERENCE_LINK_POLICY_BASE64:b64(linkPolicy),P6_PHASE7_PRE_REFERENCE_LINK_POLICY_SHA256:hash(JSON.stringify(linkPolicy)),
  P6_NONPAID_DAILY_POLICY_BASE64:b64(dailyPolicy.toString("utf8")),P6_NONPAID_DAILY_POLICY_SHA256:hash(dailyPolicy),
  P5_CD_GH_STANDALONE_LATER_APPROVED:"1",P5_CD_GH_STANDALONE_LATER_PROTOCOL_SHA256:standalone,P6_CONDITIONAL_SERVICE_PROTOCOL_SHA256:conditional,
  P6_NONPAID_REGISTRY_REVIEWER_PRIVATE_KEY_BASE64:secretKey("day"),P6_PHASE7_PRE_LANE_EVIDENCE_AUTHORITY_PRIVATE_KEY_BASE64:secretKey("lane"),
  P6_PHASE7_PRE_PROOF_REVIEWER_PRIVATE_KEY_BASE64:secretKey("proof"),
  ...(EARLY?{P6_PRIVATE_LATER_REVIEWER_KEY_BASE64:secretKey("later")}:{})};

 // This cycle's preservation row, through the same code the stage job runs.
 const added=await installPreservationRow(admin,preservationRow({storedPolicyBase64:env.P6_PHASE7_PRE_POLICY_BASE64,manifestSha256:manifest,
  firstStartUtc:iso(now),lastStartUtc:iso(now+86400000),publication:{validDaysBeforeFirstStart:1,validDaysAfterLastStart:1}}));
 assert.deepEqual(added,{status:"MATCH",inserted:true});

 const sourceReadTrust={manifestSha256:manifest,rightsSha256:rights,releaseSha256:release,providerContractSha256:provider,conditionalProtocolSha256:conditional,limits};
 const stagePools={reader:store.reader,source:sourcePool,publisher:store.publisher};
 const stageRun=stage=>runLaterStage({stage,pools:stagePools,sourceReadTrust,assertCommissioned:async()=>true,signal:new AbortController().signal,
  inputs:{...loadLaterInputs(stageEnvironment(env,stage),code,{builtAt:iso(now-86400000),stage}),publisherLogin:store.publisherLogin}});
 const records=await survivesDeath("RECORDS",()=>stageRun("records"));
 console.log(JSON.stringify(records));
 assert.equal(records.ok,true);
 const published=EARLY?records.t24.published:records.packets.published;
 if(EARLY)assert.equal(records.packets.published,0,"a 24-hour response made a later record");
 if(!LIVE&&!DIES){assert.equal(published,FLIGHTS);assert.equal(records.receipts.stored,FLIGHTS);}
 else if(LIVE){report("RECORDS",records);assert.ok(published>=1,"no flight became a packet");}
 step("PACKETS_AND_RECEIPTS_PUBLISHED");
 const proofs=await survivesDeath("PROOFS",()=>stageRun("proofs"));
 console.log(JSON.stringify(proofs));
 assert.equal(proofs.ok,true);
 if(!LIVE){if(!DIES)assert.equal(proofs.proofs.stored,FLIGHTS);}else{report("PROOFS",proofs);assert.ok(proofs.proofs.stored>=1);}
 step("PROOFS_PUBLISHED");
 const again=await stageRun("records"),proofsAgain=await stageRun("proofs");
 assert.equal(again.packets.published,0);assert.equal(again.receipts.due,0);assert.equal(proofsAgain.proofs.due,0);
 for(const each of LIVE?[]:[records,proofs,again])for(const value of ["WSSS","OMAA","SIA","SQ 123","SQ 789"])assert.ok(!JSON.stringify(each).includes(value),"a source value reached the log");
 step("SECOND_RUN_ADDS_NOTHING");
 if(EARLY){
  assert.equal(again.t24.published,0,"a flight got a second 24-hour packet");
  const roster=await readProductionSignedT24Roster({pool:store.reader,trust:stable,runDayIndex:1,
   scope:originalReviewedLaterScope(stable,{independentlyApprovedStandaloneProtocolSha256:standalone,conditionalPreScope:{protocolSha256:conditional,externalContentUseReviewSha256:content}}),
   t24Policy:{policyBytes:dailyPolicy,policySha256:hash(dailyPolicy),reviewerPublicKeyPem:pem("later")}});
  console.log("UV022_LATER_CHAIN_T24",JSON.stringify({status:roster.status,selected:roster.selected,reviewed:roster.reviewed,rejected:roster.rejected,heldShards:roster.heldShards}));
  assert.equal(roster.status,"SIGNED_T24_PRE_ROSTER_VERIFIED_NO_GO");
  assert.deepEqual([roster.selected,roster.rejected,roster.heldShards],[LIVE?records.t24.published:FLIGHTS,0,0]);
  step("COLLECTOR_ACCEPTS_STORED_24_HOUR_PACKETS");
 }

 // Enrollment, as the protected PREPARE job calls it.
 const calendar={policyBytes:dailyPolicy,policySha256:hash(dailyPolicy),dayPlans};
 const conditionalPreScope={protocolSha256:conditional,externalContentUseReviewSha256:content};
 const scope=originalReviewedLaterScope(stable,{independentlyApprovedStandaloneProtocolSha256:standalone,conditionalPreScope});
 const signal=new AbortController().signal;
 const {PREPARE}=createProductionLaterPreLanes({readerPool:store.reader,preparePool:prepare,trust:stable,scope,calendar,...(EARLY?{t24ReviewerPublicKeyPem:pem("later")}:{}),assertEnrollmentCommissioned:async()=>true,signal,prepareIntervalMs:1000},["PREPARE"]);
 const enrolled=await survivesDeath("ENROLLMENT",()=>runEnrollmentPasses(()=>PREPARE.tick(),signal));
 console.log(JSON.stringify({status:enrolled.status,newlyRegistered:enrolled.newlyRegistered,rejected:enrolled.rejected}));
 assert.equal(enrolled.status,"ENROLLMENT_TICK_COMPLETE");
 const tasks=await n("SELECT count(*) FROM clean.phase5_cd_pre_task_v39");
 if(!LIVE)assert.equal(tasks,FLIGHTS);else{report("ENROLLED",{tasks,published});assert.ok(tasks>=1);}
 step("BOTH_FLIGHTS_ENROLLED");
 // F020: one record per flight and horizon is the database's own rule, so a
 // retimed flight cannot be given a second one.
 assert.ok((await q("SELECT indexdef FROM pg_indexes WHERE schemaname='clean' AND tablename='phase5_cd_pre_task_v39'")).rows
  .some(r=>/^CREATE UNIQUE INDEX .*\(flight_instance_id, horizon\)$/.test(r.indexdef)),"no unique flight and horizon rule");

 // The PRE writer, as the protected PRE job calls it, with its two roles.
 const preRole="phase5_fids_pre_writer_prod_20261107",preLogin="phase5_p30_pre_login_20261107",p7Role="phase7_pre_reader_prod20261120",p7Login="phase7_pre_reader_uv022_fixture";
 await q("GRANT SELECT,INSERT ON clean.flight_snapshots TO "+preRole);
 await q("GRANT SELECT ON clean.flight_population TO "+preRole);
 await q("GRANT USAGE ON SEQUENCE clean.flight_snapshots_id_seq TO "+preRole);
 await q("GRANT USAGE ON SCHEMA phase7_private TO "+preRole);
 await q("GRANT EXECUTE ON FUNCTION phase7_private.persist_bound_pre_fragment_v39(text,text,bigint,uuid,uuid,text,text,text,text,bytea,text,timestamptz,timestamptz,integer,timestamptz) TO "+preRole);
 await q("CREATE ROLE "+p7Role+" NOLOGIN NOINHERIT");
 await q("CREATE ROLE "+p7Login+" LOGIN PASSWORD '"+password+"' NOINHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOBYPASSRLS");
 await q("GRANT "+p7Role+" TO "+p7Login+" WITH SET TRUE, INHERIT FALSE, ADMIN FALSE");
 await q("GRANT USAGE ON SCHEMA phase7_private TO "+p7Role);
 await q("GRANT SELECT ON phase7_private.pre_fragment_v39 TO "+p7Role);
 const prePool=scopedPool(preRole,preLogin),fragmentReader=scopedPool(p7Role,p7Login);
 const scopedPoolForLinks=await installAttestationRead();
 const job=loadLaterInputs(stageEnvironment(env,"proofs"),code,{builtAt:iso(now-86400000),stage:"proofs"});
 const fieldProofTrust={policy:{...rules,reviewSha256},policySha256:reviewSha256,reviewerPublicKeyPem:pem("proof"),reviewerFingerprintSha256:fp("proof")};
 const fieldProofArchive=reviewedNativePreProofArchive(env,stable,{policyBytes:dailyPolicy},fieldProofTrust);
 assert.equal(fieldProofArchive.authorityFingerprintSha256,job.archive.authorityFingerprintSha256);
 // Only a 24-hour record has a second writer, which can read the record and add
 // its own witness row but can change nothing else.
 let witness={};
 if(EARLY){
  const role="phase5_fids_t24_witness_prod_20261107",login="phase5_p30_witness_login_20261107";
  if(!await n("SELECT count(*) FROM pg_roles WHERE rolname=$1",[role]))await q("CREATE ROLE "+role+" NOLOGIN NOINHERIT");
  if(!await n("SELECT count(*) FROM pg_roles WHERE rolname=$1",[login]))await q("CREATE ROLE "+login+" LOGIN PASSWORD '"+password+"' NOINHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE");
  await q("ALTER ROLE "+login+" LOGIN PASSWORD '"+password+"'");
  await q("GRANT "+role+" TO "+login+" WITH SET TRUE, INHERIT FALSE, ADMIN FALSE");
  await q("GRANT USAGE ON SCHEMA clean TO "+role);
  // The witness table's own check reads these as the witness, so all six are needed.
  await q("GRANT SELECT ON clean.flight_snapshots,clean.phase5_fids_original_binding_v39,clean.fids_query_response,clean.flight_population,clean.phase5_fids_allowed_query_v39,clean.phase5_fids_physical_attempt_v39 TO "+role);
  await q("GRANT SELECT,INSERT ON clean.phase5_t24_postcommit_witness_v39 TO "+role);
  witness={t24ReviewerPublicKeyPem:pem("later"),witnessPool:scopedPool(role,login),assertWitnessCommissioned:async()=>true};
 }
 const preOnce=async()=>{
  const {PRE}=createProductionLaterPreLanes({readerPool:store.reader,prePool,sourcePool,fragmentReader,fragmentReaderLogin:p7Login,trust:stable,scope,calendar,
   fieldProofTrust,fieldProofArchive,sourceReadTrust,signal,assertPreCommissioned:async()=>true,livePreAdmission:async()=>true,preIntervalMs:1000,owner:"uv022-chain",claimLimit:2,leaseSeconds:120,...witness},["PRE"]);
  const passes=[];
  await runPrePasses(()=>PRE.tick(),signal,r=>passes.push(r));
  for(const r of passes)console.log(JSON.stringify({status:r.status,claimed:r.claimed,verified:r.verified,outcomes:r.outcomes}));
  return passes.reduce((sum,r)=>sum+(r.verified??0),0);
 };
 // The attestation step, as the protected job calls it, while the cutoff of the
 // first kept record is still ahead.
 let later;
 const attest=async()=>{
  const e={...env,V39_P5_POST_APPROVED_CODE_SHA:code,P6_PRIVATE_POST_STORED_REVIEW_APPROVED:"1",P6_PHASE7_PRIVATE_REVIEW_TRANSPORT_APPROVED:"1",
   V39_P5_PROVIDER_CONTRACT_SHA256:provider,[ASSOCIATION_REVIEW_APPROVAL]:associationReviewSha256(),
   P6_PRIVATE_POST_REVIEWER_TRUST_BASE64:b64({independentPostReviewerPinsApproved:true,postReviewerFingerprintSha256:fp("route"),postReviewerPublicKeyPem:pem("route")}),
   P6_PHASE7_POST_OUTCOME_REVIEWER_PUBLIC_KEY_BASE64:b64(pem("post")),[ATTEST_KEY]:secretKey("attest"),[ATTEST_PUBLIC_KEY]:b64(pem("attest"))};
  const ctx=preAttestContext(e,code,{publisherLogin:store.publisherLogin});
  const input=preAttestIssueInput(e,ctx,{calendar,sourceLimits:{...limits,manifestSha256:manifest,rightsSha256:rights,pacingHeadroomSeconds:5}});
  const sweep=createStoredProductionDetachedPreAttestationSweep({...input,readerPool:store.reader,sourcePool,scopedPool:scopedPoolForLinks,
   assertCommissioned:async()=>true,signal,limit:96,softDeadlineMs:Date.now()+60000});
  const batch=await survivesDeath("ATTEST_SWEEP",()=>sweep());
  console.log(JSON.stringify({status:batch.status,selected:batch.selected,issued:batch.issued,unverified:batch.unverified,unverifiedStages:batch.unverifiedStages,coverageComplete:batch.coverageComplete}));
  if(!LIVE)assert.equal(batch.issued,1,"the kept record was not attested before its cutoff");
  else assert.ok(batch.issued>=1,"no kept record was attested before its cutoff");
  const publish=createProductionDetachedPreAttestationPublisher({trust:{...ctx.archiveTrust,expectedPublisherSessionLogin:store.publisherLogin},
   packetPolicy:ctx.policy,associationTrust:ctx.associationTrust,readerPool:store.reader,writerPool:store.publisher,assertCommissioned:async()=>true,signal});
  const first=await survivesDeath("ATTEST_PUBLISH",()=>publish(batch.privateWires[0]));
  console.log(JSON.stringify({status:first.status}));
  assert.equal((await publish(batch.privateWires[0])).status,"DETACHED_PRE_ATTESTATION_ALREADY_VERIFIED");
  for(const wire of batch.privateWires.slice(1))await publish(wire);
  for(const value of LIVE?[]:["WSSS","OMAA","SIA","SQ 123","SQ123"])assert.ok(!JSON.stringify([ctx.review.associationPolicyBase64,first]).includes(value));
  // The daily report's own queries, on the real tables.
  const {readDayCounts}=await import("../scripts/uv022-collection-yield.mjs");
  const today=new Date().toISOString().slice(0,10),counted=await readDayCounts({query:(sql,args)=>q(sql,args)},manifest,today);
  if(!LIVE)assert.equal(counted.attested,1,"the report does not see the stored attestation");else report("ATTESTED",{issued:batch.issued,counted:counted.attested});
  step("ATTESTED_FIRST_FLIGHT_BEFORE_CUTOFF");
  // The outcome request composer's own query, on the real published rows.
  const {OUTCOME_WINDOWS_SQL}=await import("../scripts/uv022-outcome-request-compose.mjs");
  const windows=(await q(OUTCOME_WINDOWS_SQL,[manifest,(await q("SELECT min(run_day_index)::int d FROM clean.phase5_fids_allowed_query_v39 WHERE manifest_sha256=$1 AND horizon='T-6h'",[manifest])).rows[0].d,"T-6h"])).rows;
  assert.ok(windows.length>0&&windows.every(w=>w.airport_iana_timezone&&w.provider_contract_sha256),"published rows lack what a request needs");
  step("OUTCOME_WINDOWS_READ");
  // The outcome jobs' inputs, composed from these rows, then signed, published
  // and read back by the code the jobs run, and matched against the settlement rules.
  const oe={...e,GITHUB_RUN_ID:"123456789",
   [OUTCOME_REVIEW_APPROVAL]:outcomeReviewSha256(),P6_CONDITIONAL_SERVICE_PROTOCOL_SHA256:conditional};
  for(const name of COMPOSED_NAMES)delete oe[name];
  const plan=b64(JSON.stringify({reviewedCodeSha:code,sourceLimits:{manifestSha256:manifest,rightsNotAfterUtc:iso(now+40*86400000)},
   roles:{REVIEW_PUBLISHER:{expectedLogin:store.publisherLogin}}}));
  oe.UV022_PROTECTED_ROLE_PLAN_BASE64=plan;oe.UV022_PROTECTED_ROLE_PLAN_SHA256=hash(Buffer.from(plan,"base64"));
  const compose=async root=>composeInputs({env:oe,code,nowMs:await dbNow(),readTrust:()=>ctx.archiveTrust,
   readDays:async(m,horizon)=>(await q(OUTCOME_DAYS_SQL,[m,horizon])).rows,...(root?{root}:{})});
  // This window is hours ahead: with a one-hour review lead nothing is due yet.
  // The same code then runs with a lead long enough to reach it.
  const root=mkdtempSync(join(tmpdir(),"uv022-outcome-"));
  cpSync("config",join(root,"config"),{recursive:true});
  const lead=reviewLeadHours=>writeFileSync(join(root,OUTCOME_SETTINGS_PATH),JSON.stringify({...outcomeSettings(),reviewLeadHours}));
  lead(1);
  // The fixture cycle's own stage settings, naming the budget its rows were staged with.
  mkdirSync(join(root,"config/phase6b/cycle-99"),{recursive:true});
  writeFileSync(join(root,"config/phase6b/cycle-99/stage-settings.json"),JSON.stringify({signedManifestSha256:manifest,signedCostSha256:category}));
  assert.equal((await compose(root)).status,"NO_OUTCOME_DAY_DUE");
  lead(17);
  const outcome=await compose(root);
  console.log(JSON.stringify({status:outcome.status,runDayIndex:outcome.runDayIndex,requests:outcome.requests,skipped:outcome.skipped}));
  assert.equal(outcome.status,"COMPOSED");
  const draftBytes=Buffer.from(outcome.values.UV022_POST_REVIEWED_ROUTE_BASE64,"base64");
  const postReviewerTrust=JSON.parse(Buffer.from(oe.P6_PRIVATE_POST_REVIEWER_TRUST_BASE64,"base64").toString("utf8"));
  const issued=issueApprovedDetachedPostInventory({draftBytes,expectedDraftSha256:hash(draftBytes),sourceTrust:ctx.archiveTrust,postReviewerTrust,
   postReviewerKey:createPrivateKey(Buffer.from(secretKey("route"),"base64")),reviewedCodeSha:code,githubRunId:"123456789",
   observedAtUtc:iso(await dbNow()),skipElapsed:true});
  assert.equal(issued.issued,outcome.requests);
  const signed=JSON.parse(issued.privateInventoryBytes.toString("utf8")).entries;
  const supply={draftBytes,expectedDraftSha256:hash(draftBytes),trust:{...ctx.archiveTrust,expectedPublisherSessionLogin:store.publisherLogin},
   postReviewerTrust,githubRunId:"123456789",signal};
  const publishRoute=createProductionDetachedPostSupplyPublisher({...supply,readerPool:store.reader,writerPool:store.publisher,assertCommissioned:async()=>true});
  for(const wire of signed)assert.equal((await publishRoute(wire)).status,"POST_SUPPLY_COMMITTED_VERIFIED");
  assert.equal((await publishRoute(signed[0])).status,"POST_SUPPLY_ALREADY_VERIFIED");
  const supplied=await createProductionDetachedPostSupplyReader({...supply,pool:store.reader})();
  assert.equal(supplied.status,"POST_SUPPLY_READBACK_VERIFIED_NO_GO");
  assert.equal(supplied.verified,outcome.requests);
  step("OUTCOME_ROUTE_SIGNED_PUBLISHED_AND_READ_BACK");
  const composed={...oe,...outcome.values};
  const scope=readValidatedPostSettlementScope(composed,code,ctx.archiveTrust);
  const authority=createDetachedSettlementAuthority({packetPolicy:loadPacketBPolicy(scope.packetPolicyInput,composed.UV022_POST_SETTLEMENT_POLICY_REVIEW_SHA256),
   policyBytes:Buffer.from(scope.associationPolicyBase64,"base64"),expectedPolicySha256:composed.UV022_POST_ASSOCIATION_POLICY_SHA256,
   preReviewerPublicKeyPem:scope.preReviewerPublicKeyPem,postReviewerPublicKeyPem:scope.postReviewerPublicKeyPem,
   forbiddenSignerFingerprints:scope.forbiddenSignerFingerprints});
  for(const x of signed)assertPostLifecycleAssociation({input:{wire:x.wire,route:x.route},reference:{trust:x.routeTrust}},scope,authority,iso(await dbNow()));
  const funded=(await q("SELECT reviewed_category_budget_sha256 AS s FROM clean.phase5_fids_seven_rest_release_v39 WHERE manifest_sha256=$1",[manifest])).rows[0].s;
  for(const x of signed)assert.equal(x.wire.review.reviewedCategoryBudgetSha256,funded,"the database would refuse to reserve this request");
  step("OUTCOME_ROUTE_MATCHES_SETTLEMENT_RULES");
  // Send it: the composed request against the real reservation, budget and
  // custody functions, with a fake provider. The window is moved into the past
  // so the request falls due in a moment; everything else is composed as in production.
  const rolePost="phase5_other_rest_reserve_prod_20261108",roleReview="phase5_other_rest_review_prod_20261108";
  const reservePool=await makeRole(rolePost,"phase5_p5_other_rest_reserve_login_20261110");
  const reviewPool=await makeRole(roleReview,"phase5_p5_other_rest_review_login_20261110");
  await q("GRANT INSERT ON clean.phase5_other_rest_reviewed_call_v39 TO "+roleReview);
  await q("GRANT EXECUTE ON FUNCTION clean.record_phase5_http_non200_v39(text,text,text,integer) TO "+rolePost);
  await q("GRANT EXECUTE ON FUNCTION clean.reserve_phase5_detached_post_once_v39(text,text,text,text,text,text,text,text,timestamptz,timestamptz) TO "+rolePost);
  const predecessor="clean.read_phase5_detached_reservation_proof_v39(text,text,text,text,text,text,text,text,timestamptz,timestamptz)";
  await q("GRANT CREATE ON SCHEMA clean TO neondb_owner");
  await q("ALTER FUNCTION "+predecessor+" OWNER TO neondb_owner");
  await q("GRANT SELECT ON clean.phase5_other_rest_reviewed_call_v39,clean.phase5_other_rest_physical_reservation_v39 TO neondb_owner");
  // In production the same owner holds every one of these tables.
  await q("GRANT SELECT ON clean.phase5_http_non200_receipt_v39 TO neondb_owner");
  const installer=new pg.Client({...config,user:"neondb_owner",password});await installer.connect();
  try{
   const {scientificReaderInstallSql}=await import("../scripts/uv022-owner-scientific-readers.mjs");
   await installer.query(scientificReaderInstallSql("post"));
  }finally{await installer.end()}
  await q("REVOKE CREATE ON SCHEMA clean FROM neondb_owner");
  const sendNow=await dbNow(),windowEnd=sendNow-(outcomeSettings().minutesAfterWindowEnd*60000)+20000;
  const due=await composeInputs({env:oe,code,nowMs:sendNow,readTrust:()=>ctx.archiveTrust,root,
   readDays:async(m,horizon)=>(await q(OUTCOME_DAYS_SQL,[m,horizon])).rows.slice(0,1).map(r=>({...r,
    service_window_start_utc:new Date(windowEnd-3600000),service_window_end_utc:new Date(windowEnd)}))});
  assert.equal(due.status,"COMPOSED");
  const dueDraft=JSON.parse(Buffer.from(due.values.UV022_POST_REVIEWED_ROUTE_BASE64,"base64").toString("utf8"));
  // Live only: ask about the window the flights are really in.
  if(LIVE)for(const entry of dueDraft.entries){
   const r=entry.route;
   Object.assign(r,{plannedSourceFromUtc:iso(service),plannedSourceToUtc:iso(service+14400000),fromLocal:local(service),toLocal:local(service+14400000)});
   r.requestSha256=existingPostRequestSha({manifestSha256:r.manifestSha256,providerContractSha256:r.reviewedProviderContractSha256,airportIcao:r.airportIcao,
    plannedSourceFromUtc:r.plannedSourceFromUtc,plannedSourceToUtc:r.plannedSourceToUtc,fromLocal:r.fromLocal,toLocal:r.toLocal,airportIanaTimezone:r.airportIanaTimezone,
    dispatchStartUtc:r.postDispatchEarliestUtc,dispatchEndUtc:r.postDispatchHardLatestUtc});
   entry.wire.review.requestSha256=r.requestSha256;
  }
  const dueBytes=Buffer.from(JSON.stringify(dueDraft));
  const dueSigned=JSON.parse(issueApprovedDetachedPostInventory({draftBytes:dueBytes,expectedDraftSha256:hash(dueBytes),sourceTrust:ctx.archiveTrust,
   postReviewerTrust,postReviewerKey:createPrivateKey(Buffer.from(secretKey("route"),"base64")),reviewedCodeSha:code,githubRunId:"123456789",
   observedAtUtc:iso(await dbNow()),skipElapsed:true}).privateInventoryBytes.toString("utf8")).entries;
  assert.equal(dueSigned.length,1);
  const request=dueSigned[0].route;
  await waitUntil(Date.parse(request.postDispatchEarliestUtc)+1000);
  const body=Buffer.from(JSON.stringify({departures:[{number:"SQ999",codeshareStatus:"IsOperator",isCargo:false,isPrivate:false,isCharter:false,
   departure:{airport:{icao:request.airportIcao},scheduledTime:{utc:iso(windowEnd-1800000)}},arrival:{airport:{icao:"OMAA"}}}]}));
  let calls=0;
  const lane=createProductionDetachedPostLane({sourcePool,reviewPool,reservePool,credential:LIVE||"fixture-only",assertCommissioned:async()=>true,
   liveAdmission:async()=>true,recordOutcomeOnce:async()=>{throw Error("unexpected non-200")},signal,githubRunId:"123456789",intervalMs:100,limit:8,parallelism:1,
   readReviewedRoutes:async()=>dueSigned.map(x=>({input:{route:x.route,wire:x.wire,githubRunId:"123456789"},trust:x.routeTrust})),
   ...(LIVE?{}:{requestImpl:(_url,_opts,callback)=>{const req=new EventEmitter();req.destroy=()=>{};req.end=()=>{calls++;const response=Readable.from([body]);response.statusCode=200;response.headers={};callback(response)};return req}})});
  const sent=await lane.tick();
  if(LIVE)report("OUTCOME_SENT",{captured:sent.captured,processed:sent.processed,outcomes:sent.outcomes,non200:sent.non200HttpStatusCounts});
  assert.equal(sent.captured,1,JSON.stringify(sent));if(!LIVE)assert.equal(calls,1);
  assert.equal(await n("SELECT sum(physically_reserved_units) FROM clean.phase5_fids_utc_rest_category_budget_v39 WHERE category='OUTCOME_REST_UNIT_BUDGET'"),2);
  step("OUTCOME_REQUEST_RESERVED_SENT_AND_CAPTURED");
  later={signed,scope,composed,ctx,reservePool,reviewPool};
 };
 assert.equal(await preOnce(),0,"nothing is due yet");
 if(LOAD){
  // The record session asks every 30 seconds; the window opens three minutes
  // before the cutoff.
  await waitUntil(cutoffFirst-180000);
  let kept=0,rounds=0,lastAt=null;
  while(await dbNow()<cutoffFirst&&kept<LOAD){
   const started=Date.now(),got=await preOnce();rounds++;kept+=got;
   if(got)lastAt=await dbNow();
   if(kept<LOAD)await sleep(Math.max(0,Math.min(30000-(Date.now()-started),cutoffFirst-await dbNow())));
  }
  const onTime=await n("SELECT count(*) FROM clean.flight_snapshots WHERE prediction_state='PRE_DEPARTURE' AND created_at<prediction_cutoff_utc");
  console.log("UV022_LATER_CHAIN_LOAD",JSON.stringify({flightsAtOneCutoff:LOAD,kept,onTime,rounds,lastWrittenSecondsBeforeCutoff:lastAt===null?null:Math.round((cutoffFirst-lastAt)/1000),
   states:(await q("SELECT state,count(*)::int n FROM clean.phase5_cd_pre_task_v39 GROUP BY 1 ORDER BY 1")).rows}));
  assert.equal(onTime,LOAD,"not every flight at one cutoff was written in time");
  process.exit(0);
 }
 if(!LIVE){
 for(const [name,cutoff,total] of [["FIRST_FLIGHT",cutoffFirst,1],["SECOND_FLIGHT",cutoffSecond,2]]){
  await waitUntil(cutoff-170000);
  const kept=await preOnce();
  // Say where the clock and the queue stood, so a miss can be explained from the log.
  if(kept!==1)console.log("UV022_LATER_CHAIN_MISSED",JSON.stringify({flight:name,secondsToCutoff:Math.round((cutoff-await dbNow())/1000),clockMovedSeconds:moved,
   states:(await q("SELECT state,count(*)::int n FROM clean.phase5_cd_pre_task_v39 GROUP BY 1 ORDER BY 1")).rows}));
  assert.equal(kept,1,name+" was not preserved before its cutoff");
  assert.equal(await n("SELECT count(*) FROM phase7_private.pre_fragment_v39"),total);
  step("PRESERVED_"+name);
  if(EARLY){assert.equal(await n("SELECT count(*) FROM clean.phase5_t24_postcommit_witness_v39"),total);step("WITNESSED_"+name)}
  if(name==="FIRST_FLIGHT"&&HORIZON==="T-6h"){
   // One flight then holds all three records, the 24-hour one without its
   // witness. Signing the 6-hour record must not be stopped by either other.
   const owner=await admin.connect();
   try{
    await owner.query("SET session_replication_role=replica");
    const peers=(await owner.query("INSERT INTO clean.flight_snapshots SELECT (jsonb_populate_record(s,jsonb_build_object('id',nextval('clean.flight_snapshots_id_seq'),'horizon',h))).* FROM clean.flight_snapshots s CROSS JOIN unnest(ARRAY['T-24h','T-90m']) h WHERE s.horizon='T-6h' AND s.prediction_state='PRE_DEPARTURE' RETURNING id")).rows.map(r=>r.id);
    assert.equal(peers.length,2);
    try{await attest();step("SIGNED_BESIDE_THE_OTHER_TWO_RECORDS")}
    finally{await owner.query("DELETE FROM clean.flight_snapshots WHERE id=ANY($1)",[peers])}
   }finally{await owner.query("SET session_replication_role=origin").catch(()=>{});owner.release()}
  }
 }
 assert.equal(await n("SELECT count(*) FROM clean.flight_snapshots WHERE prediction_state='PRE_DEPARTURE' AND created_at<prediction_cutoff_utc"),2);
 }else{
  // Follow the flights with the loop production uses (same length, same
  // 30-second tick). Nothing here waits for a particular flight's deadline.
  const cutoffs=(await q("SELECT DISTINCT prediction_cutoff_utc c FROM clean.phase5_cd_pre_task_v39 ORDER BY 1")).rows.map(r=>new Date(r.c).getTime());
  const {runSession}=await import("../scripts/uv022-session-loop.mjs");
  const {loadDispatchTiming}=await import("../scripts/uv022-dispatch-timing.mjs");
  await waitUntil(cutoffs[0]-240000);
  const startedAt=await dbNow();
  report("CUTOFFS",{distinct:cutoffs.length,firstInSeconds:Math.round((cutoffs[0]-startedAt)/1000)});
  let preserved=0,attested=false;
  const session=await runSession({timing:loadDispatchTiming(),active:true,tick:async()=>{
   let got;do{got=await preOnce();preserved+=got;}while(got>0);
   if(!attested&&preserved&&HORIZON==="T-6h"){await attest();attested=true;}
   return 0;
  }});
  const endedAt=await dbNow();
  // Every deadline whose whole three-minute window fell inside the session.
  const inside="FROM clean.phase5_cd_pre_task_v39 WHERE prediction_cutoff_utc>=to_timestamp("+Math.ceil(startedAt/1000+180)+") AND prediction_cutoff_utc<=to_timestamp("+Math.floor(endedAt/1000)+")";
  const eligible=await n("SELECT count(*) "+inside),missed=await n("SELECT count(*) "+inside+" AND state<>'VERIFIED_ON_TIME'");
  report("SESSION",{ticks:session.ticks,seconds:Math.round((endedAt-startedAt)/1000),deadlinesInside:eligible,written:eligible-missed,missed});
  assert.ok(eligible>=1,"the session covered no deadline");
  assert.equal(missed,0,"the production loop missed a deadline");
  report("KEPT",{preserved,fragments:await n("SELECT count(*) FROM phase7_private.pre_fragment_v39"),
   states:(await q("SELECT horizon,state,count(*)::int n FROM clean.phase5_cd_pre_task_v39 GROUP BY 1,2 ORDER BY 1,2")).rows});
  assert.ok(preserved>=1,"no real flight was preserved before its cutoff");
 }
 const kept=(await q("SELECT convert_from(packet_bytes,'UTF8') AS body FROM phase7_private.pre_fragment_v39")).rows.map(r=>r.body).join("\n");
 const sources=LIVE?(await q("SELECT DISTINCT flight_number v FROM clean.flight_population WHERE length(flight_number)>=5 UNION SELECT DISTINCT call_sign FROM clean.flight_population WHERE length(call_sign)>=5")).rows.map(r=>r.v):["WSSS","OMAA","SIA","SQ 123","SQ 789","SQ123",iso(service).slice(0,16)];
 assert.equal(sources.filter(value=>kept.includes(value)).length,0,"a source value was kept");
  // The daily job's two read-only checks, against the real tables.
 {
  const {readCycleCounts}=await import("../scripts/uv022-cycle-counts.mjs");
  const {readSafety}=await import("../scripts/uv022-safety-stop.mjs");
  const counts=await readCycleCounts({query:q});
  assert.equal(counts.status,"UV022_CYCLE_COUNTS",JSON.stringify(counts.splits??counts));
  assert.equal(counts.rows.reduce((sum,r)=>sum+r.preserved,0),
   Number((await q("SELECT count(*) AS n FROM clean.phase5_cd_pre_task_v39 WHERE state='VERIFIED_ON_TIME'")).rows[0].n));
  assert.ok(counts.rows.some(r=>r.requested>0&&r.stored>0),"no request was counted");
  assert.equal((await readSafety({query:q})).alarm,false);
  console.log("UV022_LATER_CHAIN_DAILY_CHECKS",JSON.stringify(counts.splits));
  // Rehearse the blanking while the snapshot rows are still here. It rolls back.
  const {blankCopiedTimes}=await import("../scripts/uv022-blank-copied-times.mjs");
  const session=await admin.connect();
  try{
   const dry=await blankCopiedTimes(session,{keepDays:-30});
   assert.ok(dry.tables.flight_snapshots>0&&dry.tables.phase5_cd_pre_task_v39>0,JSON.stringify(dry));
   console.log("UV022_LATER_CHAIN_BLANK_REHEARSED",JSON.stringify(dry.tables));
  }finally{session.release()}
 }
 if(LIVE)report("NO_SOURCE_VALUE_KEPT",{valuesChecked:sources.length,recordBytes:kept.length});
 // Which of the six inputs each kept record holds. All six with made-up
 // reports; with real ones a station may leave visibility or wind out.
 const rowsKept=(await q("SELECT convert_from(packet_bytes,'UTF8') AS body FROM phase7_private.pre_fragment_v39")).rows.map(r=>JSON.parse(r.body));
 const held={};
 for(const record of rowsKept)for(const [name,value] of Object.entries(record.rows[0].featureBuckets))held[name]=(held[name]??0)+(value===null?0:1);
 console.log("UV022_LATER_CHAIN_FEATURES",JSON.stringify({records:rowsKept.length,held}));
 // On real flights, the Phase 7B export reads what was kept (counts only).
 if(LIVE){const {readDataset}=await import("../scripts/uv022-phase7b-dataset.mjs");report("DATASET",(await readDataset({query:q})).summary);}
 // Departure shift is rightly empty when the board gives no revised time.
 // A real flight may have no scheduled arrival, so only some hold arrival_delta.
 for(const name of ["state_band","congestion_band",...(LIVE?[]:["arrival_delta","wind_band","visibility_band"])])
  assert.equal(held[name],rowsKept.length,name+" is missing from a kept record");
 if(LIVE)assert.ok(held.arrival_delta>0,"arrival_delta is missing from every kept record");
 step("PASS_NO_SOURCE_VALUE_IN_THE_KEPT_RECORDS");
 // The extra inputs: installed with their own narrow login, published from the
 // notes, read back by the export, and removed when they expire.
 {
  const {researchTableStatements,notesWriterGrants,NOTES_ROLE}=await import("../scripts/uv022-owner-research-tables.mjs");
  const {sortNotes,storeNotes,checkWriter}=await import("../scripts/uv022-notes-publish.mjs");
  const {loadExtendedParts,joinRegistries}=await import("../server/collection/extended-features.mjs");
  const {readDataset}=await import("../scripts/uv022-phase7b-dataset.mjs");
  for(const sql of researchTableStatements())await q(sql);
  await q("CREATE ROLE "+NOTES_ROLE+" LOGIN PASSWORD '"+password+"' NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT");
  for(const sql of notesWriterGrants())await q(sql);
  const parts=loadExtendedParts(),registry=joinRegistries(parts),text=readFileSync(process.env.UV022_NOTES_FILE,"utf8");
  const held_=sortNotes(text,{parts,approved:["0".repeat(64)]});
  assert.equal(held_.features.length,0,"stored without the owner's approval");
  const notes=sortNotes(text,{parts,approved:parts.map(p=>p.sha256)});
  assert.equal(notes.refused,0);
  const writer=new pg.Client({...config,user:NOTES_ROLE,password});await writer.connect();
  try{
   // The commissioning check writes every table with this login and keeps nothing.
   const everything=()=>q("SELECT (SELECT count(*) FROM uv022_research.extended_feature)+(SELECT count(*) FROM uv022_research.label_status)+(SELECT count(*) FROM uv022_research.board_summary)+(SELECT count(*) FROM uv022_research.feature_registry) AS n");
   const beforeCheck=(await everything()).rows[0].n;
   assert.equal((await checkWriter(writer)).status,"UV022_NOTES_WRITER_OK_ROLLED_BACK");
   assert.equal((await everything()).rows[0].n,beforeCheck,"the writer check left a row");
   const stored=await storeNotes(writer,notes);
   assert.equal(stored.features,rowsKept.length,"a kept record has no extra inputs");
   await assert.rejects(writer.query("SELECT features FROM uv022_research.extended_feature"),/permission denied/);
   // The licensed store under an extended plan: written, never readable by the
   // writer, and emptied once the plan no longer allows it.
   const {loadPolicy,parsePolicy}=await import("../server/collection/retention-policy.mjs");
   const {expireNotes}=await import("../scripts/uv022-notes-publish.mjs");
   const extendedPlan=parsePolicy(Buffer.from(JSON.stringify({...loadPolicy(),sha256:undefined,plan:{name:"TEST",extendedCaching:true,subscriptionEndUtc:null}})));
   const licensed=[{releaseRowId:"33333333-3333-4333-8333-333333333333",horizon:"T-6h",researchExpiryUtc:"2099-01-01T00:00:00.000Z",policySha256:extendedPlan.sha256,observation:{origin_icao:"ZZZZ"}}];
   const exact=async()=>Number((await q("SELECT count(*) AS n FROM uv022_research.licensed_observation")).rows[0].n);
   await writer.query("BEGIN");
   await writer.query("INSERT INTO uv022_research.licensed_observation(release_row_id,horizon,policy_sha256,research_expiry_utc,observation) VALUES($1,$2,$3,$4,$5::jsonb)",
    [licensed[0].releaseRowId,"T-6h",extendedPlan.sha256,licensed[0].researchExpiryUtc,JSON.stringify(licensed[0].observation)]);
   await expireNotes(writer,extendedPlan);
   await writer.query("COMMIT");
   assert.equal(await exact(),1,"an allowed exact value was removed early");
   await assert.rejects(writer.query("SELECT observation FROM uv022_research.licensed_observation"),/permission denied/);
   await expireNotes(writer,loadPolicy());
   assert.equal(await exact(),0,"exact values survived the end of the plan that allowed them");
   step("PASS_LICENSED_STORE_KEPT_UNDER_PLAN_AND_PURGED_AFTER");
   // A flight read twice: the second reading gets the changes, not the first.
   const reading=(rowId,horizon,at,status,gate)=>({releaseRowId:rowId,horizon,researchExpiryUtc:"2099-01-01T00:00:00.000Z",
    features:{status_code:status},track:{flight:"a".repeat(64),observedAtUtc:at,marks:{gate,terminal:null,aircraft:null}}});
   const soon=new Date(Date.now()-5*3600000).toISOString(),now=new Date().toISOString();
   await writer.query("BEGIN");
   const twice=await storeNotes(writer,{features:[reading("44444444-4444-4444-8444-444444444444","T-90m",now,3,"b".repeat(16)),
    reading("55555555-5555-4555-8555-555555555555","T-6h",soon,2,"c".repeat(16))],labels:[],registry});
   await writer.query("COMMIT");
   assert.equal(twice.changesFilled,1,"changes not found: "+JSON.stringify(twice));
   assert.deepEqual((await q("SELECT features->>'status_changed' AS s,features->>'gate_changed' AS g FROM uv022_research.extended_feature WHERE release_row_id='44444444-4444-4444-8444-444444444444'")).rows,[{s:"1",g:"1"}]);
   await q("DELETE FROM uv022_research.extended_feature WHERE release_row_id IN ('44444444-4444-4444-8444-444444444444','55555555-5555-4555-8555-555555555555')");
   step("PASS_LATER_READING_GETS_ITS_CHANGES");
   const data=await readDataset({query:q});
   const best=Math.max(...data.rows.map(r=>Object.values(r.extended??{}).filter(v=>v!==null).length));
   console.log("UV022_LATER_CHAIN_EXTENDED",JSON.stringify({registered:registry.features.length,records:data.summary.recordsWithExtended,
    mostPresentOnOneRecord:best,present:data.summary.extendedPresent}));
   assert.ok(best>=(LIVE?25:30),"fewer extra inputs than expected: "+best);
   // The queries the owner pastes into production, run on what this chain stored.
   // Rows are counts; the one that shows a whole record is only counted.
   const checks=readFileSync(new URL("../checkpoints-progress/UV022_OWNER_DATA_CHECK.sql",import.meta.url),"utf8").split(/^-- @/m).slice(1);
   assert.equal(checks.length,18);
   for(const check of checks){
    const name=check.slice(0,check.search(/\s/)),{rows}=await q(check.slice(check.indexOf("\n")+1));
    console.log("UV022_LATER_CHAIN_OWNER_CHECK",name,rows.length,
     ["02_record_states","03_kept_records","04_record_inputs","08_labels","13_source_links","14_provider_data_still_held"].includes(name)?JSON.stringify(rows).slice(0,1500):"");
    if(name==="06_values_out_of_range")assert.equal(rows.length,0,"a stored value is outside its range");
    if(name==="07_records_missing_extras")assert.equal(Number(rows[0].without_extras),0,"a kept record has no extra inputs");
    if(name==="03_kept_records")assert.ok(rows.length>0,"no kept record found by the owner query");
   }
   // The queries must measure what their titles say, so feed them rows that differ in exactly one way.
   const run=async name=>(await q(checks.find(c=>c.startsWith(name+" ")).replace(/^[^\n]*\n/,""))).rows;
   const total05=async()=>(await run("05_extra_inputs")).reduce((n,r)=>n+Number(r.records),0);
   const base05=await total05();
   assert.ok(base05>0,"the extra-inputs query counted nothing");
   const copy=(id,features,expiry)=>q("INSERT INTO uv022_research.extended_feature(release_row_id,horizon,registry_sha256,research_expiry_utc,features) SELECT $1,horizon,registry_sha256,"+(expiry?"research_expiry_utc+interval '400 days'":"research_expiry_utc")+",("+features+") FROM uv022_research.extended_feature LIMIT 1",[id]);
   // another cycle: not counted
   await copy("66666666-6666-4666-8666-666666666666","features",true);
   assert.equal(await total05(),base05,"a record of another cycle was counted in the newest cycle");
   await q("DELETE FROM uv022_research.extended_feature WHERE release_row_id='66666666-6666-4666-8666-666666666666'");
   // a key the definition does not list, a wrong type, and a missing key
   const regKey=registry.features[0].name;
   await copy("77777777-7777-4777-8777-777777777777","(features-'"+regKey+"')||jsonb_build_object('zz_not_registered',1)");
   await copy("88888888-8888-4888-8888-888888888888","features||jsonb_build_object('"+regKey+"','text')");
   const bad=await run("06_values_out_of_range");
   assert.ok(bad.some(r=>r.input==="zz_not_registered"&&r.problem==="unregistered"),"an unregistered key was not reported");
   assert.ok(bad.some(r=>r.input===regKey&&r.problem==="wrong_type"),"a wrong type was not reported");
   assert.ok((await run("06b_missing_keys")).some(r=>r.input===regKey&&Number(r.records_missing_it)>=1),"a missing key was not reported");
   await q("DELETE FROM uv022_research.extended_feature WHERE release_row_id IN ('77777777-7777-4777-8777-777777777777','88888888-8888-4888-8888-888888888888')");
   assert.equal((await run("06_values_out_of_range")).length,0,"the bad rows were not removed");
   // planned, reserved and answered are three different columns
   const r01=await run("01_requests_by_day");
   assert.ok(r01.every(r=>Number(r.reserved_before_call)<=Number(r.planned)&&Number(r.answer_saved)<=Number(r.planned)),"requests by day count more than planned");
   // an expired link is not a deletion: the held-data query reads the tables, not the link date
   const held=(await run("14_provider_data_still_held"))[0];
   assert.ok("provider_answers_held" in held&&"flight_rows_held" in held&&"links_over_an_hour_past_end" in held,"the held-data query lost a column");
   for(const value of sources)assert.ok(!JSON.stringify(data.rows.map(r=>r.extended)).includes(value),"a source value is in the extra inputs");
   await q("UPDATE uv022_research.extended_feature SET research_expiry_utc=clock_timestamp()-interval '1 second'");
   assert.equal((await storeNotes(writer,{features:[],labels:[],registry})).expired,rowsKept.length);
   // Airport history against the real table: the record path noted its board,
   // and an earlier window of the same airport fills the history inputs.
   assert.ok(stored.boards>=1&&stored.historyFailed===undefined,"airport counts not kept: "+JSON.stringify(stored));
   assert.ok(Number((await q("SELECT count(*) AS n FROM uv022_research.board_group_summary")).rows[0].n)>0,"no airline or route counts kept");
   const one=notes.features.find(f=>f.origin);
   assert.ok(one,"a record note names no airport to look back on");
   const before=hours=>new Date(Date.parse(one.anchorUtc)-hours*3600000).toISOString(),rowId="22222222-2222-4222-8222-222222222222";
   const again=await storeNotes(writer,{features:[{...one,releaseRowId:rowId}],labels:[],registry,
    boards:[{airport:one.origin,windowStartUtc:before(4),windowEndUtc:before(2),observedAtUtc:before(1),departures:40,revised:30,late:6,cancelled:2}]});
   assert.deepEqual([again.boards,again.historyFilled,again.historyFailed],[1,1,undefined]);
   const kept=(await q("SELECT features FROM uv022_research.extended_feature WHERE release_row_id=$1",[rowId])).rows[0].features;
   assert.deepEqual([kept.airport_history_late_share_24h_pct,kept.airport_history_departures_24h],[20,40]);
   assert.ok(!JSON.stringify(kept).includes(one.origin),"the airport is stored with the record");
  }finally{await writer.end()}
  step("PASS_EXTENDED_INPUTS_STORED_READ_AND_EXPIRED");
 }
 // Seen against kept, while the source rows still exist. Totals only here.
 const {readCoverage}=await import("../scripts/uv022-coverage.mjs");
 const coverage=(await readCoverage({query:q})).total;
 console.log("UV022_LATER_CHAIN_COVERAGE",JSON.stringify(coverage));
 if(!LIVE)assert.deepEqual(coverage,{seen:FLIGHTS,enrolled:FLIGHTS,kept:FLIGHTS});
 else assert.ok(coverage.kept>=1&&coverage.seen>=coverage.enrolled);
 // The daily yield queries, against the real tables this chain just filled.
 const {readDayCounts}=await import("../scripts/uv022-collection-yield.mjs");
 let totals={published:0,requested:0,stored:0,enrolled:0,preserved:0};
 for(const day of new Set([-1,0,1].map(n=>iso(Date.now()+n*86400000).slice(0,10)))){
  const counts=await readDayCounts(admin,stable.manifestSha256,day);
  for(const key of Object.keys(totals))totals[key]+=counts[key];
 }
 console.log(JSON.stringify(totals));
 if(!LIVE){assert.equal(totals.enrolled,2);assert.equal(totals.preserved,2);}
 // The report leaves out requests of a paused horizon.
 const {loadPausedHorizons}=await import("../server/collection/paused-horizons.mjs");
 if([...loadPausedHorizons()].includes(HORIZON))assert.deepEqual([totals.published,totals.requested,totals.stored],[0,0,0],"a paused request was counted");
 else assert.ok(totals.published>0&&totals.requested>0&&totals.stored>0,"the yield report does not see the source steps");
 const {readOverdue}=await import("../scripts/uv022-collection-yield.mjs");
 assert.equal(await readOverdue(admin,stable.manifestSha256,Date.now()+3600000),0,"a requested query was reported overdue");
 // The outcome count, against the real budget rows. Only the 6-hour run sends one.
 const {readLabelCounts}=await import("../scripts/uv022-collection-yield.mjs");
 const labels=await readLabelCounts(admin,stable.manifestSha256);
 console.log("UV022_LATER_CHAIN_LABELS",JSON.stringify(labels));
 if(!LIVE)assert.equal(labels.outcomeUnitsReserved,HORIZON==="T-6h"?2:0);
 step("YIELD_REPORT_COUNTS_MATCH");
 // The report's own read-only login, granted as the owner's script grants it,
 // gets the same answers.
 const {reportReaderGrants,REPORT_ROLE}=await import("../scripts/uv022-owner-report-reader.mjs");
 await q("CREATE ROLE "+REPORT_ROLE+" LOGIN NOINHERIT PASSWORD '"+password+"'");
 for(const grant of reportReaderGrants())await q(grant);
 const reader=new pg.Client({...config,user:REPORT_ROLE,password});await reader.connect();
 try{
  const {readDayCounts:asReader,readLabelCounts:labelsAsReader,readOverdue:overdueAsReader,readFeatureFill}=await import("../scripts/uv022-collection-yield.mjs");
  const today=new Date().toISOString().slice(0,10);
  assert.deepEqual(await asReader(reader,stable.manifestSha256,today),await readDayCounts(admin,stable.manifestSha256,today));
  assert.deepEqual(await labelsAsReader(reader,stable.manifestSha256),labels);
  const fill=await readFeatureFill(reader);
  assert.ok(fill?.congestion_band?.held>0,"the report cannot count which inputs the records hold");
  assert.equal(await overdueAsReader(reader,stable.manifestSha256,Date.now()+3600000),0);
  // The hourly watch, on the real tables with the report's own login. Asked an
  // hour ahead, this chain's kept records are the recent ones.
  const {hourlyWatch}=await import("../scripts/uv022-hourly-watch.mjs");
  const watched=await hourlyWatch({client:reader,root:process.cwd(),now:Date.now()+3600000,attestationOn:true,outcomesOn:true});
  console.log("UV022_LATER_CHAIN_WATCH",JSON.stringify(watched));
  if(!LIVE)assert.ok(watched.status==="NO_CYCLE_ON"||watched.lastTwoHours.boardsStored===watched.lastTwoHours.boardsAsked);
  assert.equal((await reader.query("SELECT 1 FROM clean.adb_phase6_authorization")).rows.length,1);
  await assert.rejects(()=>reader.query("SELECT * FROM clean.fids_query_response"),/permission denied/);
 }finally{await reader.end()}
 step("REPORT_READER_SEES_THE_SAME_COUNTS");
 if(CLOCK)await finishLabels();
 // Destroy every source copy, then read the kept records again. CASCADE would
 // take them too if they still depended on a source row.
 const KEPT_SQL="SELECT row_id::text AS row_id,group_id::text AS group_id,horizon,split,contract_sha256,profile_sha256,packet_sha256,convert_from(packet_bytes,'UTF8') AS body FROM phase7_private.pre_fragment_v39 ORDER BY row_id";
 const BUNDLE_SQL="SELECT packet_id::text AS id,bundle_sha256,payload_bytes FROM phase7_private.derived_release_bundle_v39 ORDER BY packet_id";
 const bundles=CLOCK?(await q(BUNDLE_SQL)).rows:[];
 const SOURCES=[...(CLOCK?["clean.phase5_other_rest_reviewed_call_v39"]:[]),"clean.fids_query_response","clean.flight_population","clean.flight_snapshots","clean.phase5_fids_original_binding_v39"];
 const before=(await q(KEPT_SQL)).rows;
 assert.ok(before.length>0,"no kept record to read back");
 await q("SET session_replication_role=replica; TRUNCATE "+SOURCES.join(",")+" CASCADE; SET session_replication_role=DEFAULT");
 for(const table of SOURCES)assert.equal(await n("SELECT count(*) FROM "+table),0,table);
 const after=(await q(KEPT_SQL)).rows;
 assert.deepEqual(after,before,"a kept record changed when its source was deleted");
 const {validateCanonicalPreFragment}=await import("../server/collection/packet.mjs");
 const keptPolicy=loadPacketBPolicy(rules,reviewSha256);
 for(const r of after){
  const row=validateCanonicalPreFragment(keptPolicy,{groupId:r.group_id,contractSha256:r.contract_sha256,profileSha256:r.profile_sha256,packetSha256:r.packet_sha256,packet:JSON.parse(r.body)});
  assert.deepEqual([row.horizon,row.split],[r.horizon,r.split]);
 }
 step("KEPT_RECORDS_READ_BACK_COMPLETE_AFTER_SOURCE_DELETION");
 if(CLOCK){
  assert.deepEqual((await q(BUNDLE_SQL)).rows,bundles,"a kept bundle changed when its source was deleted");
  step("KEPT_BUNDLES_AND_LABELS_READ_BACK_AFTER_SOURCE_DELETION");
 }

 // ---- From the outcome answer to the kept bundle, as the protected jobs do it.
 async function finishLabels(){
  const {signed,scope,composed,ctx,reservePool,reviewPool}=later;
  // The first part of the real published window, sent when it falls due. The
  // wake that sends it files the signed request under its own run number first;
  // the sender and, later, the matcher read it back from there.
  const entry=signed[0],route=entry.route;
  const reference={runDayIndex:entry.runDayIndex,requestSha256:route.requestSha256,githubRunId:"123456790",trust:entry.routeTrust};
  const routeTrustStore={...ctx.archiveTrust,expectedPublisherSessionLogin:store.publisherLogin};
  const fileRoute=createProductionDetachedPostRoutePublisher({trust:routeTrustStore,references:[reference],readerPool:store.reader,
   writerPool:store.publisher,assertCommissioned:async()=>true,signal});
  const filed=await survivesDeath("ROUTE_PUBLISH",()=>fileRoute({reference,input:{route,wire:entry.wire,githubRunId:"123456790"}}));
  assert.match(filed.status,/VERIFIED/,JSON.stringify(filed));
  await waitUntil(Date.parse(route.postDispatchEarliestUtc)+2000);
  const answer=(number,at)=>({number,status:"Departed",codeshareStatus:"IsOperator",isCargo:false,
   departure:{airport:{icao:"WSSS"},scheduledTime:{utc:iso(at)}},arrival:{airport:{icao:"OMAA"}}});
  // SQ 123's scheduled departure moved 20 minutes (a positive); SQ 789's did not.
  const body=Buffer.from(JSON.stringify({departures:[answer("SQ 123",service+20*60000),answer("SQ 789",service+4*60000)]}));
  let calls=0;
  const lane=createProductionDetachedPostLane({sourcePool,reviewPool,reservePool,credential:LIVE||"fixture-only",assertCommissioned:async()=>true,
   liveAdmission:async()=>true,recordOutcomeOnce:async()=>{throw Error("unexpected non-200")},signal,githubRunId:"123456790",intervalMs:100,limit:8,parallelism:1,
   readReviewedRoutes:createProductionDetachedPostRouteReader({pool:store.reader,trust:routeTrustStore,references:[reference],mode:"ACQUIRE",githubRunId:"123456790"}),
   ...(LIVE?{}:{requestImpl:(_url,_opts,callback)=>{const req=new EventEmitter();req.destroy=()=>{};req.end=()=>{calls++;const response=Readable.from([body]);response.statusCode=200;response.headers={};callback(response)};return req}})});
  const sent=await lane.tick();
  if(LIVE)report("LABEL_REQUEST_SENT",{captured:sent.captured,outcomes:sent.outcomes,non200:sent.non200HttpStatusCounts});
  assert.equal(sent.captured,1,JSON.stringify(sent));if(!LIVE)assert.equal(calls,1);
  step("OUTCOME_ANSWER_STORED_ON_TIME");
  // Two hours after the later flight's departure, the answer is matched.
  await waitUntil(service+4*60000+7200000+60000);
  // By now the reviewed source copy of the first request has expired, so the
  // match is made from the kept record and the outcome answer alone.
  assert.ok(Date.parse(expiry)<await dbNow(),"the source copy has not expired yet");
  const policy=loadPacketBPolicy(scope.packetPolicyInput,composed.UV022_POST_SETTLEMENT_POLICY_REVIEW_SHA256);
  const associationTrust={policyBytes:Buffer.from(scope.associationPolicyBase64,"base64"),expectedPolicySha256:composed.UV022_POST_ASSOCIATION_POLICY_SHA256,
   preReviewerPublicKeyPem:scope.preReviewerPublicKeyPem,postReviewerPublicKeyPem:scope.postReviewerPublicKeyPem,
   forbiddenSignerFingerprints:scope.forbiddenSignerFingerprints};
  const archive={trust:{...ctx.archiveTrust,expectedPublisherSessionLogin:store.publisherLogin},packetPolicy:policy,associationTrust,
   assertCommissioned:async()=>true,signal};
  const sweep=createStoredProductionDetachedSettlementSweep({readerPool:store.reader,sourcePool,fragmentReader,fragmentReaderLogin:p7Login,
   trust:ctx.archiveTrust,packetPolicy:policy,associationTrust,
   routeReferences:[reference],
   postSigningKey:createPrivateKey(Buffer.from(secretKey("post"),"base64")),assertCommissioned:async()=>true,signal,limit:32});
  const reviewed=await survivesDeath("MATCH_SWEEP",()=>sweep());
  console.log(JSON.stringify({status:reviewed.status,selected:reviewed.selected,issued:reviewed.issued,notDue:reviewed.notDue,unverified:reviewed.unverified,unverifiedStages:reviewed.unverifiedStages}));
  if(LIVE){report("MATCHED",{selected:reviewed.selected,issued:reviewed.issued,notDue:reviewed.notDue,unverified:reviewed.unverified});assert.ok(reviewed.issued>=1,"no real flight was matched with its outcome");}
  else assert.equal(reviewed.issued,1,"the attested flight was not matched with its outcome "+JSON.stringify({...reviewed,privateWires:undefined,
   sent:route.postDispatchEarliestUtc,flight:iso(service+4*60000),now:iso(Date.now())}));
  const publish=createProductionDetachedSettlementPublisher({...archive,writerPool:store.publisher,readerPool:store.reader});
  for(const item of reviewed.privateWires)assert.match((await survivesDeath("MATCH_PUBLISH",()=>publish(item))).status,/VERIFIED/);
  step("OUTCOME_MATCH_SIGNED_AND_PUBLISHED");
  const bundlePool=user=>{const pool=new pg.Pool({...config,user,password:"uv022_bundle_fixture_only",max:1,connectionTimeoutMillis:8000});pools.push(pool);
   return {connect:async()=>mortal(await pool.connect()),query:async(...args)=>{const worker=mortal(await pool.connect());try{return await worker.query(...args)}finally{worker.release()}}}};
  const bundleReader=bundlePool("phase7_bundle_reader_prod20261120"),bundleWriter=bundlePool("phase7_bundle_writer_prod20261120");
  // Each attempt is a new process: nothing remembered from a dead one.
  let last;
  await survivesDeath("LABELLED_BUNDLE",async()=>{
  const select=createProductionDetachedSettlementSelector({...archive,pool:store.reader,fragmentReader,fragmentReaderLogin:p7Login,
   writerPool:store.publisher,mode:"SETTLE",authorizeAttempt:async()=>true});
  const settle=createProductionConditionalSettlementLane({mode:"SETTLE",reader:bundleReader,
   writer:bundleWriter,policy,readReviewedBundles:select,claimSelectedBundle:select.claimOnce,
   assertCommissioned:async()=>true,liveAdmission:async()=>true,signal,intervalMs:100,limit:8,batchDurableReadback:true});
  for(let pass=0;pass<4&&!await n("SELECT count(*) FROM phase7_private.derived_release_bundle_v39");pass++){
   const result=last=await settle.tick();
   console.log(JSON.stringify({status:result.status,selected:result.selected,verified:result.verified,outcomes:result.outcomes}));
  }
  });
  // The one case a later run does not finish, by design: a worker dead between
  // marking the write and making it. A write of unknown outcome is never
  // repeated; the run reports it instead of succeeding.
  if(DIES&&!await n("SELECT count(*) FROM phase7_private.derived_release_bundle_v39")){
   assert.match(last?.status??"",/NO_REPLAY|RECONCILIATION/,JSON.stringify(last));
   step("DEATH_AFTER_THE_WRITE_MARK_IS_REPORTED_AND_NOT_REPEATED");
   return;
  }
  const rows=(await q("SELECT payload_bytes FROM phase7_private.derived_release_bundle_v39")).rows.map(r=>JSON.parse(r.payload_bytes.toString("utf8")));
  if(LIVE){
   assert.ok(rows.length>=1,"no real labelled bundle");
   const found={};
   for(const bundle of rows)for(const r of bundle.conditional.rows){const k=r.censoring+":"+r.value;found[k]=(found[k]??0)+1}
   const {readDataset:exported}=await import("../scripts/uv022-phase7b-dataset.mjs");
   const data=await exported({query:q});
   report("LABELLED",{bundles:rows.length,labelsByState:found,datasetRecords:data.summary.records,datasetLabelled:data.rows.filter(r=>r.label!==null).length});
   assert.ok(data.rows.some(r=>r.label!==null),"the dataset export holds no real label");
   return;
  }
  assert.equal(rows.length,1,"no kept bundle");
  assert.deepEqual(rows[0].conditional.rows.map(r=>[r.value,r.censoring]),[[1,"observed"]]);
  for(const value of ["WSSS","OMAA","SIA","SQ 123","SQ123"])assert.ok(!JSON.stringify(rows).includes(value),"a source value is in the bundle");
  step("LABELLED_BUNDLE_STORED");
  // The Phase 7B export finds the same records and the label.
  const {readDataset}=await import("../scripts/uv022-phase7b-dataset.mjs");
  const dataset=await readDataset({query:q});
  assert.equal(dataset.summary.records,2);
  assert.deepEqual(dataset.rows.map(r=>r.label).filter(v=>v!==null),[1]);
  step("PHASE7B_DATASET_HOLDS_EACH_RECORD_AND_THE_LABEL");
  // The daily report sees the outcome requests and the bundle.
  const {readLabelCounts}=await import("../scripts/uv022-collection-yield.mjs");
  assert.deepEqual(await readLabelCounts(admin,stable.manifestSha256),{outcomeUnitsReserved:4,labelBundlesStored:1});
 }
 // Blanking the copied times, as the table owner that is not a superuser, must
 // leave every row, record and count as it was.
 {
  const {blankCopiedTimes,COPIED_TIMES,notBlanked}=await import("../scripts/uv022-blank-copied-times.mjs");
  const {readDataset}=await import("../scripts/uv022-phase7b-dataset.mjs");
  const {readCycleCounts}=await import("../scripts/uv022-cycle-counts.mjs");
  const {readSafety}=await import("../scripts/uv022-safety-stop.mjs");
  const present=[];
  for(const t of COPIED_TIMES)if((await q("SELECT to_regclass($1) AS t",[t.table])).rows[0].t)present.push(t);
  for(const t of present)await q("ALTER TABLE "+t.table+" OWNER TO neondb_owner");
  await q("GRANT USAGE ON SCHEMA clean TO neondb_owner");
  const exact=async()=>{const out={};for(const t of present)out[t.table]=Number((await q("SELECT count(*) AS n FROM "+t.table+" WHERE "+notBlanked(t.time))).rows[0].n);return out};
  // asOfUtc is the time of reading, not something kept.
  const kept=async()=>JSON.stringify([await readDataset({query:q}),await readCycleCounts({query:q})],(k,v)=>k==="asOfUtc"?undefined:v);
  const before=await kept(),due=await exact();
  // One variant has emptied the source tables by now; the queue rows remain.
  assert.ok(due["clean.phase5_cd_pre_task_v39"]>0,"nothing to blank: "+JSON.stringify(due));
  const owner=new pg.Client({...config,user:"neondb_owner",password});await owner.connect();
  try{
   // Everything here is minutes old, so reach 30 days ahead to include it.
   assert.equal((await blankCopiedTimes(owner,{keepDays:-30})).status,"UV022_COPIED_TIMES_DRY_RUN_ROLLED_BACK");
   assert.deepEqual(await exact(),due,"a dry run changed something");
   const done=await blankCopiedTimes(owner,{apply:true,keepDays:-30});
   assert.ok(Object.values(await exact()).every(n=>n===0),"an exact time is left");
   assert.equal(await kept(),before,"blanking changed a record or a count");
   const again=await blankCopiedTimes(owner,{apply:true,keepDays:-30});
   assert.ok(Object.values(again.tables).every(n=>n===0||n==="ABSENT"),"a second run changed rows");
   await assert.rejects(owner.query("UPDATE clean.phase5_cd_pre_task_v39 SET selected_native_t_utc=selected_native_t_utc+interval '1 day',prediction_cutoff_utc=prediction_cutoff_utc+interval '1 day'"),/P5_CD_/,"the guard did not come back");
   assert.equal((await readSafety({query:q},{blankingOn:true})).status,"UV022_SAFETY_CLEAR");
   console.log("UV022_LATER_CHAIN_BLANKED",JSON.stringify(done.tables));
  }finally{await owner.end()}
 }
}finally{
 await Promise.allSettled([...pools,admin].map(p=>p.end()));
}
