/** Existing restricted actors, independently authenticated conditional POST
 * signatures and the existing durable store. No key in the paid consumer. */
import {Pool,type PoolClient} from "pg";
import {createHash,createPublicKey,type KeyObject} from "node:crypto";
import {readFileSync} from "node:fs";
import {compileP6ConditionalSchedulePolicy} from "./phase6ConditionalSchedulePolicyCompiler_v39";
import {sameP6NeonDatabaseEndpoint} from "./phase6SameNeonEndpoint_v39";
import {makeP5Stage28DedicatedRolePool} from "./phase5Stage28DedicatedRolePool_v39";
import {readP7RestrictedSourceClock,waitP7RestrictedSourceClockUntil} from "./phase7ExactSourcePreProofProducer_v39";
import {readP6DayEpochRestrictedReaderClock,withP6DayEpochReadSnapshot} from "./phase6DayEpochSignedIndexOnce_v39.mjs";
import {assertP6ConditionalT24MetadataReader} from "./phase6LaterT24EvidenceBatchReadOnly_v39";
import {preflightPhase7ConditionalT6ScopedReader} from "./phase7PostScopedGroup_v39";
import {assertPhase7DerivedStorageActor,hashPhase7DurableCandidate as hash} from "./phase7DurableDerivedBundleCandidate_v39";
import {readP6ActualConditionalPreGroup,type P6ConditionalPreGroupInput,type P6ConditionalPostReviewEnvelope} from "./phase6ConditionalScheduleReceiptProducer_v39";
import {readP6ActualStandaloneT6PreGroup,issueP6StandaloneT6PostReceipt,privateP6StandaloneT6ActualPostEnvelope,verifyP6StandaloneT6ActualPostEnvelope,type P6StandaloneT6PreGroupInput,type P6StandaloneT6ActualPostVerificationInput,type P6StandaloneT6VerifiedPostIssue} from "./phase6StandaloneT6PostReceiptProducer_v39";
import {readP6StandaloneT6SchedulePolicy,requireP6StandaloneT6PreReviewResult,type P6StandaloneT6PreReviewResult,type P6StandaloneT6ScheduleReceiptTrust} from "./phase6StandaloneT6ScheduleReceipts_v39";
import type {P6ConditionalPreSourceScope} from "./phase6ConditionalScheduleReceipts_v39";
import {readP6ConditionalPostBinding,readP6StandaloneT6PostBinding} from "./phase6ConditionalPostRequestBinding_v39";
import {settleP7ActualConditionalSchedule,settleP7StandaloneT6ConditionalSchedule} from "./phase7ConditionalScheduleSettlement_v39";
import type {P6StandaloneT6PairWire} from "./phase6StandaloneT6ScheduleReceipts_v39";
import {admitPhase7ProtectedPostResolver,P7_POST_ACTORS} from "./phase7ProtectedPostResolver_v39";
import type {P6PostCommittedScope} from "./phase6ActualPostOutcomeObservability_v39";
import type {Phase7ConditionalPostConsumer} from "./phase7PostPreservationBridge_v39";
const hold=(s:string):never=>{throw Error("HOLD_P6_CONDITIONAL_RUNTIME_"+s)};
/** SOURCE and private custody both SET ROLE before opening their read
 * transaction. A transaction-pooler cannot promise that this role state
 * survives into the next transaction. Use the same commissioned endpoint's
 * direct host for those session-bound readers; do not change database,
 * identity, credentials, channel binding or authorization.
 */
