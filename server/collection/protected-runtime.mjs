// Operational assembly against the existing protected caller. No new
// scientific approval format, credential scope, or paid scheduler.
// The exact owner-supplied role-contract pin is independent of the input.
import {createHash} from "node:crypto";
import {isDeepStrictEqual} from "node:util";
import {createProtectedSignedReviewTick} from "./review-wake.mjs";
import {snapshotWorkerReceipt,copyBoundedSourceBytes} from "./receipt.mjs";
import {createRestrictedRolePool,inspectRestrictedContracts,productionActors} from "./roles.mjs";
import {runProductionCollector,summarizeRuntimeResult,optionalEnrichmentLane,hasIndependentNonEnrichmentLane,configurationHoldBlocks} from "./runtime.mjs";
import {privateRetentionAfterVerifiedPrimary} from "./worker.mjs";
export {privateRetentionAfterVerifiedPrimary};
import {createStoredProductionPreReviewSweep,createProductionPreReviewPublisher,createProductionPreReviewPublicationBatch,createProductionDetachedSettlementSelector,createProductionDetachedSettlementPublisher,createProductionDetachedPostRoutePublisher,createProductionDetachedPostRouteReader,createStoredProductionDetachedPreAttestationSweep,createProductionDetachedPreAttestationPublisher,createStoredProductionDetachedSettlementSweep,runStoredProductionSourceChild} from "./signed-day.mjs";
import {createDetachedSettlementAuthority} from "./association.mjs";
import {createProductionRetentionTick,readProductionRetentionStatus,reconcileProductionDetachedPostCapture,readProductionPrePermitCandidates,createProductionPrePermitCandidateSweep,readProductionSourceAdmission,createProductionHttpOutcomeSink} from "./production.mjs";
import {settleCanonicalConditionalBundle,reconcileCanonicalConditionalBundle,readRetainedCanonicalPreBatch,readDetachedAssociationEvidence,auditRetainedResearch,prepareRetainedConditionalResearchCandidate} from "./packet.mjs";
const need=(x,c)=>{if(!x)throw Error("UV022_PROTECTED_"+c)};
const sha=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x);
const hash=x=>createHash("sha256").update(x).digest("hex");
export const protectedRoleActorAliases=Object.freeze({
 SOURCE_WRITE:"SOURCE",SOURCE_READ:"SOURCE",HTTP_RECEIPT_READER:"SOURCE",POST_CENSUS:"SOURCE",
 DAY_READER:"PRIVATE_READER",PREPARE:"PREPARE",PRE_WRITER:"PRE",WITNESS:"WITNESS",
 FRAGMENT_READER:"FRAGMENT_READER",POST_REVIEW:"POST_REVIEW",POST_RESERVE:"POST_RESERVE",
 PRIMARY_WRITER:"RETENTION_WRITER",PRIMARY_READER:"RETENTION_READER",
 PRIVATE_WRITER:"RETENTION_WRITER",PRIVATE_READER:"RETENTION_READER",
 BUNDLE_WRITER:"BUNDLE_WRITER",BUNDLE_READER:"BUNDLE_READER",REVIEW_PUBLISHER:"PRIVATE_PUBLISHER",POST_SCOPED:"POST_SCOPED",
 RESEARCH_EXPIRY_READER:"RESEARCH_EXPIRY_READER",RESEARCH_EXPIRY_WRITER:"RESEARCH_EXPIRY_WRITER"
});
const aliases=protectedRoleActorAliases;
// One exact code-owned map for the stable owner roles shared by SOURCE,
// PREPARE, PRE, POST and retention. Optional signer, bundle settlement and
// source-specific supplemental roles remain separately mode-scoped.
export const protectedLaneRoleAliases=Object.freeze({
 SOURCE:Object.freeze(["SOURCE_WRITE","DAY_READER","HTTP_RECEIPT_READER"]),
 PREPARE:Object.freeze(["DAY_READER","PREPARE"]),
 PRE:Object.freeze(["DAY_READER","PRE_WRITER","SOURCE_READ","FRAGMENT_READER"]),
 POST_ACQUIRE:Object.freeze(["SOURCE_WRITE","POST_REVIEW","POST_RESERVE","HTTP_RECEIPT_READER","DAY_READER"]),
 POST_RECOVER:Object.freeze(["DAY_READER","SOURCE_READ"]),
 PRIMARY_RETENTION:Object.freeze(["PRIMARY_WRITER","PRIMARY_READER"]),
 PRIVATE_RETENTION:Object.freeze(["PRIVATE_WRITER","PRIVATE_READER"])
});
const validated=new WeakSet();
const deepFreeze=x=>{if(x&&typeof x==="object"){for(const v of Object.values(x))deepFreeze(v);Object.freeze(x)}return x};
// Only operational role/endpoint/catalog pins; all calendar, source and
// scientific approval bytes still use their existing independent validators.
export function loadProtectedRolePlan(bytes,expectedSha256){
 bytes=copyBoundedSourceBytes(bytes,262144);
 need(Buffer.isBuffer(bytes)&&bytes.length>=100&&bytes.length<=262144&&sha(expectedSha256)&&hash(bytes)===expectedSha256,"ROLE_PLAN_PIN");
 const plan=JSON.parse(bytes);
 need(plan?.schema==="v39.uv022.protected-role-plan.v1"&&Object.keys(plan).every(k=>["schema","reviewedCodeSha","roles","sourceLimits"].includes(k))&&/^[a-f0-9]{40}$/.test(plan.reviewedCodeSha??"")&&plan.roles&&typeof plan.roles==="object"&&!Array.isArray(plan.roles)&&Object.keys(plan.roles).length>0,"ROLE_PLAN");
 for(const [alias,c] of Object.entries(plan.roles)){
  need(Object.hasOwn(aliases,alias)&&c?.actor===aliases[alias]&&typeof c.databaseUrlEnv==="string"&&/^[A-Z][A-Z0-9_]{5,90}$/.test(c.databaseUrlEnv)&&!["DATABASE_URL","V39_DATABASE_RUNTIME_URL","PGPASSWORD"].includes(c.databaseUrlEnv)&&sha(c.endpointSha256)&&Array.isArray(c.functions)&&Array.isArray(c.tables)&&c.functions.length+c.tables.length>0,"ROLE_ALIAS");
  need(Object.keys(c).every(k=>["actor","databaseUrlEnv","endpointSha256","expectedLogin","functions","tables","maxConnections"].includes(k)),"ROLE_PLAN_FIELDS");
 }
 // Optional SOURCE limits live in the existing exact role plan; no
 // second policy file or self-issued rights. No silent default.
 if(plan.sourceLimits!==undefined){
  const s=plan.sourceLimits,keys=["manifestSha256","rightsSha256","timeoutMs","maxBodyBytes","maxRows","sourceAccessSeconds","rightsNotAfterUtc","pacingHeadroomSeconds"];
  const bounded=(x,n)=>Number.isSafeInteger(x)&&x>=1&&x<=n;
  need(s&&Object.keys(s).length===keys.length&&keys.every(k=>Object.hasOwn(s,k))&&sha(s.manifestSha256)&&sha(s.rightsSha256)&&bounded(s.timeoutMs,15000)&&bounded(s.maxBodyBytes,4194304)&&bounded(s.maxRows,10000)&&bounded(s.sourceAccessSeconds,82800)&&typeof s.rightsNotAfterUtc==="string"&&Number.isFinite(Date.parse(s.rightsNotAfterUtc))&&new Date(Date.parse(s.rightsNotAfterUtc)).toISOString()===s.rightsNotAfterUtc&&[5,15].includes(s.pacingHeadroomSeconds),"SOURCE_LIMITS");
 }
 // Plan describes one existing authoritative database, not independent
 // replacement ledgers. Credentials may be shared only by the same role.
 need(new Set(Object.values(plan.roles).map(x=>x.endpointSha256)).size===1,"ROLE_ENDPOINT_DRIFT");
 const seen=new Map();
 for(const c of Object.values(plan.roles)){need(!seen.has(c.databaseUrlEnv)||seen.get(c.databaseUrlEnv)===c.actor,"CROSS_ROLE_CREDENTIAL_ALIAS");seen.set(c.databaseUrlEnv,c.actor)}
 const stable=deepFreeze(structuredClone(plan));validated.add(stable);return stable;
}
export function createProtectedRuntimePorts({plan,env,actualCodeSha}){
 need(validated.has(plan)&&plan.reviewedCodeSha===actualCodeSha&&env&&typeof env==="object","ROLE_PLAN_CODE");
 const roles=structuredClone(plan.roles),pools=new Map(),commissioned=new Set(),pending=new Map();
 // Each protected wake receives a fixed projection of its admitted role
 // credentials. Lazy construction must never acquire newly injected scope.
 const credentials=new Map(Object.values(roles).map(c=>[c.databaseUrlEnv,env[c.databaseUrlEnv]]));
 let closed=false,closing;
 const get=alias=>{
  need(!closed,"ROLE_PORTS_CLOSED");
  need(Object.hasOwn(roles,alias),"ROLE_NOT_CONFIGURED");
  if(!pools.has(alias)){
   const c=roles[alias];
   pools.set(alias,createRestrictedRolePool({actor:c.actor,expectedLogin:c.expectedLogin,raw:credentials.get(c.databaseUrlEnv),endpointSha256:c.endpointSha256,maxConnections:c.maxConnections??2}));
  }
  return pools.get(alias);
 };
 const commissionOne=name=>{
  if(closed||!Object.hasOwn(roles,name))return Promise.resolve(false);
  if(commissioned.has(name))return Promise.resolve(true);
  if(pending.has(name))return pending.get(name);
  // C+D independent lanes often share DAY_READER. Coalesce only the
  // identical in-flight catalog census, never distinct role contracts.
  const c=roles[name],work=Promise.resolve().then(async()=>{
   // A check that throws (a slow or dropped connection) is run once more, the
   // same check in full. A contract that does not match is not retried.
   for(let attempt=0;attempt<2;attempt++){
    if(closed)return false;
    try{
     const q=await inspectRestrictedContracts({pool:get(name),functions:c.functions,tables:c.tables});
     if(closed||q.status!=="RESTRICTED_CONTRACTS_MATCH")return false;
     commissioned.add(name);return true;
    }catch(e){
     const code=/^UV022_[A-Z0-9_]+$/.test(e?.message)?e.message:/^[A-Z0-9_]{2,40}$/.test(e?.code)?e.code:"UNCODED";
     // A schema name is not secret, and without it a refusal cannot be fixed.
     const schema=/^permission denied for schema ([a-z0-9_]+)$/.exec(e?.message??"")?.[1];
     console.error("UV022_ROLE_CHECK_FAILED",name,code,"attempt",attempt+1,...(schema?["schema",schema]:[]));
     if(attempt===0)await new Promise(done=>setTimeout(done,2000));
    }
   }
   return false;
  }).finally(()=>pending.delete(name));
  pending.set(name,work);return work;
 };
 const commission=async names=>{
  if(closed)return false;
  // Positive catalog proof is session-local only. Each checkout still
  // independently verifies login, TLS and reachable role authority.
  for(const name of names)if(!await commissionOne(name))return false;
  return !closed;
 };
 const close=()=>{
  if(closing)return closing;
  closed=true;commissioned.clear();credentials.clear();
  closing=Promise.allSettled([...pending.values()]).then(()=>Promise.allSettled([...pools.values()].map(p=>p.end()))).then(()=>{pools.clear()});
  return closing;
 };
 return Object.freeze({get,commission,has:n=>!closed&&Object.hasOwn(roles,n),expectedLogin:n=>roles[n]?.expectedLogin,close});
}
function combined(ports,aliases,original){
 need(typeof original==="function","PROTECTED_AUTHORITY_REQUIRED");
 return async(...args)=>await ports.commission(aliases)===true&&await original(...args)===true;
}
// Exact stored SOURCE child, after the existing protected caller's
// admission. No arbitrary live callback or default provider authorization.
export async function runProtectedStoredSourceChild({ports,reader,credential,pacingHeadroomSeconds,signal,requestImpl,scopeStillPinned}){
 need(ports&&typeof ports.get==="function"&&typeof ports.commission==="function"&&reader&&reader.trust&&reader.scope&&typeof signal?.aborted==="boolean"&&[5,15].includes(pacingHeadroomSeconds),"STORED_SOURCE_SCOPE");
 const held=()=>({status:"HOLD_SCOPE_OR_STOP",originalVerified:false,scientificPreVerified:false});
 const names=["SOURCE_WRITE","DAY_READER","HTTP_RECEIPT_READER"];
 const scopeOK=()=>scopeStillPinned===undefined||scopeStillPinned()===true;
 need(scopeStillPinned===undefined||typeof scopeStillPinned==="function","STORED_SOURCE_OWNER_SCOPE");
 const commissioned=async()=>!signal.aborted&&await ports.commission(names)===true&&!signal.aborted;
 try{if(!scopeOK()||!await commissioned()||!scopeOK())return held()}catch{return held()}
 need(reader.trust.expectedReaderSessionLogin===ports.expectedLogin("DAY_READER"),"STORED_SOURCE_READER_LOGIN");
 const pool=ports.get("SOURCE_WRITE"),receiptReader=ports.get("HTTP_RECEIPT_READER"),dayReader=ports.get("DAY_READER");
 // Only gate new prearm/reservation/dispatch. Keep the separate already-paid
 // outcome receipt sink available to reconcile an observed response.
 const liveAdmission=async binding=>scopeOK()&&await readProductionSourceAdmission({pool,binding,signal})===true&&scopeOK();
 const recordOutcomeOnce=createProductionHttpOutcomeSink({kind:"SOURCE",writerPool:pool,readerPool:receiptReader,assertCommissioned:commissioned});
 return runStoredProductionSourceChild({reader:{...reader,pool:dayReader},runtime:{pool,credential,assertCommissioned:commissioned,prearmAdmission:liveAdmission,liveAdmission,recordOutcomeOnce,pacingHeadroomSeconds,signal,...(requestImpl===undefined?{}:{requestImpl})}});
}
// Keep the proof signer and immutable publisher in their existing distinct
// protected role processes. Neither adapter receives paid/queue/witness
// credentials. The proof process returns signed wires to the existing
// private handoff; the publisher authenticates them again before INSERT.
// No signer key can be part of the publisher configuration.
const reviewArchiveFields=["policy","policySha256","authorityPublicKeyPem","authorityFingerprintSha256","proofReviewerPublicKeyPem","proofReviewerFingerprintSha256","forbiddenSignerFingerprints"];
const proofConfigFields=["sourceReadTrust","policy","policySha256","timingPolicyBytes","timingPolicySha256","authorityPublicKeyPem","authorityFingerprintSha256","proofSigningKey","proofReviewerFingerprintSha256","forbiddenSignerFingerprints","prospectiveConditionalReview","readReviewedSupplemental","reviewedSupplementalSources"];
const only=(x,keys)=>x&&typeof x==="object"&&!Array.isArray(x)&&Object.keys(x).every(k=>keys.includes(k));
const reviewRoleAliases=Object.freeze({candidate:Object.freeze(["SOURCE_READ"]),candidateSweep:Object.freeze(["SOURCE_READ"]),proof:Object.freeze(["DAY_READER","SOURCE_READ"]),publisher:Object.freeze(["DAY_READER","REVIEW_PUBLISHER"]),publisherBatch:Object.freeze(["DAY_READER","REVIEW_PUBLISHER"]),publisherReadback:Object.freeze(["DAY_READER"])});
export function bindProtectedPreReviewRole(ports,role,input,signal){
 need(Object.hasOwn(reviewRoleAliases,role)&&typeof signal?.aborted==="boolean"&&typeof ports?.get==="function"&&typeof ports.commission==="function"&&typeof ports.expectedLogin==="function","PRE_REVIEW_ROLE_SCOPE");
 if(role==="candidateSweep"){
  need(only(input,["sourceReadTrust","limit","assertCommissioned"])&&input.sourceReadTrust&&typeof input.assertCommissioned==="function","PRE_CANDIDATE_ROLE_CONFIG");
  return createProductionPrePermitCandidateSweep({pool:ports.get("SOURCE_READ"),sourceReadTrust:input.sourceReadTrust,limit:input.limit,assertCommissioned:combined(ports,reviewRoleAliases.candidateSweep,input.assertCommissioned),signal});
 }
 if(role==="candidate"){
  need(only(input,["sourceReadTrust","assertCommissioned"])&&input.sourceReadTrust&&typeof input.assertCommissioned==="function","PRE_CANDIDATE_ROLE_CONFIG");
  const pool=ports.get("SOURCE_READ"),sourceReadTrust=structuredClone(input.sourceReadTrust),assertCommissioned=combined(ports,reviewRoleAliases.candidate,input.assertCommissioned);
  return async x=>{
   need(only(x,["reference","limit","afterFlightInstanceId"])&&!signal.aborted,"PRE_CANDIDATE_ROLE_ADMISSION");
   return readProductionPrePermitCandidates({...x,pool,sourceReadTrust,assertCommissioned,signal});
  };
 }
 const common=["trust","archive","assertCommissioned"];
 need(only(input,role==="proof"?[...common,"scope","calendar","t24ReviewerPublicKeyPem","review","limit"]:["publisherBatch","publisherReadback"].includes(role)?[...common,"limit"]:common)&&only(input.archive,reviewArchiveFields)&&input.trust?.expectedReaderSessionLogin===ports.expectedLogin("DAY_READER")&&typeof input.trust?.expectedReaderSessionLogin==="string","PRE_REVIEW_ROLE_CONFIG");
 const names=reviewRoleAliases[role],assertCommissioned=combined(ports,names,input.assertCommissioned);
 if(role==="proof"){
  need(only(input.review,proofConfigFields),"PRE_REVIEW_PROOF_CONFIG");
  return createStoredProductionPreReviewSweep({readerPool:ports.get("DAY_READER"),sourcePool:ports.get("SOURCE_READ"),trust:input.trust,scope:input.scope,calendar:input.calendar,t24ReviewerPublicKeyPem:input.t24ReviewerPublicKeyPem,archive:input.archive,review:input.review,limit:input.limit,assertCommissioned,signal});
 }
 if(role==="publisherReadback")return createProductionPreReviewPublicationBatch({...input.archive,trust:input.trust,readerPool:ports.get("DAY_READER"),mode:"RECONCILE_ONLY",limit:input.limit,assertCommissioned,signal});
 need(typeof input.trust.expectedPublisherSessionLogin==="string"&&input.trust.expectedPublisherSessionLogin===ports.expectedLogin("REVIEW_PUBLISHER"),"PRE_REVIEW_PUBLISHER_LOGIN");
 if(role==="publisherBatch")return createProductionPreReviewPublicationBatch({...input.archive,trust:input.trust,readerPool:ports.get("DAY_READER"),writerPool:ports.get("REVIEW_PUBLISHER"),mode:"PUBLISH",limit:input.limit,assertCommissioned,signal});
 return createProductionPreReviewPublisher({...input.archive,trust:input.trust,readerPool:ports.get("DAY_READER"),writerPool:ports.get("REVIEW_PUBLISHER"),assertCommissioned,signal});
}
// Existing protected caller owns process lifetime and private IPC. A
// role-scoped environment projection means the other configured DSNs are
// never handed to its pool adapter. Caller must close at role shutdown.
export async function openRoleBoundPreReviewPort({plan,env,actualCodeSha,role,input,signal}){
 need(validated.has(plan)&&plan.reviewedCodeSha===actualCodeSha&&Object.hasOwn(reviewRoleAliases,role)&&env&&typeof env==="object","PRE_REVIEW_ROLE_PLAN");
 const projected={};
 for(const name of reviewRoleAliases[role]){
  const c=plan.roles[name];need(c,"PRE_REVIEW_ROLE_NOT_CONFIGURED");projected[c.databaseUrlEnv]=env[c.databaseUrlEnv];
 }
 const ports=createProtectedRuntimePorts({plan,env:projected,actualCodeSha});
 try{
  const run=bindProtectedPreReviewRole(ports,role,input,signal);
  return Object.freeze({run,close:ports.close});
 }catch(e){await ports.close();throw e}
}

