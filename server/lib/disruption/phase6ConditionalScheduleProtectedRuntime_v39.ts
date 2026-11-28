/** Existing restricted actors, independently authenticated conditional POST
 * signatures and the existing durable store. No key in the paid consumer. */
import {Pool,type PoolClient} from "pg";
import {readFileSync} from "node:fs";
import {compileP6ConditionalSchedulePolicy} from "./phase6ConditionalSchedulePolicyCompiler_v39";
import {sameP6NeonDatabaseEndpoint} from "./phase6SameNeonEndpoint_v39";
import {makeP5Stage28DedicatedRolePool} from "./phase5Stage28DedicatedRolePool_v39";
import {readP7RestrictedSourceClock} from "./phase7ExactSourcePreProofProducer_v39";
import {readP6DayEpochRestrictedReaderClock} from "./phase6DayEpochSignedIndexOnce_v39.mjs";
import {assertP6ConditionalT24MetadataReader} from "./phase6LaterT24EvidenceBatchReadOnly_v39";
import {preflightPhase7ConditionalT6ScopedReader} from "./phase7PostScopedGroup_v39";
import {assertPhase7DerivedStorageActor,hashPhase7DurableCandidate as hash} from "./phase7DurableDerivedBundleCandidate_v39";
import {readP6ActualConditionalPreGroup,type P6ConditionalPreGroupInput,type P6ConditionalPostReviewEnvelope} from "./phase6ConditionalScheduleReceiptProducer_v39";
import {readP6ConditionalPostBinding} from "./phase6ConditionalPostRequestBinding_v39";
import {settleP7ActualConditionalSchedule} from "./phase7ConditionalScheduleSettlement_v39";
import {admitPhase7ProtectedPostResolver,P7_POST_ACTORS} from "./phase7ProtectedPostResolver_v39";
import type {P6PostCommittedScope} from "./phase6ActualPostOutcomeObservability_v39";
import type {Phase7ConditionalPostConsumer} from "./phase7PostPreservationBridge_v39";
const hold=(s:string):never=>{throw Error("HOLD_P6_CONDITIONAL_RUNTIME_"+s)};
function url(raw:string|undefined,role:string,base?:URL){
 let u:URL;try{u=new URL(raw??"")}catch{return hold("RESTRICTED_ENDPOINT")}
 if(!sameP6NeonDatabaseEndpoint(u,base??u)||decodeURIComponent(u.username)!==role||!u.password||u.searchParams.getAll("sslmode").length!==1||
  !["require","verify-full"].includes(u.searchParams.get("sslmode")??"")||[...u.searchParams.keys()].some(k=>!["sslmode","channel_binding"].includes(k)))hold("RESTRICTED_ENDPOINT");
 return u;
}
async function rollback(c:PoolClient){try{await c.query("ROLLBACK");c.release(true)}catch{c.release(true);hold("ROLLBACK_UNACKNOWLEDGED")}}
export function assertP6ConditionalReadinessClock(e:NodeJS.ProcessEnv,policy:ReturnType<typeof compileP6ConditionalSchedulePolicy>["policy"],start:string,scoped:string,final:string,mode:"PRODUCTION"|"NONPAID_COMMISSION"="PRODUCTION"){
 if(mode!=="PRODUCTION"&&mode!=="NONPAID_COMMISSION")hold("READINESS_MODE");
 if(mode==="NONPAID_COMMISSION"&&(e.P6_CONDITIONAL_POST_CONFIRM!=="VERIFY_PROSPECTIVE_CONDITIONAL_POST_COMMISSION_NO_PROVIDER"||e.ADB_AUTO_COLLECT!=="0"||e.V39_PHASE6_PROCESS_ARMED!=="0"||
  [e.AERODATABOX_API_KEY,e.RAPIDAPI_KEY,e.P5_V39_OTHER_REST_RESERVE_DATABASE_URL,e.P5_V39_OTHER_REST_REVIEW_DATABASE_URL].some(Boolean)))hold("COMMISSION_READONLY_FUTURE_SCOPE");
 const [a,b,n]=[start,scoped,final].map(x=>Date.parse(x));
 if(![a,b,n].every(Number.isFinite)||n<b||b<a||n-a>120000||n>=Date.parse(policy.pairPolicy.expiresUtc)||
  mode==="PRODUCTION"&&n<Date.parse(policy.pairPolicy.effectiveUtc))hold("COMPLETED_POLICY_CLOCK");
 return final;
}
export function openP6ConditionalPostReadResources(e:NodeJS.ProcessEnv){
 const compiled=compileP6ConditionalSchedulePolicy(e);
 if(e.P6_CONDITIONAL_POST_RECEIPTS_APPROVED!=="1"||compiled.policyCommitmentSha256!==e.P6_CONDITIONAL_POST_POLICY_COMMITMENT_SHA256||
  e.ADB_AUTO_COLLECT!=="0"||e.NODE_TLS_REJECT_UNAUTHORIZED==="0"||e.DATABASE_URL||e.V39_DATABASE_RUNTIME_URL||e.P5_V39_PRE_DATABASE_URL||e.P6_PRIVATE_PUBLISHER_DATABASE_URL)hold("COMMISSIONED_RESTRICTED_SCOPE");
 const sourceUrl=url(e.V39_P5_SOURCE_DATABASE_URL,"phase5_p5_source_login_20261108"),login=e.P6_PHASE7_PRIVATE_REVIEW_READER_LOGIN;
 if(typeof login!=="string"||!/^phase6_private_reader_login_[a-z0-9_]{6,50}$/.test(login)||e.P6_PHASE7_PRIVATE_REVIEW_TRANSPORT_APPROVED!=="1")return hold("PRIVATE_READER_IDENTITY");
 const readerUrl=url(e.P6_PRIVATE_READER_DATABASE_URL,login,sourceUrl),scopedUrl=url(e.P6_PHASE7_POST_SCOPED_DATABASE_URL,P7_POST_ACTORS.scoped.role,sourceUrl);
 const rawSource=new Pool({connectionString:sourceUrl.toString(),max:1,connectionTimeoutMillis:8000,query_timeout:20000,application_name:"conditional_post_actual_source_read"});
 const source=makeP5Stage28DedicatedRolePool(rawSource,{group:"source",reviewedDedicatedLogin:"phase5_p5_source_login_20261108",forbiddenApplicationLogin:"phase5_runtime_application_login"});
 const scoped=new Pool({connectionString:scopedUrl.toString(),max:1,connectionTimeoutMillis:8000,query_timeout:20000,application_name:"conditional_post_scoped_group"});
 const privateReader=new Pool({connectionString:readerUrl.toString(),max:2,connectionTimeoutMillis:8000,query_timeout:20000,application_name:"conditional_post_witness_custody",options:"-c default_transaction_read_only=on"});
 const metadata={async connect(){const c=await privateReader.connect();try{await c.query("SET ROLE phase6_private_frozen_reader_v39");const release=c.release.bind(c);c.release=()=>release(true);return c}catch(err){c.release(true);throw err}}};
 const withPre=async<T>(prePacketBytes:Buffer,fn:(i:P6ConditionalPreGroupInput)=>Promise<T>):Promise<T>=>{
  const packet=JSON.parse(prePacketBytes.toString("utf8")),o=packet.conditionalSchedulePreReceipt?JSON.parse(Buffer.from(packet.conditionalSchedulePreReceipt.bodyBase64,"base64").toString("utf8")).observation:null;
  const v=compiled.dailyPolicy.nativeLaterReview,cfg=v.selectedTConfig;
  if(!o||!v.t24Custody||!cfg)hold("EXACT_PRE_WITNESS_SCOPE");
  const c=await metadata.connect();
  try{return await fn({trust:compiled.trust,sourcePool:source,scopedReader:scoped,scopedReaderRole:P7_POST_ACTORS.scoped.role,
   contract:compiled.prePolicy.contract,profile:compiled.prePolicy.profile,prePacketBytes,witnessMetadataPool:metadata,
   witnessCustody:{readerClient:c,trust:{...v.t24Custody,runDayIndex:o.runDayIndex,reviewedCodeSha:compiled.policy.reviewedCodeSha,
    manifestSha256:o.manifestSha256,rightsSha256:o.rightsSha256,releaseSha256:compiled.nativePolicy.releaseSha256,
    expectedFrameSha256:v.frameSha256,expectedConfigSha256:v.configSha256,expectedSelectedTVersion:cfg.milestone+":"+cfg.version+":"+cfg.artifactHash},
    scope:{privateT24CustodyApproved:true,existingPaidDispatchApproved:false,adbAutoCollect:"0",phase6ProcessArmed:"0",expectedSessionLogin:login}}});}
  finally{c.release()}
 };
 const preflight=async(mode:"PRODUCTION"|"NONPAID_COMMISSION"="PRODUCTION")=>{
  const start=await readP7RestrictedSourceClock(source),clock=await preflightPhase7ConditionalT6ScopedReader(scoped,P7_POST_ACTORS.scoped.role,compiled.prePolicy.contract);
  const c=await metadata.connect();let final:string;
  try{await c.query("BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY");await c.query("SET LOCAL statement_timeout='12000ms'");
   await assertP6ConditionalT24MetadataReader(c,login);final=await readP6DayEpochRestrictedReaderClock(c,login);}
  finally{await rollback(c)}
  return assertP6ConditionalReadinessClock(e,compiled.policy,start,clock,final!,mode);
 };
 return {compiled,source,scoped,privateReader,metadata,withPre,preflight,async close(){await Promise.allSettled([rawSource.end(),scoped.end(),privateReader.end()])}};
}
export async function preflightP7ConditionalBundleStore(writer:Pool,reader:Pool,expiryUtc:string){
 const expected=JSON.parse(readFileSync("data-collection/phase5b/reviews/v0116_expected_catalog.json","utf8"));
 let observed="";
 for(const [pool,role,ro] of [[writer,P7_POST_ACTORS.writer.role,false],[reader,P7_POST_ACTORS.reader.role,true]] as const){
  const c=await pool.connect();
  try{
   await c.query(ro?"BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY":"BEGIN");await c.query("SET LOCAL statement_timeout='12000ms'");
   await assertPhase7DerivedStorageActor(c,role,ro,expiryUtc);
   const q=await c.query("SELECT convalidated,pg_get_constraintdef(oid,true) expression FROM pg_constraint WHERE conrelid='phase7_private.derived_release_bundle_v39'::regclass AND conname=$1",[expected.newConstraintName]);
   if(q.rowCount!==1||q.rows[0].convalidated!==true||q.rows[0].expression!==expected.newExpression)hold("V0116_EXACT_INSTALLED_SHAPE");
   observed=(await assertPhase7DerivedStorageActor(c,role,ro,expiryUtc)).toISOString();
  }finally{await rollback(c)}
 }
 return observed;
}
export type P6ConditionalPostReviewTransport={preflight():Promise<void>;issue(scope:P6PostCommittedScope,prePacketBytes:Buffer):Promise<P6ConditionalPostReviewEnvelope>};
export function assertP6ConditionalCommittedRecoveryScope(e:NodeJS.ProcessEnv,scope:P6PostCommittedScope){
 if(e.P6_PHASE7_POST_RECOVERY_CONFIRM!=="RECOVER_EXACT_COMMITTED_POST_NO_PROVIDER"||e.V39_PHASE6_PROCESS_ARMED!=="0"||
  scope.packet.githubRunId!==e.P6_PHASE7_ORIGINAL_POST_RUN_ID||scope.packet.githubRunId===e.GITHUB_RUN_ID||
  [e.AERODATABOX_API_KEY,e.RAPIDAPI_KEY,e.P5_V39_OTHER_REST_RESERVE_DATABASE_URL,e.P5_V39_OTHER_REST_REVIEW_DATABASE_URL].some(Boolean))hold("RECOVERY_NO_PAID_SCOPE");
}
export function openP7ProtectedConditionalPostConsumer(e:NodeJS.ProcessEnv,packet:any,transport:P6ConditionalPostReviewTransport){
 if(Object.entries(e).some(([k,v])=>v&&/(?:_PRIVATE_KEY_BASE64|_REVIEWER_KEY_BASE64)$/.test(k)))hold("CONSUMER_SIGNER_FORBIDDEN");
 const admitted=admitPhase7ProtectedPostResolver(e),r=openP6ConditionalPostReadResources(e),urls=admitted.privateUrls;
 const writer=new Pool({connectionString:urls.writer,max:1,connectionTimeoutMillis:8000,query_timeout:20000}),reader=new Pool({connectionString:urls.reader,max:1,connectionTimeoutMillis:8000,query_timeout:20000});
 const close=async()=>{await Promise.allSettled([r.close(),writer.end(),reader.end()])};
 let exactPacketHash:string|null=null,finished=false;
 const readActualPre=async(p:any,prearm=false)=>{
  const at=await readP7RestrictedSourceClock(r.source),b=readP6ConditionalPostBinding(packet,r.compiled.trust,at,p.githubRunId);
  if(hash(b.packet)!==hash(p))hold("EXACT_SIGNED_PACKET");
  const actual=await r.withPre(b.prePacketBytes,readP6ActualConditionalPreGroup),now=Date.parse(actual.observedDbClockUtc);
  const lower=prearm?Date.parse(b.assessmentWatermarkUtc)-b.policy.requestPolicy.prearmLeadSeconds*1000:Date.parse(p.postDispatchEarliestUtc);
  if(now<lower||now>=Date.parse(p.postDispatchHardLatestUtc))hold("SIGNED_DISPATCH_CLOCK");
  const horizons=new Set(actual.privateFragments.map(f=>f.packet.rows[0].horizon));
  exactPacketHash=hash(p);
  return {observedDbClockUtc:actual.observedDbClockUtc,observedValidHorizonCount:horizons.size,missingPreHorizons:["T-24h","T-6h","T-90m"].filter(h=>!horizons.has(h as any))};
 };
 const consumer:Phase7ConditionalPostConsumer={outcomeTier:"CONDITIONAL_QUERY_FILTERED_SERVICE",policySha256:r.compiled.policySha256,
  async preflight(p){await r.preflight();await preflightP7ConditionalBundleStore(writer,reader,r.compiled.policy.researchExpiryUtc);await transport.preflight();await readActualPre(p,true)},readActualPre,
  async waitForDispatch(p){
   await this.preflight(p);const started=Date.now(),target=Date.parse(p.postDispatchEarliestUtc);let prior=-Infinity;
   for(;;){const now=Date.parse(await readP7RestrictedSourceClock(r.source));
    if(now<prior||target-now>600000||Date.now()-started>660000||now>=Date.parse(p.postDispatchHardLatestUtc))hold("ORIGINAL_PREARM_WINDOW");
    prior=now;if(now>=target)return;await new Promise(resolve=>setTimeout(resolve,Math.min(5000,target-now)));
   }
  },
  async preserveConditionalCommitted(scope){
   if(finished||hash(scope.packet)!==exactPacketHash)hold("ONE_EXACT_COMMITTED_ORIGINAL_NO_REPLAY");finished=true;
   const start=Date.now();let prior=-Infinity,clock="";
   const W=Date.parse(packet.conditionalPostSourceBinding.assessmentWatermarkUtc);
   for(;;){clock=await readP7RestrictedSourceClock(r.source);const n=Date.parse(clock);
    if(n<prior||W-n>300000||Date.now()-start>360000)hold("FROZEN_W_WAIT_BOUND");prior=n;if(n>=W)break;
    await new Promise(resolve=>setTimeout(resolve,Math.min(5000,W-n)));
   }
   const b=readP6ConditionalPostBinding(packet,r.compiled.trust,clock,scope.packet.githubRunId);
   const issued=await transport.issue(scope,b.prePacketBytes);
   const settled=await settleP7ActualConditionalSchedule({trust:r.compiled.trust,issued,committedPost:scope,contract:r.compiled.prePolicy.contract,
    profile:r.compiled.prePolicy.profile,scopedReader:r.scoped,bundleWriter:writer,bundleReader:reader});
   if(settled.conditionalObserved!==1||settled.physicalObserved!==0)hold("EXACT_CONDITIONAL_READBACK");
   return {independentlyReadBack:true,sourceMappingPersisted:false,providerCalls:0,verifiedGroupCount:1,conditionalObserved:1,physicalObserved:0,observedAtUtc:settled.observedAtUtc};
  }};
 const recoverCommitted=async(scope:P6PostCommittedScope)=>{
  assertP6ConditionalCommittedRecoveryScope(e,scope);
  await r.preflight();await preflightP7ConditionalBundleStore(writer,reader,r.compiled.policy.researchExpiryUtc);await transport.preflight();
  const clock=await readP7RestrictedSourceClock(r.source),binding=readP6ConditionalPostBinding(packet,r.compiled.trust,clock,scope.packet.githubRunId);
  if(hash(binding.packet)!==hash(scope.packet)||exactPacketHash!==null||finished)hold("RECOVERY_EXACT_COMMITTED_PACKET");
  exactPacketHash=hash(binding.packet);
  // No pre-spend admission or paid window substitution. The isolated
  // reviewer rereads this already committed original at the unchanged W;
  // all original freshness, source expiry and task checks still apply.
  return consumer.preserveConditionalCommitted(scope);
 };
 return {consumer,recoverCommitted,close};
}
