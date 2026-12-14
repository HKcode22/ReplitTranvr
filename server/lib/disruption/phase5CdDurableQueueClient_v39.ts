import {createHash,createPublicKey,verify} from "node:crypto";
/**
 * Phase5 C+D durable PostgreSQL queue adapter.
 *
 * Only a thin typed client of V0087 SQL. No second queue state machine,
 * no provider HTTP, no background timer, no new Stage14 writer.
 * A GitHub-only worker with a separately commissioned limited DB role must
 * supply the executor and authentic source/permitted policy packets.
 *
 * IMPORTANT: Strings/SHA fields are NOT a signature or independent license.
 * This adapter DOES NOT grant or imply Phase5 FREEZE / Phase6 paid GO.
 */
export type P5CdHorizon="T-24h"|"T-6h"|"T-90m";
export type P5CdQueueState="READY"|"CLAIMED"|
 "WRITE_STARTED_UNKNOWN"|"VERIFIED_ON_TIME"|"MISSED"|"QUARANTINED";
export interface P5CdTaskExecutor{
 query(sql:string,args?:unknown[]):Promise<{rows:any[];rowCount?:number|null}>;
}
export interface P5CdReviewedEnqueue{
 manifestSha256:string;
 flightInstanceId:string;
 horizon:P5CdHorizon;
 selectedNativeTUtc:string;
 packetSha256:string;
 sourcePopulationQueryId:string;
 sourceResponseSha256:string;
 reviewedSourceRightsSha256:string;
 sourceExpiresAtUtc:string;
 /** External source/flight/legal review, not authenticated by this code. */
 externalSourceAndPolicyReviewed:true;
}
export interface P5CdClaimedTask{
 taskId:string;
 manifestSha256:string;
 flightInstanceId:string;
 horizon:P5CdHorizon;
 selectedNativeTUtc:string;
 predictionCutoffUtc:string;
 packetSha256:string;
 sourcePopulationQueryId:string;
 sourceResponseSha256:string;
 /** Immutable rights/source expiry from the REAL V0087 claimed row. */
 reviewedSourceRightsSha256:string;
 sourceExpiresAtUtc:string;
 state:"CLAIMED";
 leaseOwner:string;
 leaseGeneration:string;
 leaseUntilUtc:string;
}
export const P5_CD_V0087_OFFSETS_MS=Object.freeze({
 "T-24h":86_400_000,"T-6h":21_600_000,"T-90m":5_400_000
} as const);
// Existing signed study geometry: V0087/V0092 claim SQL and Stage14
// share these values. The routing envelope is derived, not another policy.
// Do NOT widen these legacy values to apply a future study's tolerance.
export const P5_CD_LEGACY_PRE_EARLY_MS=180_000;
export const P5_CD_PRE_COMMIT_MARGIN_MS=2_000;
export const P5_CD_PRE_LOOKAHEAD_MS=480_000;
export const P5_CD_LEGACY_PRE_ROUTING_MS=P5_CD_LEGACY_PRE_EARLY_MS+P5_CD_PRE_LOOKAHEAD_MS;
const prospectiveEarlySeconds=Object.freeze({"T-24h":900,"T-6h":900,"T-90m":300} as const);
const TIMING_POLICY_SCHEMA="v39.phase5.cd-prospective-pre-timing-policy.v1" as const;
export const P5_CD_PROSPECTIVE_TIMING_REVIEW_SCHEMA=
 "v39.phase5.cd-prospective-pre-timing-review-ed25519.v1" as const;
export const P5_CD_PROSPECTIVE_TIMING_REVIEW_AUDIENCE=
 "HKcode22/ReplitTranvr:S024_PROSPECTIVE_PRE_TIMING" as const;
const TIMING_REVIEW_DOMAIN=Buffer.from(
 "HKcode22/ReplitTranvr:S024_PROSPECTIVE_PRE_TIMING_REVIEW:v1\n","utf8");