export function conditionalRestrictedReaderUrl(raw:string|undefined,role:string,base?:URL,sessionBound=false){
 let u:URL;try{u=new URL(raw??"")}catch{return hold("RESTRICTED_ENDPOINT")}
 if(!sameP6NeonDatabaseEndpoint(u,base??u)||decodeURIComponent(u.username)!==role||!u.password||u.searchParams.getAll("sslmode").length!==1||
  !["require","verify-full"].includes(u.searchParams.get("sslmode")??"")||[...u.searchParams.keys()].some(k=>!["sslmode","channel_binding"].includes(k))||
  (u.searchParams.has("channel_binding")&&(u.searchParams.getAll("channel_binding").length!==1||u.searchParams.get("channel_binding")!=="require")))hold("RESTRICTED_ENDPOINT");
 // Match the existing exact PRE source opener: legacy require is accepted
 // as input but the actual restricted connection always verifies TLS.
 u.searchParams.set("sslmode","verify-full");
 if(sessionBound){
  const [label,...suffix]=u.hostname.split(".");
  u.hostname=[label.replace(/-pooler$/,""),...suffix].join(".");
  if(!sameP6NeonDatabaseEndpoint(u,base??new URL(raw!)))hold("RESTRICTED_ENDPOINT");
 }
 return u;
}
async function rollback(c:PoolClient){try{await c.query("ROLLBACK")}catch{hold("ROLLBACK_UNACKNOWLEDGED")}finally{c.release(true)}}
export function assertP6ConditionalReadinessClock(e:NodeJS.ProcessEnv,policy:ReturnType<typeof compileP6ConditionalSchedulePolicy>["policy"],start:string,scoped:string,final:string,mode:"PRODUCTION"|"NONPAID_COMMISSION"="PRODUCTION"){
 if(mode!=="PRODUCTION"&&mode!=="NONPAID_COMMISSION")hold("READINESS_MODE");
 if(mode==="NONPAID_COMMISSION"&&(e.P6_CONDITIONAL_POST_CONFIRM!=="VERIFY_PROSPECTIVE_CONDITIONAL_POST_COMMISSION_NO_PROVIDER"||e.ADB_AUTO_COLLECT!=="0"||e.V39_PHASE6_PROCESS_ARMED!=="0"||
  [e.AERODATABOX_API_KEY,e.RAPIDAPI_KEY,e.P5_V39_OTHER_REST_RESERVE_DATABASE_URL,e.P5_V39_OTHER_REST_REVIEW_DATABASE_URL].some(Boolean)))hold("COMMISSION_READONLY_FUTURE_SCOPE");
 const [a,b,n]=[start,scoped,final].map(x=>Date.parse(x));
 if(![a,b,n].every(Number.isFinite)||n<b||b<a||n-a>120000||n>=Date.parse(policy.pairPolicy.expiresUtc)||
  mode==="PRODUCTION"&&n<Date.parse(policy.pairPolicy.effectiveUtc))hold("COMPLETED_POLICY_CLOCK");
 return final;
}
/** Project existing authenticated candidate-page metadata for the standalone
 * actual reader. This is not an admission or a signed custody adapter:
 * the reader independently rereads the exact original and committed group.
 * Existing reviewed source geometry is not copied into a new policy/secret. */