// The existing authenticated scientific receiver owns the exact approval
// and chooses SETTLE or RECONCILE_ONLY from its durable attempt state.
// A readback process has no writer DSN; neither mode needs paid or source
// credentials. No new scheduler or signature/approval schema is introduced.
const bundleRoleAliases=Object.freeze({SETTLE:Object.freeze(["BUNDLE_READER","BUNDLE_WRITER"]),RECONCILE_ONLY:Object.freeze(["BUNDLE_READER"]),READ_FRAGMENTS:Object.freeze(["FRAGMENT_READER"]),AUDIT_RETAINED_RESEARCH:Object.freeze(["FRAGMENT_READER","BUNDLE_READER"]),PREPARE_RETAINED_CONDITIONAL_CANDIDATE:Object.freeze(["BUNDLE_READER"]),READ_POST_DRAFTS:Object.freeze(["SOURCE_READ"]),READ_ASSOCIATION_EVIDENCE:Object.freeze(["FRAGMENT_READER","SOURCE_READ"]),ISSUE_DETACHED_SETTLEMENT:Object.freeze(["FRAGMENT_READER","SOURCE_READ"]),PUBLISH_DETACHED_SETTLEMENT:Object.freeze(["DAY_READER","REVIEW_PUBLISHER"]),PUBLISH_DETACHED_POST_ROUTE:Object.freeze(["DAY_READER","REVIEW_PUBLISHER"]),ISSUE_DETACHED_PRE_ATTESTATION:Object.freeze(["DAY_READER","SOURCE_READ","POST_SCOPED"]),PUBLISH_DETACHED_PRE_ATTESTATION:Object.freeze(["DAY_READER","REVIEW_PUBLISHER"]),ISSUE_DETACHED_SETTLEMENT_SWEEP:Object.freeze(["DAY_READER","SOURCE_READ","FRAGMENT_READER"])});
// One derived inventory of existing restricted scientific-mode role
// combinations. It is an operator diagnostic ONLY: matching catalogs do
// not authenticate source rights, POST physical truth or scientific release.
// Reuse established issuer/publisher and bundle actor maps, not another
// privileged role, grant, scheduler or operator-maintained configuration.
export const protectedScientificRoleAliases=Object.freeze({
 PRE_REVIEW_PROOF:reviewRoleAliases.proof,
 PRE_REVIEW_PUBLISH:reviewRoleAliases.publisherBatch,
 PRE_ATTEST_ISSUE:bundleRoleAliases.ISSUE_DETACHED_PRE_ATTESTATION,
 PRE_ATTEST_PUBLISH:bundleRoleAliases.PUBLISH_DETACHED_PRE_ATTESTATION,
 POST_REVIEW_ISSUE:bundleRoleAliases.ISSUE_DETACHED_SETTLEMENT_SWEEP,
 POST_REVIEW_PUBLISH:bundleRoleAliases.PUBLISH_DETACHED_SETTLEMENT,
 POST_SETTLE:bundleRoleAliases.SETTLE,
 POST_RECONCILE:bundleRoleAliases.RECONCILE_ONLY,
 P7_JOINT_RETAINED_CANDIDATE:bundleRoleAliases.AUDIT_RETAINED_RESEARCH,
 RESEARCH_RETENTION_VERIFY:Object.freeze(["RESEARCH_EXPIRY_READER"]),
 RESEARCH_RETENTION_APPLY:Object.freeze(["RESEARCH_EXPIRY_READER","RESEARCH_EXPIRY_WRITER"])
});
// The existing protected owner pins the target policy and selected read
// scope once. A fragment-only QA invocation never requires an outcome
// reader, and the request cannot choose a different policy or add a role.
function retainedAuditRoles(input){
 need(only(input,["policy","assertCommissioned","conditionalPolicySha256","inventoryScope"])&&input.policy&&typeof input.assertCommissioned==="function"&&sha(input.conditionalPolicySha256)&&["FRAGMENTS_ONLY","BUNDLES_ONLY","JOINT"].includes(input.inventoryScope),"RESEARCH_INVENTORY_CONFIG");
 return input.inventoryScope==="FRAGMENTS_ONLY"?["FRAGMENT_READER"]:input.inventoryScope==="BUNDLES_ONLY"?["BUNDLE_READER"]:bundleRoleAliases.AUDIT_RETAINED_RESEARCH;
}
function retainedCandidateRoles(input){
 const joint=only(input,["policy","assertCommissioned","conditionalPolicySha256","inventoryScope"])&&input.inventoryScope==="JOINT";
 need((joint||only(input,["policy","assertCommissioned","conditionalPolicySha256"]))&&input.policy&&typeof input.assertCommissioned==="function"&&sha(input.conditionalPolicySha256),"RESEARCH_CANDIDATE_CONFIG");
 return joint?bundleRoleAliases.AUDIT_RETAINED_RESEARCH:bundleRoleAliases.PREPARE_RETAINED_CONDITIONAL_CANDIDATE;
}
export function bindProtectedConditionalBundleRole(ports,mode,input,signal){
 need(Object.hasOwn(bundleRoleAliases,mode)&&typeof signal?.aborted==="boolean"&&typeof ports?.get==="function"&&typeof ports.commission==="function","BUNDLE_ROLE_SCOPE");
 if(mode==="PREPARE_RETAINED_CONDITIONAL_CANDIDATE"){
  const names=retainedCandidateRoles(input),joint=names.includes("FRAGMENT_READER");
  const {policy,conditionalPolicySha256,assertCommissioned}=input;
  // A joint candidate needs an explicitly scoped independent identity
  // before either pool is selected. Legacy bundle-only callers are unchanged.
  need(!joint||typeof ports.expectedLogin==="function","RESEARCH_CANDIDATE_CONFIG");
  const expectedLogin=joint?ports.expectedLogin("FRAGMENT_READER"):undefined;
  need(!joint||typeof expectedLogin==="string"&&/^phase7_[a-z0-9_]{6,60}$/.test(expectedLogin)&&expectedLogin!==productionActors.FRAGMENT_READER.login,"RESEARCH_CANDIDATE_CONFIG");
  const reader=ports.get("BUNDLE_READER"),fragmentReader=joint?ports.get("FRAGMENT_READER"):undefined;
  need(!joint||fragmentReader!==reader,"RESEARCH_INVENTORY_ACTORS");
  const admit=joint?assertCommissioned:combined(ports,names,assertCommissioned);
  return async x=>{
   need(only(x,joint?["entries","references"]:["entries"])&&Array.isArray(x.entries)&&x.entries.length>0&&(!joint||Array.isArray(x.references)&&x.references.length>0)&&!signal.aborted,"BUNDLE_ROLE_ADMISSION");
   return prepareRetainedConditionalResearchCandidate({reader,fragmentReader,expectedLogin,references:x.references??[],policy,entries:x.entries,conditionalPolicySha256,assertCommissioned:admit,assertFragmentCommissioned:joint?()=>ports.commission(["FRAGMENT_READER"]):undefined,assertBundleCommissioned:joint?()=>ports.commission(["BUNDLE_READER"]):undefined,signal});
  };
 }
 if(mode==="AUDIT_RETAINED_RESEARCH"){
  const names=retainedAuditRoles(input),withFragments=names.includes("FRAGMENT_READER"),withBundles=names.includes("BUNDLE_READER");
  need(!withFragments||typeof ports.expectedLogin==="function","BUNDLE_ROLE_FRAGMENT_LOGIN");
  const fragmentReader=withFragments?ports.get("FRAGMENT_READER"):undefined,bundleReader=withBundles?ports.get("BUNDLE_READER"):undefined,expectedLogin=withFragments?ports.expectedLogin("FRAGMENT_READER"):undefined;
  need(!withFragments||!withBundles||fragmentReader!==bundleReader,"RESEARCH_INVENTORY_ACTORS");
  const {policy,conditionalPolicySha256,assertCommissioned}=input;
  // Keep common owner admission separate from each restricted reader catalog.
  // One unavailable reader must not veto the other independently valid QA.
  need(typeof assertCommissioned==="function","RESEARCH_INVENTORY_ADMISSION");
  const assertFragmentCommissioned=withFragments?()=>ports.commission(["FRAGMENT_READER"]):undefined;
  const assertBundleCommissioned=withBundles?()=>ports.commission(["BUNDLE_READER"]):undefined;
  return async x=>{
   need(only(x,["references","entries"])&&Array.isArray(x.references)&&Array.isArray(x.entries)&&(x.references.length>0)===withFragments&&(x.entries.length>0)===withBundles&&!signal.aborted,"BUNDLE_ROLE_ADMISSION");
   return auditRetainedResearch({fragmentReader,bundleReader,expectedLogin,policy,references:x.references,entries:x.entries,conditionalPolicySha256,assertCommissioned,assertFragmentCommissioned,assertBundleCommissioned,signal});
  };
 }
 if(mode==="ISSUE_DETACHED_PRE_ATTESTATION"){
  need(only(input,["trust","archiveTrust","scope","calendar","prospectiveTiming","archive","sourceReadTrust","policy","associationTrust","preSigningKey","assertCommissioned","limit","readReviewedSupplemental","reviewedSupplementalSources"])&&input.trust?.expectedReaderSessionLogin===ports.expectedLogin("DAY_READER")&&only(input.archive,reviewArchiveFields),"DETACHED_PRE_ATTESTATION_CONFIG");
  return createStoredProductionDetachedPreAttestationSweep({readerPool:ports.get("DAY_READER"),sourcePool:ports.get("SOURCE_READ"),scopedPool:ports.get("POST_SCOPED"),trust:input.trust,archiveTrust:input.archiveTrust,scope:input.scope,calendar:input.calendar,prospectiveTiming:input.prospectiveTiming,archive:input.archive,sourceReadTrust:input.sourceReadTrust,packetPolicy:input.policy,associationTrust:input.associationTrust,preSigningKey:input.preSigningKey,assertCommissioned:combined(ports,bundleRoleAliases[mode],input.assertCommissioned),signal,limit:input.limit,readReviewedSupplemental:input.readReviewedSupplemental,reviewedSupplementalSources:input.reviewedSupplementalSources});
 }
 if(mode==="ISSUE_DETACHED_SETTLEMENT_SWEEP"){
  need(only(input,["trust","policy","associationTrust","routeReferences","postSigningKey","assertCommissioned","limit"])&&input.trust?.expectedReaderSessionLogin===ports.expectedLogin("DAY_READER"),"DETACHED_POST_SWEEP_CONFIG");
  return createStoredProductionDetachedSettlementSweep({readerPool:ports.get("DAY_READER"),sourcePool:ports.get("SOURCE_READ"),fragmentReader:ports.get("FRAGMENT_READER"),fragmentReaderLogin:ports.expectedLogin("FRAGMENT_READER"),trust:input.trust,packetPolicy:input.policy,associationTrust:input.associationTrust,routeReferences:input.routeReferences,postSigningKey:input.postSigningKey,assertCommissioned:combined(ports,bundleRoleAliases[mode],input.assertCommissioned),signal,limit:input.limit});
 }
 if(mode==="PUBLISH_DETACHED_PRE_ATTESTATION"||mode==="PUBLISH_DETACHED_SETTLEMENT"){
  need(only(input,["trust","policy","associationTrust","assertCommissioned"])&&input.policy&&input.associationTrust&&input.trust?.expectedReaderSessionLogin===ports.expectedLogin("DAY_READER")&&input.trust?.expectedPublisherSessionLogin===ports.expectedLogin("REVIEW_PUBLISHER"),"DETACHED_SETTLEMENT_PUBLISHER_CONFIG");
  return (mode==="PUBLISH_DETACHED_PRE_ATTESTATION"?createProductionDetachedPreAttestationPublisher:createProductionDetachedSettlementPublisher)({trust:input.trust,packetPolicy:input.policy,associationTrust:input.associationTrust,readerPool:ports.get("DAY_READER"),writerPool:ports.get("REVIEW_PUBLISHER"),assertCommissioned:combined(ports,bundleRoleAliases[mode],input.assertCommissioned),signal});
 }
 if(mode==="PUBLISH_DETACHED_POST_ROUTE"){
  need(only(input,["trust","references","assertCommissioned"])&&Array.isArray(input.references)&&input.references.length>=1&&input.references.length<=384&&
   typeof input.assertCommissioned==="function"&&typeof ports.expectedLogin==="function"&&
   input.trust?.expectedReaderSessionLogin===ports.expectedLogin("DAY_READER")&&
   input.trust?.expectedPublisherSessionLogin===ports.expectedLogin("REVIEW_PUBLISHER"),"DETACHED_POST_ROUTE_PUBLISHER_CONFIG");
  return createProductionDetachedPostRoutePublisher({trust:input.trust,references:input.references,
   readerPool:ports.get("DAY_READER"),writerPool:ports.get("REVIEW_PUBLISHER"),
   assertCommissioned:combined(ports,bundleRoleAliases[mode],input.assertCommissioned),signal});
 }
 if(mode==="ISSUE_DETACHED_SETTLEMENT"){
  need(only(input,["routeTrust","policy","associationTrust","postSigningKey","assertCommissioned"])&&input.policy&&input.routeTrust&&input.associationTrust&&input.postSigningKey,"DETACHED_SETTLEMENT_ISSUER_CONFIG");
  const read=bindProtectedConditionalBundleRole(ports,"READ_ASSOCIATION_EVIDENCE",{routeTrust:input.routeTrust,policy:input.policy,assertCommissioned:input.assertCommissioned},signal);
  const authority=createDetachedSettlementAuthority({...input.associationTrust,packetPolicy:input.policy});
  return async x=>{
   need(only(x,["input","entries"])&&Array.isArray(x.entries)&&x.entries.length>=1&&x.entries.length<=96,"DETACHED_SETTLEMENT_ISSUER_INPUT");
   const entries=x.entries.map(e=>structuredClone(e)),evidence=await read({input:x.input,entries:entries.map(({reference,member})=>({reference,member}))});
   const wires=[];
   for(const e of entries){
    if(signal.aborted)break;
    try{const issued=authority.issue({evidence,reference:e.reference,preWire:e.preWire,postSigningKey:input.postSigningKey});wires.push({reference:issued.privateReference,wire:issued.privateWire})}catch{/* Independent signed association missing or held. */}
   }
   const out={status:"DETACHED_SETTLEMENT_REVIEW_BATCH_NO_GO",selected:entries.length,issued:wires.length,providerCalls:0,databaseWrites:0,physicalGateOutVerified:false};
   Object.defineProperty(out,"privateWires",{value:Object.freeze(wires),enumerable:false});return Object.freeze(out);
  };
 }
 need(only(input,mode==="READ_ASSOCIATION_EVIDENCE"?["routeTrust","policy","assertCommissioned"]:mode==="READ_POST_DRAFTS"?["routeTrust","assertCommissioned"]:mode==="SETTLE"?["policy","assertCommissioned","liveAdmission"]:["policy","assertCommissioned"])&&(mode==="READ_POST_DRAFTS"?input.routeTrust&&typeof input.routeTrust==="object":mode==="READ_ASSOCIATION_EVIDENCE"?input.policy&&input.routeTrust&&typeof input.routeTrust==="object":input.policy)&&typeof input.assertCommissioned==="function"&&(mode!=="SETTLE"||typeof input.liveAdmission==="function"),"BUNDLE_ROLE_CONFIG");
 const names=bundleRoleAliases[mode],admit=combined(ports,names,input.assertCommissioned),policy=input.policy;
 if(mode==="READ_ASSOCIATION_EVIDENCE"){
  need(typeof ports.expectedLogin==="function","BUNDLE_ROLE_FRAGMENT_LOGIN");
  const reader=ports.get("FRAGMENT_READER"),sourcePool=ports.get("SOURCE_READ"),expectedLogin=ports.expectedLogin("FRAGMENT_READER"),trust=structuredClone(input.routeTrust);
  need(reader!==sourcePool,"BUNDLE_ROLE_ASSOCIATION_ACTORS");
  return async x=>{
   need(only(x,["input","entries"])&&x.input&&Array.isArray(x.entries)&&!signal.aborted,"BUNDLE_ROLE_ADMISSION");
   const route=structuredClone(x.input);
   return readDetachedAssociationEvidence({reader,expectedLogin,policy,entries:x.entries,assertCommissioned:admit,signal,readPostDrafts:members=>reconcileProductionDetachedPostCapture({input:route,trust,sourcePool,draftMembers:members,assertCommissioned:admit,signal})});
  };
 }
 if(mode==="READ_POST_DRAFTS"){
  // The protected receiver supplies existing independent route trust once.
  // A request cannot substitute its own reviewer or acquire/write actor.
  const sourcePool=ports.get("SOURCE_READ"),trust=structuredClone(input.routeTrust);
  return async x=>{
   need(only(x,["input","members"])&&x.input&&Array.isArray(x.members)&&!signal.aborted,"BUNDLE_ROLE_ADMISSION");
   return reconcileProductionDetachedPostCapture({input:x.input,trust,sourcePool,draftMembers:x.members,assertCommissioned:admit,signal});
  };
 }
 if(mode==="READ_FRAGMENTS"){
  need(typeof ports.expectedLogin==="function","BUNDLE_ROLE_FRAGMENT_LOGIN");
  const reader=ports.get("FRAGMENT_READER"),expectedLogin=ports.expectedLogin("FRAGMENT_READER");
  return async x=>{
   need(only(x,["references"])&&!signal.aborted,"BUNDLE_ROLE_ADMISSION");
   return readRetainedCanonicalPreBatch({reader,expectedLogin,policy,references:x.references,assertCommissioned:admit,signal});
  };
 }
 const reader=ports.get("BUNDLE_READER");
 if(mode==="RECONCILE_ONLY")return async x=>{
  need(only(x,["bundle","approvalSha256"])&&!signal.aborted&&await admit()===true&&!signal.aborted,"BUNDLE_ROLE_ADMISSION");
  return reconcileCanonicalConditionalBundle({reader,policy,...x});
 };
 const writer=ports.get("BUNDLE_WRITER"),authorize=combined(ports,names,input.liveAdmission);
 return async x=>{
  need(only(x,["bundle","approvalSha256","reviewedAtUtc","authorityExpiresAtUtc"])&&!signal.aborted&&await admit()===true&&!signal.aborted,"BUNDLE_ROLE_ADMISSION");
  return settleCanonicalConditionalBundle({writer,reader,policy,...x,signal,liveAdmission:async scope=>await admit()===true&&await authorize(scope)===true});
 };
}
export async function openRoleBoundConditionalBundlePort({plan,env,actualCodeSha,mode,input,signal}){
 need(validated.has(plan)&&plan.reviewedCodeSha===actualCodeSha&&Object.hasOwn(bundleRoleAliases,mode)&&env&&typeof env==="object","BUNDLE_ROLE_PLAN");
 if(mode==="ISSUE_DETACHED_PRE_ATTESTATION"&&input?.archiveTrust!==undefined)need(input.archiveTrust.reviewedCodeSha===actualCodeSha&&env.V39_P5_POST_APPROVED_CODE_SHA===actualCodeSha&&env.P6_PRIVATE_POST_STORED_REVIEW_APPROVED==="1"&&env.P6_PHASE7_PRIVATE_REVIEW_TRANSPORT_APPROVED==="1","DETACHED_PRE_ARCHIVE_EXECUTABLE_APPROVAL");
 const projected={};
 const selected=mode==="AUDIT_RETAINED_RESEARCH"?retainedAuditRoles(input):mode==="PREPARE_RETAINED_CONDITIONAL_CANDIDATE"?retainedCandidateRoles(input):bundleRoleAliases[mode];
 for(const name of selected){const c=plan.roles[name];need(c,"BUNDLE_ROLE_NOT_CONFIGURED");projected[c.databaseUrlEnv]=env[c.databaseUrlEnv];}
 const ports=createProtectedRuntimePorts({plan,env:projected,actualCodeSha});
 try{return Object.freeze({run:bindProtectedConditionalBundleRole(ports,mode,input,signal),close:ports.close})}catch(e){await ports.close();throw e}
}

