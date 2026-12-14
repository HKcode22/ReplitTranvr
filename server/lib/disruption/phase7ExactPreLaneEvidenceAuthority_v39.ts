import {readP6StableSourceTrust} from "./phase6StoredSourceRuntimeTrust_v39.mjs";
import {sameP6NeonDatabaseEndpoint} from "./phase6SameNeonEndpoint_v39";
import {assertP6ConditionalT24MetadataReader} from "./phase6LaterT24EvidenceBatchReadOnly_v39";
import {readP6DayEpochRestrictedReaderClock} from "./phase6DayEpochSignedIndexOnce_v39.mjs";
/** Genuine PRE lane authority candidate. Independently rereads the actual
 * bound original with the existing restricted SOURCE role. A separately
 * approved Article 5.8 purpose policy authorizes per-item reference LINK
 * evidence only; never a permanent per-flight model feature or substitute
 * database. Public weather must be independently recomputed from the
 * actual archived public observations. Unsupported PRESENT exact lanes
 * hold, rather than being silently omitted or self-attested.
 *
 * This process holds the lane authority key, never the PRE proof signing
 * key, roster/key publisher or paid/provider credentials. The existing
 * SOURCE login retains its prior grants; this process opens READ ONLY
 * transactions and never performs a SOURCE mutation.
 */
import {createHash,createPublicKey,randomUUID,sign,type KeyObject} from "node:crypto";
import {Pool} from "pg";
import {issueP5ConditionalT24SignedReviewPage,issueP5ConditionalLaterSignedReviewPage,issueP5StandaloneT6FinalPreReviews,type P5ConditionalLaterReviewDiagnostics} from "./phase5ConditionalPrePermitPreparation_v39";
import type {P5SignedConditionalFeatureReadScope} from "./phase5ConditionalBoundSourceReview_v39";
import {makeP5Stage28DedicatedRolePool} from "./phase5Stage28DedicatedRolePool_v39";
import {P5_E_V0079_SOURCE_READONLY_LOGIN_V39} from "./phase5AmendmentEOriginalFidsReadonlyCompiler_v39";
import {admitP7ExactSourcePreProducer,readP7RestrictedSourceClock} from "./phase7ExactSourcePreProofProducer_v39";
import {readP7ExactSelectedFeatures,readP7ReviewedTierSelectedFeatures,readP7ReviewedTierSelectedFeaturesPage,requireP7ActualSourceReadback,readP7ActualConditionalReviewLeadSeconds,type P7ConditionalProofScopePort} from "./phase7IndependentPreSourceReader_v39";
import {verifyP7NoaaExactPreLaneEvidence,readP7WeatherOnlyForPresentPermit,type P7SignedPublicNoaaArtifact} from "./phase7IndependentNoaaReceipt_v39";
import {admitPurposeBoundReferenceIdentifier} from "./phase7PurposeBoundReferenceIdentifier_v39";
import {assertP7IndependentLaneReceiptMetadata,type Phase7AuthenticatedLaneReceipt} from "./phase7IndependentPreProofIssuer_v39";
import {phase7SelectedFeatureDigest} from "./phase7SignedPreFieldProof_v39";
import {hashPhase7DurableCandidate} from "./phase7DurableDerivedBundleCandidate_v39";
import type {P5Stage14SingleFlightPrePermit} from "./phase5V0079SingleBoundFlightPreWriter_v39";
import type {Phase7CanonicalFieldDisposition} from "./phase7CanonicalFieldParity_v39";
const hold=(s:string):never=>{throw Error("HOLD_P7_PRE_LANE_AUTHORITY_"+s);};
const H=/^[a-f0-9]{64}$/;
const digest=(s:unknown):s is string=>typeof s==="string"&&H.test(s)&&!/^([a-f0-9])\1{63}$/.test(s);
const sha=(b:Buffer)=>createHash("sha256").update(b).digest("hex");
const clock=(s:string)=>{const t=Date.parse(s);if(!Number.isFinite(t)||new Date(t).toISOString()!==s)hold("CLOCK");return t};
const offset={"T-24h":86400000,"T-6h":21600000,"T-90m":5400000} as const;
/** Reviewed provider carrier code format is explicit. Existing signed Amendment E
 * FIDS fixtures contain both two-letter IATA (SQ) and three-letter ICAO (SIA).
 * Do not silently infer or rewrite a source code; the exact field policy
 * authorizes one supported kind and the value is validated against that kind. */