export function bindP6StandaloneT6PlanningSourceScope(compiled:ReturnType<typeof compileP6ConditionalSchedulePolicy>,page:any,
 trust:P6StandaloneT6ScheduleReceiptTrust,preReview:P6StandaloneT6PreReviewResult):P6ConditionalPreSourceScope{
 requireP6StandaloneT6PreReviewResult(preReview);
 const policy=readP6StandaloneT6SchedulePolicy(trust.policyBytes,trust.expectedPolicySha256),base=compiled.policy,
  q=policy.pairPolicy,p=base.pairPolicy,pre=preReview.privatePreReceipt,o=pre.observation,
  delegation=compiled.dailyPolicy.conditionalLaterPermitReview,n=compiled.nativePolicy,s=page?.privateSourceScope,m=s?.conditionalServiceScope;
 let reviewerFingerprint="";
 try{reviewerFingerprint=createHash("sha256").update(createPublicKey(trust.independentReviewerPublicKeyPem).export({format:"der",type:"spki"})).digest("hex")}catch{}
 if(reviewerFingerprint!==compiled.preProofReviewerFingerprintSha256||
  policy.independentReviewerSpkiSha256!==compiled.preProofReviewerFingerprintSha256||
  preReview.policySha256!==trust.expectedPolicySha256||!delegation?.standaloneNoT24ProtocolSha256||
  policy.standaloneNoT24ProtocolSha256!==delegation.standaloneNoT24ProtocolSha256||policy.reviewedCodeSha!==base.reviewedCodeSha||
  policy.contractSha256!==base.contractSha256||policy.profileSha256!==base.profileSha256||policy.researchExpiryUtc!==base.researchExpiryUtc||
  policy.firstRunDayIndex<base.firstRunDayIndex||policy.lastRunDayIndex>base.lastRunDayIndex||
  q.manifestSha256!==p.manifestSha256||q.rightsSha256!==p.rightsSha256||q.protocolSha256!==p.protocolSha256||
  q.preSignerSpkiSha256!==p.preSignerSpkiSha256||q.postSignerSpkiSha256!==p.postSignerSpkiSha256||
  Date.parse(q.effectiveUtc)<Date.parse(p.effectiveUtc)||Date.parse(q.expiresUtc)>Date.parse(p.expiresUtc))
  hold("STANDALONE_EXISTING_REVIEW_SCOPE");
 if(page?.status!=="ACTUAL_CONDITIONAL_T6_POST_PRE_CANDIDATE_PAGE_NO_GO"||page.providerCalls!==0||page.databaseWrites!==0||
  page.postPacketsIssued!==0||page.phase6PaidGo!==false||!Array.isArray(page.privateCandidates)||!Array.isArray(page.privateDecisions)||
  s?.manifestSha256!==o.manifestSha256||s?.rightsReviewSha256!==o.rightsSha256||s?.reviewedReleaseSha256!==n.releaseSha256||
  s?.providerContractSha256!==n.reviewedProviderContractSha256||page.privateReviewedFrameSha256!==n.reviewedFrameSha256||
  page.runDayIndex!==o.runDayIndex||s?.runDayIndex!==o.runDayIndex||s?.airportIcao!==o.originIcao||s?.horizon!=="T-6h"||
  !m||m.reviewedConditionalServiceScope!==true||m.protocolSha256!==o.protocolSha256)
  hold("STANDALONE_ORIGINAL_CANDIDATE_SCOPE");
 const candidates=page.privateCandidates.filter((v:any)=>v.flightInstanceId===o.serviceKey),decisions=page.privateDecisions.filter((v:any)=>v.flightInstanceId===o.serviceKey),
  c=candidates[0],d=decisions[0];
 if(candidates.length!==1||decisions.length!==1||c.expectedPacketSha256!==pre.stage14TaskPacketSha256||c.expectedT24ReceiptSha256!==undefined||
  c.expectedSelectedTNativeUtc!==o.firstScheduledDepartureUtc||d.status!=="ACTUAL_RETAINED_CONDITIONAL_T6_FOR_POST_REVIEW"||
  d.expectedSignedPacketSha256!==pre.stage14TaskPacketSha256||d.queryDigestSha256!==s.queryDigestSha256||
  String(d.originalPopulationQueryId).toLowerCase()!==o.sourceQueryId.toLowerCase()||d.originalSourceResponseSha256!==o.sourceResponseSha256||
  d.originalSourceAvailableAtUtc!==o.sourceAvailableUtc||d.sourceExpiresAtUtc!==o.sourceExpiresUtc||
  d.selectedScheduledDepartureUtc!==o.firstScheduledDepartureUtc||d.reportedScheduledDepartureUtc!==o.scheduledDepartureUtc)
  hold("STANDALONE_EXACT_TASK_AND_ORIGINAL");
 return Object.freeze({queryDigestSha256:s.queryDigestSha256,frameSha256:page.privateReviewedFrameSha256,configSha256:d.configSha256,
  selectedTVersion:d.selectedTVersion,releaseSha256:s.reviewedReleaseSha256,providerContractSha256:s.providerContractSha256,slot:s.slot,
  cohortStartUtc:m.cohortStartUtc,serviceWindowStartUtc:s.expectedServiceWindowStartUtc,serviceWindowEndUtc:s.expectedServiceWindowEndUtc});
}
/** Receiver adapter: derive the source scope only after the transported
 * standalone PRE and independent review signatures verify. The shared
 * producer then re-reads the original POST and exact task/group through the
 * existing protected read-only actors before rebuilding its private brand. */
export function verifyP6StandaloneT6PostEnvelopeAgainstReviewedPage(input:Omit<P6StandaloneT6ActualPostVerificationInput,"sourceScope"|"sourceScopeForPreReview">&{
 compiled:ReturnType<typeof compileP6ConditionalSchedulePolicy>;page:any}){
 const {compiled,page,...verification}=input;
 return verifyP6StandaloneT6ActualPostEnvelope({...verification,sourceScopeForPreReview:preReview=>
  bindP6StandaloneT6PlanningSourceScope(compiled,page,input.trust,preReview)});
}
/** Execute the existing local reviewer operation for a published standalone
 * T6 packet. The same function is used by the socket role and synthetic
 * end-to-end coverage, so packet binding, source scope and signed envelope
 * cannot drift into separate implementations. */