const verifiedProspectiveTimingPolicies=new WeakSet<object>();
export interface P5CdProspectivePreTimingReviewV1{
 readonly schema:typeof P5_CD_PROSPECTIVE_TIMING_REVIEW_SCHEMA;
 readonly audience:typeof P5_CD_PROSPECTIVE_TIMING_REVIEW_AUDIENCE;
 readonly approved:true;
 readonly profileSha256:string;
 readonly manifestSha256:string;
 readonly protocolSha256:string;
 readonly earlyWindowSecondsByHorizon:Readonly<Record<P5CdHorizon,number>>;
 readonly commitMarginMs:typeof P5_CD_PRE_COMMIT_MARGIN_MS;
 readonly reviewerFingerprintSha256:string;
}
export interface P5CdProspectivePreTimingReviewWireV1{
 readonly review:P5CdProspectivePreTimingReviewV1;
 readonly signatureBase64:string;
}
export interface P5CdProspectivePreTimingPolicyV1{
 readonly schema:typeof TIMING_POLICY_SCHEMA;
 readonly manifestSha256:string;
 readonly protocolSha256:string;
 readonly earlyWindowSecondsByHorizon:Readonly<Record<P5CdHorizon,number>>;
 readonly commitMarginMs:typeof P5_CD_PRE_COMMIT_MARGIN_MS;
 readonly policySha256:string;
 readonly reviewSha256:string;
 readonly reviewerFingerprintSha256:string;
}
/** Read-only routing envelope derived from the SAME authenticated timing
 * policy as the claim and writer. No profile means the unchanged legacy
 * envelope. A plain object, other manifest or other horizon cannot widen it. */
export function p5CdPreRoutingWindowMs(horizon:P5CdHorizon,manifestSha256:string,
 policy?:P5CdProspectivePreTimingPolicyV1):number{
 if(policy===undefined)return P5_CD_LEGACY_PRE_ROUTING_MS;
 if(!verifiedProspectiveTimingPolicies.has(policy)||policy.manifestSha256!==manifestSha256||
    !Object.hasOwn(prospectiveEarlySeconds,horizon))reject("INVALID_PROSPECTIVE_TIMING_BINDING");
 return policy.earlyWindowSecondsByHorizon[horizon]*1000+P5_CD_PRE_LOOKAHEAD_MS;
}
// One boundary calculation for the existing writer and waiter. The
// prospective proposal below is deliberately not a live mode or an arm.
function classifyPreLeadMs(leftMs:number,earlyMs:number):"MISSED"|"EARLY"|"DUE"{
 if(leftMs<=P5_CD_PRE_COMMIT_MARGIN_MS)return "MISSED";
 return leftMs>earlyMs?"EARLY":"DUE";
}
export function classifyP5CdLegacyPreLeadMs(leftMs:number){
 return classifyPreLeadMs(leftMs,P5_CD_LEGACY_PRE_EARLY_MS);
}
/** S024 design geometry only. The proposed tolerance must be bound to a new
 * reviewed manifest and actual SQL/runtime admission before operational use.
 * This function cannot authorize a queue claim, PRE write, or provider call. */
export function previewP5CdProspectivePreTiming(
 policy:P5CdProspectivePreTimingPolicyV1,expectedManifestSha256:string,
 horizon:P5CdHorizon,selectedNativeTUtc:string,observedAtUtc:string
){
 if(!policy||!verifiedProspectiveTimingPolicies.has(policy)||
  policy.manifestSha256!==expectedManifestSha256||
  !Object.hasOwn(prospectiveEarlySeconds,horizon))reject("INVALID_PROSPECTIVE_TIMING_BINDING");
 const cutoff=stamp(selectedNativeTUtc)-P5_CD_V0087_OFFSETS_MS[horizon];
 const now=stamp(observedAtUtc),earlyMs=policy.earlyWindowSecondsByHorizon[horizon]*1000;
 const leftMs=cutoff-now;
 return Object.freeze({horizon,nominalCutoffUtc:new Date(cutoff).toISOString(),
  windowOpenUtc:new Date(cutoff-earlyMs).toISOString(),
  commitMarginBoundaryUtc:new Date(cutoff-policy.commitMarginMs).toISOString(),
  observedLeadMs:stamp(selectedNativeTUtc)-now,status:classifyPreLeadMs(leftMs,earlyMs),
  manifestSha256:policy.manifestSha256,protocolSha256:policy.protocolSha256,
  policySha256:policy.policySha256,reviewSha256:policy.reviewSha256,
  reviewerFingerprintSha256:policy.reviewerFingerprintSha256,
  prospectiveDraftOnly:true as const,admissionAuthorized:false as const});
}
const HASH=/^[0-9a-f]{64}$/;
const ID=/^[A-Za-z0-9_.:|-]{5,200}$/;
const WORKER=/^[A-Za-z0-9_.:-]{5,96}$/;
const POSITIVE=/^[1-9][0-9]{0,18}$/;
const ISO=/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/;
function reject(reason:string):never{
 throw Error("REFUSED_P5_CD_V0087_QUEUE_"+reason);
}
function stamp(x:unknown):number{
 if(typeof x!=="string"||!ISO.test(x))reject("INVALID_ISO_UTC");
 const ms=Date.parse(x);
 if(!Number.isFinite(ms)||new Date(ms).toISOString()!==x)
  reject("NONCANONICAL_UTC");
 return ms;
}
/** Domain-separated canonical signed content for an independent prospective
 * timing review. The signature attests to hashes and fixed geometry only; it
 * is not a signed manifest, a live authorization, or an admission decision. */
