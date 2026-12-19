/** Actual PostgreSQL16 mailbox tests use disposable original V0094-V0101
 * schema and real restricted reader/publisher roles. Keys/receipts are CI-only. */
import {describe,it,expect} from "vitest";
import {createHash,generateKeyPairSync,sign} from "node:crypto";
import {Client,Pool} from "pg";
import {readFileSync} from "node:fs";
import {runP6PrivateEpochExpiryCore,P6_PRIVATE_METADATA_PROFILE} from "../scripts/v39_phase6_private_epoch_expiry_runtime_v39.mjs";
import {p7ReviewPath,p7RecoveryFencePath,verifyP7StoredWire,publishP7PrivateSignedReviewOnce,publishP7PreEvidenceBatchOnce,readP7PrivateSignedReviews,readP7AvailableStandaloneT6Reviews,readP7StandaloneT6CustodyTrust,standaloneT6PreReviewSelector,verifyP7StandaloneT6StoredWire,type P7ReviewSelector} from "../server/lib/disruption/phase7PrivateSignedReviewTransport_v39";
import {readStandaloneReview} from "../scripts/v39_phase6_conditional_post_producer_v39";
import {phase6StandaloneT6PostFixture} from "./fixtures/phase6_standalone_t6_post_fixture_v39";
import {privateP6StandaloneT6PreReviewEnvelope,issueP6StandaloneT6PreReceipt,signP6StandaloneT6SourceFreezeReview,signP6StandaloneT6MissingT24Review} from "../server/lib/disruption/phase6StandaloneT6ScheduleReceipts_v39";
import {hashPhase7DurableCandidate} from "../server/lib/disruption/phase7DurableDerivedBundleCandidate_v39";
import {readP6PrivateDeadlinePressure,P6_PRIVATE_DEADLINE_PRESSURE_SQL} from "../server/lib/disruption/phase6PrivateDeadlinePressure_v39";
const h=(s:string)=>createHash("sha256").update(s).digest("hex");
const pre=generateKeyPairSync("ed25519"),post=generateKeyPairSync("ed25519"),lane=generateKeyPairSync("ed25519");
const publicPin=(k:typeof pre)=>createHash("sha256").update(k.publicKey.export({type:"spki",format:"der"})).digest("hex");
const pub=(k:typeof pre)=>Buffer.from(k.publicKey.export({type:"spki",format:"pem"})).toString("base64");
const wire=(x:unknown,k:typeof pre)=>{const raw=Buffer.from(JSON.stringify(x));return {payloadBase64:raw.toString("base64"),signatureBase64:sign(null,raw,k.privateKey).toString("base64")}};
const readerLogin="phase6_private_reader_login_ci_epoch",publisherLogin="phase6_private_publisher_login_ci_epoch";
const code="c".repeat(40),manifest=h("ci manifest"),rights=h("ci rights"),prePolicy=h("ci pre"),postPolicy=h("ci post");
const trust={expectedReaderSessionLogin:readerLogin,expectedPublisherSessionLogin:publisherLogin,env:{ADB_AUTO_COLLECT:"0",GITHUB_SHA:code,V39_P5_APPROVED_CODE_SHA:code,
 V39_P5_MANIFEST_SHA256:manifest,V39_P5_RIGHTS_SHA256:rights,P6_PHASE7_PRIVATE_REVIEW_TRANSPORT_APPROVED:"1",P6_PHASE7_PRIVATE_REVIEW_PUBLISH_APPROVED:"1",
 P6_PHASE7_PRE_PRESERVATION_POLICY_SHA256:prePolicy,P6_PHASE7_PRE_PROOF_REVIEWER_FINGERPRINT_SHA256:publicPin(pre),P6_PHASE7_PRE_PROOF_REVIEWER_PUBLIC_KEY_BASE64:pub(pre),
 P6_PHASE7_PRE_LANE_EVIDENCE_AUTHORITY_FINGERPRINT_SHA256:publicPin(lane),P6_PHASE7_PRE_LANE_EVIDENCE_AUTHORITY_PUBLIC_KEY_BASE64:pub(lane),
 P6_PHASE7_POST_PRESERVATION_POLICY_SHA256:postPolicy,P6_PHASE7_POST_OUTCOME_REVIEWER_FINGERPRINT_SHA256:publicPin(post),P6_PHASE7_POST_OUTCOME_REVIEWER_PUBLIC_KEY_BASE64:pub(post)}};