export async function issueP6StandaloneT6PostRoleReview(input:{packet:any;
 resources:Pick<ReturnType<typeof openP6ConditionalPostReadResources>,"compiled"|"source"|"scoped">;
 committedPost:P6PostCommittedScope;postSigner:KeyObject}):Promise<P6StandaloneT6PairWire>{
 const {compiled,source,scoped}=input.resources,observedDbClockUtc=await readP7RestrictedSourceClock(source),
  binding=readP6StandaloneT6PostBinding(input.packet,compiled,observedDbClockUtc,input.committedPost.packet.githubRunId),
  sourceScope=bindP6StandaloneT6PlanningSourceScope(compiled,binding.page,binding.trust,binding.preReview),
  issued=await issueP6StandaloneT6PostReceipt({trust:binding.trust,preReview:binding.preReview,sourcePool:source,scopedReader:scoped,
   scopedReaderRole:P7_POST_ACTORS.scoped.role,contract:compiled.prePolicy.contract,profile:compiled.prePolicy.profile,
   prePacketBytes:binding.prePacketBytes,sourceScope,committedPost:input.committedPost,postSigner:input.postSigner});
 return privateP6StandaloneT6ActualPostEnvelope(issued);
}
export function openP6ConditionalPostReadResources(e:NodeJS.ProcessEnv){
 // This shared POST opener accepts either independently approved route.
 // Witnessed custody remains mandatory when the selected route uses it.
 const compiled=compileP6ConditionalSchedulePolicy(e,undefined,true);
 if(e.P6_CONDITIONAL_POST_RECEIPTS_APPROVED!=="1"||compiled.policyCommitmentSha256!==e.P6_CONDITIONAL_POST_POLICY_COMMITMENT_SHA256||
  e.ADB_AUTO_COLLECT!=="0"||e.NODE_TLS_REJECT_UNAUTHORIZED==="0"||e.DATABASE_URL||e.V39_DATABASE_RUNTIME_URL||e.P5_V39_PRE_DATABASE_URL||e.P6_PRIVATE_PUBLISHER_DATABASE_URL)hold("COMMISSIONED_RESTRICTED_SCOPE");
 const sourceUrl=conditionalRestrictedReaderUrl(e.V39_P5_SOURCE_DATABASE_URL,"phase5_p5_source_login_20261108",undefined,true),login=e.P6_PHASE7_PRIVATE_REVIEW_READER_LOGIN;
 if(typeof login!=="string"||!/^phase6_private_reader_login_[a-z0-9_]{6,50}$/.test(login)||e.P6_PHASE7_PRIVATE_REVIEW_TRANSPORT_APPROVED!=="1")return hold("PRIVATE_READER_IDENTITY");
 const readerUrl=conditionalRestrictedReaderUrl(e.P6_PRIVATE_READER_DATABASE_URL,login,sourceUrl,true),scopedUrl=conditionalRestrictedReaderUrl(e.P6_PHASE7_POST_SCOPED_DATABASE_URL,P7_POST_ACTORS.scoped.role,sourceUrl);
 const rawSource=new Pool({connectionString:sourceUrl.toString(),max:1,connectionTimeoutMillis:8000,query_timeout:20000,application_name:"conditional_post_actual_source_read"});
 const source=makeP5Stage28DedicatedRolePool(rawSource,{group:"source",reviewedDedicatedLogin:"phase5_p5_source_login_20261108",forbiddenApplicationLogin:"phase5_runtime_application_login"});
 const scoped=new Pool({connectionString:scopedUrl.toString(),max:1,connectionTimeoutMillis:8000,query_timeout:20000,application_name:"conditional_post_scoped_group"});
 const privateReader=new Pool({connectionString:readerUrl.toString(),max:2,connectionTimeoutMillis:8000,query_timeout:20000,application_name:"conditional_post_witness_custody",options:"-c default_transaction_read_only=on"});
 const metadata={async connect(){const c=await privateReader.connect();try{await c.query("SET ROLE phase6_private_frozen_reader_v39");const release=c.release.bind(c);c.release=()=>release(true);return c}catch(err){c.release(true);throw err}}};
 const preResources={sourcePool:source,scopedReader:scoped,scopedReaderRole:P7_POST_ACTORS.scoped.role,
  contract:compiled.prePolicy.contract,profile:compiled.prePolicy.profile};
 const readStandalonePre=async(input:{trust:P6StandaloneT6ScheduleReceiptTrust;preReview:P6StandaloneT6PreReviewResult;prePacketBytes:Buffer;page:any})=>{
  const sourceScope=bindP6StandaloneT6PlanningSourceScope(compiled,input.page,input.trust,input.preReview);
  const actual:P6StandaloneT6PreGroupInput={...preResources,trust:input.trust,preReview:input.preReview,prePacketBytes:input.prePacketBytes,sourceScope};
  return readP6ActualStandaloneT6PreGroup(actual);
 };
 const verifyStandalonePostEnvelope=async(input:Omit<P6StandaloneT6ActualPostVerificationInput,"sourcePool"|"scopedReader"|"scopedReaderRole"|"contract"|"profile"|"sourceScope"|"sourceScopeForPreReview">&{page:any})=>
  verifyP6StandaloneT6PostEnvelopeAgainstReviewedPage({...preResources,...input,compiled,page:input.page});
 const withPre=async<T>(prePacketBytes:Buffer,fn:(i:P6ConditionalPreGroupInput)=>Promise<T>):Promise<T>=>{
  const packet=JSON.parse(prePacketBytes.toString("utf8")),o=packet.conditionalSchedulePreReceipt?JSON.parse(Buffer.from(packet.conditionalSchedulePreReceipt.bodyBase64,"base64").toString("utf8")).observation:null;
  const v=compiled.dailyPolicy.nativeLaterReview,cfg=v?.selectedTConfig;
  if(!compiled.witnessedT24CustodyApproved||!o||!v?.t24Custody||!cfg)hold("EXACT_PRE_WITNESS_SCOPE");
  const c=await metadata.connect();
  try{return await fn({...preResources,trust:compiled.trust,prePacketBytes,witnessMetadataPool:metadata,
   witnessCustody:{readerClient:c,trust:{...v.t24Custody,runDayIndex:o.runDayIndex,reviewedCodeSha:compiled.policy.reviewedCodeSha,
    manifestSha256:o.manifestSha256,rightsSha256:o.rightsSha256,releaseSha256:compiled.nativePolicy.releaseSha256,
    expectedFrameSha256:v.frameSha256,expectedConfigSha256:v.configSha256,expectedSelectedTVersion:cfg.milestone+":"+cfg.version+":"+cfg.artifactHash},
    scope:{privateT24CustodyApproved:true,existingPaidDispatchApproved:false,adbAutoCollect:"0",phase6ProcessArmed:"0",expectedSessionLogin:login}}});}
  finally{c.release()}
 };
 const preflight=async(mode:"PRODUCTION"|"NONPAID_COMMISSION"="PRODUCTION",tier:"WITNESSED"|"STANDALONE"="WITNESSED")=>{
  if(tier==="WITNESSED"&&!compiled.witnessedT24CustodyApproved)hold("WITNESSED_T24_CUSTODY_NOT_APPROVED");
  const start=await readP7RestrictedSourceClock(source),clock=await preflightPhase7ConditionalT6ScopedReader(scoped,P7_POST_ACTORS.scoped.role,compiled.prePolicy.contract);
  const c=await metadata.connect();
  try{
   const final=await withP6DayEpochReadSnapshot(c,"packet",async()=>{
    if(tier==="WITNESSED")await assertP6ConditionalT24MetadataReader(c,login);return readP6DayEpochRestrictedReaderClock(c,login);
   },hold);
   return assertP6ConditionalReadinessClock(e,compiled.policy,start,clock,final,mode);
  }finally{c.release(true)}
 };
 const preflightStandalone=()=>preflight("PRODUCTION","STANDALONE");
 return {compiled,source,scoped,privateReader,metadata,withPre,readStandalonePre,verifyStandalonePostEnvelope,preflight,preflightStandalone,
  async close(){await Promise.allSettled([rawSource.end(),scoped.end(),privateReader.end()])}};
}
export async function preflightP7ConditionalBundleStore(writer:Pool,reader:Pool,expiryUtc:string){
 const expected=JSON.parse(readFileSync("data-collection/phase5b/reviews/v0116_expected_catalog.json","utf8"));
 let observed="";
 for(const [pool,role,ro] of [[writer,P7_POST_ACTORS.writer.role,false],[reader,P7_POST_ACTORS.reader.role,true]] as const){
  const c=await pool.connect();
  try{
   await c.query(ro?"BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY":"BEGIN");await c.query("SET LOCAL statement_timeout='12000ms'");
   try{
    observed=(await assertPhase7DerivedStorageActor(c,role,ro,expiryUtc,{name:expected.newConstraintName,expression:expected.newExpression})).toISOString();
   }catch(err){
    if((err as Error)?.message==="PHASE7_DURABLE_BUNDLE_REJECTED:exact-installed-shape")hold("V0116_EXACT_INSTALLED_SHAPE");
    throw err;
   }
  }finally{await rollback(c)}
 }
 return observed;
}
export type P6ConditionalPostReviewTransport={preflight():Promise<void>;issue(scope:P6PostCommittedScope,prePacketBytes:Buffer):Promise<P6ConditionalPostReviewEnvelope>;
 issueStandalone?(scope:P6PostCommittedScope):Promise<P6StandaloneT6PairWire>};