// Bind existing independently authenticated scientific configs to actual
// role-separated pools. Each lane is isolated on missing configuration;
// no booleans replace the existing owner/admission callbacks.

// One bounded proof handoff per existing supervisor wake. The independently
// reviewed signer yields opaque wires; the existing restricted V0106 writer
// alone inserts them. No new scheduler, queue, signature or paid request.
export function createProtectedPreReviewPublicationTick({issue,publish,signal,limit}){
 need(typeof issue==="function"&&typeof publish==="function"&&typeof signal?.aborted==="boolean"&&Number.isSafeInteger(limit)&&limit>=1&&limit<=96,"PRE_REVIEW_WAKE_SCOPE");
 let running=false;
 return async()=>{
  need(!running,"PRE_REVIEW_WAKE_OVERLAP");running=true;
  const base={selected:0,issued:0,published:0,insertAttempts:0,unverified:0,rejected:0,providerCalls:0,scientificPreVerified:false};
  const finish=status=>Object.freeze({status,...base});
  try{
   if(signal.aborted)return finish("PRE_REVIEW_WAKE_STOPPED");
   let rawReview,review;
   try{rawReview=await issue();review=snapshotWorkerReceipt(rawReview)}catch{return finish("PRE_REVIEW_ISSUER_UNAVAILABLE")}
   if(!review||!Number.isSafeInteger(review.issued)||review.issued<0||review.issued>limit||!Number.isSafeInteger(review.selected)||review.selected<review.issued||review.selected>limit)return finish("PRE_REVIEW_ISSUER_UNVERIFIED");
   base.selected=review.selected;base.issued=review.issued;
   // Issuer-selected members without a signed proof remain unverified even
   // if an inconsistent issuer omits its missing-peer counter. A successfully
   // published subset cannot masquerade as the whole reviewed PRE roster.
   base.unverified=Math.max(review.selected-review.issued,
    Number.isSafeInteger(review.unverified)&&review.unverified>=0?review.unverified:0);
   base.rejected=Number.isSafeInteger(review.rejected)&&review.rejected>=0?review.rejected:0;
   if(signal.aborted)return finish("PRE_REVIEW_WAKE_STOPPED");
   // Zero newly signed proofs is not an empty due page when the issuer
   // rejected/unverified selected peers. Preserve the observed counters;
   // do not claim publication or open the restricted publisher.
   if(!review.issued)return finish(review.status==="NO_DUE_WORK"&&base.selected===0&&base.unverified===0&&base.rejected===0?"NO_DUE_WORK":review.status==="PRE_REVIEW_SWEEP_COMPLETE"&&base.unverified===0&&base.rejected===0?"PRE_REVIEW_NO_NEW_PROOFS":"PRE_REVIEW_ISSUER_HOLD");
   // Non-enumerable privateProofs cannot leak through the sanitized report.
   // Snapshot the signer's private handoff once. An array iterator, hole,
   // getter or replaced wire must not change the approved proof after review.
   // The separately restricted publisher still authenticates exact bytes.
   let messages=null;
   try{
    const slot=Object.getOwnPropertyDescriptor(rawReview,"privateProofs");
    const wires=slot?.enumerable===false&&Object.hasOwn(slot,"value")?slot.value:null;
    if(Array.isArray(wires)&&Object.getPrototypeOf(wires)===Array.prototype&&
       Object.getOwnPropertyDescriptor(wires,"length")?.value===review.issued){
     const captured=[];
     for(let i=0;i<review.issued;i++){
      const entry=Object.getOwnPropertyDescriptor(wires,String(i));
      if(!entry?.enumerable||!Object.hasOwn(entry,"value"))throw Error("PRE_PROOF_SLOT");
      const item=entry.value;
      if(!item||typeof item!=="object"||![Object.prototype,null].includes(Object.getPrototypeOf(item)))
       throw Error("PRE_PROOF_ENTRY");
      const d=Object.getOwnPropertyDescriptors(item);
      if(!["kind","permit","wire"].every(k=>d[k]?.enumerable&&Object.hasOwn(d[k],"value"))||
         d.kind.value!=="PRE_PROOF"||!d.permit.value||!d.wire.value)
       throw Error("PRE_PROOF_FIELDS");
      captured.push(Object.freeze({mode:"PUBLISH",kind:"PRE_PROOF",permit:d.permit.value,wire:d.wire.value}));
     }
     messages=captured;
    }
   }catch{/* uncertain private issuer shape: never call the publisher */}
   if(!messages)return finish("PRE_REVIEW_PRIVATE_PROOF_MISMATCH_NO_REPLAY");
   if(signal.aborted)return finish("PRE_REVIEW_WAKE_STOPPED");
   let published;
   try{published=snapshotWorkerReceipt(await publish(messages))}catch{return finish("PRE_REVIEW_PUBLICATION_UNVERIFIED_NO_REPLAY")}
   if(!published||!Number.isSafeInteger(published.verified)||published.verified<0||published.verified>review.issued||!Number.isSafeInteger(published.insertAttempts)||published.insertAttempts<0||published.insertAttempts>review.issued)return finish("PRE_REVIEW_PUBLICATION_UNVERIFIED_NO_REPLAY");
   base.published=published.verified;base.insertAttempts=published.insertAttempts;
   base.unverified+=Math.max(review.issued-published.verified,Number.isSafeInteger(published.unverified)&&published.unverified>=0?published.unverified:0);
   base.rejected+=Number.isSafeInteger(published.rejected)&&published.rejected>=0?published.rejected:0;
   // The restricted batch knows which exact wire needs reconciliation.
   // Preserve that classification across the supervisor boundary; do not
   // let a verified sibling or cancellation hide an ambiguous publication.
   if(published.outcomes!==undefined)base.outcomes=published.outcomes;
   const unknown=Object.entries(published.outcomes??{}).some(([status,n])=>
    n>0&&status.endsWith("_NO_REPLAY")&&status!=="PRE_REVIEW_EXACT_READBACK_NO_REPLAY");
   const publisherUnverified=Number.isSafeInteger(published.unverified)&&published.unverified>0;
   if(unknown||(publisherUnverified&&base.insertAttempts>0))
    return finish("PRE_REVIEW_PUBLICATION_UNVERIFIED_NO_REPLAY");
   const allVerified=published.status==="PRE_REVIEW_PUBLICATION_BATCH_COMPLETE"&&base.published===base.issued&&base.unverified===0&&base.rejected===0&&review.status==="PRE_REVIEW_SWEEP_COMPLETE";
   return finish(signal.aborted&&!base.published&&!base.unverified&&!base.rejected&&!base.insertAttempts?"PRE_REVIEW_WAKE_STOPPED":allVerified?"PRE_REVIEW_PROOFS_PUBLISHED_VERIFIED":"PRE_REVIEW_PUBLICATION_PARTIAL");
  }finally{running=false}
 };
}

