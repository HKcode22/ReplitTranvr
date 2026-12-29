// Authentic production function bodies from the pinned historical revision.
// Synthetic manifest, clocks, airport draw and raw rows. No network provider
// call, live credentials, or production migration. Local CI database only.
import assert from "node:assert/strict";
import {createHash,generateKeyPairSync,randomUUID,sign} from "node:crypto";
import {setTimeout as sleep} from "node:timers/promises";
import {EventEmitter} from "node:events";
import {Readable} from "node:stream";
import {readFileSync,readdirSync,appendFileSync} from "node:fs";
import {formatCommittedPreTiming} from "./stage14-queue-density-report.mjs";
import {collectOriginalOnce} from "../server/collection/source.mjs";
import {readProductionSignedDay,readProductionSignedSourceChild,runStoredProductionSourceChild,readProductionSignedSourceBatch,createProductionSourceLane,readProductionSignedLaterPreRoster,createStoredProductionLaterPreInput,createProductionPreLaneArchive,createProductionPreProofReader,createProductionPreProofBatchReader,createProductionPreLaneBatchReader,createProductionPreProofPresenceReader,createProductionPreReviewPublisher,readProductionSignedT24Roster,createProductionDetachedPostRoutePublisher,createProductionDetachedPostRouteReader,createProductionDetachedPostSupplyPublisher,createProductionDetachedPostSupplyReader,compileDetachedPostSupply,p6AdvanceEpochInventorySha256,p6AdvanceEpochRetirementPreimage,readProductionP6AdvanceEpochRetirementMetadata,reviewProductionP6AdvanceEpochRetirement,applyProductionP6AdvanceEpochRetirement} from "../server/collection/signed-day.mjs";
import {issueApprovedDetachedPostInventory} from "../scripts/uv022-post-draft-issuer.mjs";
import {createProductionPreQueue,reapProductionPreLeasesOnce} from "../server/collection/pre-queue.mjs";
import {walkLaterPreInputPages} from "../server/collection/detached-pre-walk.mjs";
import {runProtectedStoredSourceChild,bindProtectedPreReviewRole,bindProtectedConditionalBundleRole} from "../server/collection/protected-runtime.mjs";
import {runLaneLoop} from "../server/collection/worker.mjs";
import {draftFidsMembers} from "../server/collection/fids.mjs";
import {selectBoundPreFeatures,selectedPreFeatureDigest,createPreFieldProofVerifier} from "../server/collection/pre.mjs";
import {createProductionPreReviewer,issueReviewedPreProofBatch} from "../server/collection/review.mjs";
import {persistCanonicalPreInTransaction,writeClaimedCanonicalPreInTransaction,readClaimedCanonicalSnapshot,readCanonicalCommittedPre,loadPacketBPolicy,researchDigest,buildCanonicalPreFragment,buildWitnessedConditionalBundle,persistProtectedReviewedSettlement,createProductionConditionalSettlementLane} from "../server/collection/packet.mjs";
import {cfg as fixturePolicy,scope as packetScope,evidence as packetEvidence} from "./packet-fixture.mjs";
import {createDetachedSettlementAuthority,detachedPreMemberDigest} from "../server/collection/association.mjs";
import {createProductionDetachedPreEvidenceReader} from "../server/collection/pre-attestation.mjs";
import {createProductionDetachedSettlementPublisher,createProductionDetachedSettlementSelector,createProductionDetachedPreAttestationPublisher,createProductionDetachedPreAttestationPresenceReader,createProductionDetachedPreAttestationPresenceBatchReader,createStoredProductionDetachedSettlementSweep} from "../server/collection/signed-day.mjs";
import {createProtectedSignedReviewTick} from "../server/collection/review-wake.mjs";
import {executeUv022ScientificRoleStep} from "../scripts/uv022-scientific-role-runtime.mjs";
import {bindRestrictedRoleClientRelease,inspectRestrictedContracts} from "../server/collection/roles.mjs";
import pg from "pg";
import {discardedTransaction,loadProductionBinding,existingPostRequestSha,createProductionReservationPort,createProductionRetentionTick,createProductionSourcePort,readProductionSourceOriginal,executeProductionEnrollmentBatch,prearmProductionSourceOnce,runProductionSourceChild,createProductionEnrollmentTick,prepareProductionPreMaterial,readProductionPreReviewMaterial,readProductionEnrollmentPacket,readProductionDueSourceCandidates,detachedPostReviewPreimage,inspectDetachedPostReview,runProductionDetachedPostChild,readProductionDetachedPostCapture,readProductionDetachedPostDrafts,reconcileProductionDetachedPostCapture,createProductionDetachedPostLane,createProductionDetachedPostRecoveryLane,createProductionHttpOutcomeSink,readProductionHttpOutcome} from "../server/collection/production.mjs";
if(process.env.GITHUB_ACTIONS!=="true"||process.env.PGPASSWORD!=="uv022_disposable_fixture_only"||process.env.DATABASE_URL||process.env.AERODATABOX_API_KEY||process.env.RAPIDAPI_KEY)throw Error("DISPOSABLE_CONTRACT_FIXTURE_ONLY");
const config={host:"127.0.0.1",port:5432,database:"neondb",ssl:false,connectionTimeoutMillis:5000};
const admin=new pg.Pool({...config,user:"postgres",password:process.env.PGPASSWORD,max:2});
const pools=[];
const H=x=>x.repeat(64),hash=x=>createHash("sha256").update(x).digest("hex"),iso=x=>new Date(x).toISOString(),day=x=>iso(x).slice(0,10);
const q=async(sql,args=[])=>admin.query(sql,args);
const row=async(sql,args=[])=>(await q(sql,args)).rows[0];
const n=async(sql,args=[])=>Number(Object.values(await row(sql,args))[0]);
const roleSource="phase5_fids_source_prod_20261107",loginSource="phase5_p5_source_login_20261108";
const rolePost="phase5_other_rest_reserve_prod_20261108",loginPost="phase5_p5_other_rest_reserve_login_20261110";
const writerRole="phase5_primary_fids_expiry_prod20261116",readerRole="phase5_retention_reader_prod20261114",password="uv022_contract_fixture_only";
function local(ms){
 const shifted=new Date(ms+8*3600000).toISOString();
 return shifted.slice(0,16);
}
async function makeRole(role,login=role){
 if(login!==role){await q("CREATE ROLE "+role+" NOLOGIN NOINHERIT");}
 await q("CREATE ROLE "+login+" LOGIN PASSWORD '"+password+"' NOINHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE");
 if(login!==role)await q("GRANT "+role+" TO "+login+" WITH SET TRUE, INHERIT FALSE, ADMIN FALSE");
 await q("GRANT USAGE ON SCHEMA clean TO "+role);
 const pool=new pg.Pool({...config,user:login,password,max:2});pools.push(pool);
 return {connect:async()=>{const c=await pool.connect();try{if(login!==role)await c.query("SET ROLE "+role);return c;}catch(e){c.release(true);throw e;}}};
}

// Exact historical enrollment migrations in the same disposable database.
// The installer is a separate synthetic non-superuser schema owner;
// PREPARE receives function EXECUTE, never raw or task-table DML.
async function installEnrollment(){
 const dir=".uv022-contracts/migrations/staged";
 const sql=v=>{const files=readdirSync(dir).filter(x=>x.startsWith(v+"__"));assert.equal(files.length,1);return readFileSync(dir+"/"+files[0],"utf8");};
 for(const v of ["V0081","V0111","V0087","V0088"])await q(sql(v));
 await q("CREATE ROLE phase5_fids_pre_writer_prod_20261107 NOLOGIN NOINHERIT");
 await q("CREATE ROLE phase5_p30_pre_login_20261107 LOGIN PASSWORD '"+password+"' NOINHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOBYPASSRLS");
 await q("GRANT phase5_fids_pre_writer_prod_20261107 TO phase5_p30_pre_login_20261107 WITH SET TRUE, INHERIT FALSE, ADMIN FALSE");
 await q("GRANT USAGE ON SCHEMA clean TO phase5_fids_pre_writer_prod_20261107");
 await q("CREATE ROLE phase5_cd_ci_owner LOGIN PASSWORD '"+password+"' CREATEROLE NOINHERIT NOSUPERUSER NOCREATEDB NOBYPASSRLS");
 await q("ALTER SCHEMA clean OWNER TO phase5_cd_ci_owner");
 await q("ALTER TABLE clean.phase5_cd_pre_task_v39 OWNER TO phase5_cd_ci_owner");
 await q("ALTER TABLE clean.phase5_cd_pre_admission_receipt_v39 OWNER TO phase5_cd_ci_owner");
 await q("GRANT TRIGGER ON clean.flight_snapshots TO phase5_cd_ci_owner");
 for(const sig of ["phase5_cd_claim_due_v39(text,integer,integer)","phase5_cd_mark_write_started_v39(bigint,text,bigint)","phase5_cd_ack_verified_v39(bigint,text,bigint,bigint,text)","phase5_cd_reap_once_v39(integer)","phase5_cd_admit_stage14_pre_v39(bigint,text,bigint,text,text,text,text,timestamptz,timestamptz,text,text,text)","phase5_cd_scope_snapshot_insert_v39()","phase5_cd_scope_snapshot_immutable_v39()"])await q("ALTER FUNCTION clean."+sig+" OWNER TO phase5_cd_ci_owner");
 await q("GRANT SELECT ON clean.phase5_fids_allowed_query_v39,clean.phase5_fids_physical_attempt_v39,clean.phase5_fids_original_binding_v39,clean.fids_query_response,clean.flight_population,clean.flight_snapshots TO phase5_cd_ci_owner WITH GRANT OPTION");
 await q("GRANT SELECT(snapshot_id,flight_instance_id,population_query_id,fids_response_hash,source_query_digest,rights_review_sha256,selected_t_native_utc,selected_t_version,t24_cutoff_utc,frame_hash,config_hash,post_pre_commit_db_observed_at_utc) ON clean.phase5_t24_postcommit_witness_v39 TO phase5_cd_ci_owner WITH GRANT OPTION");
 await q("GRANT USAGE ON SEQUENCE clean.phase5_cd_pre_task_v39_task_id_seq TO phase5_cd_ci_owner WITH GRANT OPTION");
 const owner=new pg.Client({...config,user:"phase5_cd_ci_owner",password});
 await owner.connect();try{for(const v of ["V0089","V0090","V0092","V0091","V0100","V0112","V0114"])await owner.query(sql(v));}finally{await owner.end();}
}

// Install the exact previously commissioned private reader contracts in
// the disposable PG16 database, with the original non-superuser owner
// identity. No production migration or grants are issued.
async function installPrivateReader(){
 const dir=".uv022-contracts/migrations/staged",sql=v=>{const a=readdirSync(dir).filter(x=>x.startsWith(v+"__"));assert.equal(a.length,1);return readFileSync(dir+"/"+a[0],"utf8")};
 await q("CREATE ROLE neondb_owner LOGIN PASSWORD '"+password+"' CREATEROLE NOINHERIT NOSUPERUSER NOCREATEDB NOBYPASSRLS");
 await q("GRANT CREATE ON DATABASE neondb TO neondb_owner");
 // LOCAL fixture only: the historical V0106 owner must inspect/lock the stopped authorization table.
 await q("GRANT USAGE ON SCHEMA clean TO neondb_owner");
 // V0108 replaces the existing private expiry functions in clean. Model the
 // historical installer privilege only for this disposable migration run;
 // remove it before any restricted runtime contract is exercised.
 await q("GRANT CREATE ON SCHEMA clean TO neondb_owner");
 await q("GRANT SELECT,UPDATE ON clean.adb_phase6_authorization TO neondb_owner");
 // Exact V0108 status and receipt reads for its SECURITY DEFINER owner.
 // These grants exist only in the isolated historical-SQL test database.
 await q("GRANT SELECT ON clean.adb_incident_stop,clean.adb_collection_meta TO neondb_owner");
 const owner=new pg.Client({...config,user:"neondb_owner",password});await owner.connect();
 try{
  for(const v of ["V0094","V0095","V0097","V0098","V0099","V0101","V0105","V0106","V0108"]){
   await owner.query(sql(v));
   console.log("UV022_PG16_HISTORICAL_PRIVATE_MIGRATION_PASS",v);
  }
 }finally{await owner.end();}
 await q("REVOKE CREATE ON SCHEMA clean FROM neondb_owner");
 assert.equal(await n("SELECT has_schema_privilege('neondb_owner','clean','CREATE')::int"),0);
 assert.equal(await n("SELECT has_schema_privilege('phase6_private_frozen_publisher_v39','clean','CREATE')::int"),0);
 const login="phase6_private_reader_login_uv022_fixture",group="phase6_private_frozen_reader_v39";
 await q("CREATE ROLE "+login+" LOGIN PASSWORD '"+password+"' NOINHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOBYPASSRLS");
 await q("GRANT "+group+" TO "+login+" WITH SET TRUE, INHERIT FALSE, ADMIN FALSE");
 const pool=new pg.Pool({...config,user:login,password,max:1});pools.push(pool);
 const scoped={connect:async()=>{const c=await pool.connect();try{await c.query("SET ROLE "+group);return c;}catch(e){c.release(true);throw e;}}};
 const publisherLogin="phase6_private_publisher_login_uv022_fixture",publisherGroup="phase6_private_frozen_publisher_v39";
 await q("CREATE ROLE "+publisherLogin+" LOGIN PASSWORD '"+password+"' NOINHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOBYPASSRLS");
 await q("GRANT "+publisherGroup+" TO "+publisherLogin+" WITH SET TRUE, INHERIT FALSE, ADMIN FALSE");
 const publisher=new pg.Pool({...config,user:publisherLogin,password,max:1});pools.push(publisher);
 const publisherPool={connect:async()=>{const c=await publisher.connect();try{await c.query("SET ROLE "+publisherGroup);return c;}catch(e){c.release(true);throw e;}}};
 const ownerPool=new pg.Pool({...config,user:"neondb_owner",password,max:1});pools.push(ownerPool);
 return {pool:scoped,login,publisherPool,publisherLogin,ownerPool};
}