export function p5CdProspectivePreTimingReviewPreimageV1(
 review:P5CdProspectivePreTimingReviewV1
):Buffer{
 const canonical={schema:review.schema,audience:review.audience,approved:review.approved,
  profileSha256:review.profileSha256,manifestSha256:review.manifestSha256,
  protocolSha256:review.protocolSha256,
  earlyWindowSecondsByHorizon:{"T-24h":review.earlyWindowSecondsByHorizon["T-24h"],
   "T-6h":review.earlyWindowSecondsByHorizon["T-6h"],
   "T-90m":review.earlyWindowSecondsByHorizon["T-90m"]},
  commitMarginMs:review.commitMarginMs,
  reviewerFingerprintSha256:review.reviewerFingerprintSha256};
 return Buffer.concat([TIMING_REVIEW_DOMAIN,Buffer.from(JSON.stringify(canonical),"utf8")]);
}
/** Read exact canonical profile bytes only after an independent Ed25519
 * review signature matches the pinned reviewer key and the exact profile,
 * prospective manifest, protocol, timing geometry, and commit margin. This
 * still cannot authorize queue claim, Stage14 write, or provider access. */
export function readP5CdProspectivePreTimingPolicyV1(
 bytes:Buffer,expectedPolicySha256:string,expectedManifestSha256:string,
 expectedProtocolSha256:string,wire:P5CdProspectivePreTimingReviewWireV1,
 reviewerPublicKeyPem:string,expectedReviewerFingerprintSha256:string
):P5CdProspectivePreTimingPolicyV1{
 if(!Buffer.isBuffer(bytes)||bytes.length<100||bytes.length>2048||
  !HASH.test(expectedPolicySha256)||!HASH.test(expectedManifestSha256)||
  !HASH.test(expectedProtocolSha256)||
  createHash("sha256").update(bytes).digest("hex")!==expectedPolicySha256)
  reject("PROSPECTIVE_TIMING_POLICY_DIGEST");
 let p:any;try{p=JSON.parse(bytes.toString("utf8"))}catch{return reject("PROSPECTIVE_TIMING_POLICY_JSON")}
 const keys=["schema","manifestSha256","protocolSha256","earlyWindowSecondsByHorizon","commitMarginMs"];
 const windows=p?.earlyWindowSecondsByHorizon;
 if(!p||typeof p!=="object"||Array.isArray(p)||Object.keys(p).sort().join("|")!==keys.sort().join("|")||
  p.schema!==TIMING_POLICY_SCHEMA||p.manifestSha256!==expectedManifestSha256||
  p.protocolSha256!==expectedProtocolSha256||!windows||typeof windows!=="object"||Array.isArray(windows)||
  Object.keys(windows).sort().join("|")!==["T-24h","T-6h","T-90m"].sort().join("|")||
  windows["T-24h"]!==prospectiveEarlySeconds["T-24h"]||
  windows["T-6h"]!==prospectiveEarlySeconds["T-6h"]||
  windows["T-90m"]!==prospectiveEarlySeconds["T-90m"]||
  p.commitMarginMs!==P5_CD_PRE_COMMIT_MARGIN_MS||bytes.toString("utf8")!==JSON.stringify(p))
  reject("PROSPECTIVE_TIMING_POLICY_SCOPE");
 const r=wire?.review;
 const reviewKeys=["schema","audience","approved","profileSha256","manifestSha256",
  "protocolSha256","earlyWindowSecondsByHorizon","commitMarginMs","reviewerFingerprintSha256"];
 if(!wire||Object.keys(wire).sort().join("|")!==["review","signatureBase64"].sort().join("|")||
  !r||typeof r!=="object"||Array.isArray(r)||Object.keys(r).sort().join("|")!==reviewKeys.sort().join("|")||
  r.schema!==P5_CD_PROSPECTIVE_TIMING_REVIEW_SCHEMA||
  r.audience!==P5_CD_PROSPECTIVE_TIMING_REVIEW_AUDIENCE||r.approved!==true||
  r.profileSha256!==expectedPolicySha256||r.manifestSha256!==expectedManifestSha256||
  r.protocolSha256!==expectedProtocolSha256||r.commitMarginMs!==P5_CD_PRE_COMMIT_MARGIN_MS||
  r.earlyWindowSecondsByHorizon?.["T-24h"]!==prospectiveEarlySeconds["T-24h"]||
  r.earlyWindowSecondsByHorizon?.["T-6h"]!==prospectiveEarlySeconds["T-6h"]||
  r.earlyWindowSecondsByHorizon?.["T-90m"]!==prospectiveEarlySeconds["T-90m"]||
  !r.earlyWindowSecondsByHorizon||typeof r.earlyWindowSecondsByHorizon!=="object"||
  Array.isArray(r.earlyWindowSecondsByHorizon)||
  Object.keys(r.earlyWindowSecondsByHorizon).sort().join("|")!==["T-24h","T-6h","T-90m"].sort().join("|")||
  !exactHash(expectedReviewerFingerprintSha256)||
  r.reviewerFingerprintSha256!==expectedReviewerFingerprintSha256||
  typeof wire.signatureBase64!=="string")
  reject("PROSPECTIVE_TIMING_REVIEW_SCOPE");
 let reviewer;
 try{reviewer=createPublicKey(reviewerPublicKeyPem)}catch{return reject("PROSPECTIVE_TIMING_REVIEW_KEY")}
 if(reviewer.type!=="public"||reviewer.asymmetricKeyType!=="ed25519"||
  createHash("sha256").update(reviewer.export({format:"der",type:"spki"})).digest("hex")!==expectedReviewerFingerprintSha256)
  reject("PROSPECTIVE_TIMING_REVIEW_KEY_PIN");
 const signature=Buffer.from(wire.signatureBase64,"base64");
 if(signature.length!==64||signature.toString("base64")!==wire.signatureBase64)
  reject("PROSPECTIVE_TIMING_REVIEW_SIGNATURE_ENCODING");
 const preimage=p5CdProspectivePreTimingReviewPreimageV1(r);
 if(!verify(null,preimage,reviewer,signature))reject("PROSPECTIVE_TIMING_REVIEW_SIGNATURE");
 const policy=Object.freeze({...p,
  earlyWindowSecondsByHorizon:Object.freeze({...windows}),
  policySha256:expectedPolicySha256,
  reviewSha256:createHash("sha256").update(preimage).digest("hex"),
  reviewerFingerprintSha256:expectedReviewerFingerprintSha256}) as P5CdProspectivePreTimingPolicyV1;
 verifiedProspectiveTimingPolicies.add(policy);
 return policy;
}
function exactHash(s:string){return typeof s==="string"&&HASH.test(s);}
function checkedId(s:unknown){
 if(typeof s!=="string"||!POSITIVE.test(s))reject("ID_OR_GENERATION_INVALID");
 return s;
}
function getRows(r:unknown):any[]{
 if(!r||typeof r!=="object"||!Array.isArray((r as any).rows))
  reject("DB_QUERY_RESULT_INVALID");
 return (r as any).rows;
}
function utc(x:unknown):string{
 if(x instanceof Date){if(!Number.isFinite(x.getTime()))reject("INVALID_DB_DATE");return x.toISOString();}
 if(typeof x==="string")return new Date(stamp(x)).toISOString();
 return reject("INVALID_DB_DATE");
}
function taskFromDb(r:any):P5CdClaimedTask{
 if(!r||r.state!=="CLAIMED"||!ID.test(r.flight_instance_id)||
  !Object.hasOwn(P5_CD_V0087_OFFSETS_MS,r.horizon)||
  !exactHash(r.manifest_sha256)||!exactHash(r.packet_sha256)||
  !exactHash(r.source_response_sha256)||
  !exactHash(r.reviewed_source_rights_sha256)||
  typeof r.source_population_query_id!=="string"||
  typeof r.lease_owner!=="string"||!WORKER.test(r.lease_owner))
   reject("CLAIMED_DB_ROW_INVALID");
 const native=utc(r.selected_native_t_utc),cutoff=utc(r.prediction_cutoff_utc);
 if(Date.parse(native)-Date.parse(cutoff)!==
    P5_CD_V0087_OFFSETS_MS[r.horizon as P5CdHorizon])
  reject("DB_ROW_HORIZON_NATIVE_T_CHANGED");
 return{
  taskId:checkedId(String(r.task_id)),
  manifestSha256:r.manifest_sha256,flightInstanceId:r.flight_instance_id,
  horizon:r.horizon,selectedNativeTUtc:native,predictionCutoffUtc:cutoff,
  packetSha256:r.packet_sha256,
  sourcePopulationQueryId:r.source_population_query_id,
  sourceResponseSha256:r.source_response_sha256,
  reviewedSourceRightsSha256:r.reviewed_source_rights_sha256,
  sourceExpiresAtUtc:utc(r.source_expires_at_utc),state:"CLAIMED",
  leaseOwner:r.lease_owner,
  leaseGeneration:checkedId(String(r.lease_generation)),
  leaseUntilUtc:utc(r.lease_until_utc)
 };
}
export async function enqueueP5CdReviewedTaskV39(
 db:P5CdTaskExecutor,input:P5CdReviewedEnqueue
):Promise<string>{
 if(!db||typeof db.query!=="function"||!input||
   input.externalSourceAndPolicyReviewed!==true||
   !exactHash(input.manifestSha256)||!ID.test(input.flightInstanceId)||
   !Object.hasOwn(P5_CD_V0087_OFFSETS_MS,input.horizon)||
   !exactHash(input.packetSha256)||!exactHash(input.sourceResponseSha256)||
   !exactHash(input.reviewedSourceRightsSha256)||
   typeof input.sourcePopulationQueryId!=="string"||
   input.sourcePopulationQueryId.length<8||
   input.sourcePopulationQueryId.length>128)
   reject("UNREVIEWED_SOURCE_OR_IDENTITY");
 const t=stamp(input.selectedNativeTUtc),expiry=stamp(input.sourceExpiresAtUtc);
 const cutoff=new Date(t-P5_CD_V0087_OFFSETS_MS[input.horizon]).toISOString();
 // DB clock is authoritative; this local check is *only* a preliminary
 // refusal. The SQL's DB-clock trigger repeats it authoritatively.
 if(expiry<=Date.now()||Date.parse(cutoff)<=Date.now()+P5_CD_PRE_COMMIT_MARGIN_MS)
   reject("EXPIRED_OR_RETROSPECTIVE_PRE");
 const rows=getRows(await db.query(
  "INSERT INTO clean.phase5_cd_pre_task_v39("+
  "manifest_sha256,flight_instance_id,horizon,selected_native_t_utc,"+
  "prediction_cutoff_utc,packet_sha256,source_population_query_id,"+
  "source_response_sha256,reviewed_source_rights_sha256,source_expires_at_utc)"+
  " VALUES($1,$2,$3,$4::timestamptz,$5::timestamptz,$6,$7,$8,$9,"+
  "$10::timestamptz) RETURNING task_id::text",
  [input.manifestSha256,input.flightInstanceId,input.horizon,
   input.selectedNativeTUtc,cutoff,input.packetSha256,
   input.sourcePopulationQueryId,input.sourceResponseSha256,
   input.reviewedSourceRightsSha256,input.sourceExpiresAtUtc]));
 if(rows.length!==1)return reject("DURABLE_INSERT_NOT_ACKNOWLEDGED");
 return checkedId(rows[0].task_id);
}
export async function claimP5CdDueTasksV39(
 db:P5CdTaskExecutor,owner:string,limit=4,leaseSeconds=60
):Promise<P5CdClaimedTask[]>{
 if(!db||typeof db.query!=="function"||!WORKER.test(owner)||
  !Number.isInteger(limit)||limit<1||limit>16||
  !Number.isInteger(leaseSeconds)||leaseSeconds<15||leaseSeconds>120)
  reject("INVALID_CLAIM_REQUEST");
 const rows=getRows(await db.query(
  "SELECT * FROM clean.phase5_cd_claim_due_v39($1,$2,$3)",
  [owner,limit,leaseSeconds]));
 if(rows.length>limit)reject("CLAIM_OVER_RETURNED");
 return rows.map(taskFromDb);
}
/** V0092: select ONLY the packet SHA/horizon combinations independently
 * approved in this GH worker's exact signed roster. Unlike the old global
 * V0087 claim_due this cannot steal T24 from the later worker (or reverse).
 */