// Snapshot the selected capabilities, not the underlying signed policy
// or live admission callbacks. Both the native host and direct role binder
// use this same plain-own-data boundary. A later change to the caller's
// top-level selection (or nested retention lane map) cannot add a lane.
const collectorInputs=["source","prepare","pre","preReview","preAttestation","post","postRecovery","postReview","postSettlement","retention","weather","adsb"];
function ownLaneSelection(value,allowed){
 if(!value||typeof value!=="object"||Array.isArray(value))return null;
 const proto=Object.getPrototypeOf(value);
 if(proto!==Object.prototype&&proto!==null)return null;
 const descriptors=Object.getOwnPropertyDescriptors(value),keys=Reflect.ownKeys(descriptors);
 const snapshot=Object.create(null);
 for(const key of keys){
  const d=descriptors[key];
  if(typeof key!=="string"||!allowed.includes(key)||!d.enumerable||!("value" in d))return null;
  snapshot[key]=d.value;
 }
 return snapshot;
}
export function snapshotProtectedCollectorInputs(inputs){
 const selected=ownLaneSelection(inputs,collectorInputs);
 if(!selected)return null;
 if(selected.retention!==undefined&&selected.retention!==null){
  const retention=ownLaneSelection(selected.retention,["primary","private","research"]);
  if(!retention)return null;
  selected.retention=Object.freeze(retention);
 }
 return Object.freeze(selected);
}
// Scoped POST producer-to-consumer contract: no second issuer, reader or
// database is created. This is used only when both detached review and
// settlement have explicitly been selected for one protected owner wake.
// Standalone witnessed settlement is independent and retains its legacy
// owner-supplied signed-bundle path.
export function matchesProtectedDetachedPostReviewSettlement(review,settlement){
 try{
  const issue=review?.issue,archive=settlement?.settlementArchive;
  if(!issue||!archive||!["SETTLE","RECONCILE_ONLY"].includes(settlement.mode)||
   !issue.policy||!settlement.policy||!issue.associationTrust||
   !archive.associationTrust||!issue.trust||!archive.trust)return false;
  // Exact scope equality, not independently chosen matching-looking strings.
  for(const key of ["reviewedCodeSha","manifestSha256","rightsSha256",
   "expectedReaderSessionLogin"]){
   if(typeof issue.trust[key]!=="string"||!issue.trust[key]||
      issue.trust[key]!==archive.trust[key])return false;
  }
  return isDeepStrictEqual(issue.policy,settlement.policy)&&
   isDeepStrictEqual(issue.associationTrust,archive.associationTrust);
 }catch{return false}
}