const referenceKinds={
 origin_icao:["airport_icao"],
 destination_icao:["airport_icao"],
 operating_carrier:["airline_iata","airline_icao"]
} as const;
type ReferenceField=keyof typeof referenceKinds;
type ReferenceKind=(typeof referenceKinds)[ReferenceField][number];
type ReferenceReview={field:ReferenceField;kind:ReferenceKind;purpose:"link";fieldReviewSha256:string};
export type P7ReferenceLinkPolicy={schema:"v39.phase7.pre-reference-link-purpose-policy.v1";manifestSha256:string;rightsSha256:string;prePolicySha256:string;termsReviewSha256:string;independentPurposeReviewSha256:string;validFromUtc:string;validUntilUtc:string;scope:"SINGLE_ORIGINAL_MEMBER_LINK_ONLY";allowSubstituteCompilation:false;allowPerFlightTrainingLink:false;fields:ReferenceReview[]};
const exact=(o:unknown,ks:string[])=>!!o&&typeof o==="object"&&!Array.isArray(o)&&Object.keys(o).length===ks.length&&ks.every(k=>Object.hasOwn(o,k));
/** The approved field profile alone is not authority to use identifiers for
 * arbitrary purposes. Require explicit protected per-field link decision,
 * exact manifest/rights/terms/profile and bounded clock. The check does not
 * create a legal review or a new right. */
