// Turns each committed source response into the T-6h and T-90m records the
// collector reads.
//   records stage: one packet per eligible flight, one registry, one signed
//                  index revision, then a lane receipt for each packet.
//   proofs stage:  one field proof for each receipted packet.
// No provider call, no PRE write and no paid step: it reads what was already
// bought and writes only the private review tables. Every cycle fact comes
// from the signed daily policy, and every rule about what may be kept comes
// from the stored preservation policy. The two stages run in separate
// processes so that neither ever holds the other's signing key.
import {createHash,randomUUID,sign} from "node:crypto";
import {productionActors} from "./roles.mjs";
import {PRE_FEATURE_SOURCES,selectedPreFeatureDigest} from "./pre.mjs";
import {isDerivedField} from "./derived-features.mjs";
import {researchDigest} from "./packet.mjs";
import {T24_WORDINGS} from "./t24-wording.mjs";
import {conditionalReviewFloorMs} from "./policy.mjs";
import {createPreReviewIssuer} from "./review.mjs";
import {readProductionPrePermitReferences,readProductionPrePermitCandidates,readProductionPreReviewMaterial} from "./production.mjs";
import {readProductionSignedDay,createProductionPreReviewPublicationBatch,
 createProductionPreLaneBatchReader,createProductionPreProofPresenceReader} from "./signed-day.mjs";
import {publishP6DayEpochIndexRevisionOnce,p6DayEpochReviewPreimage} from "../lib/disruption/phase6DayEpochSignedIndexOnce_v39.mjs";

const HEX=/^[a-f0-9]{64}$/;
const OFFSETS={"T-6h":21600000,"T-90m":5400000};
const CONDITIONAL="CONDITIONAL_QUERY_FILTERED_SERVICE";
// Time to publish the records and sign the proof after the eligibility check.
export const PUBLISH_MARGIN_MS=45000;
const PAGE=96,ROUTE_LIFE_MS=180*60000;
// The code each source field carries. The reference link names one of these.
const REFERENCE={origin_icao:{kind:"airport_icao",value:/^[A-Z]{4}$/},
 destination_icao:{kind:"airport_icao",value:/^[A-Z]{4}$/},
 operating_carrier:{kind:"airline_icao",value:/^[A-Z0-9]{3}$/}};

const hash=x=>createHash("sha256").update(x).digest("hex");
const fail=code=>{throw Error("UV022_LATER_PRODUCER_"+code)};
const need=(ok,code)=>{if(!ok)fail(code)};
const iso=ms=>new Date(ms).toISOString();
const ms=text=>{const t=Date.parse(text);need(Number.isFinite(t),"CLOCK");return t};
// Logs of this public repository are public: report a code, never a message
// that could quote a stored value.
export const safeCode=e=>/(?:HOLD|UV022|PHASE\d)_[A-Z0-9_]+/.exec(String(e?.message??""))?.[0]??(/^[0-9A-Z]{5}$/.test(e?.code??"")?"POSTGRES_"+e.code:"UNCLASSIFIED");
const count=(report,e)=>{const k=safeCode(e);report.failures[k]=(report.failures[k]??0)+1};

const t24Wording=facts=>facts.t24Records?T24_WORDINGS[1]:T24_WORDINGS[0];

/** The cycle facts, read from the signed daily policy and checked against the
 * two protocol digests the collector itself is configured with. */
export function laterCycleFacts({dailyPolicyBytes,dailyPolicySha256,standaloneProtocolSha256,conditionalProtocolSha256}){
 need(Buffer.isBuffer(dailyPolicyBytes)&&hash(dailyPolicyBytes)===dailyPolicySha256,"DAILY_POLICY_PIN");
 const d=JSON.parse(dailyPolicyBytes.toString("utf8")),v=d.nativeLaterReview,c=d.conditionalPreFeatureReview;
 need(v?.approved===true&&v.privatePublicationApproved===true,"LATER_REVIEW_NOT_IN_POLICY");
 need(c?.approved===true&&c.protocolSha256===conditionalProtocolSha256,"CONDITIONAL_PROTOCOL_NOT_IN_POLICY");
 need(HEX.test(standaloneProtocolSha256??"")&&v.standaloneNoT24ProtocolSha256===standaloneProtocolSha256,"STANDALONE_PROTOCOL_NOT_APPROVED");
 need([v.frameSha256,v.configSha256,v.runAndRetentionEvidenceSha256,v.laterReviewerFingerprintSha256,
  v.selectedTConfig?.artifactHash,v.selectedTConfig?.semanticsEvidenceSha256,c.externalContentUseReviewSha256].every(x=>HEX.test(x??"")),"LATER_REVIEW_DIGESTS");
 need(Number.isSafeInteger(v.maximumPopulationStalenessSeconds)&&Number.isSafeInteger(v.maximumPrivateRetentionHours)&&
  Object.keys(OFFSETS).every(h=>Number.isSafeInteger(v.proofReviewLeadSecondsByHorizon?.[h]))&&ms(v.validFromUtc)<ms(v.validUntilUtc),"LATER_REVIEW_LIMITS");
 return Object.freeze({t24Records:v.nativeT24ReviewApproved===true,t24WitnessDocumentSha256:v.t24WitnessDocumentSha256??null,frameSha256:v.frameSha256,configSha256:v.configSha256,
  runAndRetentionEvidenceSha256:v.runAndRetentionEvidenceSha256,selectedTConfig:Object.freeze({...v.selectedTConfig}),
  maximumPopulationStalenessSeconds:v.maximumPopulationStalenessSeconds,
  maximumPrivateRetentionHours:v.maximumPrivateRetentionHours,
  leadSeconds:Object.freeze({...v.proofReviewLeadSecondsByHorizon}),
  validFromUtc:v.validFromUtc,validUntilUtc:v.validUntilUtc,
  laterReviewerFingerprintSha256:v.laterReviewerFingerprintSha256,
  standaloneProtocolSha256,conditionalProtocolSha256,contentUseSha256:c.externalContentUseReviewSha256});
}