export function bindProtectedCollectorInputs(ports,inputs){
 inputs=snapshotProtectedCollectorInputs(inputs);
 need(ports&&typeof ports.get==="function"&&typeof ports.commission==="function"&&inputs,"BIND_INPUT");
 const out={},held=[];
 const bind=(name,make)=>{try{out[name]=make()}catch{held.push(name)}};
 if(inputs.source)bind("source",()=>{
  const x=inputs.source,names=protectedLaneRoleAliases.SOURCE;
  return {...x,readerPool:ports.get("DAY_READER"),sourcePool:ports.get("SOURCE_WRITE"),runtime:{...x.runtime,assertCommissioned:combined(ports,names,x.runtime.assertCommissioned)},outcomeSink:{writerPool:ports.get("SOURCE_WRITE"),readerPool:ports.get("HTTP_RECEIPT_READER"),assertCommissioned:combined(ports,names,x.runtime.assertCommissioned)}};
 });
 // Optional witness configuration is independently scoped for each lane.
 // It cannot replace an enrollment or later-PRE actor or their authority.
 const witnessFor=x=>{
  const unavailable={witnessPool:undefined,assertWitnessCommissioned:undefined};
  if(x.t24ReviewerPublicKeyPem===undefined||!ports.has("WITNESS"))return unavailable;
  try{return {witnessPool:ports.get("WITNESS"),assertWitnessCommissioned:combined(ports,["WITNESS"],x.assertWitnessCommissioned)}}catch{return unavailable}
 };
 if(inputs.prepare)bind("prepare",()=>{
  const x=inputs.prepare;
  return {...x,...witnessFor(x),readerPool:ports.get("DAY_READER"),preparePool:ports.get("PREPARE"),prePool:undefined,sourcePool:undefined,fragmentReader:undefined,assertEnrollmentCommissioned:combined(ports,protectedLaneRoleAliases.PREPARE,x.assertEnrollmentCommissioned)};
 });
 if(inputs.pre)bind("pre",()=>{
  const x=inputs.pre,names=protectedLaneRoleAliases.PRE;
  // The protected runtime uses the existing actual proof archive. Inline
  // signed proofs still work without it; unconfigured detached proof is
  // a member-local hold, never a reason to disable unrelated PRE.
  return {...x,...witnessFor(x),readerPool:ports.get("DAY_READER"),preparePool:undefined,prePool:ports.get("PRE_WRITER"),sourcePool:ports.get("SOURCE_READ"),fragmentReader:ports.get("FRAGMENT_READER"),fragmentReaderLogin:ports.expectedLogin("FRAGMENT_READER"),assertPreCommissioned:combined(ports,names,x.assertPreCommissioned)};
 });

 // Optional role-bound PRE review uses the SAME supervisor and the existing
 // two independently restricted actors, not a new paid or witness gate.
 for(const [key,lane] of [["weather","WEATHER"],["adsb","ADS_B"]])if(inputs[key])bind(key,()=>{
  const x=inputs[key];
  // The legacy producer closure owns its already-reviewed source-specific
  // validation/rights. UV022 accepts no embedded credential or extra capability.
  need(only(x,["intervalMs","createTick"])&&Number.isSafeInteger(x.intervalMs)&&x.intervalMs>=1&&
   x.intervalMs<=2147483647&&typeof x.createTick==="function","OPTIONAL_ENRICHMENT_CONFIG");
  return Object.freeze({intervalMs:x.intervalMs,createTick:x.createTick});
 });
 if(inputs.preReview)bind("preReview",()=>{
  const x=inputs.preReview,p=x.proof,u=x.publication;
  need(only(x,["proof","publication","intervalMs"])&&Number.isSafeInteger(x.intervalMs)&&x.intervalMs>0&&x.intervalMs<=2147483647&&p&&u&&p.limit===u.limit&&Number.isSafeInteger(p.limit)&&p.limit>=1&&p.limit<=96,"PRE_REVIEW_WAKE_CONFIG");
  for(const k of ["reviewedCodeSha","manifestSha256","rightsSha256","expectedReaderSessionLogin"])need(typeof p.trust?.[k]==="string"&&p.trust[k]===u.trust?.[k],"PRE_REVIEW_HANDOFF_TRUST");
  for(const k of ["policySha256","authorityFingerprintSha256","proofReviewerFingerprintSha256"])need(typeof p.archive?.[k]==="string"&&p.archive[k]===u.archive?.[k],"PRE_REVIEW_HANDOFF_POLICY");
  return {intervalMs:x.intervalMs,createTick:signal=>{
   const issue=bindProtectedPreReviewRole(ports,"proof",p,signal);
   const publish=bindProtectedPreReviewRole(ports,"publisherBatch",u,signal);
   return createProtectedPreReviewPublicationTick({issue,publish,signal,limit:p.limit});
  }};
 });
 // Scoped optional scientific review: the protected signer is bound to
 // SOURCE/fragment readers; the distinct immutable publisher is bound
 // only to DAY_READER + REVIEW_PUBLISHER. Signing secrets never enter
 // the publication adapter or any operator report.
 for(const [name,kind,issuerMode,publisherMode] of [
  ["preAttestation","PRE_ATTESTATION","ISSUE_DETACHED_PRE_ATTESTATION","PUBLISH_DETACHED_PRE_ATTESTATION"],
  ["postReview","POST_REVIEW","ISSUE_DETACHED_SETTLEMENT_SWEEP","PUBLISH_DETACHED_SETTLEMENT"]
 ]){
  if(!inputs[name])continue;
  bind(name,()=>{
   const x=inputs[name],p=x.issue,u=x.publication;
   need(only(x,["issue","publication","intervalMs"])&&Number.isSafeInteger(x.intervalMs)&&x.intervalMs>=1&&x.intervalMs<=2147483647&&p&&u&&
    Number.isSafeInteger(p.limit)&&p.limit>=1&&p.limit<=96&&
    typeof p.assertCommissioned==="function"&&typeof u.assertCommissioned==="function"&&
    only(u,["trust","policy","associationTrust","assertCommissioned"])&&
    isDeepStrictEqual(p.policy,u.policy)&&isDeepStrictEqual(p.associationTrust,u.associationTrust),
    "DETACHED_SIGNED_REVIEW_CONFIG");
   for(const k of ["reviewedCodeSha","manifestSha256","rightsSha256","expectedReaderSessionLogin"]){
    need(typeof p.trust?.[k]==="string"&&p.trust[k]===u.trust?.[k],"DETACHED_SIGNED_REVIEW_TRUST");
   }
   need(typeof ports.expectedLogin==="function"&&p.trust.expectedReaderSessionLogin===ports.expectedLogin("DAY_READER")&&
    u.trust.expectedPublisherSessionLogin===ports.expectedLogin("REVIEW_PUBLISHER"),"DETACHED_SIGNED_REVIEW_LOGINS");
   return {intervalMs:x.intervalMs,createTick:signal=>
    createProtectedSignedReviewTick({kind,limit:p.limit,signal,
     issue:bindProtectedConditionalBundleRole(ports,issuerMode,p,signal),
     publish:bindProtectedConditionalBundleRole(ports,publisherMode,u,signal)})};
  });
 }
 if(inputs.post)bind("post",()=>{
  const x=inputs.post,names=protectedLaneRoleAliases.POST_ACQUIRE;
  // Protected production must use actual stored review transport. Do not
  // accept an arbitrary fallback route-reader callback if archive is absent.
  need(x.routeArchive&&typeof x.routeArchive==="object","POST_ROUTE_ARCHIVE_REQUIRED");
  // DAY_READER is already part of the frozen, reviewed POST role set.
  return {...x,readReviewedRoutes:undefined,consumeVerifiedCapture:undefined,routeArchive:{...x.routeArchive,pool:ports.get("DAY_READER")},sourcePool:ports.get("SOURCE_WRITE"),reviewPool:ports.get("POST_REVIEW"),reservePool:ports.get("POST_RESERVE"),assertCommissioned:combined(ports,names,x.assertCommissioned),outcomeSink:{writerPool:ports.get("POST_RESERVE"),readerPool:ports.get("HTTP_RECEIPT_READER"),assertCommissioned:combined(ports,names,x.assertCommissioned)}};
 });
 // Existing read-only actor and archive; no paid credential or settlement
 // writer is required. Caller must explicitly supply independent read scope.
 if(inputs.postRecovery)bind("postRecovery",()=>{
  const x=inputs.postRecovery,names=protectedLaneRoleAliases.POST_RECOVER;
  // I282/T279: the original protected owner alone supplies the reviewed
  // V0106 trust and exact reference pins. Do not allow a second reader
  // callback to shadow that archive or share paid/signer capabilities.
  const d=Object.getOwnPropertyDescriptor(x,"routeArchive"),archive=
   d?.enumerable&&Object.hasOwn(d,"value")?d.value:null;
  need(archive&&typeof archive==="object"&&!Array.isArray(archive)&&
   Object.getPrototypeOf(archive)===Object.prototype&&
   !Object.hasOwn(x,"readReviewedRoutes"),"POST_ROUTE_ARCHIVE_REQUIRED");
  const v=Object.getOwnPropertyDescriptors(archive);
  need(Reflect.ownKeys(v).length===2&&
   ["trust","references"].every(k=>v[k]?.enumerable&&Object.hasOwn(v[k],"value"))&&
   typeof ports.expectedLogin==="function"&&
   v.trust.value?.expectedReaderSessionLogin===ports.expectedLogin("DAY_READER"),
   "POST_ROUTE_ARCHIVE_SCOPE");
  // Compile once, retaining the original bounded cursor and authentic
  // signed-wire checks; pass the same reader to the I281 runtime adapter.
  const readReviewedRoutes=createProductionDetachedPostRouteReader({
   trust:v.trust.value,references:v.references.value,
   pool:ports.get("DAY_READER"),mode:"RECOVER"
  });
  return {intervalMs:x.intervalMs,limit:x.limit,readReviewedRoutes,
   sourcePool:ports.get("SOURCE_READ"),assertCommissioned:combined(ports,names,x.assertCommissioned)};
 });

 if(inputs.postSettlement)bind("postSettlement",()=>{
  const x=inputs.postSettlement;
  // Signed POST review publication and the receiving Packet B settlement
  // share the original detached archive. An unreviewed callback cannot
  // silently bypass the signed publisher/reader/one-use marker when these
  // two roles are coordinated in one wake. A solo witnessed settlement
  // remains independently eligible under its existing exact owner.
  if(inputs.postReview!==undefined)
   need(matchesProtectedDetachedPostReviewSettlement(inputs.postReview,x),
    "DETACHED_POST_REVIEW_SETTLEMENT_SCOPE");
  if(x.settlementArchive!==undefined){
   need(["SETTLE","RECONCILE_ONLY"].includes(x.mode)&&only(x,x.mode==="SETTLE"?["mode","policy","settlementArchive","assertCommissioned","liveAdmission","intervalMs","limit"]:["mode","policy","settlementArchive","assertCommissioned","intervalMs","limit"])&&only(x.settlementArchive,["trust","associationTrust"])&&x.settlementArchive.trust?.expectedReaderSessionLogin===ports.expectedLogin("DAY_READER"),"DETACHED_SETTLEMENT_RECEIVER_CONFIG");
   const writing=x.mode==="SETTLE",names=[...bundleRoleAliases[x.mode],"DAY_READER","FRAGMENT_READER",...(writing?["REVIEW_PUBLISHER"]:[])],assertCommissioned=combined(ports,names,x.assertCommissioned);
   if(writing)need(x.settlementArchive.trust.expectedPublisherSessionLogin===ports.expectedLogin("REVIEW_PUBLISHER"),"DETACHED_SETTLEMENT_PUBLISHER_LOGIN");
   const liveAdmission=writing?combined(ports,names,x.liveAdmission):undefined;
   const config={...x.settlementArchive,packetPolicy:x.policy,pool:ports.get("DAY_READER"),fragmentReader:ports.get("FRAGMENT_READER"),fragmentReaderLogin:ports.expectedLogin("FRAGMENT_READER"),assertCommissioned,mode:x.mode,...(writing?{writerPool:ports.get("REVIEW_PUBLISHER"),authorizeAttempt:liveAdmission}:{})};
   let selector,sessionSignal;
   const readReviewedBundles=args=>{if(!selector){sessionSignal=args.signal;selector=createProductionDetachedSettlementSelector({...config,signal:sessionSignal})}need(args.signal===sessionSignal,"DETACHED_SETTLEMENT_SESSION");return selector(args)};
   const claimSelectedBundle=(entry,signal)=>{need(selector&&signal===sessionSignal,"DETACHED_SETTLEMENT_SESSION");return selector.claimOnce(entry,signal)};
   return {mode:x.mode,policy:x.policy,readReviewedBundles,intervalMs:x.intervalMs,limit:x.limit,reader:ports.get("BUNDLE_READER"),assertCommissioned,...(writing?{writer:ports.get("BUNDLE_WRITER"),liveAdmission,claimSelectedBundle}:{})};
  }
  const names=x.mode==="SETTLE"?bundleRoleAliases.SETTLE:bundleRoleAliases.RECONCILE_ONLY;
  need(["SETTLE","RECONCILE_ONLY"].includes(x.mode)&&only(x,x.mode==="SETTLE"?["mode","policy","readReviewedBundles","assertCommissioned","liveAdmission","intervalMs","limit"]:["mode","policy","readReviewedBundles","assertCommissioned","intervalMs","limit"])&&typeof x.readReviewedBundles==="function","SETTLEMENT_RECEIVER_CONFIG");
  return {...x,reader:ports.get("BUNDLE_READER"),assertCommissioned:combined(ports,names,x.assertCommissioned),...(x.mode==="SETTLE"?{writer:ports.get("BUNDLE_WRITER"),liveAdmission:combined(ports,names,x.liveAdmission)}:{})};
 });
 const retention={};
 for(const [key,prefix] of [["primary","PRIMARY"],["private","PRIVATE"]])if(inputs.retention?.[key]){
  try{const x=inputs.retention[key],names=protectedLaneRoleAliases[key==="primary"?"PRIMARY_RETENTION":"PRIVATE_RETENTION"];retention[key]={...x,writer:ports.get(names[0]),reader:ports.get(names[1]),assertCommissioned:combined(ports,names,x.assertCommissioned)}}catch{held.push(key+"_retention")}
 }
 // Research expiry does not borrow primary/private credentials: distinct
 // exact-SQL-catalog-checked Phase 7 roles are mandatory for each mode.
 if(inputs.retention&&Object.hasOwn(inputs.retention,"research")&&inputs.retention.research!==undefined){
  try{
   const x=inputs.retention.research,writing=x?.mode==="APPLY_DUE_ONLY";
   need(only(x,["mode","intervalMs","limit","maxBatches","maxDurationMs","assertCommissioned"])&&
    ["VERIFY_ONLY","APPLY_DUE_ONLY"].includes(x.mode)&&typeof x.assertCommissioned==="function",
    "RESEARCH_EXPIRY_SCOPE");
   const names=["RESEARCH_EXPIRY_READER",...(writing?["RESEARCH_EXPIRY_WRITER"]:[])];
   retention.research={...x,reader:ports.get("RESEARCH_EXPIRY_READER"),
    ...(writing?{writer:ports.get("RESEARCH_EXPIRY_WRITER")}:{}),
    assertCommissioned:combined(ports,names,x.assertCommissioned)};
  }catch{held.push("research_retention")}
 }
 if(Object.keys(retention).length)out.retention=retention;
 return Object.freeze({configuration:Object.freeze(out),held:Object.freeze(held),releaseReady:false});
}
// A separately admitted lane may stop cleanly while a requested protected
// role was refused before assembly. Preserve incident/abort statuses, but
// never upgrade that partial session to a clean whole-runtime verdict.
export function protectedRoleBoundSessionStatus(status,blockingHeld){
 return blockingHeld&&status==="RUNTIME_SESSION_STOPPED"?
  "RUNTIME_SESSION_STOPPED_WITH_CONFIGURATION_HOLD":
  blockingHeld&&status==="NO_CONFIGURED_LANES"?
  "RUNTIME_CONFIGURATION_HELD_NO_ACTIVE_LANES":status;
}
export async function runRoleBoundProductionCollector({plan,env,actualCodeSha,inputs,signal,sessionDeadlineMs,report,wait}){
 const ports=createProtectedRuntimePorts({plan,env,actualCodeSha});
 try{
  const bound=bindProtectedCollectorInputs(ports,inputs);
  const result=await runProductionCollector({configuration:bound.configuration,signal,sessionDeadlineMs,report,wait});
  // A missing protected role is not a successful no-work session. The
  // independently bound lanes retain their original results; this only
  // prevents a false clean aggregate when a requested role was refused.
  // A withheld optional NOAA/ADS-B connector remains a lane-local
  // configuration hold, not a veto on an independently running PRE, SOURCE
  // or retention lane. Required signer/reader/retention roles still hold.
  const blockingHeld=bound.held.some(n=>configurationHoldBlocks(n,result.lanes));
  const status=protectedRoleBoundSessionStatus(result.status,blockingHeld);
  // An unavailable protected role must be visible in per-lane readiness,
  // including an independently requested research-retention contract.
  const heldLane={source:"SOURCE",prepare:"PREPARE",pre:"PRE",preReview:"PRE_REVIEW",preAttestation:"PRE_ATTEST",postReview:"POST_REVIEW",post:"POST_ACQUIRE",postRecovery:"POST_RECOVER",postSettlement:"POST_SETTLE",weather:"WEATHER",adsb:"ADS_B",primary_retention:"PRIMARY_RETENTION",private_retention:"PRIVATE_RETENTION",research_retention:"RESEARCH_RETENTION"};
  const readiness={...result.readiness};
  for(const name of bound.held)if(heldLane[name])readiness[heldLane[name]]="CONFIGURATION_HELD";
  return Object.freeze({...result,status,readiness:Object.freeze(readiness),configurationHeld:bound.held,releaseReady:false});
 }finally{await ports.close()}
}