export function parseP7ReferenceLinkPolicy(env:NodeJS.ProcessEnv,termsReviewSha256:string,dispositions:readonly Phase7CanonicalFieldDisposition[]){
 const raw=env.P6_PHASE7_PRE_REFERENCE_LINK_POLICY_BASE64??"";
 if(!raw||raw.length>20000||!(/^[A-Za-z0-9+/]+={0,2}$/).test(raw))return hold("REFERENCE_PURPOSE_POLICY");
 const b=Buffer.from(raw,"base64");
 if(b.toString("base64")!==raw||!digest(env.P6_PHASE7_PRE_REFERENCE_LINK_POLICY_SHA256)||sha(b)!==env.P6_PHASE7_PRE_REFERENCE_LINK_POLICY_SHA256)hold("REFERENCE_PURPOSE_POLICY");
 const x=JSON.parse(b.toString("utf8")) as P7ReferenceLinkPolicy;
 if(!exact(x,["schema","manifestSha256","rightsSha256","prePolicySha256","termsReviewSha256","independentPurposeReviewSha256","validFromUtc","validUntilUtc","scope","allowSubstituteCompilation","allowPerFlightTrainingLink","fields"])||
  x.schema!=="v39.phase7.pre-reference-link-purpose-policy.v1"||x.manifestSha256!==env.V39_P5_MANIFEST_SHA256||x.rightsSha256!==env.V39_P5_RIGHTS_SHA256||
  x.prePolicySha256!==env.P6_PHASE7_PRE_PRESERVATION_POLICY_SHA256||x.termsReviewSha256!==termsReviewSha256||
  ![x.manifestSha256,x.rightsSha256,x.prePolicySha256,x.termsReviewSha256,x.independentPurposeReviewSha256].every(digest)||
  x.scope!=="SINGLE_ORIGINAL_MEMBER_LINK_ONLY"||x.allowSubstituteCompilation!==false||x.allowPerFlightTrainingLink!==false||
  clock(x.validFromUtc)>=clock(x.validUntilUtc)||!Array.isArray(x.fields)||x.fields.length>3||
  new Set(x.fields.map(f=>f.field)).size!==x.fields.length)hold("REFERENCE_PURPOSE_SCOPE");
 const expected=dispositions.filter(d=>d.disposition==="PURPOSE_BOUND_REFERENCE_LANE");
 if(expected.length!==x.fields.length||x.fields.some(f=>!exact(f,["field","kind","purpose","fieldReviewSha256"])||
  !Object.hasOwn(referenceKinds,f.field)||!(referenceKinds[f.field] as readonly string[]).includes(f.kind)||f.purpose!=="link"||!digest(f.fieldReviewSha256)||
  !expected.some(d=>d.field===f.field&&d.reviewSha256===f.fieldReviewSha256&&d.outputField===null)))hold("REFERENCE_PURPOSE_FIELD_DENOMINATOR");
 return Object.freeze(x);
}
type Actual=Awaited<ReturnType<typeof readP7ExactSelectedFeatures>>;
type AuthorityConfig={env:NodeJS.ProcessEnv;signer:KeyObject;termsReviewSha256:string;dispositions:readonly Phase7CanonicalFieldDisposition[];referencePolicy:Readonly<P7ReferenceLinkPolicy>};
export function signP7ActualPreLaneReceipt(config:AuthorityConfig,p:Readonly<P5Stage14SingleFlightPrePermit>,actual:Actual,weatherArtifacts:readonly P7SignedPublicNoaaArtifact[]){
 requireP7ActualSourceReadback(actual);
 const {env,signer,dispositions,referencePolicy:ref}=config;
 if(env.P6_PHASE7_PRE_LANE_EVIDENCE_AUTHORITY_APPROVED!=="1"||env.P6_PHASE7_PRE_PROOF_REVIEWER_PRIVATE_KEY_BASE64||
  signer.type!=="private"||signer.asymmetricKeyType!=="ed25519"||
  sha(createPublicKey(signer).export({type:"spki",format:"der"}))!==env.P6_PHASE7_PRE_LANE_EVIDENCE_AUTHORITY_FINGERPRINT_SHA256||
  env.P6_PHASE7_PRE_LANE_EVIDENCE_AUTHORITY_FINGERPRINT_SHA256===env.P6_PHASE7_PRE_PROOF_REVIEWER_FINGERPRINT_SHA256||
  actual.permitSha256!==hashPhase7DurableCandidate(p)||p.manifestSha256!==env.V39_P5_MANIFEST_SHA256||p.expectedReviewedSourceRightsSha256!==env.V39_P5_RIGHTS_SHA256||
  !digest(env.P6_PHASE7_PRE_PRESERVATION_POLICY_SHA256)||!Object.hasOwn(offset,p.horizon)||!Array.isArray(weatherArtifacts)||weatherArtifacts.length>128)hold("DISTINCT_ACTUAL_AUTHORITY");
 const reviewed=clock(actual.observedDbClockUtc),cutoff=clock(p.selectedTNativeUtc)-offset[p.horizon],expiry=clock(actual.sourceExpiresAtUtc);
 const conditional=p.identityEvidenceTier==="CONDITIONAL_QUERY_FILTERED_SERVICE",lead=readP7ActualConditionalReviewLeadSeconds(actual);
 if(conditional!==(lead!==undefined))return hold("ACTUAL_CONDITIONAL_REVIEW_LEAD_SCOPE");
 const leadMs=conditional?lead!*1000:900000;
 if(reviewed<clock(ref.validFromUtc)||cutoff>clock(ref.validUntilUtc)||cutoff<=reviewed+leadMs||cutoff>expiry||cutoff-reviewed>86400000)hold("LIVE_REFERENCE_AND_SOURCE_WINDOW");
 // Revalidate the exact protected reference decision, not a caller-constructed
 // lookalike. It permits a real link to the existing durable original only.
 if(hashPhase7DurableCandidate(ref)!==hashPhase7DurableCandidate(parseP7ReferenceLinkPolicy(env,config.termsReviewSha256,dispositions)))hold("REFERENCE_REVIEW_DRIFT");
 const fields:Phase7AuthenticatedLaneReceipt["fields"][number][]=[];
 const weatherNames=new Set(["origin_metar_visibility_m","origin_metar_wind_kt","origin_taf_flight_category","destination_taf_flight_category"]);
 const present=actual.privateSelectedFeatures.filter(f=>f.value!==null&&f.value!==undefined);
 const expected=present.filter(f=>dispositions.find(d=>d.field===f.featureName)?.disposition!=="REVIEWED_DERIVED_BUCKET");
 if(present.some(f=>!dispositions.some(d=>d.field===f.featureName&&d.disposition!=="LONG_TERM_RIGHTS_REQUIRED")))hold("UNREVIEWED_PRESENT_FIELD");
 if(present.some(f=>weatherNames.has(f.featureName))){
  const weather=verifyP7NoaaExactPreLaneEvidence({env,permit:p,scope:actual.privateWeatherScope,dispositions,artifacts:weatherArtifacts});
  fields.push(...weather.privateWeatherFields);
 }
 for(const f of expected){
  const d=dispositions.find(x=>x.field===f.featureName)!;
  if(weatherNames.has(f.featureName))continue;
  // No placeholder for an unsupported source. A future present exact
  // history/ADSB/native-time field needs its real separately approved lane.
  if(d.disposition!=="PURPOSE_BOUND_REFERENCE_LANE"||!Object.hasOwn(referenceKinds,f.featureName))hold("PRESENT_SEPARATE_LANE_UNIMPLEMENTED");
  const rr=ref.fields.find(x=>x.field===f.featureName);
  if(!rr||f.source!=="AERODATABOX_FIDS"||typeof f.value!=="string")return hold("EXACT_REFERENCE_FIELD");
  const item=admitPurposeBoundReferenceIdentifier({schema:"v39.phase7.reference-identifier-scope.v1",itemScopeId:randomUUID(),kind:rr.kind,purpose:"link",value:f.value,
   termsReviewSha256:ref.termsReviewSha256,purposeReviewSha256:rr.fieldReviewSha256,independentScopeApproved:true});
  // Actual original and operating member were joined and verified through
  // restricted PostgreSQL readback. This attests ONLY that scoped link.
  // No persistent exact code, item ID or training mapping is created here.
  fields.push({field:d.field,disposition:"PURPOSE_BOUND_REFERENCE_LANE",purpose:"link",fieldReviewSha256:d.reviewSha256,selectedFeatureSha256:phase7SelectedFeatureDigest(f),
   durableEvidenceSha256:hashPhase7DurableCandidate({schema:"v39.phase7.actual-reference-link-readback.v1",permitSha256:actual.permitSha256,sourceOriginalSha256:p.expectedSourceResponseSha256,
    populationQueryId:p.expectedSourcePopulationQueryId,purposeReviewSha256:ref.independentPurposeReviewSha256,itemScopeSha256:hashPhase7DurableCandidate(item),
    observedDbClockUtc:actual.observedDbClockUtc,sourceExpiresAtUtc:actual.sourceExpiresAtUtc}),durableReadAtUtc:actual.observedDbClockUtc});
 }
 if(fields.length!==expected.length||new Set(fields.map(f=>f.field)).size!==fields.length||expected.some(f=>!fields.some(e=>e.field===f.featureName)))hold("ALL_PRESENT_SEPARATE_FIELDS");
 const receipt:Phase7AuthenticatedLaneReceipt={schema:"v39.phase7.independent-pre-lane-readback.v1",manifestSha256:p.manifestSha256,rightsSha256:p.expectedReviewedSourceRightsSha256,
  policySha256:env.P6_PHASE7_PRE_PRESERVATION_POLICY_SHA256!,permitSha256:actual.permitSha256,sourceExpiresAtUtc:actual.sourceExpiresAtUtc,reviewedAtUtc:actual.observedDbClockUtc,validUntilUtc:new Date(cutoff).toISOString(),fields};
 assertP7IndependentLaneReceiptMetadata(receipt);
 const raw=Buffer.from(JSON.stringify(receipt)),wire={payloadBase64:raw.toString("base64"),signatureBase64:sign(null,raw,signer).toString("base64")};
 const result={status:"P7_ACTUAL_PRE_LANE_RECEIPT_ISSUED_NO_GO",referenceLinkFields:fields.filter(f=>f.purpose==="link").length,independentExactFields:fields.filter(f=>f.purpose==="independent_research").length,
  longTermReferenceTrainingUseApproved:false,providerCalls:0,databaseWrites:0,phase6PaidGo:false};
 return Object.freeze(Object.defineProperty(result,"privateWire",{value:Object.freeze(wire),enumerable:false})) as typeof result&{readonly privateWire:Readonly<typeof wire>};
}
/** Existing private reader only, with separately staged narrow metadata
 * grant. No PRE writer credentials, new login or public data egress. */