function bind(p){
 p.frame={opportunityId:p.physicalRequestSha256,manifestSha256:p.manifestSha256,contractSha256:p.providerContractSha256,airportIcao:p.airportIcao,fromLocal:p.fromLocal,toLocal:p.toLocal,direction:"Departure",filters:{withCancelled:true,withCodeshared:true,withCargo:false,withPrivate:false,withLocation:false,withLeg:true},dispatchStartMs:Date.parse(p.dispatchStartUtc),dispatchEndMs:Date.parse(p.dispatchEndUtc),timeoutMs:5000,maxBodyBytes:100000,maxRows:100};
 p.frameSha256=hash(JSON.stringify(p.frame));const bytes=Buffer.from(JSON.stringify(p));return loadProductionBinding(bytes,hash(bytes));
}
try{
 const identity=await row("SELECT current_database() db,current_setting('server_version_num')::int ver");
 assert.equal(identity.db,"neondb");assert.equal(Math.floor(identity.ver/10000),16);
 const sourcePool=await makeRole(roleSource,loginSource),postPool=await makeRole(rolePost,loginPost),writer=await makeRole(writerRole),reader=await makeRole(readerRole),prepare=await makeRole("phase5_fids_prepare_prod_20261107","phase5_p30_prepare_login_20261107");
 // I420/T417: real PostgreSQL ACLs in the same disposable DB and existing
 // fixture SOURCE role. No permission or data changes outside this fixture.
 const probe="clean.uv022_fixture_column_acl";
 await q("CREATE TABLE "+probe+" (a integer,b integer)");
 try{
  const pins={relation:probe,select:false,insert:false,update:false,delete:false,truncate:false};
  const inspect=overrides=>inspectRestrictedContracts({pool:sourcePool,tables:[{...pins,...overrides}]});
  assert.equal((await inspect({})).status,"RESTRICTED_CONTRACTS_MATCH");
  for(const verb of ["SELECT","INSERT"]){
   const flag=verb.toLowerCase();
   await q("GRANT "+verb+"(a) ON "+probe+" TO "+roleSource);
   assert.equal((await inspect({})).status,"RESTRICTED_CONTRACTS_MISMATCH");
   assert.equal((await inspect({[flag]:true})).status,"RESTRICTED_CONTRACTS_MISMATCH");
   await q("REVOKE "+verb+"(a) ON "+probe+" FROM "+roleSource);
   assert.equal((await inspect({})).status,"RESTRICTED_CONTRACTS_MATCH");
   await q("GRANT "+verb+" ON "+probe+" TO "+roleSource);
   assert.equal((await inspect({[flag]:true})).status,"RESTRICTED_CONTRACTS_MATCH");
   assert.equal((await inspect({})).status,"RESTRICTED_CONTRACTS_MISMATCH");
   await q("REVOKE "+verb+" ON "+probe+" FROM "+roleSource);
  }
  console.log("UV022_PG16_RESTRICTED_COLUMN_ACL_PIN_PARITY_PASS");
 }finally{await q("DROP TABLE "+probe);}
 await installEnrollment();
 const privateReader=await installPrivateReader();
 const retirementReadbackPool=new pg.Pool({...config,user:"neondb_owner",password,max:1});pools.push(retirementReadbackPool);
 const postReviewRole="phase5_other_rest_review_prod_20261108",postReviewLogin="phase5_p5_other_rest_review_login_20261110",postReviewPool=await makeRole(postReviewRole,postReviewLogin);
 await q("GRANT INSERT ON clean.phase5_other_rest_reviewed_call_v39 TO "+postReviewRole);
 // Inert V0130 migration, fixture-only grants. No production permissions.
 await q(readFileSync("migrations/staged/V0130__phase5_http_non200_receipt_v39.sql","utf8"));
 await q("GRANT EXECUTE ON FUNCTION clean.record_phase5_http_non200_v39(text,text,text,integer) TO "+roleSource+","+rolePost);
 await q("GRANT EXECUTE ON FUNCTION clean.read_phase5_http_non200_v39(text,text,text),clean.read_phase5_detached_reservation_proof_v39(text,text,text,text,text,text,text,text,timestamptz,timestamptz),clean.read_phase5_source_live_admission_v39(text,text,text,text) TO "+roleSource);
 for(const role of [roleSource,rolePost,postReviewRole])assert.equal(await n("SELECT has_any_column_privilege($1,'clean.phase5_http_non200_receipt_v39','SELECT,INSERT,UPDATE,REFERENCES')::int",[role]),0);
 const outcomeReader={connect:sourcePool.connect};
 const sourceSink=createProductionHttpOutcomeSink({kind:"SOURCE",writerPool:sourcePool,readerPool:outcomeReader,assertCommissioned:async()=>true});
 const postSink=createProductionHttpOutcomeSink({kind:"POST",writerPool:postPool,readerPool:outcomeReader,assertCommissioned:async()=>true});
 await q("GRANT SELECT ON clean.phase5_fids_allowed_query_v39,clean.phase5_fids_physical_attempt_v39,clean.phase5_fids_github_prearm_v39 TO "+roleSource);
 await q("GRANT EXECUTE ON FUNCTION clean.prearm_phase5_fids_github_query_v39(text,text,text,text,text,text) TO "+roleSource);
 await q("GRANT SELECT,INSERT ON clean.fids_query_response,clean.flight_population,clean.phase5_fids_original_binding_v39 TO "+roleSource);
 await q("GRANT USAGE ON SEQUENCE clean.flight_population_id_seq TO "+roleSource);
 await q("GRANT EXECUTE ON FUNCTION clean.reserve_phase5_fids_physical_get_v39(text,text,text,text,text,text) TO "+roleSource);
 await q("GRANT EXECUTE ON FUNCTION clean.reserve_phase5_detached_post_once_v39(text,text,text,text,text,text,text,text,timestamptz,timestamptz) TO "+rolePost);
 await q("GRANT EXECUTE ON FUNCTION clean.phase5_primary_fids_expiry_sweep_v39(integer),clean.phase5_primary_fids_expiry_stop_v39(text) TO "+writerRole);
 await q("GRANT EXECUTE ON FUNCTION clean.phase5_primary_fids_expiry_status_v39(),clean.phase5_primary_fids_expiry_receipt_v39(text) TO "+readerRole);
 assert.equal(await n("SELECT has_table_privilege($1,'clean.phase5_other_rest_physical_reservation_v39','SELECT')::int",[rolePost]),0);
 let now=(await row("SELECT clock_timestamp() t")).t.getTime();
 // The historical real ledger has an explicit UTC midnight blackout. Do
 // not shift the database clock or bypass it; wait only in disposable CI.
 const midnight=Date.parse(day(now)+"T00:00:00.000Z")+86400000;
 if(midnight-now<12*60000){await sleep(midnight-now+1000);now=(await row("SELECT clock_timestamp() t")).t.getTime();}
 // V0080 prearming must precede C-240s, while V0087 claims open
 // at C-180s. The previous C+180s fixture could never prearm. Keep
 // the real DB clock, exact historical SQL, and immediate SOURCE window.
 // SOURCE follows the historical Stage8 60s hard latest exactly. POST has
 // its own independently signed fixture window through later enrollment.
 const start=Math.floor(now/1000)*1000-1000,end=start+60000,postEnd=start+150000,service=Math.ceil((now+86400000+300000)/60000)*60000,cutoff=service-86400000;
 assert.ok(cutoff-now>=300000&&cutoff-now<360000);
 assert.ok(end<=cutoff-120000);
 const manifest=hash("fixture manifest"),cal=H("b"),cfg=hash("fixture config"),frame=hash("fixture frame"),draw=H("e"),rights=hash("fixture rights"),provider=H("1"),release=H("2"),category=H("3"),price=H("4"),grid=H("5"),range=H("6"),run="12345678910",query=hash("fixture query"),context=H("8");
 await q("INSERT INTO clean.adb_phase6_authorization(authorization_id,manifest_sha256,calendar_hash,config_hash,code_sha,schema_version,phase6_start_date,alert_cap_per_parent_day,unsettled_burst_margin_credits,protected_alert_floor,enabled,predecessor_evidence_ids) VALUES('UV022-CI',$1,$2,$3,$4,'v39',$5,1900,10,1000,true,'[\"synthetic-uv022\"]'::jsonb)",[manifest,cal,cfg,"9".repeat(40),day(now)]);
 await q("INSERT INTO clean.adb_phase6_calendar_day(run_day_index,budget_day_id,calendar_hash,config_hash,date_utc,utc_slot,time_class,window_shape,evaluation_partition,draw_type,slot_regions,anchor_icao,frozen_draw_seed,scheduled_start_utc,active_duration_minutes,frame_hash) VALUES(1,'P6D01',$1,$2,$3,'CI','CI','4h','CI','NEW_TEMPLATE',$4::jsonb,'WSSS','uv022-ci',$5,240,$6)",[cal,cfg,day(service),JSON.stringify({HUB:"ASIA",MID_A:"MIDDLE_EAST",MID_B:"SOUTH_AMERICA",REGIONAL:"NORTH_AMERICA"}),iso(service),frame]);
 for(const [slot,airport,region] of [["HUB","WSSS","ASIA"],["MID_A","OMAA","MIDDLE_EAST"],["MID_B","SKBO","SOUTH_AMERICA"],["REGIONAL","KGPT","NORTH_AMERICA"]]){
  await q("INSERT INTO clean.adb_sampling_draw(run_day_index,slot_id,target_region,draw_type,selected_icao,frozen_draw_seed,adaptive_state_hash,probability_vector,airport_layer_design_probability,selected_at_utc) VALUES(1,$1,$2,'NEW_TEMPLATE',$3,'uv022-ci',$4,$5::jsonb,$6,$7)",[slot,region,airport,slot==="REGIONAL"?H("9"):null,slot==="REGIONAL"?JSON.stringify([{icao:airport,probability:1,drawScore:1}]):null,slot==="REGIONAL"?1:null,iso(now-7200000)]);
 }
 await q("INSERT INTO clean.phase5_fids_cycle_budget_v39(manifest_sha256,cycle_api_ceiling,other_category_reserved_units,protected_api_floor_units) VALUES($1,2000,4,1000)",[manifest]);
 await q("INSERT INTO clean.phase5_fids_day_budget_v39(manifest_sha256,run_day_index,budget_day_utc,calendar_hash,config_hash,frame_hash,early_draw_sha256,daily_api_ceiling,daily_other_reserved_units) VALUES($1,1,$2,$3,$4,$5,$6,20,4)",[manifest,day(service),cal,cfg,frame,draw]);
 await q("INSERT INTO clean.phase5_fids_utc_charge_budget_v39(manifest_sha256,charge_day_utc,daily_api_ceiling,daily_other_reserved_units) VALUES($1,$2,20,4)",[manifest,day(now)]);
 await q("INSERT INTO clean.phase5_fids_seven_rest_release_v39(manifest_sha256,reviewed_source_request_grid_sha256,reviewed_provider_range_sha256,verified_provider_max_range_minutes,reviewed_category_budget_sha256) VALUES($1,$2,$3,240,$4)",[manifest,grid,range,category]);
 for(const cat of ["FIDS_BASE_UNITS","FIDS_SPLIT_UNITS","FIDS_RETRY_UNIT_BUDGET","VALIDATION_UNIT_BUDGET","OUTCOME_REST_UNIT_BUDGET","HISTORY_BOOTSTRAP_UNIT_BUDGET","DIAGNOSTIC_UNIT_BUDGET"]){
  const units=["FIDS_BASE_UNITS","OUTCOME_REST_UNIT_BUDGET"].includes(cat)?4:0;
  await q("INSERT INTO clean.phase5_fids_cycle_rest_category_cap_v39(manifest_sha256,category,ceiling_units) VALUES($1,$2,$3)",[manifest,cat,units]);
  await q("INSERT INTO clean.phase5_fids_utc_rest_category_budget_v39(manifest_sha256,charge_day_utc,category,planned_units) VALUES($1,$2,$3,$4)",[manifest,day(now),cat,units]);
 }
 const shared={manifestSha256:manifest,providerContractSha256:provider,rightsSha256:rights,githubRunId:run,airportIcao:"WSSS",airportIanaTimezone:"Asia/Singapore",dispatchStartUtc:iso(start),dispatchEndUtc:iso(end)};
 const sp={...shared,sourceCustody:{providerApiVersion:"1.15.4",fidsProtocolVersion:"v39",sourceAccessSeconds:82800,rightsNotAfterUtc:iso(now+48*3600000),conditionalService:{protocolSha256:H("0"),cohortStartUtc:iso(service)}},kind:"SOURCE",physicalRequestSha256:query,queryKey:"UV022-CI-T24",runDayIndex:1,slot:"HUB",horizon:"T-24h",earlyDrawSha256:draw,reviewedReleaseSha256:release,predictionCutoffUtc:iso(cutoff),plannedSourceFromUtc:iso(service),plannedSourceToUtc:iso(service+14400000),fromLocal:local(service),toLocal:local(service+14400000)};
 await q("INSERT INTO clean.phase5_fids_allowed_query_v39(query_digest,manifest_sha256,run_day_index,query_key,slot_id,horizon,airport_icao,early_draw_sha256,reviewed_release_sha256,rights_review_sha256,provider_contract_sha256,github_run_id,service_window_start_utc,service_window_end_utc,from_local,to_local,airport_iana_timezone,provider_api_version,fids_protocol_version,planned_dispatch_utc,planned_charge_utc_date,hard_latest_dispatch_utc,prediction_cutoff_utc,state) VALUES($1,$2,1,$3,'HUB','T-24h','WSSS',$4,$5,$6,$7,'00000',$8,$9,$10,$11,'Asia/Singapore','1.15.4','v39',$12,$13,$14,$15,'PREPARED')",[query,manifest,sp.queryKey,draw,release,rights,provider,sp.plannedSourceFromUtc,sp.plannedSourceToUtc,sp.fromLocal,sp.toLocal,sp.dispatchStartUtc,day(now),sp.dispatchEndUtc,sp.predictionCutoffUtc]);
 await q("INSERT INTO clean.phase5_fids_exact_query_partition_v39(query_digest,manifest_sha256,segment_index,partition_index,window_shape,rest_category,reviewed_provider_range_sha256) VALUES($1,$2,1,1,'4h','FIDS_BASE_UNITS',$3)",[query,manifest,range]);
 const registryPath="data-collection/phase5/frozen/source_day01_registry_fixture.json",packetPath="data-collection/phase5/frozen/sourceq_day01_fixture.json";
 // Both signed SOURCE partitions must exist before ANY reservation: V0082 requires exact grid equality.
 const noNow=now;
 // Run the non-content fixture shortly after the first committed SOURCE,
 // before later PRE/PG16 integration work can reach the historical UTC
 // 23:50 dispatch blackout. Keep the actual database clock and one-use
 // signed 60-second window; never permit an elapsed request.
 const noStart=start+90000,noEnd=noStart+60000;
 const local4=ms=>iso(ms+4*3600000).slice(0,16);
 // SOURCE uses a different signed slot and the SAME existing reviewed
 // service geometry. A later horizon keeps its original cutoff in future.
 const noQuery=hash("independent no-content source"),noCutoff=service-6*3600000;
 const noSp={...sp,physicalRequestSha256:noQuery,queryKey:"UV022-CI-NOCONTENT",slot:"MID_A",horizon:"T-6h",airportIcao:"OMAA",airportIanaTimezone:"Asia/Dubai",fromLocal:local4(service),toLocal:local4(service+14400000),dispatchStartUtc:iso(noStart),dispatchEndUtc:iso(noEnd),predictionCutoffUtc:iso(noCutoff)};
 delete noSp.frame;delete noSp.frameSha256;
 await q("INSERT INTO clean.phase5_fids_allowed_query_v39(query_digest,manifest_sha256,run_day_index,query_key,slot_id,horizon,airport_icao,early_draw_sha256,reviewed_release_sha256,rights_review_sha256,provider_contract_sha256,github_run_id,service_window_start_utc,service_window_end_utc,from_local,to_local,airport_iana_timezone,provider_api_version,fids_protocol_version,planned_dispatch_utc,planned_charge_utc_date,hard_latest_dispatch_utc,prediction_cutoff_utc,state) VALUES($1,$2,1,$3,'MID_A','T-6h','OMAA',$4,$5,$6,$7,'00000',$8,$9,$10,$11,'Asia/Dubai','1.15.4','v39',$12,$13,$14,$15,'PREPARED')",[noQuery,manifest,noSp.queryKey,draw,release,rights,provider,noSp.plannedSourceFromUtc,noSp.plannedSourceToUtc,noSp.fromLocal,noSp.toLocal,noSp.dispatchStartUtc,day(noNow),noSp.dispatchEndUtc,noSp.predictionCutoffUtc]);
 await q("INSERT INTO clean.phase5_fids_exact_query_partition_v39(query_digest,manifest_sha256,segment_index,partition_index,window_shape,rest_category,reviewed_provider_range_sha256) VALUES($1,$2,1,1,'4h','FIDS_BASE_UNITS',$3)",[noQuery,manifest,range]);
 const packet={schema:"v39.phase5.github-source-one-query-template.v2",manifestSha256:manifest,queryDigestSha256:query,plan:{acquisition:{runDayIndex:1,slot:"HUB",horizon:"T-24h",icao:"WSSS",queryKey:sp.queryKey,apiUnitsPerAttempt:2,maxAttempts:1,providerQueryDirection:"Departure",serviceWindowStartUtc:sp.plannedSourceFromUtc,serviceWindowEndUtc:sp.plannedSourceToUtc,scheduledRequestUtc:sp.dispatchStartUtc,earliestPlannedCutoffUtc:sp.predictionCutoffUtc,plannedAirportSelectionUtc:iso(now-7200000),physicalChargeDayUtc:day(now),maxResponseAndPersistSeconds:120},day:{runDayIndex:1,scheduledStartUtc:iso(service)},sourcePartition:{schema:"v39.phase5.amendment-c.source-segment-partition.v1",reviewedProviderRangeEvidenceSha256:range,verifiedProviderMaxRangeMinutes:240,windowShape:"4h",segmentIndex:1,partitionIndex:1},expectedEarlyDrawSha256:draw,reviewedReleaseSha256:release,reviewedProviderRightsSha256:rights,openapiSha256:provider,independentlyApprovedSourceAndRetention:true,githubOnlyOwnerApproved:true,localFrom:sp.fromLocal,localTo:sp.toLocal,ianaTimezone:sp.airportIanaTimezone,providerApiVersion:sp.sourceCustody.providerApiVersion,fidsProtocolVersion:sp.sourceCustody.fidsProtocolVersion,conditionalService:{protocolSha256:H("0"),cohortStartUtc:iso(service),effectiveUtc:iso(now-86400000),reviewedConditionalServiceScope:true}}};
 const packetBytes=Buffer.from(JSON.stringify(packet)),registryBytes=Buffer.from(JSON.stringify({schema:"v39.phase5.signed-per-day-source-batch-readonly.v1",manifestSha256:manifest,runDayIndex:1,entries:[{filePath:packetPath,expectedPacketSha256:hash(packetBytes),expectedQueryDigestSha256:query}]}));
 // Real V0094/V0095 packet rows and V0097/V0098 signed index rows,
 // synthetic historical-shaped bytes and locally generated distinct keys.
 // Publication timestamps describe the fixture, never production evidence.
 const dayKeys=generateKeyPairSync("ed25519"),queryKeys=generateKeyPairSync("ed25519"),fingerprint=k=>hash(k.publicKey.export({type:"spki",format:"der"})),pem=k=>k.publicKey.export({type:"spki",format:"pem"}).toString();
 const stable={independentStudyTrustPinsApproved:true,expectedReaderSessionLogin:privateReader.login,reviewedCodeSha:"9".repeat(40),manifestSha256:manifest,calendarSha256:cal,releaseSha256:release,rightsSha256:rights,dayReviewerFingerprintSha256:fingerprint(dayKeys),dayReviewerPublicKeyPem:pem(dayKeys),queryReviewerFingerprintSha256:fingerprint(queryKeys),queryReviewerPublicKeyPem:pem(queryKeys)};
 const wire=(r,key)=>Buffer.from(JSON.stringify({review:r,signatureBase64:sign(null,Buffer.from(r.audience+":v1\n"+JSON.stringify(r)),key.privateKey).toString("base64")}));
 const expiry=iso(now+3600000),valid=iso(now+600000),registryEvidence=H("a"),queryEvidence=H("b");
 const queryReview={schema:"v39.phase6.external-source-post-review-ed25519.v1",audience:"HKcode22/ReplitTranvr:PHASE6_PRIVATE_SOURCE_POST_REVIEW",kind:"SOURCE_QUERY_PACKET",logicalPath:packetPath,contentSha256:hash(packetBytes),reviewedCodeSha:stable.reviewedCodeSha,manifestSha256:manifest,rightsSha256:rights,runDayIndex:1,shardIndex:1,externalReviewEvidenceSha256:queryEvidence,reviewedAtUtc:iso(now-240000),retentionNotAfterUtc:expiry,validUntilUtc:valid,reviewerPublicKeyFingerprintSha256:fingerprint(queryKeys)};
 const insertPacket=(path,kind,bytes,evidence,reviewed,committed,reviewWire)=>q("INSERT INTO phase6_private.frozen_native_packet_v39(logical_path,run_day_index,shard_index,kind,content_sha256,reviewed_code_sha,manifest_sha256,rights_sha256,external_review_sha256,externally_reviewed_at_utc,retention_not_after_utc,payload_bytes,committed_at_utc,review_wire_bytes) VALUES($1,1,1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)",[path,kind,hash(bytes),stable.reviewedCodeSha,manifest,rights,evidence,iso(reviewed),expiry,bytes,iso(committed),reviewWire]);
 await insertPacket(packetPath,"SOURCE_QUERY_PACKET",packetBytes,queryEvidence,now-240000,now-230000,wire(queryReview,queryKeys));
 await insertPacket(registryPath,"SOURCE_DAY_REGISTRY",registryBytes,registryEvidence,now-220000,now-210000,null);
 const route={lane:"SOURCE",runDayIndex:1,shardIndex:1,filePath:registryPath,fileSha256:hash(registryBytes),publishedAtUtc:iso(now-200000),notBeforeUtc:iso(start-120000),hardLatestUtc:iso(end),reviewEvidenceSha256:registryEvidence,sourceRegistryFilePath:null,sourceRegistrySha256:null};
  const publisher=await privateReader.publisherPool.connect();
  try{
   const scope=(await publisher.query("SELECT current_user::text AS actor,session_user::text AS login,has_table_privilege(current_user,'phase6_private.signed_run_day_index_revision_v39','SELECT') AS can_read,has_table_privilege(current_user,'phase6_private.signed_run_day_index_revision_v39','INSERT') AS can_insert,has_table_privilege(current_user,'phase6_private.signed_run_day_index_revision_v39','UPDATE') AS can_update,has_table_privilege(current_user,'phase6_private.signed_run_day_index_revision_v39','DELETE') AS can_delete,has_table_privilege(current_user,'phase6_private.signed_run_day_epoch_claim_v39','INSERT') AS can_create_claim")).rows[0];
   assert.equal(scope.actor,"phase6_private_frozen_publisher_v39");assert.equal(scope.login,privateReader.publisherLogin);
   assert.deepEqual([scope.can_read,scope.can_insert,scope.can_update,scope.can_delete,scope.can_create_claim],[true,true,false,false,false]);
   await assert.rejects(publisher.query("UPDATE phase6_private.signed_run_day_index_revision_v39 SET content_sha256=content_sha256 WHERE run_day_index=1"),e=>e.code==="42501");
   await assert.rejects(publisher.query("DELETE FROM phase6_private.signed_run_day_index_revision_v39 WHERE run_day_index=1"),e=>e.code==="42501");
   await assert.rejects(publisher.query("INSERT INTO phase6_private.signed_run_day_epoch_claim_v39(run_day_index) VALUES(31)"),e=>e.code==="42501");
  }finally{publisher.release(true)}
  const putIndex=async(revision,previous,entries,options={})=>{
   const runDayIndex=options.runDayIndex??1;
   const validUntilUtc=options.validUntilUtc??valid;
   const retentionNotAfterUtc=options.retentionNotAfterUtc??expiry;
   const reviewedAtUtc=options.reviewedAtUtc??iso(now-100000+revision*1000);
   const index={schema:"v39.phase6.run-day-scoped-append-only-index.v1",runDayIndex,revision,previousIndexSha256:previous,manifestSha256:manifest,calendarSha256:cal,reviewedCodeSha:stable.reviewedCodeSha,reviewedReleaseSha256:release,reviewedRightsSha256:rights,entries};
  const bytes=Buffer.from(JSON.stringify(index)),sha=hash(bytes);
   const review={schema:"v39.phase6.day-epoch-index-external-review-ed25519.v1",audience:"HKcode22/ReplitTranvr:PHASE6_DAY_EPOCH_INDEX_EXTERNAL_REVIEW",runDayIndex,indexRevision:revision,indexSha256:sha,previousIndexSha256:previous,reviewedCodeSha:stable.reviewedCodeSha,manifestSha256:manifest,calendarSha256:cal,releaseSha256:release,rightsSha256:rights,externalReviewEvidenceSha256:H("c"),reviewedAtUtc,validUntilUtc,retentionNotAfterUtc,reviewerPublicKeyFingerprintSha256:fingerprint(dayKeys)};
   let reviewWire=wire(review,dayKeys);
   if(options.signatureInvalid){const envelope=JSON.parse(reviewWire.toString("utf8"));envelope.signatureBase64=Buffer.alloc(64).toString("base64");reviewWire=Buffer.from(JSON.stringify(envelope));}
   const client=options.client??await privateReader.publisherPool.connect();
   try{await client.query("INSERT INTO phase6_private.signed_run_day_index_revision_v39(run_day_index,revision,previous_index_sha256,content_sha256,reviewed_code_sha,manifest_sha256,calendar_sha256,release_sha256,rights_sha256,external_review_sha256,externally_reviewed_at_utc,retention_not_after_utc,payload_bytes,review_wire_bytes) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14)",[runDayIndex,revision,previous,sha,stable.reviewedCodeSha,manifest,cal,release,rights,review.externalReviewEvidenceSha256,review.reviewedAtUtc,retentionNotAfterUtc,bytes,reviewWire]);}
   finally{if(!options.client)client.release(true)}
  return sha;
 };
 const signedSha=await putIndex(1,null,[route]);
 // A later append to the signed day cannot strand a child admitted under
 // the still-live exact predecessor. No read of the unrelated registry.
 // Real installed private storage and day-signature transport test only.
 // These synthetic later packets are not actual scientific proof, not
 // dispatched SOURCE or eligible PRE tasks. One absent member must not
 // erase a positively authenticated independent peer.
 const laterScope={approvedCodeSha:stable.reviewedCodeSha,manifestSha256:manifest,rightsSha256:rights,independentlyApprovedStandaloneProtocolSha256:H("2")};
 const laterPath="data-collection/phase5/frozen/fixture_later_registry.json",laterEvidence=H("e");
 const laterT=iso(now+21600000+300000);
 const laterMembers=["3","4"].map(i=>{
  const v={manifestSha256:manifest,expectedReviewedSourceRightsSha256:rights,expectedReviewedReleaseSha256:release,runDayIndex:1,queryDigestSha256:query,flightInstanceId:"leg:p5v1:"+H(i),horizon:"T-6h",selectedTNativeUtc:laterT,expectedSourcePopulationQueryId:"12345678-1234-4234-9234-123456789012",expectedSourceResponseSha256:H("5"),independentlyReviewedNativeTEvidenceSha256:H("6"),maxPopulationStalenessSeconds:600,identityEvidenceTier:"PROVIDER_NATIVE_OPERATING_LEG",externalNativeTPhysicalLegAndSourceUseReviewed:true};
  v.reviewedStandaloneLaterNoT24={schema:"v39.phase5.standalone-later-asof-no-t24.v1",reviewedProtocolSha256:laterScope.independentlyApprovedStandaloneProtocolSha256,reviewedOriginalResponseSha256:v.expectedSourceResponseSha256,reviewedNativeTSemanticsSha256:v.independentlyReviewedNativeTEvidenceSha256,missingT24Class:"HONEST_T24_UNOBSERVED_NOT_BACKFILLED",independentLaterAsOfAndMissingnessReviewAttested:true};
  const bytes=Buffer.from(JSON.stringify({schema:"v39.phase5.github-standalone-later-pre-asof-reviewed.v2",reviewedCodeSha:stable.reviewedCodeSha,reviewArtifactSha256:H("7"),independentlyReviewedLaterWithoutT24AsOfAttested:true,prePermit:v}));
  return {bytes,entry:{filePath:"data-collection/phase5/frozen/fixture_later_member_"+i+".json",expectedPacketSha256:hash(bytes),expectedQueryDigestSha256:query,expectedFlightInstanceId:v.flightInstanceId,expectedHorizon:v.horizon,expectedSelectedTNativeUtc:v.selectedTNativeUtc,expectedSourcePopulationQueryId:v.expectedSourcePopulationQueryId}};
 });
 const laterBytes=Buffer.from(JSON.stringify({schema:"v39.phase5.signed-later-pre-day-registry.v1",manifestSha256:manifest,reviewedCodeSha:stable.reviewedCodeSha,sourceDayRegistrySha256:route.fileSha256,sourceDayRegistryFilePath:registryPath,runDayIndex:1,shardIndex:1,entries:laterMembers.map(x=>x.entry)}));
 await insertPacket(laterMembers[0].entry.filePath,"LATER_PRE_PACKET",laterMembers[0].bytes,laterEvidence,now-190000,now-185000,null);
 await insertPacket(laterPath,"LATER_PRE_DAY_REGISTRY",laterBytes,laterEvidence,now-180000,now-170000,null);
 const laterRoute={lane:"LATER_PRE",runDayIndex:1,shardIndex:1,filePath:laterPath,fileSha256:hash(laterBytes),publishedAtUtc:iso(now-150000),notBeforeUtc:iso(start-100000),hardLatestUtc:iso(now+240000),reviewEvidenceSha256:laterEvidence,sourceRegistryFilePath:registryPath,sourceRegistrySha256:route.fileSha256};
  const currentSha=await putIndex(2,signedSha,[route,laterRoute]);
  const privateInventory=await privateReader.pool.connect();
  try{
   const rows=await privateInventory.query("SELECT run_day_index,revision,previous_index_sha256,content_sha256 FROM phase6_private.signed_run_day_index_revision_v39 WHERE run_day_index=1 ORDER BY revision");
   assert.deepEqual(rows.rows.map(x=>[x.run_day_index,x.revision,x.previous_index_sha256,x.content_sha256]),[[1,1,null,signedSha],[1,2,signedSha,currentSha]]);
   const claim=await privateInventory.query("SELECT run_day_index FROM phase6_private.signed_run_day_epoch_claim_v39 WHERE run_day_index=1");
   assert.equal(claim.rowCount,1);assert.equal(claim.rows[0].run_day_index,1);
  }finally{privateInventory.release(true)}
 const laterConfig={pool:privateReader.pool,trust:stable,runDayIndex:1,shardIndex:1,scope:laterScope};
 const laterRead=await readProductionSignedLaterPreRoster(laterConfig);
 assert.equal(laterRead.status,"SIGNED_LATER_PRE_ROSTER_VERIFIED_NO_GO");assert.equal(laterRead.selected,1);assert.equal(laterRead.rejected,1);assert.equal(laterRead.databaseWrites,0);
 const laterInput=createStoredProductionLaterPreInput(laterConfig),laterEntries=await laterInput.readReviewedEntries({limit:96,signal:new AbortController().signal});
 assert.equal(laterEntries.length,1);
 const laterParsed=await readProductionEnrollmentPacket(laterEntries[0],laterScope,laterInput.authenticatePacket);
 assert.equal(laterParsed.reviewNotAfterMs,Date.parse(laterRoute.hardLatestUtc));
 assert.equal(laterParsed.args[3],"T-6h");
 assert.equal(await laterInput.authenticatePacket({...laterEntries[0],scope:{...laterScope,independentlyApprovedStandaloneProtocolSha256:H("0")}}),false);
 console.log("UV022_AUTHENTIC_V0094_V0097_LATER_ROSTER_TRANSPORT_ONLY_NO_PROVIDER");
 // G14/S199: walkLaterPreInputPages has only ever been exercised against a
 // synthetic in-memory reader. This runs the real multi-page sweep against
 // the actual PG16-backed createStoredProductionLaterPreInput reader used in
 // production, in manual (non-calendar) mode, so the sweep's own page/issue
 // bookkeeping is proven against a real signed roster, not a fixture double.
 {const sweepInput=createStoredProductionLaterPreInput(laterConfig);
  const issuedPackets=[];
  const result=await walkLaterPreInputPages({input:sweepInput,signal:new AbortController().signal,
   issueLimit:1,examineLimit:96,maxPages:1,
   processPage:async entries=>{issuedPackets.push(...entries);return {issued:entries.length}}});
  assert.equal(result.stopped,"PAGE_BOUND");
  assert.equal(result.pages,1);assert.equal(result.examined,1);assert.equal(result.issued,1);
  assert.equal(issuedPackets.length,1);assert.equal(issuedPackets[0].packetSha256,laterEntries[0].packetSha256);
  console.log("UV022_G14_DETACHED_PRE_WALK_REAL_PG16_SWEEP_PASS");}
 // G14/S255: the S200 residual "per-member cost is not measured on PG16" has
 // never had any real number attached. This is a single real examine-call
 // sample against authentic PG16, not a load test -- it does not establish
 // a 384-member budget's real wall-clock cost, only the floor one member
 // actually costs on this CI runner's network path. Printed for visibility,
 // not asserted against a threshold, since CI runner variance would make any
 // fixed bound flaky rather than meaningful.
 {const timedInput=createStoredProductionLaterPreInput(laterConfig);
  const startedAtMs=Date.now();
  const timedEntries=await timedInput.readReviewedEntries({limit:96,signal:new AbortController().signal});
  const examineMs=Date.now()-startedAtMs;
  assert.equal(timedEntries.length,1);
  console.log("UV022_G14_PER_MEMBER_EXAMINE_SAMPLE_MS",examineMs);}
 const current=await readProductionSignedDay({pool:privateReader.pool,trust:stable,runDayIndex:1});assert.equal(current.revision,2);
  const dbNow=Date.parse((await row("SELECT clock_timestamp() AS now")).now);
  const epochEntry=(runDayIndex,stamp)=>({...route,runDayIndex,filePath:`data-collection/phase5/frozen/uv022_epoch_${runDayIndex}_${stamp}.json`,fileSha256:hash(String(runDayIndex)),publishedAtUtc:iso(dbNow-2000),notBeforeUtc:iso(dbNow+1000),hardLatestUtc:iso(dbNow+60000)});
  const closedReviewUntil=iso(dbNow-1),epochExpiry=iso(dbNow+3600000),closedDay=2;
  await putIndex(1,null,[epochEntry(closedDay,"clock")],{runDayIndex:closedDay,reviewedAtUtc:iso(dbNow-1000),validUntilUtc:closedReviewUntil,retentionNotAfterUtc:epochExpiry});
  assert.ok(Date.parse((await row("SELECT clock_timestamp() AS now")).now)>Date.parse(closedReviewUntil));
  assert.equal((await readProductionSignedDay({pool:privateReader.pool,trust:stable,runDayIndex:closedDay})).status,"SIGNED_DAY_REVIEW_EXPIRED_NO_REPLAY");
  const invalidDay=3;
  await putIndex(1,null,[epochEntry(invalidDay,"bad_signature")],{runDayIndex:invalidDay,reviewedAtUtc:iso(dbNow-1000),validUntilUtc:iso(dbNow+600000),retentionNotAfterUtc:epochExpiry,signatureInvalid:true});
  await assert.rejects(readProductionSignedDay({pool:privateReader.pool,trust:stable,runDayIndex:invalidDay}),/SIGNATURE/);
  const rollbackDay=4,rollbackEntry=epochEntry(rollbackDay,"rollback");
  const rollbackWriter=await privateReader.publisherPool.connect();
  await rollbackWriter.query("BEGIN");
  try{
   await putIndex(1,null,[rollbackEntry],{runDayIndex:rollbackDay,client:rollbackWriter,reviewedAtUtc:iso(dbNow-1000),validUntilUtc:iso(dbNow+600000),retentionNotAfterUtc:epochExpiry});
   assert.equal((await readProductionSignedDay({pool:privateReader.pool,trust:stable,runDayIndex:rollbackDay})).status,"SIGNED_DAY_NOT_PUBLISHED");
  }finally{await rollbackWriter.query("ROLLBACK").catch(()=>{});rollbackWriter.release(true)}
  assert.equal((await readProductionSignedDay({pool:privateReader.pool,trust:stable,runDayIndex:rollbackDay})).status,"SIGNED_DAY_NOT_PUBLISHED");
  await putIndex(1,null,[rollbackEntry],{runDayIndex:rollbackDay,reviewedAtUtc:iso(dbNow-1000),validUntilUtc:iso(dbNow+600000),retentionNotAfterUtc:epochExpiry});
  assert.equal((await readProductionSignedDay({pool:privateReader.pool,trust:stable,runDayIndex:rollbackDay})).revision,1);
  const lockDay=5,lockEntry=epochEntry(lockDay,"lock");
  const contendedPublisher=await privateReader.publisherPool.connect();await contendedPublisher.query("BEGIN");
  try{
   await putIndex(1,null,[lockEntry],{runDayIndex:lockDay,client:contendedPublisher,reviewedAtUtc:iso(dbNow-1000),validUntilUtc:iso(dbNow+600000),retentionNotAfterUtc:epochExpiry});
   await assert.rejects(privateReader.ownerPool.query("SELECT clean.phase6_private_epoch_expiry_sweep_v39($1,1)",[manifest]),e=>e.code==="55P03");
  }finally{await contendedPublisher.query("ROLLBACK").catch(()=>{});contendedPublisher.release(true)}
  assert.equal((await readProductionSignedDay({pool:privateReader.pool,trust:stable,runDayIndex:lockDay})).status,"SIGNED_DAY_NOT_PUBLISHED");
  await putIndex(1,null,[lockEntry],{runDayIndex:lockDay,reviewedAtUtc:iso(dbNow-1000),validUntilUtc:iso(dbNow+600000),retentionNotAfterUtc:epochExpiry});
  assert.equal((await readProductionSignedDay({pool:privateReader.pool,trust:stable,runDayIndex:lockDay})).revision,1);
  console.log("UV022_T251_REAL_PG16_V0108_PUBLICATION_TABLE_LOCK_CONTENTION_PASS_NO_DELETE");
  const expiryStatus=(await privateReader.ownerPool.query("SELECT clean.phase6_private_epoch_expiry_status_v39($1) AS status",[manifest])).rows[0].status;
  assert.equal(expiryStatus.schema,"v39.phase6.private-epoch-expiry-status.v2");assert.equal(expiryStatus.duePackets,0);assert.equal(expiryStatus.dueIndexes,0);assert.equal(expiryStatus.claims,5);
  const expiryHolder=await admin.connect();await expiryHolder.query("BEGIN");
  assert.equal((await expiryHolder.query("SELECT pg_try_advisory_xact_lock(390015,106) AS locked")).rows[0].locked,true);
  await assert.rejects(privateReader.ownerPool.query("SELECT clean.phase6_private_epoch_expiry_sweep_v39($1,1)",[manifest]),e=>String(e.message).includes("P6_PRIVATE_EXPIRY_ALREADY_ACTIVE"));
  await expiryHolder.query("ROLLBACK");expiryHolder.release(true);
  const cleanSweep=(await privateReader.ownerPool.query("SELECT clean.phase6_private_epoch_expiry_sweep_v39($1,1) AS sweep",[manifest])).rows[0].sweep;
  assert.equal(cleanSweep.status,"PRIVATE_DUE_ONLY_IN_TX_NOT_COMMIT_PROOF");assert.equal(cleanSweep.packets,0);assert.equal(cleanSweep.indexRevisions,0);assert.equal(cleanSweep.hardDueAtSweep,0);
  const cleanReceipt=(await privateReader.ownerPool.query("SELECT clean.phase6_private_epoch_expiry_receipt_v39($1,$2) AS receipt",[manifest,cleanSweep.runId])).rows[0].receipt;
  assert.equal(cleanReceipt.committedAggregateReceiptFound,false,"acknowledged zero-work sweep is not a deletion receipt");
  // I254/T251 closed metadata recheck: real DB clock and the existing private
  // expiry advisory fence. The restricted reader takes one coherent metadata
  // snapshot with no index payload access or new table/write privilege.
  const planNow=Date.parse((await row("SELECT clock_timestamp() AS now")).now),planDay=7,
   accessNotAfterUtc=iso(planNow+2500),physicalNotAfterUtc=iso(planNow+3600000),planExpiry=physicalNotAfterUtc;
  const planEntry={...route,runDayIndex:planDay,filePath:"data-collection/phase5/frozen/uv022_epoch_7_retirement.json",
   fileSha256:H("7"),publishedAtUtc:iso(planNow-4000),notBeforeUtc:iso(planNow-3000),hardLatestUtc:iso(planNow+2000)};
  const planHeadSha=await putIndex(1,null,[planEntry],{runDayIndex:planDay,reviewedAtUtc:iso(planNow-2000),
   validUntilUtc:accessNotAfterUtc,retentionNotAfterUtc:planExpiry});
  const retirementPacketPath="data-collection/phase5/frozen/source_uv022_retirement_fixture.json";
  const retirementPacketBytes=Buffer.from(JSON.stringify({schema:"uv022.synthetic.retirement-fixture.v1",body:"x".repeat(140)}));
  await q("INSERT INTO phase6_private.frozen_native_packet_v39(logical_path,run_day_index,shard_index,kind,content_sha256,reviewed_code_sha,manifest_sha256,rights_sha256,external_review_sha256,externally_reviewed_at_utc,retention_not_after_utc,payload_bytes,committed_at_utc) VALUES($1,$2,1,'SOURCE_DAY_REGISTRY',$3,$4,$5,$6,$7,$8,$9,$10,$11)",
   [retirementPacketPath,planDay,hash(retirementPacketBytes),stable.reviewedCodeSha,manifest,rights,H("9"),iso(planNow-5000),physicalNotAfterUtc,retirementPacketBytes,iso(planNow-4000)]);
  const retirementKeys=generateKeyPairSync("ed25519"),retirementPublicKeyPem=pem(retirementKeys),retirementFingerprint=fingerprint(retirementKeys);
  const planRows=(await privateReader.pool.connect().then(async c=>{try{return (await c.query("SELECT run_day_index,revision,previous_index_sha256,content_sha256,reviewed_code_sha,manifest_sha256,calendar_sha256,release_sha256,rights_sha256,external_review_sha256,externally_reviewed_at_utc,retention_not_after_utc,committed_at_utc,review_wire_bytes FROM phase6_private.signed_run_day_index_revision_v39 WHERE run_day_index=$1 ORDER BY revision ASC",[planDay])).rows}finally{c.release(true)}}));
  assert.equal(planRows.length,1);const planWire=JSON.parse(planRows[0].review_wire_bytes.toString("utf8"));
  const retirementReview={schema:"v39.phase6.closed-index-epoch-retirement-review.v1",manifestSha256:manifest,calendarSha256:cal,
   rightsSha256:rights,releaseSha256:release,runDayIndex:planDay,headRevision:1,headSha256:planHeadSha,
   epochInventorySha256:p6AdvanceEpochInventorySha256([{wire:planWire}]),dependencyClosureEvidenceSha256:H("8"),
   reviewerPublicKeyFingerprintSha256:retirementFingerprint,reviewedAtUtc:iso(planNow-1000),accessNotAfterUtc,
   physicalNotAfterUtc,minimumCleanupMarginSeconds:600};
  const retirementWire={review:retirementReview,signatureBase64:sign(null,p6AdvanceEpochRetirementPreimage(retirementReview),retirementKeys.privateKey).toString("base64")};
  const retirementPins={independentProspectiveRetirementReviewApproved:true,expectedRunDayIndex:planDay,expectedManifestSha256:manifest,
   expectedCalendarSha256:cal,expectedRightsSha256:rights,expectedReleaseSha256:release,expectedHeadSha256:planHeadSha,
   expectedEpochInventorySha256:retirementReview.epochInventorySha256,expectedDependencyClosureEvidenceSha256:H("8"),
   expectedReviewerPublicKeyFingerprintSha256:retirementFingerprint,expectedMinimumCleanupMarginSeconds:600};
  for(;;){
   const clock=Date.parse((await row("SELECT clock_timestamp() AS now")).now);
   if(clock>=Date.parse(accessNotAfterUtc))break;
   if(clock>Date.parse(accessNotAfterUtc)+5000)throw Error("UV022_RETIREMENT_FIXTURE_ACCESS_CLOSE_TIMEOUT");
   await sleep(25);
  }
  const retirementTrace=[],tracedReader={connect:async()=>{
   const c=await privateReader.pool.connect();
   return {query:async(sql,args)=>{retirementTrace.push(sql);return c.query(sql,args)},release:discard=>c.release(discard)};
  }};
  const planResult=await readProductionP6AdvanceEpochRetirementMetadata({pool:tracedReader,trust:stable,runDayIndex:planDay,
   retirementWire,retirementPublicKeyPem,retirementPins});
  assert.equal(planResult.status,"CLOSED_EPOCH_METADATA_RECHECK_NO_DELETE");
  assert.equal(planResult.publicationTableLockedHere,false);assert.equal(planResult.privateExpiryFenceHeldHere,true);
  assert.equal(planResult.fullIndexByteChainVerifiedHere,false);assert.equal(planResult.actualLockedDependencyClosureVerifiedHere,false);
  assert.equal(planResult.physicalDeletionAuthorizedHere,false);assert.equal(planResult.databaseWrites,0);assert.equal(planResult.providerCalls,0);
  const metadataSelect=retirementTrace.find(sql=>sql.includes("FROM phase6_private.signed_run_day_index_revision_v39"));
  assert.ok(metadataSelect&&!metadataSelect.includes("payload_bytes"),"closed check never reads index payload bytes");
  assert.ok(retirementTrace.includes("ROLLBACK"));assert.ok(!retirementTrace.includes("COMMIT"));
  assert.ok(!retirementTrace.some(sql=>sql.startsWith("LOCK TABLE")),"restricted reader needs no additional table-lock privilege");
  const badRetirement=await readProductionP6AdvanceEpochRetirementMetadata({pool:privateReader.pool,trust:stable,runDayIndex:planDay,
   retirementWire:{...retirementWire,signatureBase64:Buffer.alloc(64).toString("base64")},retirementPublicKeyPem,retirementPins});
  assert.equal(badRetirement.status,"EPOCH_RETIREMENT_METADATA_RECHECK_HOLD_NO_DELETE");
  const expiryLock=await admin.connect();await expiryLock.query("BEGIN");
  try{
   assert.equal((await expiryLock.query("SELECT pg_try_advisory_xact_lock(390015,106) AS locked")).rows[0].locked,true);
   const expiryBusy=await readProductionP6AdvanceEpochRetirementMetadata({pool:privateReader.pool,trust:stable,runDayIndex:planDay,
    retirementWire,retirementPublicKeyPem,retirementPins});
   assert.equal(expiryBusy.status,"EPOCH_RETIREMENT_EXPIRY_LOCK_BUSY_NO_DELETE");
  }finally{await expiryLock.query("ROLLBACK");expiryLock.release(true)}
  const inventoryReader=await privateReader.pool.connect();
  try{
   const independentRows=(await inventoryReader.query("SELECT revision,content_sha256,review_wire_bytes FROM phase6_private.signed_run_day_index_revision_v39 WHERE run_day_index=$1 ORDER BY revision ASC",[planDay])).rows;
   assert.equal(independentRows.length,1);assert.equal(independentRows[0].content_sha256,planHeadSha);
   const independentInventory=p6AdvanceEpochInventorySha256(independentRows.map(x=>({wire:JSON.parse(x.review_wire_bytes.toString("utf8"))})));
   assert.equal(independentInventory,planResult.epochInventorySha256);
   assert.equal((await inventoryReader.query("SELECT count(*)::int AS n FROM phase6_private.signed_run_day_index_revision_v39 WHERE run_day_index=$1",[planDay])).rows[0].n,1,
    "planning and every contention hold preserve the exact closed epoch");
  }finally{inventoryReader.release(true)}
  console.log("UV022_I254_T251_REAL_PG16_RESTRICTED_METADATA_SNAPSHOT_AND_EXPIRY_FENCE_NO_DELETE_PASS");
  console.log("UV022_V0097_V0098_RESTRICTED_PUBLISHER_READER_AND_V0108_LOCK_CLOCK_ROLLBACK_PG16_PASS_NO_DELETE");
  const packetInventorySha256=(await row("SELECT encode(sha256(convert_to(COALESCE(jsonb_agg(jsonb_build_array(logical_path,run_day_index,shard_index,kind,content_sha256,reviewed_code_sha,manifest_sha256,rights_sha256,external_review_sha256,to_char(externally_reviewed_at_utc AT TIME ZONE 'UTC','YYYY-MM-DD HH24:MI:SS.US'),to_char(retention_not_after_utc AT TIME ZONE 'UTC','YYYY-MM-DD HH24:MI:SS.US'),to_char(committed_at_utc AT TIME ZONE 'UTC','YYYY-MM-DD HH24:MI:SS.US')) ORDER BY logical_path COLLATE \"C\"),'[]'::jsonb)::text,'UTF8')),'hex') AS sha FROM phase6_private.frozen_native_packet_v39 WHERE run_day_index=$1",[planDay])).sha;
  const restrictedConsumerReview=await reviewProductionP6AdvanceEpochRetirement({writerPool:privateReader.ownerPool,trust:stable,
   revisions:[{pins:stable,publicKeyPem:pem(dayKeys),wire:planWire}],retirementWire,retirementPublicKeyPem,retirementPins});
  assert.equal(restrictedConsumerReview.status,"EPOCH_RETIREMENT_HOLD_NO_DELETE",JSON.stringify(restrictedConsumerReview));
  assert.equal(restrictedConsumerReview.failureStage,"CONSUMER_TABLE_LOCKS");
  assert.equal(restrictedConsumerReview.failureClass,"DATABASE_PRIVILEGE");
  assert.equal(restrictedConsumerReview.databaseWritesPossible,false);
  assert.equal(restrictedConsumerReview.providerCalls,0);
  assert.equal(await n("SELECT count(*) FROM phase6_private.signed_run_day_index_revision_v39 WHERE run_day_index=$1",[planDay]),1);
  assert.equal(await n("SELECT count(*) FROM phase6_private.frozen_native_packet_v39 WHERE run_day_index=$1",[planDay]),1);
  // Disposable historical SQL was installed by postgres, while the existing
  // I254 actor is the non-superuser neondb_owner. First prove no privileges
  // refuses safely, then prove SELECT alone is still insufficient for these
  // SHARE locks under PostgreSQL's LOCK privilege rules. Grants below are
  // confined to this disposable test database, never production ACL changes.
  await q("GRANT SELECT ON clean.phase5_fids_allowed_query_v39,clean.phase5_fids_original_binding_v39,clean.phase5_fids_physical_attempt_v39,clean.phase5_cd_pre_task_v39,clean.phase5_other_rest_reviewed_call_v39,clean.phase5_other_rest_physical_reservation_v39 TO neondb_owner");
  for(const table of ["clean.phase5_fids_allowed_query_v39","clean.phase5_fids_original_binding_v39","clean.phase5_fids_physical_attempt_v39","clean.phase5_cd_pre_task_v39","clean.phase5_other_rest_reviewed_call_v39","clean.phase5_other_rest_physical_reservation_v39"])
   assert.equal(await n("SELECT has_table_privilege('neondb_owner',$1,'SELECT')::int",[table]),1,`local I254 census reader grant: ${table}`);
  const selectOnlyReview=await reviewProductionP6AdvanceEpochRetirement({writerPool:privateReader.ownerPool,trust:stable,
   revisions:[{pins:stable,publicKeyPem:pem(dayKeys),wire:planWire}],retirementWire,retirementPublicKeyPem,retirementPins});
  assert.equal(selectOnlyReview.status,"EPOCH_RETIREMENT_HOLD_NO_DELETE",JSON.stringify(selectOnlyReview));
  assert.equal(selectOnlyReview.failureStage,"CONSUMER_TABLE_LOCKS");
  assert.equal(selectOnlyReview.failureClass,"DATABASE_PRIVILEGE");
  assert.equal(selectOnlyReview.databaseWritesPossible,false);
  assert.equal(selectOnlyReview.providerCalls,0);
  assert.equal(await n("SELECT count(*) FROM phase6_private.signed_run_day_index_revision_v39 WHERE run_day_index=$1",[planDay]),1,
   "SELECT-only cannot authorize SHARE locks or retire the signed index");
  assert.equal(await n("SELECT count(*) FROM phase6_private.frozen_native_packet_v39 WHERE run_day_index=$1",[planDay]),1);
  // PostgreSQL 16 requires table ownership or UPDATE/DELETE/TRUNCATE for
  // explicit SHARE locks. Supply only UPDATE in this isolated positive-path
  // fixture so the test exercises the unchanged atomic locked retirement.
  await q("GRANT UPDATE ON clean.phase5_fids_allowed_query_v39,clean.phase5_fids_original_binding_v39,clean.phase5_fids_physical_attempt_v39,clean.phase5_cd_pre_task_v39,clean.phase5_other_rest_reviewed_call_v39,clean.phase5_other_rest_physical_reservation_v39 TO neondb_owner");
  for(const table of ["clean.phase5_fids_allowed_query_v39","clean.phase5_fids_original_binding_v39","clean.phase5_fids_physical_attempt_v39","clean.phase5_cd_pre_task_v39","clean.phase5_other_rest_reviewed_call_v39","clean.phase5_other_rest_physical_reservation_v39"])
   assert.equal(await n("SELECT has_table_privilege('neondb_owner',$1,'UPDATE')::int",[table]),1,`local I254 SHARE lock privilege: ${table}`);
  const lockedReview=await reviewProductionP6AdvanceEpochRetirement({writerPool:privateReader.ownerPool,trust:stable,
   revisions:[{pins:stable,publicKeyPem:pem(dayKeys),wire:planWire}],retirementWire,retirementPublicKeyPem,retirementPins});
 assert.equal(lockedReview.status,"CLOSED_EPOCH_LOCKED_RECHECK_NO_DELETE",JSON.stringify(lockedReview));
  assert.equal(lockedReview.lockedDatabaseDependencyCensusVerifiedHere,true);
  assert.equal(lockedReview.privatePacketCensus.packetCount,1);
  assert.equal(lockedReview.databaseWrites,0);assert.equal(lockedReview.physicalDeletionAuthorizedHere,false);
  assert.equal(lockedReview.transactionRolledBack,true);assert.equal(lockedReview.locksReleased,true);
  const closureNow=iso((await row("SELECT clock_timestamp() AS now")).now);
  const closureReview={schema:"v39.phase6.closed-index-final-closure.v1",manifestSha256:manifest,runDayIndex:planDay,
   headRevision:1,headSha256:planHeadSha,dependencyClosureEvidenceSha256:H("8"),reviewedAtUtc:closureNow,
   externalDrainEvidenceSha256:H("a"),allAffectedJobsTerminal:true,allConsumersClosed:true,
   packetInventorySha256,packetCount:1,packetAccessNotAfterUtc:accessNotAfterUtc,packetPhysicalNotAfterUtc:physicalNotAfterUtc,
   packetRightsReviewSha256:H("9"),packetEarlyRetirementApproved:true,
   operationId:"P6-ADVANCE-12345678-1234-1234-1234-123456789abc"};
  const finalClosureWire={review:closureReview,signatureBase64:sign(null,
   Buffer.from("HKcode22/ReplitTranvr:PHASE6_CLOSED_INDEX_FINAL_CLOSURE:v1\n"+JSON.stringify(closureReview)),retirementKeys.privateKey).toString("base64")};
  // The existing owner ACL can reach the aggregate receipt insert only if
  // the fixture explicitly grants it. First prove a denied receipt write
  // rolls back both preceding deletes and preserves the signed epoch.
  const receiptPrivilegeHold=await applyProductionP6AdvanceEpochRetirement({writerPool:privateReader.ownerPool,readerPool:retirementReadbackPool,
   trust:stable,revisions:[{pins:stable,publicKeyPem:pem(dayKeys),wire:planWire}],retirementWire,retirementPublicKeyPem,retirementPins:{...retirementPins,expectedPacketRightsReviewSha256:H("9")},finalClosureWire});
  assert.equal(receiptPrivilegeHold.status,"EPOCH_RETIREMENT_HOLD_NO_DELETE",JSON.stringify(receiptPrivilegeHold));
  assert.equal(receiptPrivilegeHold.failureStage,"RETIREMENT_RECEIPT_INSERT");
  assert.equal(receiptPrivilegeHold.failureClass,"DATABASE_PRIVILEGE");
  assert.equal(receiptPrivilegeHold.databaseWritesPossible,false);
  assert.equal(await n("SELECT count(*) FROM phase6_private.signed_run_day_index_revision_v39 WHERE run_day_index=$1",[planDay]),1,
   "receipt denial rolls back the signed index delete");
  assert.equal(await n("SELECT count(*) FROM phase6_private.frozen_native_packet_v39 WHERE run_day_index=$1",[planDay]),1,
   "receipt denial rolls back the packet delete");
  assert.equal(await n("SELECT count(*) FROM phase6_private.signed_run_day_epoch_claim_v39 WHERE run_day_index=$1",[planDay]),1,
   "receipt denial preserves the immutable no-replay claim");
  assert.equal(await n("SELECT count(*) FROM clean.adb_collection_meta WHERE key=$1",["phase6_advance_epoch_retirement:"+closureReview.operationId]),0,
   "receipt denial leaves no aggregate receipt");
  // A fixture-local INSERT privilege exercises the complete positive path.
  // It is revoked after readback and is not a production ACL proposal.
  await q("GRANT INSERT ON clean.adb_collection_meta TO neondb_owner");
  assert.equal(await n("SELECT has_table_privilege('neondb_owner','clean.adb_collection_meta','INSERT')::int"),1);
  const retired=await applyProductionP6AdvanceEpochRetirement({writerPool:privateReader.ownerPool,readerPool:retirementReadbackPool,
   trust:stable,revisions:[{pins:stable,publicKeyPem:pem(dayKeys),wire:planWire}],retirementWire,retirementPublicKeyPem,retirementPins:{...retirementPins,expectedPacketRightsReviewSha256:H("9")},finalClosureWire});
  assert.equal(retired.status,"CLOSED_INDEX_RETIREMENT_COMMITTED_PREDEADLINE_RESTRICTED_ACTOR_UNVERIFIED",JSON.stringify(retired));
  assert.equal(retired.committedAggregateReceiptFound,true);assert.equal(retired.independentConnectionVerified,true);
  assert.equal(retired.independentRestrictedActorVerified,false);assert.equal(retired.claimPreserved,true);
  assert.equal(retired.commitAcknowledged,true);assert.equal(retired.databaseWritesPossible,true);
  assert.equal(retired.indexRevisions,1);assert.equal(retired.packetDeletes,1);assert.equal(retired.providerCalls,0);
  assert.equal(await n("SELECT count(*) FROM phase6_private.signed_run_day_index_revision_v39 WHERE run_day_index=$1",[planDay]),0);
  assert.equal(await n("SELECT count(*) FROM phase6_private.frozen_native_packet_v39 WHERE run_day_index=$1",[planDay]),0);
  assert.equal(await n("SELECT count(*) FROM phase6_private.signed_run_day_epoch_claim_v39 WHERE run_day_index=$1",[planDay]),1);
  await q("REVOKE UPDATE ON clean.phase5_fids_allowed_query_v39,clean.phase5_fids_original_binding_v39,clean.phase5_fids_physical_attempt_v39,clean.phase5_cd_pre_task_v39,clean.phase5_other_rest_reviewed_call_v39,clean.phase5_other_rest_physical_reservation_v39 FROM neondb_owner");
  for(const table of ["clean.phase5_fids_allowed_query_v39","clean.phase5_fids_original_binding_v39","clean.phase5_fids_physical_attempt_v39","clean.phase5_cd_pre_task_v39","clean.phase5_other_rest_reviewed_call_v39","clean.phase5_other_rest_physical_reservation_v39"])
   assert.equal(await n("SELECT has_table_privilege('neondb_owner',$1,'UPDATE')::int",[table]),0,`local I254 SHARE lock grant revoked: ${table}`);
  await q("REVOKE INSERT ON clean.adb_collection_meta FROM neondb_owner");
  assert.equal(await n("SELECT has_table_privilege('neondb_owner','clean.adb_collection_meta','INSERT')::int"),0,
   "local I254 aggregate-receipt grant revoked");
  console.log("UV022_I254_T251_REAL_PG16_LOCKED_DEPENDENCY_CENSUS_ATOMIC_CLOSED_EPOCH_RETIREMENT_SEPARATE_RECEIPT_READBACK_PASS_NO_PRODUCTION_MUTATION");
 const routingIntentSha256=hash(JSON.stringify(["phase6-reviewed-shard-handoff-v39","SOURCE",1,1,route.filePath,route.fileSha256,null,null,route.notBeforeUtc,route.hardLatestUtc]));
 const signedInput={pool:privateReader.pool,trust:stable,runDayIndex:1,indexRevision:1,indexSha256:signedSha,routingIntentSha256,queryDigestSha256:query,scope:{providerContractSha256:provider,rangeEvidenceSha256:range,conditionalProtocolSha256:H("0"),githubRunId:run,maxRangeMinutes:240,limits:{timeoutMs:5000,maxBodyBytes:100000,maxRows:100,sourceAccessSeconds:sp.sourceCustody.sourceAccessSeconds,rightsNotAfterUtc:sp.sourceCustody.rightsNotAfterUtc}}};
 const selected=await readProductionSignedSourceChild(signedInput);
 assert.equal(selected.status,"SIGNED_SOURCE_CHILD_BOUND_NO_GO");assert.equal(selected.revision,1);assert.equal(selected.paidGo,false);
 assert.equal(selected.privateBinding.physicalRequestSha256,query);
 assert.ok(!JSON.stringify(selected).includes(registryPath));
 await assert.rejects(readProductionSignedSourceChild({...signedInput,indexSha256:H("0")}));
 assert.equal(await n("SELECT has_table_privilege($1,'phase6_private.frozen_native_packet_v39','INSERT')::int",["phase6_private_frozen_reader_v39"]),0);
 console.log("UV022_AUTHENTIC_V0094_V0095_V0097_V0098_EXACT_SIGNED_SOURCE_CHILD_NO_PROVIDER");
 const source=selected.privateBinding;
 assert.equal(source.dispatchEndUtc,sp.dispatchEndUtc);
 const dueConfig={pool:sourcePool,manifestSha256:manifest,rightsSha256:rights,releaseSha256:release,providerContractSha256:provider,githubRunId:run,prearmLeadSeconds:60,limit:8,pausedHorizons:[]};
 const due=await readProductionDueSourceCandidates(dueConfig);assert.equal(due.selected,1);
 // A paused horizon is not offered at all (this request is a 24-hour one).
 assert.equal((await readProductionDueSourceCandidates({...dueConfig,pausedHorizons:["T-24h"]})).selected,0);
 // Actual read-only PostgreSQL transaction loses the terminal response;
 // the restricted adapter must discard the connection, not repeat rollback.
 let readRollbackAttempts=0,readReleases=0;
 const lostReadTerminal={connect:async()=>{
  const c=await sourcePool.connect();return {release:x=>{assert.equal(x,true);readReleases++;c.release(x)},query:async(sql,args)=>{
   const r=await c.query(sql,args);if(sql==="ROLLBACK"){readRollbackAttempts++;throw Error("fixture lost read rollback ACK")}return r;
  }};
 }};
 await assert.rejects(readProductionDueSourceCandidates({...dueConfig,pool:lostReadTerminal}),/fixture lost read rollback ACK/);
 assert.equal(readRollbackAttempts,1);assert.equal(readReleases,1);
 // Existing allowed-query order is preserved; the cursor cannot revive a
 // different manifest, expired window or reserved opportunity.
 const paged={...dueConfig,prearmLeadSeconds:7200,limit:1};
 const firstPage=await readProductionDueSourceCandidates(paged);assert.equal(firstPage.privateCandidates[0].queryDigestSha256,query);
 const secondPage=await readProductionDueSourceCandidates({...paged,afterQueryDigest:query});assert.equal(secondPage.privateCandidates[0].queryDigestSha256,noQuery);
 assert.equal((await readProductionDueSourceCandidates({...paged,afterQueryDigest:noQuery})).selected,0);
 assert.equal((await readProductionDueSourceCandidates({...paged,afterQueryDigest:hash("absent cursor")})).privateCandidates[0].queryDigestSha256,query);
 await assert.rejects(readProductionDueSourceCandidates({...paged,afterQueryDigest:"not-a-digest"}),/SOURCE_DUE_SCOPE/);
 assert.equal(await n("SELECT count(*) FROM clean.phase5_fids_physical_attempt_v39"),0);
 console.log("UV022_AUTHENTIC_SOURCE_BOUNDED_DEADLINE_CURSOR_NO_MUTATION_PASS");
 const signedDue=await readProductionSignedSourceBatch({pool:privateReader.pool,trust:stable,runDayIndex:1,scope:signedInput.scope,candidates:due.privateCandidates});
 assert.equal(signedDue.selected,1);assert.equal(signedDue.revision,2);assert.equal(signedDue.privateEntries[0].binding.physicalRequestSha256,query);
 let noProviderCalls=0;
 const deniedConfig={pausedHorizons:[],readerPool:privateReader.pool,sourcePool,trust:stable,scope:signedInput.scope,signal:new AbortController().signal,intervalMs:100,limit:8,parallelism:2,prearmLeadSeconds:60,runtime:{credential:"synthetic-fixture-key",pacingHeadroomSeconds:15,assertCommissioned:async()=>false,prearmAdmission:async()=>false,liveAdmission:async()=>false,recordOutcomeOnce:async()=>{throw Error("forbidden")},requestImpl:()=>{noProviderCalls++;throw Error("forbidden")}}};
 const deniedLane=createProductionSourceLane(deniedConfig);
 const denied=await deniedLane.tick();assert.equal(denied.dueCandidates,1);assert.equal(denied.authenticated,1);assert.equal(denied.outcomes.HOLD_SCOPE_OR_STOP,1);assert.equal(noProviderCalls,0);
 assert.equal(await n("SELECT count(*) FROM clean.phase5_fids_github_prearm_v39"),0);
 assert.equal(await n("SELECT count(*) FROM clean.phase5_fids_physical_attempt_v39"),0);
 console.log("UV022_AUTHENTIC_AUTOMATIC_SOURCE_SELECTION_DENIED_COMMISSION_ZERO_MUTATIONS_PASS");
 {
 const stop=new AbortController();let archiveConnections=0,sourceConnections=0;
 const stoppingSource={connect:async()=>{
  sourceConnections++;const c=await sourcePool.connect();
  return {release:c.release.bind(c),query:async(...args)=>{
   const result=await c.query(...args);
   if(args[0]==="ROLLBACK")stop.abort();
   return result;
  }};
 }};
 const neverReadArchive={connect:async()=>{archiveConnections++;throw Error("cancelled source selection must not open archive")}};
 const lane=createProductionSourceLane({...deniedConfig,signal:stop.signal,sourcePool:stoppingSource,readerPool:neverReadArchive});
 const cancelled=await lane.tick();
 assert.equal(cancelled.status,"COLLECTION_STOPPED");assert.equal(cancelled.processed,0);
 assert.equal(sourceConnections,1);assert.equal(archiveConnections,0);assert.equal(noProviderCalls,0);
 assert.equal(await n("SELECT count(*) FROM clean.phase5_fids_github_prearm_v39"),0);
 assert.equal(await n("SELECT count(*) FROM clean.phase5_fids_physical_attempt_v39"),0);
 console.log("UV022_AUTHENTIC_CANCELLED_SOURCE_SELECTION_NO_ARCHIVE_OR_MUTATION_PASS");
 }
 {
 const pagedLane=createProductionSourceLane({...deniedConfig,limit:1,parallelism:1,prearmLeadSeconds:7200});
 const firstPage=await pagedLane.tick();assert.equal(firstPage.dueCandidates,1);assert.equal(firstPage.authenticated,1);assert.equal(firstPage.outcomes.HOLD_SCOPE_OR_STOP,1);
 const secondPage=await pagedLane.tick();assert.equal(secondPage.dueCandidates,1);assert.equal(secondPage.authenticated,0);
 const exhaustedPage=await pagedLane.tick();assert.equal(exhaustedPage.status,"SOURCE_SCAN_PAGE_EXHAUSTED");assert.equal(exhaustedPage.dueCandidates,0);
 const wrappedPage=await pagedLane.tick();assert.equal(wrappedPage.authenticated,1);assert.equal(wrappedPage.outcomes.HOLD_SCOPE_OR_STOP,1);
 assert.equal(noProviderCalls,0);
 assert.equal(await n("SELECT count(*) FROM clean.phase5_fids_github_prearm_v39"),0);
 assert.equal(await n("SELECT count(*) FROM clean.phase5_fids_physical_attempt_v39"),0);
 console.log("UV022_AUTHENTIC_AUTOMATIC_SOURCE_KNOWN_HOLD_PAGE_PROGRESS_AND_WRAP_PASS");
 }
 {
 // First restricted signed-day reader checkout fails without executing
 // an original. The next normal wake retries the same eligible bounded
 // page; the independent next page still advances after one success.
 let archiveCheckouts=0;
 const transientSignedReader={connect:async()=>{
  if(++archiveCheckouts===1)throw Error("temporary signed SOURCE reader checkout");
  return privateReader.pool.connect();
 }};
 const retryLane=createProductionSourceLane({...deniedConfig,readerPool:transientSignedReader,limit:1,parallelism:1,prearmLeadSeconds:7200});
 const failed=await retryLane.tick();
 assert.equal(failed.dueCandidates,1);assert.equal(failed.authenticated,0);
 assert.equal(failed.unavailableDays,1);assert.equal(failed.processed,0);
 const recovered=await retryLane.tick();
 assert.equal(recovered.dueCandidates,1);assert.equal(recovered.authenticated,1);
 assert.equal(recovered.outcomes.HOLD_SCOPE_OR_STOP,1);
 const nextPage=await retryLane.tick();
 assert.equal(nextPage.dueCandidates,1);assert.equal(nextPage.authenticated,0);
 assert.equal(noProviderCalls,0);
 assert.equal(await n("SELECT count(*) FROM clean.phase5_fids_physical_attempt_v39"),0);
 console.log("UV022_AUTHENTIC_SOURCE_SIGNED_ARCHIVE_OUTAGE_ONE_BOUND_RETRY_PEER_PROGRESS_PASS");
 }
 const prearm=()=>prearmProductionSourceOnce({binding:source,pool:sourcePool,assertCommissioned:async()=>true,liveAdmission:async()=>true});
 // Lose the acknowledgement after an actual committed V0080 prearm.
 // One write, no guessed rollback, exact independent readback only.
 let prearmCommitAttempts=0,postCommitRollbackAttempts=0,prearmWrites=0;
 const lostPrearmAckPool={connect:async()=>{
  const c=await sourcePool.connect();let terminalCommit=false;return {release:x=>c.release(x),query:async(sql,args)=>{
   if(sql.includes("SELECT clean.prearm_phase5_fids_github_query_v39"))prearmWrites++;
   if(sql==="ROLLBACK"&&terminalCommit)postCommitRollbackAttempts++;
   const r=await c.query(sql,args);if(sql==="COMMIT"){terminalCommit=true;prearmCommitAttempts++;throw Error("fixture lost prearm commit ACK")}return r;
  }};
 }};
 const armed=await prearmProductionSourceOnce({binding:source,pool:lostPrearmAckPool,assertCommissioned:async()=>true,liveAdmission:async()=>true});
 assert.equal(armed.prearmVerified,true);assert.equal(armed.writeAttempted,true);assert.equal(armed.providerCalls,0);
 assert.equal(armed.commitAcknowledged,false);assert.equal(prearmWrites,1);assert.equal(prearmCommitAttempts,1);assert.equal(postCommitRollbackAttempts,0);
 const prearmed=new Date(armed.prearmedAtUtc);assert.ok(prearmed.getTime()<cutoff-240000&&prearmed.getTime()<=end-10000);
 const again=await prearm();assert.equal(again.prearmVerified,true);assert.equal(again.writeAttempted,false);assert.equal(await n("SELECT count(*) FROM clean.phase5_fids_github_prearm_v39"),1);
 console.log("UV022_AUTHENTIC_V0080_PREARM_WINDOW_PASS");
 const postFrom=Math.floor((now-7200000)/60000)*60000;
 const pp={...shared,kind:"POST",dispatchEndUtc:iso(postEnd),plannedSourceFromUtc:iso(postFrom),plannedSourceToUtc:iso(postFrom+14400000),fromLocal:local(postFrom),toLocal:local(postFrom+14400000),priceSha256:price,contextSha256:context,categoryBudgetSha256:category};
 pp.physicalRequestSha256=existingPostRequestSha(pp);
 const postKeys=generateKeyPairSync("ed25519"),postPolicy=hash("detached conditional policy"),geometryReview=hash("detached geometry review"),eligibilityReview=hash("independent prior eligibility");
 const postRoute={schema:"v39.phase6.conditional-physical-post-route-projection.v1",manifestSha256:manifest,reviewedProviderContractSha256:provider,requestSha256:pp.physicalRequestSha256,airportIcao:pp.airportIcao,plannedSourceFromUtc:pp.plannedSourceFromUtc,plannedSourceToUtc:pp.plannedSourceToUtc,fromLocal:pp.fromLocal,toLocal:pp.toLocal,airportIanaTimezone:pp.airportIanaTimezone,postDispatchEarliestUtc:pp.dispatchStartUtc,postDispatchHardLatestUtc:pp.dispatchEndUtc};
 const postReview={schema:"v39.phase6.detached-physical-post-review.v1",manifestSha256:manifest,reviewedCodeSha:stable.reviewedCodeSha,requestSha256:pp.physicalRequestSha256,conditionalPolicySha256:postPolicy,reviewedSourceRightsSha256:rights,reviewedProviderPriceSha256:price,reviewedCategoryBudgetSha256:category,detachedGeometryRightsReviewSha256:geometryReview,independentEligibilityReviewSha256:eligibilityReview,reviewerFingerprintSha256:fingerprint(postKeys),reviewedAtUtc:iso(start-120000),sourceAccessNotAfterUtc:iso(start-60000),validUntilUtc:iso(postEnd+600000),routeRetentionNotAfterUtc:iso(postEnd+3600000)};
 const postInput={route:postRoute,wire:{review:postReview,signatureBase64:sign(null,detachedPostReviewPreimage(postReview),postKeys.privateKey).toString("base64")},githubRunId:run};
 const postTrust={pins:{independentDetachedGeometryReviewApproved:true,expectedManifestSha256:manifest,expectedReviewedCodeSha:stable.reviewedCodeSha,expectedConditionalPolicySha256:postPolicy,expectedSourceRightsSha256:rights,expectedProviderPriceSha256:price,expectedCategoryBudgetSha256:category,expectedDetachedGeometryRightsReviewSha256:geometryReview,expectedIndependentEligibilityReviewSha256:eligibilityReview,expectedReviewerFingerprintSha256:fingerprint(postKeys),expectedSourceAccessNotAfterUtc:postReview.sourceAccessNotAfterUtc,policyValidFromUtc:iso(start-180000),policyValidUntilUtc:iso(postEnd+3600000),maximumRouteRetentionNotAfterUtc:iso(postEnd+3600000)},reviewerPublicKeyPem:pem(postKeys),providerContractSha256:provider,limits:{timeoutMs:5000,maxBodyBytes:100000,maxRows:100,maxRangeMinutes:240,rightsNotAfterUtc:iso(now+48*3600000)}};
 pp.contextSha256=hash(JSON.stringify({schema:"v39.phase6.detached-v0083-reviewed-call-context.v1",requestSha256:pp.physicalRequestSha256,detachedReviewSha256:hash(detachedPostReviewPreimage(postReview)),githubRunId:run}));
 assert.equal(inspectDetachedPostReview(postInput,postTrust,iso(now)).originalAccessWindowClosed,true);
 let postCalls=0;
 // Synthetic ID-less service and +15-minute schedule comparator. Its
 // first-T+2h watermark follows the real local POST dispatch but precedes
 // the existing later recovery check. Not actual PRE association evidence.
 // Keep the POST observation BEFORE the fixed T+2h assessment watermark.
 // The real V0100 enrollment fixture takes ~90s; a 2-minute watermark
 // could elapse before the immutable POST original is captured. This is
 // a fixture alignment repair, NOT a change to the scientific watermark.
 const postFirstT=postFrom+180000;
 const postBody=Buffer.from(JSON.stringify({departures:[{number:"SQ999",codeshareStatus:"IsOperator",isCargo:false,isPrivate:false,isCharter:false,departure:{airport:{icao:"WSSS"},scheduledTime:{utc:iso(postFirstT+900000)}},arrival:{airport:{icao:"OMAA"}}}]}));
 // A detached route keeps the same signed study-day identity as its PRE
 // cohort. Both its day-1 index and a separate multi-digit day-30 index are
 // allowed to expire while the independently reviewed route remains live;
 // route lookup must not refresh or reopen either source index.
 const postIndexDay=30,postIndexNow=Date.parse((await row("SELECT clock_timestamp() AS now")).now),postIndexValidUntil=iso(postIndexNow+5000);
 const postIndexEntry=epochEntry(postIndexDay,"detached-post-index");
 assert.match(postIndexEntry.fileSha256,/^[a-f0-9]{64}$/,"synthetic multi-digit day entry needs a SHA-256-shaped fixture digest");
 await putIndex(1,null,[postIndexEntry],{runDayIndex:postIndexDay,reviewedAtUtc:iso(postIndexNow-1000),validUntilUtc:postIndexValidUntil,retentionNotAfterUtc:iso(postIndexNow+3600000)});
 assert.equal((await readProductionSignedDay({pool:privateReader.pool,trust:stable,runDayIndex:postIndexDay})).revision,1);
 const postRouteDay=1;
 // Actual V0106 temporary archive, existing separate reader/publisher roles.
 const routeRef={runDayIndex:postRouteDay,requestSha256:postRoute.requestSha256,githubRunId:run,trust:postTrust};
 const routeArchive={trust:{...stable,expectedPublisherSessionLogin:privateReader.publisherLogin},references:[routeRef]};
 const routeSignal=new AbortController().signal;
 // T467 / S244: exercise the new prospective V0106 supply publisher and
 // independent reader with exact synthetic approved bytes and the existing
 // restricted PG16 DAY_READER / REVIEW_PUBLISHER actors. No production
 // migration, role or provider call is involved.
 {
  const supplyNow=Date.parse((await row("SELECT clock_timestamp() AS now")).now);
  const supplyDispatchStart=supplyNow+5*60000,supplyDispatchEnd=supplyNow+15*60000;
  const supplyWindowStart=supplyNow+60*60000,supplyWindowEnd=supplyWindowStart+60*60000;
  const supplyBinding={...pp,plannedSourceFromUtc:iso(supplyWindowStart),plannedSourceToUtc:iso(supplyWindowEnd),fromLocal:local(supplyWindowStart),toLocal:local(supplyWindowEnd),dispatchStartUtc:iso(supplyDispatchStart),dispatchEndUtc:iso(supplyDispatchEnd)};
  supplyBinding.physicalRequestSha256=existingPostRequestSha(supplyBinding);
  const supplyRoute={schema:"v39.phase6.conditional-physical-post-route-projection.v1",manifestSha256:manifest,reviewedProviderContractSha256:provider,requestSha256:supplyBinding.physicalRequestSha256,airportIcao:supplyBinding.airportIcao,plannedSourceFromUtc:supplyBinding.plannedSourceFromUtc,plannedSourceToUtc:supplyBinding.plannedSourceToUtc,fromLocal:supplyBinding.fromLocal,toLocal:supplyBinding.toLocal,airportIanaTimezone:supplyBinding.airportIanaTimezone,postDispatchEarliestUtc:supplyBinding.dispatchStartUtc,postDispatchHardLatestUtc:supplyBinding.dispatchEndUtc};
  const supplyReviewedAt=iso(supplyNow-1000),supplySourceEnd=iso(supplyNow+3*3600000),supplyValid=iso(supplyNow+4*3600000),supplyRetention=iso(supplyNow+5*3600000),supplyPolicyStart=iso(supplyNow-60000),supplyPolicyEnd=iso(supplyNow+6*3600000),supplyRightsEnd=iso(supplyNow+48*3600000);
  const supplyReview={...postReview,requestSha256:supplyRoute.requestSha256,reviewedAtUtc:supplyReviewedAt,sourceAccessNotAfterUtc:supplySourceEnd,validUntilUtc:supplyValid,routeRetentionNotAfterUtc:supplyRetention};
  const supplyRouteTrust={pins:{independentDetachedGeometryReviewApproved:true,expectedManifestSha256:manifest,expectedReviewedCodeSha:stable.reviewedCodeSha,expectedConditionalPolicySha256:postPolicy,expectedSourceRightsSha256:rights,expectedProviderPriceSha256:price,expectedCategoryBudgetSha256:category,expectedDetachedGeometryRightsReviewSha256:geometryReview,expectedIndependentEligibilityReviewSha256:eligibilityReview,expectedReviewerFingerprintSha256:fingerprint(postKeys),expectedSourceAccessNotAfterUtc:supplySourceEnd,policyValidFromUtc:supplyPolicyStart,policyValidUntilUtc:supplyPolicyEnd,maximumRouteRetentionNotAfterUtc:supplyRetention},reviewerPublicKeyPem:pem(postKeys),providerContractSha256:provider,limits:{timeoutMs:5000,maxBodyBytes:100000,maxRows:100,maxRangeMinutes:240,rightsNotAfterUtc:supplyRightsEnd}};
  const draftItem={schema:"v39.uv022.detached-post-current-run-review.v1",reviewedCodeSha:stable.reviewedCodeSha,manifestSha256:manifest,rightsSha256:rights,runDayIndex:31,route:supplyRoute,wire:{review:supplyReview},routeTrust:supplyRouteTrust,expectedPublisherSessionLogin:privateReader.publisherLogin};
  const draftBytes=Buffer.from(JSON.stringify({schema:"v39.uv022.detached-post-route-draft-inventory.v1",entries:[draftItem]}));
  const postReviewerTrust={independentPostReviewerPinsApproved:true,postReviewerFingerprintSha256:fingerprint(postKeys),postReviewerPublicKeyPem:pem(postKeys)};
  const issued=issueApprovedDetachedPostInventory({draftBytes,expectedDraftSha256:hash(draftBytes),sourceTrust:stable,postReviewerTrust,postReviewerKey:postKeys.privateKey,reviewedCodeSha:stable.reviewedCodeSha,githubRunId:run,observedAtUtc:new Date(supplyNow).toISOString()});
  assert.equal(issued.status,"APPROVED_DRAFT_SIGNED_INVENTORY_VERIFIED_NO_GO");
  assert.equal(issued.providerCalls,0);assert.equal(issued.databaseWrites,0);assert.equal(issued.paidGo,false);
  const supplyWire=JSON.parse(issued.privateInventoryBytes.toString("utf8")).entries[0];
  const supplyTrust={...stable,expectedPublisherSessionLogin:privateReader.publisherLogin};
  const supplyConfig={draftBytes,expectedDraftSha256:hash(draftBytes),trust:supplyTrust,postReviewerTrust,githubRunId:run,readerPool:privateReader.pool,writerPool:privateReader.publisherPool,signal:routeSignal};
  const supplyCompiled=compileDetachedPostSupply({...supplyConfig,prospectiveOnly:true});
  const supplyRef=supplyCompiled.entries[0],supplyKind="DETACHED_POST_PROSPECTIVE_SUPPLY",supplyPath=supplyCompiled.logicalPath(supplyTrust,supplyKind,supplyRef);
  const supplyCount=()=>n("SELECT count(*) FROM phase6_private.frozen_native_packet_v39 WHERE logical_path=$1",[supplyPath]);
  const deniedSupply=await createProductionDetachedPostSupplyPublisher({...supplyConfig,assertCommissioned:async()=>false})(supplyWire);
  assert.equal(deniedSupply.status,"POST_SUPPLY_PUBLISH_HOLD");assert.equal(deniedSupply.providerCalls,0);assert.equal(await supplyCount(),0);
  const publishSupply=createProductionDetachedPostSupplyPublisher({...supplyConfig,assertCommissioned:async()=>true});
  const firstSupply=await publishSupply(supplyWire);
  assert.equal(firstSupply.status,"POST_SUPPLY_COMMITTED_VERIFIED");assert.equal(firstSupply.verified,true);assert.equal(firstSupply.providerCalls,0);assert.equal(await supplyCount(),1);
  const repeatedSupply=await publishSupply(supplyWire);
  assert.equal(repeatedSupply.status,"POST_SUPPLY_ALREADY_VERIFIED");assert.equal(repeatedSupply.verified,true);assert.equal(repeatedSupply.insertAttempted,false);assert.equal(await supplyCount(),1);
  const supplyRead=await createProductionDetachedPostSupplyReader({...supplyConfig,pool:privateReader.pool,signal:routeSignal})();
  assert.equal(supplyRead.status,"POST_SUPPLY_READBACK_VERIFIED_NO_GO");assert.deepEqual([supplyRead.selected,supplyRead.verified,supplyRead.unverified,supplyRead.providerCalls,supplyRead.databaseWrites,supplyRead.paidGo],[1,1,0,0,0,false]);
  assert.deepEqual(JSON.parse(supplyRead.privateInventoryBytes.toString("utf8")).entries,[supplyWire]);
  console.log("UV022_AUTHENTIC_PG16_S244_PROSPECTIVE_SUPPLY_DENY_COMMIT_REPEAT_AND_INDEPENDENT_READBACK_PASS");
 }
 const routePublisherRoles=[],routePublisherGets=[];
 const routePublisher=bindProtectedConditionalBundleRole({
  get:name=>{routePublisherGets.push(name);if(name==="DAY_READER")return privateReader.pool;if(name==="REVIEW_PUBLISHER")return privateReader.publisherPool;throw Error("forbidden detached route role")},
  expectedLogin:name=>name==="DAY_READER"?privateReader.login:name==="REVIEW_PUBLISHER"?privateReader.publisherLogin:undefined,
  commission:async names=>{routePublisherRoles.push([...names]);return names.length===2&&names[0]==="DAY_READER"&&names[1]==="REVIEW_PUBLISHER"}
 },"PUBLISH_DETACHED_POST_ROUTE",{trust:routeArchive.trust,references:routeArchive.references,assertCommissioned:async()=>true},routeSignal);
 const deniedArchive=createProductionDetachedPostRoutePublisher({...routeArchive,readerPool:privateReader.pool,writerPool:privateReader.publisherPool,assertCommissioned:async()=>false,signal:routeSignal});
 assert.equal((await deniedArchive({reference:routeRef,input:postInput})).status,"POST_ROUTE_PUBLISH_HOLD");
 const routeHandoff={reference:{runDayIndex:routeRef.runDayIndex,requestSha256:routeRef.requestSha256,githubRunId:routeRef.githubRunId},input:postInput};
 let routePublisherClosed=0;
 const publishRoute=()=>executeUv022ScientificRoleStep({mode:"PUBLISH_DETACHED_POST_ROUTE",
  port:{run:routePublisher,close:async()=>{routePublisherClosed++}},routePublication:routeHandoff,limit:1,signal:routeSignal});
 const archivedRoute=await publishRoute();
 assert.equal(archivedRoute.status,"POST_ROUTE_COMMITTED_VERIFIED");assert.equal(archivedRoute.verified,true);
 const alreadyArchivedRoute=await publishRoute();
 assert.equal(alreadyArchivedRoute.status,"POST_ROUTE_ALREADY_VERIFIED");assert.equal(alreadyArchivedRoute.verified,true);
 assert.equal(routePublisherClosed,2,"detached route publisher role closes after each independently verified handoff");
 // PostgreSQL stores the exact signed review bytes. Two equivalent
 // JavaScript objects with different insertion order are the same signed
 // request, not different physical routes. Independently read existing
 // custody without a second INSERT or provider call.
 const reversed=x=>Object.fromEntries(Object.entries(x).reverse());
 const reorderedRoutePublication={
  reference:reversed(routeHandoff.reference),
  input:reversed({...postInput,
   route:reversed(postInput.route),
   wire:reversed({...postInput.wire,review:reversed(postInput.wire.review)})})
 };
 const reorderedRouteResult=await executeUv022ScientificRoleStep({
  mode:"PUBLISH_DETACHED_POST_ROUTE",
  port:{run:routePublisher,close:async()=>{routePublisherClosed++}},
  routePublication:reorderedRoutePublication,limit:1,signal:routeSignal
 });
 assert.equal(reorderedRouteResult.status,"POST_ROUTE_ALREADY_VERIFIED");
 assert.equal(reorderedRouteResult.verified,true);
 assert.equal(reorderedRouteResult.insertAttempted,false);
 assert.equal(routePublisherClosed,3);
 console.log("UV022_AUTHENTIC_POST_ROUTE_ORDER_INVARIANT_EXISTING_SIGNED_WIRE_NO_REPLAY_PASS");
 // Real signed V0106 custody: lose ROLLBACK ACK when the route already exists.
 // Reconcile only via the separate reader; one terminal, no second INSERT.
 let existingRouteRollbackCalls=0,existingRouteInsertCalls=0,existingRouteDiscards=0;
 const lostExistingRollbackPool={connect:async()=>{
  const c=await privateReader.publisherPool.connect();
  return {release:discard=>{assert.equal(discard,true);existingRouteDiscards++;c.release(discard)},query:async(sql,args)=>{
   if(/^INSERT INTO phase6_private\\.frozen_native_packet_v39/i.test(sql))existingRouteInsertCalls++;
   const result=await c.query(sql,args);
   if(sql==="ROLLBACK"){existingRouteRollbackCalls++;throw Error("fixture lost known route ROLLBACK ACK")}
   return result;
  }};
 }};
 const checkedExisting=await createProductionDetachedPostRoutePublisher({...routeArchive,
  readerPool:privateReader.pool,writerPool:lostExistingRollbackPool,assertCommissioned:async()=>true,signal:routeSignal})({reference:routeRef,input:postInput});
 assert.equal(checkedExisting.status,"POST_ROUTE_ALREADY_VERIFIED");
 assert.equal(checkedExisting.insertAttempted,false);
 assert.equal(checkedExisting.verified,true);assert.equal(checkedExisting.commitAcknowledged,false);
 assert.deepEqual([existingRouteRollbackCalls,existingRouteInsertCalls,existingRouteDiscards],[1,0,1]);
 console.log("UV022_AUTHENTIC_PG16_EXISTING_POST_ROUTE_LOST_ROLLBACK_ACK_ONE_TERMINAL_NO_REPLAY_PASS");
 assert.deepEqual(routePublisherGets,["DAY_READER","REVIEW_PUBLISHER"]);
 assert.ok(routePublisherRoles.length>0&&routePublisherRoles.every(names=>JSON.stringify(names)==='["DAY_READER","REVIEW_PUBLISHER"]'));
 // Reproduce a lost COMMIT acknowledgement after PostgreSQL has committed
 // the exact signed route. The publisher must verify it through its separate
 // reader, return one reconciled receipt, and never issue a second INSERT.
 // A second signed route must have a DISTINCT *valid derived physical key*,
 // not an arbitrary digest disconnected from its original request geometry.
 const reconciledEndUtc=iso(postEnd-1000);
 const reconciledRequestSha=existingPostRequestSha({...pp,dispatchEndUtc:reconciledEndUtc});
 assert.notEqual(reconciledRequestSha,postRoute.requestSha256);
 const reconciledRoute={...postRoute,postDispatchHardLatestUtc:reconciledEndUtc,requestSha256:reconciledRequestSha},
  reconciledReview={...postReview,requestSha256:reconciledRequestSha},reconciledInput={...postInput,route:reconciledRoute,
   wire:{review:reconciledReview,signatureBase64:sign(null,detachedPostReviewPreimage(reconciledReview),postKeys.privateKey).toString("base64")}},
  reconciledRef={...routeRef,requestSha256:reconciledRequestSha};
 let routeInsertAttempts=0,routeCommitAttempts=0,routeRollbackAfterCommit=0;
 const lostRouteAckPool={connect:async()=>{
  const c=await privateReader.publisherPool.connect();let commitExecuted=false;
  return {release:x=>c.release(x),query:async(sql,args)=>{
   if(/^INSERT INTO phase6_private\.frozen_native_packet_v39/i.test(sql))routeInsertAttempts++;
   if(sql==="ROLLBACK"&&commitExecuted)routeRollbackAfterCommit++;
   const result=await c.query(sql,args);
   if(sql==="COMMIT"){routeCommitAttempts++;commitExecuted=true;throw Error("fixture lost detached route COMMIT ACK")}
   return result;
  }};
 }};
 const lostRoutePort=bindProtectedConditionalBundleRole({
  get:name=>name==="DAY_READER"?privateReader.pool:name==="REVIEW_PUBLISHER"?lostRouteAckPool:undefined,
  expectedLogin:name=>name==="DAY_READER"?privateReader.login:name==="REVIEW_PUBLISHER"?privateReader.publisherLogin:undefined,
  commission:async names=>names.length===2&&names[0]==="DAY_READER"&&names[1]==="REVIEW_PUBLISHER"
 },"PUBLISH_DETACHED_POST_ROUTE",{trust:routeArchive.trust,references:[reconciledRef],assertCommissioned:async()=>true},routeSignal);
 const reconciledPublication={reference:{runDayIndex:reconciledRef.runDayIndex,requestSha256:reconciledRef.requestSha256,githubRunId:reconciledRef.githubRunId},input:reconciledInput};
 const reconciledRouteReceipt=await executeUv022ScientificRoleStep({mode:"PUBLISH_DETACHED_POST_ROUTE",
  port:{run:lostRoutePort,close:async()=>{}},routePublication:reconciledPublication,limit:1,signal:routeSignal});
 assert.equal(reconciledRouteReceipt.status,"POST_ROUTE_RECONCILED_VERIFIED",JSON.stringify(reconciledRouteReceipt));
 assert.equal(reconciledRouteReceipt.verified,true);assert.equal(reconciledRouteReceipt.insertAttempted,true);assert.equal(reconciledRouteReceipt.commitAcknowledged,false);
 assert.equal(routeInsertAttempts,1);assert.equal(routeCommitAttempts,1);assert.equal(routeRollbackAfterCommit,0,
  "unknown COMMIT must discard its session; no subsequent ROLLBACK is permitted");
 let recoveredInsertAttempts=0;
 const recoveredRoutePool={connect:async()=>{
  const c=await privateReader.publisherPool.connect();
  return {release:x=>c.release(x),query:async(sql,args)=>{
   if(/^INSERT INTO phase6_private\.frozen_native_packet_v39/i.test(sql))recoveredInsertAttempts++;
   return c.query(sql,args);
  }};
 }};
 const recoveredRoutePort=bindProtectedConditionalBundleRole({
  get:name=>name==="DAY_READER"?privateReader.pool:name==="REVIEW_PUBLISHER"?recoveredRoutePool:undefined,
  expectedLogin:name=>name==="DAY_READER"?privateReader.login:name==="REVIEW_PUBLISHER"?privateReader.publisherLogin:undefined,
  commission:async names=>names.length===2&&names[0]==="DAY_READER"&&names[1]==="REVIEW_PUBLISHER"
 },"PUBLISH_DETACHED_POST_ROUTE",{trust:routeArchive.trust,references:[reconciledRef],assertCommissioned:async()=>true},routeSignal);
 const reconciledAgain=await executeUv022ScientificRoleStep({mode:"PUBLISH_DETACHED_POST_ROUTE",
  port:{run:recoveredRoutePort,close:async()=>{}},routePublication:reconciledPublication,limit:1,signal:routeSignal});
 assert.equal(reconciledAgain.status,"POST_ROUTE_ALREADY_VERIFIED");assert.equal(reconciledAgain.verified,true);
 assert.equal(recoveredInsertAttempts,0,"recovered route must not repeat its insert");
 console.log("UV022_AUTHENTIC_PG16_DETACHED_ROUTE_LOST_COMMIT_ACK_READBACK_NO_RETRY_PASS");
 const postRouteReadSql=[];
 const postRouteReaderPool={connect:async()=>{
  const c=await privateReader.pool.connect();
  return {release:x=>c.release(x),query:async(sql,args)=>{postRouteReadSql.push(sql);return c.query(sql,args)}};
 }};
 const archiveRead=createProductionDetachedPostRouteReader({...routeArchive,pool:postRouteReaderPool,githubRunId:run});
 const scan=async(reader)=>reader({limit:8,observedAtUtc:(await row("SELECT clock_timestamp() AS at")).at.toISOString(),signal:routeSignal});
 const storedRoutes=await scan(archiveRead);assert.equal(storedRoutes.length,1);assert.deepEqual(storedRoutes[0].input,postInput);
 assert.equal(storedRoutes[0].input.wire.review.sourceAccessNotAfterUtc,postReview.sourceAccessNotAfterUtc);
 assert.ok(Date.parse(storedRoutes[0].input.wire.review.sourceAccessNotAfterUtc)<Date.parse(storedRoutes[0].input.wire.review.validUntilUtc));
 // The shared restricted-role identity snapshot names the signed-day
 // relation in has_table_privilege checks. That is an ACL check, not a read
 // or refresh of the expired source index. The detached route must read its
 // V0106 archive row without selecting from the source-index relation.
 assert.ok(postRouteReadSql.length>0&&postRouteReadSql.some(sql=>/\bFROM phase6_private\.frozen_native_packet_v39\b/i.test(sql)));
 assert.ok(postRouteReadSql.every(sql=>!/\b(?:FROM|JOIN) phase6_private\.signed_run_day_index_revision_v39\b/i.test(sql)));
 let postIndexExpired=false;
 for(let i=0;i<500;i++){
  const at=Date.parse((await row("SELECT clock_timestamp() AS now")).now);
  if(at>Date.parse(postIndexValidUntil)){postIndexExpired=true;break;}
  await sleep(20);
 }
 assert.equal(postIndexExpired,true,"fixture DB clock must pass the original index review expiry");
 assert.equal((await readProductionSignedDay({pool:privateReader.pool,trust:stable,runDayIndex:postIndexDay})).status,"SIGNED_DAY_REVIEW_EXPIRED_NO_REPLAY");
 const routeAfterIndexExpiry=await scan(archiveRead);
 assert.equal(routeAfterIndexExpiry.length,1);assert.deepEqual(routeAfterIndexExpiry[0].input,postInput);
 assert.equal((await scan(createProductionDetachedPostRouteReader({...routeArchive,pool:privateReader.pool,githubRunId:"987654321"}))).length,0);
 // Exercise the exact installed read-only route archive with a bounded
 // two-reference cursor, not a mock return value. A failed or cancelled
 // snapshot must not silently consume the first independently signed route.
 const missingRouteRef={...routeRef,requestSha256:hash("fixture absent detached route")};
 const cursorCfg={...routeArchive,references:[routeRef,missingRouteRef],mode:"RECOVER"};
 let failRouteCheckout=true;
 const transientRouteReader=createProductionDetachedPostRouteReader({...cursorCfg,pool:{connect:async()=>{
  if(failRouteCheckout){failRouteCheckout=false;throw Error("fixture route checkout unavailable")}
  return privateReader.pool.connect();
 }}});
 const scanOne=async(reader,signal=routeSignal)=>reader({limit:1,observedAtUtc:(await row("SELECT clock_timestamp() AS at")).at.toISOString(),signal});
 await assert.rejects(()=>scanOne(transientRouteReader),/fixture route checkout unavailable/);
 assert.deepEqual((await scanOne(transientRouteReader)).map(x=>x.input),[postInput]);
 assert.equal((await scanOne(transientRouteReader)).length,0);
 const cancelledRouteScan=new AbortController();
 let cancelRouteRead=true;
 const cancelledRouteReader=createProductionDetachedPostRouteReader({...cursorCfg,pool:{connect:async()=>{
  const c=await privateReader.pool.connect();
  return {release:x=>c.release(x),query:async(sql,params)=>{
   const result=await c.query(sql,params);
   if(sql==="ROLLBACK"&&cancelRouteRead){cancelRouteRead=false;cancelledRouteScan.abort()}
   return result;
  }};
 }}});
 assert.deepEqual(await scanOne(cancelledRouteReader,cancelledRouteScan.signal),[]);
 assert.deepEqual((await scanOne(cancelledRouteReader)).map(x=>x.input),[postInput]);
 assert.equal((await scanOne(cancelledRouteReader)).length,0);
 console.log("UV022_AUTHENTIC_V0106_DETACHED_ROUTE_CURSOR_RETAINS_FAILED_OR_CANCELLED_PAGE_PASS");
 console.log("UV022_AUTHENTIC_V0106_DETACHED_ROUTE_PUBLICATION_AND_DISCOVERY_NO_PROVIDER_PASS");
 const postRuntime={input:postInput,trust:postTrust,reviewPool:postReviewPool,reservePool:postPool,sourcePool,credential:"fixture-only",assertCommissioned:async()=>true,liveAdmission:async()=>true,recordOutcomeOnce:async()=>{throw Error("unexpected non-200")},signal:new AbortController().signal,requestImpl:(_url,_opts,callback)=>{const req=new EventEmitter();req.destroy=()=>{};req.end=()=>{postCalls++;const response=Readable.from([postBody]);response.statusCode=200;response.headers={};callback(response)};return req;}};
 const {detachedPostCustodyCensusSignature}=await import("../scripts/uv022-post-custody-census.mjs");
 const {readProductionDetachedPostCustodyCensus}=await import("../server/collection/production.mjs");
 const {scientificReaderInstallSql}=await import("../scripts/uv022-owner-scientific-readers.mjs");
 // LOCAL fixture-only simulate the existing predecessor's non-superuser owner.
 const predecessor="clean.read_phase5_detached_reservation_proof_v39(text,text,text,text,text,text,text,text,timestamptz,timestamptz)";
 await q("GRANT CREATE ON SCHEMA clean TO neondb_owner");
 await q("ALTER FUNCTION "+predecessor+" OWNER TO neondb_owner");
 await q("GRANT SELECT ON clean.phase5_other_rest_reviewed_call_v39,clean.phase5_other_rest_physical_reservation_v39 TO neondb_owner");
 const censusInstaller=new pg.Client({...config,user:"neondb_owner",password});
 await censusInstaller.connect();
 try{
  await censusInstaller.query(scientificReaderInstallSql("post"));
  assert.equal(await n("SELECT has_function_privilege($1,$2,'EXECUTE')::int",[roleSource,detachedPostCustodyCensusSignature]),1);
  assert.equal(await n("SELECT has_function_privilege($1,$2,'EXECUTE')::int",[loginSource,detachedPostCustodyCensusSignature]),0);
  await assert.rejects(censusInstaller.query(scientificReaderInstallSql("post")),/EXISTING_OWNER_OR_ABSENT_FUNCTION_REQUIRED/);
  await censusInstaller.query("ROLLBACK");
 }finally{await censusInstaller.end()}
 await q("ALTER FUNCTION "+predecessor+" OWNER TO postgres");
 await q("REVOKE CREATE ON SCHEMA clean FROM neondb_owner");
 console.log("UV022_AUTHENTIC_OWNER_CENSUS_INSTALL_EXACT_ACTOR_AND_REINSTALL_REFUSED_PASS");
 const census=()=>readProductionDetachedPostCustodyCensus({input:{...postInput,githubRunId:"99999999999"},trust:postTrust,sourcePool,assertCommissioned:async()=>true,signal:postRuntime.signal});
 assert.equal((await census()).status,"POST_CENSUS_NO_REVIEWED_LEDGER_ROW");
 await assert.rejects(()=>runProductionDetachedPostChild({...postRuntime,input:{...postInput,wire:{...postInput.wire,signatureBase64:Buffer.alloc(64).toString("base64")}}}),/DETACHED_REVIEW_SIGNATURE/);
 assert.equal(postCalls,0);

 const insertRaw=(count,age)=>q("INSERT INTO clean.fids_query_response(population_query_id,source_airport_icao,query_direction,service_window_start_utc,service_window_end_utc,from_local,to_local,airport_iana_timezone,fids_retrieval_utc,raw_persisted_at_utc,available_at,response_hash,raw_payload,provider_api_version,fids_protocol_version,openapi_sha256) SELECT gen_random_uuid(),'WSSS','Departure',$1,$2,$3,$4,'Asia/Singapore',$5,$5,$5,encode(sha256(convert_to(g::text||($5::timestamptz)::text,'UTF8')),'hex'),'{\"departures\":[]}'::jsonb,'1.15.4','v39',$6 FROM generate_series(1,$7::int) g",[sp.plannedSourceFromUtc,sp.plannedSourceToUtc,sp.fromLocal,sp.toLocal,iso(now-age),provider,count]);
 await insertRaw(257,25*3600000);await insertRaw(1,1000);
 const post=bind(pp);
 // Only test-fixture callbacks. Actual production readiness must come
 // from the commissioned protected custody/authorization adapters.
 const port=(p,pool)=>createProductionReservationPort({binding:p,pool,custodyReady:async()=>true,liveAdmission:async()=>true});
 assert.equal((await port(source,sourcePool).reserveOriginalOnce(query)).status,"HOLD_OVERDUE_RETENTION");
 const heldPost=await runProductionDetachedPostChild(postRuntime);assert.equal(heldPost.status,"HOLD_OVERDUE_RETENTION");assert.equal(postCalls,0);
 {const z=await census();assert.equal(z.status,"POST_CENSUS_REVIEW_BOUND_UNRESERVED_NO_REPLAY");assert.equal(z.privateOriginalRunId,run);assert.equal(Object.keys(z).includes("privateOriginalRunId"),false);}
 assert.equal(await n("SELECT count(*) FROM clean.phase5_other_rest_reviewed_call_v39 WHERE request_sha256=$1",[pp.physicalRequestSha256]),1);
 assert.equal(await n("SELECT count(*) FROM clean.phase5_fids_physical_attempt_v39"),0);
 assert.equal(await n("SELECT count(*) FROM clean.phase5_other_rest_physical_reservation_v39"),0);
 assert.equal(await n("SELECT physically_reserved_units FROM clean.phase5_fids_cycle_budget_v39"),0);
 const retention=createProductionRetentionTick({lane:"primary",writer,reader,assertCommissioned:async()=>true,limit:32,maxBatches:8});
 const {privateRetentionAfterVerifiedPrimary}=await import("../server/collection/worker.mjs");
 const backlog=await retention();
 assert.equal(backlog.status,"RETENTION_REMAINS");assert.equal(backlog.removed,256);assert.equal(backlog.dueCount,1);
 // These deliberately unbound historical raw fixtures exercise cleanup,
 // not the stronger all-bound continuation proof. The authentic catalog
 // must refuse private mutation on this partially drained inventory.
 const unbound=await n("SELECT count(*) FROM clean.fids_query_response r LEFT JOIN clean.phase5_fids_original_binding_v39 b USING(population_query_id) WHERE r.raw_payload IS NOT NULL AND b.population_query_id IS NULL");
 assert.equal(unbound,2);
 assert.equal(privateRetentionAfterVerifiedPrimary(backlog),false);
 assert.equal(privateRetentionAfterVerifiedPrimary({...backlog}),false);
 assert.equal(await n("SELECT count(*) FROM clean.fids_query_response WHERE raw_payload IS NOT NULL"),2);
 const cleaned=await retention();assert.equal(cleaned.status,"NO_DUE_WORK");assert.equal(cleaned.removed,1);assert.equal(cleaned.initialHardOverdue,1);assert.equal(cleaned.hardOverdue,0);assert.equal(cleaned.deadlineEvidenceHold,true);
 assert.equal(await n("SELECT count(*) FROM clean.fids_query_response WHERE raw_payload IS NOT NULL"),1);
 assert.equal(await n("SELECT count(*) FROM clean.retention_tombstone WHERE surface='primary' AND source_table='clean.fids_query_response'"),257);
 console.log("UV022_AUTHENTIC_V0107_BOUNDED_BACKLOG_UNBOUND_REFUSAL_AND_FRESH_CLEANUP_PASS");
 // Provider-shaped synthetic entity: actual one-use transport path but
 // no socket or provider call. Preserve all in-window rows including
 // ambiguous duplicates and independently scoped conditional appearances.
 const departure=(id,number,offset,extra={})=>({...(id===null?{}:{id}),number,codeshareStatus:"IsOperator",departure:{airport:{icao:"WSSS"},scheduledTime:{utc:iso(service+offset)}},arrival:{airport:{icao:"OMAA"}},...extra});
 const core={isCargo:false,isPrivate:false,isCharter:false};
 const body=Buffer.from(JSON.stringify({departures:[departure("native1","SQ 123",0,{...core,status:"Expected"}),departure("same","SQ 456",120000,core),departure("same","SQ 457",180000,core),departure(null,"SQ 789",0),departure("marketing","SQ 888",300000,{codeshareStatus:"IsCodeshared"}),departure("outside","SQ 999",14400000,core)]}));
 let requests=0;
 const requestImpl=(_url,_opts,callback)=>{const req=new EventEmitter();req.destroy=()=>{};req.end=()=>{requests++;const response=Readable.from([body]);response.statusCode=200;response.headers={};callback(response);};return req;};
 const child={binding:source,pool:sourcePool,credential:"fixture-only",assertCommissioned:async()=>true,prearmAdmission:async()=>true,liveAdmission:async()=>true,recordOutcomeOnce:async()=>{throw Error("unexpected non-200")},requestImpl,maxResponseAndPersistSeconds:120,pacingHeadroomSeconds:5,signal:new AbortController().signal};
 const {binding:unusedBinding,maxResponseAndPersistSeconds:unusedDuration,...runtime}=child;
 // Actual restricted protected child, authentic V0104/V0130 and exact
 // stored signed route; fixture HTTP only. Revoked AUTH is not a request.
 const rolePorts={get:n=>({SOURCE_WRITE:sourcePool,HTTP_RECEIPT_READER:outcomeReader,DAY_READER:privateReader.pool})[n],expectedLogin:n=>n==="DAY_READER"?stable.expectedReaderSessionLogin:loginSource,commission:async names=>{assert.deepEqual(names,["SOURCE_WRITE","DAY_READER","HTTP_RECEIPT_READER"]);return true}};
 const runProtected=()=>runProtectedStoredSourceChild({ports:rolePorts,reader:signedInput,credential:runtime.credential,pacingHeadroomSeconds:5,signal:runtime.signal,requestImpl:runtime.requestImpl});
 await q("UPDATE clean.adb_phase6_authorization SET enabled=false WHERE singleton_key");
 const deniedLive=await runProtected();assert.equal(deniedLive.status,"HOLD_SCOPE_OR_STOP");assert.equal(requests,0);
 assert.equal(await n("SELECT count(*) FROM clean.phase5_fids_physical_attempt_v39"),0);
 await q("UPDATE clean.adb_phase6_authorization SET enabled=true WHERE singleton_key");
 const result=await runProtected();
 assert.equal(result.status,"ORIGINAL_BOUND_ENROLLMENT_PENDING");assert.equal(result.memberCount,5);assert.equal(result.originalVerified,true);assert.equal(result.scientificPreVerified,false);
 const proof=await readProductionSourceOriginal({binding:source,pool:sourcePool});
 assert.equal(proof.originalSha256,hash(body));assert.equal(proof.memberCount,5);
 assert.equal(await n("SELECT count(*) FROM clean.phase5_fids_original_binding_v39"),1);
 assert.equal(await n("SELECT count(*) FROM clean.population_research_membership"),5);
 assert.equal(await n("SELECT count(*) FROM clean.flight_population m JOIN clean.fids_query_response q USING(population_query_id) WHERE m.available_at=q.available_at"),5);
 assert.equal(await n("SELECT has_table_privilege($1,'clean.population_research_membership','INSERT')::int",[roleSource]),0);
 assert.equal(await n("SELECT count(*) FROM clean.flight_population WHERE canonical_flight_instance_id LIKE 'leg:p5v1:%'"),1);
 assert.equal(await n("SELECT count(*) FROM clean.flight_population WHERE canonical_flight_instance_id LIKE 'leg:g5a:%'"),1);
 // Exact adopted identity preimage (not merely a successful prefix).
 const expectedConditionalId="leg:g5a:"+hash(JSON.stringify({protocol:"G5A_CONDITIONAL_IDLESS_OPERATOR_V2",frozenStudyStartUtc:iso(service),carrier:"SQ",flightNumber:"789",origin:"WSSS",destination:"OMAA"}));
 assert.equal((await row("SELECT canonical_flight_instance_id id FROM clean.flight_population WHERE flight_number='SQ789'")).id,expectedConditionalId);
 assert.equal(await n("SELECT count(*) FROM clean.flight_population WHERE codeshare_resolution_status='phase5_duplicate_provider_record_ambiguous'"),2);
 assert.equal((await runProductionSourceChild(child)).status,"HOLD_NO_REPLAY");assert.equal(requests,1);

 // Fresh distinct synthetic original, not a replay or time-compressed
 // scientific label. Exact V0079/V0080/V0082 and V0083/V0129 are real.
 // Wait for the distinct preplanned window in this disposable fixture only.
 const noClock=(await row("SELECT clock_timestamp() AS at")).at.getTime();
 if(noClock<noStart)await sleep(noStart-noClock+50);
 const noSource=bind(noSp);
 const noPrearm=await prearmProductionSourceOnce({binding:noSource,pool:sourcePool,assertCommissioned:async()=>true,liveAdmission:async()=>true});assert.equal(noPrearm.prearmVerified,true);
 let noCalls=0;
 const stub=(status,callback)=>{const req=new EventEmitter();req.destroy=()=>{};req.end=()=>{noCalls++;const response=Readable.from([]);response.statusCode=status;response.headers={};callback(response)};return req;};
 const noPort=createProductionSourcePort({binding:noSource,pool:sourcePool,credential:"fixture-only",assertCommissioned:async()=>true,liveAdmission:async()=>true,recordOutcomeOnce:sourceSink,requestImpl:(_url,_opts,callback)=>stub(204,callback)});
 const noReceipt=await collectOriginalOnce(noQuery,noPort);
 assert.equal(noReceipt.status,"PROVIDER_NO_CONTENT");assert.equal(noReceipt.outcomeAcknowledged,true);assert.equal(noReceipt.originalVerified,false);
 assert.equal((await readProductionHttpOutcome({kind:"SOURCE",readerPool:outcomeReader,reservationSha256:noSource.token,requestSha256:noQuery})).httpStatus,204);
 assert.equal(await n("SELECT count(*) FROM clean.phase5_fids_original_binding_v39"),1);
 assert.equal((await collectOriginalOnce(noQuery,noPort)).status,"HOLD_NO_REPLAY");assert.equal(noCalls,1);

// Actual installed V0091/V0100/V0112/V0114 functions, exact owner catalog
 // body digests, two independent source-bound members (native/conditional).
 // All packets and trust are explicit synthetic fixture values only.
 const candidates=(await q("SELECT canonical_flight_instance_id AS flight,dep_scheduled_utc AS t FROM clean.flight_population WHERE canonical_flight_instance_id IS NOT NULL ORDER BY canonical_flight_instance_id")).rows;
 assert.equal(candidates.length,2);
 const trust={manifestSha256:manifest,rightsSha256:rights,approvedCodeSha:"9".repeat(40),conditionalPreScope:{protocolSha256:H("0")}};
 const reviewed=structuredClone(fixturePolicy);
 reviewed.dispositions=reviewed.dispositions.map(d=>d.disposition==="LONG_TERM_RIGHTS_REQUIRED"?{...d,disposition:"PURPOSE_BOUND_REFERENCE_LANE"}:d);
 reviewed.review={...reviewed.review,manifestSha256:manifest,rightsSha256:rights,dispositionsSha256:researchDigest(reviewed.dispositions)};
 const reviewSha256=researchDigest(reviewed.review),policy=loadPacketBPolicy(reviewed,reviewSha256);
 const fieldKeys=generateKeyPairSync("ed25519");
 const fieldProofTrust={policy:reviewed,policySha256:reviewSha256,reviewerPublicKeyPem:pem(fieldKeys),reviewerFingerprintSha256:fingerprint(fieldKeys)};
 const entries=candidates.map(c=>{
  const conditional=c.flight.startsWith("leg:g5a:");
  const packet={schema:conditional?"v39.phase5.github-conditional-t24-pre-witness-reviewed.v1":"v39.phase5.github-native-t24-pre-witness-reviewed.v1",reviewedCodeSha:trust.approvedCodeSha,...(conditional?{reviewedConditionalProtocolSha256:H("0")}:{ }),witnessReview:{syntheticFixtureOnly:true},prePermit:{manifestSha256:manifest,queryDigestSha256:query,flightInstanceId:c.flight,horizon:"T-24h",selectedTNativeUtc:c.t.toISOString(),expectedSourcePopulationQueryId:proof.originalId,expectedSourceResponseSha256:proof.responseHash,expectedReviewedSourceRightsSha256:rights,maxPopulationStalenessSeconds:86400,runDayIndex:1,independentlyReviewedNativeTEvidenceSha256:H("a"),identityEvidenceTier:conditional?"CONDITIONAL_QUERY_FILTERED_SERVICE":"PROVIDER_NATIVE_OPERATING_LEG",slot:"HUB",airportIcao:"WSSS",expectedGithubSourceRunId:run,expectedReviewedReleaseSha256:release,expectedProviderContractSha256:provider,expectedEarlyDrawSha256:draw,reviewedFrameSha256:frame,reviewedConfigSha256:cfg,independentlyReviewedOperatingLegEvidenceSha256:H("f"),independentlyReviewedRunAndRetentionEvidenceSha256:H("e"),frozenBuilderSha256:H("d"),builderFrozenAtUtc:iso(now-60000),selectedTConfig:{milestone:"departure.scheduledTime.utc",version:"fixture",artifactHash:H("c"),semanticsEvidenceSha256:H("a"),verifiedProviderNativeSchedule:true},expectedRestrictedPreWriterRole:"phase5_fids_pre_writer_prod_20261107",...(conditional?{reviewedProtocolAmendmentSha256:H("0"),reviewedStableServiceKeySha256:c.flight.slice("leg:g5a:".length),expectedOperatorFlightNumber:"SQ789",expectedDestinationIcao:"OMAA",externalConditionalScheduleSourceAndUseReviewed:true,requireProspectiveConditionalSourceMarker:true}:{externalNativeTPhysicalLegAndSourceUseReviewed:true})}};
  const p=packet.prePermit;
  packet.witnessReview={expectedWitnessOnlyRole:"phase5_fids_t24_witness_prod_20261107",flightInstanceId:p.flightInstanceId,sourcePopulationQueryId:p.expectedSourcePopulationQueryId,expectedSourceResponseSha256:p.expectedSourceResponseSha256,expectedSourceQueryDigestSha256:p.queryDigestSha256,expectedFrameSha256:p.reviewedFrameSha256,expectedConfigSha256:p.reviewedConfigSha256,selectedTNativeUtc:p.selectedTNativeUtc,expectedT24CutoffUtc:iso(c.t.getTime()-86400000),expectedSelectedTVersion:p.selectedTConfig.milestone+":"+p.selectedTConfig.version+":"+p.selectedTConfig.artifactHash,...(conditional?{reviewedConditionalProtocolSha256:p.reviewedProtocolAmendmentSha256}:{})};
  // Synthetic independent signature over the existing historical wire.
  // Only actual selected source reference fields need separate proof.
  const fields=[["origin_icao","WSSS"],["destination_icao",conditional?"KJFK":"OMAA"]].map(([field,value])=>({field,selectedFeatureSha256:selectedPreFeatureDigest({featureName:field,value,source:"AERODATABOX_FIDS",sourceVersion:proof.responseHash,informationAvailableAt:new Date(proof.availableAtUtc)}),independentEvidenceSha256:hash("synthetic separate evidence "+field)}));
  const payload=Buffer.from(JSON.stringify({schema:"v39.phase7.separate-pre-field-proof.v1",manifestSha256:manifest,rightsSha256:rights,policySha256:reviewSha256,permitSha256:researchDigest(packet.prePermit),issuedAtUtc:proof.availableAtUtc,validUntilUtc:iso(c.t.getTime()-86400000),fields}));
  // Only the negative-control conditional member has an inline proof.
  // The genuine native fixture uses the later independently published
  // V0106 proof; its original registered permit stays byte-identical.
  if(conditional)packet.phase7FieldProof={payloadBase64:payload.toString("base64"),signatureBase64:sign(null,payload,fieldKeys.privateKey).toString("base64")};
  const bytes=Buffer.from(JSON.stringify(packet));return {bytes,packetSha256:hash(bytes)};
 });
 const fixtureDigests=new Set(entries.map(e=>e.packetSha256));
 const enrollmentConfig={pool:prepare,scope:trust,limit:2,signal:new AbortController().signal,readReviewedEntries:async()=>entries,assertCommissioned:async()=>true,authenticatePacket:async e=>fixtureDigests.has(e.packetSha256)};
 const enrollment=createProductionEnrollmentTick(enrollmentConfig);
 const enrolled=await enrollment();assert.equal(enrolled.newlyRegistered,2);assert.equal(enrolled.scientificPreVerified,false);
 const cached=await enrollment();assert.equal(cached.acknowledgedInCurrentScan,2);assert.equal(cached.processed,0);
 const reconciled=await createProductionEnrollmentTick(enrollmentConfig)();assert.equal(reconciled.alreadyRegistered,2);assert.equal(reconciled.newlyRegistered,0);
 console.log("UV022_AUTHENTIC_V0100_AUTOMATIC_PREPARE_AND_RESTART_RECONCILIATION_PASS");
 assert.equal(await n("SELECT count(*) FROM clean.phase5_cd_pre_task_v39"),2);
 assert.equal(await n("SELECT count(*) FROM clean.flight_snapshots"),0);

 // This is a fresh adapter after a long fixture wait. Its elapsed window
 // must be refused without another reservation; no replay is still enforced.
 assert.ok(["HOLD_NO_REPLAY","OUTSIDE_ORIGINAL_WINDOW"].includes((await port(source,sourcePool).reserveOriginalOnce(query)).status));
 // Acquisition has no settlement dependency, even with the old PRE gone.
 const detachedSourceSelects=[];
 const detachedSourcePool={connect:async()=>{
  const c=await sourcePool.connect();
  return {release:x=>c.release(x),query:async(sql,args)=>{
   // Capture only the reservation-bound original query. The later member
   // verification query contains a nested parent-clock lookup against the
   // same response table, but it is keyed by population_query_id instead.
   if(/^\s*SELECT\b/i.test(sql)&&/\bFROM\s+clean\.fids_query_response\b/i.test(sql)&&/raw_payload->>'phase5PostReservationSha256'\s*=\s*\$1/i.test(sql))detachedSourceSelects.push({sql,args});
   return c.query(sql,args);
  }};
 }};
 const automaticPost=createProductionDetachedPostLane({...postRuntime,sourcePool:detachedSourcePool,githubRunId:run,intervalMs:100,limit:8,parallelism:1,readReviewedRoutes:archiveRead});
 const acquired=await automaticPost.tick();
 assert.equal(acquired.captured,1,JSON.stringify(acquired));assert.equal(acquired.processed,1);
 assert.equal(acquired.outcomes.DETACHED_POST_ORIGINAL_VERIFIED_SETTLEMENT_REQUIRED,1);assert.equal(postCalls,1);
 assert.equal(acquired.http200Observed,1,"one real POST HTTP 200 response, not a synthetic custody count");
 assert.equal(acquired.unacknowledgedOutcomes,0);
 assert.deepEqual(acquired.non200HttpStatusCounts,{});
 assert.ok(detachedSourceSelects.length>=2);
 const detachedPostReservation=await row("SELECT reservation_sha256 FROM clean.phase5_other_rest_physical_reservation_v39 WHERE request_sha256=$1",[postRoute.requestSha256]);
 assert.match(detachedPostReservation.reservation_sha256,/^[a-f0-9]{64}$/);
 assert.notEqual(detachedPostReservation.reservation_sha256,postRoute.requestSha256);
 for(const observed of detachedSourceSelects){
  assert.match(observed.sql,/raw_payload->>'phase5PostReservationSha256'=\$1/);
  // The source lookup is keyed by the actual immutable V0083 reservation
  // token carried in the original envelope, not by the route request digest.
  assert.equal(observed.args[0],detachedPostReservation.reservation_sha256);
 }
 {const z=await census();assert.equal(z.status,"POST_CENSUS_RESERVED_NO_REPLAY");assert.equal(z.privateOriginalRunId,run);assert.equal(z.paidGo,false);assert.equal(postCalls,1);}
 const captured=await reconcileProductionDetachedPostCapture({input:postInput,trust:postTrust,sourcePool});
 assert.equal(captured.status,"DETACHED_POST_ORIGINAL_RECOVERED_READONLY");assert.equal(captured.originalVerified,true);assert.equal(captured.originalPreRead,false);assert.equal(captured.memberCount,1);assert.equal(postCalls,1);
 const newOriginal=await readProductionDetachedPostCapture({sourcePool,capture:captured});
 assert.equal(newOriginal.privateOriginal.originalSha256,hash(postBody));assert.equal(newOriginal.settlementVerified,false);
 assert.equal(await n("SELECT count(*) FROM clean.flight_population WHERE population_query_id=$1 AND batch_id=$2",[newOriginal.privateOriginal.originalId,newOriginal.privateOriginal.reservationSha256]),1);
 assert.equal(await n("SELECT count(*) FROM clean.phase5_fids_original_binding_v39 WHERE population_query_id=$1",[newOriginal.privateOriginal.originalId]),0);
 assert.equal((await runProductionDetachedPostChild(postRuntime)).status,"HOLD_NO_REPLAY");assert.equal(postCalls,1);
 console.log("UV022_AUTHENTIC_V0129_DETACHED_POST_AFTER_OLD_SOURCE_EXPIRY_RESTRICTED_CAPTURE_AND_READBACK_PASS");

 assert.equal(await n("SELECT count(*) FROM clean.phase5_fids_physical_attempt_v39"),2);
 assert.equal(await n("SELECT count(*) FROM clean.phase5_other_rest_physical_reservation_v39"),1);
 // Two SOURCE reservations (including the observed 204) and one POST.
 // A non-200 does not refund an irreversible reservation.
 assert.equal(await n("SELECT sum(charged_reserved_units) FROM clean.phase5_fids_physical_attempt_v39"),4);
 assert.equal(await n("SELECT sum(approved_api_units) FROM clean.phase5_other_rest_physical_reservation_v39"),2);
 assert.equal(await n("SELECT sum(physically_reserved_units) FROM clean.phase5_fids_utc_rest_category_budget_v39 WHERE category='FIDS_BASE_UNITS'"),4);
 assert.equal(await n("SELECT sum(physically_reserved_units) FROM clean.phase5_fids_utc_rest_category_budget_v39 WHERE category='OUTCOME_REST_UNIT_BUDGET'"),2);
 assert.equal(await n("SELECT sum(physically_reserved_units) FROM clean.phase5_fids_utc_rest_category_budget_v39"),6);
 assert.equal(await n("SELECT physically_reserved_units FROM clean.phase5_fids_cycle_budget_v39"),4);

 // Actual same-transaction Stage14 + Packet B storage contract. The
 // synthetic reviewed policy resolves every selected field disposition;
 // this does NOT assert production rights or certify runtime actors.
 const limits=fields=>JSON.stringify(Object.fromEntries(fields.map(x=>[x.name,x.bucketCount])));
 await q("INSERT INTO phase7_private.pre_preservation_policy_v39(manifest_sha256,contract_sha256,profile_sha256,rights_sha256,policy_review_sha256,valid_from_utc,valid_until_utc,feature_dictionary_sha256,contract_version,feature_bucket_limits,label_bucket_limits,mapping_hours,research_expiry_utc) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10::jsonb,$11::jsonb,$12,$13)",[manifest,reviewed.review.contractSha256,reviewed.review.profileSha256,rights,reviewSha256,iso(now-60000),iso(now+86400000),reviewed.contract.featureDictionarySha256,reviewed.contract.version,limits(reviewed.contract.features),limits(reviewed.contract.labels),reviewed.review.mappingHours,reviewed.review.researchExpiryUtc]);
 // Wait only until the existing real V0087 due window opens in LOCAL CI.
 // No clock modification, seeded lease, or changed database guard.
 const untilDue=Math.max(cutoff-170000,postEnd+100,postFirstT+7200000+1000)-(await row("SELECT clock_timestamp() AS t")).t.getTime();
 if(untilDue>0){assert.ok(untilDue<=210000);await sleep(untilDue);}
 // A new worker has only the retained, independently signed route. No
 // in-memory capture token, old PRE bytes, credential or transport.
 const recoveryRoutes=await scan(createProductionDetachedPostRouteReader({...routeArchive,pool:privateReader.pool,mode:"RECOVER"}));
 assert.equal(recoveryRoutes.length,1);assert.deepEqual(recoveryRoutes[0].input,postInput);
 // I276/T273: the signed archive remains independently readable after the
 // dispatch hard latest. Its acquisition worker, not its reader, counts
 // expired opportunities and refuses a second paid reservation.
 const expiredSignedRoute=await scan(archiveRead);
 assert.equal(expiredSignedRoute.length,1);
 assert.deepEqual(expiredSignedRoute[0].input,postInput);
 assert.equal(expiredSignedRoute.unverifiedRoutes,0);
 // A route can expire between selection and a child's fresh DB clock.
 // This is a known no-write hold, not uncertain mutation or a replay.
 const elapsedPost=await runProductionDetachedPostChild(postRuntime);
 assert.equal(elapsedPost.status,"OUTSIDE_ORIGINAL_WINDOW");assert.equal(postCalls,1);
 assert.equal(await n("SELECT count(*) FROM clean.phase5_other_rest_physical_reservation_v39"),1);
 let restartCheckouts=0;
 const countedRestartPool={connect:async()=>{restartCheckouts++;return sourcePool.connect()}};
 const restart=await reconcileProductionDetachedPostCapture({...recoveryRoutes[0],sourcePool:countedRestartPool});
 assert.equal(restartCheckouts,2);
 console.log("UV022_AUTHENTIC_DETACHED_RESTART_TWO_RESTRICTED_CHECKOUTS_PASS");
 assert.equal(restart.status,"DETACHED_POST_ORIGINAL_RECOVERED_READONLY");assert.equal(restart.dispatchWindowClosed,true);
 assert.equal(restart.providerCalls,0);assert.equal(restart.databaseWrites,0);assert.equal(restart.labelQualified,false);
 const originalForDraft=await readProductionDetachedPostCapture({sourcePool,capture:restart});
 assert.equal(originalForDraft.privateOriginal.originalSha256,hash(postBody));
 assert.ok(Date.parse(originalForDraft.privateOriginal.availableAtUtc)<=postFirstT+7200000,"POST original must be available before fixed assessment watermark");
 // The detached capture must feed the real provider-shaped compiler, not
 // a fabricated outcome. These association candidates are synthetic and
 // deliberately never independently approved or persisted.
 const postFrameSha=hash(JSON.stringify({opportunityId:postRoute.requestSha256,manifestSha256:manifest,contractSha256:provider,airportIcao:"WSSS",fromLocal:postRoute.fromLocal,toLocal:postRoute.toLocal,direction:"Departure",filters:{withCancelled:true,withCodeshared:true,withCargo:false,withPrivate:false,withLocation:false,withLeg:true},dispatchStartMs:Date.parse(postRoute.postDispatchEarliestUtc),dispatchEndMs:Date.parse(postRoute.postDispatchHardLatestUtc),timeoutMs:postTrust.limits.timeoutMs,maxBodyBytes:postTrust.limits.maxBodyBytes,maxRows:postTrust.limits.maxRows}));
 const draftMember={packetId:"12345678-1234-4234-9234-123456789abc",horizon:"T-6h",identityReviewed:true,rightsReviewed:true,conditionalScopeReviewed:true,latestAsOfReviewed:true,manifestSha256:manifest,postFrameSha256:postFrameSha,originIcao:"WSSS",destinationIcao:"OMAA",flightNumber:"SQ999",providerRecordKey:null,preOpportunityId:query,preOriginalSha256:proof.originalSha256,firstScheduledDepartureMs:postFirstT,asOfScheduledDepartureMs:postFirstT,preAvailableMs:postFirstT-21600000-120000,preVerifiedMs:postFirstT-21600000-1000,associationExpiryMs:now+3600000};
 const draftConfig={sourcePool,capture:restart,members:[draftMember],assertCommissioned:async()=>true,signal:routeSignal};
 assert.equal((await readProductionDetachedPostDrafts({...draftConfig,assertCommissioned:async()=>false})).status,"DETACHED_POST_DRAFT_HOLD");
 let draftCommission=0;
 assert.equal((await readProductionDetachedPostDrafts({...draftConfig,assertCommissioned:async()=>{throw Error("temporary commissioning")}})).status,"DETACHED_POST_DRAFT_HOLD");
 assert.equal((await readProductionDetachedPostDrafts({...draftConfig,assertCommissioned:async()=>{if(++draftCommission===2)throw Error("temporary commissioning after read");return true}})).status,"DETACHED_POST_DRAFT_HOLD");
 assert.equal(draftCommission,2);assert.equal(postCalls,1);
 await assert.rejects(()=>readProductionDetachedPostDrafts({...draftConfig,capture:{...restart}}),/DETACHED_POST_DRAFT_SCOPE/);
 const drafted=await readProductionDetachedPostDrafts(draftConfig);
 assert.equal(drafted.drafted,1,JSON.stringify({status:drafted.status,draftStatuses:drafted.privateDrafts?.map(x=>x.status),originalAvailableAt:originalForDraft.privateOriginal.availableAtUtc,assessmentWatermarkUtc:iso(postFirstT+7200000),draftObservedAt:drafted.observedAtUtc}));assert.equal(drafted.privateDrafts[0].privateDeltaMs,900000);assert.equal(drafted.privateDrafts[0].outcomeDraft.value,1);
 assert.equal(drafted.associationVerified,false);assert.equal(drafted.labelQualified,false);assert.equal(drafted.databaseWrites,0);assert.equal(drafted.physicalGateOutVerified,false);
 assert.equal(Object.hasOwn(JSON.parse(JSON.stringify(drafted)),"privateDrafts"),false);
 assert.equal((await readProductionDetachedPostDrafts({...draftConfig,members:[{...draftMember,postFrameSha256:hash("foreign frame")}]})).drafted,0);
 assert.equal((await readProductionDetachedPostDrafts({...draftConfig,members:[{...draftMember,associationExpiryMs:postFirstT}]})).drafted,0);
 // W075: fresh restart + draft uses the same verified original read, not a third checkout.
 const draftRestartConfig={...recoveryRoutes[0],sourcePool:countedRestartPool,draftMembers:[draftMember],assertCommissioned:async()=>true,signal:routeSignal};
 restartCheckouts=0;
 const directDraft=await reconcileProductionDetachedPostCapture(draftRestartConfig);
 assert.equal(restartCheckouts,2);assert.deepEqual(directDraft.privateDrafts,drafted.privateDrafts);
 assert.equal(directDraft.labelQualified,false);assert.equal(directDraft.databaseWrites,0);
 assert.equal(Object.hasOwn(JSON.parse(JSON.stringify(directDraft)),"privateDrafts"),false);
 restartCheckouts=0;
 assert.equal((await reconcileProductionDetachedPostCapture({...draftRestartConfig,assertCommissioned:async()=>false})).status,"DETACHED_POST_DRAFT_HOLD");assert.equal(restartCheckouts,0);
 assert.equal((await reconcileProductionDetachedPostCapture({...draftRestartConfig,assertCommissioned:async()=>{throw Error("temporary preflight outage")}})).status,"DETACHED_POST_DRAFT_HOLD");assert.equal(restartCheckouts,0);
 let checks=0;
 assert.equal((await reconcileProductionDetachedPostCapture({...draftRestartConfig,assertCommissioned:async()=>++checks<2})).status,"DETACHED_POST_DRAFT_HOLD");assert.equal(restartCheckouts,1);
 restartCheckouts=0;checks=0;
 assert.equal((await reconcileProductionDetachedPostCapture({...draftRestartConfig,assertCommissioned:async()=>{if(++checks===2)throw Error("temporary mid-read outage");return true}})).status,"DETACHED_POST_DRAFT_HOLD");assert.equal(restartCheckouts,1);
 restartCheckouts=0;checks=0;
 assert.equal((await reconcileProductionDetachedPostCapture({...draftRestartConfig,assertCommissioned:async()=>++checks<3})).status,"DETACHED_POST_DRAFT_HOLD");assert.equal(restartCheckouts,2);
 const mixedDraft=await reconcileProductionDetachedPostCapture({...draftRestartConfig,draftMembers:[draftMember,{...draftMember,packetId:"12345678-1234-4234-9234-123456789abd",postFrameSha256:hash("foreign frame")}]});assert.equal(mixedDraft.drafted,1);
 console.log("UV022_AUTHENTIC_RESTART_AND_DRAFT_TWO_CHECKOUTS_NO_QUALIFICATION_PASS");
 assert.equal(postCalls,1);
 console.log("UV022_AUTHENTIC_DETACHED_CAPTURE_TO_PRIVATE_CONDITIONAL_DRAFT_NO_QUALIFICATION_PASS");
 const independentRecovery=createProductionDetachedPostRecoveryLane({sourcePool,readReviewedRoutes:createProductionDetachedPostRouteReader({...routeArchive,pool:privateReader.pool,mode:"RECOVER"}),assertCommissioned:async()=>true,signal:routeSignal,intervalMs:100,limit:8});
 const recoveredTick=await independentRecovery.tick();assert.equal(recoveredTick.recoveredCaptures,1);assert.equal(recoveredTick.providerCalls,0);assert.equal(recoveredTick.databaseWrites,0);assert.equal(recoveredTick.outcomes.DETACHED_POST_ORIGINAL_RECOVERED_READONLY,1);
 assert.equal((await independentRecovery.tick()).processed,0);assert.equal(postCalls,1);
 const wrongReview={...postReview,independentEligibilityReviewSha256:hash("different independent context")};
 const wrongInput={...postInput,wire:{review:wrongReview,signatureBase64:sign(null,detachedPostReviewPreimage(wrongReview),postKeys.privateKey).toString("base64")}};
 const wrongTrust={...postTrust,pins:{...postTrust.pins,expectedIndependentEligibilityReviewSha256:wrongReview.independentEligibilityReviewSha256}};
 assert.equal((await reconcileProductionDetachedPostCapture({input:wrongInput,trust:wrongTrust,sourcePool})).status,"DETACHED_RESTART_RESERVATION_UNVERIFIED_NO_REPLAY");
 // A missing/foreign readback is local. The same real supervisor must
 // continue scanning and recover an independently valid subsequent route.
 const recoveryControl=new AbortController(),recoveryReports=[];let recoveryScans=0;
 const continued=createProductionDetachedPostRecoveryLane({sourcePool,signal:recoveryControl.signal,intervalMs:100,limit:8,assertCommissioned:async()=>true,readReviewedRoutes:async()=>++recoveryScans===1?[{input:wrongInput,trust:wrongTrust}]:[{input:postInput,trust:postTrust}]});
 const continuedResult=await runLaneLoop({...continued,signal:recoveryControl.signal,wait:async()=>{},report:v=>{recoveryReports.push(v);if(recoveryReports.length===2)recoveryControl.abort()}});
 assert.equal(continuedResult.status,"LANE_STOPPED");assert.equal(recoveryReports.length,2);
 assert.equal(recoveryReports[0].status,"POST_RECOVERY_PARTIAL_READBACK");assert.equal(recoveryReports[0].unverified,1);
 assert.equal(recoveryReports[0].outcomes.DETACHED_RESTART_RESERVATION_UNVERIFIED_NO_REPLAY,1);
 assert.equal(recoveryReports[1].recoveredCaptures,1);assert.equal(postCalls,1);
 assert.ok(recoveryReports.every(v=>v.providerCalls===0&&v.databaseWrites===0));
 console.log("UV022_AUTHENTIC_READONLY_POST_RECOVERY_CONTINUES_AFTER_MISSING_PEER_PASS");
 await assert.rejects(reconcileProductionDetachedPostCapture({input:{...postInput,wire:{...postInput.wire,signatureBase64:Buffer.alloc(64).toString("base64")}},trust:postTrust,sourcePool}),/DETACHED_REVIEW_SIGNATURE/);
 assert.equal(postCalls,1);assert.equal(await n("SELECT count(*) FROM clean.phase5_other_rest_physical_reservation_v39"),1);
 console.log("UV022_AUTHENTIC_DETACHED_RESTART_AFTER_DISPATCH_CLOSED_EXACT_CONTEXT_NO_PROVIDER_PASS");
 const owner="uv022-ci-stage14",preRole="phase5_fids_pre_writer_prod_20261107",preLogin="phase5_p30_pre_login_20261107",p7Role="phase7_pre_reader_prod20261120",p7Login="phase7_pre_reader_uv022_fixture";
 // Local fixture grants reproduce the existing PRE and Phase7 reader roles.
 // No direct queue DML, private association link read or paid capability.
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
 function scopedPool(role,login){
  const pool=new pg.Pool({...config,user:login,password,max:2});pools.push(pool);
  return {connect:async()=>{const c=await pool.connect();try{await c.query("SET ROLE "+role);return c;}catch(e){c.release(true);throw e;}}};
 }
 const preBase=scopedPool(preRole,preLogin),fragmentReader=scopedPool(p7Role,p7Login);
 // Fixture-only historical retained T6 row. Actual POST route, reservation,
 // raw bytes and normalized population already exist in local PG16.
 // Deliberately NOT a scientific same-leg association or a label.
 {
 const retainedScope={...packetScope("T-6h",1),manifestSha256:manifest,rightsSha256:rights};
 const candidate=buildCanonicalPreFragment(policy,retainedScope,[packetEvidence(retainedScope,"provider_revised_departure_utc",retainedScope.selectedNativeTUtc,"AERODATABOX_FIDS")]);
 const v=candidate.packet.rows[0];
 const ref={rowId:v.releaseRowId,groupId:draftMember.packetId,packetSha256:candidate.packetSha256,horizon:"T-6h"};
 await q("INSERT INTO phase7_private.pre_fragment_v39(row_id,group_id,horizon,cohort_bucket,split,contract_sha256,profile_sha256,research_expiry_utc,packet_sha256,packet_bytes) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)",[ref.rowId,ref.groupId,ref.horizon,v.cohortBucket,v.split,reviewed.review.contractSha256,reviewed.review.profileSha256,reviewed.contract.researchExpiryUtc,ref.packetSha256,Buffer.from(candidate.bytes)]);
 const beforeBundles=await n("SELECT count(*) FROM phase7_private.derived_release_bundle_v39");
 const roles=[],readEvidence=bindProtectedConditionalBundleRole({get:name=>{roles.push(name);return name==="FRAGMENT_READER"?fragmentReader:sourcePool},commission:async()=>true,expectedLogin:()=>p7Login},"READ_ASSOCIATION_EVIDENCE",{policy,routeTrust:postTrust,assertCommissioned:async()=>true},routeSignal);
 const entry={reference:ref,member:draftMember},missingGroup="12345678-1234-4234-9234-123456789abf";
 const joined=await readEvidence({input:postInput,entries:[entry,{reference:{...ref,rowId:"12345678-1234-4234-9234-123456789abe",groupId:missingGroup},member:{...draftMember,packetId:missingGroup}}]});
 assert.equal(joined.evidenceReady,1);assert.equal(joined.missing,1);assert.equal(joined.labelQualified,false);assert.equal(joined.associationVerified,false);assert.equal(joined.originalPreRead,false);
 assert.equal(joined.privateEvidence[0].fragment.packetSha256,ref.packetSha256);assert.equal(joined.privateEvidence[0].postOriginal.originalSha256,hash(postBody));assert.equal(joined.privateEvidence[0].draft.outcomeDraft.value,1);
 assert.equal(Object.hasOwn(JSON.parse(JSON.stringify(joined)),"privateEvidence"),false);
 // Prospective synthetic independent authority, never a production approval.
 // Actual retained row and actual POST bytes came from real PG16 above.
 const preKey=generateKeyPairSync("ed25519"),postKey=generateKeyPairSync("ed25519");
 const detachedPolicy={schema:"v39.phase6.detached-conditional-association-policy.v1",manifestSha256:manifest,rightsSha256:rights,packetBReviewSha256:reviewSha256,conditionalPolicySha256:postReview.conditionalPolicySha256,reviewedCodeSha:stable.reviewedCodeSha,preReviewerFingerprintSha256:fingerprint(preKey),postReviewerFingerprintSha256:fingerprint(postKey),effectiveUtc:iso(draftMember.preAvailableMs-60000),validUntilUtc:iso(now+7200000),associationRightsReviewSha256:hash("synthetic detached reference purpose"),projectionAccessNotAfterUtc:iso(now+7200000),maximumProjectionSeconds:86400,approvedDetachedConditionalAssociation:true,sourceMappingPersisted:false,physicalGateOutApproved:false};
 const policyBytes=Buffer.from(JSON.stringify(detachedPolicy)),associationTrust={policyBytes,expectedPolicySha256:hash(policyBytes),preReviewerPublicKeyPem:pem(preKey),postReviewerPublicKeyPem:pem(postKey),forbiddenSignerFingerprints:[stable.dayReviewerFingerprintSha256,stable.queryReviewerFingerprintSha256,postTrust.pins.expectedReviewerFingerprintSha256]};
 const authority=createDetachedSettlementAuthority({...associationTrust,packetPolicy:policy});
 const attestation={schema:"v39.phase6.detached-conditional-pre-association.v1",policySha256:associationTrust.expectedPolicySha256,runDayIndex:1,reference:ref,memberSha256:detachedPreMemberDigest(draftMember),preCommitReceiptSha256:hash("fixture actual commit attestation"),preReceiptSha256:hash("fixture pre receipt"),sourceFreezeReviewSha256:hash("fixture source freeze"),missingT24ReviewSha256:hash("fixture missing T24"),preTaskVerifiedAtUtc:iso(draftMember.preVerifiedMs),originalSourceExpiresAtUtc:iso(draftMember.preVerifiedMs+500),reviewedAtUtc:iso(draftMember.preVerifiedMs),validUntilUtc:iso(draftMember.associationExpiryMs)};
 const preBytes=Buffer.from(JSON.stringify(attestation)),preWire={payloadBase64:preBytes.toString("base64"),signatureBase64:sign(null,Buffer.concat([Buffer.from("HKcode22/ReplitTranvr:DETACHED_CONDITIONAL_PRE_ASSOCIATION:v1\n"),preBytes]),preKey.privateKey).toString("base64")};
 assert.ok(Date.parse(attestation.originalSourceExpiresAtUtc)<Date.parse(joined.observedAtUtc));
 assert.throws(()=>authority.issue({evidence:{...joined},reference:ref,preWire,postSigningKey:postKey.privateKey}),/ACTUAL_DETACHED_ASSOCIATION_EVIDENCE_REQUIRED/);
 const {postFrameSha256:oldFrame,...preProjection}=draftMember;
 assert.equal(detachedPreMemberDigest(preProjection),detachedPreMemberDigest(draftMember));
 assert.notEqual(detachedPreMemberDigest({...preProjection,flightNumber:"SQ998"}),detachedPreMemberDigest(draftMember));
 assert.throws(()=>authority.issuePre({evidence:{privateEvidence:{}},preSigningKey:preKey.privateKey}),/ACTUAL_SCOPED_READBACK_REQUIRED/);
 assert.throws(()=>authority.issue({evidence:joined,reference:ref,preWire:{...preWire,signatureBase64:Buffer.alloc(64).toString("base64")},postSigningKey:postKey.privateKey}),/SIGNATURE/);
 const approved=authority.issue({evidence:joined,reference:ref,preWire,postSigningKey:postKey.privateKey});
 assert.equal(approved.durableCommitVerified,false);assert.equal(approved.physicalGateOutVerified,false);
 const approvalRef=approved.privateReference;
 assert.equal(approvalRef.runDayIndex,routeRef.runDayIndex,"detached settlement route must match the signed PRE cohort day");
 const archiveTrust={...stable,expectedPublisherSessionLogin:privateReader.publisherLogin};
 const archiveCfg={trust:archiveTrust,packetPolicy:policy,associationTrust,assertCommissioned:async()=>true,signal:routeSignal};
 const publishPre=createProductionDetachedPreAttestationPublisher({...archiveCfg,writerPool:privateReader.publisherPool,readerPool:privateReader.pool});
 const privatePre={reference:approvalRef,member:preProjection,wire:preWire};
 await assert.rejects(()=>publishPre({...privatePre,member:{...preProjection,flightNumber:"SQ998"}}),/PRE_BINDING/);
 // S201: a PRE receipt states its coverage. This one is a complete single-member scope.
const preIssuerResult=Object.defineProperty({status:"DETACHED_PRE_ATTESTATION_BATCH_NO_GO",selected:1,issued:1,unverified:0,providerCalls:0,databaseWrites:0,coverageComplete:true,heldShards:0},
  "privateWires",{value:Object.freeze([privatePre]),enumerable:false});
 let prePublisherClosed=0;
 const publishedPre=await executeUv022ScientificRoleStep({mode:"PUBLISH_DETACHED_PRE_ATTESTATION",
  issuerReceipt:preIssuerResult,port:{run:publishPre,close:async()=>{prePublisherClosed++}},limit:4,signal:routeSignal});
 assert.equal(prePublisherClosed,1,"protected PRE publisher role exits after its own verified handoff");
 assert.equal(publishedPre.status,"PRE_ATTESTATION_PUBLISHED_VERIFIED");
 assert.equal(publishedPre.published,1);assert.equal(publishedPre.insertAttempts,1);
 assert.equal(publishedPre.physicalGateOutVerified,false);
 assert.equal((await publishPre(privatePre)).status,"DETACHED_PRE_ATTESTATION_ALREADY_VERIFIED");
 // Real immutable V0106 archive presence, with exact opaque reference
 // binding: a same-path foreign packet is not absence or verified.
 const prePresence=createProductionDetachedPreAttestationPresenceReader({...archiveCfg,pool:privateReader.pool});
 const presenceAt=(await row("SELECT clock_timestamp() AS t")).t.getTime();
 assert.equal(await prePresence(approvalRef,presenceAt),"VERIFIED");
 assert.equal(await prePresence({...approvalRef,reference:{...approvalRef.reference,packetSha256:hash("foreign PRE packet")}},presenceAt),"UNVERIFIED");
 assert.equal(await prePresence({...approvalRef,reference:{...approvalRef.reference,groupId:"12345678-1234-4234-9234-123456789012"}},presenceAt),"ABSENT");
 const cancelledPresence=new AbortController();cancelledPresence.abort();
 let cancelledPresenceReads=0;
 const stoppedPresence=createProductionDetachedPreAttestationPresenceReader({...archiveCfg,signal:cancelledPresence.signal,pool:{connect:async()=>{cancelledPresenceReads++;throw Error("must not open")}}});
 assert.equal(await stoppedPresence(approvalRef,presenceAt),"UNVERIFIED");assert.equal(cancelledPresenceReads,0);
 let presenceCheckouts=0;
 const batchPresence=createProductionDetachedPreAttestationPresenceBatchReader({...archiveCfg,pool:{connect:async()=>{presenceCheckouts++;return privateReader.pool.connect()}}});
 const absentRef={...approvalRef,reference:{...approvalRef.reference,groupId:"12345678-1234-4234-9234-123456789012"}},foreignRef={...approvalRef,reference:{...approvalRef.reference,packetSha256:hash("foreign PRE packet")}};
 const digestRef=researchDigest;
 let present=await batchPresence([approvalRef,absentRef].map(ref=>({ref,scopedAt:presenceAt})));
 assert.equal(present.get(digestRef(approvalRef)),"VERIFIED");assert.equal(present.get(digestRef(absentRef)),"ABSENT");assert.equal(presenceCheckouts,1);
 present=await batchPresence([approvalRef,foreignRef,absentRef].map(ref=>({ref,scopedAt:presenceAt})));
 assert.equal(present.get(digestRef(approvalRef)),"UNVERIFIED");assert.equal(present.get(digestRef(foreignRef)),"UNVERIFIED");assert.equal(present.get(digestRef(absentRef)),"ABSENT");assert.equal(presenceCheckouts,2);
 await assert.rejects(()=>batchPresence(Array.from({length:5},()=>({ref:approvalRef,scopedAt:presenceAt}))),/DETACHED_PRE_PRESENCE_BATCH_SCOPE/);
 console.log("UV022_AUTHENTIC_PRE_ATTESTATION_PRESENCE_VERIFIED_CONFLICT_ABSENT_PASS");
 console.log("UV022_AUTHENTIC_PRE_ATTESTATION_BATCH_PRESENCE_ONE_CHECKOUT_PEER_ISOLATION_PASS");
 const sweepCfg={...archiveCfg,readerPool:privateReader.pool,sourcePool,fragmentReader,fragmentReaderLogin:p7Login,routeReferences:[...routeArchive.references,{...routeArchive.references[0],runDayIndex:2,requestSha256:hash("unavailable other-day route")}],postSigningKey:postKey.privateKey,limit:8};
 // Read-only commissioning and archive failures cannot kill the same
 // independent protected reviewer. Retry its next ordinary wake, not a
 // provider request or mutation. Continue with actual V0106 readback.
 let commissioningChecks=0,reviewConnections=0;
 const transientReader={connect:async()=>{
  if([1,3].includes(++reviewConnections))throw Error("fixture temporary archive unavailable");
  return privateReader.pool.connect();
 }};
 const recoverReviewSweep=createStoredProductionDetachedSettlementSweep({...sweepCfg,readerPool:transientReader,assertCommissioned:async()=>{
  if(++commissioningChecks===1)throw Error("fixture temporary commissioning unavailable");
  return true;
 }});
 const heldReview=await recoverReviewSweep();
 assert.equal(heldReview.status,"DETACHED_POST_SWEEP_HOLD");assert.equal(heldReview.issued,0);assert.equal(reviewConnections,0);
 const unavailableReview=await recoverReviewSweep();
 assert.equal(unavailableReview.status,"DETACHED_POST_SWEEP_SELECTION_UNAVAILABLE");assert.equal(unavailableReview.issued,0);
 assert.equal(unavailableReview.providerCalls,0);assert.equal(unavailableReview.databaseWrites,0);
 // The second failure occurs AFTER the successful page read, during
 // exact archive presence verification. Its still-live first member
 // must be evaluated on the very next ordinary wake, not skipped.
 const unavailablePresence=await recoverReviewSweep();
 assert.equal(unavailablePresence.status,"DETACHED_POST_SWEEP_SELECTION_UNAVAILABLE");
 assert.equal(unavailablePresence.selected,1);assert.equal(unavailablePresence.issued,0);
 assert.equal(unavailablePresence.unverified,1,"a selected member survives archive presence failure");
 assert.equal(unavailablePresence.unverifiedStages.notEvaluated,1);
 // Actual restricted page read followed by revoked owner admission: no
 // subsequent route, fragment or original read and no signed handoff.
 let selectionConnections=0,sourceReadConnections=0,fragmentReadConnections=0,allowAfterPage=true;
 const stopAfterPagePool={connect:async()=>{selectionConnections++;const c=await privateReader.pool.connect();return {
  query:(...args)=>c.query(...args),release:discard=>{allowAfterPage=false;return c.release(discard)}
 }}};
 const heldAfterPage=await createStoredProductionDetachedSettlementSweep({...sweepCfg,readerPool:stopAfterPagePool,
  sourcePool:{connect:async()=>{sourceReadConnections++;throw Error("unexpected original access")}},
  fragmentReader:{connect:async()=>{fragmentReadConnections++;throw Error("unexpected fragment access")}},
  assertCommissioned:async()=>allowAfterPage})();
 assert.equal(heldAfterPage.status,"DETACHED_POST_SWEEP_HOLD");
 assert.equal(heldAfterPage.selected,1);assert.equal(heldAfterPage.issued,0);assert.equal(heldAfterPage.unverified,1);
 assert.equal(heldAfterPage.unverifiedStages.notEvaluated,1);assert.equal(heldAfterPage.privateWires.length,0);
 assert.equal(selectionConnections,1);assert.equal(sourceReadConnections+fragmentReadConnections,0);
 console.log("UV022_AUTHENTIC_POST_SWEEP_SELECTION_REVOKED_ACCOUNTING_PASS");
 let postIssuerClosed=0;
 const reviewedBatch=await executeUv022ScientificRoleStep({mode:"ISSUE_DETACHED_SETTLEMENT_SWEEP",
  port:{run:recoverReviewSweep,close:async()=>{postIssuerClosed++}},limit:8,signal:routeSignal});
 assert.equal(postIssuerClosed,1,"independent POST issuer closes its own restricted role process");
 assert.equal(reviewedBatch.issued,1,JSON.stringify({status:reviewedBatch.status,selected:reviewedBatch.selected,
  unverified:reviewedBatch.unverified,alreadyVerified:reviewedBatch.alreadyVerified,notDue:reviewedBatch.notDue,
  privateWireCount:reviewedBatch.privateWires?.length,unverifiedStages:reviewedBatch.unverifiedStages}));
 assert.equal(Object.values(reviewedBatch.unverifiedStages).reduce((a,b)=>a+b,0),reviewedBatch.unverified,
  "fixed stage counters account for every unverified member without exposing private evidence");
 assert.equal(reviewedBatch.providerCalls,0);assert.equal(reviewedBatch.databaseWrites,0);
 assert.equal(Object.hasOwn(JSON.parse(JSON.stringify(reviewedBatch)),"privateWires"),false);
 const signed=reviewedBatch.privateWires[0].wire;
 const actualApproval=authority.verifySettlement(approvalRef,signed,(await row("SELECT clock_timestamp() AS t")).t.getTime());
 const publishApproval=createProductionDetachedSettlementPublisher({...archiveCfg,writerPool:privateReader.publisherPool,readerPool:privateReader.pool});
 let postPublisherClosed=0;
 const publishedReview=await executeUv022ScientificRoleStep({mode:"PUBLISH_DETACHED_SETTLEMENT",
  issuerReceipt:reviewedBatch,port:{run:publishApproval,close:async()=>{postPublisherClosed++}},limit:8,signal:routeSignal});
 assert.equal(postPublisherClosed,1,"independent POST publisher closes after immutable readback");
 assert.equal(publishedReview.status,"POST_REVIEW_PUBLISHED_VERIFIED");
 assert.equal(publishedReview.published,1);
 assert.equal(publishedReview.insertAttempts,1);
 assert.equal(publishedReview.providerCalls,0);
 assert.equal(publishedReview.physicalGateOutVerified,false);
 // The immutable publisher now reads the previously committed proof rather
 // than issuing another INSERT, even when a later protected wake arrives.
 assert.equal((await publishApproval({reference:approvalRef,wire:signed})).status,"DETACHED_SETTLEMENT_REVIEW_ALREADY_VERIFIED");
 const existingApproval=await createStoredProductionDetachedSettlementSweep(sweepCfg)();
 assert.equal(existingApproval.issued,0);assert.equal(existingApproval.alreadyVerified,1);assert.equal(existingApproval.unverified,0);
 // One malformed immutable signed peer must not become NO_DUE_WORK or hide
 // a separately verified PRE-attestation. The fixture clone has valid SQL
 // metadata but a mismatched path-to-signature binding; no original is read.
 const prePrefix="data-collection/phase5/frozen/p7review_"+hash("HKcode22/ReplitTranvr:DETACHED_PRE_ASSOCIATION:v1").slice(0,16);
 const attestationRow=await row("SELECT logical_path FROM phase6_private.frozen_native_packet_v39 WHERE kind='PHASE7_SIGNED_REVIEW' AND logical_path LIKE $1 LIMIT 1",[prePrefix+"%"]);
 assert.ok(attestationRow?.logical_path?.endsWith(".json"));
 const last=attestationRow.logical_path.slice(-6,-5);
 const corruptedPath=attestationRow.logical_path.slice(0,-6)+(last==="a"?"b":"a")+".json";
 assert.notEqual(corruptedPath,attestationRow.logical_path);
 await q("INSERT INTO phase6_private.frozen_native_packet_v39 (logical_path,kind,run_day_index,shard_index,reviewed_code_sha,manifest_sha256,rights_sha256,content_sha256,external_review_sha256,externally_reviewed_at_utc,retention_not_after_utc,payload_bytes,review_wire_bytes) SELECT $1,kind,run_day_index,shard_index,reviewed_code_sha,manifest_sha256,rights_sha256,content_sha256,external_review_sha256,externally_reviewed_at_utc,retention_not_after_utc,payload_bytes,review_wire_bytes FROM phase6_private.frozen_native_packet_v39 WHERE logical_path=$2",[corruptedPath,attestationRow.logical_path]);
 const challenged=createStoredProductionDetachedSettlementSweep(sweepCfg);
 const inconsistent=await challenged();
 assert.equal(inconsistent.selected,2);
 assert.equal(inconsistent.alreadyVerified,1);
 assert.equal(inconsistent.unverified,1);
 assert.equal(inconsistent.issued,0);
 const flagged=createProtectedSignedReviewTick({kind:"POST_REVIEW",issue:async()=>inconsistent,publish:async()=>{throw Error("no extra approval")},limit:8,signal:routeSignal});
 assert.equal((await flagged()).status,"SIGNED_REVIEW_ISSUER_PARTIAL");
 await q("DELETE FROM phase6_private.frozen_native_packet_v39 WHERE logical_path=$1",[corruptedPath]);
 console.log("UV022_AUTHENTIC_SIGNED_PAGE_MALFORMED_PEER_NOT_EMPTY_PASS");
 console.log("UV022_AUTHENTIC_TEMPORARY_PRE_ATTESTATION_TO_AUTOMATIC_POST_SIGNED_REVIEW_PASS");
 const selectorConfig={...archiveCfg,pool:privateReader.pool,fragmentReader,fragmentReaderLogin:p7Login};
 const makeSelector=(authorizeAttempt=async()=>true)=>createProductionDetachedSettlementSelector({...selectorConfig,mode:"SETTLE",writerPool:privateReader.publisherPool,authorizeAttempt});
 const args={limit:8,excludePacketIds:[],signal:routeSignal},denied=makeSelector(async()=>false);
 // A malformed immutable signed POST review must remain visible to the
 // existing settlement worker without suppressing the valid independent
 // approval or claiming a durable write marker. This is disposable PG16 only.
 const settlementPrefix="data-collection/phase5/frozen/p7review_"+
  hash("HKcode22/ReplitTranvr:DETACHED_CONDITIONAL_SETTLEMENT:v1").slice(0,16);
 const existingSettlementRow=await row("SELECT logical_path FROM phase6_private.frozen_native_packet_v39 WHERE kind='PHASE7_SIGNED_REVIEW' AND logical_path LIKE $1 LIMIT 1",[settlementPrefix+"%"]);
 assert.ok(existingSettlementRow?.logical_path?.endsWith(".json"));
 const suffix=existingSettlementRow.logical_path.slice(-6,-5);
 const malformedSettlementArchivePath=existingSettlementRow.logical_path.slice(0,-6)+(suffix==="a"?"b":"a")+".json";
 assert.notEqual(malformedSettlementArchivePath,existingSettlementRow.logical_path);
 await q("INSERT INTO phase6_private.frozen_native_packet_v39 (logical_path,kind,run_day_index,shard_index,reviewed_code_sha,manifest_sha256,rights_sha256,content_sha256,external_review_sha256,externally_reviewed_at_utc,retention_not_after_utc,payload_bytes,review_wire_bytes) SELECT $1,kind,run_day_index,shard_index,reviewed_code_sha,manifest_sha256,rights_sha256,content_sha256,external_review_sha256,externally_reviewed_at_utc,retention_not_after_utc,payload_bytes,review_wire_bytes FROM phase6_private.frozen_native_packet_v39 WHERE logical_path=$2",[malformedSettlementArchivePath,existingSettlementRow.logical_path]);
 const checkedSettlementPage=await createProductionDetachedSettlementSelector({...selectorConfig,mode:"RECONCILE_ONLY"})(args);
 assert.equal(checkedSettlementPage.length,1,"valid signed peer survives malformed sibling");
 assert.equal(checkedSettlementPage.unverified,1,"unusable signed peer remains visible to the settlement lane");
 assert.equal(checkedSettlementPage[0].approvalSha256,actualApproval.approvalSha256);
 assert.equal(Object.hasOwn(JSON.parse(JSON.stringify(checkedSettlementPage)),"unverified"),false);
 await q("DELETE FROM phase6_private.frozen_native_packet_v39 WHERE logical_path=$1",[malformedSettlementArchivePath]);
 // A malformed first page must not permanently starve the next immutable
 // approval. Only the read cursor advances; neither page claims a marker.
 const firstBadPath=settlementPrefix+"0".repeat(48)+".json";
 assert.notEqual(firstBadPath,existingSettlementRow.logical_path);
 await q("INSERT INTO phase6_private.frozen_native_packet_v39 (logical_path,kind,run_day_index,shard_index,reviewed_code_sha,manifest_sha256,rights_sha256,content_sha256,external_review_sha256,externally_reviewed_at_utc,retention_not_after_utc,payload_bytes,review_wire_bytes) SELECT $1,kind,run_day_index,shard_index,reviewed_code_sha,manifest_sha256,rights_sha256,content_sha256,external_review_sha256,externally_reviewed_at_utc,retention_not_after_utc,payload_bytes,review_wire_bytes FROM phase6_private.frozen_native_packet_v39 WHERE logical_path=$2",[firstBadPath,existingSettlementRow.logical_path]);
 const rotating=createProductionDetachedSettlementSelector({...selectorConfig,mode:"RECONCILE_ONLY"});
 const smallPage={...args,limit:1};
 // S216 intentionally allows a fresh process to seed either tied page.
 // Assert the actual safety/progress invariant independent of DB clock:
 // every consecutive two-page cycle contains one valid and one malformed
 // peer, and the second cycle repeats exact order with no write marker.
 const assertTwoPageCycle=async scan=>{
  const tags=[];
  for(let i=0;i<4;i++){
   const page=await scan(smallPage);
   if(page.length===1){assert.equal(page[0].approvalSha256,actualApproval.approvalSha256);assert.equal(page.unverified,0);tags.push("VALID")}
   else{assert.equal(page.length,0);assert.equal(page.unverified,1);tags.push("MALFORMED")}
  }
  assert.deepEqual([...tags.slice(0,2)].sort(),["MALFORMED","VALID"]);
  assert.deepEqual(tags.slice(2),tags.slice(0,2),"keyset wraps without skipping or replaying a peer within its cycle");
 };
 await assertTwoPageCycle(rotating);
 // The real protected selector reserves its first page for the exact
 // earliest tuple, even if that peer is malformed. It still advances.
 for(let i=0;i<2;i++){
  const prioritized=createProductionDetachedSettlementSelector({...selectorConfig,mode:"RECONCILE_ONLY",deadlineHeadroomMs:150000});
  const bad=await prioritized(smallPage);assert.equal(bad.length,0);assert.equal(bad.unverified,1);
  const good=await prioritized(smallPage);assert.equal(good.length,1);assert.equal(good[0].approvalSha256,actualApproval.approvalSha256);
 }
 await q("DELETE FROM phase6_private.frozen_native_packet_v39 WHERE logical_path=$1",[firstBadPath]);
 console.log("UV022_AUTHENTIC_INVALID_SETTLEMENT_PAGE_ROTATION_NO_WRITE_PASS");
 // PostgreSQL preserves microseconds that the pg Date parser truncates.
 // A malformed later row must not trap the cursor at its own timestamp.
 const microPath=settlementPrefix+"f".repeat(48)+".json";
 assert.notEqual(microPath,existingSettlementRow.logical_path);
 await q("INSERT INTO phase6_private.frozen_native_packet_v39 (logical_path,kind,run_day_index,shard_index,reviewed_code_sha,manifest_sha256,rights_sha256,content_sha256,external_review_sha256,externally_reviewed_at_utc,retention_not_after_utc,payload_bytes,review_wire_bytes) SELECT $1,kind,run_day_index,shard_index,reviewed_code_sha,manifest_sha256,rights_sha256,content_sha256,external_review_sha256,externally_reviewed_at_utc,retention_not_after_utc+interval '1 microsecond',payload_bytes,review_wire_bytes FROM phase6_private.frozen_native_packet_v39 WHERE logical_path=$2",[microPath,existingSettlementRow.logical_path]);
 const microScan=createProductionDetachedSettlementSelector({...selectorConfig,mode:"RECONCILE_ONLY"});
 // Both timestamps may share a JS millisecond and either can be the
 // fresh seed start; PostgreSQL's exact microsecond key must still advance.
 await assertTwoPageCycle(microScan);
 const deadlineFirst=createProductionDetachedSettlementSelector({...selectorConfig,mode:"RECONCILE_ONLY",deadlineHeadroomMs:150000});
 const deadlineGood=await deadlineFirst(smallPage);assert.equal(deadlineGood.length,1);assert.equal(deadlineGood[0].approvalSha256,actualApproval.approvalSha256);
 const deadlineBad=await deadlineFirst(smallPage);assert.equal(deadlineBad.length,0);assert.equal(deadlineBad.unverified,1);
 await q("DELETE FROM phase6_private.frozen_native_packet_v39 WHERE logical_path=$1",[microPath]);
 console.log("UV022_AUTHENTIC_SETTLEMENT_MICROSECOND_CURSOR_ROTATION_PASS");
 assert.equal(await n("SELECT count(*) FROM phase7_private.derived_release_bundle_v39"),beforeBundles);
 console.log("UV022_AUTHENTIC_MIXED_SIGNED_POST_APPROVAL_SELECTION_PRESERVES_UNVERIFIED_PASS");
 // An exact, successful restricted read with an absent retained PRE is
 // different from a failed checkout. It must remain unverified while
 // allowing independent approvals to be scanned and later revisiting it.
 const attemptPrefix="data-collection/phase5/frozen/p7review_"+hash("HKcode22/ReplitTranvr:DETACHED_CONDITIONAL_ATTEMPT:v1").slice(0,16)+"%";
 const attemptsBeforeMissing=await n("SELECT count(*) FROM phase6_private.frozen_native_packet_v39 WHERE logical_path LIKE $1",[attemptPrefix]);
 let missingOnce=true;
 const missingSelector=createProductionDetachedSettlementSelector({...selectorConfig,mode:"RECONCILE_ONLY",fragmentReader:{connect:async()=>{
  const c=await fragmentReader.connect();
  return {release:discard=>c.release(discard),query:async(sql,params)=>{
   if(missingOnce&&typeof sql==="string"&&sql.includes("FROM phase7_private.pre_fragment_v39 f JOIN unnest")){
    missingOnce=false;return {rows:[],rowCount:0};
   }
   return c.query(sql,params);
  }};
 }}});
 const missingPage=await missingSelector(args);
 assert.equal(missingPage.length,0);assert.equal(missingPage.unverified,1);
 const recoveredMissingPage=await missingSelector(args);
 assert.equal(recoveredMissingPage.length,1);assert.equal(recoveredMissingPage[0].approvalSha256,actualApproval.approvalSha256);
 assert.equal(await n("SELECT count(*) FROM phase6_private.frozen_native_packet_v39 WHERE logical_path LIKE $1",[attemptPrefix]),attemptsBeforeMissing);
 console.log("UV022_AUTHENTIC_MISSING_FRAGMENT_READ_ROTATES_WITHOUT_WRITE_PASS");
 // A successful approval page followed by a transient fragment-reader
 // failure has not completed selection and cannot consume an attempt.
 let fragmentConnections=0;
 const transientSelector=createProductionDetachedSettlementSelector({...selectorConfig,mode:"RECONCILE_ONLY",fragmentReader:{connect:async()=>{
  if(++fragmentConnections===1)throw Error("fixture temporary fragment reader unavailable");
  return fragmentReader.connect();
 }}});
 await assert.rejects(()=>transientSelector(args),/temporary fragment reader unavailable/);
 const recoveredPage=await transientSelector(args);
 assert.equal(recoveredPage.length,1);assert.equal(recoveredPage[0].approvalSha256,actualApproval.approvalSha256);
 assert.equal(recoveredPage[0].mode,"RECONCILE_ONLY");
 console.log("UV022_AUTHENTIC_SETTLEMENT_PAGE_TRANSIENT_READ_RECOVERY_NO_ATTEMPT_PASS");
 // A commissioning refusal during an otherwise valid selection is not
 // an empty page. Recover with the same selector; no marker is consumed.
 let admittedCalls=0,holdSelection=true;
 const heldSelector=createProductionDetachedSettlementSelector({...selectorConfig,mode:"RECONCILE_ONLY",assertCommissioned:async()=>!holdSelection||++admittedCalls<2});
 await assert.rejects(()=>heldSelector(args),/DETACHED_SETTLEMENT_SELECTION_HELD/);
 holdSelection=false;
 const heldRecovered=await heldSelector(args);
 assert.equal(heldRecovered.length,1);assert.equal(heldRecovered[0].approvalSha256,actualApproval.approvalSha256);
 console.log("UV022_AUTHENTIC_SETTLEMENT_COMMISSIONING_HOLD_RECOVERS_NO_ATTEMPT_PASS");
 const first=await denied(args);assert.equal(first.length,1);assert.equal(first[0].mode,"SETTLE");assert.equal(first[0].approvalSha256,actualApproval.approvalSha256);assert.equal(first[0].bundle.conditional.rows[0].value,1);
 const archivePath=kind=>"data-collection/phase5/frozen/p7review_"+hash("HKcode22/ReplitTranvr:"+kind+":v1").slice(0,16)+hash(JSON.stringify([kind,manifest,approvalRef.runDayIndex,ref.groupId])).slice(0,48)+".json";
 const markerPath=archivePath("DETACHED_CONDITIONAL_ATTEMPT");
 assert.equal(await n("SELECT count(*) FROM phase6_private.frozen_native_packet_v39 WHERE logical_path=$1",[markerPath]),0);
 assert.equal(await denied.claimOnce(first[0],routeSignal),"HOLD");
 assert.equal(await n("SELECT count(*) FROM phase6_private.frozen_native_packet_v39 WHERE logical_path=$1",[markerPath]),0);
 const bundlePool=role=>{const p=new pg.Pool({...config,user:role,password:"uv022_bundle_fixture_only",max:1});pools.push(p);return p};
 const bw=bundlePool("phase7_bundle_writer_prod20261120"),br=bundlePool("phase7_bundle_reader_prod20261120");
 let writerConnections=0;
 const transientBundleWriter={connect:async()=>{
  if(++writerConnections===1)throw Error("temporary restricted bundle-writer checkout");
  return bw.connect();
 }};
 let authorizationReads=0,bundleReadConnections=0;
 const transientBundleReader={connect:async()=>{
  if(++bundleReadConnections===1)throw Error("temporary bundle pre-read outage");
  return br.connect();
 }};
 const selection=makeSelector(async()=>{if(++authorizationReads===1)throw Error("temporary pre-marker authorization outage");return true}),settle=createProductionConditionalSettlementLane({mode:"SETTLE",reader:transientBundleReader,writer:transientBundleWriter,policy,readReviewedBundles:selection,claimSelectedBundle:selection.claimOnce,assertCommissioned:async()=>true,liveAdmission:async()=>true,signal:routeSignal,intervalMs:100,limit:8});
 const held=await settle.tick();
 assert.equal(held.status,"POST_SETTLEMENT_PARTIAL_RECONCILIATION_REQUIRED");assert.equal(held.pending,0);assert.equal(held.outcomes.POST_SETTLEMENT_AUTHORITY_HELD,1);assert.equal(authorizationReads,0);
 assert.equal(await n("SELECT count(*) FROM phase6_private.frozen_native_packet_v39 WHERE logical_path=$1",[markerPath]),0);
 assert.equal(await n("SELECT count(*) FROM phase7_private.derived_release_bundle_v39"),beforeBundles);
 // The existing bounded cursor and one-wake deferral revisit the same
 // exact approval, now eligible, without fabricating a prior attempt.
 let settled;
 for(let i=0;i<8;i++){
  settled=await settle.tick();
  if(settled.verified===1)break;
  assert.equal(settled.pending,0);
  assert.equal(await n("SELECT count(*) FROM phase6_private.frozen_native_packet_v39 WHERE logical_path=$1",[markerPath]),0);
 }
 assert.equal(settled.verified,1);assert.equal(settled.databaseWrites,1);assert.equal(authorizationReads,2);assert.equal(writerConnections,3);
 console.log("UV022_AUTHENTIC_PRE_MARKER_AUTHORIZATION_OUTAGE_RECOVERS_SAME_LANE_PASS");
 assert.equal(await n("SELECT count(*) FROM phase6_private.frozen_native_packet_v39 WHERE logical_path=$1",[markerPath]),1);
 const actualBundle=await row("SELECT bundle_sha256,approval_sha256,payload_bytes FROM phase7_private.derived_release_bundle_v39 WHERE packet_id=$1",[ref.groupId]);assert.equal(actualBundle.approval_sha256,actualApproval.approvalSha256);assert.equal(actualBundle.bundle_sha256,hash(actualBundle.payload_bytes));assert.equal(JSON.parse(actualBundle.payload_bytes.toString()).conditional.rows[0].value,1);
 let restartReaderConnections=0;
 const restartReadPort={connect:async()=>{restartReaderConnections++;return br.connect()}};
 const restarted=makeSelector(),restartLane=createProductionConditionalSettlementLane({mode:"SETTLE",batchDurableReadback:true,reader:restartReadPort,writer:{connect:async()=>{throw Error("restart must not write")}},policy,readReviewedBundles:restarted,claimSelectedBundle:restarted.claimOnce,assertCommissioned:async()=>true,liveAdmission:async()=>true,signal:routeSignal,intervalMs:100,limit:8});
 const recoveredSettlement=await restartLane.tick();assert.equal(recoveredSettlement.verified,1);assert.equal(recoveredSettlement.reconciled,1);assert.equal(recoveredSettlement.databaseWrites,0);assert.equal(restartReaderConnections,1);
 const readOnly=await createProductionDetachedSettlementSelector({...selectorConfig,mode:"RECONCILE_ONLY"})(args);
 assert.equal(readOnly.length,1);assert.equal(readOnly[0].mode,"RECONCILE_ONLY");assert.equal(readOnly[0].bundle.conditional.physicalGateOutCertified,false);
 assert.equal(await n("SELECT count(*) FROM phase7_private.derived_release_bundle_v39"),beforeBundles+1);
 await q("DELETE FROM phase7_private.derived_release_bundle_v39 WHERE packet_id=$1",[ref.groupId]);
 console.log("UV022_AUTHENTIC_DETACHED_SIGNED_REVIEW_TO_DURABLE_BUNDLE_AND_RESTART_NO_REPLAY_PASS");
 // I260: the unified protected-reviewed entrypoint reuses the existing
 // V0116 writer and independent reader roles. This is a synthetic conditional
 // review fixture: it tests storage and uncertain-commit recovery only, not a
 // real provider outcome, physical gate-out label or scientific acceptance.
 const sharedGroupId=randomUUID(),sharedT24Scope={...packetScope("T-24h",1),manifestSha256:manifest,rightsSha256:rights};
 const sharedT24=buildCanonicalPreFragment(policy,sharedT24Scope,[packetEvidence(sharedT24Scope,"provider_revised_departure_utc",sharedT24Scope.selectedNativeTUtc,"AERODATABOX_FIDS")]);
 const sharedFragment=d=>({groupId:sharedGroupId,contractSha256:policy.review.contractSha256,profileSha256:policy.review.profileSha256,packetSha256:d.packetSha256,packet:d.packet});
 const sharedBundle=buildWitnessedConditionalBundle(policy,[sharedFragment(candidate),sharedFragment(sharedT24)],
  {policySha256:reviewSha256,associationReviewSha256:hash("synthetic V0116 role contract only"),value:0});
 const sharedApproval=hash("synthetic previously-reviewed settlement");
 const sharedInput={contract:policy.contract,candidate:{bytes:sharedBundle.bytes,bundleSha256:sharedBundle.bundleSha256,
  packetId:sharedGroupId,rowCount:sharedBundle.rowCount,researchExpiryUtc:sharedBundle.researchExpiryUtc,approvalSha256:sharedApproval},
  authorityExpiresAtUtc:policy.contract.researchExpiryUtc,observedAtUtc:(await row("SELECT clock_timestamp() AS at")).at.toISOString(),signal:new AbortController().signal};
 let sharedInserts=0;
 const lostBundleAckWriter={connect:async()=>{const c=await bw.connect();return {release:x=>c.release(x),query:async(sql,args)=>{
  if(sql.startsWith("INSERT INTO phase7_private.derived_release_bundle_v39"))sharedInserts++;
  const z=await c.query(sql,args);if(sql==="COMMIT")throw Error("fixture V0116 commit acknowledgement lost");return z;
 }}}};
 const sharedCount=await n("SELECT count(*) FROM phase7_private.derived_release_bundle_v39");
 const sharedReceipt=await persistProtectedReviewedSettlement({...sharedInput,writer:lostBundleAckWriter,reader:br});
 assert.equal(sharedReceipt.reused,true);assert.equal(sharedReceipt.commitAcknowledged,false);assert.equal(sharedReceipt.insertAttempts,1);
 assert.equal(sharedReceipt.independentlyReadBack,true);assert.equal(sharedInserts,1);
 assert.equal(await n("SELECT count(*) FROM phase7_private.derived_release_bundle_v39"),sharedCount+1);
 const sharedRow=await row("SELECT bundle_sha256,approval_sha256,row_count,research_expiry_utc,payload_bytes FROM phase7_private.derived_release_bundle_v39 WHERE packet_id=$1",[sharedGroupId]);
 assert.equal(sharedRow.bundle_sha256,hash(sharedRow.payload_bytes));assert.equal(sharedRow.bundle_sha256,sharedBundle.bundleSha256);
 assert.equal(sharedRow.approval_sha256,sharedApproval);assert.equal(sharedRow.row_count,sharedBundle.rowCount);
 assert.equal(sharedRow.payload_bytes.toString(),sharedBundle.bytes);
 let forbiddenWriterOpens=0;
 const sharedRestart=await persistProtectedReviewedSettlement({...sharedInput,writer:{connect:async()=>{forbiddenWriterOpens++;throw Error("restart must not write")}},reader:br});
 assert.equal(sharedRestart.reused,true);assert.equal(sharedRestart.insertAttempts,0);assert.equal(sharedRestart.databaseWrites,0);
 assert.equal(forbiddenWriterOpens,0);assert.equal(sharedInserts,1);
 await q("DELETE FROM phase7_private.derived_release_bundle_v39 WHERE packet_id=$1",[sharedGroupId]);
 assert.equal(await n("SELECT count(*) FROM phase7_private.derived_release_bundle_v39"),sharedCount);
 console.log("UV022_AUTHENTIC_V0116_SHARED_REVIEWED_SETTLEMENT_LOST_ACK_RECONCILE_NO_REPLAY_PASS");
 // Remove disposable approval and marker only; preserve prior fixture counts.
 for(const kind of ["DETACHED_CONDITIONAL_SETTLEMENT","DETACHED_CONDITIONAL_ATTEMPT","DETACHED_PRE_ASSOCIATION"]){
  const path=archivePath(kind);
  await q("DELETE FROM phase6_private.frozen_native_packet_v39 WHERE logical_path=$1",[path]);
 }
 console.log("UV022_AUTHENTIC_DETACHED_SIGNED_ASSOCIATION_AND_AUTOMATIC_ONE_SHOT_SETTLEMENT_SELECTOR_PASS");
 const conflict=await readEvidence({input:postInput,entries:[entry,{...entry,reference:{...ref,packetSha256:hash("fixture conflicting fragment")}}]});
 assert.equal(conflict.evidenceReady,0);assert.equal(conflict.conflicts,1);
 assert.equal(postCalls,1);assert.equal(await n("SELECT count(*) FROM phase7_private.derived_release_bundle_v39"),beforeBundles);assert.deepEqual(roles,["FRAGMENT_READER","SOURCE_READ"]);
 // Remove only the disposable synthetic fixture row before the original
 // subsequent authentic Stage14 count assertions.
 await q("DELETE FROM phase7_private.pre_fragment_v39 WHERE row_id=$1",[ref.rowId]);
 console.log("UV022_AUTHENTIC_RETAINED_PRE_ACTUAL_POST_PRIVATE_EVIDENCE_NO_QUALIFICATION_PASS");
 }
 let ackAttempts=0,preWriteTiming=null;
 const elapsed=start=>Math.round((performance.now()-start)*100)/100;
 // Observe the actual native writer inside queue.preserve. The later
 // direct transaction loop only exercises a rejected peer in this fixture.
 // Actual DB queue ACK commits; simulate loss of the response only.
 const prePool={connect:async()=>{const c=await preBase.connect();let ackTx=false,writeStart=null;return {release:x=>c.release(x),query:async(sql,args)=>{
  if(sql.startsWith("SELECT current_setting('transaction_isolation') AS isolation"))writeStart=performance.now();
  const commitStart=sql==="COMMIT"&&writeStart!==null?performance.now():null;
  const writeFunctionMs=commitStart===null?null:Math.round((commitStart-writeStart)*100)/100;
  const z=await c.query(sql,args);
  if(commitStart!==null)preWriteTiming={writeFunctionMs,commitMs:elapsed(commitStart)};
  if(sql.startsWith("SELECT clean.phase5_cd_ack_verified_v39(")){ackTx=true;ackAttempts++}
  if(sql==="COMMIT"&&ackTx)throw Error("synthetic queue acknowledgement lost after commit");
  return z;
 }}}};
 const witnessRole="phase5_fids_t24_witness_prod_20261107",witnessLogin="phase5_p30_witness_login_20261107",witnessPool=await makeRole(witnessRole,witnessLogin);
 // Exact restricted witness grants only in this disposable test database.
 await q("GRANT SELECT ON clean.flight_snapshots,clean.phase5_fids_original_binding_v39,clean.phase5_fids_physical_attempt_v39,clean.phase5_fids_allowed_query_v39,clean.fids_query_response,clean.flight_population TO "+witnessRole);
 await q("GRANT SELECT,INSERT ON clean.phase5_t24_postcommit_witness_v39 TO "+witnessRole);
 // Install the existing staged S024 migrations ONLY in disposable CI.
 const timingDir=".uv022-contracts/migrations/staged";
 for(const v of ["V0123","V0124","V0125"]){const paths=readdirSync(timingDir).filter(x=>x.startsWith(v+"__"));assert.equal(paths.length,1);await q(readFileSync(timingDir+"/"+paths[0],"utf8"));}
 const prospectiveTiming={manifestSha256:manifest,protocolSha256:hash("fixture prospective protocol"),policySha256:hash("fixture prospective timing"),reviewSha256:hash("fixture independent timing review"),reviewerFingerprintSha256:hash("fixture timing reviewer")};
 await q("INSERT INTO clean.phase5_cd_pre_timing_profile_v39(manifest_sha256,protocol_sha256,policy_sha256,review_sha256,reviewer_fingerprint_sha256,t24_early_window_seconds,t6_early_window_seconds,t90_early_window_seconds,commit_margin_ms) VALUES($1,$2,$3,$4,$5,900,900,300,2000)",Object.values(prospectiveTiming));
 const sourceReadTrust={manifestSha256:manifest,rightsSha256:rights,providerContractSha256:provider,conditionalProtocolSha256:H("0"),limits:signedInput.scope.limits};
 {
 const selectedRoles=[],candidatePort=bindProtectedPreReviewRole({get:name=>{selectedRoles.push(name);assert.equal(name,"SOURCE_READ");return sourcePool},commission:async names=>{assert.deepEqual(names,["SOURCE_READ"]);return true},expectedLogin:()=>loginSource},"candidate",{sourceReadTrust:{...sourceReadTrust,releaseSha256:release},assertCommissioned:async()=>true},new AbortController().signal);
 const reference={queryDigestSha256:query,githubRunId:run,runDayIndex:1,earlyDrawSha256:source.earlyDrawSha256};
 const before=await n("SELECT count(*) FROM clean.phase5_cd_pre_task_v39");
 const result=await candidatePort({reference,limit:1});
 assert.equal(result.status,"PRE_PERMIT_CANDIDATES_PRIVATE_NO_GO");assert.equal(result.eligible,2);assert.equal(result.selected,1);assert.equal(result.hasMore,true);assert.equal(result.permitIssued,false);assert.equal(result.scientificPreVerified,false);
 const page=await candidatePort({reference,limit:1,afterFlightInstanceId:result.privateNextCursor});
 assert.equal(page.selected,1);assert.equal(page.hasMore,false);
 const two=[...result.privateCandidates,...page.privateCandidates];
 assert.deepEqual(two.map(x=>x.candidateIdentityTier).sort(),["CONDITIONAL_QUERY_FILTERED_SERVICE","PROVIDER_NATIVE_OPERATING_LEG"]);
 assert.ok(two.every(x=>x.expectedSourceResponseSha256===proof.responseHash&&x.expectedSourcePopulationQueryId===proof.originalId&&x.sourceExpiresAtUtc===proof.sourceExpiresAtUtc&&!Object.hasOwn(x,"externalConditionalScheduleSourceAndUseReviewed")&&!Object.hasOwn(x,"independentlyReviewedOperatingLegEvidenceSha256")));
 assert.equal(two.find(x=>x.candidateIdentityTier==="CONDITIONAL_QUERY_FILTERED_SERVICE").flightInstanceId,expectedConditionalId);
 assert.equal(Object.hasOwn(JSON.parse(JSON.stringify(result)),"privateCandidates"),false);
 await assert.rejects(candidatePort({reference:{...reference,earlyDrawSha256:hash("foreign draw")},limit:1}),/PRE_CANDIDATE_SOURCE_SCOPE/);
 assert.equal((await candidatePort({reference,limit:1,afterFlightInstanceId:page.privateCandidates[0].flightInstanceId})).selected,0);
 assert.equal(await n("SELECT count(*) FROM clean.phase5_cd_pre_task_v39"),before);
 assert.equal(requests,1);assert.deepEqual(selectedRoles,["SOURCE_READ"]);
 const sweep=bindProtectedPreReviewRole({get:name=>{assert.equal(name,"SOURCE_READ");return sourcePool},commission:async()=>true,expectedLogin:()=>loginSource},"candidateSweep",{sourceReadTrust:{...sourceReadTrust,releaseSha256:release},assertCommissioned:async()=>true,limit:1},new AbortController().signal);
 const auto1=await sweep(),auto2=await sweep();
 assert.equal(auto1.selected,1);assert.equal(auto2.selected,1);
 assert.deepEqual([auto1.privateCandidates[0].flightInstanceId,auto2.privateCandidates[0].flightInstanceId].sort(),two.map(x=>x.flightInstanceId).sort());
 assert.equal((await sweep()).status,"NO_DUE_WORK");assert.equal((await sweep()).selected,1);
 assert.equal(await n("SELECT count(*) FROM clean.phase5_cd_pre_task_v39"),before);assert.equal(requests,1);
 console.log("UV022_AUTHENTIC_PRE_CANDIDATE_AUTOMATIC_BOUND_SOURCE_SCAN_WRAP_PASS");
 console.log("UV022_AUTHENTIC_PRE_CANDIDATE_PRIVATE_PAGED_NO_PERMIT_OR_PAID_AUTHORITY_PASS");
 }
 // New process-equivalent PRE reader: only reviewed trust, current
 // authenticated permit and existing PostgreSQL original; no SOURCE
 // worker binding, signed-day reader, credential or provider callback.

 // Real independent SOURCE readback before any queue claim. The reviewer
 // is not supplied a fake lease or writer credential; derive expiry from
 // the actual committed original in the restricted read transaction.
 const reviewPermit=entries.map(e=>JSON.parse(e.bytes.toString("utf8")).prePermit).find(p=>p.flightInstanceId.startsWith("leg:p5v1:"));
 const readyBefore=await n("SELECT count(*) FROM clean.phase5_cd_pre_task_v39 WHERE state='READY'");
 const attemptBefore=await n("SELECT count(*) FROM clean.phase5_fids_physical_attempt_v39");
 const reviewedMaterial=await readProductionPreReviewMaterial({pool:sourcePool,sourceReadTrust,permit:reviewPermit});
 const exactReview=reviewedMaterial.buildAt(reviewedMaterial.observedAtUtc);
 assert.equal(exactReview.scope.sourceExpiresAtUtc,proof.sourceExpiresAtUtc);
 assert.equal(exactReview.scope.flightInstanceId,reviewPermit.flightInstanceId);
 assert.equal(exactReview.features.find(x=>x.featureName==="reported_pre_departure_status").value,"Expected");
 await assert.rejects(async()=>readProductionPreReviewMaterial({pool:sourcePool,sourceReadTrust,permit:{...reviewPermit,expectedSourceResponseSha256:hash("foreign original")}}),/PRE_ORIGINAL_CUSTODY/);
 await assert.rejects(async()=>prepareProductionPreMaterial({pool:sourcePool,sourceReadTrust,permit:reviewPermit}),/PRE_MATERIAL_SCOPE/);
 assert.equal(await n("SELECT count(*) FROM clean.phase5_cd_pre_task_v39 WHERE state='READY'"),readyBefore);
 assert.equal(await n("SELECT count(*) FROM clean.phase5_fids_physical_attempt_v39"),attemptBefore);
 assert.equal(await n("SELECT count(*) FROM clean.flight_snapshots"),0);
 console.log("UV022_AUTHENTIC_PRE_REVIEW_MATERIAL_BEFORE_CLAIM_NO_MUTATION_PASS");
 // The separate authority is synthetic in LOCAL PG16, but the proof
 // producer must re-read the real committed SOURCE using its restricted
 // role, not a callback supplying fabricated scientific material.
 const laneAuthority=generateKeyPairSync("ed25519");
 const separate=exactReview.features.filter(f=>f.value!==null&&f.value!==undefined&&reviewed.dispositions.find(d=>d.field===f.featureName).disposition!=="REVIEWED_DERIVED_BUCKET").map(f=>{const d=reviewed.dispositions.find(x=>x.field===f.featureName);return {field:f.featureName,disposition:d.disposition,purpose:d.disposition==="INDEPENDENT_SOURCE_EXACT_LANE"?"independent_research":"identify",fieldReviewSha256:d.reviewSha256,selectedFeatureSha256:selectedPreFeatureDigest(f),durableEvidenceSha256:hash("synthetic exact lane readback "+f.featureName),durableReadAtUtc:reviewedMaterial.observedAtUtc}});
 const receiptBytes=Buffer.from(JSON.stringify({schema:"v39.phase7.independent-pre-lane-readback.v1",manifestSha256:manifest,rightsSha256:rights,policySha256:reviewSha256,permitSha256:researchDigest(reviewPermit),sourceExpiresAtUtc:exactReview.scope.sourceExpiresAtUtc,reviewedAtUtc:reviewedMaterial.observedAtUtc,validUntilUtc:exactReview.scope.cutoffUtc,fields:separate}));
 const timingPolicyBytes=Buffer.from(JSON.stringify({manifestSha256:manifest,effectiveMs:reviewedMaterial.plannedRequestMs-60000,validUntilMs:Date.parse(exactReview.scope.sourceExpiresAtUtc),reviewLeadSecondsByHorizon:{"T-24h":90,"T-6h":90,"T-90m":90}}));
 const forbiddenSignerFingerprints=[fingerprint(dayKeys),fingerprint(queryKeys),hash("fixture later signer"),hash("fixture post signer")];
 const authorityPublicKeyPem=pem(laneAuthority),authorityFingerprintSha256=fingerprint(laneAuthority),proofReviewerFingerprintSha256=fingerprint(fieldKeys);
 const readExactSignedLaneReceipt=createProductionPreLaneArchive({pool:privateReader.pool,trust:stable,policySha256:reviewSha256,authorityPublicKeyPem,authorityFingerprintSha256,proofReviewerFingerprintSha256,forbiddenSignerFingerprints});
 await assert.rejects(()=>readExactSignedLaneReceipt(reviewPermit),/PRE_LANE_ARCHIVE_MISSING/);
 // A synthetic independent authority signs the fixture only. Use the real
 // immutable V0106 storage and restricted reader, not a supplied receipt.
 const laneWire={payloadBase64:receiptBytes.toString("base64"),signatureBase64:sign(null,receiptBytes,laneAuthority.privateKey).toString("base64")};
 const mailboxTrust={...stable,expectedPublisherSessionLogin:privateReader.publisherLogin};
 const mailboxConfig={trust:mailboxTrust,policy:reviewed,policySha256:reviewSha256,authorityPublicKeyPem,authorityFingerprintSha256,proofReviewerPublicKeyPem:pem(fieldKeys),proofReviewerFingerprintSha256,forbiddenSignerFingerprints};
 const publisherConfig={...mailboxConfig,writerPool:privateReader.publisherPool,readerPool:privateReader.pool,signal:new AbortController().signal,assertCommissioned:async()=>true};
 // Bind the actual existing publisher using only its immutable archive
 // writer and independent reader. No proof signing key, SOURCE or paid port.
 const {trust:publisherTrust,...publisherArchive}=mailboxConfig;
 const publisherGets=[],publisherRoles=[];
 const publisherPorts={get:name=>{publisherGets.push(name);if(name==="DAY_READER")return privateReader.pool;if(name==="REVIEW_PUBLISHER")return privateReader.publisherPool;throw Error("forbidden fixture role")},commission:async names=>{publisherRoles.push([...names]);return true},expectedLogin:name=>name==="DAY_READER"?stable.expectedReaderSessionLogin:name==="REVIEW_PUBLISHER"?privateReader.publisherLogin:undefined};
 const publish=bindProtectedPreReviewRole(publisherPorts,"publisher",{trust:publisherTrust,archive:publisherArchive,assertCommissioned:async()=>true},publisherConfig.signal);
 assert.deepEqual(publisherGets,["DAY_READER","REVIEW_PUBLISHER"]);
 const readProof=createProductionPreProofReader({...mailboxConfig,pool:privateReader.pool});
 let proofBatchConnections=0;
 const proofBatchPool={connect:async()=>{proofBatchConnections++;return privateReader.pool.connect()}};
 const readProofBatch=createProductionPreProofBatchReader({...mailboxConfig,pool:proofBatchPool});
 const readLaneBatch=createProductionPreLaneBatchReader({...mailboxConfig,pool:proofBatchPool});
 const readProofPresence=createProductionPreProofPresenceReader({...mailboxConfig,pool:proofBatchPool});
 // Disposable PG16 only: reproduce the verified deployed direct Phase7
 // reader login, while retaining the separate SET ROLE fixture for the
 // older detached POST tests. No production role or grant is changed.
 await q("ALTER ROLE "+p7Role+" LOGIN PASSWORD '"+password+"'");
 const directP7Pool=new pg.Pool({...config,user:p7Role,password,max:2});pools.push(directP7Pool);
 const directFragmentReader={connect:async()=>directP7Pool.connect()};
 {const c=await directFragmentReader.connect();try{
   const a=(await c.query("SELECT current_user actor,session_user login,has_table_privilege(current_user,'phase7_private.pre_fragment_v39','SELECT') can_read,has_any_column_privilege(current_user,'phase7_private.pre_fragment_v39','INSERT,UPDATE') can_write")).rows[0];
   assert.deepEqual(a,{actor:p7Role,login:p7Role,can_read:true,can_write:false});
 }finally{c.release(true)}}
 const queueConfig={pool:prePool,fragmentReader:directFragmentReader,fragmentReaderLogin:p7Role,scope:trust,authenticatePacket:async e=>fixtureDigests.has(e.packetSha256),assertCommissioned:async()=>true,liveAdmission:async()=>true,signal:new AbortController().signal,fieldProofTrust,sourcePool,sourceReadTrust,witnessPool,assertWitnessCommissioned:async()=>true,readFieldProofBatch:readProofBatch};
 const queue=createProductionPreQueue({...queueConfig,prospectiveTiming});
 assert.equal(await readProof(reviewPermit),null);
 const nativeOnly=entries.filter(e=>JSON.parse(e.bytes.toString("utf8")).prePermit.flightInstanceId===reviewPermit.flightInstanceId);
 assert.equal(nativeOnly.length,1);assert.equal(Object.hasOwn(JSON.parse(nativeOnly[0].bytes.toString("utf8")),"phase7FieldProof"),false);
 const missingProof=await queue.claim(nativeOnly,{owner,allowedHorizons:["T-24h"],limit:1,leaseSeconds:120});
 assert.equal(missingProof.claimed,0);
 assert.equal(await n("SELECT count(*) FROM clean.phase5_cd_pre_task_v39 WHERE state='READY'"),readyBefore);
 const laneInput={kind:"PRE_LANE_RECEIPT",permit:reviewPermit,wire:laneWire};
 assert.equal((await createProductionPreReviewPublisher({...publisherConfig,assertCommissioned:async()=>false})(laneInput)).status,"PRE_REVIEW_PUBLISH_HOLD");
 const publishedLane=await publish(laneInput);assert.equal(publishedLane.status,"PRE_REVIEW_COMMITTED_VERIFIED");assert.equal(publishedLane.insertAttempted,true);
 const priorLane=await publish(laneInput);assert.equal(priorLane.status,"PRE_REVIEW_ALREADY_VERIFIED");assert.equal(priorLane.insertAttempted,false);
 // Canonical signed PRE wire identity must survive equivalent property
 // insertion order on an already committed immutable V0106 path.
 const reorderedLane={...laneInput,wire:{signatureBase64:laneWire.signatureBase64,payloadBase64:laneWire.payloadBase64}};
 const sameLane=await publish(reorderedLane);
 assert.equal(sameLane.status,"PRE_REVIEW_ALREADY_VERIFIED");
 assert.equal(sameLane.insertAttempted,false);
 assert.equal(sameLane.verified,true);
 assert.deepEqual(await readExactSignedLaneReceipt(reviewPermit),laneWire);
 const laneReadsBefore=proofBatchConnections,foreignLane={...reviewPermit,flightInstanceId:"foreign-lane"};
 const laneBatch=await readLaneBatch([foreignLane,reviewPermit],new AbortController().signal);
 assert.equal(proofBatchConnections-laneReadsBefore,1);
 assert.equal(laneBatch.size,1);assert.deepEqual(laneBatch.get(researchDigest(reviewPermit)),laneWire);
 assert.equal(laneBatch.has(researchDigest(foreignLane)),false);
 console.log("UV022_AUTHENTIC_V0106_PRE_LANE_BATCH_ONE_CONNECTION_EXACT_PEER_PASS");
 assert.ok(publisherRoles.length>0&&publisherRoles.every(x=>JSON.stringify(x)===JSON.stringify(["DAY_READER","REVIEW_PUBLISHER"])));
 console.log("UV022_AUTHENTIC_PROTECTED_PRE_PUBLISHER_ROLE_SEPARATION_PASS");
 await assert.rejects(()=>readExactSignedLaneReceipt({...reviewPermit,flightInstanceId:"foreign-permit"}),/PRE_LANE_ARCHIVE_MISSING/);
 const issuer=createProductionPreReviewer({sourcePool,sourceReadTrust,signal:new AbortController().signal,assertCommissioned:async()=>true,policy:reviewed,policySha256:reviewSha256,timingPolicyBytes,timingPolicySha256:hash(timingPolicyBytes),authorityPublicKeyPem,authorityFingerprintSha256,proofSigningKey:fieldKeys.privateKey,proofReviewerFingerprintSha256,forbiddenSignerFingerprints,readExactSignedLaneReceipt});
 // Revocation after a real original checkout/rollback cannot mint a proof.
 let allowedForIssuer=true,revokedReadConnections=0;
 const revokingSourcePool={connect:async()=>{revokedReadConnections++;const c=await sourcePool.connect();return {
  query:(...args)=>c.query(...args),release:discard=>{allowedForIssuer=false;return c.release(discard)}
 }}};
 const revokedIssuer=createProductionPreReviewer({sourcePool:revokingSourcePool,sourceReadTrust,signal:new AbortController().signal,assertCommissioned:async()=>allowedForIssuer,policy:reviewed,policySha256:reviewSha256,timingPolicyBytes,timingPolicySha256:hash(timingPolicyBytes),authorityPublicKeyPem,authorityFingerprintSha256,proofSigningKey:fieldKeys.privateKey,proofReviewerFingerprintSha256,forbiddenSignerFingerprints,readExactSignedLaneReceipt});
 const revokedProof=await revokedIssuer(reviewPermit);
 assert.equal(revokedReadConnections,1);assert.equal(revokedProof.status,"PRE_REVIEW_HOLD");assert.equal(revokedProof.issued,0);assert.equal(Object.hasOwn(revokedProof,"privateProof"),false);
 assert.equal(await readProof(reviewPermit),null);
 console.log("UV022_AUTHENTIC_PRE_REVIEW_POST_READ_OWNER_REVOCATION_PASS");
 console.log("UV022_AUTHENTIC_V0106_PRE_LANE_ARCHIVE_EXACT_READBACK_NO_PROVIDER_PASS");
 // Actual roster-authenticated proof sweep and restricted original read.
 // This fixture already uses the exact signed packet digests; only its
 // local transport is synthetic. The historical archive and issuer are real.
 const sweepInput={readReviewedEntries:async()=>nativeOnly,authenticatePacket:async e=>({authenticated:fixtureDigests.has(e.packetSha256),validUntilMs:Date.parse(exactReview.scope.cutoffUtc)})};
 const sweepConfig={input:sweepInput,scope:trust,readExistingProofBatch:readProofPresence,reviewer:issuer,assertCommissioned:async()=>true,signal:new AbortController().signal,limit:8};
 let sweepIssuerClosed=0;
 const sweep=await executeUv022ScientificRoleStep({mode:"ISSUE_PRE_PROOF",
  port:{run:()=>issueReviewedPreProofBatch(sweepConfig),close:async()=>{sweepIssuerClosed++}},limit:8,signal:new AbortController().signal});
 assert.equal(sweepIssuerClosed,1,"restricted PRE proof issuer role exits after its exact review sweep");
 assert.equal(sweep.issued,1);assert.equal(sweep.databaseWrites,0);assert.equal(sweep.providerCalls,0);assert.equal(sweep.scientificPreVerified,false);assert.equal(Object.hasOwn(JSON.parse(JSON.stringify(sweep)),"privateProofs"),false);
 const issued={privateProof:sweep.privateProofs[0].wire};assert.deepEqual(sweep.privateProofs[0].permit,reviewPermit);
 // Inject loss of COMMIT acknowledgement after the real local PostgreSQL
 // commit. The publisher must independently recover the original bytes,
 // then a restarted publisher must read the existing path without INSERT.
 let inserts=0;
 const lostAckPool={connect:async()=>{const c=await privateReader.publisherPool.connect();return {release:x=>c.release(x),query:async(sql,args)=>{if(sql.startsWith("INSERT INTO phase6_private.frozen_native_packet_v39"))inserts++;const z=await c.query(sql,args);if(sql==="COMMIT")throw Error("fixture commit ack lost");return z;}}}};
 const proofInput={kind:"PRE_PROOF",permit:reviewPermit,wire:issued.privateProof};
 const recovered=await createProductionPreReviewPublisher({...publisherConfig,writerPool:lostAckPool})(proofInput);
 assert.equal(recovered.status,"PRE_REVIEW_RECONCILED_VERIFIED");assert.equal(recovered.commitAcknowledged,false);assert.equal(inserts,1);
 assert.deepEqual(await readProof(reviewPermit),issued.privateProof);
 const beforeBatch=proofBatchConnections;
 const missingPeer={...reviewPermit,flightInstanceId:"foreign-permit"};
 const proofBatch=await readProofBatch([missingPeer,reviewPermit],new AbortController().signal);
 assert.equal(proofBatchConnections-beforeBatch,1);
 assert.equal(proofBatch.size,1);assert.deepEqual(proofBatch.get(researchDigest(reviewPermit)),issued.privateProof);
 assert.equal(proofBatch.has(researchDigest(missingPeer)),false);
 const presenceBefore=proofBatchConnections;
 const presence=await readProofPresence([missingPeer,reviewPermit],new AbortController().signal);
 assert.equal(proofBatchConnections-presenceBefore,1);
 assert.equal(presence.get(researchDigest(missingPeer)),"ABSENT");assert.equal(presence.get(researchDigest(reviewPermit)),"VERIFIED");
 console.log("UV022_AUTHENTIC_V0106_SHARED_BATCH_PROOF_READ_ONE_CONNECTION_PEER_ISOLATED_PASS");
 const restarted=await publish(proofInput);assert.equal(restarted.status,"PRE_REVIEW_ALREADY_VERIFIED");assert.equal(restarted.insertAttempted,false);
 const reorderedProof=await publish({...proofInput,wire:{
  signatureBase64:proofInput.wire.signatureBase64,
  payloadBase64:proofInput.wire.payloadBase64
 }});
 assert.equal(reorderedProof.status,"PRE_REVIEW_ALREADY_VERIFIED");
 assert.equal(reorderedProof.insertAttempted,false);
 console.log("UV022_AUTHENTIC_V0106_SIGNED_PRE_REVIEW_KEY_ORDER_SEMANTIC_NO_REPLAY_PASS");
 // The real protected role-step executor hands the actual previously signed
 // Ed25519 proof to the exact restricted V0106 publisher/readback actors.
 // A new publisher role verifies the committed row without a second INSERT.
 const handoffPublisher=bindProtectedPreReviewRole(publisherPorts,"publisherBatch",{trust:publisherTrust,archive:publisherArchive,assertCommissioned:async()=>true,limit:4},publisherConfig.signal);
 let rejectedHandoffCalls=0,rejectedHandoffClosed=0;
 await assert.rejects(()=>executeUv022ScientificRoleStep({mode:"PUBLISH_PRE_PROOF",issuerReceipt:{...sweep},
  port:{run:async()=>{rejectedHandoffCalls++;return{}},close:async()=>{rejectedHandoffClosed++}},limit:4,signal:publisherConfig.signal}),
 /UV022_SCIENTIFIC_ROLE_ISSUER_RESULT/);
 assert.deepEqual({rejectedHandoffCalls,rejectedHandoffClosed},{rejectedHandoffCalls:0,rejectedHandoffClosed:1},
  "malformed PRE proof handoff is rejected before opening its publisher port");
 let preProofPublisherClosed=0;
 const handoff=await executeUv022ScientificRoleStep({mode:"PUBLISH_PRE_PROOF",issuerReceipt:sweep,
  port:{run:handoffPublisher,close:async()=>{preProofPublisherClosed++}},limit:4,signal:publisherConfig.signal});
 assert.equal(preProofPublisherClosed,1,"restricted PRE proof publisher role exits after immutable readback");
 assert.equal(handoff.status,"PRE_REVIEW_PROOFS_PUBLISHED_VERIFIED");
 assert.equal(handoff.issued,1);assert.equal(handoff.published,1);
 assert.equal(handoff.insertAttempts,0);
 assert.deepEqual(await readProof(reviewPermit),issued.privateProof);
 console.log("UV022_AUTHENTIC_PROTECTED_PRE_REVIEW_TO_V0106_ED25519_COMMITTED_READBACK_NO_REPLAY_PASS");
 const preReviewCountBeforeIdempotence=await n("SELECT count(*) FROM phase6_private.frozen_native_packet_v39 WHERE kind='PHASE7_SIGNED_REVIEW'");
 {
 const batch=bindProtectedPreReviewRole(publisherPorts,"publisherBatch",{trust:publisherTrust,archive:publisherArchive,assertCommissioned:async()=>true,limit:4},publisherConfig.signal);
 const readback=bindProtectedPreReviewRole(publisherPorts,"publisherReadback",{trust:publisherTrust,archive:publisherArchive,assertCommissioned:async()=>true,limit:4},publisherConfig.signal);
 const known={mode:"RECONCILE_ONLY",...proofInput},fresh={mode:"PUBLISH",...laneInput};
 const checked=await batch([known,fresh]);assert.equal(checked.verified,2);assert.equal(checked.reconciled,1);assert.equal(checked.insertAttempts,0);
 const absent={...known,permit:{...reviewPermit,flightInstanceId:"unknown-fixture-member"}};
 const unknown=await readback([absent,known]);assert.equal(unknown.verified,1);assert.equal(unknown.unverified,1);
 const held=await batch([absent,known]);assert.equal(held.verified,1);assert.equal(held.unverified,1);
 const attempted=await batch([{...absent,mode:"PUBLISH"}]);assert.equal(attempted.unverified,1);assert.equal(attempted.insertAttempts,0);
 assert.equal((await readback([fresh])).rejected,1);assert.equal(await n("SELECT count(*) FROM phase6_private.frozen_native_packet_v39 WHERE kind='PHASE7_SIGNED_REVIEW'"),preReviewCountBeforeIdempotence);
 console.log("UV022_AUTHENTIC_PRE_PUBLICATION_BATCH_EXACT_READBACK_AND_UNCERTAIN_NO_REPLAY_PASS");
 }
 const alreadyProof=await issueReviewedPreProofBatch({...sweepConfig,reviewer:async()=>{throw Error("existing proof must not be reissued")}});assert.equal(alreadyProof.alreadyVerified,1);assert.equal(alreadyProof.issued,0);
 console.log("UV022_AUTHENTIC_AUTOMATIC_REVIEW_SWEEP_EXACT_EXISTING_PROOF_NO_REISSUE_PASS");
 // Independent signed POST routes use the same reviewed transport table.
 // Their valid prior publication must not break PRE proof idempotence.
 assert.equal(await n("SELECT count(*) FROM phase6_private.frozen_native_packet_v39 WHERE kind='PHASE7_SIGNED_REVIEW'"),preReviewCountBeforeIdempotence);
 await assert.rejects(()=>publish({...proofInput,permit:{...reviewPermit,flightInstanceId:"foreign-permit"}}),/PRE_FIELD_PROOF_PERMIT/);
 // Existing wrong-permit bytes at the exact peer path are not absence.
 // Copy a signed fixture row under a different exact path; no production
 // data or real approvals involved. Retain it for this negative test.
 const peerPath="data-collection/phase5/frozen/p7review_"+hash(JSON.stringify(["PRE_PROOF",missingPeer.runDayIndex,researchDigest(missingPeer)]))+".json";
 const actualPath="data-collection/phase5/frozen/p7review_"+hash(JSON.stringify(["PRE_PROOF",reviewPermit.runDayIndex,researchDigest(reviewPermit)]))+".json";
 await q("INSERT INTO phase6_private.frozen_native_packet_v39(logical_path,kind,run_day_index,shard_index,reviewed_code_sha,manifest_sha256,rights_sha256,content_sha256,external_review_sha256,externally_reviewed_at_utc,retention_not_after_utc,payload_bytes,review_wire_bytes) SELECT $1,kind,run_day_index,shard_index,reviewed_code_sha,manifest_sha256,rights_sha256,content_sha256,external_review_sha256,externally_reviewed_at_utc,retention_not_after_utc,payload_bytes,review_wire_bytes FROM phase6_private.frozen_native_packet_v39 WHERE logical_path=$2",[peerPath,actualPath]);
 const heldPresence=await readProofPresence([missingPeer,reviewPermit],new AbortController().signal);
 assert.equal(heldPresence.get(researchDigest(missingPeer)),"UNVERIFIED");assert.equal(heldPresence.get(researchDigest(reviewPermit)),"VERIFIED");
 console.log("UV022_AUTHENTIC_PRE_PROOF_BATCH_DISTINGUISHES_ABSENT_INVALID_PRESENT_PASS");
 console.log("UV022_AUTHENTIC_V0106_PRE_PROOF_PUBLICATION_RESTART_LOST_ACK_READBACK_PASS");
 // Separate synthetic future T24 registry transport fixture. It tests
 // the actual V0101 historical table and restricted reader; it does not
 // represent a new acquired flight or actual scientific PRE.
 const t24Key=generateKeyPairSync("ed25519"),t24Content=hash("fixture native content review"),t24At=(await row("SELECT clock_timestamp() t")).t.getTime(),futureCutoff=iso(t24At+1200000),futureNative=iso(t24At+1200000+86400000),t24Version=reviewPermit.selectedTConfig.milestone+":"+reviewPermit.selectedTConfig.version+":"+reviewPermit.selectedTConfig.artifactHash;
 const t24PolicyObject={schema:"v39.phase6.delegated-daily-source-review-policy.v1",delegatedDailyPacketProductionApproved:true,approvedCodeSha:stable.reviewedCodeSha,manifestSha256:manifest,calendarSha256:cal,rightsSha256:rights,releaseSha256:release,frameSha256:frame,configSha256:cfg,nativePreFeatureReview:{approved:true,rightsSha256:rights,externalContentUseReviewSha256:t24Content},nativeLaterReview:{approved:true,nativeT24ReviewApproved:true,independentT24WitnessProtocolReviewed:true,reviewedWitnessOnlyRole:"phase5_fids_t24_witness_prod_20261107",frameSha256:frame,configSha256:cfg,laterReviewerFingerprintSha256:fingerprint(t24Key),selectedTConfig:reviewPermit.selectedTConfig,maximumPrivateRetentionHours:1,validFromUtc:iso(t24At-60000),validUntilUtc:iso(t24At+3600000)}};
 const t24PolicyBytes=Buffer.from(JSON.stringify(t24PolicyObject)),t24Policy={policyBytes:t24PolicyBytes,policySha256:hash(t24PolicyBytes),reviewerPublicKeyPem:pem(t24Key)};
 // The live day index's signature has a short fixture validity; retain
 // that exact current day pin while the separate T24 registry has its
 // own independently signed expiry.
 const futurePermit={...reviewPermit,flightInstanceId:"leg:p5v1:synthetic_t24_transport_only",selectedTNativeUtc:futureNative,reviewedSupplementalFeatureBundle:{externalSourceAndContentsReviewReceiptSha256:t24Content}};
 const futureWitness={expectedWitnessOnlyRole:"phase5_fids_t24_witness_prod_20261107",flightInstanceId:futurePermit.flightInstanceId,sourcePopulationQueryId:futurePermit.expectedSourcePopulationQueryId,expectedSourceResponseSha256:futurePermit.expectedSourceResponseSha256,expectedSourceQueryDigestSha256:query,expectedFrameSha256:frame,expectedConfigSha256:cfg,selectedTNativeUtc:futureNative,expectedT24CutoffUtc:futureCutoff,expectedSelectedTVersion:t24Version};
 const t24PacketBytes=Buffer.from(JSON.stringify({schema:"v39.phase5.github-native-t24-pre-witness-reviewed.v1",reviewedCodeSha:stable.reviewedCodeSha,independentNativeT24AndSourceReviewAttested:true,prePermit:futurePermit,witnessReview:futureWitness,reviewArtifactSha256:hash("synthetic t24 review artifact")}));
 const t24PacketPath="data-collection/phase5/frozen/t24p_uv022_transport_fixture.json",t24RegistryPath="data-collection/phase5/frozen/t24r_uv022_transport_fixture.json";
 const t24RegistryBytes=Buffer.from(JSON.stringify({schema:"v39.phase6.native-t24-private-registry.v1",runDayIndex:1,shardIndex:1,reviewedCodeSha:stable.reviewedCodeSha,manifestSha256:manifest,rightsSha256:rights,releaseSha256:release,sourceRegistryPath:registryPath,sourceRegistrySha256:hash(registryBytes),sourceReviewEvidenceSha256:registryEvidence,entries:[{filePath:t24PacketPath,packetSha256:hash(t24PacketBytes),flightInstanceId:futurePermit.flightInstanceId,queryDigestSha256:query,selectedTNativeUtc:futureNative,cutoffUtc:futureCutoff}]}));
 const t24Review={schema:"v39.phase6.native-t24-registry-ed25519.v1",audience:"HKcode22/ReplitTranvr:PHASE6_T24_NATIVE_PRE_REGISTRY_ONLY",logicalPath:t24RegistryPath,runDayIndex:1,shardIndex:1,registrySha256:hash(t24RegistryBytes),reviewedCodeSha:stable.reviewedCodeSha,manifestSha256:manifest,rightsSha256:rights,releaseSha256:release,policySha256:t24Policy.policySha256,reviewedAtUtc:iso(t24At),validUntilUtc:iso(t24At+1800000),retentionNotAfterUtc:iso(t24At+1800000),reviewerFingerprintSha256:fingerprint(t24Key)};
 const t24Wire=Buffer.from(JSON.stringify({review:t24Review,signatureBase64:sign(null,Buffer.from("HKcode22/ReplitTranvr:PHASE6_T24_NATIVE_PRE_REGISTRY:v1\n"+JSON.stringify(t24Review)),t24Key.privateKey).toString("base64")}));
 const insertT24=(path,kind,bytes,w)=>q("INSERT INTO phase6_private.frozen_native_packet_v39(logical_path,run_day_index,shard_index,kind,content_sha256,reviewed_code_sha,manifest_sha256,rights_sha256,external_review_sha256,externally_reviewed_at_utc,retention_not_after_utc,payload_bytes,review_wire_bytes) VALUES($1,1,1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)",[path,kind,hash(bytes),stable.reviewedCodeSha,manifest,rights,hash(t24Wire),iso(t24At),t24Review.retentionNotAfterUtc,bytes,w]);
 await insertT24(t24PacketPath,"T24_PRE_PACKET",t24PacketBytes,null);await insertT24(t24RegistryPath,"T24_PRE_DAY_REGISTRY",t24RegistryBytes,t24Wire);
 const t24Result=await readProductionSignedT24Roster({pool:privateReader.pool,trust:stable,scope:trust,runDayIndex:1,t24Policy});
 assert.equal(t24Result.status,"SIGNED_T24_PRE_ROSTER_VERIFIED_NO_GO");assert.equal(t24Result.selected,1);assert.equal(t24Result.privateEntries[0].packetSha256,hash(t24PacketBytes));assert.equal(t24Result.databaseWrites,0);
 console.log("UV022_AUTHENTIC_V0101_T24_REGISTRY_TRANSPORT_ONLY_NO_PROVIDER_PASS");
 const issuedAt=JSON.parse(Buffer.from(issued.privateProof.payloadBase64,"base64").toString("utf8")).issuedAtUtc;
 const verifiedProof=createPreFieldProofVerifier(fieldProofTrust)({permit:reviewPermit,wire:issued.privateProof,policy});
 assert.deepEqual(verifiedProof.bindFeatures(exactReview.features,issuedAt,exactReview.scope.sourceExpiresAtUtc).separatelyVerifiedFields,separate.map(x=>x.field));
 assert.equal(await n("SELECT count(*) FROM clean.phase5_cd_pre_task_v39 WHERE state='READY'"),readyBefore);
 assert.equal(await n("SELECT count(*) FROM clean.phase5_fids_physical_attempt_v39"),attemptBefore);
 assert.equal(await n("SELECT count(*) FROM clean.flight_snapshots"),0);
 console.log("UV022_AUTHENTIC_INDEPENDENT_PRE_PROOF_ISSUER_NO_MUTATION_PASS");
 const claimOptions={owner,allowedHorizons:["T-24h"],limit:2,leaseSeconds:120};
 {
 // An authenticated valid proof exists. Commissioning or live admission
 // read failure must hold BEFORE the actual claim connection is opened.
 let opens=0;
 const forbiddenWriter={connect:async()=>{opens++;throw Error("preflight must not claim")}};
 for(const gates of [{assertCommissioned:async()=>{throw Error("fixture commissioning unavailable")}},{liveAdmission:async()=>{throw Error("fixture admission unavailable")}}]){
  const deniedQueue=createProductionPreQueue({...queueConfig,...gates,pool:forbiddenWriter,prospectiveTiming});
  const deniedClaim=await deniedQueue.claim(nativeOnly,claimOptions);
  assert.equal(deniedClaim.status,"PRE_CLAIM_PREFLIGHT_UNAVAILABLE");assert.equal(deniedClaim.claimed,0);
 }
 assert.equal(opens,0);
 assert.equal(await n("SELECT count(*) FROM clean.phase5_cd_pre_task_v39 WHERE state='READY'"),readyBefore);
 console.log("UV022_AUTHENTIC_PRE_CLAIM_PREFLIGHT_FAILURE_NO_MUTATION_PASS");
 }
 const wrongTiming=createProductionPreQueue({...queueConfig,prospectiveTiming:{...prospectiveTiming,reviewSha256:hash("wrong timing review")}});
 const heldTiming=await wrongTiming.claim(entries,claimOptions);assert.equal(heldTiming.status,"PRE_TIMING_PROFILE_HELD");assert.equal(heldTiming.claimed,0);
 assert.equal(await n("SELECT count(*) FROM clean.phase5_cd_pre_task_v39 WHERE state='READY'"),readyBefore);
 const roster=await queue.claim(entries,claimOptions);
 assert.equal(roster.status,"PRE_CLAIMS_COMMITTED");assert.equal(roster.claimed,2);
 const nativeClaim=roster.privateClaims.find(c=>c.flightInstanceId.startsWith("leg:p5v1:"));assert.ok(nativeClaim);
 const nativePermit=JSON.parse(entries.find(e=>e.packetSha256===nativeClaim.packetSha256).bytes.toString("utf8")).prePermit;
 // Reject foreign original/review before any scientific mutation.
 await assert.rejects(async()=>prepareProductionPreMaterial({pool:sourcePool,sourceReadTrust,claim:nativeClaim,permit:{...nativePermit,expectedGithubSourceRunId:"987654321"}}),/PRE_PERMIT_SOURCE_BINDING/);
 await assert.rejects(async()=>prepareProductionPreMaterial({pool:sourcePool,sourceReadTrust,claim:{...nativeClaim,populationQueryId:"11111111-1111-4111-8111-111111111111"},permit:{...nativePermit,expectedSourcePopulationQueryId:"11111111-1111-4111-8111-111111111111"}}),/PRE_ORIGINAL_CUSTODY/);
 await assert.rejects(async()=>prepareProductionPreMaterial({pool:sourcePool,sourceReadTrust:{...sourceReadTrust,conditionalProtocolSha256:H("1")},claim:nativeClaim,permit:nativePermit}),/PRE_HISTORICAL_CONDITIONAL_SCOPE/);
 const prior=await prepareProductionPreMaterial({pool:sourcePool,sourceReadTrust,claim:nativeClaim,permit:nativePermit});
 assert.equal(prior.buildAt(prior.observedAtUtc).features.find(x=>x.featureName==="reported_pre_departure_status").value,"Expected");
 assert.deepEqual(prior.buildAt(prior.observedAtUtc).features,exactReview.features);
 assert.equal(await n("SELECT count(*) FROM clean.phase5_fids_physical_attempt_v39"),2);
 const conditionalClaim=roster.privateClaims.find(c=>c.flightInstanceId.startsWith("leg:g5a:"));assert.ok(conditionalClaim);
 assert.equal((await queue.preserve(conditionalClaim)).status,"PRE_FIELD_PROOF_MISMATCH");
 assert.equal(await n("SELECT count(*) FROM clean.phase5_cd_pre_task_v39 WHERE task_id=$1::bigint AND state='CLAIMED'",[conditionalClaim.taskId]),1);
 const [outcome,concurrent]=await Promise.all([queue.preserve(nativeClaim),queue.preserve(nativeClaim)]);
 assert.equal(concurrent.status,"PRE_CLAIM_ALREADY_PROCESSING");
 assert.ok(Number.isSafeInteger(outcome.readbackCutoffMarginMs)&&outcome.readbackCutoffMarginMs>0);
 assert.ok(Number.isSafeInteger(outcome.readbackExpiryMarginMs)&&outcome.readbackExpiryMarginMs>0);
 assert.equal(outcome.status,"PRE_FRAGMENT_VERIFIED_QUEUE_ACK_UNKNOWN_NO_REPLAY");assert.equal(outcome.scientificPreVerified,true);assert.equal(outcome.t24WitnessVerified,true);assert.equal(outcome.queueAcknowledged,false);assert.equal(ackAttempts,1);
 assert.equal(await n("SELECT count(*) FROM clean.phase5_t24_postcommit_witness_v39 WHERE snapshot_id=$1::bigint",[outcome.privateReceipt.snapshotId]),1);
 assert.equal(outcome.privateWitness.snapshotId,outcome.privateReceipt.snapshotId);
 console.log("UV022_AUTHENTIC_V0081_NATIVE_T24_SEPARATE_WITNESS_AND_READBACK_PASS");
 console.log("UV022_AUTHENTIC_V0124_V0125_PROSPECTIVE_EXACT_PROFILE_CLAIM_STAGE14_WITNESS_PASS");
 assert.equal((await queue.preserve(nativeClaim)).status,"HOLD_NO_REPLAY");assert.equal(ackAttempts,1);
 assert.equal(await n("SELECT count(*) FROM clean.phase5_cd_pre_task_v39 WHERE state='VERIFIED_ON_TIME'"),1);
 console.log("UV022_AUTHENTIC_S101_DIRECT_PHASE7_LOGIN_PRE_FRAGMENT_ON_TIME_READBACK_NO_REPLAY_PASS");
 console.log("UV022_AUTHENTIC_V0092_V0088_RESTRICTED_PRE_QUEUE_COMMITTED_ACK_LOSS_PRESERVES_SCIENCE_NO_REPLAY_PASS");
 assert.equal(hash(nativeOnly[0].bytes),nativeOnly[0].packetSha256);
 assert.equal(await n("SELECT count(*) FROM clean.phase5_cd_pre_task_v39 WHERE packet_sha256=$1 AND state='VERIFIED_ON_TIME'",[nativeOnly[0].packetSha256]),1);
 console.log("UV022_AUTHENTIC_V0106_DETACHED_PRE_PROOF_TO_ORIGINAL_TASK_AND_PACKET_B_PASS");
 console.log("UV022_AUTHENTIC_COMMITTED_SOURCE_TO_PRE_MATERIAL_NO_PROVIDER_PASS");
 const tasks=(await q("SELECT * FROM clean.phase5_cd_pre_task_v39 WHERE state='CLAIMED'")).rows;assert.equal(tasks.length,1);
 const snapshotWrite=async(c,t,s,features)=>{
  const result=await c.query("INSERT INTO clean.flight_snapshots(flight_instance_id,prediction_state,horizon,prediction_cutoff_utc,selected_t_milestone_utc,selected_t_version,population_query_id,fids_response_hash,frame_hash,config_hash,features_json,missingness_flags,builder_version,provenance_json) VALUES($1,'PRE_DEPARTURE',$2,$3,$4,$5,$6,$7,$8,$9,$10::jsonb,'{}'::jsonb,'uv022-contract-fixture','{}'::jsonb) RETURNING id::text AS id",[t.flight_instance_id,t.horizon,s.cutoffUtc,s.selectedNativeTUtc,s.selectedTVersion,proof.originalId,proof.responseHash,frame,cfg,JSON.stringify(features.map(x=>({name:x.featureName,value:x.value})))]);assert.equal(result.rowCount,1);return result.rows[0].id;
 };
 let committed=outcome.privateReceipt;
 for(const task of tasks){
  const shouldCommit=task.flight_instance_id.startsWith("leg:p5v1:");
  assert.equal((await row("SELECT clean.phase5_cd_mark_write_started_v39($1::bigint,$2,$3::bigint) AS ok",[task.task_id,owner,task.lease_generation])).ok,true);
  const client=await admin.connect();let receipt;
  try{
   await client.query("BEGIN ISOLATION LEVEL SERIALIZABLE READ WRITE");
   // The positive path uses the actual collector's admission function.
   // The negative path directly exercises the inner rollback primitive.
   if(!shouldCommit){
   const admit=await client.query("SELECT clean.phase5_cd_admit_stage14_pre_v39($1::bigint,$2,$3::bigint,$4,$5,$6,$7,$8::timestamptz,$9::timestamptz,$10,$11,$12) AS ok",[task.task_id,owner,task.lease_generation,task.packet_sha256,manifest,task.flight_instance_id,task.horizon,task.selected_native_t_utc,task.prediction_cutoff_utc,proof.originalId,proof.responseHash,rights]);
   assert.equal(admit.rows[0].ok,true);
   }
   const issued=(await client.query("SELECT clock_timestamp() AS t")).rows[0].t;
   const s={manifestSha256:manifest,rightsSha256:rights,queryDigestSha256:shouldCommit?query:hash("wrong fixture source query"),sourceResponseSha256:proof.responseHash,populationQueryId:proof.originalId,flightInstanceId:task.flight_instance_id,frameSha256:frame,configSha256:cfg,selectedTVersion:"departure.scheduledTime.utc:fixture:v39",runDayIndex:1,horizon:task.horizon,selectedNativeTUtc:task.selected_native_t_utc.toISOString(),cutoffUtc:task.prediction_cutoff_utc.toISOString(),issuedAtUtc:issued.toISOString(),sourceExpiresAtUtc:proof.sourceExpiresAtUtc};
   // Real source parser -> one as-of selector -> actual PRE/Packet B.
   // This uses only the fixture's synthetic source/rights review.
   const bodyReceipt={requestSha256:source.frame.sha256,bodySha256:proof.originalSha256,opportunityId:source.frame.opportunityId,manifestSha256:manifest,availableMs:Date.parse(proof.availableAtUtc),expiryMs:Date.parse(proof.sourceExpiresAtUtc),observedMs:issued.getTime()};
   const [draft]=draftFidsMembers(body,source.frame,bodyReceipt,[{memberKey:task.flight_instance_id,identityReviewed:true,rightsReviewed:true,conditionalScopeReviewed:true,cutoffMs:Date.parse(s.cutoffUtc),originIcao:"WSSS",destinationIcao:"OMAA",flightNumber:shouldCommit?"SQ123":"SQ789",providerRecordKey:shouldCommit?"native1":null,originalSelectedDepartureMs:Date.parse(s.selectedNativeTUtc)}]);
   const selection=selectBoundPreFeatures({memberKey:task.flight_instance_id,horizon:task.horizon,selectedNativeTUtc:s.selectedNativeTUtc,cutoffUtc:s.cutoffUtc,issuedAtUtc:s.issuedAtUtc,sourceDraft:draft,sourceRecordId:proof.responseHash});
   if(shouldCommit)assert.equal(selection.features.find(x=>x.featureName==="reported_pre_departure_status").value,"Expected");
   // Synthetic fixture purpose-bound field review only; actual production
   // must supply its independently authenticated field-proof list.
   const separate=["origin_icao","destination_icao"],features=selection.features;
   let inserted=false;
   const persist=()=>persistCanonicalPreInTransaction(client,{policy,scope:s,features,separatelyVerifiedFields:separate,insertSnapshot:async c=>{const id=await snapshotWrite(c,task,s,features);inserted=true;return id;}});
   if(shouldCommit){
    const claim={taskId:String(task.task_id),owner,generation:String(task.lease_generation),packetSha256:task.packet_sha256};
    receipt=await writeClaimedCanonicalPreInTransaction(client,{claim,scope:s,policy,features,separatelyVerifiedFields:separate});
    assert.equal(receipt.commitVerified,false);assert.ok(receipt.beforeCommitAtUtc);await client.query("COMMIT");committed=receipt;
   }
   else {await assert.rejects(persist());assert.equal(inserted,true);await client.query("ROLLBACK");}
  }catch(e){await client.query("ROLLBACK").catch(()=>{});throw e;}finally{client.release(true);}
 }
 assert.ok(committed);assert.ok(preWriteTiming);
 const readbackStart=performance.now();
 const independent=await admin.connect();
 try{
  await independent.query("BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY");
  const snap=await readClaimedCanonicalSnapshot(independent,committed);assert.equal(snap.snapshotVerified,true);assert.equal(snap.onTimeReadback,true);assert.equal(snap.canonicalFeatureSlots,16);assert.equal(snap.observedFeatureSlots+snap.missingFeatureSlots,16);
  assert.equal(snap.selectedFieldProvenanceReadbackVerified,true);
  assert.equal(snap.exactSelectedSourceValueReadback,true);
  assert.equal(snap.observedReadbackSelectedSlots,snap.observedFeatureSlots);
  assert.equal(snap.sourceOriginalAuthenticityIndependentlyCertifiedHere,false);
  // Authentic PostgreSQL 16 write -> COMMIT -> independent reader:
  // every observed source/time/selection fingerprint is retained in
  // existing temporary Packet A provenance_json, never as a Packet B
  // raw field or a new table. Missing feature provenance stays null.
  const p=(await independent.query("SELECT provenance_json FROM clean.flight_snapshots WHERE id=$1::bigint",[committed.snapshotId])).rows[0].provenance_json;
  assert.equal(p.builderVersion,"uv022-bound-pre-v1");
  assert.equal(p.issuedAtUtc,committed.issuedAtUtc);
  assert.equal(Object.keys(p.selectedFieldProvenance).length,16);
  assert.equal(p.selectedFieldProvenance.origin_icao.source,"AERODATABOX_FIDS");
  assert.match(p.selectedFieldProvenance.origin_icao.sourceVersionSha256,/^[a-f0-9]{64}$/);
  assert.match(p.selectedFieldProvenance.origin_icao.selectionSha256,/^[a-f0-9]{64}$/);
  assert.notEqual(p.selectedFieldProvenance.origin_icao.sourceVersionSha256,committed.sourceResponseSha256);
  for(const name of ["origin_metar_visibility_m","origin_taf_flight_category",
   "prior_aircraft_adsb_position_age_seconds","prior_aircraft_turnaround_minutes",
   "prior_route_departure_delay_median_minutes","prior_airport_departure_delay_median_minutes"])
   assert.equal(p.selectedFieldProvenance[name],null);
  // Busyness is counted from the same departure board, so it is present.
  assert.equal(p.selectedFieldProvenance.airport_congestion_1h.source,"REVIEWED_HISTORIC_CONTEXT");
  // Genuine disposable PostgreSQL source->PRE->commit->readback counts.
  // Optional sources are absent here: do not call synthetic missingness
  // a complete source-backed sixteen-feature observation. The one reviewed
  // context slot present is busyness, asserted by name above.
  assert.ok(snap.sourceFamilyCoverage.AERODATABOX_FIDS.observedSlots>0);
  assert.equal(snap.sourceFamilyCoverage.AERODATABOX_FIDS.observedSlots+snap.sourceFamilyCoverage.AERODATABOX_FIDS.missingSlots,6);
  for(const [family,expected] of [["NOAA_METAR",2],["NOAA_TAF",2],["ADSB_LOL",2]]){
   assert.deepEqual(snap.sourceFamilyCoverage[family],{observedSlots:0,missingSlots:expected});
  }
  assert.deepEqual(snap.sourceFamilyCoverage.REVIEWED_HISTORIC_CONTEXT,{observedSlots:1,missingSlots:3});
  const read=await readCanonicalCommittedPre(independent,committed);assert.equal(read.fragmentVerified,true);assert.equal(read.onTimeReadback,true);
  await independent.query("ROLLBACK");
  const timing={...preWriteTiming,independentReadbackMs:elapsed(readbackStart),
   readbackCutoffMarginMs:Date.parse(committed.cutoffUtc)-Date.parse(snap.observedAtUtc),
   readbackExpiryMarginMs:Date.parse(committed.sourceExpiresAtUtc)-Date.parse(snap.observedAtUtc)};
  const summary=formatCommittedPreTiming(timing);
  if(process.env.GITHUB_STEP_SUMMARY)appendFileSync(process.env.GITHUB_STEP_SUMMARY,summary);
  console.log("UV022_NATIVE_COMMITTED_PRE_TIMING "+JSON.stringify(timing));
 }finally{independent.release(true);}
 assert.equal(await n("SELECT count(*) FROM clean.flight_snapshots"),1);
 assert.equal(await n("SELECT count(*) FROM phase7_private.pre_fragment_v39"),1);
 assert.equal(await n("SELECT count(*) FROM phase7_private.pre_source_link_v39"),1);
 assert.equal(await n("SELECT count(*) FROM clean.phase5_cd_pre_admission_receipt_v39"),1);
 assert.equal(await n("SELECT count(*) FROM clean.phase5_cd_pre_task_v39 WHERE state='VERIFIED_ON_TIME'"),1);
 console.log("UV022_AUTHENTIC_V0088_SAME_TRANSACTION_PRE_PACKET_B_COMMIT_ROLLBACK_READBACK_PASS");
 {
 // LOCAL commissioning only; exact existing V0115/V0122 owner lineage.
 const dir=".uv022-contracts/migrations/staged",sql=v=>{const names=readdirSync(dir).filter(x=>x.startsWith(v+"__"));assert.equal(names.length,1);return readFileSync(dir+"/"+names[0],"utf8")};
 await q(sql("V0115"));
 await q("GRANT USAGE,CREATE ON SCHEMA phase7_private TO neondb_owner");
 await q("GRANT SELECT ON phase7_private.pre_fragment_v39,phase7_private.pre_source_link_v39,phase7_private.pre_preservation_policy_v39,clean.flight_snapshots,clean.phase5_cd_pre_task_v39,clean.phase5_fids_original_binding_v39,clean.phase5_fids_allowed_query_v39,clean.fids_query_response,clean.flight_population,clean.phase5_t24_postcommit_witness_v39 TO neondb_owner");
 await q("ALTER FUNCTION phase7_private.read_bound_conditional_t6_group_v39(text,bigint,text,text,integer,text,text,text) OWNER TO neondb_owner");
 const installer=new pg.Client({...config,user:"neondb_owner",password});await installer.connect();
 const scopedRole="phase7_post_scoped_prod20261120",scoped=await makeRole(scopedRole);
 await q("GRANT USAGE ON SCHEMA phase7_private TO "+scopedRole);
 try{
  await installer.query(sql("V0122"));
  await q("GRANT EXECUTE ON FUNCTION phase7_private.read_bound_conditional_t6_group_v39(text,bigint,text,text,integer,text,text,text,text) TO "+scopedRole);
  const {scientificReaderInstallSql}=await import("../scripts/uv022-owner-scientific-readers.mjs");
  await installer.query(scientificReaderInstallSql("pre"));
  await assert.rejects(installer.query(scientificReaderInstallSql("pre")),/EXISTING_OWNER_OR_ABSENT_FUNCTION_REQUIRED/);
  await installer.query("ROLLBACK");
 }finally{await installer.end()}
 console.log("UV022_AUTHENTIC_OWNER_V0131_INSTALL_EXACT_ACTOR_AND_REINSTALL_REFUSED_PASS");
 assert.equal(await n("SELECT has_any_column_privilege($1,'clean.fids_query_response','SELECT')::int",[scopedRole]),0);
 // V0131 must offer an exact SECURITY DEFINER read, never PUBLIC EXECUTE or
 // any direct underlying raw/task/fragment table privilege to the scoped actor.
 const signature="phase7_private.read_detached_t6_pre_commit_v39(text,text,text,text,integer,text,text,text,text)";
 const forbidden=["phase7_private.pre_fragment_v39","phase7_private.pre_source_link_v39","phase7_private.pre_preservation_policy_v39","phase7_private.derived_release_bundle_v39","clean.flight_snapshots","clean.flight_population","clean.fids_query_response","clean.phase5_fids_original_binding_v39","clean.phase5_fids_allowed_query_v39","clean.phase5_cd_pre_task_v39","clean.phase5_t24_postcommit_witness_v39"];
 assert.equal(await n("SELECT count(*) FROM pg_proc p CROSS JOIN LATERAL aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) acl WHERE p.oid=to_regprocedure($1) AND acl.grantee=0 AND acl.privilege_type='EXECUTE'",[signature]),0);
 assert.equal(await n("SELECT count(*) FROM unnest($2::text[]) v(rel) WHERE has_any_column_privilege($1,v.rel,'SELECT,INSERT,UPDATE,REFERENCES') OR has_table_privilege($1,v.rel,'DELETE,TRUNCATE,TRIGGER')",[scopedRole,forbidden]),0);
 // The attestation job checks its contract as this login, which may not use
 // schema clean. A no-access pin must still be confirmed, not end in 42501.
 const seen=await inspectRestrictedContracts({pool:scoped,tables:forbidden.map(relation=>({relation,select:false,insert:false,update:false,delete:false,truncate:false}))});
 assert.equal(seen.tableMatches,forbidden.length);assert.equal(seen.status,"RESTRICTED_CONTRACTS_MATCH");
 const c=await scoped.connect();try{
  const arguments9=[manifest,rights,query,nativeOnly[0].packetSha256,1,"WSSS",frame,H("0"),expectedConditionalId];
  const scopedQuery="SELECT * FROM phase7_private.read_detached_t6_pre_commit_v39($1,$2,$3,$4,$5,$6,$7,$8,$9)";
  for(const begin of ["BEGIN","BEGIN ISOLATION LEVEL READ COMMITTED READ ONLY"]){
   await c.query(begin);
   await assert.rejects(c.query(scopedQuery,arguments9),/P7_DETACHED_PRE_REQUIRES_STABLE_READONLY/);
   await c.query("ROLLBACK");
  }
  await c.query("BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY");
  const got=await c.query("SELECT * FROM phase7_private.read_detached_t6_pre_commit_v39($1,$2,$3,$4,$5,$6,$7,$8,$9)",[manifest,rights,query,nativeOnly[0].packetSha256,1,"WSSS",frame,H("0"),expectedConditionalId]);
  assert.equal(got.rowCount,0);await c.query("ROLLBACK");
 }finally{c.release(true)}
 // Genuine scoped reader and a synthetic exact T6 roster authentication
 // for a member without a committed T6 task: neither proof nor raw reader
 // may be contacted. Existing T24 facts are not relabeled as T6.
 const pending=JSON.parse(entries.find(e=>JSON.parse(e.bytes.toString()).prePermit.flightInstanceId===expectedConditionalId).bytes.toString());
 pending.schema="v39.phase5.github-conditional-standalone-later-pre-asof-reviewed.v1";
 pending.reviewArtifactSha256=hash("synthetic pending review");
 delete pending.witnessReview;delete pending.phase7FieldProof;
 const standaloneProtocol=hash("standalone prospective fixture"),v=pending.prePermit;
 v.horizon="T-6h";delete v.reviewedT24WitnessReceipt;
 v.reviewedStandaloneLaterNoT24={schema:"v39.phase5.standalone-later-asof-no-t24.v1",reviewedOriginalResponseSha256:v.expectedSourceResponseSha256,reviewedNativeTSemanticsSha256:v.independentlyReviewedNativeTEvidenceSha256,reviewedProtocolSha256:standaloneProtocol,missingT24Class:"HONEST_T24_UNOBSERVED_NOT_BACKFILLED",independentLaterAsOfAndMissingnessReviewAttested:true};
 const pendingBytes=Buffer.from(JSON.stringify(pending));
 let pendingPresenceReads=0;
 const changingPending={bytes:Buffer.from(pendingBytes),packetSha256:hash(pendingBytes)};
 const readPending=createProductionDetachedPreEvidenceReader({sourcePool:{connect:async()=>{throw Error("PENDING_MUST_NOT_OPEN_RAW")}},scopedPool:scoped,scope:{...trust,independentlyApprovedStandaloneProtocolSha256:standaloneProtocol},sourceReadTrust,packetPolicy:policy,fieldProofTrust,authenticatePacket:async()=>{changingPending.bytes.fill(0);return {authenticated:true,validUntilMs:Date.parse(v.selectedTNativeUtc)-21600000}},readArchivePresence:async()=>{pendingPresenceReads++;throw Error("PENDING_MUST_NOT_READ_ARCHIVE")},readArchivePresenceBatch:async()=>{pendingPresenceReads++;throw Error("PENDING_MUST_NOT_READ_ARCHIVE_BATCH")},readFieldProofBatch:async()=>{throw Error("PENDING_MUST_NOT_READ_PROOF")},readReviewedSupplemental:async()=>{throw Error("PENDING_MUST_NOT_READ_SUPPLEMENTAL")},assertCommissioned:async()=>true,signal:routeSignal});
 const pendingOutcome=await readPending(changingPending);
 assert.equal(pendingOutcome?.status,"DETACHED_PRE_ATTESTATION_NOT_ISSUED",JSON.stringify(pendingOutcome));
 assert.ok(["DEADLINE_PRESSURE_BEFORE_SCOPED_READ","NO_COMMITTED_SCOPED_ROW"].includes(pendingOutcome.reason),JSON.stringify(pendingOutcome));
 const pendingReaders=await readPending.prepareBatch([1,2].map(()=>({bytes:Buffer.from(pendingBytes),packetSha256:hash(pendingBytes)})));
 for(const reader of pendingReaders){const r=await reader();assert.equal(r.status,"DETACHED_PRE_ATTESTATION_NOT_ISSUED");assert.ok(["DEADLINE_PRESSURE_BEFORE_SCOPED_READ","NO_COMMITTED_SCOPED_ROW"].includes(r.reason))}
 assert.equal(pendingPresenceReads,0);
 console.log("UV022_AUTHENTIC_V0131_SCOPED_READ_INSTALLED_NATIVE_T24_AND_UNVERIFIED_CONDITIONAL_REFUSED_PASS");
 console.log("UV022_AUTHENTIC_PENDING_T6_NO_RAW_OR_PROOF_READ_PASS");
 }
 // New independently signed POST physical window. HTTP 503 is observed
 // separately from SOURCE 204; neither becomes a bound original or label.
 const newNow=(await row("SELECT clock_timestamp() AS at")).at.getTime(),newStart=Math.floor(newNow/1000)*1000-1000,newEnd=newStart+600000,newFrom=Math.floor((newNow-7200000)/60000)*60000;
 const pp2={...pp,airportIcao:"OMAA",airportIanaTimezone:"Asia/Dubai",plannedSourceFromUtc:iso(newFrom),plannedSourceToUtc:iso(newFrom+14400000),fromLocal:local4(newFrom),toLocal:local4(newFrom+14400000),dispatchStartUtc:iso(newStart),dispatchEndUtc:iso(newEnd)};
 pp2.physicalRequestSha256=existingPostRequestSha(pp2);
 const route2={...postRoute,requestSha256:pp2.physicalRequestSha256,airportIcao:pp2.airportIcao,airportIanaTimezone:pp2.airportIanaTimezone,plannedSourceFromUtc:pp2.plannedSourceFromUtc,plannedSourceToUtc:pp2.plannedSourceToUtc,fromLocal:pp2.fromLocal,toLocal:pp2.toLocal,postDispatchEarliestUtc:pp2.dispatchStartUtc,postDispatchHardLatestUtc:pp2.dispatchEndUtc};
 const review2={...postReview,requestSha256:route2.requestSha256,reviewedAtUtc:iso(newStart-120000),sourceAccessNotAfterUtc:iso(newStart-60000),validUntilUtc:iso(newEnd+600000),routeRetentionNotAfterUtc:iso(newEnd+3600000)};
 const input2={route:route2,wire:{review:review2,signatureBase64:sign(null,detachedPostReviewPreimage(review2),postKeys.privateKey).toString("base64")},githubRunId:run};
 const trust2={...postTrust,pins:{...postTrust.pins,expectedSourceAccessNotAfterUtc:review2.sourceAccessNotAfterUtc,policyValidFromUtc:iso(newStart-180000),policyValidUntilUtc:review2.routeRetentionNotAfterUtc,maximumRouteRetentionNotAfterUtc:review2.routeRetentionNotAfterUtc}};
 let postClaim=null;
 const lane=createProductionDetachedPostLane({...postRuntime,githubRunId:run,intervalMs:100,limit:2,parallelism:1,readReviewedRoutes:async()=>[{input:input2,trust:trust2}],consumeVerifiedCapture:async()=>{throw Error("no capture expected")},recordOutcomeOnce:async(c,o)=>{postClaim=c;return postSink(c,o)},requestImpl:(_url,_opts,callback)=>stub(503,callback)});
 const noPost=await lane.tick();assert.equal(noPost.outcomes.PROVIDER_SERVER_ERROR,1,JSON.stringify({status:noPost.status,outcomes:noPost.outcomes,selected:noPost.selected,processed:noPost.processed,rejected:noPost.rejected,expired:noPost.expired}));assert.equal(noPost.captured,0);assert.deepEqual(noPost.non200HttpStatusCounts,{"503":1});assert.deepEqual(noPost.recoveredNon200HttpStatusCounts,{});assert.equal(noPost.unacknowledgedOutcomes,0);
 assert.equal((await readProductionHttpOutcome({kind:"POST",readerPool:outcomeReader,reservationSha256:postClaim.attemptId,requestSha256:postClaim.opportunityId})).httpStatus,503);
 assert.equal((await lane.tick()).locallyHeld,1);assert.equal(noCalls,2);
 const restartHttp=await reconcileProductionDetachedPostCapture({input:input2,trust:trust2,sourcePool});
 assert.equal(restartHttp.status,"DETACHED_RESTART_HTTP_RECEIPT_VERIFIED_NO_REPLAY");
 assert.equal(restartHttp.httpStatus,503);assert.equal(restartHttp.originalVerified,false);assert.equal(restartHttp.databaseWrites,0);
 const receiptLane=createProductionDetachedPostRecoveryLane({sourcePool,signal:new AbortController().signal,intervalMs:100,limit:2,assertCommissioned:async()=>true,readReviewedRoutes:async()=>[{input:input2,trust:trust2}]});
 const receiptWake=await receiptLane.tick();
 assert.equal(receiptWake.verifiedHttpReceipts,1);assert.deepEqual(receiptWake.recoveredNon200HttpStatusCounts,{"503":1});assert.equal(receiptWake.providerCalls,0);assert.equal(receiptWake.databaseWrites,0);
 assert.equal((await receiptLane.tick()).verifiedHttpReceipts,0);
 assert.equal(noCalls,2);
 assert.equal(await n("SELECT count(*) FROM clean.phase5_http_non200_receipt_v39"),2);
 assert.equal(await n("SELECT count(*) FROM clean.phase5_fids_physical_attempt_v39"),2);
 assert.equal(await n("SELECT count(*) FROM clean.phase5_other_rest_physical_reservation_v39"),2);
 // The independent POST 503 consumes its own original reservation too.
 assert.equal(await n("SELECT sum(charged_reserved_units) FROM clean.phase5_fids_physical_attempt_v39"),4);
 assert.equal(await n("SELECT sum(approved_api_units) FROM clean.phase5_other_rest_physical_reservation_v39"),4);
 assert.equal(await n("SELECT sum(physically_reserved_units) FROM clean.phase5_fids_utc_rest_category_budget_v39 WHERE category='FIDS_BASE_UNITS'"),4);
 assert.equal(await n("SELECT sum(physically_reserved_units) FROM clean.phase5_fids_utc_rest_category_budget_v39 WHERE category='OUTCOME_REST_UNIT_BUDGET'"),4);
 assert.equal(await n("SELECT sum(physically_reserved_units) FROM clean.phase5_fids_utc_rest_category_budget_v39"),8);
 assert.equal(await n("SELECT physically_reserved_units FROM clean.phase5_fids_cycle_budget_v39"),4);
 assert.equal(await n("SELECT count(*) FROM clean.flight_snapshots"),1);
 assert.equal(await n("SELECT count(*) FROM clean.phase5_fids_original_binding_v39"),1);
 // Foreign request and fabricated success must never become an outcome.
 const wrongClaim={opportunityId:noQuery,attemptId:source.token,requestSha256:source.frame.sha256,status:"RESERVED_COMMITTED"};
 await assert.rejects(sourceSink(wrongClaim,{httpStatus:204,classification:"PROVIDER_NO_CONTENT"}),/HTTP_OUTCOME_UNVERIFIED/);
 assert.equal(await readProductionHttpOutcome({kind:"SOURCE",readerPool:outcomeReader,reservationSha256:noSource.token,requestSha256:hash("wrong request")}),null);
 assert.equal(await n("SELECT count(*) FROM clean.phase5_http_non200_receipt_v39"),2);
 // Reproduce the actual PostgreSQL trigger with owner privileges: failed
 // UPDATE/DELETE cannot erase the sole durable non-200 provider receipt.
 const immutableReceipt=await row("SELECT reservation_sha256 FROM clean.phase5_http_non200_receipt_v39 ORDER BY reservation_sha256 LIMIT 1");
 for(const mutation of [
  "UPDATE clean.phase5_http_non200_receipt_v39 SET http_status=429 WHERE reservation_sha256=$1",
  "DELETE FROM clean.phase5_http_non200_receipt_v39 WHERE reservation_sha256=$1"
 ]){
  await assert.rejects(q(mutation,[immutableReceipt.reservation_sha256]),/P5_IRREVERSIBLE_PHYSICAL_RESERVATION/);
  assert.equal(await n("SELECT count(*) FROM clean.phase5_http_non200_receipt_v39"),2);
 }
 console.log("UV022_AUTHENTIC_V0130_RECEIPT_UPDATE_DELETE_IMMUTABLE_PASS");
 console.log("UV022_AUTHENTIC_V0130_SOURCE_204_POST_503_RESTRICTED_RECEIPTS_RESTART_READBACK_NO_PROVIDER_PASS");


 // Independent existing-queue owner: synthetic fixture rows are inserted
 // READY under the authentic V0087 trigger, then transitioned normally.
 // Do not change any real study or installed role. Unknown writes cannot
 // be reclaimed even when a later scheduled reaper runs.
 const recoveryClock=(await row("SELECT clock_timestamp() AS at")).at.getTime(),recoveryCutoff=iso(recoveryClock+300000);
 const recoveryIds=[];
 for(const suffix of ["unstarted","unknown","active"]){
  const x=await row("INSERT INTO clean.phase5_cd_pre_task_v39(manifest_sha256,flight_instance_id,horizon,selected_native_t_utc,prediction_cutoff_utc,packet_sha256,source_population_query_id,source_response_sha256,reviewed_source_rights_sha256,source_expires_at_utc) VALUES($1,$2,'T-6h',$3,$4,$5,$6,$7,$8,$9) RETURNING task_id::text id",[manifest,"leg:uv022:lease:"+suffix,iso(recoveryClock+300000+21600000),recoveryCutoff,hash("lease "+suffix),proof.originalId,proof.responseHash,rights,iso(recoveryClock+3600000)]);
  recoveryIds.push(x.id);
  await q("UPDATE clean.phase5_cd_pre_task_v39 SET state='CLAIMED',lease_owner='fixture-recovery',lease_generation=1,lease_until_utc=$2 WHERE task_id=$1",[x.id,iso(recoveryClock+(suffix==="active"?180000:-1000))]);
  if(suffix==="unknown")await q("UPDATE clean.phase5_cd_pre_task_v39 SET state='WRITE_STARTED_UNKNOWN',first_write_started_at_utc=clock_timestamp() WHERE task_id=$1",[x.id]);
 }
 const reapArgs={pool:preBase,assertAdmitted:async()=>true,signal:new AbortController().signal};
 const recovery=await reapProductionPreLeasesOnce(reapArgs);
 const moved=new Map(recovery.taskResults.map(x=>[x.taskId,x.state]));
 assert.equal(moved.get(recoveryIds[0]),"READY");assert.equal(moved.get(recoveryIds[1]),"QUARANTINED");assert.equal(moved.has(recoveryIds[2]),false);
 assert.equal(recovery.providerCalls,0);assert.equal(recovery.unknownWriteAutomaticallyRetried,false);
 const states=await q("SELECT task_id::text id,state,lease_generation::text generation FROM clean.phase5_cd_pre_task_v39 WHERE task_id=ANY($1::bigint[])",[recoveryIds]);
 const byRecoveryId=new Map(states.rows.map(x=>[x.id,x]));
 assert.equal(byRecoveryId.get(recoveryIds[0]).generation,"2");assert.equal(byRecoveryId.get(recoveryIds[1]).state,"QUARANTINED");assert.equal(byRecoveryId.get(recoveryIds[2]).state,"CLAIMED");
 const nextRecovery=await reapProductionPreLeasesOnce(reapArgs);
 assert.equal(nextRecovery.taskResults.some(x=>recoveryIds.includes(x.taskId)),false);
 console.log("UV022_AUTHENTIC_EXISTING_QUEUE_LEASE_REAPER_READY_QUARANTINE_NO_REPLAY_PASS");
 // Direct-login restricted sessions may return to their role-specific pool
 // after an acknowledged transaction. Recheckout revalidates the same role;
 // a lost terminal acknowledgement destroys the client instead of reusing it.
 const directBundlePgPool=new pg.Pool({...config,user:"phase7_bundle_reader_prod20261120",password:"uv022_bundle_fixture_only",max:1});pools.push(directBundlePgPool);
 const directBundleReadPool={connect:async()=>bindRestrictedRoleClientRelease(await directBundlePgPool.connect(),true)};
 const readDirectBackend=()=>discardedTransaction(directBundleReadPool,"BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY",true,async c=>{
  const x=(await c.query("SELECT current_database() db,current_user actor,session_user login,current_setting('server_version_num')::int version,current_setting('transaction_read_only') ro,pg_backend_pid() pid")).rows[0];
  assert.equal(x.db,"neondb");assert.equal(x.actor,"phase7_bundle_reader_prod20261120");assert.equal(x.login,x.actor);assert.equal(x.version>=160000&&x.version<170000,true);assert.equal(x.ro,"on");return x.pid;
 });
 const reusedPid=await readDirectBackend();
 assert.equal(await readDirectBackend(),reusedPid,"confirmed read-only transaction reuses the same authenticated PG16 backend");
 const uncertainDirectPool={connect:async()=>{
  const c=bindRestrictedRoleClientRelease(await directBundlePgPool.connect(),true),query=c.query.bind(c);
  c.query=async(sql,args)=>{const result=await query(sql,args);if(sql==="COMMIT")throw Error("synthetic lost COMMIT acknowledgement");return result};
  return c;
 }};
 await assert.rejects(discardedTransaction(uncertainDirectPool,"BEGIN",false,async c=>{await c.query("SELECT 1")} ),/synthetic lost COMMIT acknowledgement/);
 const postUncertainPid=await readDirectBackend();
 assert.notEqual(postUncertainPid,reusedPid,"uncertain terminal acknowledgement destroys the prior backend");
 console.log("UV022_AUTHENTIC_PG16_DIRECT_ROLE_ACKNOWLEDGED_SESSION_REUSE_AND_UNKNOWN_ACK_DESTROY_PASS");
 // Expire the same signed day used by the retained PRE cohort only after
 // every existing day-1 SOURCE/T24 reader in this fixture has completed.
 // The independent detached route remains recoverable through its existing
 // no-provider archive reader without reopening that signed day index.
 const dayOneExpiryNow=Date.parse((await row("SELECT clock_timestamp() AS now")).now),dayOneReviewUntil=iso(dayOneExpiryNow+5000);
 const dayOnePostEntry={...epochEntry(postRouteDay,"detached-post-route-expiry"),lane:"POST",sourceRegistryFilePath:route.filePath,
  sourceRegistrySha256:route.fileSha256,publishedAtUtc:iso(dayOneExpiryNow-2000),notBeforeUtc:iso(dayOneExpiryNow-1000),hardLatestUtc:iso(dayOneExpiryNow+60000)};
 await putIndex(3,currentSha,[route,laterRoute,dayOnePostEntry],{runDayIndex:postRouteDay,reviewedAtUtc:iso(dayOneExpiryNow-1000),validUntilUtc:dayOneReviewUntil,retentionNotAfterUtc:expiry});
 assert.equal((await readProductionSignedDay({pool:privateReader.pool,trust:stable,runDayIndex:postRouteDay})).revision,3);
 let dayOneReviewExpired=false;
 for(let i=0;i<500;i++){
  const at=Date.parse((await row("SELECT clock_timestamp() AS now")).now);
  if(at>Date.parse(dayOneReviewUntil)){dayOneReviewExpired=true;break}
  await sleep(20);
 }
 assert.equal(dayOneReviewExpired,true,"fixture DB clock must pass same-day signed index review expiry");
 assert.equal((await readProductionSignedDay({pool:privateReader.pool,trust:stable,runDayIndex:postRouteDay})).status,"SIGNED_DAY_REVIEW_EXPIRED_NO_REPLAY");
 const routeAfterSameDayExpiry=await scan(createProductionDetachedPostRouteReader({...routeArchive,pool:privateReader.pool,mode:"RECOVER"}));
 assert.equal(routeAfterSameDayExpiry.length,1);assert.deepEqual(routeAfterSameDayExpiry[0].input,postInput);
 console.log("UV022_AUTHENTIC_SAME_DAY_SIGNED_INDEX_EXPIRY_DETACHED_ROUTE_RECOVERY_NO_REOPEN_PASS");
 // S140: real V0097 two-namespace trial, rolled back before leaving CI.
 {const {buildCycleEpochNamespaceCandidate}=await import("../scripts/uv022-cycle-epoch-namespace.mjs");
  const {probeCycleEpochNamespace}=await import("./cycle-epoch-namespace-pg16.mjs");
  const client=await admin.connect();try{await probeCycleEpochNamespace({client,assert,build:buildCycleEpochNamespaceCandidate,c1:manifest,c2:hash("fixture second study"),hash})}finally{client.release(true)}}
 // S141 separate B0062 namespace trial; no live install or new roles.
 {const {buildCycleCalendarDrawNamespaceCandidate}=await import("../scripts/uv022-cycle-calendar-draw-namespace.mjs");
  const {probeCycleCalendarDrawNamespace}=await import("./cycle-calendar-draw-namespace-pg16.mjs");
  const client=await admin.connect();try{await probeCycleCalendarDrawNamespace({client,assert,build:buildCycleCalendarDrawNamespaceCandidate,c1:cal,c2:hash("fixture second calendar")})}finally{client.release(true)}}
 // S174: actual B0062 authority history candidate, transaction rollback only.
 {const {buildCycleAuthorityHistoryCandidate}=await import("../scripts/uv022-cycle-authority-history.mjs");
  const {probeCycleAuthorityHistory}=await import("./cycle-authority-history-pg16.mjs");
  const client=await admin.connect();try{await probeCycleAuthorityHistory({client,assert,build:buildCycleAuthorityHistoryCandidate,c1:{manifestSha256:manifest,calendarSha256:cal},c2:{manifestSha256:hash("fixture successor authority"),calendarSha256:hash("fixture successor authority calendar")}})}finally{client.release(true)}}
 // S236: original private expiry must remain callable for exact archived C1 after C2 rollover.
 {const {buildCycleEpochNamespaceCandidate}=await import("../scripts/uv022-cycle-epoch-namespace.mjs");
  const {buildCycleAuthorityHistoryCandidate}=await import("../scripts/uv022-cycle-authority-history.mjs");
  const {buildCycleRetentionCandidate}=await import("../scripts/uv022-cycle-retention-candidate.mjs");
  const {probeCycleRetention}=await import("./cycle-retention-pg16.mjs");
  const client=await admin.connect();try{await probeCycleRetention({client,assert,build:buildCycleRetentionCandidate,buildNamespace:buildCycleEpochNamespaceCandidate,buildHistory:buildCycleAuthorityHistoryCandidate,c1:{manifestSha256:manifest,calendarSha256:cal},c2:{manifestSha256:hash("fixture retention successor"),calendarSha256:hash("fixture retention successor calendar")},hash})}finally{client.release(true)}}
 // S190 authentic owner-only rollover; no application actor gets a grant.
 {const {buildCycleAuthorityHistoryCandidate}=await import("../scripts/uv022-cycle-authority-history.mjs");
  const {buildCycleAuthorityRolloverCandidate}=await import("../scripts/uv022-cycle-authority-rollover.mjs");
  const {probeOwnerRollover}=await import("./cycle-authority-owner-pg16.mjs");
  // Fixture-only ownership transfer; original owner restored after rollback.
  await q("GRANT CREATE ON SCHEMA clean TO neondb_owner");
  await q("ALTER TABLE clean.adb_phase6_authorization OWNER TO neondb_owner");
  const c=new pg.Client({...config,user:"neondb_owner",password});
  try{await c.connect();await probeOwnerRollover({client:c,assert,buildHistory:buildCycleAuthorityHistoryCandidate,buildRollover:buildCycleAuthorityRolloverCandidate,c1:{manifestSha256:manifest,calendarSha256:cal},c2:{manifestSha256:hash("fixture owner successor manifest"),calendarSha256:hash("fixture owner successor calendar")},hash})}
  finally{await c.end();await q("ALTER TABLE clean.adb_phase6_authorization OWNER TO postgres");await q("REVOKE CREATE ON SCHEMA clean FROM neondb_owner")}
  for(const role of [roleSource,rolePost,writerRole,readerRole])assert.equal(await n("SELECT (has_table_privilege($1,'clean.adb_phase6_authorization','UPDATE') OR has_table_privilege($1,'clean.adb_phase6_authorization','INSERT') OR has_table_privilege($1,'clean.adb_phase6_authorization','DELETE'))::int",[role]),0);
 }
 // S248: combined successor migration bundle, first real execution of all
 // five G11/G14/G16 candidate builders together, in one transaction. A
 // read-only production ownership check (owner psql, 2026-12-25) confirmed
 // neondb_owner already owns every table the bundle touches in real
 // production, so this fixture transfers ownership of all five (not just
 // adb_phase6_authorization, as the narrower single-builder probe above
 // does) to match production exactly. Rollback-only; no production install.
 {const {compileDisabledSuccessorMigration}=await import("../scripts/uv022-successor-migration-bundle.mjs");
  const {probeSuccessorMigrationBundle}=await import("./successor-migration-bundle-pg16.mjs");
  const bundleTables=["clean.adb_phase6_authorization","clean.adb_phase6_calendar_day","clean.adb_sampling_draw","phase6_private.signed_run_day_epoch_claim_v39","phase6_private.signed_run_day_index_revision_v39"];
  await q("GRANT CREATE ON SCHEMA clean TO neondb_owner");
  for(const t of bundleTables)await q("ALTER TABLE "+t+" OWNER TO neondb_owner");
  const c=new pg.Client({...config,user:"neondb_owner",password});
  try{await c.connect();await probeSuccessorMigrationBundle({client:c,assert,compile:compileDisabledSuccessorMigration,c1:{manifestSha256:manifest,calendarSha256:cal},c2:{manifestSha256:hash("fixture bundle successor manifest"),calendarSha256:hash("fixture bundle successor calendar")},hash})}
  finally{await c.end();for(const t of bundleTables)await q("ALTER TABLE "+t+" OWNER TO postgres");await q("REVOKE CREATE ON SCHEMA clean FROM neondb_owner")}
 }
 console.log("UV022_AUTHENTIC_B0062_V0078_V0079_V0080_V0082_V0083_V0103_V0104_V0107_V0129_PG16_55_OVERDUE_RECOVERY_ONE_SOURCE_ONE_POST_EXACT_ORIGINAL_AND_MEMBERS_NO_PROVIDER");
}finally{await Promise.all(pools.map(p=>p.end()));await admin.end();}