/** How far ahead of its cutoff a flight must still be for a proof to be issued. */
export function laterLeadMs(facts,horizon,conditional){
 const floor=conditional?conditionalReviewFloorMs(null,{}):0;
 return Math.max((facts.leadSeconds[horizon]??facts.leadSeconds["T-6h"])*1000,floor);
}

/** Members that can still be prepared honestly. `taken` holds flight|horizon
 * pairs already published: a second packet for one would make the collector
 * reject both. */
export function selectLaterCandidates({candidates,taken,nowMs,facts,offsets=OFFSETS}){
 const selected=[],skipped={otherHorizon:0,alreadyPublished:0,tooLateForProof:0,outsideCycle:0,protocolMismatch:0,sourceTooOld:0};
 for(const c of candidates){
  if(!Object.hasOwn(offsets,c.horizon)){skipped.otherHorizon++;continue}
  const key=c.flightInstanceId+"|"+c.horizon,conditional=c.candidateIdentityTier===CONDITIONAL;
  if(taken.has(key)){skipped.alreadyPublished++;continue}
  if(conditional&&c.candidateProtocolSha256!==facts.conditionalProtocolSha256){skipped.protocolMismatch++;continue}
  const cutoff=ms(c.cutoffUtc);
  if(cutoff-nowMs<=laterLeadMs(facts,c.horizon,conditional)+PUBLISH_MARGIN_MS||cutoff>ms(c.sourceExpiresAtUtc)){skipped.tooLateForProof++;continue}
  if(nowMs<ms(facts.validFromUtc)||cutoff>=ms(facts.validUntilUtc)){skipped.outsideCycle++;continue}
  // The collector refuses a response older than the signed limit at its cutoff.
  if(cutoff-ms(c.sourceAvailableAtUtc)>facts.maximumPopulationStalenessSeconds*1000){skipped.sourceTooOld++;continue}
  taken.add(key);selected.push(c);
 }
 return {selected,skipped};
}

/** One signed-style packet for a flight. Deterministic: the same source member
 * and the same code give the same bytes. */
export function buildLaterPacket({candidate:c,facts,codeSha,builderSha256,builderFrozenAtUtc}){
 const conditional=c.candidateIdentityTier===CONDITIONAL;
 const semantics=facts.selectedTConfig.semanticsEvidenceSha256;
 const reviewArtifactSha256=researchDigest({schema:"travnr.uv022.later-review-basis.v1",departureTimeSha256:semantics,
  conditionalScopeSha256:facts.conditionalProtocolSha256,contentUseSha256:facts.contentUseSha256,
  standaloneSha256:facts.standaloneProtocolSha256,builderSha256});
 const prePermit={
  manifestSha256:c.manifestSha256,queryDigestSha256:c.queryDigestSha256,
  expectedSourcePopulationQueryId:c.expectedSourcePopulationQueryId,expectedSourceResponseSha256:c.expectedSourceResponseSha256,
  runDayIndex:c.runDayIndex,slot:c.slot,horizon:c.horizon,airportIcao:c.airportIcao,flightInstanceId:c.flightInstanceId,
  expectedGithubSourceRunId:c.expectedGithubSourceRunId,expectedReviewedReleaseSha256:c.expectedReviewedReleaseSha256,
  expectedReviewedSourceRightsSha256:c.expectedReviewedSourceRightsSha256,expectedProviderContractSha256:c.expectedProviderContractSha256,
  expectedEarlyDrawSha256:c.expectedEarlyDrawSha256,
  reviewedFrameSha256:facts.frameSha256,reviewedConfigSha256:facts.configSha256,
  // Honestly named: a digest of what the source response said about this
  // member. It is not a provider-native leg identifier.
  independentlyReviewedOperatingLegEvidenceSha256:researchDigest({schema:"travnr.uv022.source-member-evidence.v1",
   queryDigestSha256:c.queryDigestSha256,sourceResponseSha256:c.expectedSourceResponseSha256,
   populationQueryId:c.expectedSourcePopulationQueryId,flightInstanceId:c.flightInstanceId,
   selectedTNativeUtc:c.selectedTNativeUtc,sourceAvailableAtUtc:c.sourceAvailableAtUtc,sourceBoundAtUtc:c.sourceBoundAtUtc}),
  independentlyReviewedNativeTEvidenceSha256:semantics,
  independentlyReviewedRunAndRetentionEvidenceSha256:facts.runAndRetentionEvidenceSha256,
  frozenBuilderSha256:builderSha256,builderFrozenAtUtc,selectedTConfig:facts.selectedTConfig,
  selectedTNativeUtc:c.selectedTNativeUtc,maxPopulationStalenessSeconds:facts.maximumPopulationStalenessSeconds,
  expectedRestrictedPreWriterRole:productionActors.PRE.group,identityEvidenceTier:c.candidateIdentityTier,
  ...(conditional?{externalConditionalScheduleSourceAndUseReviewed:true,requireProspectiveConditionalSourceMarker:true,
    reviewedProtocolAmendmentSha256:c.candidateProtocolSha256,reviewedStableServiceKeySha256:c.candidateStableServiceKeySha256,
    expectedOperatorFlightNumber:c.candidateOperatorFlightNumber,expectedDestinationIcao:c.candidateDestinationIcao,
    reviewedSupplementalFeatureBundle:{schema:"v39.phase5.e-signed-source-supplement.v1",flightInstanceId:c.flightInstanceId,
     populationQueryId:c.expectedSourcePopulationQueryId,originalResponseSha256:c.expectedSourceResponseSha256,
     fields:[],observations:[],observationsSha256:hash("[]"),
     externalSourceAndContentsReviewReceiptSha256:facts.contentUseSha256}}
   :{externalNativeTPhysicalLegAndSourceUseReviewed:true}),
  // Where 24-hour records are off, none was observed, and that is recorded.
  // Where 24-hour records are on, a flight may have one, so this record only
  // says that it was made without reading it.
  reviewedStandaloneLaterNoT24:{schema:t24Wording(facts).schema,
   reviewedProtocolSha256:facts.standaloneProtocolSha256,reviewedOriginalResponseSha256:c.expectedSourceResponseSha256,
   reviewedNativeTSemanticsSha256:semantics,missingT24Class:t24Wording(facts).missingT24Class,
   independentLaterAsOfAndMissingnessReviewAttested:true}};
 const packet=conditional?
  {schema:"v39.phase5.github-conditional-standalone-later-pre-asof-reviewed.v1",reviewedCodeSha:codeSha,reviewArtifactSha256,
   independentlyReviewedConditionalScheduleServiceAndSourceAttested:true,reviewedConditionalProtocolSha256:facts.conditionalProtocolSha256,prePermit}:
  {schema:"v39.phase5.github-standalone-later-pre-asof-reviewed.v2",reviewedCodeSha:codeSha,reviewArtifactSha256,
   independentlyReviewedLaterWithoutT24AsOfAttested:true,prePermit};
 return {bytes:Buffer.from(JSON.stringify(packet)),prePermit,reviewArtifactSha256};
}