export function admitP7ConditionalLaterMetadataEndpoint(env:NodeJS.ProcessEnv,sourceUrl:string){
 const enabled=env.P6_CONDITIONAL_LATER_METADATA_READ_ENABLED;
 if(enabled===undefined||enabled===""||enabled==="0"){
  if(env.P6_PRIVATE_READER_DATABASE_URL)hold("UNAPPROVED_CONDITIONAL_READER_CREDENTIAL");
  return null;
 }
 if(enabled!=="1"||env.P6_PHASE7_PRIVATE_REVIEW_TRANSPORT_APPROVED!=="1"||
  env.P5_V39_PRE_DATABASE_URL||env.P6_PRIVATE_PUBLISHER_DATABASE_URL||env.P6_PHASE7_PRE_READBACK_DATABASE_URL)
  return hold("CONDITIONAL_METADATA_READER_SCOPE");
 const trust=readP6StableSourceTrust(env),login=env.P6_PHASE7_PRIVATE_REVIEW_READER_LOGIN??"";
 if(login!==trust.expectedReaderSessionLogin)return hold("CONDITIONAL_METADATA_READER_SCOPE");
 let url:URL;try{url=new URL(env.P6_PRIVATE_READER_DATABASE_URL??"")}catch{return hold("CONDITIONAL_METADATA_READER_ENDPOINT")}
 if(!sameP6NeonDatabaseEndpoint(url,new URL(sourceUrl))||decodeURIComponent(url.username)!==login||!url.password||
  url.searchParams.getAll("sslmode").length!==1||!["require","verify-full"].includes(url.searchParams.get("sslmode")??"")||
  [...url.searchParams.keys()].some(k=>!["sslmode","channel_binding"].includes(k))||
  (url.searchParams.has("channel_binding")&&(url.searchParams.getAll("channel_binding").length!==1||url.searchParams.get("channel_binding")!=="require")))
  return hold("CONDITIONAL_METADATA_READER_ENDPOINT");
 url.searchParams.set("sslmode","verify-full");
 return {url:url.toString(),login,trust};
}
/** Separate protected authority process, existing SOURCE actor and genuine
 * public archive port only. No proof signer or private publisher capability. */