export async function claimP5CdSignedRosterDueTasksV39(
 db:P5CdTaskExecutor,owner:string,
 packetShas:string[],horizons:P5CdHorizon[],
 limit=2,leaseSeconds=90
):Promise<P5CdClaimedTask[]>{
 if(!db||typeof db.query!=="function"||!WORKER.test(owner)||
   !Array.isArray(packetShas)||packetShas.length<1||
   packetShas.length>96||packetShas.some(x=>!exactHash(x))||
   new Set(packetShas).size!==packetShas.length||
   !Array.isArray(horizons)||horizons.length<1||horizons.length>3||
   horizons.some(x=>!Object.hasOwn(P5_CD_V0087_OFFSETS_MS,x))||
   new Set(horizons).size!==horizons.length||
   !Number.isInteger(limit)||limit<1||limit>16||
   !Number.isInteger(leaseSeconds)||leaseSeconds<15||leaseSeconds>120)
  reject("SIGNED_ROSTER_SCOPE_OR_BOUNDS_INVALID");
 const rows=getRows(await db.query(
  "SELECT * FROM clean.phase5_cd_claim_signed_roster_v39("+
  "$1::text[],$2::text[],$3,$4,$5)",
  [packetShas,horizons,owner,limit,leaseSeconds]));
 return validateSignedClaimRows(rows,owner,packetShas,horizons,limit,"SIGNED_CLAIM");
}
/** S024: claim only the exact manifest/profile whose independent Ed25519
 * review was verified by this process. Legacy manifests keep using the
 * unchanged V0092 three-minute claim function above. */