// Nonpaid executable adapter uses the existing main's admitted exact scope
// and exact SQL/ACL verifier, not a new permission or self-assertion.
// One bounded wake, no new schedule and no paid/runtime application secrets.
// The historical main proceeds to private deletion only after a clean
// primary readback, or a much richer independently reconciled bounded
// backlog proof. This summary does NOT contain that full proof; refuse
// to invent it. Historical deadline incidents alone do not erase a
// verified clean current inventory, and remain visible in the aggregate.
export async function runAdmittedRetentionWake({admission,endpointSha256,verifyActor,signal}){
 need(admission&&typeof admission.apply==="boolean"&&typeof admission.writerUrl==="string"&&typeof admission.readerUrl==="string"&&sha(endpointSha256)&&typeof verifyActor==="function"&&typeof signal?.aborted==="boolean","RETENTION_ADMISSION");
 const ext=admission.privateExpiry;
 need(ext&&typeof ext.enabled==="boolean"&&typeof ext.apply==="boolean"&&(!ext.apply||ext.enabled&&admission.apply)&&(!ext.enabled||sha(ext.manifest)),"RETENTION_SCOPE");
 const options={primaryDeadlineProfile:admission.primaryDeadlineProfile,privateDeadlineProfile:ext.privateDeadlineProfile??"V0105",...(ext.enabled?{privateExpiry:true}:ext.commission?{privateCommission:true}:{})};
 const lanes=[{lane:"primary",name:"PRIMARY_RETENTION",apply:admission.apply,limit:32,maxBatches:8}];
 if(ext.enabled)lanes.push({lane:"private",name:"PRIVATE_RETENTION",apply:ext.apply,manifestSha256:ext.manifest,limit:128,maxBatches:4});
 const runLane=async x=>{
  let writer,reader;
  try{
   if(signal.aborted)return {status:"RETENTION_STOPPED"};
   writer=createRestrictedRolePool({actor:"RETENTION_WRITER",raw:admission.writerUrl,endpointSha256,maxConnections:1});
   reader=createRestrictedRolePool({actor:"RETENTION_READER",raw:admission.readerUrl,endpointSha256,maxConnections:1});
   const states=[];
   for(const [pool,actor] of [[writer,"writer"],[reader,"reader"]]){
    const c=await pool.connect();
    try{states.push(await verifyActor(c,actor,options))}finally{c.release(true)}
   }
   const ok=ext.commission?states[0]===states[1]&&["ABSENT","INERT","GRANTED"].includes(states[0]):states.every(v=>v===true);
   if(!ok||signal.aborted)return {status:"EXPIRY_COMMISSIONING_REQUIRED"};
   if(!x.apply)return await readProductionRetentionStatus({lane:x.lane,manifestSha256:x.manifestSha256,reader});
   // Already performed the actual scoped verifier, not a fabricated
   // callback. Both worker DB functions recheck their own deletion STOP.
   return await createProductionRetentionTick({...x,writer,reader,signal,assertCommissioned:async()=>ok&&!signal.aborted})();
  }finally{await Promise.allSettled([writer?.end(),reader?.end()].filter(Boolean))}
 };
 const runSafely=async x=>{
  try{return await runLane(x)}
  catch{return {status:"RETENTION_LANE_FAILED_RECONCILIATION_REQUIRED"}}
 };
 // No concurrent primary/private mutation: preserve the existing
 // production main's primary-before-private deletion/STOP ordering.
 const primary=await runSafely(lanes[0]),out={PRIMARY_RETENTION:summarizeRuntimeResult("PRIMARY_RETENTION",primary)};
 if(lanes.length===2){
  const x=lanes[1];
  out.PRIVATE_RETENTION=summarizeRuntimeResult(x.name,x.apply&&!privateRetentionAfterVerifiedPrimary(primary)?
   {status:"PRIVATE_EXPIRY_SKIPPED_PRIMARY_HOLD",removed:0}:
   await runSafely(x));
 }
 return summarizeAdmittedRetentionWake(out);
}
// A completed invocation is not proof that every independently admitted lane
// cleared its inventory or met its deadline. Preserve positive cleanup while
// surfacing any held lane or historical deadline incident to the caller.
export function summarizeAdmittedRetentionWake(lanes){
 need(lanes&&typeof lanes==="object"&&!Array.isArray(lanes)&&Object.keys(lanes).length>0&&Object.keys(lanes).every(x=>["PRIMARY_RETENTION","PRIVATE_RETENTION"].includes(x)),"RETENTION_RESULT_SCOPE");
 const values=Object.values(lanes);
 const incident=values.some(x=>x.deadlineEvidenceHold===true||x.predeadlineUnproven===true||x.initialHardOverdue>0||x.hardOverdue>0||x.foreignHardOverdue>0||x.deletionStopUnresolved===true||x.invalid>0);
 // Verification alone does not establish applied deletion; missing due
 // inventory, invalid rows or deletion STOP must not become a clean wake.
 // A missing mandatory protected census field cannot prove a clean wake.
 // Foreign hard-due inventory is separately reported as an incident, not
 // assumed to belong to this lane or silently erased.
 const clean=x=>["NO_DUE_WORK","RETENTION_VERIFY_ONLY"].includes(x.status)&&x.dueCount===0&&x.invalid===0&&x.deletionStopUnresolved===false&&x.hardOverdue===0&&Number.isSafeInteger(x.foreignHardOverdue)&&x.foreignHardOverdue>=0&&(x.providerCalls===undefined||x.providerCalls===0)&&(x.status!=="RETENTION_VERIFY_ONLY"||x.removed===undefined||x.removed===0);
 const held=values.some(x=>!clean(x));
 const verifyOnly=values.some(x=>x.status==="RETENTION_VERIFY_ONLY");
 return Object.freeze({status:held?"RETENTION_WAKE_RECONCILIATION_REQUIRED":incident?"RETENTION_WAKE_DEADLINE_EVIDENCE":verifyOnly?"RETENTION_WAKE_VERIFY_ONLY_NO_DELETION":"RETENTION_WAKE_COMPLETE",lanes:Object.freeze(lanes),providerCalls:0,phase6PaidGo:false});
}