/** Packets, their registry and the index route for one source route. */
export function buildLaterShard({items,sourceRoute,runDayIndex,shardIndex,trust}){
 need(items.length>=1&&items.length<=PAGE,"SHARD_SIZE");
 const file=(prefix,bytes)=>"data-collection/phase5/frozen/"+prefix+"_s"+shardIndex+"_"+hash(bytes).slice(0,40)+".json";
 const packets=items.map(x=>({path:file("laterp",x.bytes),bytes:x.bytes,sha256:hash(x.bytes),prePermit:x.prePermit}));
 const registry=Buffer.from(JSON.stringify({schema:"v39.phase5.signed-later-pre-day-registry.v1",
  manifestSha256:trust.manifestSha256,reviewedCodeSha:trust.reviewedCodeSha,
  sourceDayRegistrySha256:sourceRoute.fileSha256,sourceDayRegistryFilePath:sourceRoute.filePath,runDayIndex,shardIndex,
  entries:packets.map(p=>({filePath:p.path,expectedPacketSha256:p.sha256,expectedQueryDigestSha256:p.prePermit.queryDigestSha256,
   expectedFlightInstanceId:p.prePermit.flightInstanceId,expectedHorizon:p.prePermit.horizon,
   expectedSelectedTNativeUtc:p.prePermit.selectedTNativeUtc,expectedSourcePopulationQueryId:p.prePermit.expectedSourcePopulationQueryId}))}));
 need(packets.every(p=>p.bytes.length<=200000)&&registry.length<=250000,"SHARD_BYTES");
 const reviewEvidenceSha256=researchDigest({schema:"travnr.uv022.later-registry-review.v1",
  reviewArtifactSha256:[...new Set(items.map(x=>x.reviewArtifactSha256))].sort(),
  sourceRegistrySha256:sourceRoute.fileSha256,registrySha256:hash(registry)});
 const maxCutoffMs=Math.max(...items.map(x=>ms(x.prePermit.selectedTNativeUtc)-OFFSETS[x.prePermit.horizon]));
 return {packets,registry:{path:file("laterr",registry),bytes:registry,sha256:hash(registry)},reviewEvidenceSha256,maxCutoffMs};
}

/** The next signed revision of a day's index, with one LATER_PRE route added. */
export function buildIndexRevision({head,shard,sourceRoute,runDayIndex,shardIndex,trust,atMs,retentionMs,dayKey}){
 const at=iso(atMs),validMs=Math.min(ms(head.validUntilUtc),retentionMs);
 const hardMs=Math.min(shard.maxCutoffMs+60000,atMs+ROUTE_LIFE_MS,validMs);
 need(validMs>atMs&&hardMs>atMs,"DAY_REVIEW_ENDS_BEFORE_THE_CUTOFFS");
 const route={lane:"LATER_PRE",runDayIndex,shardIndex,filePath:shard.registry.path,fileSha256:shard.registry.sha256,
  publishedAtUtc:at,notBeforeUtc:at,hardLatestUtc:iso(hardMs),reviewEvidenceSha256:shard.reviewEvidenceSha256,
  sourceRegistryFilePath:sourceRoute.filePath,sourceRegistrySha256:sourceRoute.fileSha256};
 const revision=head.revision+1;
 const bytes=Buffer.from(JSON.stringify({...head.index,revision,previousIndexSha256:head.sha256,entries:[...head.index.entries,route]}));
 const review={schema:"v39.phase6.day-epoch-index-external-review-ed25519.v1",
  audience:"HKcode22/ReplitTranvr:PHASE6_DAY_EPOCH_INDEX_EXTERNAL_REVIEW",runDayIndex,indexRevision:revision,
  indexSha256:hash(bytes),previousIndexSha256:head.sha256,reviewedCodeSha:trust.reviewedCodeSha,
  manifestSha256:trust.manifestSha256,calendarSha256:trust.calendarSha256,releaseSha256:trust.releaseSha256,
  rightsSha256:trust.rightsSha256,externalReviewEvidenceSha256:shard.reviewEvidenceSha256,reviewedAtUtc:at,
  validUntilUtc:iso(validMs),retentionNotAfterUtc:iso(retentionMs),reviewerPublicKeyFingerprintSha256:trust.dayReviewerFingerprintSha256};
 return {route,indexBytes:bytes,wire:{review,signatureBase64:sign(null,p6DayEpochReviewPreimage(review),dayKey).toString("base64")}};
}