/** Actual live and recovery consumer handoff. The watermark clock was
 * read BEFORE invoking the independent reviewer. It cannot authenticate
 * a later signed review. Observe the same restricted database AFTER
 * receipt transport, before signature/freshness verification, and require
 * the receiver's own completed SOURCE/group read to follow that clock.
 * No caller-supplied signed time, process clock or renewed window. */
export async function receiveP6StandaloneT6PostReview(input:{
 source:Parameters<typeof readP7RestrictedSourceClock>[0];watermarkObservedAtUtc:string;
 issue:()=>Promise<P6StandaloneT6PairWire>;
 verify:(envelope:P6StandaloneT6PairWire,nowUtc:string)=>Promise<P6StandaloneT6VerifiedPostIssue>;
}){
 const before=Date.parse(input.watermarkObservedAtUtc);
 if(!Number.isFinite(before)||new Date(before).toISOString()!==input.watermarkObservedAtUtc)hold("STANDALONE_REVIEW_HANDOFF_CLOCK");
 const envelope=await input.issue(),receiverClock=await readP7RestrictedSourceClock(input.source),received=Date.parse(receiverClock);
 if(!Number.isFinite(received)||received<before)hold("STANDALONE_REVIEW_HANDOFF_CLOCK");
 const verified=await input.verify(envelope,receiverClock);
 const completed=Date.parse(verified.privateSourceEvidence.observedDbClockUtc);
 if(!Number.isFinite(completed)||completed<received||completed-received>120000)hold("STANDALONE_REVIEW_RECEIVER_CLOCK");
 return verified;
}
export function assertP6ConditionalCommittedRecoveryScope(e:NodeJS.ProcessEnv,scope:P6PostCommittedScope){
 if(e.P6_PHASE7_POST_RECOVERY_CONFIRM!=="RECOVER_EXACT_COMMITTED_POST_NO_PROVIDER"||e.V39_PHASE6_PROCESS_ARMED!=="0"||
  scope.packet.githubRunId!==e.P6_PHASE7_ORIGINAL_POST_RUN_ID||scope.packet.githubRunId===e.GITHUB_RUN_ID||
  [e.AERODATABOX_API_KEY,e.RAPIDAPI_KEY,e.P5_V39_OTHER_REST_RESERVE_DATABASE_URL,e.P5_V39_OTHER_REST_REVIEW_DATABASE_URL].some(Boolean))hold("RECOVERY_NO_PAID_SCOPE");
}
/** Shared actual PRE verification for conditional POST routes. Only the
 * existing restricted readers are used; no writer, reservation, provider
 * credential, signing key or automatic dispatch approval is returned.
 * A future parent must independently admit its own reviewed automatic
 * scope and exact packet/route before using this scientific check.
 */
