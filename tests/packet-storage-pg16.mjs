// Disposable exact historical Phase7 DDL compatibility, not production
// commissioning or a claim that Stage14 already invokes this writer.
import assert from "node:assert/strict";
import {randomUUID,createHash} from "node:crypto";
import pg from "pg";
import {buildCanonicalPreFragment,buildWitnessedConditionalBundle,buildStandaloneConditionalBundle,validateCanonicalConditionalBundle,validateCanonicalPreFragment,readRetainedCanonicalPreFragment,readRetainedCanonicalPreBatch,settleCanonicalConditionalBundle,reconcileCanonicalConditionalBundle,createProductionConditionalSettlementLane,auditRetainedConditionalResearch,auditRetainedResearch,persistProtectedConditionalSettlement,prepareRetainedConditionalResearchCandidate} from "../server/collection/packet.mjs";
import {cfg,policy,scope,evidence,stored} from "./packet-fixture.mjs";
if(process.env.GITHUB_ACTIONS!=="true"||process.env.PGPASSWORD!=="uv022_disposable_fixture_only"||process.env.DATABASE_URL||process.env.AERODATABOX_API_KEY||process.env.RAPIDAPI_KEY)throw Error("DISPOSABLE_PACKET_STORAGE_ONLY");
const db=new pg.Client({host:"127.0.0.1",port:5432,user:"postgres",database:"neondb",password:process.env.PGPASSWORD,ssl:false,connectionTimeoutMillis:5000});
const h=x=>createHash("sha256").update(x).digest("hex");
const pools=[];
try{
 await db.connect();
 const check=(await db.query("SELECT current_database() db,current_setting('server_version_num')::int ver")).rows[0];assert.equal(check.db,"neondb");assert.equal(Math.floor(check.ver/10000),16);
 // Existing distinct actor contract, installed only in this guarded
 // disposable fixture. No live grants or role provisioning.
 const makePool=async(role,privilege)=>{
  // Created once in the guarded local production-contract-pg16.sh.
  const check=(await db.query("SELECT has_table_privilege($1,'phase7_private.derived_release_bundle_v39',$2) AS granted",[role,privilege])).rows[0];assert.equal(check.granted,true);
  const pool=new pg.Pool({host:"127.0.0.1",port:5432,database:"neondb",user:role,password:"uv022_bundle_fixture_only",ssl:false,max:1});pools.push(pool);return pool;
 };
 const writer=await makePool("phase7_bundle_writer_prod20261120","INSERT"),reader=await makePool("phase7_bundle_reader_prod20261120","SELECT");
 const reviewClock=(await db.query("SELECT clock_timestamp() AS at")).rows[0].at;
 const authority={reviewedAtUtc:reviewClock.toISOString(),authorityExpiresAtUtc:new Date(reviewClock.getTime()+60000).toISOString(),liveAdmission:async()=>true,signal:new AbortController().signal};
 // Fixture-only direct table insert tests shape and exact bytes. Real
 // PRE admission via persist_bound_pre_fragment_v39 remains a separate test.
 const group=randomUUID(),fragments=[];
 const preReaderLogin="phase7_pre_reader_uv022_fixture",preReaderPool=new pg.Pool({host:"127.0.0.1",port:5432,database:"neondb",user:preReaderLogin,password:"uv022_contract_fixture_only",ssl:false,max:1});pools.push(preReaderPool);
 const retainedReader={connect:async()=>{const c=await preReaderPool.connect();try{await c.query("SET ROLE phase7_pre_reader_prod20261120");return c}catch(e){c.release(true);throw e}}};
 for(const horizon of ["T-24h","T-6h"]){
  const s=scope(horizon),f=buildCanonicalPreFragment(policy,s,[evidence(s,"provider_revised_departure_utc",s.selectedNativeTUtc,"AERODATABOX_FIDS")]),row=f.packet.rows[0];
  const canonical=(await db.query("SELECT phase7_private.canonical_pre_jsonb_v39($1::jsonb) bytes",[f.bytes])).rows[0].bytes;assert.equal(canonical,f.bytes);
  await db.query("INSERT INTO phase7_private.pre_fragment_v39(row_id,group_id,horizon,cohort_bucket,split,contract_sha256,profile_sha256,research_expiry_utc,packet_sha256,packet_bytes) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)",[row.releaseRowId,group,horizon,row.cohortBucket,row.split,cfg.review.contractSha256,cfg.review.profileSha256,cfg.contract.researchExpiryUtc,f.packetSha256,Buffer.from(f.bytes)]);
  const read=(await db.query("SELECT packet_sha256,packet_bytes FROM phase7_private.pre_fragment_v39 WHERE row_id=$1",[row.releaseRowId])).rows[0];assert.equal(read.packet_sha256,h(read.packet_bytes));assert.equal(read.packet_bytes.toString(),f.bytes);
  const storedFragment={...stored(f,group),packet:JSON.parse(read.packet_bytes.toString())};assert.deepEqual(validateCanonicalPreFragment(policy,storedFragment),row);
  const ref={rowId:row.releaseRowId,groupId:group,packetSha256:f.packetSha256,horizon};
  assert.equal((await db.query("SELECT count(*)::int n FROM phase7_private.pre_source_link_v39 WHERE row_id=$1",[row.releaseRowId])).rows[0].n,0);
  const input={reader:retainedReader,expectedLogin:preReaderLogin,policy,reference:ref,assertCommissioned:async()=>true,signal:new AbortController().signal};
  const retained=await readRetainedCanonicalPreFragment(input);assert.equal(retained.fragmentVerified,true);assert.equal(retained.originalPreRead,false);assert.equal(retained.scientificLabelQualified,false);assert.equal(retained.databaseWrites,0);assert.equal(retained.providerCalls,0);assert.deepEqual(retained.privateFragment.packet,storedFragment.packet);assert.equal(Object.hasOwn(JSON.parse(JSON.stringify(retained)),"privateFragment"),false);
  await assert.rejects(readRetainedCanonicalPreFragment({...input,reference:{...ref,packetSha256:h("wrong retained fragment")}}),/RETAINED_FRAGMENT_IDENTITY/);
  assert.equal((await readRetainedCanonicalPreFragment({...input,assertCommissioned:async()=>false})).status,"RETAINED_FRAGMENT_HOLD");
  fragments.push(retained.privateFragment);
 }
 console.log("UV022_AUTHENTIC_RETAINED_FRAGMENT_NO_SOURCE_LINK_EXACT_READER_PASS");
 const refs=fragments.map(f=>({rowId:f.packet.rows[0].releaseRowId,groupId:f.groupId,packetSha256:f.packetSha256,horizon:f.packet.rows[0].horizon}));
 let fragmentCheckouts=0;
 const batchReader={connect:async()=>{fragmentCheckouts++;return retainedReader.connect()}};
 const batchCfg={reader:batchReader,expectedLogin:preReaderLogin,policy,assertCommissioned:async()=>true,signal:new AbortController().signal};
 const missingRef={...refs[0],rowId:randomUUID()},foreign={...refs[0],packetSha256:h("wrong retained peer")};
 const batch=await readRetainedCanonicalPreBatch({...batchCfg,references:[...refs,missingRef]});
 assert.equal(fragmentCheckouts,1);assert.equal(batch.verified,refs.length);assert.equal(batch.missing,1);assert.equal(batch.status,"RETAINED_FRAGMENT_PARTIAL_READBACK");assert.deepEqual(batch.privateFragments.map(f=>f.packetSha256).sort(),fragments.map(f=>f.packetSha256).sort());
 assert.equal(Object.hasOwn(JSON.parse(JSON.stringify(batch)),"privateFragments"),false);
 const conflict=await readRetainedCanonicalPreBatch({...batchCfg,references:[...refs,foreign]});
 assert.equal(conflict.conflicts,1);assert.equal(conflict.verified,refs.length-1);assert.equal(conflict.privateFragments.some(f=>f.packetSha256===refs[0].packetSha256),false);
 const denied=await readRetainedCanonicalPreBatch({...batchCfg,references:refs,assertCommissioned:async()=>false});
 assert.equal(denied.status,"RETAINED_FRAGMENT_HOLD");assert.equal(fragmentCheckouts,2);
 // Malformed optional references never invoke an accessor and never erase
 // independently valid Packet B fragments from one bounded DB read.
 const getterRef={...refs[0]};
 Object.defineProperty(getterRef,"rowId",{enumerable:true,get(){throw Error("getter should not execute")}});
 const proxyRef=new Proxy({...refs[0]},{ownKeys(){throw Error("hostile reference")}});
 const isolated=await readRetainedCanonicalPreBatch({...batchCfg,references:[getterRef,proxyRef,...refs]});
 assert.equal(isolated.status,"RETAINED_FRAGMENT_PARTIAL_READBACK");
 assert.equal(isolated.rejected,2);
 assert.equal(isolated.verified,refs.length);
 assert.equal(isolated.missing,0);
 assert.equal(fragmentCheckouts,3);
 console.log("UV022_AUTHENTIC_RETAINED_FRAGMENT_BATCH_EXACT_PINS_NO_LINK_ONE_CONNECTION_PASS");
 const x=buildWitnessedConditionalBundle(policy,fragments,{policySha256:h("synthetic conditional policy"),associationReviewSha256:h("synthetic association"),value:1}),args=[group,x.bundleSha256,h("synthetic approval"),x.rowCount,x.researchExpiryUtc,Buffer.from(x.bytes)];
 const result=await settleCanonicalConditionalBundle({writer,reader,policy,bundle:x.bundle,approvalSha256:args[2],...authority});
 assert.equal(result.independentlyReadBack,true);assert.equal(result.databaseWrites,1);
 const again=await settleCanonicalConditionalBundle({writer,reader,policy,bundle:x.bundle,approvalSha256:args[2],...authority});
 assert.equal(again.databaseWrites,0);assert.equal(again.independentlyReadBack,true);
 await assert.rejects(reconcileCanonicalConditionalBundle({reader,policy,bundle:x.bundle,approvalSha256:h("wrong approval")}),/BUNDLE_READBACK_CONFLICT/);
 let qaCheckouts=0;
 const qaReader={connect:async()=>{qaCheckouts++;return reader.connect()}};
 const qaArgs={reader:qaReader,policy,entries:[{bundle:x.bundle,approvalSha256:args[2]}],conditionalPolicySha256:h("synthetic conditional policy"),assertCommissioned:async()=>true,signal:new AbortController().signal};
 const qa=await auditRetainedConditionalResearch(qaArgs);
 assert.equal(qaCheckouts,1);assert.equal(qa.storageReadbackVerified,true);assert.equal(qa.uniquePreRows,2);assert.equal(qa.conditionalEnvelopeRows,1);assert.equal(qa.physicalGateOutLabels,0);assert.equal(qa.trainingAuthorized,false);
 assert.equal(JSON.stringify(qa).includes(group),false);
 await assert.rejects(auditRetainedConditionalResearch({...qaArgs,assertCommissioned:async()=>false}),/RESEARCH_READBACK_ADMISSION/);
 assert.equal(qaCheckouts,1);
 await assert.rejects(auditRetainedConditionalResearch({...qaArgs,entries:[{bundle:x.bundle,approvalSha256:h("different approval")}]}),/RESEARCH_READBACK_MISSING_OR_CONFLICT/);
 assert.equal(qaCheckouts,2);
 console.log("UV022_AUTHENTIC_P7_QA_EXACT_BUNDLE_READBACK_NO_PROVIDER_PASS");
 const candidate=await prepareRetainedConditionalResearchCandidate({...qaArgs,reader});
 assert.equal(candidate.storageReadbackVerified,true);assert.equal(candidate.conditionalCandidateRows,1);
 assert.equal(candidate.privateDevelopment.train.length+candidate.privateDevelopment.validation.length,1);
 assert.equal(candidate.trainingAuthorized,false);assert.equal(candidate.datasetReleaseAuthorized,false);
 assert.equal(candidate.privateReviewManifest.manifest.selectedPins.train.length+candidate.privateReviewManifest.manifest.selectedPins.validation.length,1);
 assert.equal(JSON.stringify(candidate).includes(group),false);
 await assert.rejects(prepareRetainedConditionalResearchCandidate({...qaArgs,reader,entries:[{bundle:x.bundle,approvalSha256:h("wrong candidate approval")}]}),/RESEARCH_CANDIDATE_INCOMPLETE/);
 console.log("UV022_AUTHENTIC_P7_CONDITIONAL_CANDIDATE_EXACT_READBACK_PRIVATE_NO_RELEASE_PASS");
 // Joint read uses the existing independent readers. Duplicate PRE rows
 // represented by both stored fragments and bundle count only once.
 const jointArgs={fragmentReader:retainedReader,expectedLogin:preReaderLogin,bundleReader:reader,policy,references:refs,entries:qaArgs.entries,conditionalPolicySha256:qaArgs.conditionalPolicySha256,assertCommissioned:async()=>true,signal:new AbortController().signal};
 const joint=await auditRetainedResearch(jointArgs);
 assert.equal(joint.status,"P7_QA_SELECTED_RETAINED_READBACK_NO_GO");assert.equal(joint.storageReadbackVerified,true);
 assert.equal(joint.readbackFragments,2);assert.equal(joint.readbackBundles,1);assert.equal(joint.uniquePreRows,2);assert.equal(joint.conditionalEnvelopeRows,1);assert.equal(joint.crossRoleAtomicSnapshot,false);
 assert.equal(joint.trainingAuthorized,false);assert.equal(joint.physicalGateOutLabels,0);assert.equal(JSON.stringify(joint).includes(group),false);
 // Authentic independent PG16 role readback -> exact retained T-6 PRE
 // original + witnessed conditional POST bundle -> private P7-1
 // development candidate. Neither a synthetic bundle count nor the POST
 // reader's own Packet B copy may substitute for original PRE custody.
 const jointCandidate=await prepareRetainedConditionalResearchCandidate({
  ...qaArgs,fragmentReader:retainedReader,expectedLogin:preReaderLogin,
  references:refs,reader,signal:new AbortController().signal});
 assert.equal(jointCandidate.storageReadbackVerified,true);
 assert.equal(jointCandidate.conditionalCandidateRows,1);
 assert.equal(jointCandidate.selectedFragments,2);
 assert.equal(jointCandidate.readbackFragments,2);
 assert.equal(jointCandidate.retainedT6Rows,1);
 assert.equal(jointCandidate.retainedT6WithoutConditionalEnvelope,0);
 assert.equal(jointCandidate.crossRoleAtomicSnapshot,false);
 assert.equal(jointCandidate.privateReviewManifest.manifest.selectedPrePins.length,2);
 assert.equal(jointCandidate.trainingAuthorized,false);
 assert.equal(jointCandidate.datasetReleaseAuthorized,false);
 assert.equal(jointCandidate.physicalGateOutLabels,0);
 assert.equal(JSON.stringify(jointCandidate).includes(group),false);
 // A missing original is not a mere zero/empty optional peer and cannot
 // produce a complete scientific candidate even if POST is readable.
 await assert.rejects(prepareRetainedConditionalResearchCandidate({
  ...qaArgs,fragmentReader:retainedReader,expectedLogin:preReaderLogin,
  references:[refs[0],{...refs[1],rowId:randomUUID()}],reader,
  signal:new AbortController().signal}),/RESEARCH_CANDIDATE_INCOMPLETE/);
 console.log("UV022_AUTHENTIC_JOINT_PACKET_A_PACKET_B_P7_SELECTED_T6_ORIGINAL_READBACK_NO_RELEASE_PASS");
 const missingOutcome=await auditRetainedResearch({...jointArgs,entries:[{bundle:x.bundle,approvalSha256:h("unmatched approval pin")}]});
 assert.equal(missingOutcome.status,"P7_QA_PARTIAL_RETAINED_READBACK_NO_GO");assert.equal(missingOutcome.missingBundles,1);assert.equal(missingOutcome.readbackFragments,2);assert.equal(missingOutcome.uniquePreRows,2);assert.equal(missingOutcome.conditionalEnvelopeRows,0);assert.equal(missingOutcome.storageReadbackVerified,false);
 // Adverse independent actor outage: genuine PRE fragments remain lawful
 // partial research QA even though no conditional target was read.
 let failedBundleOpens=0;
 const unavailableBundle={connect:async()=>{
  failedBundleOpens++;throw Error("SYNTHETIC_INDEPENDENT_BUNDLE_READER_OUTAGE");
 }};
 const preserved=await auditRetainedResearch({...jointArgs,bundleReader:unavailableBundle});
 assert.equal(failedBundleOpens,1);
 assert.equal(preserved.status,"P7_QA_PARTIAL_RETAINED_READBACK_NO_GO");
 assert.equal(preserved.readbackFragments,2);assert.equal(preserved.missingBundles,0);
 assert.equal(preserved.unverifiedBundlePins,1);assert.equal(preserved.bundleReadbackUnverified,true);
 assert.equal(preserved.conditionalEnvelopeRows,0);
 assert.equal(preserved.uniquePreRows,2);
 assert.equal(preserved.storageReadbackVerified,false);
 assert.equal(preserved.trainingAuthorized,false);assert.equal(preserved.providerCalls,0);
 assert.equal(preserved.databaseWrites,0);
 assert.equal(JSON.stringify(preserved).includes(group),false);
 // An outcome-only lookup with no independently observed PRE may not
 // fabricate a "partial preserved PRE" report on connection failure.
 await assert.rejects(auditRetainedResearch({...jointArgs,references:[],fragmentReader:undefined,expectedLogin:undefined,bundleReader:unavailableBundle}),/SYNTHETIC_INDEPENDENT_BUNDLE_READER_OUTAGE/);
 assert.equal(failedBundleOpens,2);
 console.log("UV022_AUTHENTIC_P7_PRE_FRAGMENT_SURVIVES_INDEPENDENT_POST_READER_OUTAGE_NO_PROVIDER_PASS");
 const missingFragment=await auditRetainedResearch({...jointArgs,references:[...refs,missingRef]});
 assert.equal(missingFragment.missingFragments,1);assert.equal(missingFragment.readbackBundles,1);assert.equal(missingFragment.uniquePreRows,2);assert.equal(missingFragment.storageReadbackVerified,false);
 const fragmentsOnly=await auditRetainedResearch({...jointArgs,entries:[],bundleReader:undefined});
 assert.equal(fragmentsOnly.uniquePreRows,2);assert.equal(fragmentsOnly.conditionalEnvelopeRows,0);assert.equal(fragmentsOnly.storageReadbackVerified,true);
 const bundlesOnly=await auditRetainedResearch({...jointArgs,references:[],fragmentReader:undefined,expectedLogin:undefined});
 assert.equal(bundlesOnly.uniquePreRows,2);assert.equal(bundlesOnly.conditionalEnvelopeRows,1);assert.equal(bundlesOnly.storageReadbackVerified,true);
 // Independent readers may already be active when PRE finishes. Both
 // must clean up; cancellation must prevent a successful aggregate.
 const auditStop=new AbortController();let cancelledBundleOpens=0,bundleReleases=0,fragmentReleases=0;
 let notifyBundle;const bundleStarted=new Promise(resolve=>{notifyBundle=resolve});
 const cancellingFragments={connect:async()=>{
  const c=await retainedReader.connect();return {release:x=>{fragmentReleases++;c.release(x)},query:async(sql,args)=>{
   const r=await c.query(sql,args);if(sql==="ROLLBACK"){await bundleStarted;auditStop.abort()}return r;
  }};
 }};
 const cancellingBundle={connect:async()=>{
  cancelledBundleOpens++;
  const c=await reader.connect();notifyBundle();
  return {release:x=>{bundleReleases++;c.release(x)},query:(sql,args)=>c.query(sql,args)};
 }};
 await assert.rejects(auditRetainedResearch({...jointArgs,fragmentReader:cancellingFragments,bundleReader:cancellingBundle,signal:auditStop.signal}),/RESEARCH_INVENTORY_ADMISSION/);
 assert.equal(cancelledBundleOpens,1);assert.equal(bundleReleases,1);assert.equal(fragmentReleases,1);
 // A wake stopped before admission must never open either actor.
 const beforeStop=new AbortController();beforeStop.abort();let stoppedOpens=0;
 const unopened=()=>({connect:async()=>{stoppedOpens++;throw Error("cancelled actor opened")}});
 await assert.rejects(auditRetainedResearch({...jointArgs,fragmentReader:unopened(),bundleReader:unopened(),signal:beforeStop.signal}),/RESEARCH_INVENTORY_ADMISSION/);
 assert.equal(stoppedOpens,0);
 // Real restricted readback with the other role's catalog unavailable.
 const onlyBundles=await auditRetainedResearch({...jointArgs,assertFragmentCommissioned:async()=>false});
 assert.equal(onlyBundles.readbackFragments,0);assert.equal(onlyBundles.unverifiedFragmentPins,2);
 assert.equal(onlyBundles.missingFragments,0);assert.equal(onlyBundles.readbackBundles,1);
 assert.equal(onlyBundles.storageReadbackVerified,false);
 const onlyFragments=await auditRetainedResearch({...jointArgs,assertBundleCommissioned:async()=>false});
 assert.equal(onlyFragments.readbackFragments,2);assert.equal(onlyFragments.unverifiedBundlePins,1);
 assert.equal(onlyFragments.missingBundles,0);assert.equal(onlyFragments.storageReadbackVerified,false);
 await assert.rejects(auditRetainedResearch({...jointArgs,assertFragmentCommissioned:async()=>false,assertBundleCommissioned:async()=>false}),/RESEARCH_INVENTORY_FRAGMENT_HOLD/);
 console.log("UV022_AUTHENTIC_P7_INDEPENDENT_READ_ROLE_COMMISSIONING_NO_PROVIDER_PASS");
 console.log("UV022_AUTHENTIC_P7_JOINT_RETAINED_INVENTORY_PARTIAL_NO_SOURCE_NO_PROVIDER_PASS");
 const read=(await db.query("SELECT bundle_sha256,payload_bytes,row_count FROM phase7_private.derived_release_bundle_v39 WHERE packet_id=$1",[group])).rows[0];assert.equal(read.bundle_sha256,h(read.payload_bytes));assert.equal(read.payload_bytes.toString(),x.bytes);assert.equal(read.row_count,2);
 const bad=structuredClone(x.bundle);bad.packet.packetId=randomUUID();bad.conditional.rows[0].value=2;const bytes=Buffer.from(JSON.stringify(bad));
 await assert.rejects(db.query("INSERT INTO phase7_private.derived_release_bundle_v39(packet_id,bundle_sha256,approval_sha256,row_count,research_expiry_utc,payload_bytes) VALUES($1,$2,$3,$4,$5,$6)",[bad.packet.packetId,h(bytes),args[2],2,args[4],bytes]),e=>e.code==="23514");
 assert.equal((await db.query("SELECT count(*)::int n FROM phase7_private.derived_release_bundle_v39")).rows[0].n,1);
 // Separate standalone association: the same actual V0116 storage
 // contract accepts one reviewed T6 outcome without an invented T24 row.
 const ss=scope("T-6h"),sf=stored(buildCanonicalPreFragment(policy,ss,[evidence(ss,"provider_revised_departure_utc",ss.selectedNativeTUtc,"AERODATABOX_FIDS")]),randomUUID());
 const association={policySha256:h("fixture standalone policy"),reviewEvidenceSha256:h("fixture standalone review"),preReceiptSha256:h("fixture pre receipt"),postReceiptSha256:h("fixture post receipt"),preCommitReceiptSha256:h("fixture pre commit"),committedPostScopeSha256:h("fixture post scope"),sourceFreezeReviewSha256:h("fixture freeze"),missingT24ReviewSha256:h("fixture no T24"),originalPacketSha256:sf.packetSha256,missingT24Class:"HONEST_T24_UNOBSERVED_NOT_BACKFILLED",value:0};
 const standalone=buildStandaloneConditionalBundle(policy,sf,association);
 const approval=h("synthetic standalone approval");
 let insertAttempts=0;
 const lostAckWriter={connect:async()=>{
  const c=await writer.connect();return {release:x=>c.release(x),query:async(sql,params)=>{
   if(sql.startsWith("INSERT INTO"))insertAttempts++;
   const result=await c.query(sql,params);if(sql==="COMMIT")throw Error("synthetic lost commit ACK");return result;
  }};
 }};
 const recovered=await settleCanonicalConditionalBundle({writer:lostAckWriter,reader,policy,bundle:standalone.bundle,approvalSha256:approval,...authority});
 assert.equal(recovered.independentlyReadBack,true);assert.equal(recovered.commitAcknowledged,false);assert.equal(insertAttempts,1);
 assert.equal(recovered.insertAttempts,1);assert.equal(recovered.recoveredUncertainCommit,true);
 const reconciled=await reconcileCanonicalConditionalBundle({reader,policy,bundle:standalone.bundle,approvalSha256:approval});
 assert.equal(reconciled.databaseWrites,0);assert.equal(reconciled.independentlyReadBack,true);assert.equal(reconciled.rowCount,1);

 const solo=(await db.query("SELECT row_count,bundle_sha256,payload_bytes FROM phase7_private.derived_release_bundle_v39 WHERE packet_id=$1",[sf.groupId])).rows[0];
 assert.equal(solo.row_count,1);assert.equal(solo.bundle_sha256,h(solo.payload_bytes));assert.equal(solo.payload_bytes.toString(),standalone.bytes);
 assert.equal((await db.query("SELECT count(*)::int n FROM phase7_private.derived_release_bundle_v39")).rows[0].n,2);

 // A second synthetic transaction loses its connection BEFORE COMMIT is
 // sent. No exact durable row exists, so no retry or success is allowed.
 const absent=buildStandaloneConditionalBundle(policy,{...sf,groupId:randomUUID()},association);
 let attempted=0;
 const unknownWriter={connect:async()=>{
  const c=await writer.connect();return {release:x=>c.release(x),query:async(sql,params)=>{
   if(sql==="COMMIT")throw Error("synthetic connection lost before commit");
   if(sql.startsWith("INSERT INTO"))attempted++;
   return c.query(sql,params);
  }};
 }};
 await assert.rejects(settleCanonicalConditionalBundle({writer:unknownWriter,reader,policy,bundle:absent.bundle,approvalSha256:h("synthetic unresolved approval"),...authority}),/COMMIT_UNKNOWN_NO_REPLAY/);
 assert.equal(attempted,1);
 assert.equal((await db.query("SELECT count(*)::int n FROM phase7_private.derived_release_bundle_v39")).rows[0].n,2);
 // Denial before opening the writer and revocation after INSERT but
 // before COMMIT must leave the previously verified outputs unchanged.
 const held=buildStandaloneConditionalBundle(policy,{...sf,groupId:randomUUID()},association);
 const heldApproval=h("synthetic held approval");
 const heldInput={writer,reader,policy,bundle:held.bundle,approvalSha256:heldApproval,...authority};
 let opened=0;
 await assert.rejects(settleCanonicalConditionalBundle({...heldInput,writer:{connect:async()=>{opened++;throw Error("unexpected writer")}},liveAdmission:async()=>false}),/BUNDLE_LIVE_ADMISSION_HELD/);
 assert.equal(opened,0);
 let checks=0;
 await assert.rejects(settleCanonicalConditionalBundle({...heldInput,liveAdmission:async x=>{
  assert.equal(x.bundleSha256,held.bundleSha256);assert.equal(x.approvalSha256,heldApproval);
  return ++checks<3;
 }}),/BUNDLE_LIVE_ADMISSION_HELD/);
 assert.equal(checks,3);
 assert.equal((await db.query("SELECT count(*)::int n FROM phase7_private.derived_release_bundle_v39")).rows[0].n,2);
 // A durable attempt marker may require readback only. An uncertain
 // rollback must discard the session, never issue a second terminal SQL.
 let terminalRollbacks=0,markerCalls=0,markerInserts=0,discarded=0;
 const markerWriter={connect:async()=>{
  const c=await writer.connect();return {release:x=>{assert.equal(x,true);discarded++;c.release(x)},query:async(sql,args)=>{
   if(sql.startsWith("INSERT INTO"))markerInserts++;
   const r=await c.query(sql,args);
   if(sql==="ROLLBACK"){terminalRollbacks++;throw Error("fixture lost marker rollback ACK")}
   return r;
  }};
 }};
 await assert.rejects(settleCanonicalConditionalBundle({...heldInput,writer:markerWriter,claimAttempt:async()=>{markerCalls++;return "RECONCILE_ONLY"}}),/BUNDLE_ROLLBACK_UNKNOWN_NO_REPLAY/);
 assert.deepEqual([terminalRollbacks,markerCalls,markerInserts,discarded],[1,1,0,1]);
 // A fresh consumed marker cannot authorize a write after cancellation.
 const markerStop=new AbortController();let cancelledInserts=0;
 const guardedWriter={connect:async()=>{
  const c=await writer.connect();return {release:x=>c.release(x),query:async(sql,args)=>{
   if(sql.startsWith("INSERT INTO"))cancelledInserts++;
   return c.query(sql,args);
  }};
 }};
 await assert.rejects(settleCanonicalConditionalBundle({...heldInput,writer:guardedWriter,signal:markerStop.signal,claimAttempt:async()=>{markerStop.abort();return "FRESH"}}),/BUNDLE_LIVE_ADMISSION_HELD/);
 assert.equal(cancelledInserts,0);
 assert.equal((await db.query("SELECT count(*)::int n FROM phase7_private.derived_release_bundle_v39")).rows[0].n,2);
 console.log("UV022_AUTHENTIC_SETTLEMENT_MARKER_CANCEL_AND_UNKNOWN_ROLLBACK_NO_REPLAY_PASS");
 // Insert a racing exact row with the real restricted writer, then make
 // the original attempt hit the unique key. It must only reconcile.
 const race=buildStandaloneConditionalBundle(policy,{...sf,groupId:randomUUID()},association),raceApproval=h("synthetic race approval");
 let competing=0;
 const racingWriter={connect:async()=>{
  const c=await writer.connect();
  try{
   competing++;
   await c.query("INSERT INTO phase7_private.derived_release_bundle_v39(packet_id,bundle_sha256,approval_sha256,row_count,research_expiry_utc,payload_bytes) VALUES($1,$2,$3,$4,$5,$6)",[race.bundle.packet.packetId,race.bundleSha256,raceApproval,race.rowCount,race.researchExpiryUtc,Buffer.from(race.bytes)]);
   return c;
  }catch(e){c.release(true);throw e}
 }};
 const raced=await settleCanonicalConditionalBundle({writer:racingWriter,reader,policy,bundle:race.bundle,approvalSha256:raceApproval,...authority});
 assert.equal(competing,1);assert.equal(raced.insertAttempts,1);assert.equal(raced.recoveredConcurrentInsert,true);assert.equal(raced.recoveredUncertainCommit,false);assert.equal(raced.databaseWrites,0);assert.equal(raced.independentlyReadBack,true);
 assert.equal((await db.query("SELECT count(*)::int n FROM phase7_private.derived_release_bundle_v39")).rows[0].n,3);
 console.log("UV022_AUTHENTIC_PHASE7_PACKET_BYTES_V0116_CONDITIONAL_STORAGE_PASS_TWO_FRAGMENTS_TWO_SYNTHETIC_BUNDLES_NO_PROVIDER");
 console.log("UV022_AUTHENTIC_BUNDLE_LIVE_ADMISSION_ROLLBACK_AND_CONCURRENT_EXACT_READBACK_PASS");
 // Existing protected owner sends exact validated bytes, never a new
 // signature or source-shaped row. Both envelope shapes reconcile using
 // the same authentic restricted V0116 reader and writer contracts.
 for(const [candidate,approvalSha256] of [[x,args[2]],[standalone,approval]]){
  const {bytes,bundleSha256,packetId,rowCount,researchExpiryUtc}=validateCanonicalConditionalBundle(policy,candidate.bundle);
  const exactCandidate={bytes,bundleSha256,packetId,rowCount,researchExpiryUtc,approvalSha256};
  const oldClock=(await db.query("SELECT clock_timestamp() AS at")).rows[0].at;
  const bridge={writer,reader,contract:policy.contract,candidate:exactCandidate,authorityExpiresAtUtc:new Date(oldClock.getTime()-1000).toISOString(),observedAtUtc:oldClock.toISOString(),signal:new AbortController().signal};
  const r=await persistProtectedConditionalSettlement(bridge);
  assert.equal(r.reused,true);assert.equal(r.databaseWrites,0);assert.equal(r.insertAttempts,0);
  await assert.rejects(persistProtectedConditionalSettlement({...bridge,candidate:{...exactCandidate,bundleSha256:h("changed")}}),/PROTECTED_SETTLEMENT_CANDIDATE_DRIFT/);
 }
 // A fresh authenticated owner candidate uses the same single INSERT
 // implementation. Perform this after all preexisting count assertions.
 console.log("UV022_AUTHENTIC_PROTECTED_CONDITIONAL_OWNER_BOTH_ENVELOPES_EXACT_READBACK_PASS");

 // Exact existing V0116 storage, supervised settlement. Fixture approvals
 // are synthetic; production association/signing is not supplied by this lane.
 {
 const pendingBundle=buildStandaloneConditionalBundle(policy,{...sf,groupId:randomUUID()},association);
 const goodBundle=buildStandaloneConditionalBundle(policy,{...sf,groupId:randomUUID()},association);
 const ids=[pendingBundle.bundle.packet.packetId,goodBundle.bundle.packet.packetId];
 const now=(await db.query("SELECT clock_timestamp() AS at")).rows[0].at;
 const a={reviewedAtUtc:now.toISOString(),authorityExpiresAtUtc:new Date(now.getTime()+60000).toISOString()};
 const candidates=[pendingBundle,goodBundle].map((b,i)=>({mode:"SETTLE",bundle:b.bundle,approvalSha256:h("fixture supervised approval "+i),...a}));
 let attempts=0;
 const uncertainWriter={connect:async()=>{
  const c=await writer.connect();let packetId=null;
  return {release:x=>c.release(x),query:async(sql,args)=>{
   if(sql.startsWith("INSERT INTO")){packetId=args[0];attempts++}
   if(sql==="COMMIT"&&packetId===ids[0])throw Error("fixture lost connection before commit");
   return c.query(sql,args);
  }};
 }};
 const signal=new AbortController().signal,common={reader,policy,signal,intervalMs:10,limit:8,assertCommissioned:async()=>true};
 const lane=createProductionConditionalSettlementLane({...common,mode:"SETTLE",writer:uncertainWriter,liveAdmission:async()=>true,readReviewedBundles:async({excludePacketIds})=>candidates.filter(e=>!excludePacketIds.includes(e.bundle.packet.packetId))});
 const first=await lane.tick();assert.equal(first.status,"POST_SETTLEMENT_PARTIAL_RECONCILIATION_REQUIRED");assert.equal(first.verified,1);assert.equal(first.unverified,1);assert.equal(first.databaseWrites,1);assert.equal(attempts,2);
 const excluded=await lane.tick();assert.equal(excluded.status,"POST_SETTLEMENT_PENDING_RECONCILIATION");assert.equal(excluded.selected,0);assert.equal(excluded.databaseWrites,0);assert.equal(attempts,2);
 const pendingRead=await lane.tick();assert.equal(pendingRead.status,"POST_SETTLEMENT_PARTIAL_RECONCILIATION_REQUIRED");assert.equal(pendingRead.verified,0);assert.equal(pendingRead.unverified,1);assert.equal(attempts,2);
 const readOnly=createProductionConditionalSettlementLane({...common,mode:"RECONCILE_ONLY",readReviewedBundles:async()=>[{mode:"RECONCILE_ONLY",bundle:goodBundle.bundle,approvalSha256:candidates[1].approvalSha256},candidates[0]]});
 const recovered=await readOnly.tick();assert.equal(recovered.status,"POST_SETTLEMENT_PARTIAL_RECONCILIATION_REQUIRED");assert.equal(recovered.verified,1);assert.equal(recovered.reconciled,1);assert.equal(recovered.rejected,1);assert.equal(recovered.databaseWrites,0);
 assert.equal((await readOnly.tick()).verified,0);assert.equal(attempts,2);
 assert.equal((await db.query("SELECT count(*)::int n FROM phase7_private.derived_release_bundle_v39")).rows[0].n,4);
 console.log("UV022_AUTHENTIC_PROTECTED_SETTLEMENT_LANE_PEER_PROGRESS_READBACK_ONLY_NO_REPLAY_PASS");
 // A new process sees one exact durable peer and one mismatched approval.
 // Only a single read-only connection, no writer or attempt marker.
 let batchReads=0,batchWrites=0,batchClaims=0;
 const other=buildStandaloneConditionalBundle(policy,{...sf,groupId:randomUUID()},association);
 const otherApproval=h("new durable batch peer");
 await settleCanonicalConditionalBundle({writer,reader,policy,bundle:other.bundle,approvalSha256:otherApproval,...authority});
 const mixed=createProductionConditionalSettlementLane({...common,mode:"SETTLE",batchDurableReadback:true,
  reader:{connect:async()=>{batchReads++;return reader.connect()}},writer:{connect:async()=>{batchWrites++;throw Error("must not open writer")}},liveAdmission:async()=>true,claimSelectedBundle:async()=>{batchClaims++;throw Error("must not claim")},
  readReviewedBundles:async()=>[candidates[1],{mode:"SETTLE",bundle:other.bundle,approvalSha256:h("conflicting approval"),...a}]});
 const durable=await mixed.tick();assert.equal(durable.selected,2);assert.equal(durable.processed,2);assert.equal(durable.verified,1);assert.equal(durable.reconciled,1);assert.equal(durable.unverified,1);assert.equal(durable.databaseWrites,0);assert.equal(durable.pending,1);assert.deepEqual([batchReads,batchWrites,batchClaims],[1,0,0]);
 await db.query("DELETE FROM phase7_private.derived_release_bundle_v39 WHERE packet_id=$1",[other.bundle.packet.packetId]);
 console.log("UV022_AUTHENTIC_DURABLE_BATCH_EXACT_AND_CONFLICT_PEER_ISOLATION_PASS");
 }
 {
 const fresh=buildStandaloneConditionalBundle(policy,{...sf,groupId:randomUUID()},association);
 const {bytes,bundleSha256,packetId,rowCount,researchExpiryUtc}=validateCanonicalConditionalBundle(policy,fresh.bundle);
 const candidate={bytes,bundleSha256,packetId,rowCount,researchExpiryUtc,approvalSha256:h("protected owner fixture approval")};
 const now=(await db.query("SELECT clock_timestamp() AS at")).rows[0].at;
 const bridge={writer,reader,contract:policy.contract,candidate,authorityExpiresAtUtc:new Date(now.getTime()+60000).toISOString(),observedAtUtc:now.toISOString(),signal:new AbortController().signal};
 const receipt=await persistProtectedConditionalSettlement(bridge);
 assert.equal(receipt.reused,false);assert.equal(receipt.databaseWrites,1);assert.equal(receipt.insertAttempts,1);assert.equal(receipt.commitAcknowledged,true);
 assert.equal((await persistProtectedConditionalSettlement(bridge)).databaseWrites,0);
 assert.equal((await db.query("SELECT count(*)::int n FROM phase7_private.derived_release_bundle_v39")).rows[0].n,5);
 console.log("UV022_AUTHENTIC_PROTECTED_CONDITIONAL_OWNER_SINGLE_INSERT_NO_REPLAY_PASS");
 }
}finally{await Promise.all(pools.map(p=>p.end()));await db.end();}