/** The stored purpose-limited reference-link rules, restated for this cycle's
 * digests and window. The field decisions must be exactly the stored ones; the
 * code kind is the one the source field actually carries. */
export function bindReferenceLinkPolicy({stored,policy,policySha256,facts}){
 need(stored?.schema==="v39.phase7.pre-reference-link-purpose-policy.v1"&&stored.scope==="SINGLE_ORIGINAL_MEMBER_LINK_ONLY"&&
  stored.allowSubstituteCompilation===false&&stored.allowPerFlightTrainingLink===false&&Array.isArray(stored.fields)&&
  HEX.test(stored.independentPurposeReviewSha256??""),"REFERENCE_POLICY");
 need(stored.termsReviewSha256===policy.profile.termsReviewSha256,"REFERENCE_POLICY_TERMS");
 const expected=policy.dispositions.filter(d=>d.disposition==="PURPOSE_BOUND_REFERENCE_LANE");
 need(expected.length===stored.fields.length&&expected.every(d=>Object.hasOwn(REFERENCE,d.field)&&d.outputField===null&&
  stored.fields.some(f=>f.field===d.field&&f.purpose==="link"&&f.fieldReviewSha256===d.reviewSha256)),"REFERENCE_POLICY_FIELDS");
 return Object.freeze({schema:stored.schema,manifestSha256:policy.review.manifestSha256,rightsSha256:policy.review.rightsSha256,
  prePolicySha256:policySha256,termsReviewSha256:stored.termsReviewSha256,
  independentPurposeReviewSha256:stored.independentPurposeReviewSha256,validFromUtc:facts.validFromUtc,validUntilUtc:facts.validUntilUtc,
  scope:stored.scope,allowSubstituteCompilation:false,allowPerFlightTrainingLink:false,
  fields:expected.map(d=>Object.freeze({field:d.field,kind:REFERENCE[d.field].kind,purpose:"link",fieldReviewSha256:d.reviewSha256}))});
}

/** Signs that each identifier in the flight's vector is a link into the
 * durably stored source response, and nothing more. */
export function buildLaneReceipt({permit,material,policy,policySha256,linkPolicy,authorityKey}){
 const at=material.observedAtUtc,selected=material.buildAt(at),scope=selected.scope;
 const cutoff=ms(permit.selectedTNativeUtc)-{...OFFSETS,"T-24h":86400000}[permit.horizon];
 const dispositions=new Map(policy.dispositions.map(d=>[d.field,d]));
 const permitSha256=researchDigest(permit),fields=[];
 for(const f of selected.features){
  if(f.value===null||f.value===undefined)continue;
  if(isDerivedField(f.featureName)){
   // Worked out from the stored original or the dated NOAA snapshot; the
   // proof keeps it only under the field rules' own decision for it.
   const d=dispositions.get(f.featureName);
   if(d?.disposition==="REVIEWED_DERIVED_BUCKET")fields.push({field:d.field,disposition:d.disposition,purpose:"independent_research",
    fieldReviewSha256:d.reviewSha256,selectedFeatureSha256:selectedPreFeatureDigest(f),
    durableEvidenceSha256:researchDigest({schema:"travnr.uv022.derived-observation.v1",permitSha256,
     sourceOriginalSha256:permit.expectedSourceResponseSha256,field:d.field,sourceRecordId:f.sourceVersion}),
    durableReadAtUtc:at});
   continue;
  }
  if(PRE_FEATURE_SOURCES[f.featureName]!=="AERODATABOX_FIDS")continue;
  const d=dispositions.get(f.featureName);
  need(d,"FIELD_WITHOUT_A_DECISION");
  if(d.disposition==="REVIEWED_DERIVED_BUCKET")continue;
  const link=linkPolicy.fields.find(x=>x.field===f.featureName);
  need(d.disposition==="PURPOSE_BOUND_REFERENCE_LANE"&&link,"NO_APPROVED_LANE_FOR_FIELD");
  need(typeof f.value==="string"&&REFERENCE[f.featureName].value.test(f.value),"REFERENCE_VALUE_FORMAT");
  const item={schema:"v39.phase7.reference-identifier-scope.v1",itemScopeId:randomUUID(),kind:link.kind,purpose:"link",value:f.value,
   termsReviewSha256:linkPolicy.termsReviewSha256,purposeReviewSha256:link.fieldReviewSha256,independentScopeApproved:true};
  fields.push({field:d.field,disposition:d.disposition,purpose:"link",fieldReviewSha256:d.reviewSha256,
   selectedFeatureSha256:selectedPreFeatureDigest(f),
   durableEvidenceSha256:researchDigest({schema:"v39.phase7.actual-reference-link-readback.v1",permitSha256,
    sourceOriginalSha256:permit.expectedSourceResponseSha256,populationQueryId:permit.expectedSourcePopulationQueryId,
    purposeReviewSha256:linkPolicy.independentPurposeReviewSha256,itemScopeSha256:researchDigest(item),
    observedDbClockUtc:at,sourceExpiresAtUtc:scope.sourceExpiresAtUtc}),
   durableReadAtUtc:at});
 }
 need(ms(at)<cutoff&&cutoff<=ms(scope.sourceExpiresAtUtc),"RECEIPT_WINDOW");
 const raw=Buffer.from(JSON.stringify({schema:"v39.phase7.independent-pre-lane-readback.v1",manifestSha256:permit.manifestSha256,
  rightsSha256:permit.expectedReviewedSourceRightsSha256,policySha256,permitSha256,sourceExpiresAtUtc:scope.sourceExpiresAtUtc,
  reviewedAtUtc:at,validUntilUtc:iso(cutoff),fields}));
 return Object.freeze({payloadBase64:raw.toString("base64"),signatureBase64:sign(null,raw,authorityKey).toString("base64")});
}