export async function claimP5CdProspectiveSignedRosterDueTasksV39(
 db:P5CdTaskExecutor,owner:string,packetShas:string[],horizons:P5CdHorizon[],
 policy:P5CdProspectivePreTimingPolicyV1,limit=2,leaseSeconds=90
):Promise<P5CdClaimedTask[]>{
 if(!db||typeof db.query!=="function"||!WORKER.test(owner)||
   !policy||!verifiedProspectiveTimingPolicies.has(policy)||
   !Array.isArray(packetShas)||packetShas.length<1||packetShas.length>96||
   packetShas.some(x=>!exactHash(x))||new Set(packetShas).size!==packetShas.length||
   !Array.isArray(horizons)||horizons.length<1||horizons.length>3||
   horizons.some(x=>!Object.hasOwn(P5_CD_V0087_OFFSETS_MS,x))||
   new Set(horizons).size!==horizons.length||
   !Number.isInteger(limit)||limit<1||limit>16||
   !Number.isInteger(leaseSeconds)||leaseSeconds<15||leaseSeconds>120)
  reject("PROSPECTIVE_SIGNED_ROSTER_OR_VERIFIED_PROFILE_INVALID");
 const rows=getRows(await db.query(
  "SELECT * FROM clean.phase5_cd_claim_signed_roster_prospective_v39("+
  "$1::text[],$2::text[],$3,$4,$5,$6,$7,$8,$9,$10)",
  [packetShas,horizons,owner,policy.manifestSha256,policy.protocolSha256,
   policy.policySha256,policy.reviewSha256,policy.reviewerFingerprintSha256,
   limit,leaseSeconds]));
 const tasks=validateSignedClaimRows(rows,owner,packetShas,horizons,limit,"PROSPECTIVE_SIGNED_CLAIM");
 if(tasks.some(t=>t.manifestSha256!==policy.manifestSha256))
  reject("PROSPECTIVE_SIGNED_CLAIM_MANIFEST_DRIFT");
 return tasks;
}
function validateSignedClaimRows(rows:any[],owner:string,packetShas:string[],horizons:P5CdHorizon[],limit:number,label:string):P5CdClaimedTask[]{
 if(rows.length>limit)reject(label+"_OVER_RETURNED");
 const packetSet=new Set(packetShas),horizonSet=new Set(horizons);
 const tasks=rows.map(taskFromDb);
 if(tasks.some(x=>!packetSet.has(x.packetSha256)||
     !horizonSet.has(x.horizon)||x.leaseOwner!==owner)||
   new Set(tasks.map(x=>x.taskId)).size!==tasks.length)
  reject(label==="SIGNED_CLAIM"?
   "SIGNED_DB_CLAIM_CONTAINS_UNREVIEWED_FLIGHT_OR_HORIZON":
   label+"_CONTAINS_UNREVIEWED_FLIGHT_OR_HORIZON");
 return tasks;
}