type ConditionalPostBindingResources=Pick<ReturnType<typeof openP6ConditionalPostReadResources>,"compiled"|"source">;
async function authenticateP6ConditionalPostBinding(r:ConditionalPostBindingResources,packet:any,p:any,prearm:boolean){
 const witnessed=packet?.conditionalPostSourceBinding!==undefined,standalone=packet?.standaloneT6PostSourceBinding!==undefined;
 if(witnessed===standalone||packet?.nativePostSourceBinding!==undefined)hold("EXACT_CONDITIONAL_PACKET_TIER");
 const at=await readP7RestrictedSourceClock(r.source),b:any=standalone?readP6StandaloneT6PostBinding(packet,r.compiled,at,p.githubRunId):readP6ConditionalPostBinding(packet,r.compiled.trust,at,p.githubRunId);
 if(hash(b.packet)!==hash(p))hold("EXACT_SIGNED_PACKET");
 const requestPolicy=standalone?r.compiled.policy.requestPolicy:b.policy.requestPolicy,
  lower=prearm?Date.parse(b.assessmentWatermarkUtc)-requestPolicy.prearmLeadSeconds*1000:Date.parse(p.postDispatchEarliestUtc),
  latest=Date.parse(p.postDispatchHardLatestUtc);
 if(![Date.parse(at),lower,latest].every(Number.isFinite)||lower>=latest||Date.parse(at)>=latest||
    (prearm&&Date.parse(at)<lower))hold("SIGNED_DISPATCH_CLOCK");
 return {standalone,b,at,lower,latest};
}
/** Prearm is scheduling, not scientific or paid admission. Authenticate
 * the immutable binding and original window without repeating a scoped
 * PRE/source/witness read which cannot authorize a later GET. */