const PACKETS="phase6_private.frozen_native_packet_v39";
const INDEX="phase6_private.signed_run_day_index_revision_v39";
const INSERT="INSERT INTO "+PACKETS+"(logical_path,run_day_index,shard_index,kind,content_sha256,reviewed_code_sha,manifest_sha256,rights_sha256,external_review_sha256,externally_reviewed_at_utc,retention_not_after_utc,payload_bytes) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)";

async function query(pool,sql,params){
 const c=await pool.connect();
 try{return await c.query(sql,params)}finally{c.release(true)}
}

/** A day's verified index plus the window of its current review. */
export async function readDayHead({readerPool,trust,runDayIndex}){
 const r=await readProductionSignedDay({pool:readerPool,trust,runDayIndex});
 if(r.status!=="SIGNED_DAY_INDEX_VERIFIED_NO_GO")return {status:r.status};
 const sha256=r.privateIndexSha256;
 const row=await query(readerPool,"SELECT review_wire_bytes FROM "+INDEX+" WHERE run_day_index=$1 AND content_sha256=$2",[runDayIndex,sha256]);
 need(row.rows.length===1,"DAY_REVIEW_WIRE");
 const {review}=JSON.parse(row.rows[0].review_wire_bytes.toString("utf8"));
 return {status:"LIVE",index:r.privateIndex,sha256,revision:r.revision,
  validUntilUtc:review.validUntilUtc,retentionNotAfterUtc:review.retentionNotAfterUtc};
}

async function readRows(readerPool,routes,kind){
 if(!routes.length)return new Map();
 const q=await query(readerPool,"SELECT logical_path,payload_bytes FROM "+PACKETS+" WHERE logical_path=ANY($1::text[]) AND kind=$2 AND retention_not_after_utc>clock_timestamp()",[routes.map(r=>r.filePath),kind]);
 const rows=new Map(q.rows.map(r=>[r.logical_path,r.payload_bytes]));
 // A registry is used only when its bytes are the ones the signed index pins.
 for(const route of routes)if(rows.has(route.filePath)&&hash(rows.get(route.filePath))!==route.fileSha256)rows.delete(route.filePath);
 return rows;
}

/** Which source route owns each query, and what has been published already. */
export async function readDayCoverage({readerPool,head}){
 const sources=head.index.entries.filter(e=>e.lane==="SOURCE"),later=head.index.entries.filter(e=>e.lane==="LATER_PRE");
 const sourceRows=await readRows(readerPool,sources,"SOURCE_DAY_REGISTRY"),laterRows=await readRows(readerPool,later,"LATER_PRE_DAY_REGISTRY");
 const byQuery=new Map(),taken=new Set(),entries=[];
 for(const route of sources){
  const bytes=sourceRows.get(route.filePath);
  if(!bytes)continue;
  for(const e of JSON.parse(bytes.toString("utf8")).entries)byQuery.set(e.expectedQueryDigestSha256,route);
 }
 for(const route of later){
  const bytes=laterRows.get(route.filePath);
  if(!bytes)continue;
  for(const e of JSON.parse(bytes.toString("utf8")).entries){
   taken.add(e.expectedFlightInstanceId+"|"+e.expectedHorizon);
   entries.push({route,entry:e});
  }
 }
 const lastShard=later.reduce((n,e)=>Math.max(n,e.shardIndex),0);
 return {byQuery,taken,entries,lastShard};
}

/** Inserts a shard's packets, then its registry, in one transaction. A row that
 * an earlier attempt left with exactly these bytes is kept, and the shortest
 * retention among the rows is returned: the index may not promise longer. */
