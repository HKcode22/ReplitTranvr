// T-24h: the packet a flight needs for a witnessed 24-hour record, and the
// signed list the collector reads it from. Builds bytes only: it publishes
// nothing, calls no provider and writes no database. No job runs it yet.
import {createHash,createPrivateKey,createPublicKey,sign} from "node:crypto";
import {buildLaterPacket,laterLeadMs} from "./later-producer.mjs";
import {researchDigest} from "./packet.mjs";
import {productionActors} from "./roles.mjs";

const CONDITIONAL="CONDITIONAL_QUERY_FILTERED_SERVICE",DAY_MS=86400000;
const DOMAIN="HKcode22/ReplitTranvr:PHASE6_T24_CONDITIONAL_PRE_REGISTRY";
const need=(ok,code)=>{if(!ok)throw Error("UV022_T24_"+code)};
const hash=x=>createHash("sha256").update(x).digest("hex");
const sha=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x);
const iso=ms=>new Date(ms).toISOString();
const ms=text=>{const t=Date.parse(text);need(Number.isFinite(t),"CLOCK");return t};
const file=(prefix,shard,bytes)=>"data-collection/phase5/frozen/"+prefix+"_s"+shard+"_"+hash(bytes).slice(0,40)+".json";

/** One packet for a conditional-identity flight at T-24h. `witnessDocumentSha256`
 * is the digest of the approved review of the witness step; without it no
 * packet can be built. */
export function buildT24Packet({candidate:c,facts,codeSha,builderSha256,builderFrozenAtUtc,witnessDocumentSha256}){
 need(sha(witnessDocumentSha256),"WITNESS_REVIEW_NOT_APPROVED");
 // Cycle 2 has no provider leg identifier, so only the conditional form exists.
 need(c.horizon==="T-24h"&&c.candidateIdentityTier===CONDITIONAL&&c.candidateProtocolSha256===facts.conditionalProtocolSha256,"CANDIDATE_SCOPE");
 const {reviewedStandaloneLaterNoT24,...prePermit}=buildLaterPacket({candidate:c,facts,codeSha,builderSha256,builderFrozenAtUtc}).prePermit;
 const t=facts.selectedTConfig;
 const witnessReview={expectedWitnessOnlyRole:productionActors.WITNESS.group,flightInstanceId:c.flightInstanceId,
  sourcePopulationQueryId:c.expectedSourcePopulationQueryId,expectedSourceResponseSha256:c.expectedSourceResponseSha256,
  expectedSourceQueryDigestSha256:c.queryDigestSha256,expectedFrameSha256:facts.frameSha256,expectedConfigSha256:facts.configSha256,
  selectedTNativeUtc:c.selectedTNativeUtc,expectedT24CutoffUtc:iso(ms(c.selectedTNativeUtc)-DAY_MS),
  expectedSelectedTVersion:t.milestone+":"+t.version+":"+t.artifactHash,
  reviewedConditionalProtocolSha256:facts.conditionalProtocolSha256};
 const reviewArtifactSha256=researchDigest({schema:"travnr.uv022.t24-review-basis.v1",departureTimeSha256:t.semanticsEvidenceSha256,
  conditionalScopeSha256:facts.conditionalProtocolSha256,contentUseSha256:facts.contentUseSha256,witnessDocumentSha256,builderSha256});
 const bytes=Buffer.from(JSON.stringify({schema:"v39.phase5.github-conditional-t24-pre-witness-reviewed.v1",reviewedCodeSha:codeSha,
  reviewArtifactSha256,independentlyReviewedConditionalScheduleServiceAndSourceAttested:true,
  reviewedConditionalProtocolSha256:facts.conditionalProtocolSha256,prePermit,witnessReview}));
 return {bytes,prePermit,witnessReview,reviewArtifactSha256};
}

/** The packets of one source registry, their list and its signature. */
export function buildT24Shard({items,facts,sourceRoute,runDayIndex,shardIndex,trust,policySha256,
 reviewedAtUtc,validUntilUtc,retentionNotAfterUtc,sourceExpiresAtUtc,reviewerKeyPem}){
 need(items.length>=1&&items.length<=96&&Number.isSafeInteger(shardIndex)&&shardIndex>=1&&shardIndex<=100000&&sha(policySha256),"SHARD_SCOPE");
 const key=createPrivateKey(reviewerKeyPem);
 const fingerprint=hash(createPublicKey(key).export({type:"spki",format:"der"}));
 need(fingerprint===facts.laterReviewerFingerprintSha256,"REVIEWER_KEY");
 const reviewed=ms(reviewedAtUtc),valid=ms(validUntilUtc),expiry=ms(retentionNotAfterUtc);
 need(reviewed<valid&&valid<=expiry&&expiry<=ms(sourceExpiresAtUtc),"SHARD_CLOCK");
 const conditionalT24Scope={protocolSha256:facts.conditionalProtocolSha256,externalContentUseReviewSha256:facts.contentUseSha256};
 const packets=items.map(x=>({path:file("t24p",shardIndex,x.bytes),bytes:x.bytes,sha256:hash(x.bytes),prePermit:x.prePermit}));
 const entries=packets.map(p=>{
  const cutoff=ms(p.prePermit.selectedTNativeUtc)-DAY_MS;
  // The collector refuses a whole list if one member leaves too little time.
  need(cutoff>reviewed+laterLeadMs(facts,"T-24h",true)&&cutoff<valid,"MEMBER_CLOCK");
  return {filePath:p.path,packetSha256:p.sha256,flightInstanceId:p.prePermit.flightInstanceId,
   queryDigestSha256:p.prePermit.queryDigestSha256,selectedTNativeUtc:p.prePermit.selectedTNativeUtc,cutoffUtc:iso(cutoff)};
 });
 need(new Set(entries.map(e=>e.flightInstanceId)).size===entries.length,"DUPLICATE_FLIGHT");
 const pins={reviewedCodeSha:trust.reviewedCodeSha,manifestSha256:trust.manifestSha256,rightsSha256:trust.rightsSha256,releaseSha256:trust.releaseSha256};
 const registryBytes=Buffer.from(JSON.stringify({schema:"v39.phase6.conditional-t24-private-registry.v1",runDayIndex,shardIndex,...pins,
  sourceRegistryPath:sourceRoute.filePath,sourceRegistrySha256:sourceRoute.fileSha256,sourceReviewEvidenceSha256:sourceRoute.reviewEvidenceSha256,
  conditionalT24Scope,sourceExpiresAtUtc,entries}));
 need(packets.every(p=>p.bytes.length<=200000)&&registryBytes.length<=250000,"SHARD_BYTES");
 const registry={path:file("t24r",shardIndex,registryBytes),bytes:registryBytes,sha256:hash(registryBytes)};
 const review={schema:"v39.phase6.conditional-t24-registry-ed25519.v1",audience:DOMAIN+"_ONLY",logicalPath:registry.path,
  runDayIndex,shardIndex,registrySha256:registry.sha256,...pins,policySha256,reviewedAtUtc,validUntilUtc,retentionNotAfterUtc,
  reviewerFingerprintSha256:fingerprint,conditionalT24Scope};
 const wire=Buffer.from(JSON.stringify({review,signatureBase64:sign(null,Buffer.from(DOMAIN+":v1\n"+JSON.stringify(review)),key).toString("base64")}));
 return {packets,registry,wire,wireSha256:hash(wire)};
}