export async function verifyP6ConditionalPostPrearm(r:ConditionalPostBindingResources,packet:any,p:any){
 await authenticateP6ConditionalPostBinding(r,packet,p,true);
}
export async function readP6AuthenticatedConditionalPostPre(
 r:Pick<ReturnType<typeof openP6ConditionalPostReadResources>,"compiled"|"source"|"withPre"|"readStandalonePre">,
 packet:any,p:any,prearm=false){
 const {standalone,b,at,lower,latest}=await authenticateP6ConditionalPostBinding(r,packet,p,prearm);
 const actual=standalone?await r.readStandalonePre({trust:b.trust,preReview:b.preReview,prePacketBytes:b.prePacketBytes,page:b.page}):
  await r.withPre(b.prePacketBytes,readP6ActualConditionalPreGroup),now=Date.parse(actual.observedDbClockUtc);
 if(!Number.isFinite(now)||now<Date.parse(at)||now<lower||now>=latest)hold("SIGNED_DISPATCH_CLOCK");
 const horizons=new Set(actual.privateFragments.map(f=>f.packet.rows[0].horizon));
 if(!horizons.size||[...horizons].some(h=>!["T-24h","T-6h","T-90m"].includes(h)))hold("EXACT_PRE_HORIZONS");
 return {observedDbClockUtc:actual.observedDbClockUtc,observedValidHorizonCount:horizons.size,missingPreHorizons:["T-24h","T-6h","T-90m"].filter(h=>!horizons.has(h as any))};
}
/** Prearm authenticates the binding; the paid worker performs fresh actual PRE admission. */
export async function waitForP6ConditionalPostDispatch(
 p:Parameters<Phase7ConditionalPostConsumer["preflight"]>[0],
 ready:Phase7ConditionalPostConsumer["preflight"],
 readPre:(p:Parameters<Phase7ConditionalPostConsumer["readActualPre"]>[0],prearm:boolean)=>Promise<unknown>,
 wait:(p:Parameters<Phase7ConditionalPostConsumer["preflight"]>[0])=>Promise<unknown>
){
 await ready(p);await readPre(p,true);await wait(p);
}
export function openP7ProtectedConditionalPostConsumer(e:NodeJS.ProcessEnv,packet:any,transport:P6ConditionalPostReviewTransport){
 if(Object.entries(e).some(([k,v])=>v&&/(?:_PRIVATE_KEY_BASE64|_REVIEWER_KEY_BASE64)$/.test(k)))hold("CONSUMER_SIGNER_FORBIDDEN");
 const witnessed=packet?.conditionalPostSourceBinding!==undefined,standalone=packet?.standaloneT6PostSourceBinding!==undefined;
 if(witnessed===standalone)hold("EXACT_CONDITIONAL_PACKET_TIER");
 const admitted=admitPhase7ProtectedPostResolver(e),r=openP6ConditionalPostReadResources(e),urls=admitted.privateUrls;
 const writer=new Pool({connectionString:urls.writer,max:1,connectionTimeoutMillis:8000,query_timeout:20000}),reader=new Pool({connectionString:urls.reader,max:1,connectionTimeoutMillis:8000,query_timeout:20000});
 const close=async()=>{await Promise.allSettled([r.close(),writer.end(),reader.end()])};
 let exactPacketHash:string|null=null,finished=false;
 const readActualPre=async(p:any,prearm=false)=>{
  const result=await readP6AuthenticatedConditionalPostPre(r,packet,p,prearm);
  exactPacketHash=hash(p);
  return result;
 };
 const consumer:Phase7ConditionalPostConsumer={outcomeTier:"CONDITIONAL_QUERY_FILTERED_SERVICE",policySha256:r.compiled.policySha256,
  // Prearm verifies the signed window only; actual PRE remains mandatory before REVIEW.
  async preflight(_p){await (standalone?r.preflightStandalone():r.preflight());await preflightP7ConditionalBundleStore(writer,reader,r.compiled.policy.researchExpiryUtc);await transport.preflight()},readActualPre,
  async waitForDispatch(p){
   await waitForP6ConditionalPostDispatch(p,q=>this.preflight(q),q=>verifyP6ConditionalPostPrearm(r,packet,q),q=>
    waitP7RestrictedSourceClockUntil(r.source,{targetUtc:q.postDispatchEarliestUtc,hardLatestUtc:q.postDispatchHardLatestUtc,
     maxAheadMs:600000,maxElapsedMs:660000},()=>hold("ORIGINAL_PREARM_WINDOW")));
  },
  async preserveConditionalCommitted(scope){
   if(finished||hash(scope.packet)!==exactPacketHash)hold("ONE_EXACT_COMMITTED_ORIGINAL_NO_REPLAY");finished=true;
   const initial=await readP7RestrictedSourceClock(r.source),bound=standalone?readP6StandaloneT6PostBinding(packet,r.compiled,initial,scope.packet.githubRunId):
    readP6ConditionalPostBinding(packet,r.compiled.trust,initial,scope.packet.githubRunId);
   const clock=await waitP7RestrictedSourceClockUntil(r.source,{targetUtc:bound.assessmentWatermarkUtc,
    maxAheadMs:300000,maxElapsedMs:360000},()=>hold("FROZEN_W_WAIT_BOUND"));
   if(standalone){
    const b=readP6StandaloneT6PostBinding(packet,r.compiled,clock,scope.packet.githubRunId),issueStandalone=transport.issueStandalone;
    if(!issueStandalone)hold("STANDALONE_REVIEWER_TRANSPORT_REQUIRED");
    const issued=await receiveP6StandaloneT6PostReview({source:r.source,watermarkObservedAtUtc:clock,
     issue:()=>issueStandalone!(scope),verify:(envelope,nowUtc)=>r.verifyStandalonePostEnvelope({trust:b.trust,envelope,nowUtc,
      committedPost:scope,prePacketBytes:b.prePacketBytes,page:b.page})});
    const settled=await settleP7StandaloneT6ConditionalSchedule({trust:b.trust,issued,committedPost:scope,contract:r.compiled.prePolicy.contract,
     profile:r.compiled.prePolicy.profile,bundleWriter:writer,bundleReader:reader});
    if(settled.conditionalObserved!==1||settled.physicalObserved!==0)hold("EXACT_STANDALONE_T6_READBACK");
    return {independentlyReadBack:true,sourceMappingPersisted:false,providerCalls:0,verifiedGroupCount:1,conditionalObserved:1,physicalObserved:0,observedAtUtc:settled.observedAtUtc};
   }
   const b=readP6ConditionalPostBinding(packet,r.compiled.trust,clock,scope.packet.githubRunId),issued=await transport.issue(scope,b.prePacketBytes);
   const settled=await settleP7ActualConditionalSchedule({trust:r.compiled.trust,issued,committedPost:scope,contract:r.compiled.prePolicy.contract,
    profile:r.compiled.prePolicy.profile,scopedReader:r.scoped,bundleWriter:writer,bundleReader:reader});
   if(settled.conditionalObserved!==1||settled.physicalObserved!==0)hold("EXACT_CONDITIONAL_READBACK");
   return {independentlyReadBack:true,sourceMappingPersisted:false,providerCalls:0,verifiedGroupCount:1,conditionalObserved:1,physicalObserved:0,observedAtUtc:settled.observedAtUtc};
  }};
 const recoverCommitted=async(scope:P6PostCommittedScope)=>{
  assertP6ConditionalCommittedRecoveryScope(e,scope);
  await (standalone?r.preflightStandalone():r.preflight());await preflightP7ConditionalBundleStore(writer,reader,r.compiled.policy.researchExpiryUtc);await transport.preflight();
  const clock=await readP7RestrictedSourceClock(r.source),binding=standalone?readP6StandaloneT6PostBinding(packet,r.compiled,clock,scope.packet.githubRunId):readP6ConditionalPostBinding(packet,r.compiled.trust,clock,scope.packet.githubRunId);
  if(hash(binding.packet)!==hash(scope.packet)||exactPacketHash!==null||finished)hold("RECOVERY_EXACT_COMMITTED_PACKET");
  exactPacketHash=hash(binding.packet);
  // No pre-spend admission or paid window substitution. The isolated
  // reviewer rereads this already committed original at the unchanged W;
  // all original freshness, source expiry and task checks still apply.
  return consumer.preserveConditionalCommitted(scope);
 };
 return {consumer,recoverCommitted,close};
}