function fixtures(now:number){
 const issuedAtUtc=new Date(now-5000).toISOString(),validUntilUtc=new Date(now+90000).toISOString(),clock=new Date(now).toISOString();
 const a:P7ReviewSelector={kind:"PRE_PROOF",runDayIndex:31,scopeSha256:h("permit")};
 const b:P7ReviewSelector={kind:"POST_RECOVERY",runDayIndex:31,scopeSha256:h("committed")};
 const postScope={committedPostSha256:h("committed"),anchorSha256:h("anchor"),fragmentsSha256:h("fragments")};
 const c:P7ReviewSelector={kind:"POST_SETTLEMENT",runDayIndex:31,scopeSha256:hashPhase7DurableCandidate(postScope)};
 const prePayload={schema:"v39.phase7.separate-pre-field-proof.v1",manifestSha256:manifest,rightsSha256:rights,policySha256:prePolicy,permitSha256:a.scopeSha256,issuedAtUtc,validUntilUtc,fields:[]};
 const recoveryPayload={schema:"v39.phase7.committed-post-recovery-receipt.v2",policySha256:postPolicy,originalAvailableAtUtc:new Date(now-10000).toISOString(),committedScopeSha256:b.scopeSha256,originalAuditSha256:h("audit"),originalAuditAtUtc:issuedAtUtc,reviewedAtUtc:issuedAtUtc,validUntilUtc};
 // A structurally complete synthetic, censored review: no observed label or
 // claim of genuine production evidence. Full consumer tests use real groups.
 const associationReviewSha256=h("association");
 const settlementPayload={schema:"v39.phase7.exact-post-group-settlement.v1",manifestSha256:manifest,rightsSha256:rights,policySha256:postPolicy,...postScope,reviewedAtUtc:issuedAtUtc,validUntilUtc,releasedAtUtc:issuedAtUtc,
  scope:{groupId:"12345678-1234-4123-8123-123456789abc",associationReviewSha256,outcomeReviewSha256:h("outcome"),groupSettlementDue:true,evidence:{"T-6h":null}},
  assemblyIds:{continuousPacketId:"12345678-1234-4123-8123-123456789abd",missingPreRows:{}},
  approval:{schema:"v39.phase7.durable-derived-bundle-independent-review.v1",contractSha256:h("contract"),bundleSha256:h("bundle"),sourceParityReviewSha256:h("parity"),reconstructionReviewSha256:h("reconstruction"),fieldReviewSha256:h("fields"),associationReviewSha256,continuousTargetReviewSha256:h("target"),approvedForDurableStorage:true,sourceMappingPersisted:false,minTargetMinutes:-120,maxTargetMinutes:2880}};
 const d:P7ReviewSelector={...a,kind:"PRE_LANE_RECEIPT"};
 const lanePayload={schema:"v39.phase7.independent-pre-lane-readback.v1",manifestSha256:manifest,rightsSha256:rights,policySha256:prePolicy,permitSha256:d.scopeSha256,sourceExpiresAtUtc:new Date(now+3600000).toISOString(),reviewedAtUtc:issuedAtUtc,validUntilUtc,fields:[{field:"origin_icao",disposition:"PURPOSE_BOUND_REFERENCE_LANE",purpose:"link",fieldReviewSha256:h("reference-review"),selectedFeatureSha256:h("selected-reference"),durableEvidenceSha256:h("durable-reference-fixture"),durableReadAtUtc:issuedAtUtc}]};
 return {clock,validUntilUtc,a,b,c,d,lanePayload,prePayload,recoveryPayload,settlementPayload,aw:wire(prePayload,pre),bw:wire(recoveryPayload,post),cw:wire(settlementPayload,post),dw:wire(lanePayload,lane)};
}
it("authenticates exact signed scope, separate key, study and short-lived clock before storage",()=>{
 const f=fixtures(Date.parse("2027-01-01T00:00:00.000Z"));
 for(const [s,w] of [[f.a,f.aw],[f.b,f.bw],[f.c,f.cw]] as const)expect(verifyP7StoredWire(trust,s,w,f.clock).wire).toEqual(w);
 expect(new Set([f.a,f.b,f.c,f.d].map(p7ReviewPath).concat(p7RecoveryFencePath(f.b))).size).toBe(5);
 expect(verifyP7StoredWire(trust,f.d,f.dw,f.clock).wire).toEqual(f.dw);
 expect(()=>verifyP7StoredWire(trust,f.d,wire(f.lanePayload,pre),f.clock)).toThrow("SIGNATURE");
 expect(()=>verifyP7StoredWire(trust,f.a,f.dw,f.clock)).toThrow("SIGNATURE");
 expect(()=>verifyP7StoredWire(trust,f.d,wire({...f.lanePayload,fields:[{...f.lanePayload.fields[0],value:"synthetic raw code"}]},lane),f.clock)).toThrow("FIELD_EVIDENCE_OR_PURPOSE");
 expect(()=>verifyP7StoredWire(trust,f.b,wire({...f.recoveryPayload,originalAvailableAtUtc:"2026-12-31T23:45:00.000Z"},post),f.clock)).toThrow("RECOVERY_ORIGINAL_WINDOW");
 expect(()=>verifyP7StoredWire(trust,f.a,wire(f.prePayload,post),f.clock)).toThrow("SIGNATURE");
 const field={field:"origin_icao",selectedFeatureSha256:h("selected"),independentEvidenceSha256:h("independent")};
 expect(verifyP7StoredWire(trust,f.a,wire({...f.prePayload,fields:[field]},pre),f.clock).storageKind).toBe("PHASE7_SIGNED_REVIEW");
 for(const fields of [[{...field,value:"synthetic raw source field"}],[{...field,field:"unreviewed_field"}],[field,field],[{...field,selectedFeatureSha256:"not a digest"}],[null]]){
  expect(()=>verifyP7StoredWire(trust,f.a,wire({...f.prePayload,fields},pre),f.clock)).toThrow("METADATA_FIELD_SCOPE");
 }
 expect(()=>verifyP7StoredWire(trust,f.a,wire({...f.prePayload,sourceContent:"synthetic source body"},pre),f.clock)).toThrow("METADATA_SHAPE");
 expect(()=>verifyP7StoredWire(trust,f.a,wire({...f.prePayload,manifestSha256:h("foreign")},pre),f.clock)).toThrow("EXACT_SIGNED_SCOPE");
 expect(()=>verifyP7StoredWire(trust,f.b,f.bw,f.validUntilUtc)).toThrow("LIVE_REVIEW");
 expect(verifyP7StoredWire(trust,f.b,f.bw,f.clock).storageKind).toBe("PHASE7_RECOVERY_RECEIPT");
 expect(()=>verifyP7StoredWire(trust,f.b,wire({...f.recoveryPayload,flightInstanceId:"unexpected source content"},post),f.clock)).toThrow("RECOVERY_METADATA_ONLY");
 expect(()=>verifyP7StoredWire(trust,f.b,wire({...f.recoveryPayload,originalAuditSha256:"not-a-digest"},post),f.clock)).toThrow("RECOVERY_METADATA_ONLY");
 expect(()=>verifyP7StoredWire(trust,{...f.c,scopeSha256:h("wrong")},f.cw,f.clock)).toThrow("EXACT_SIGNED_SCOPE");
 expect(()=>verifyP7StoredWire(trust,f.c,wire({...f.settlementPayload,providerBody:"synthetic raw body"},post),f.clock)).toThrow("CUSTODY_ENVELOPE");
 expect(()=>verifyP7StoredWire(trust,f.c,wire({...f.settlementPayload,scope:{...f.settlementPayload.scope,evidence:{"T-6h":null,unreviewed:null}}},post),f.clock)).toThrow("CUSTODY_SCOPE");
 expect(()=>verifyP7StoredWire(trust,f.c,wire({...f.settlementPayload,approval:{...f.settlementPayload.approval,sourceMappingPersisted:true}},post),f.clock)).toThrow("CUSTODY_APPROVAL_SHAPE");
 expect(()=>verifyP7StoredWire({...trust,env:{...trust.env,P6_PHASE7_PRIVATE_REVIEW_TRANSPORT_APPROVED:"0"}},f.a,f.aw,f.clock)).toThrow("PROTECTED_STUDY");
});
function standaloneFixture(now?:number){
 const f=phase6StandaloneT6PostFixture({},now===undefined?undefined:new Date(now+8*3600000+5*60000+1000).toISOString()),p=f.p,o=f.preReview.privatePreReceipt.observation;
 const env={...trust.env,V39_PHASE6_PROCESS_ARMED:"0",P6_CONDITIONAL_POST_RECEIPTS_APPROVED:"1",P6_PHASE7_PRIVATE_REVIEW_READER_LOGIN:readerLogin,P6_PHASE7_PRIVATE_REVIEW_PUBLISHER_LOGIN:publisherLogin,GITHUB_SHA:p.reviewedCodeSha,V39_P5_APPROVED_CODE_SHA:p.reviewedCodeSha,V39_P5_MANIFEST_SHA256:p.pairPolicy.manifestSha256,V39_P5_RIGHTS_SHA256:p.pairPolicy.rightsSha256,
  P6_STANDALONE_T6_SCHEDULE_POLICY_BASE64:f.trust.policyBytes.toString("base64"),P6_STANDALONE_T6_SCHEDULE_POLICY_SHA256:f.trust.expectedPolicySha256,
  P6_PHASE7_PRE_LANE_EVIDENCE_AUTHORITY_PUBLIC_KEY_BASE64:Buffer.from(f.trust.prePublicKeyPem).toString("base64"),
  P6_PHASE7_PRE_LANE_EVIDENCE_AUTHORITY_FINGERPRINT_SHA256:p.pairPolicy.preSignerSpkiSha256,
  P6_PHASE7_POST_OUTCOME_REVIEWER_PUBLIC_KEY_BASE64:Buffer.from(f.trust.postPublicKeyPem).toString("base64"),
  P6_PHASE7_POST_OUTCOME_REVIEWER_FINGERPRINT_SHA256:p.pairPolicy.postSignerSpkiSha256,
  P6_PHASE7_PRE_PROOF_REVIEWER_PUBLIC_KEY_BASE64:Buffer.from(f.trust.independentReviewerPublicKeyPem).toString("base64"),
  P6_PHASE7_PRE_PROOF_REVIEWER_FINGERPRINT_SHA256:p.independentReviewerSpkiSha256};
 return {f,t:{...trust,env,standalone:readP7StandaloneT6CustodyTrust(env)!},s:standaloneT6PreReviewSelector(o.runDayIndex,f.stage14TaskPacketSha256),
  wire:privateP6StandaloneT6PreReviewEnvelope(f.preReview),clock:now===undefined?"2035-11-25T05:55:00.000Z":new Date(now).toISOString()};
}
it("S012/T224 binds three genuine fixture signatures to an existing hard-expiring exact-task custody row",()=>{
 const {f,t,s,wire,clock}=standaloneFixture(),v=verifyP7StandaloneT6StoredWire(t,s,wire,clock);
 expect(v.wire).toEqual(wire);expect(v.storageKind).toBe("PHASE7_SIGNED_REVIEW");expect(v.validUntilUtc).toBe("2035-11-25T14:00:00.000Z");
 expect(v.path).not.toEqual(p7ReviewPath({...s,kind:"PRE_PROOF"}));
 expect(()=>verifyP7StandaloneT6StoredWire(t,{...s,scopeSha256:h("foreign task")},wire,clock)).toThrow("STANDALONE_TASK_SCOPE");
 expect(()=>verifyP7StandaloneT6StoredWire(t,s,wire,v.validUntilUtc)).toThrow("STANDALONE_LIVE_REVIEW");
 expect(()=>verifyP7StandaloneT6StoredWire(t,s,{...wire,independentReviews:{...wire.independentReviews,missingT24Wire:{...wire.independentReviews.missingT24Wire,signatureBase64:Buffer.alloc(64).toString("base64")}}},clock)).toThrow("SIGNATURE");
 expect(()=>verifyP7StandaloneT6StoredWire({...t,env:{...t.env,V39_P5_RIGHTS_SHA256:h("foreign rights")}},s,wire,clock)).toThrow("STANDALONE_STUDY_SCOPE");
 expect(()=>readP7StandaloneT6CustodyTrust({...t.env,P6_PHASE7_PRE_PROOF_REVIEWER_FINGERPRINT_SHA256:h("foreign key")})).toThrow("STANDALONE_REVIEWER_PIN");
 expect(readP7StandaloneT6CustodyTrust({})).toBeUndefined();
 expect(f.preReview.privatePreReceipt.stage14TaskPacketSha256).toBe(s.scopeSha256);
});
// The keys and exact wires below are generated fixture evidence only.
it("F042/S012: a standalone review expiring during the final batch clock cannot veto a still-live independently signed peer",async()=>{
 const st=standaloneFixture(),first=st.f.preReview.privatePreReceipt,old=st.f.preReview.privateIndependentReviews;
 const laterT="2035-11-25T12:01:00.000Z";
 const peer={...first,stage14TaskPacketSha256:h("second synthetic standalone task"),
  observation:{...first.observation,serviceKey:"leg:g5a:"+h("second synthetic service"),operatorFlightNumber:"SQ79",
   scheduledDepartureUtc:laterT,firstScheduledDepartureUtc:laterT}};
 const freeze={...old.sourceFreeze,stage14TaskPacketSha256:peer.stage14TaskPacketSha256};
 const missing={...old.missingT24,stage14TaskPacketSha256:peer.stage14TaskPacketSha256};
 const peerReview=issueP6StandaloneT6PreReceipt(st.f.trust,peer,{
  sourceFreezeWire:signP6StandaloneT6SourceFreezeReview(st.f.trust,freeze,st.f.independentFixtureSigner,freeze.reviewedAtUtc),
  missingT24Wire:signP6StandaloneT6MissingT24Review(st.f.trust,missing,st.f.independentFixtureSigner,missing.reviewedAtUtc)
 },st.f.preFixtureSigner,peer.observation.reviewedAtUtc);
 const peerWire=privateP6StandaloneT6PreReviewEnvelope(peerReview);
 const s2=standaloneT6PreReviewSelector(st.s.runDayIndex,peer.stage14TaskPacketSha256);
 const start="2035-11-25T13:59:59.000Z",end="2035-11-25T14:00:00.000Z";
 const row=(s:typeof st.s,w:typeof st.wire)=>{
  const verified=verifyP7StandaloneT6StoredWire(st.t,s,w,start);
  return {logical_path:verified.path,kind:verified.storageKind,run_day_index:s.runDayIndex,shard_index:1,
   reviewed_code_sha:st.t.env.V39_P5_APPROVED_CODE_SHA,manifest_sha256:st.t.env.V39_P5_MANIFEST_SHA256,rights_sha256:st.t.env.V39_P5_RIGHTS_SHA256,
   content_sha256:verified.contentSha256,external_review_sha256:verified.externalReviewSha256,
   externally_reviewed_at_utc:new Date(verified.reviewedAtUtc),retention_not_after_utc:new Date(verified.validUntilUtc),
   committed_at_utc:new Date("2035-11-25T05:41:00.000Z"),payload_bytes:verified.bytes,review_wire_bytes:null};
 };
 const rows=[row(st.s,st.wire),row(s2,peerWire)];
 const mock=(data=rows,last=end)=>{
  const calls:string[]=[];let clocks=0;
  const db={query:async(sql:string,args?:any[])=>{
   calls.push(sql);
   if(sql.startsWith("SELECT current_database()"))return {rowCount:1,rows:[{db:"neondb",version:160010,ro:"on",replica:false,actor:"phase6_private_frozen_reader_v39",login:readerLogin,
    db_now:new Date(clocks++===0?start:last),index_select:true,index_insert:false,index_update:false,index_delete:false,
    packet_select:true,packet_insert:false,packet_update:false,packet_delete:false,login_enabled:true,login_superuser:false,
    login_createrole:false,login_bypassrls:false,group_login:false,group_superuser:false,group_bypassrls:false}]};
   if(sql.includes("FROM pg_constraint"))return {rowCount:1,rows:[{n:1}]};
   if(sql.startsWith("SELECT logical_path,")){
    expect(args?.[1]).toBe(start);
    const selected=data.filter(x=>args?.[0].includes(x.logical_path));
    return {rowCount:selected.length,rows:selected};
   }
   if(sql==="BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY"||sql.startsWith("SET LOCAL ")||sql==="ROLLBACK")return {rowCount:null,rows:[]};
   throw Error("UNEXPECTED_FIXTURE_QUERY");
  }};
  return {db,calls};
 };
 const both=mock(rows,start);
 expect([...(await readP7AvailableStandaloneT6Reviews(both.db,st.t,[st.s,s2])).keys()]).toEqual([st.s.scopeSha256,s2.scopeSha256]);
 const elapsed=mock();
 expect([...(await readP7AvailableStandaloneT6Reviews(elapsed.db,st.t,[st.s,s2])).entries()]).toEqual([[s2.scopeSha256,peerWire]]);
 expect(elapsed.calls.filter(x=>x.startsWith("SELECT logical_path,"))).toHaveLength(1);
 expect(elapsed.calls.at(-1)).toBe("ROLLBACK");
 const absent=mock([rows[0]]);
 expect((await readP7AvailableStandaloneT6Reviews(absent.db,st.t,[st.s,s2])).size).toBe(0);
 const bad=mock([{...rows[0],retention_not_after_utc:new Date("2035-11-25T14:02:00.000Z")},rows[1]]);
 await expect(readP7AvailableStandaloneT6Reviews(bad.db,st.t,[st.s,s2])).rejects.toThrow("EXACT_DURABLE_WIRE");
 expect(bad.calls.at(-1)).toBe("ROLLBACK");
 const corrupt=JSON.parse(JSON.stringify(st.wire));
 corrupt.preWire.signatureBase64=Buffer.alloc(64).toString("base64");
 const malformed=mock([{...rows[0],payload_bytes:Buffer.from(JSON.stringify(corrupt))},rows[1]]);
 await expect(readP7AvailableStandaloneT6Reviews(malformed.db,st.t,[st.s,s2])).rejects.toThrow("SIGNATURE");
 const backward=mock(rows,"2035-11-25T13:59:58.000Z");
 await expect(readP7AvailableStandaloneT6Reviews(backward.db,st.t,[st.s,s2])).rejects.toThrow("REVIEW_SNAPSHOT_CLOCK");
});
const url="postgresql://postgres:postgres@localhost:5432/neondb?sslmode=disable";
const active=process.env.P6_POST_OUTCOME_DISPOSABLE_PG16==="1"?describe:describe.skip;
active("real private custody signed-review transport",()=>{
 it.each(process.env.P6_PRIVATE_V0108_REGRESSION==="1"?[P6_PRIVATE_METADATA_PROFILE]:["V0105"])("%s retires expired V0106 receipt before its replay fence via separate restricted actors",async(profile)=>{
  if(process.env.GITHUB_ACTIONS!=="true"||process.env.DATABASE_URL!==url||process.env.V39_DATABASE_RUNTIME_URL!==url||
     process.env.AERODATABOX_API_KEY||process.env.RAPIDAPI_KEY||process.env.ADB_AUTO_COLLECT!=="0"||process.env.V39_PHASE6_PROCESS_ARMED!=="0")throw Error("DISPOSABLE_ONLY");
  const owner=new Client({connectionString:url});
  const reader=new Client({connectionString:"postgresql://"+readerLogin+":ci-only-day-read@localhost:5432/neondb?sslmode=disable"});
  const publisher=new Client({connectionString:"postgresql://"+publisherLogin+":ci-only-day-pub@localhost:5432/neondb?sslmode=disable"});
  const expiryWriter=new Pool({connectionString:"postgresql://ci_p6_expiry_writer:ci-expiry-write@localhost:5432/neondb?sslmode=disable",max:1});
  const expiryReader=new Pool({connectionString:"postgresql://ci_p6_expiry_reader:ci-expiry-read@localhost:5432/neondb?sslmode=disable",max:1});
  const m=h("isolated ci expiry manifest"), scoped={...trust,env:{...trust.env,V39_P5_MANIFEST_SHA256:m}};
  const selector:P7ReviewSelector={kind:"POST_RECOVERY",runDayIndex:31,scopeSha256:h("isolated expiry original")};
  const paths=[p7ReviewPath(selector),p7RecoveryFencePath(selector)];
  let oldDefinition:string|undefined,oldSweepDefinition:string|undefined;
  try{
   await owner.connect();await reader.connect();await publisher.connect();
   if(profile===P6_PRIVATE_METADATA_PROFILE){
    oldDefinition=(await owner.query("SELECT pg_get_functiondef('clean.phase6_private_epoch_expiry_status_v39(text)'::regprocedure) AS body")).rows[0].body;
    oldSweepDefinition=(await owner.query("SELECT pg_get_functiondef('clean.phase6_private_epoch_expiry_sweep_v39(text,integer)'::regprocedure) AS body")).rows[0].body;
    await owner.query("SET ROLE neondb_owner");
    try{
     await owner.query(readFileSync("migrations/staged/V0108__phase6_private_operational_metadata_expiry_class_v39.sql","utf8"));
     const actual=(await owner.query("SELECT p.proname name,p.proconfig settings FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='clean' AND p.proname IN ('phase6_private_epoch_expiry_status_v39','phase6_private_epoch_expiry_sweep_v39') ORDER BY p.proname")).rows;
     expect(actual).toHaveLength(2);
     const norm=(x:any)=>(x.settings as string[]).map(s=>s.replace(/\s/g,"")).sort();
     const byName=new Map(actual.map(x=>[x.name,norm(x)]));
     expect(byName.get("phase6_private_epoch_expiry_status_v39")).toEqual(["search_path=pg_catalog,pg_temp"]);
     expect(byName.get("phase6_private_epoch_expiry_sweep_v39")).toEqual(["lock_timeout=3s","search_path=pg_catalog,pg_temp"]);
    }
    finally{await owner.query("ROLLBACK");await owner.query("RESET ROLE");}
   }
   await reader.query("SET ROLE phase6_private_frozen_reader_v39");await publisher.query("SET ROLE phase6_private_frozen_publisher_v39");
   expect((await owner.query("SELECT count(*)::int n FROM clean.adb_phase6_authorization")).rows[0].n).toBe(0);
   await owner.query("INSERT INTO clean.adb_phase6_authorization(authorization_id,manifest_sha256,calendar_hash,config_hash,code_sha,schema_version,phase6_start_date,alert_cap_per_parent_day,unsettled_burst_margin_credits,protected_alert_floor,enabled,predecessor_evidence_ids) VALUES('CI_ONLY',$1,$2,$3,$4,'v39',CURRENT_DATE,1900,0,1000,false,$5::jsonb)",[m,h("ci calendar"),h("ci config"),code,JSON.stringify(["ci-only"])]);
   const who=await expiryReader.query("SELECT current_user AS actor,has_function_privilege(current_user,'clean.phase6_private_epoch_expiry_sweep_v39(text,integer)','EXECUTE') AS can_sweep");
   expect(who.rows[0]).toEqual({actor:"ci_p6_expiry_reader",can_sweep:false});
   expect((await expiryWriter.query("SELECT current_user AS actor,has_function_privilege(current_user,'clean.phase6_private_epoch_expiry_receipt_v39(text,text)','EXECUTE') AS can_read")).rows[0]).toEqual({actor:"ci_p6_expiry_writer",can_read:false});
   const now=(await reader.query("SELECT clock_timestamp() AS at")).rows[0].at.getTime();
   const receiptDeadline=now+4000,fenceDeadline=now+16000;
   const f=fixtures(now),payload={...f.recoveryPayload,committedScopeSha256:selector.scopeSha256,originalAvailableAtUtc:new Date(fenceDeadline-600000).toISOString(),validUntilUtc:new Date(receiptDeadline).toISOString()};
   const signed=wire(payload,post);
   await expect(publishP7PrivateSignedReviewOnce({client:publisher,reader,trust:scoped,selector,wire:signed})).resolves.toMatchObject({status:"P7_SIGNED_WIRE_COMMITTED_INDEPENDENT_READBACK_NO_GO"});
   const sweep=()=>runP6PrivateEpochExpiryCore({writer:expiryWriter,reader:expiryReader,manifest:m,apply:true,limit:1,maxBatches:1,privateDeadlineProfile:profile});
   const present=async()=> (await reader.query("SELECT logical_path FROM phase6_private.frozen_native_packet_v39 WHERE logical_path=ANY($1::text[]) ORDER BY logical_path",[paths])).rows.map(r=>r.logical_path);
   expect((await sweep()).receipts).toEqual([]);expect(await present()).toEqual([...paths].sort());
   const afterClock=async(ms:number)=>{await reader.query("SELECT pg_sleep(greatest(0,extract(epoch FROM ($1::timestamptz-clock_timestamp()))+0.05))",[new Date(ms).toISOString()]);};
   await afterClock(receiptDeadline);
   const first=await sweep();
   expect(first.deadlineDueObservedAtInitialRead).toBe(profile==="V0105");
   expect(first.dueOperationalMetadataPackets).toBe(profile==="V0105"?0:1);
   expect(first.receipts).toHaveLength(1);
   if(profile===P6_PRIVATE_METADATA_PROFILE)expect(first).toMatchObject({deadlineDueObservedDuringSweep:false,receipts:[{hardDueAtSweep:0}]});
   expect(first.receipts[0]).toMatchObject({packets:1,indexRevisions:0,commitAck:true,independentAggregateReceiptVerified:true});
   expect(await present()).toEqual([paths[1]]);
   await expect(readP7PrivateSignedReviews(reader,scoped,[selector])).rejects.toThrow("RECOVERY_PREVIOUSLY_ISSUED_NO_REISSUE");
   const retryNow=(await reader.query("SELECT clock_timestamp() AS at")).rows[0].at.getTime();
   expect(retryNow).toBeLessThan(fenceDeadline-1000);
   const retry=wire({...payload,reviewedAtUtc:new Date(retryNow-50).toISOString(),validUntilUtc:new Date(fenceDeadline-100).toISOString()},post);
   await expect(publishP7PrivateSignedReviewOnce({client:publisher,reader,trust:scoped,selector,wire:retry})).rejects.toThrow("ALREADY_PRESENT_READ_ONLY_RECONCILE");
   await afterClock(fenceDeadline);
   const second=await sweep();
   expect(second.deadlineDueObservedAtInitialRead).toBe(profile==="V0105");
   expect(second.dueOperationalMetadataPackets).toBe(profile==="V0105"?0:1);
   expect(second.receipts).toHaveLength(1);
   expect(second.receipts[0]).toMatchObject({packets:1,indexRevisions:0,commitAck:true,independentAggregateReceiptVerified:true});
   expect(await present()).toEqual([]);
   expect(()=>verifyP7StoredWire(scoped,selector,retry,new Date(fenceDeadline).toISOString())).toThrow("LIVE_REVIEW");
   expect(second.completeRetentionDeploymentVerified).toBe(false);
   if(profile===P6_PRIVATE_METADATA_PROFILE){
    // Valid digest-only PRE, lane and all-null POST reviews must not
    // make the normal expiry worker fail. A direct malformed/extra source
    // value in that generic kind stays hard (SQL storage permits the kind).
    const genericNow=(await reader.query("SELECT clock_timestamp() AS at")).rows[0].at.getTime();
    const genericDeadline=genericNow+8000, g=fixtures(genericNow), until=new Date(genericDeadline).toISOString();
    for(const [selector,payload,key] of [[g.a,g.prePayload,pre],[g.d,g.lanePayload,lane],[g.c,g.settlementPayload,post]] as const){
     const w=wire({...payload,manifestSha256:m,validUntilUtc:until},key);
     expect(await publishP7PrivateSignedReviewOnce({client:publisher,reader,trust:scoped,selector,wire:w})).toMatchObject({status:"P7_SIGNED_WIRE_COMMITTED_INDEPENDENT_READBACK_NO_GO"});
    }
    const malformed=[{...g.prePayload,manifestSha256:m,validUntilUtc:until,extraSourceValue:"CI synthetic should remain hard"},
     {...g.settlementPayload,manifestSha256:m,validUntilUtc:until,scope:{...g.settlementPayload.scope,evidence:{"T-6h":{flightInstanceId:"CI synthetic non-null source evidence"}}}}];
    for(let i=0;i<malformed.length;i++){
     const w=wire(malformed[i],post), b=Buffer.from(JSON.stringify(w)),d=createHash("sha256").update(b).digest("hex");
     await publisher.query("INSERT INTO phase6_private.frozen_native_packet_v39 (logical_path,kind,run_day_index,shard_index,reviewed_code_sha,manifest_sha256,rights_sha256,content_sha256,external_review_sha256,externally_reviewed_at_utc,retention_not_after_utc,payload_bytes,review_wire_bytes) VALUES($1,'PHASE7_SIGNED_REVIEW',31,1,$2,$3,$4,$5,$5,$6,$7,$8,NULL)",["data-collection/phase5/frozen/p7review_"+h("malformed ci "+i)+".json",code,m,rights,d,g.prePayload.issuedAtUtc,until,b]);
    }
    // Still-needed source-bearing custody is never eligible before its
    // independently signed cutoff: a neighboring populated cleanup cannot
    // silently replace missing final-consumer evidence with early DELETE.
    const stillLiveUntil=new Date(genericNow+45*60000).toISOString();
    const stillLivePath="data-collection/phase5/frozen/p7review_"+h("ci still-live source gate out")+".json";
    const stillLivePayload={...g.settlementPayload,manifestSha256:m,validUntilUtc:stillLiveUntil,
     scope:{...g.settlementPayload.scope,evidence:{"T-6h":{flightInstanceId:"CI synthetic still-live gate out"}}}};
    const stillLiveWire=wire(stillLivePayload,post),stillLiveBytes=Buffer.from(JSON.stringify(stillLiveWire));
    const stillLiveHash=createHash("sha256").update(stillLiveBytes).digest("hex");
    await publisher.query("INSERT INTO phase6_private.frozen_native_packet_v39 (logical_path,kind,run_day_index,shard_index,reviewed_code_sha,manifest_sha256,rights_sha256,content_sha256,external_review_sha256,externally_reviewed_at_utc,retention_not_after_utc,payload_bytes,review_wire_bytes) VALUES($1,'PHASE7_SIGNED_REVIEW',31,1,$2,$3,$4,$5,$5,$6,$7,$8,NULL)",[stillLivePath,code,m,rights,stillLiveHash,g.prePayload.issuedAtUtc,stillLiveUntil,stillLiveBytes]);
    // Existing restricted, no-payload deadline-pressure reader warns about
    // signed future contents even though the due-only sweep must not touch them.
    // In addition to a non-null signed POST review, guard an actual
    // SOURCE_QUERY_PACKET kind (synthetic original-shaped fixture only).
    const sourcePath="data-collection/phase5/frozen/sourceq_"+h("ci synthetic source still needed")+".json";
    const sourceBytes=Buffer.from(JSON.stringify({schema:"CI_SYNTHETIC_SOURCE_PACKET_ONLY",flightNumber:"CI123",scheduledDepartureUtc:new Date(genericNow).toISOString(),
     operatingCarrier:"CI",sourceCustodyRequiredForActivePREPOST:true,neverActualAeroDataBoxResponse:true}));
    const sourceHash=createHash("sha256").update(sourceBytes).digest("hex");
    await publisher.query("INSERT INTO phase6_private.frozen_native_packet_v39 (logical_path,kind,run_day_index,shard_index,reviewed_code_sha,manifest_sha256,rights_sha256,content_sha256,external_review_sha256,externally_reviewed_at_utc,retention_not_after_utc,payload_bytes,review_wire_bytes) VALUES($1,'SOURCE_QUERY_PACKET',31,2,$2,$3,$4,$5,$5,$6,$7,$8,NULL)",[sourcePath,code,m,rights,sourceHash,g.prePayload.issuedAtUtc,stillLiveUntil,sourceBytes]);
    const pressureBefore=await readP6PrivateDeadlinePressure(reader,readerLogin,m);
    const nearSource=pressureBefore.groups.find(x=>x.kind==="PHASE7_SIGNED_REVIEW"&&x.scope==="CURRENT");
    expect(nearSource).toBeDefined();
    expect(nearSource?.withinOneHour).toBeGreaterThanOrEqual(1);
    const nearQuery=pressureBefore.groups.find(x=>x.kind==="SOURCE_QUERY_PACKET"&&x.scope==="CURRENT");
    expect(nearQuery?.withinOneHour).toBe(1);
    expect(nearQuery?.due).toBe(0);
    expect(pressureBefore.deadlineDueObserved).toBe(false);
    const early=await runP6PrivateEpochExpiryCore({writer:expiryWriter,reader:expiryReader,manifest:m,apply:true,limit:8,maxBatches:1,privateDeadlineProfile:profile});
    expect(early).toMatchObject({status:"PRIVATE_EXPIRY_DUE_AT_READBACK_CLEARED",receipts:[],deadlineDueObservedAtInitialRead:false});
    expect((await reader.query("SELECT count(*)::int n FROM phase6_private.frozen_native_packet_v39 WHERE logical_path=$1 AND retention_not_after_utc=$2::timestamptz",[stillLivePath,stillLiveUntil])).rows[0].n).toBe(1);
    await afterClock(genericDeadline);
    const snapshot=await runP6PrivateEpochExpiryCore({writer:expiryWriter,reader:expiryReader,manifest:m,apply:false,privateDeadlineProfile:profile});
    expect(snapshot).toMatchObject({deadlineDueObservedAtInitialRead:true,dueOperationalMetadataPackets:3,before:{duePackets:5}});
    const hard=await runP6PrivateEpochExpiryCore({writer:expiryWriter,reader:expiryReader,manifest:m,apply:true,limit:8,maxBatches:1,privateDeadlineProfile:profile});
    expect(hard).toMatchObject({deadlineDueObservedAtInitialRead:true,dueOperationalMetadataPackets:3,status:"PRIVATE_EXPIRY_DUE_AT_READBACK_CLEARED"});
    expect(hard).toMatchObject({deadlineDueObservedDuringSweep:true});
    expect(hard.receipts[0]).toMatchObject({packets:5,indexRevisions:0,commitAck:true,independentAggregateReceiptVerified:true,hardDueAtSweep:2});
    // All five expired neighbors cleared, but the signed future source
    // still exists, unmodified, for its legitimate remaining PRE/POST use.
    const liveReadback=await reader.query("SELECT payload_bytes,content_sha256 FROM phase6_private.frozen_native_packet_v39 WHERE logical_path=$1 AND retention_not_after_utc=$2::timestamptz",[stillLivePath,stillLiveUntil]);
    expect(liveReadback.rowCount).toBe(1);
    expect(liveReadback.rows[0].payload_bytes).toEqual(stillLiveBytes);
    expect(liveReadback.rows[0].content_sha256).toBe(stillLiveHash);
    const sourceReadback=await reader.query("SELECT payload_bytes,content_sha256 FROM phase6_private.frozen_native_packet_v39 WHERE logical_path=$1 AND retention_not_after_utc=$2::timestamptz",[sourcePath,stillLiveUntil]);
    expect(sourceReadback.rowCount).toBe(1);
    expect(sourceReadback.rows[0].payload_bytes).toEqual(sourceBytes);
    expect(sourceReadback.rows[0].content_sha256).toBe(sourceHash);
   }
   console.log(profile+"_REAL_PG16_DUE_ONLY_RECEIPT_FENCE_ORDER_PASS_CI_ONLY");
  }finally{
   await owner.query("DELETE FROM clean.adb_phase6_authorization WHERE authorization_id='CI_ONLY' AND manifest_sha256=$1",[m]).catch(()=>{});
   try{if(oldSweepDefinition)await owner.query(oldSweepDefinition);if(oldDefinition)await owner.query(oldDefinition);}
   finally{await Promise.allSettled([owner.end(),reader.end(),publisher.end(),expiryWriter.end(),expiryReader.end()]);}
  }
 },40000);
 it("publishes immutable exact wires and independently reads them via restricted roles, no fallback",async()=>{
  if(process.env.GITHUB_ACTIONS!=="true"||process.env.DATABASE_URL!==url||process.env.V39_DATABASE_RUNTIME_URL!==url||
     process.env.AERODATABOX_API_KEY||process.env.RAPIDAPI_KEY||process.env.ADB_AUTO_COLLECT!=="0"||process.env.V39_PHASE6_PROCESS_ARMED!=="0")throw Error("DISPOSABLE_ONLY");
  const reader=new Client({connectionString:"postgresql://"+readerLogin+":ci-only-day-read@localhost:5432/neondb?sslmode=disable"});
  const publisher=new Client({connectionString:"postgresql://"+publisherLogin+":ci-only-day-pub@localhost:5432/neondb?sslmode=disable"});
  try{
   await reader.connect();await publisher.connect();await reader.query("SET ROLE phase6_private_frozen_reader_v39");await publisher.query("SET ROLE phase6_private_frozen_publisher_v39");
   const now=(await reader.query("SELECT clock_timestamp() AS at")).rows[0].at.getTime(),f=fixtures(now);
   // A valid signature must not make an out-of-contract provider value storable.
   const badPre=wire({...f.prePayload,sourceContent:"synthetic source body"},pre);
   await expect(publishP7PrivateSignedReviewOnce({client:publisher,reader,trust,selector:f.a,wire:badPre})).rejects.toThrow("METADATA_SHAPE");
   expect((await reader.query("SELECT count(*)::int n FROM phase6_private.frozen_native_packet_v39 WHERE logical_path=$1",[p7ReviewPath(f.a)])).rows[0].n).toBe(0);
   const badPost=wire({...f.settlementPayload,providerBody:"synthetic raw body"},post);
   await expect(publishP7PrivateSignedReviewOnce({client:publisher,reader,trust,selector:f.c,wire:badPost})).rejects.toThrow("CUSTODY_ENVELOPE");
   expect((await reader.query("SELECT count(*)::int n FROM phase6_private.frozen_native_packet_v39 WHERE logical_path=$1",[p7ReviewPath(f.c)])).rows[0].n).toBe(0);
   for(const [s,w] of [[f.a,f.aw],[f.b,f.bw],[f.c,f.cw]] as const){
    const args={client:publisher,reader,trust,selector:s,wire:w};
    expect(await publishP7PrivateSignedReviewOnce(args)).toMatchObject({status:"P7_SIGNED_WIRE_COMMITTED_INDEPENDENT_READBACK_NO_GO",providerCalls:0});
    await expect(publishP7PrivateSignedReviewOnce(args)).rejects.toThrow("ALREADY_PRESENT_READ_ONLY_RECONCILE");
   }
   expect([...(await readP7PrivateSignedReviews(reader,trust,[f.a,f.b,f.c])).values()]).toEqual([f.aw,f.bw,f.cw]);
   const q=await reader.query("SELECT count(*)::int AS n FROM phase6_private.frozen_native_packet_v39 WHERE kind IN ('PHASE7_SIGNED_REVIEW','PHASE7_RECOVERY_RECEIPT') AND retention_not_after_utc=$1::timestamptz AND manifest_sha256=$2",[f.validUntilUtc,manifest]);expect(q.rows[0].n).toBe(3);
   const kinds=await reader.query("SELECT kind,count(*)::int n FROM phase6_private.frozen_native_packet_v39 WHERE kind IN ('PHASE7_SIGNED_REVIEW','PHASE7_RECOVERY_RECEIPT') AND manifest_sha256=$1 GROUP BY kind ORDER BY kind",[manifest]);expect(kinds.rows).toEqual([{kind:"PHASE7_RECOVERY_RECEIPT",n:1},{kind:"PHASE7_SIGNED_REVIEW",n:2}]);
   // Actual PG16 metadata-only census: short signatures and the independent
   // replay fence fit inside one relay wake interval, not a purge proof.
   const pressure=await readP6PrivateDeadlinePressure(reader,readerLogin,manifest);
   expect(pressure).toMatchObject({status:"PRIVATE_DEADLINE_PRESSURE_READONLY_NO_GO",physicalDeletionVerified:false,schedulerLatencyBoundVerified:false,databaseWrites:0,withinExistingFifteenMinuteRelayCadence:true});
   expect(pressure.groups.find(g=>g.kind==="PHASE7_RECOVERY_RECEIPT"&&g.scope==="CURRENT")).toMatchObject({total:1,due:0,withinTwoMinutes:1,withinFifteenMinutes:1});
   expect(pressure.groups.find(g=>g.kind==="PHASE7_RECOVERY_FENCE"&&g.scope==="CURRENT")).toMatchObject({total:1,due:0,withinTenMinutes:1,withinFifteenMinutes:1});
   expect(pressure.groups.find(g=>g.kind==="PHASE7_SIGNED_REVIEW"&&g.scope==="CURRENT")).toMatchObject({total:2,due:0,withinTwoMinutes:2});
   const foreign=await readP6PrivateDeadlinePressure(reader,readerLogin,h("foreign census"));
   expect(foreign.otherManifestObjects).toBe(foreign.totals.total);
   expect(JSON.stringify(pressure)).not.toContain(p7ReviewPath(f.a));
   expect(P6_PRIVATE_DEADLINE_PRESSURE_SQL).not.toMatch(/payload_bytes|review_wire_bytes|logical_path|content_sha256/);
   await expect(readP6PrivateDeadlinePressure(publisher,publisherLogin,manifest)).rejects.toThrow("NOT_RESTRICTED_REAL_NEON_PG16_ROLE_OR_ACL");
   // Independent authority proof is stored separately from the signer proof,
   // even when both bind the same exact prospective permit.
   await expect(publishP7PrivateSignedReviewOnce({client:publisher,reader,trust,selector:f.d,wire:f.dw})).resolves.toMatchObject({status:"P7_SIGNED_WIRE_COMMITTED_INDEPENDENT_READBACK_NO_GO"});
   expect((await readP7PrivateSignedReviews(reader,trust,[f.d])).get(f.d.scopeSha256)).toEqual(f.dw);
   expect((await readP7PrivateSignedReviews(reader,trust,[f.a])).get(f.a.scopeSha256)).toEqual(f.aw);
   // Bound page of digest-only PRE evidence: one atomic insert and one
   // independent readback. A bad signature or already-published selector
   // cannot leave a partially committed page.
   const batchSelectors=[1,2,3].map(n=>({...f.a,scopeSha256:h("batch-permit-"+n)}));
   const items=batchSelectors.map(selector=>({selector,wire:wire({...f.prePayload,permitSha256:selector.scopeSha256},pre)}));
   const notPresent=async()=>Number((await reader.query("SELECT count(*)::int AS n FROM phase6_private.frozen_native_packet_v39 WHERE logical_path=ANY($1::text[])",[batchSelectors.map(p7ReviewPath)])).rows[0].n);
   await expect(publishP7PreEvidenceBatchOnce({client:publisher,reader,trust,items:[items[0],{...items[1],wire:wire({...f.prePayload,permitSha256:items[1].selector.scopeSha256},post)},items[2]]})).rejects.toThrow("SIGNATURE");
   expect(await notPresent()).toBe(0);
   await expect(publishP7PreEvidenceBatchOnce({client:publisher,reader,trust,items})).resolves.toMatchObject({status:"P7_PRE_BATCH_COMMITTED_INDEPENDENT_READBACK_NO_GO",committedCount:3,providerCalls:0});
   expect(await notPresent()).toBe(3);
   expect([...(await readP7PrivateSignedReviews(reader,trust,batchSelectors)).values()]).toEqual(items.map(x=>x.wire));
   const unseen={selector:{...f.a,scopeSha256:h("unseen")},wire:wire({...f.prePayload,permitSha256:h("unseen")},pre)};
   await expect(publishP7PreEvidenceBatchOnce({client:publisher,reader,trust,items:[unseen,items[0]]})).rejects.toThrow("ALREADY_PRESENT_READ_ONLY_RECONCILE");
   expect((await reader.query("SELECT count(*)::int AS n FROM phase6_private.frozen_native_packet_v39 WHERE logical_path=$1",[p7ReviewPath(unseen.selector)])).rows[0].n).toBe(0);
   await expect(publishP7PreEvidenceBatchOnce({client:publisher,reader,trust,items:[items[0],{selector:f.d,wire:f.dw}]})).rejects.toThrow("PRE_BATCH_SELECTOR");
   // F048/F007: actual PG16 write lifecycle for both existing custody
   // entrypoints. Fault injection is after the real database command:
   // losing an acknowledgement is not the same as not executing it.
   for(const mode of ["single","batch"] as const){
    for(const fault of ["BEGIN","ROLLBACK","COMMIT"] as const){
     const selector={...f.a,scopeSha256:h("write acknowledgement "+mode+" "+fault)};
     const original=wire({...f.prePayload,permitSha256:selector.scopeSha256},pre);
     const commands:string[]=[];
     const guarded=new Proxy(publisher,{get(target,k){
      if(k==="query")return async(sql:string,...args:unknown[])=>{
       commands.push(sql);
       const value=await Reflect.apply(target.query,target,[sql,...args]);
       if((sql.startsWith("BEGIN ")&&(fault==="BEGIN"||fault==="ROLLBACK"))||sql===fault)
        throw Error("CI_"+fault+"_ACK_LOST");
       return value;
      };
      const value=Reflect.get(target,k);return typeof value==="function"?value.bind(target):value;
     }});
     const attempt=(client:typeof publisher)=>mode==="single"?
      publishP7PrivateSignedReviewOnce({client,reader,trust,selector,wire:original}):
      publishP7PreEvidenceBatchOnce({client,reader,trust,items:[{selector,wire:original}]});
     const expected=fault==="COMMIT"?"UNKNOWN_COMMIT_READ_ONLY_RECONCILE":fault==="ROLLBACK"?"PUBLISH_ROLLBACK_UNACKNOWLEDGED":"CI_BEGIN_ACK_LOST";
     if(fault==="COMMIT")await expect(attempt(guarded)).resolves.toMatchObject({commitAcknowledged:false,providerCalls:0});
     else await expect(attempt(guarded)).rejects.toThrow(expected);
     expect(commands.filter(sql=>sql==="ROLLBACK")).toHaveLength(1);
     const n=async()=>(await reader.query("SELECT count(*)::int n FROM phase6_private.frozen_native_packet_v39 WHERE logical_path=$1",[p7ReviewPath(selector)])).rows[0].n;
     expect(await n()).toBe(fault==="COMMIT"?1:0);
     if(fault!=="BEGIN"){
      const count=commands.length;
      await expect(attempt(guarded)).rejects.toThrow("PUBLISH_SESSION_UNUSABLE");
      expect(commands).toHaveLength(count);
     }
     if(fault==="COMMIT"){
      expect((await readP7PrivateSignedReviews(reader,trust,[selector])).get(selector.scopeSha256)).toEqual(original);
      await expect(attempt(publisher)).rejects.toThrow("ALREADY_PRESENT_READ_ONLY_RECONCILE");
      expect(await n()).toBe(1);
     }
    }
   }
   // A lost writer acknowledgement alone is never accepted. If the real
   // independent reader cannot establish exact custody, retain UNKNOWN.
   const selector={...f.a,scopeSha256:h("unknown with unavailable independent readback")};
   const original=wire({...f.prePayload,permitSha256:selector.scopeSha256},pre);
   let inserts=0,reads=0;
   const lostAck=new Proxy(publisher,{get(target,k){
    if(k==="query")return async(sql:string,...args:unknown[])=>{
     if(sql.startsWith("INSERT INTO"))inserts++;
     const result=await Reflect.apply(target.query,target,[sql,...args]);
     if(sql==="COMMIT")throw Error("CI_COMMIT_ACK_LOST");
     return result;
    };
    const value=Reflect.get(target,k);return typeof value==="function"?value.bind(target):value;
   }});
   const unavailable={query:async()=>{reads++;throw Error("CI_INDEPENDENT_READER_UNAVAILABLE");}};
   await expect(publishP7PrivateSignedReviewOnce({client:lostAck,reader:unavailable,trust,selector,wire:original})).rejects.toThrow("UNKNOWN_COMMIT_READ_ONLY_RECONCILE");
   expect(inserts).toBe(1);expect(reads).toBeGreaterThan(0);
   expect((await readP7PrivateSignedReviews(reader,trust,[selector])).get(selector.scopeSha256)).toEqual(original);
   await expect(publishP7PrivateSignedReviewOnce({client:publisher,reader,trust,selector,wire:original})).rejects.toThrow("ALREADY_PRESENT_READ_ONLY_RECONCILE");
   // A caller mutating its wire while BEGIN is in flight cannot change
   // which exact independently signed bytes the publisher preserves.
   const mutableSelector={...f.a,scopeSha256:h("immutable caller publication")};
   const mutable=wire({...f.prePayload,permitSha256:mutableSelector.scopeSha256},pre);
   const exact=structuredClone(mutable),replacement=wire({...f.prePayload,permitSha256:mutableSelector.scopeSha256},post);
   const mutating=new Proxy(publisher,{get(target,k){
    if(k==="query")return async(sql:string,...args:unknown[])=>{
     const result=await Reflect.apply(target.query,target,[sql,...args]);
     if(sql.startsWith("BEGIN "))Object.assign(mutable,replacement);
     return result;
    };
    const value=Reflect.get(target,k);return typeof value==="function"?value.bind(target):value;
   }});
   await expect(publishP7PrivateSignedReviewOnce({client:mutating,reader,trust,selector:mutableSelector,wire:mutable})).resolves.toMatchObject({commitAcknowledged:true});
   expect((await readP7PrivateSignedReviews(reader,trust,[mutableSelector])).get(mutableSelector.scopeSha256)).toEqual(exact);
   console.log("F007_F048_REAL_PG16_CUSTODY_WRITE_ACK_NO_REPLAY_PASS");
   // Direct restricted INSERT must not smuggle source-shaped values into the
   // short operational kind even when bypassing the JS publisher completely.
   const badRecovery=wire({...f.recoveryPayload,originalAuditSha256:{flight:"synthetic-not-a-digest"}},post);
   const badFence={schema:"v39.phase7.operational-recovery-issued-fence.v1",receiptPathSha256:h("path"),hardNotAfterUtc:f.validUntilUtc,extra:"synthetic-source"};
   for(const [kind,value] of [["PHASE7_RECOVERY_RECEIPT",badRecovery],["PHASE7_RECOVERY_FENCE",badFence]] as const){
    const bytes=Buffer.from(JSON.stringify(value)),d=createHash("sha256").update(bytes).digest("hex");
    await expect(publisher.query("INSERT INTO phase6_private.frozen_native_packet_v39 (logical_path,kind,run_day_index,shard_index,reviewed_code_sha,manifest_sha256,rights_sha256,content_sha256,external_review_sha256,externally_reviewed_at_utc,retention_not_after_utc,payload_bytes,review_wire_bytes) VALUES($1,$2,31,1,$3,$4,$5,$6,$6,$7,$8,$9,NULL)",["data-collection/phase5/frozen/p7review_"+h(kind)+".json",kind,code,manifest,rights,d,f.recoveryPayload.reviewedAtUtc,f.validUntilUtc,bytes])).rejects.toMatchObject({code:"23514"});
   }
   await expect(readP7PrivateSignedReviews(reader,trust,[{...f.a,scopeSha256:h("absent")}])).rejects.toThrow("MISSING_EXACT_REVIEW_NO_FALLBACK");
   await expect(readP7PrivateSignedReviews(publisher,trust,[f.a])).rejects.toThrow();
   await expect(publisher.query("UPDATE phase6_private.frozen_native_packet_v39 SET retention_not_after_utc=clock_timestamp()+interval '1 day' WHERE logical_path=$1",[p7ReviewPath(f.a)])).rejects.toThrow();
   await expect(reader.query("DELETE FROM phase6_private.frozen_native_packet_v39 WHERE logical_path=$1",[p7ReviewPath(f.a)])).rejects.toThrow();
   // Simulate the original short-lived receipt being physically deleted,
   // keeping the independently read immutable issuance fence. A fresh wire
   // for the same original must never get a second committed receipt.
   const owner=new Client({connectionString:url});
   try{
    await owner.connect();
    const q2=await owner.query("SELECT kind,retention_not_after_utc,payload_bytes FROM phase6_private.frozen_native_packet_v39 WHERE logical_path=$1",[p7RecoveryFencePath(f.b)]);
    expect(q2.rows[0].kind).toBe("PHASE7_RECOVERY_FENCE");
    expect(q2.rows[0].retention_not_after_utc.toISOString()).toBe(new Date(Date.parse(f.recoveryPayload.originalAvailableAtUtc)+600000).toISOString());
    expect(q2.rows[0].payload_bytes.toString()).not.toContain(f.bw.payloadBase64);
    await owner.query("DELETE FROM phase6_private.frozen_native_packet_v39 WHERE logical_path=$1",[p7ReviewPath(f.b)]);
    await expect(readP7PrivateSignedReviews(reader,trust,[f.b])).rejects.toThrow("RECOVERY_PREVIOUSLY_ISSUED_NO_REISSUE");
    await expect(publishP7PrivateSignedReviewOnce({client:publisher,reader,trust,selector:f.b,wire:f.bw})).rejects.toThrow("ALREADY_PRESENT_READ_ONLY_RECONCILE");
   }finally{await owner.end()}
   // Actual same V0106 store, roles, immutability and expiry. An earlier
   // eligible task without custody does not veto a retained signed peer.
   const st=standaloneFixture((await reader.query("SELECT clock_timestamp() AS at")).rows[0].at.getTime());
   const missing=standaloneT6PreReviewSelector(st.s.runDayIndex,h("standalone absent peer"));
   expect((await readP7AvailableStandaloneT6Reviews(reader,st.t,[missing,st.s])).size).toBe(0);
   const batch=(selector=st.s,wire=st.wire)=>publishP7PreEvidenceBatchOnce({client:publisher,reader,trust:st.t,items:[{selector,wire}]});
   await expect(batch({...st.s,scopeSha256:h("wrong task")})).rejects.toThrow("STANDALONE_TASK_SCOPE");
   await expect(batch(st.s,{...st.wire,independentReviews:{...st.wire.independentReviews,missingT24Wire:{...st.wire.independentReviews.missingT24Wire,signatureBase64:Buffer.alloc(64).toString("base64")}}})).rejects.toThrow("SIGNATURE");
   expect((await readP7AvailableStandaloneT6Reviews(reader,st.t,[st.s])).size).toBe(0);
   await expect(batch()).resolves.toMatchObject({status:"P7_PRE_BATCH_COMMITTED_INDEPENDENT_READBACK_NO_GO",committedCount:1,providerCalls:0});
   expect([...(await readP7AvailableStandaloneT6Reviews(reader,st.t,[missing,st.s])).entries()]).toEqual([[st.s.scopeSha256,st.wire]]);
   expect((await readStandaloneReview(st.t.env,reader,st.s.runDayIndex,[missing.scopeSha256,st.s.scopeSha256]))?.preReviewWire).toEqual(st.wire);
   expect(await readStandaloneReview(st.t.env,reader,st.s.runDayIndex,[missing.scopeSha256])).toBeUndefined();
   await expect(publishP7PrivateSignedReviewOnce({client:publisher,reader,trust:st.t,selector:st.s,wire:st.wire})).rejects.toThrow("ALREADY_PRESENT_READ_ONLY_RECONCILE");
   const stored=(await reader.query("SELECT kind,retention_not_after_utc,payload_bytes FROM phase6_private.frozen_native_packet_v39 WHERE logical_path=$1",[p7ReviewPath(st.s)])).rows[0];
   expect(stored.kind).toBe("PHASE7_SIGNED_REVIEW");expect(stored.payload_bytes).toEqual(Buffer.from(JSON.stringify(st.wire)));
   expect(stored.retention_not_after_utc.toISOString()).toBe(verifyP7StandaloneT6StoredWire(st.t,st.s,st.wire,st.clock).validUntilUtc);
   await expect(readP7AvailableStandaloneT6Reviews(publisher,st.t,[st.s])).rejects.toThrow();
   console.log("P7_PRIVATE_SIGNED_REVIEW_REAL_PG16_EXACT_READBACK_PASS_SYNTHETIC_ONLY");
  }finally{await Promise.allSettled([reader.end(),publisher.end()])}
 },30000);
});

it("preserves exact historical signed review wire under explicitly approved current executable",()=>{
 const f=fixtures(Date.parse("2027-01-01T00:00:00.000Z")),old="9c9cddb1aaeb04934d94af2937ee158e6d991f6c",head="7".repeat(40);
 const e={...trust.env,GITHUB_ACTIONS:"true",GITHUB_REPOSITORY:"HKcode22/ReplitTranvr",GITHUB_REF:"refs/heads/main",GITHUB_EVENT_NAME:"workflow_dispatch",GITHUB_RUN_ATTEMPT:"1",GITHUB_SHA:head,V39_P5_APPROVED_CODE_SHA:old,P6_PHASE5B_RUNTIME_EXECUTABLE_SHA:head};
 expect(verifyP7StoredWire({...trust,env:e},f.a,f.aw,f.clock).wire).toEqual(f.aw);
 expect(()=>verifyP7StoredWire({...trust,env:{...e,P6_PHASE5B_RUNTIME_EXECUTABLE_SHA:"8".repeat(40)}},f.a,f.aw,f.clock)).toThrow("PROTECTED_STUDY");
});