export function openP7ActualPreLaneEvidenceAuthority(env:NodeJS.ProcessEnv,signer:KeyObject,weatherPort?:{
 readExactReviewedWeatherArtifacts(p:Readonly<P5Stage14SingleFlightPrePermit>):Promise<readonly P7SignedPublicNoaaArtifact[]>
},conditionalScope?:P7ConditionalProofScopePort){
 const a=admitP7ExactSourcePreProducer(env,"lane");
 const fp=sha(createPublicKey(signer).export({type:"spki",format:"der"}));
 if(signer.type!=="private"||signer.asymmetricKeyType!=="ed25519"||fp!==env.P6_PHASE7_PRE_LANE_EVIDENCE_AUTHORITY_FINGERPRINT_SHA256||
  fp!==sha(a.authority.export({type:"spki",format:"der"}))||fp===env.P6_PHASE7_PRE_PROOF_REVIEWER_FINGERPRINT_SHA256||a.forbiddenSignerFingerprints.includes(fp))hold("AUTHORITY_KEY_ISOLATION");
 const referencePolicy=parseP7ReferenceLinkPolicy(env,a.policy.profile.termsReviewSha256,a.policy.dispositions);
 const underlying=new Pool({connectionString:a.sourceUrl,max:1,connectionTimeoutMillis:8000,query_timeout:25000,application_name:"p7_actual_pre_lane_authority",options:"-c default_transaction_read_only=on"});
 const pool=makeP5Stage28DedicatedRolePool(underlying,{group:"source",reviewedDedicatedLogin:P5_E_V0079_SOURCE_READONLY_LOGIN_V39,forbiddenApplicationLogin:"phase5_runtime_application_login"});
 const meta=admitP7ConditionalLaterMetadataEndpoint(env,a.sourceUrl);
 const metadata=meta?new Pool({connectionString:meta.url,max:2,connectionTimeoutMillis:8000,query_timeout:25000,
  application_name:"p7_conditional_t24_metadata_reader",options:"-c default_transaction_read_only=on"}):null;
 const metaConnect=async()=>{
  if(!metadata)return hold("CONDITIONAL_METADATA_READER_NOT_COMMISSIONED");
  const c=await metadata.connect();
  try{await c.query("SET ROLE phase6_private_frozen_reader_v39");const release=c.release.bind(c);c.release=()=>release(true);return c;}
  catch(e){c.release(true);throw e;}
 };
 const metadataPreflight=async()=>{
  if(!meta)return;
  const c=await metaConnect();
  try{await c.query("BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY");
   await readP6DayEpochRestrictedReaderClock(c,meta.login);await assertP6ConditionalT24MetadataReader(c,meta.login);
  }finally{await c.query("ROLLBACK").catch(()=>{});c.release();}
 };
 return {issueStandaloneFinalPreReviews:async (...args:Parameters<typeof issueP5StandaloneT6FinalPreReviews> extends [any,...infer P]?P:never)=>issueP5StandaloneT6FinalPreReviews(pool,...args),
 async issueConditionalLaterReview(scope:P5SignedConditionalFeatureReadScope,ids:readonly string[],reviewedCodeSha:string,additionalForbidden:readonly string[],onDiagnostics?:(d:P5ConditionalLaterReviewDiagnostics)=>void){
  if(!meta||reviewedCodeSha!==meta.trust.reviewedCodeSha)return hold("CONDITIONAL_METADATA_READER_NOT_COMMISSIONED");
  const raw=env.P6_NONPAID_DAILY_POLICY_BASE64??"",policyBytes=Buffer.from(raw,"base64");
  if(policyBytes.toString("base64")!==raw||sha(policyBytes)!==env.P6_NONPAID_DAILY_POLICY_SHA256)return hold("CONDITIONAL_LATER_POLICY_BYTES");
  const v=JSON.parse(policyBytes.toString("utf8"))?.nativeLaterReview,ct=v?.t24Custody,cfg=v?.selectedTConfig,q=scope.source;
  if(!cfg||q.manifestSha256!==meta.trust.manifestSha256||q.rightsReviewSha256!==meta.trust.rightsSha256||
     q.reviewedReleaseSha256!==meta.trust.releaseSha256)return hold("CONDITIONAL_LATER_POLICY_SCOPE");
  const c=await metaConnect();
  try{
   const result=await issueP5ConditionalLaterSignedReviewPage(pool,{connect:metaConnect},scope,ids,
    {readerClient:c,...(ct!=null?{trust:{...ct,runDayIndex:q.runDayIndex,reviewedCodeSha,manifestSha256:q.manifestSha256,
     rightsSha256:q.rightsReviewSha256,releaseSha256:q.reviewedReleaseSha256,expectedFrameSha256:v.frameSha256,
     expectedConfigSha256:v.configSha256,expectedSelectedTVersion:cfg.milestone+":"+cfg.version+":"+cfg.artifactHash}}:{}),
     scope:{privateT24CustodyApproved:true,existingPaidDispatchApproved:false,adbAutoCollect:"0",phase6ProcessArmed:"0",expectedSessionLogin:meta.login}},
    {policyBytes,expectedPolicySha256:env.P6_NONPAID_DAILY_POLICY_SHA256??"",expectedReviewedCodeSha:reviewedCodeSha,
     expectedReviewerFingerprintSha256:fp,forbiddenSignerFingerprints:[...new Set([...a.forbiddenSignerFingerprints,...additionalForbidden])],signer,env});
   onDiagnostics?.(result.diagnostics);
   return result.privateWire;
  }finally{c.release();}
 },async issueConditionalT24Review(scope:P5SignedConditionalFeatureReadScope,ids:readonly string[],reviewedCodeSha:string,additionalForbidden:readonly string[]){
  const raw=env.P6_NONPAID_DAILY_POLICY_BASE64??"",policyBytes=Buffer.from(raw,"base64");
  if(policyBytes.toString("base64")!==raw)hold("CONDITIONAL_T24_POLICY_BYTES");
  return issueP5ConditionalT24SignedReviewPage(pool,scope,ids,{policyBytes,expectedPolicySha256:env.P6_NONPAID_DAILY_POLICY_SHA256??"",
   expectedReviewedCodeSha:reviewedCodeSha,expectedReviewerFingerprintSha256:fp,forbiddenSignerFingerprints:[...new Set([...a.forbiddenSignerFingerprints,...additionalForbidden])],signer,env});
 },async issueExactLaneReceipt(p:Readonly<P5Stage14SingleFlightPrePermit>){
  const weather=await readP7WeatherOnlyForPresentPermit(p,weatherPort);
  const actual=await readP7ReviewedTierSelectedFeatures(pool,p,a.externalContentUseReviewSha256,conditionalScope);
  return signP7ActualPreLaneReceipt({env,signer,termsReviewSha256:a.policy.profile.termsReviewSha256,dispositions:a.policy.dispositions,referencePolicy},p,actual,weather);
 },async issueExactLaneReceiptPage(permits:readonly P5Stage14SingleFlightPrePermit[]){
  if(!Array.isArray(permits)||permits.length<1||permits.length>96)hold("EXACT_AUTHORITY_PAGE");
  const weather: (readonly P7SignedPublicNoaaArtifact[])[]=[];
  for(const p of permits)weather.push(await readP7WeatherOnlyForPresentPermit(p,weatherPort));
  const actual=await readP7ReviewedTierSelectedFeaturesPage(pool,permits,a.externalContentUseReviewSha256,conditionalScope);
  const config={env,signer,termsReviewSha256:a.policy.profile.termsReviewSha256,dispositions:a.policy.dispositions,referencePolicy};
  return permits.map((p,i)=>signP7ActualPreLaneReceipt(config,p,actual[i],weather[i]));
 },
 // Keep the full role/metadata readiness check at startup. Instruction
 // verification needs a fresh restricted SOURCE clock, not a second
 // unrelated metadata transaction. Actual later-witness reads independently
 // authenticate their own metadata actor, custody, clock and exact members.
 readSourceClock:()=>readP7RestrictedSourceClock(pool),
 preflight:async()=>{const at=await readP7RestrictedSourceClock(pool);await metadataPreflight();return at;},
 close:()=>Promise.allSettled([underlying.end(),...(metadata?[metadata.end()]:[])])};
}