export async function insertLaterShard({publisherPool,shard,runDayIndex,shardIndex,trust,reviewedAtUtc,retentionUtc}){
 const c=await publisherPool.connect();let open=false;
 try{
  await c.query("BEGIN ISOLATION LEVEL SERIALIZABLE READ WRITE");open=true;
  await c.query("SET LOCAL statement_timeout='30000ms'");await c.query("SET LOCAL lock_timeout='3000ms'");
  const rows=[...shard.packets.map(p=>({...p,kind:"LATER_PRE_PACKET"})),{...shard.registry,kind:"LATER_PRE_DAY_REGISTRY"}];
  const had=await c.query("SELECT logical_path,content_sha256,shard_index,retention_not_after_utc FROM "+PACKETS+" WHERE logical_path=ANY($1::text[])",[rows.map(r=>r.path)]);
  const present=new Map(had.rows.map(r=>[r.logical_path,r]));
  let inserted=0,keptMs=ms(retentionUtc);
  for(const r of rows){
   const old=present.get(r.path);
   if(old){
    const oldMs=new Date(old.retention_not_after_utc).getTime();
    need(old.content_sha256===r.sha256&&old.shard_index===shardIndex&&oldMs>shard.maxCutoffMs,"SHARD_PATH_HOLDS_OTHER_BYTES");
    keptMs=Math.min(keptMs,oldMs);
    continue;
   }
   const q=await c.query(INSERT,[r.path,runDayIndex,shardIndex,r.kind,r.sha256,trust.reviewedCodeSha,trust.manifestSha256,trust.rightsSha256,shard.reviewEvidenceSha256,reviewedAtUtc,retentionUtc,r.bytes]);
   need(q.rowCount===1,"INSERT_NOT_CONFIRMED");inserted++;
  }
  await c.query("COMMIT");open=false;
  return {inserted,retentionMs:keptMs};
 }finally{
  if(open)await c.query("ROLLBACK").catch(()=>{});
  c.release(true);
 }
}

export const dbNow=async pool=>new Date((await query(pool,"SELECT clock_timestamp() AS now",[])).rows[0].now).getTime();

async function publishShard({pools,trust,facts,dayKey,dayPublicKeyPem,head,items,sourceRoute,runDayIndex,shardIndex}){
 const shard=buildLaterShard({items,sourceRoute,runDayIndex,shardIndex,trust});
 const started=await dbNow(pools.publisher);
 const retentionMs=Math.min(ms(head.retentionNotAfterUtc),started+facts.maximumPrivateRetentionHours*3600000);
 need(retentionMs>shard.maxCutoffMs,"DAY_RETENTION_ENDS_BEFORE_THE_CUTOFFS");
 const stored=await insertLaterShard({publisherPool:pools.publisher,shard,runDayIndex,shardIndex,trust,
  reviewedAtUtc:iso(started),retentionUtc:iso(retentionMs)});
 const built=buildIndexRevision({head,shard,sourceRoute,runDayIndex,shardIndex,trust,atMs:await dbNow(pools.publisher),retentionMs:stored.retentionMs,dayKey});
 const r=built.wire.review;
 const client=await pools.publisher.connect();
 try{
  await publishP6DayEpochIndexRevisionOnce({client,wire:built.wire,publicKeyPem:dayPublicKeyPem,indexBytes:built.indexBytes,
   pins:{privateDayIndexPublicationApproved:true,independentExternalReviewerSignaturePinsApproved:true,
    expectedRunDayIndex:runDayIndex,expectedIndexRevision:r.indexRevision,expectedIndexSha256:r.indexSha256,
    expectedPreviousIndexSha256:r.previousIndexSha256,expectedReviewedCodeSha:r.reviewedCodeSha,
    expectedManifestSha256:r.manifestSha256,expectedCalendarSha256:r.calendarSha256,expectedReleaseSha256:r.releaseSha256,
    expectedRightsSha256:r.rightsSha256,expectedExternalReviewEvidenceSha256:r.externalReviewEvidenceSha256,
    expectedReviewerPublicKeyFingerprintSha256:r.reviewerPublicKeyFingerprintSha256},
   scope:{privateDayIndexStorageApproved:true,independentProviderContentsReviewApproved:true,existingPaidDispatchApproved:false,
    adbAutoCollect:"0",phase6ProcessArmed:"0",expectedPublisherSessionLogin:trust.expectedPublisherSessionLogin,
    approvedCodeSha:r.reviewedCodeSha,approvedCalendarSha256:r.calendarSha256,approvedRightsSha256:r.rightsSha256,
    approvedRetentionNotAfterUtc:r.retentionNotAfterUtc,persistVerifiedReviewWire:true}});
 }finally{client.release(true)}
 return shard.packets.length;
}

export async function allReferences({sourcePool,sourceReadTrust,assertCommissioned,signal}){
 // `truncated` marks a list that stopped at the page limit with more to read.
 const refs=[];let after=null;refs.truncated=false;
 for(let page=0;page<32&&!signal.aborted;page++){
  const r=await readProductionPrePermitReferences({pool:sourcePool,sourceReadTrust,limit:PAGE,afterQueryDigest:after,assertCommissioned,signal});
  if(r.status==="NO_DUE_WORK")break;
  need(r.status==="PRE_CANDIDATE_REFERENCES_PRIVATE_NO_GO",r.status);
  refs.push(...r.privateReferences);
  if(r.selected<PAGE)break;
  if(page===31)refs.truncated=true;
  after=r.privateReferences.at(-1).queryDigestSha256;
 }
 return refs;
}