export async function markP5CdStage14WriteStartedV39(
 db:P5CdTaskExecutor,task:P5CdClaimedTask
):Promise<boolean>{
 if(!db||typeof db.query!=="function"||!task||
  task.state!=="CLAIMED"||!WORKER.test(task.leaseOwner))
  reject("INVALID_START_REQUEST");
 const rows=getRows(await db.query(
  "SELECT clean.phase5_cd_mark_write_started_v39("+
  "$1::bigint,$2,$3::bigint) AS ok",
  [checkedId(task.taskId),task.leaseOwner,checkedId(task.leaseGeneration)]));
 if(rows.length!==1||typeof rows[0].ok!=="boolean")
  reject("START_ACK_AMBIGUOUS_QUARANTINE");
 return rows[0].ok;
}
export async function acknowledgeP5CdStage14PostCommitV39(
 db:P5CdTaskExecutor,task:P5CdClaimedTask,
 snapshotId:string,independentReviewedReceiptSha256:string
):Promise<boolean>{
 if(!db||typeof db.query!=="function"||!task||
   !exactHash(independentReviewedReceiptSha256))reject("RECEIPT_NOT_REVIEWED");
 const rows=getRows(await db.query(
  "SELECT clean.phase5_cd_ack_verified_v39("+
  "$1::bigint,$2,$3::bigint,$4::bigint,$5) AS ok",
  [checkedId(task.taskId),task.leaseOwner,checkedId(task.leaseGeneration),
   checkedId(snapshotId),independentReviewedReceiptSha256]));
 if(rows.length!==1||typeof rows[0].ok!=="boolean")
  reject("VERIFY_ACK_AMBIGUOUS_RECONCILE");
 return rows[0].ok;
}
export async function reapP5CdExpiredLeasesOnceV39(
 db:P5CdTaskExecutor,limit=64
):Promise<Array<{taskId:string;state:P5CdQueueState}>>{
 if(!db||typeof db.query!=="function"||
   !Number.isInteger(limit)||limit<1||limit>256)
  reject("REAPER_BOUND_INVALID");
 const rows=getRows(await db.query(
  "SELECT task_id::text,new_state FROM clean.phase5_cd_reap_once_v39($1)",
  [limit]));
 if(rows.length>limit)reject("REAPER_OVER_RETURNED");
 return rows.map((r:any)=>{
  if(!["READY","MISSED","QUARANTINED"].includes(r.new_state))
   reject("REAPER_STATE_UNEXPECTED");
  return {taskId:checkedId(r.task_id),state:r.new_state};
 });
}