/** Publishes every eligible flight that has no packet yet. */
export async function publishLaterPackets({pools,trust,sourceReadTrust,facts,dayKey,codeSha,builderSha256,builderFrozenAtUtc,assertCommissioned,signal}){
 const report={sourceResponses:0,published:0,shards:0,unreadable:0,noLiveDay:0,noSourceRoute:0,failedShards:0,failures:{},truncated:0,
  skipped:{otherHorizon:0,alreadyPublished:0,tooLateForProof:0,outsideCycle:0,protocolMismatch:0,sourceTooOld:0}};
 const days=new Map(),groups=new Map();
 const references=await allReferences({sourcePool:pools.source,sourceReadTrust,assertCommissioned,signal});
 if(references.truncated)report.truncated++;
 for(const ref of references){
  if(signal.aborted)break;
  report.sourceResponses++;
  let day=days.get(ref.runDayIndex);
  if(!day){
   const head=await readDayHead({readerPool:pools.reader,trust,runDayIndex:ref.runDayIndex});
   day={head,coverage:head.status==="LIVE"?await readDayCoverage({readerPool:pools.reader,head}):null};
   days.set(ref.runDayIndex,day);
  }
  if(!day.coverage){report.noLiveDay++;continue}
  const sourceRoute=day.coverage.byQuery.get(ref.queryDigestSha256);
  if(!sourceRoute){report.noSourceRoute++;continue}
  try{
   let after=null;
   for(let page=0;page<64&&!signal.aborted;page++){
    const got=await readProductionPrePermitCandidates({pool:pools.source,sourceReadTrust,reference:ref,limit:PAGE,afterFlightInstanceId:after,assertCommissioned,signal});
    if(got.status!=="PRE_PERMIT_CANDIDATES_PRIVATE_NO_GO")break;
    const {selected,skipped}=selectLaterCandidates({candidates:got.privateCandidates,taken:day.coverage.taken,nowMs:Date.parse(got.observedAtUtc),facts});
    for(const k of Object.keys(skipped))report.skipped[k]+=skipped[k];
    if(selected.length){
     const key=ref.runDayIndex+"|"+sourceRoute.filePath;
     const group=groups.get(key)??{runDayIndex:ref.runDayIndex,sourceRoute,items:[]};
     for(const candidate of selected)group.items.push(buildLaterPacket({candidate,facts,codeSha,builderSha256,builderFrozenAtUtc}));
     groups.set(key,group);
    }
    if(!got.hasMore)break;
    if(page===63)report.truncated++;
    after=got.privateNextCursor;
   }
  }catch(e){report.unreadable++;count(report,e)}
 }
 const dayPublicKeyPem=trust.dayReviewerPublicKeyPem;
 for(const group of groups.values()){
  for(let i=0;i<group.items.length&&!signal.aborted;i+=PAGE){
   try{
    // Read the head again: every publication adds a revision.
    const head=await readDayHead({readerPool:pools.reader,trust,runDayIndex:group.runDayIndex});
    need(head.status==="LIVE",head.status);
    const {lastShard}=await readDayCoverage({readerPool:pools.reader,head});
    report.published+=await publishShard({pools,trust,facts,dayKey,dayPublicKeyPem,head,items:group.items.slice(i,i+PAGE),
     sourceRoute:group.sourceRoute,runDayIndex:group.runDayIndex,shardIndex:lastShard+1});
    report.shards++;
   }catch(e){report.failedShards++;count(report,e)}
  }
 }
 return report;
}

/** The 24-hour registries of one day. They are signed by themselves, outside the day index. */
export async function readT24Registries({readerPool,trust,runDayIndex}){
 const q=await query(readerPool,"SELECT shard_index,payload_bytes FROM "+PACKETS+" WHERE kind='T24_PRE_DAY_REGISTRY' AND run_day_index=$1 AND manifest_sha256=$2 AND retention_not_after_utc>clock_timestamp() ORDER BY shard_index",[runDayIndex,trust.manifestSha256]);
 return q.rows.map(r=>({shardIndex:r.shard_index,entries:JSON.parse(r.payload_bytes.toString("utf8")).entries}));
}

/** Published packets whose cutoff is still far enough ahead to prove. */
export async function readPublishedPermits({pools,trust,facts,sourceReadTrust,assertCommissioned,signal}){
 const days=new Set((await allReferences({sourcePool:pools.source,sourceReadTrust,assertCommissioned,signal})).map(r=>r.runDayIndex));
 const permits=[];
 for(const runDayIndex of days){
  const head=await readDayHead({readerPool:pools.reader,trust,runDayIndex});
  if(head.status!=="LIVE")continue;
  const {entries}=await readDayCoverage({readerPool:pools.reader,head});
  const now=await dbNow(pools.reader);
  const due=entries.filter(({entry})=>{
   const cutoff=ms(entry.expectedSelectedTNativeUtc)-OFFSETS[entry.expectedHorizon];
   return cutoff-now>laterLeadMs(facts,entry.expectedHorizon,entry.expectedFlightInstanceId.startsWith("leg:g5a:"));
  });
  const rows=await readRows(pools.reader,due.map(({entry})=>({filePath:entry.filePath,fileSha256:entry.expectedPacketSha256})),"LATER_PRE_PACKET");
  for(const {entry} of due){
   const bytes=rows.get(entry.filePath);
   if(!bytes)continue;
   const packet=JSON.parse(bytes.toString("utf8"));
   if(packet.reviewedCodeSha===trust.reviewedCodeSha)permits.push(packet.prePermit);
  }
  if(!facts.t24Records)continue;
  const later=(await readT24Registries({readerPool:pools.reader,trust,runDayIndex})).flatMap(r=>r.entries)
   .filter(e=>ms(e.cutoffUtc)-now>laterLeadMs(facts,"T-24h",true));
  const early=await readRows(pools.reader,later.map(e=>({filePath:e.filePath,fileSha256:e.packetSha256})),"T24_PRE_PACKET");
  for(const e of later){
   const bytes=early.get(e.filePath);
   if(!bytes)continue;
   const packet=JSON.parse(bytes.toString("utf8"));
   if(packet.reviewedCodeSha===trust.reviewedCodeSha)permits.push(packet.prePermit);
  }
 }
 return permits;
}

const archiveConfig=({archive,trust,pools})=>({...archive,trust,pool:pools.reader});
const publication=({archive,trust,pools,assertCommissioned,signal})=>createProductionPreReviewPublicationBatch({...archive,trust,
 readerPool:pools.reader,writerPool:pools.publisher,mode:"PUBLISH",limit:PAGE,assertCommissioned,signal});

async function publishWires(config,kind,made,report){
 const publish=publication(config);
 for(let i=0;i<made.length&&!config.signal.aborted;i+=PAGE){
  const r=await publish(made.slice(i,i+PAGE).map(({permit,wire})=>({mode:"PUBLISH",kind,permit,wire})));
  report.stored+=r.verified;report.unstored+=r.unverified+r.rejected;
  for(const [k,n] of Object.entries(r.outcomes))report.outcomes[k]=(report.outcomes[k]??0)+n;
 }
}

// A stage succeeds only when nothing it was due to do was left undone or unknown.
export const laterRecordsOk=(packets,receipts)=>!packets.failedShards&&!packets.unreadable&&!packets.truncated&&!receipts.held&&!receipts.unstored;
export const laterProofsOk=proofs=>!proofs.held&&!proofs.unstored&&!proofs.unreadableProof&&!proofs.withoutReceipt;

/** A lane receipt for every published packet that has none. */
export async function publishLaneReceipts(config){
 const {pools,trust,sourceReadTrust,archive,policy,policySha256,linkPolicy,laneKey,assertCommissioned,signal}=config;
 const report={due:0,issued:0,stored:0,unstored:0,held:0,failures:{},outcomes:{}};
 const permits=await readPublishedPermits(config);
 const have=createProductionPreLaneBatchReader(archiveConfig(config));
 const made=[];
 for(let i=0;i<permits.length&&!signal.aborted;i+=PAGE){
  const page=permits.slice(i,i+PAGE),found=await have(page,signal);
  for(const permit of page){
   if(signal.aborted)break;
   if(found.has(researchDigest(permit)))continue;
   report.due++;
   try{
    const material=await readProductionPreReviewMaterial({pool:pools.source,permit,sourceReadTrust,supplemental:[]});
    need(material,"ORIGINAL_UNAVAILABLE");
    made.push({permit,wire:buildLaneReceipt({permit,material,policy,policySha256,linkPolicy,authorityKey:laneKey})});report.issued++;
   }catch(e){report.held++;count(report,e)}
  }
 }
 if(made.length)await publishWires({archive,trust,pools,assertCommissioned,signal},"PRE_LANE_RECEIPT",made,report);
 return report;
}

/** A field proof for every receipted packet that has none. An existing proof,
 * readable or not, is never replaced. */
export async function publishFieldProofs(config){
 const {pools,trust,sourceReadTrust,archive,policy,policySha256,timingPolicyBytes,proofKey,assertCommissioned,signal}=config;
 const report={due:0,issued:0,stored:0,unstored:0,held:0,withoutReceipt:0,unreadableProof:0,failures:{},outcomes:{}};
 const permits=await readPublishedPermits(config);
 const presence=createProductionPreProofPresenceReader(archiveConfig(config));
 const receipts=createProductionPreLaneBatchReader(archiveConfig(config));
 const issue=createPreReviewIssuer({policy,policySha256,timingPolicyBytes,timingPolicySha256:hash(timingPolicyBytes),
  authorityPublicKeyPem:archive.authorityPublicKeyPem,authorityFingerprintSha256:archive.authorityFingerprintSha256,
  allowPreparedSupplemental:true,proofSigningKey:proofKey,proofReviewerFingerprintSha256:archive.proofReviewerFingerprintSha256,
  forbiddenSignerFingerprints:archive.forbiddenSignerFingerprints,conditionalProtocolSha256:sourceReadTrust.conditionalProtocolSha256});
 const made=[];
 for(let i=0;i<permits.length&&!signal.aborted;i+=PAGE){
  const page=permits.slice(i,i+PAGE),state=await presence(page,signal),wires=await receipts(page,signal);
  for(const permit of page){
   if(signal.aborted)break;
   const id=researchDigest(permit);
   if(state.get(id)==="VERIFIED")continue;
   if(state.get(id)!=="ABSENT"){report.unreadableProof++;continue}
   const authorityWire=wires.get(id);
   if(!authorityWire){report.withoutReceipt++;continue}
   report.due++;
   try{
    const material=await readProductionPreReviewMaterial({pool:pools.source,permit,sourceReadTrust,supplemental:[]});
    need(material,"ORIGINAL_UNAVAILABLE");
    made.push({permit,wire:issue({permit,material,authorityWire})});report.issued++;
   }catch(e){report.held++;count(report,e)}
  }
 }
 if(made.length)await publishWires({archive,trust,pools,assertCommissioned,signal},"PRE_PROOF",made,report);
 return report;
}

/** The proof issuer's timing rules, taken from the same signed policy. */
export function laterTimingPolicyBytes({facts,manifestSha256}){
 return Buffer.from(JSON.stringify({manifestSha256,effectiveMs:ms(facts.validFromUtc),validUntilMs:ms(facts.validUntilUtc),
  reviewLeadSecondsByHorizon:{"T-24h":facts.leadSeconds["T-24h"]??facts.leadSeconds["T-6h"],
   "T-6h":facts.leadSeconds["T-6h"],"T-90m":facts.leadSeconds["T-90m"]}}));
}
