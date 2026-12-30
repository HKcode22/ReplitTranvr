// Canonical V3.9 Packet B construction, directly from the adopted
// Phase7 contract/profile. The original operational Packet A remains
// authoritative for source custody. This module never writes or grants
// rights. Only the independently reviewed derived representation leaves it.
import {isT24Class} from "./t24-wording.mjs";
import {createHash,randomUUID} from "node:crypto";
import {productionActors,restrictedSessionDatabaseMatches} from "./roles.mjs";
import {noteLabelStatus} from "./extended-features.mjs";
import {FEATURE_NAMES,PRE_FEATURE_SOURCES,PRE_SOURCE_SLOT_COUNTS,validSelectedPreValue,selectedPreFeatureDigest} from "./pre.mjs";
const fail=s=>{throw Error("UV022_PACKET_B_"+s)};
const need=(v,s)=>{if(!v)fail(s)};
const obj=x=>x!==null&&typeof x==="object"&&!Array.isArray(x);
const exact=(x,ks)=>obj(x)&&Object.keys(x).length===ks.length&&ks.every(k=>Object.hasOwn(x,k));
const sha=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x)&&!/^([a-f0-9])\1{63}$/.test(x);
const uuid=x=>typeof x==="string"&&/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(x);
const safe=/^[a-z][a-z0-9_]{2,80}$/;
const forbidden=/(flight|carrier|callsign|tail|registration|airport|icao|iata|route|provider|adb|raw|payload|response|query|hash|timestamp|time|date|schedule|identity|origin|destination|latitude|longitude|coordinate|serial|record|instance)/i;
const horizons={"T-24h":86400000,"T-6h":21600000,"T-90m":5400000};
const statusDomain=["Unknown","Expected","EnRoute","CheckIn","Boarding","GateClosed","Departed","Delayed","Approaching","Arrived","Canceled","Diverted","CanceledUncertain"];
const identifiers=new Set(["origin_icao","destination_icao","operating_carrier"]);

export function canonicalResearchBytes(x){
 // Research bytes must represent JSON values exactly. JSON.stringify
 // otherwise aliases NaN/Infinity to null, Date/Map to {}, -0 to 0,
 // and silently drops symbol keys. Such aliases invalidate digest-based
 // scientific comparisons and make a false independent readback possible.
 const seen=new WeakSet();
 const encode=v=>{
  if(v===null)return "null";
  if(typeof v==="number"){need(Number.isFinite(v)&&!Object.is(v,-0),"NON_JSON_NUMBER");return JSON.stringify(v)}
  if(typeof v==="string"||typeof v==="boolean")return JSON.stringify(v);
  need(typeof v==="object"&&!seen.has(v),"NON_JSON");
  const array=Array.isArray(v),proto=Object.getPrototypeOf(v);
  need(array?proto===Array.prototype:proto===Object.prototype||proto===null,"NON_JSON_OBJECT");
  seen.add(v);
  try{
   const keys=Reflect.ownKeys(v);
   if(array){
    need(keys.every(k=>k==="length"||typeof k==="string"&&/^(0|[1-9][0-9]*)$/.test(k)&&Number(k)<v.length)&&
     keys.length===v.length+1,"NON_JSON_ARRAY");
    return "["+Array.from({length:v.length},(_,i)=>{
     const d=Object.getOwnPropertyDescriptor(v,String(i));
     need(d&&Object.hasOwn(d,"value")&&d.enumerable===true,"NON_JSON_ARRAY");
     return encode(d.value);
    }).join(",")+"]";
   }
   need(keys.every(k=>typeof k==="string"),"NON_JSON_OBJECT");
   return "{"+keys.sort().map(k=>{
    const d=Object.getOwnPropertyDescriptor(v,k);
    need(d&&d.enumerable===true&&Object.hasOwn(d,"value"),"NON_JSON_OBJECT");
    return JSON.stringify(k)+":"+encode(d.value);
   }).join(",")+"}";
  }finally{seen.delete(v)}
 };
 return encode(x);
}
export const researchDigest=x=>createHash("sha256").update(canonicalResearchBytes(x),"utf8").digest("hex");
function clock(x){
 const n=typeof x==="string"?Date.parse(x):NaN;
 need(Number.isFinite(n)&&new Date(n).toISOString()===x,"CLOCK");
 return n;
}
const unique=x=>new Set(x).size===x.length;
function freeze(x){if(x&&typeof x==="object"){Object.values(x).forEach(freeze);Object.freeze(x);}return x;}
const policies=new WeakSet();
const fieldKeys=["name","bucketCount","fieldClass","transformEvidenceSha256","nonReconstructable"];
const contractKeys=["schema","version","featureDictionarySha256","termsReviewSha256","derivedWorkReviewSha256","sourceToReleaseMappingExpiryHours","researchExpiryUtc","cohortBucketCount","features","labels","allowedHorizons"];
const profileKeys=["schema","version","featureDictionarySha256","termsReviewSha256","derivedWorkReviewSha256","mappingExpiryHours","approvedForUse","fields"];
const transformKeys=["sourceField","outputField","role","kind","bucketCount","boundaries","categories","transformEvidenceSha256","nonReconstructable"];
const reviewKeys=["schema","manifestSha256","rightsSha256","contractSha256","profileSha256","dispositionsSha256","mappingHours","researchExpiryUtc","approvedForPreDurableStorage","boundedSameLegLinkApproved"];
function checkContract(c){
 need(exact(c,contractKeys)&&c.schema==="v39.phase6.phase7-derived-release-contract.v2"&&safe.test(c.version)&&[c.featureDictionarySha256,c.termsReviewSha256,c.derivedWorkReviewSha256].every(sha)&&Number.isInteger(c.sourceToReleaseMappingExpiryHours)&&c.sourceToReleaseMappingExpiryHours>=1&&c.sourceToReleaseMappingExpiryHours<=24&&Number.isInteger(c.cohortBucketCount)&&c.cohortBucketCount>=31&&c.cohortBucketCount<=4096&&Array.isArray(c.features)&&c.features.length>0&&Array.isArray(c.labels)&&c.labels.length>0&&Array.isArray(c.allowedHorizons)&&c.allowedHorizons.length>0&&unique(c.allowedHorizons)&&c.allowedHorizons.every(h=>Object.hasOwn(horizons,h)),"CONTRACT");
 clock(c.researchExpiryUtc);
 const fields=[...c.features,...c.labels];
 need(unique(fields.map(f=>f?.name))&&fields.every(f=>exact(f,fieldKeys)&&typeof f.name==="string"&&safe.test(f.name)&&!forbidden.test(f.name)&&Number.isInteger(f.bucketCount)&&f.bucketCount>=2&&f.bucketCount<=4096&&["source_independent","approved_derived","external_supplement"].includes(f.fieldClass)&&sha(f.transformEvidenceSha256)&&f.nonReconstructable===true),"FIELD_CONTRACT");
}
function checkTransform(f){
 need(exact(f,transformKeys)&&typeof f.sourceField==="string"&&/^[a-zA-Z][a-zA-Z0-9_.-]{0,160}$/.test(f.sourceField)&&f.nonReconstructable===true,"TRANSFORM");
 if(["numeric_threshold_bucket","frozen_native_t_delta_bucket"].includes(f.kind)){
  need(f.categories===null&&Array.isArray(f.boundaries)&&f.boundaries.length===f.bucketCount-1&&f.boundaries.every((v,i,a)=>typeof v==="number"&&Number.isFinite(v)&&(i===0||v>a[i-1])),"BOUNDARIES");
  if(f.kind==="frozen_native_t_delta_bucket")need(f.role==="feature"&&["scheduled_arrival_utc","provider_revised_departure_utc"].includes(f.sourceField),"DELTA_SCOPE");
 }else if(f.kind==="categorical_group_dictionary"){
  const groups=f.categories;
  need(f.role==="feature"&&f.sourceField==="reported_pre_departure_status"&&f.boundaries===null&&Array.isArray(groups)&&groups.length===f.bucketCount&&groups.every(g=>Array.isArray(g)&&g.length>=1&&(g.length>=2||["Canceled","CanceledUncertain"].includes(g[0]))),"STATUS_GROUP");
  const values=groups.flat();
  need(values.length===statusDomain.length&&unique(values)&&statusDomain.every(x=>values.includes(x))&&!groups.some(g=>g.includes("Canceled")&&g.includes("CanceledUncertain")),"STATUS_PARITY");
 }else fail("REVERSIBLE_OR_UNKNOWN_TRANSFORM");
}
export function loadPacketBPolicy(input,expectedReviewSha256){
 // expectedReviewSha256 comes from existing authenticated protected review,
 // never an inferred hash supplied by a provider observation.
 need(obj(input)&&sha(expectedReviewSha256),"REVIEW_PIN");
 const {contract:c,profile:p,dispositions:d,review:r}=structuredClone(input);
 checkContract(c);
 need(exact(r,reviewKeys)&&r.schema==="v39.phase7.prospective-pre-preservation-review.v1"&&[r.manifestSha256,r.rightsSha256,r.contractSha256,r.profileSha256,r.dispositionsSha256].every(sha)&&r.approvedForPreDurableStorage===true&&r.boundedSameLegLinkApproved===true&&r.contractSha256===researchDigest(c)&&r.profileSha256===researchDigest(p)&&r.dispositionsSha256===researchDigest(d)&&expectedReviewSha256===researchDigest(r)&&r.mappingHours===c.sourceToReleaseMappingExpiryHours&&r.researchExpiryUtc===c.researchExpiryUtc,"REVIEW_BINDING");
 need(exact(p,profileKeys)&&p.schema==="v39.phase7.reviewed-source-transformation.v1"&&p.approvedForUse===true&&p.featureDictionarySha256===c.featureDictionarySha256&&p.termsReviewSha256===c.termsReviewSha256&&p.derivedWorkReviewSha256===c.derivedWorkReviewSha256&&p.mappingExpiryHours===r.mappingHours&&Array.isArray(p.fields)&&p.fields.length===c.features.length+c.labels.length&&unique(p.fields.map(x=>x?.sourceField))&&unique(p.fields.map(x=>x?.outputField)),"PROFILE_BINDING");
 need(Array.isArray(d)&&d.length===FEATURE_NAMES.length&&unique(d.map(x=>x?.field))&&d.every(x=>exact(x,["field","disposition","outputField","reviewSha256"])&&FEATURE_NAMES.includes(x.field)&&sha(x.reviewSha256)&&["REVIEWED_DERIVED_BUCKET","INDEPENDENT_SOURCE_EXACT_LANE","PURPOSE_BOUND_REFERENCE_LANE","LONG_TERM_RIGHTS_REQUIRED"].includes(x.disposition)&&(x.disposition==="REVIEWED_DERIVED_BUCKET"?typeof x.outputField==="string":x.outputField===null)),"FIELD_INVENTORY");
 const byField=new Map(d.map(x=>[x.field,x]));
 for(const f of p.fields){
  checkTransform(f);
  const target=(f.role==="feature"?c.features:f.role==="label"?c.labels:[]).find(x=>x.name===f.outputField);
  need(target&&target.bucketCount===f.bucketCount&&target.transformEvidenceSha256===f.transformEvidenceSha256,"EXACT_OUTPUT_BINDING");
  if(f.role==="feature"){
   const q=byField.get(f.sourceField);
   need(q&&q.disposition==="REVIEWED_DERIVED_BUCKET"&&q.outputField===f.outputField&&q.reviewSha256===f.transformEvidenceSha256&&!identifiers.has(f.sourceField),"EXACT_FEATURE_BINDING");
  }
 }
 need(d.filter(x=>x.disposition==="REVIEWED_DERIVED_BUCKET").length===c.features.length,"COMPLETE_PROFILE_MAPPING");
 const policy=freeze({contract:c,profile:p,dispositions:d,review:r,reviewSha256:expectedReviewSha256});
 policies.add(policy);return policy;
}
function bucket(f,value,native){
 if(f.kind==="categorical_group_dictionary"){
  if(typeof value!=="string")return null;
  const i=f.categories.findIndex(g=>g.includes(value));return i<0?null:i;
 }
 let v=value;
 if(f.kind==="frozen_native_t_delta_bucket"){
  if(typeof value!=="string")return null;
  try{v=(clock(value)-native)/60000;}catch{return null;}
  if(f.sourceField==="scheduled_arrival_utc"&&v<=0)return null;
 }
 if(typeof v!=="number"||!Number.isFinite(v))return null;
 return f.boundaries.reduce((n,b)=>n+(v>=b?1:0),0);
}
const partition=day=>day<=20?"train":day<=25?"validation":"test";
// Actual historical Packet B row format. The reviewed proof supplies the
// selected fields, their as-of time and provenance. Missing optional fields
// cannot veto an otherwise useful fragment. No source-shaped values in bytes.
export function buildCanonicalPreFragment(policy,scope,features,{packetId=randomUUID(),rowId=randomUUID(),separatelyVerifiedFields=[]}={}){
 need(policies.has(policy)&&obj(scope)&&scope.manifestSha256===policy.review.manifestSha256&&scope.rightsSha256===policy.review.rightsSha256&&Object.hasOwn(horizons,scope.horizon)&&policy.contract.allowedHorizons.includes(scope.horizon)&&Number.isInteger(scope.runDayIndex)&&scope.runDayIndex>=1&&scope.runDayIndex<=31&&uuid(packetId)&&uuid(rowId)&&packetId!==rowId,"PRE_SCOPE");
 const native=clock(scope.selectedNativeTUtc),cutoff=clock(scope.cutoffUtc),issued=clock(scope.issuedAtUtc),now=clock(scope.transformedAtUtc),expiry=clock(scope.sourceExpiresAtUtc);
 need(native-cutoff===horizons[scope.horizon]&&issued<=now&&now<cutoff&&now<expiry&&now<clock(policy.contract.researchExpiryUtc),"AS_OF_CUSTODY");
 need(Array.isArray(features)&&features.length<=16&&unique(features.map(f=>f?.featureName))&&features.every(f=>obj(f)&&FEATURE_NAMES.includes(f.featureName))&&Array.isArray(separatelyVerifiedFields)&&unique(separatelyVerifiedFields)&&separatelyVerifiedFields.every(x=>policy.dispositions.some(d=>d.field===x&&["INDEPENDENT_SOURCE_EXACT_LANE","PURPOSE_BOUND_REFERENCE_LANE"].includes(d.disposition))),"FEATURE_SCOPE");
 const byName=new Map(features.map(f=>[f.featureName,f])),byField=new Map(policy.profile.fields.filter(f=>f.role==="feature").map(f=>[f.sourceField,f])),diagnostics={},featureBuckets={},labelBuckets={},missingness={};
 let flags=0,observed=0,separate=0,rightsRequired=0,loss=0,falsePresence=0;
 for(const d of policy.dispositions){
  const e=byName.get(d.field),has=e?.value!==null&&e?.value!==undefined;
  const provenance=has&&e.source===PRE_FEATURE_SOURCES[d.field]&&typeof e.sourceVersion==="string"&&e.sourceVersion.length>=5&&e.informationAvailableAt instanceof Date&&Number.isFinite(e.informationAvailableAt.getTime())&&e.informationAvailableAt.getTime()<=issued;
  let state=!has?"missing":!provenance?"invalid_or_not_as_of":"observed";
  let v=null;
  if(d.disposition==="REVIEWED_DERIVED_BUCKET"){
   if(!has)flags|=2; // adopted transform uses HOLD_UNVERIFIED for null source
   else if(!provenance){flags|=e.informationAvailableAt instanceof Date&&e.informationAvailableAt.getTime()>issued?32:8;loss++;}
   else{v=bucket(byField.get(d.field),e.value,native);if(v===null){state="invalid_transform";flags|=4;loss++;}else observed++;}
   featureBuckets[d.outputField]=v;missingness[d.outputField]=v===null;
  }else if(d.disposition==="LONG_TERM_RIGHTS_REQUIRED"){
   rightsRequired++;if(has){state="LONG_TERM_RIGHTS_REQUIRED";loss++;}
   else state="missing_rights_unresolved";
  }else if(separatelyVerifiedFields.includes(d.field)){
   if(has&&provenance){state="separately_verified";separate++;}
   else{state="separate_evidence_without_as_of_value";falsePresence++;if(has)loss++;}
  }else if(has){state="separate_evidence_missing";loss++;}
  diagnostics[d.field]=state;
 }
 for(const f of policy.contract.labels){labelBuckets[f.name]=null;missingness[f.name]=true;flags|=17;}
 const row={releaseRowId:rowId,horizon:scope.horizon,cohortBucket:scope.runDayIndex-1,split:partition(scope.runDayIndex),featureBuckets,labelBuckets,missingness,qualityFlags:flags,censoring:"not_due"};
 const packet={schema:"v39.phase6.phase7-derived-release-packet.v1",packetId,contractVersion:policy.contract.version,featureDictionarySha256:policy.contract.featureDictionarySha256,rows:[row]};
 const bytes=canonicalResearchBytes(packet);
 return freeze({packet,bytes,packetSha256:researchDigest(packet),diagnostics,observedDerivedFields:observed,separatelyVerifiedFields:separate,sourcePresentNotPreserved:loss,sourceMissingPromoted:falsePresence,fieldsRequiringRights:rightsRequired,fullParityCandidate:loss===0&&falsePresence===0&&rightsRequired===0,hasUsefulDerivedObservation:observed>0,scientificLabelQualified:false,durableCommitVerified:false});
}
// Exact stored fragment validator for canonical research packet bytes; no
// association or source truth is inferred from a hash.
export function validateCanonicalPreFragment(policy,fragment){
 need(policies.has(policy)&&obj(fragment)&&uuid(fragment.groupId)&&fragment.contractSha256===policy.review.contractSha256&&fragment.profileSha256===policy.review.profileSha256&&sha(fragment.packetSha256)&&obj(fragment.packet)&&researchDigest(fragment.packet)===fragment.packetSha256,"FRAGMENT_BINDING");
 const p=fragment.packet,c=policy.contract;
 need(exact(p,["schema","packetId","contractVersion","featureDictionarySha256","rows"])&&p.schema==="v39.phase6.phase7-derived-release-packet.v1"&&uuid(p.packetId)&&p.contractVersion===c.version&&p.featureDictionarySha256===c.featureDictionarySha256&&Array.isArray(p.rows)&&p.rows.length===1,"FRAGMENT_SHAPE");
 return validateUnlabelledResearchRow(c,p.rows[0],false);
}
// Shared row validation for PRE fragments and final conditional bundles.
// No source identity, actual physical label or new feature dictionary.
function validateUnlabelledResearchRow(c,x,settled){
 const keys=[...c.features,...c.labels].map(f=>f.name);
 need(exact(x,["releaseRowId","horizon","cohortBucket","split","featureBuckets","labelBuckets","missingness","qualityFlags","censoring"])&&uuid(x.releaseRowId)&&c.allowedHorizons.includes(x.horizon)&&Number.isInteger(x.cohortBucket)&&x.cohortBucket>=0&&x.cohortBucket<31&&x.split===partition(x.cohortBucket+1)&&Number.isInteger(x.qualityFlags)&&x.qualityFlags>=0&&x.qualityFlags<(settled?0x20000000:0x10000000)&&(!settled||(x.qualityFlags&0x10000000)!==0)&&x.censoring===(settled?"censored":"not_due")&&exact(x.featureBuckets,c.features.map(f=>f.name))&&exact(x.labelBuckets,c.labels.map(f=>f.name))&&exact(x.missingness,keys),"FRAGMENT_ROW");
 for(const f of c.features){const v=x.featureBuckets[f.name];need((v===null||Number.isInteger(v)&&v>=0&&v<f.bucketCount)&&x.missingness[f.name]===(v===null),"FRAGMENT_BUCKET");}
 for(const f of c.labels)need(x.labelBuckets[f.name]===null&&x.missingness[f.name]===true,"FRAGMENT_LABEL_NOT_DUE");
 return freeze(structuredClone(x));
}

// Existing witnessed conditional envelope: no physical gate-out label;
// separate standalone receipt-pair envelope is not silently substituted.
export function buildWitnessedConditionalBundle(policy,fragments,{policySha256,associationReviewSha256,value}){
 need(policies.has(policy)&&Array.isArray(fragments)&&fragments.length>=2&&fragments.length<=3&&sha(policySha256)&&sha(associationReviewSha256)&&(value===0||value===1),"CONDITIONAL_SCOPE");
 const group=fragments[0].groupId,rows=fragments.map(f=>{need(f.groupId===group,"CROSS_GROUP");return validateCanonicalPreFragment(policy,f);});
 need(unique(rows.map(x=>x.horizon))&&unique(rows.map(x=>x.releaseRowId))&&rows.every(x=>x.split===rows[0].split&&x.cohortBucket===rows[0].cohortBucket)&&rows.some(x=>x.horizon==="T-24h")&&rows.some(x=>x.horizon==="T-6h"),"CONDITIONAL_ASSOCIATION");
 const order=Object.keys(horizons),settled=rows.map(x=>({...x,censoring:"censored",qualityFlags:x.qualityFlags|0x10000000})).sort((a,b)=>order.indexOf(a.horizon)-order.indexOf(b.horizon)),t6=settled.find(x=>x.horizon==="T-6h");
 const packet={schema:"v39.phase6.phase7-derived-release-packet.v1",packetId:group,contractVersion:policy.contract.version,featureDictionarySha256:policy.contract.featureDictionarySha256,rows:settled},packetSha256=researchDigest(packet);
 const bundle={schema:"v39.phase7.conditional-schedule-derived-bundle.v1",packet,paired:{schema:"v39.phase7.paired-derived-association-reviewed.v1",packetSha256,reviewEvidenceSha256:associationReviewSha256,groups:[{groupId:group,split:t6.split,rows:settled.map(x=>({horizon:x.horizon,releaseRowId:x.releaseRowId}))}],sourceMappingPersisted:false,approvedForUse:true},conditional:{schema:"v39.phase7.conditional-schedule-target.v1",policySha256,derivedPacketSha256:packetSha256,targetName:"provider_schedule_revision_abs_ge_15_min",primaryHorizon:"T-6h",assessment:"FIRST_T_PLUS_2H",physicalGateOutCertified:false,rows:[{releaseRowId:t6.releaseRowId,value,censoring:"observed"}]}};
 const bytes=canonicalResearchBytes(bundle);need(Buffer.byteLength(bytes)<=196608,"BUNDLE_SIZE");
 // Draft: association/target still require the existing authenticated POST
 // receipt and durable independent storage readback.
 return freeze({bundle,bytes,bundleSha256:researchDigest(bundle),rowCount:settled.length,researchExpiryUtc:policy.contract.researchExpiryUtc,durableCommitVerified:false});
}


// Connect the canonical builder to the installed Phase7 same-transaction
// admission. The existing authenticated Stage14 caller owns the source,
// selected field proof, V0088 task fence and snapshot insertion. This
// primitive grants no authority, creates no approval, and does not COMMIT.
const one=q=>{need(q?.rowCount===1&&q.rows?.length===1,"EXACT_DB_ROW");return q.rows[0];};
const dbClock=x=>{need(x instanceof Date&&Number.isFinite(x.getTime()),"DATABASE_CLOCK");return x.getTime();};
const dbIso=x=>new Date(dbClock(x)).toISOString();
const snapshotId=x=>typeof x==="string"&&/^[1-9][0-9]{0,17}$/.test(x);
export async function persistCanonicalPreInTransaction(c,{policy,scope,features,separatelyVerifiedFields=[],preparedFragment,insertSnapshot}){
 need(policies.has(policy)&&typeof insertSnapshot==="function"&&obj(scope)&&sha(scope.queryDigestSha256)&&sha(scope.sourceResponseSha256)&&uuid(scope.populationQueryId)&&typeof scope.flightInstanceId==="string"&&/^[A-Za-z0-9_.:|-]{5,200}$/.test(scope.flightInstanceId)&&sha(scope.frameSha256)&&sha(scope.configSha256)&&typeof scope.selectedTVersion==="string"&&scope.selectedTVersion.length>0,"BOUND_SCOPE");
 const before=one(await c.query("SELECT clock_timestamp() AS at,transaction_timestamp() AS tx,current_setting('transaction_isolation') AS isolation,current_setting('transaction_read_only') AS ro"));
 const at=dbClock(before.at),cutoff=clock(scope.cutoffUtc),expiry=clock(scope.sourceExpiresAtUtc),issued=clock(scope.issuedAtUtc);
 need(before.isolation==="serializable"&&before.ro==="off"&&issued>=dbClock(before.tx)&&issued<=at&&at+2000<Math.min(cutoff,expiry),"SAME_LIVE_TRANSACTION");
 if(preparedFragment!==undefined)need(exact(preparedFragment,["packetId","rowId","packetSha256"])&&uuid(preparedFragment.packetId)&&uuid(preparedFragment.rowId)&&preparedFragment.packetId!==preparedFragment.rowId&&sha(preparedFragment.packetSha256),"PREPARED_FRAGMENT");
 const draft=buildCanonicalPreFragment(policy,{...scope,transformedAtUtc:new Date(at).toISOString()},features,{separatelyVerifiedFields,...(preparedFragment?{packetId:preparedFragment.packetId,rowId:preparedFragment.rowId}:{})});
 // Preserve the adopted full-parity storage requirement. Optional missing
 // values under resolved dispositions are not a veto. Unresolved rights
 // or actual observed-value loss are not silently relabeled as success.
 need(draft.fullParityCandidate,"UNRESOLVED_PARITY_OR_RIGHTS");
 if(preparedFragment)need(draft.packetSha256===preparedFragment.packetSha256,"PREPARED_FRAGMENT_DRIFT");
 const id=await insertSnapshot(c);
 need(snapshotId(id),"SNAPSHOT_INSERT");
 const s=one(await c.query("SELECT id::text AS id,flight_instance_id,horizon,prediction_state,population_query_id,fids_response_hash,selected_t_milestone_utc,selected_t_version,prediction_cutoff_utc,frame_hash,config_hash,features_json,missingness_flags,population_member_id IS NOT NULL AS has_member FROM clean.flight_snapshots WHERE id=$1::bigint",[id]));
 need(s.id===id&&s.flight_instance_id===scope.flightInstanceId&&s.horizon===scope.horizon&&s.prediction_state==="PRE_DEPARTURE"&&s.population_query_id===scope.populationQueryId&&s.fids_response_hash===scope.sourceResponseSha256&&dbIso(s.selected_t_milestone_utc)===scope.selectedNativeTUtc&&s.selected_t_version===scope.selectedTVersion&&dbIso(s.prediction_cutoff_utc)===scope.cutoffUtc&&s.frame_hash===scope.frameSha256&&s.config_hash===scope.configSha256&&s.has_member===true,"SNAPSHOT_BINDING");
 // The PRE snapshot and derived fragment must represent the same selected
 // as-of fields. Compare the existing snapshot representation, not another
 // feature dictionary or copy of the raw provider response.
 const sortFields=xs=>xs.slice().sort((a,b)=>a.name.localeCompare(b.name));
 need(Array.isArray(s.features_json)&&s.features_json.every(x=>exact(x,["name","value"]))&&canonicalResearchBytes(sortFields(s.features_json))===canonicalResearchBytes(sortFields(features.map(x=>({name:x.featureName,value:x.value??null})))),"SNAPSHOT_FEATURE_DRIFT");
 // Do not persist even a lawful Packet B candidate if its associated
 // operational snapshot already misstates a selected field as present or
 // missing. Compare on the SAME existing V0088 transaction before calling
 // the Phase7 fragment writer, not only after the irreversible COMMIT.
 const expectedMissingness=Object.fromEntries(features.map(f=>
  [f.featureName,f.value===null||f.value===undefined?"missing":null]));
 need(researchDigest(s.missingness_flags)===researchDigest(expectedMissingness),
  "SNAPSHOT_MISSINGNESS_DRIFT");
 const row=draft.packet.rows[0],r=policy.review;
 const z=one(await c.query("SELECT group_id::text AS group_id,expires_at_utc FROM phase7_private.persist_bound_pre_fragment_v39($1,$2,$3::bigint,$4::uuid,$5::uuid,$6,$7,$8,$9,$10,$11,$12::timestamptz,$13::timestamptz,$14,$15::timestamptz)",[r.manifestSha256,scope.queryDigestSha256,id,randomUUID(),row.releaseRowId,r.contractSha256,r.profileSha256,r.rightsSha256,policy.reviewSha256,Buffer.from(draft.bytes),draft.packetSha256,scope.issuedAtUtc,scope.sourceExpiresAtUtc,r.mappingHours,r.researchExpiryUtc]));
 const end=dbClock(z.expires_at_utc);
 need(uuid(z.group_id)&&end>at&&end<=Math.min(expiry,issued+r.mappingHours*3600000,clock(r.researchExpiryUtc)),"LINK_EXPIRY");
 return freeze({snapshotId:id,rowId:row.releaseRowId,groupId:z.group_id,packetSha256:draft.packetSha256,bytes:draft.bytes,researchExpiryUtc:r.researchExpiryUtc,temporaryLinkExpiresAtUtc:new Date(end).toISOString(),cutoffUtc:scope.cutoffUtc,sourceExpiresAtUtc:scope.sourceExpiresAtUtc,commitVerified:false});
}

// Exact, separate read-only committed-fragment readback. The caller uses
// the existing commissioned Phase7 reader; its actor/ACL commissioning
// remains outside this byte comparison. A late read is not on-time proof.
export async function readCanonicalCommittedPre(c,receipt){
 need(receipt&&uuid(receipt.rowId)&&uuid(receipt.groupId)&&sha(receipt.packetSha256)&&typeof receipt.bytes==="string"&&createHash("sha256").update(receipt.bytes).digest("hex")===receipt.packetSha256,"READBACK_RECEIPT");
 const state=one(await c.query("SELECT current_setting('transaction_read_only') AS ro"));
 need(state.ro==="on","READBACK_READ_ONLY");
 const r=one(await c.query("SELECT group_id::text AS group_id,packet_sha256,packet_bytes,research_expiry_utc,clock_timestamp() AS at FROM phase7_private.pre_fragment_v39 WHERE row_id=$1::uuid AND research_expiry_utc>clock_timestamp()",[receipt.rowId]));
 need(r.group_id===receipt.groupId&&r.packet_sha256===receipt.packetSha256&&Buffer.isBuffer(r.packet_bytes)&&r.packet_bytes.equals(Buffer.from(receipt.bytes))&&dbIso(r.research_expiry_utc)===receipt.researchExpiryUtc,"COMMITTED_FRAGMENT_MISMATCH");
 const observed=dbClock(r.at);
 if(receipt.beforeCommitAtUtc!==undefined)need(observed>=clock(receipt.beforeCommitAtUtc),"COMMITTED_FRAGMENT_CLOCK_REGRESSION");
 return Object.freeze({status:"COMMITTED_FRAGMENT_READBACK",fragmentVerified:true,onTimeReadback:observed<clock(receipt.cutoffUtc)&&observed<clock(receipt.sourceExpiresAtUtc),observedAtUtc:new Date(observed).toISOString(),scientificLabelQualified:false});
}


// W075/S039: exact lawfully retained Packet B bytes, independently read
// by the existing Phase7 fragment reader. No lookup by flight/source/task,
// no live PRE link, no raw read. The caller must supply the exact opaque
// reference from independently authenticated association/commit evidence.
// This mechanical read is NOT authority to associate a POST or write a label.
const validRetainedReference=x=>exact(x,["rowId","groupId","packetSha256","horizon"])&&uuid(x.rowId)&&uuid(x.groupId)&&sha(x.packetSha256)&&Object.hasOwn(horizons,x.horizon);
function validateRetainedRow(policy,ref,v){
 need(v&&v.row_id===ref.rowId&&v.group_id===ref.groupId&&v.horizon===ref.horizon&&v.contract_sha256===policy.review.contractSha256&&v.profile_sha256===policy.review.profileSha256&&v.packet_sha256===ref.packetSha256&&dbIso(v.research_expiry_utc)===policy.contract.researchExpiryUtc&&Buffer.isBuffer(v.packet_bytes)&&v.packet_bytes.length>0&&createHash("sha256").update(v.packet_bytes).digest("hex")===ref.packetSha256,"RETAINED_FRAGMENT_IDENTITY");
 const packet=JSON.parse(v.packet_bytes.toString("utf8")),fragment={groupId:ref.groupId,contractSha256:v.contract_sha256,profileSha256:v.profile_sha256,packetSha256:ref.packetSha256,packet};
 const row=validateCanonicalPreFragment(policy,fragment);
 need(canonicalResearchBytes(packet)===v.packet_bytes.toString("utf8")&&row.releaseRowId===ref.rowId&&row.horizon===ref.horizon&&row.cohortBucket===v.cohort_bucket&&row.split===v.split,"RETAINED_FRAGMENT_BYTES");
 return freeze(fragment);
}
async function retainedFragmentClock(c,expectedLogin,expiry){
  const a=one(await c.query("SELECT current_database() AS db,current_user AS actor,session_user AS login,current_setting('transaction_read_only') AS ro,current_setting('server_version_num')::int AS ver,pg_is_in_recovery() AS replica,clock_timestamp() AS at,r.rolsuper,r.rolcreaterole,r.rolcreatedb,r.rolbypassrls,r.rolreplication,r.rolinherit,has_table_privilege(current_user,'phase7_private.pre_fragment_v39','SELECT') AS can_read,has_any_column_privilege(current_user,'phase7_private.pre_fragment_v39','INSERT,UPDATE') OR has_table_privilege(current_user,'phase7_private.pre_fragment_v39','DELETE,TRUNCATE') AS can_mutate FROM pg_roles r WHERE r.rolname=session_user"));
  const at=dbClock(a.at);
  need(restrictedSessionDatabaseMatches(c,a.db)&&a.actor===productionActors.FRAGMENT_READER.group&&a.login===expectedLogin&&a.ro==="on"&&a.ver>=160000&&a.ver<170000&&a.can_read===true&&[a.replica,a.rolsuper,a.rolcreaterole,a.rolcreatedb,a.rolbypassrls,a.rolreplication,a.rolinherit,a.can_mutate].every(v=>v===false)&&at<expiry,"RETAINED_FRAGMENT_ACTOR_OR_EXPIRY");
 return at;
}
// One bounded read of exact opaque references, no source-link read or
// new association authority. A foreign/missing/expired peer cannot veto
// independently valid fragments. Conflicting pins for one row hold both.
export async function readRetainedCanonicalPreBatch({reader,expectedLogin,policy,references,assertCommissioned,signal}){
 need(policies.has(policy)&&typeof reader?.connect==="function"&&typeof expectedLogin==="string"&&/^phase7_[a-z0-9_]{6,60}$/.test(expectedLogin)&&expectedLogin!==productionActors.FRAGMENT_READER.login&&typeof assertCommissioned==="function"&&typeof signal?.aborted==="boolean"&&Array.isArray(references)&&references.length<=96,"RETAINED_FRAGMENT_SCOPE");
 const refs=new Map(),conflicts=new Set();let rejected=0;
 for(let index=0;index<references.length;index++){
  let ref=null;
  try{
   const slot=Object.getOwnPropertyDescriptor(references,String(index));
   const input=slot?.enumerable&&Object.hasOwn(slot,"value")?slot.value:null;
   if(input&&[Object.prototype,null].includes(Object.getPrototypeOf(input))){
    const keys=["rowId","groupId","packetSha256","horizon"];
    const ds=Object.getOwnPropertyDescriptors(input);
    if(Reflect.ownKeys(ds).length===keys.length&&keys.every(k=>ds[k]?.enumerable&&Object.hasOwn(ds[k],"value"))){
     const captured=Object.fromEntries(keys.map(k=>[k,ds[k].value]));
     if(validRetainedReference(captured))ref=Object.freeze(captured);
    }
   }
  }catch{/* untrusted optional reference cannot cancel valid peers */}
  if(!ref){rejected++;continue;}
  if(conflicts.has(ref.rowId)){rejected++;continue;}
  const prior=refs.get(ref.rowId);
  if(prior){
   if(researchDigest(prior)!==researchDigest(ref)){refs.delete(ref.rowId);conflicts.add(ref.rowId);rejected+=2;}
   else rejected++;
   continue;
  }
  refs.set(ref.rowId,ref);
 }
 const result=(status,fragments=[],observedAtUtc=null,missing=0)=>{
  const out={status,selected:references.length,verified:fragments.length,rejected,missing,conflicts:conflicts.size,observedAtUtc,providerCalls:0,databaseWrites:0,scientificLabelQualified:false,originalPreRead:false};
  Object.defineProperty(out,"privateFragments",{value:Object.freeze(fragments),enumerable:false});return Object.freeze(out);
 };
 if(signal.aborted||await assertCommissioned()!==true||signal.aborted)return result("RETAINED_FRAGMENT_HOLD");
 if(!refs.size)return result(rejected?"RETAINED_FRAGMENT_PARTIAL_READBACK":"NO_DUE_WORK");
 const expiry=clock(policy.contract.researchExpiryUtc),c=await reader.connect();
 let begun=false,rollback=false;
 try{
  begun=true;await c.query("BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY");
  await c.query("SET LOCAL statement_timeout='12000ms'; SET LOCAL lock_timeout='1500ms'");
  const at=await retainedFragmentClock(c,expectedLogin,expiry);
  // SQL binds all four opaque pins before returning any packet bytes.
  const wanted=[...refs.values()];
  const z=await c.query("SELECT f.row_id::text AS row_id,f.group_id::text AS group_id,f.horizon,f.cohort_bucket,f.split,f.contract_sha256,f.profile_sha256,f.research_expiry_utc,f.packet_sha256,f.packet_bytes FROM phase7_private.pre_fragment_v39 f JOIN unnest($1::uuid[],$2::uuid[],$3::text[],$4::text[]) AS r(row_id,group_id,packet_sha256,horizon) ON f.row_id=r.row_id AND f.group_id=r.group_id AND f.packet_sha256=r.packet_sha256 AND f.horizon=r.horizon WHERE f.research_expiry_utc>clock_timestamp() AND f.contract_sha256=$5 AND f.profile_sha256=$6 AND octet_length(f.packet_bytes) BETWEEN 1 AND 196608",[wanted.map(x=>x.rowId),wanted.map(x=>x.groupId),wanted.map(x=>x.packetSha256),wanted.map(x=>x.horizon),policy.review.contractSha256,policy.review.profileSha256]);
  need(Array.isArray(z?.rows)&&z.rowCount===z.rows.length&&z.rows.length<=refs.size,"RETAINED_FRAGMENT_COUNT");
  const found=new Set(),fragments=[];
  for(const v of z.rows){
   need(refs.has(v.row_id)&&!found.has(v.row_id),"RETAINED_FRAGMENT_FOREIGN_ROW");found.add(v.row_id);
   try{fragments.push(validateRetainedRow(policy,refs.get(v.row_id),v));}catch{rejected++;}
  }
  const end=dbClock(one(await c.query("SELECT clock_timestamp() AS at")).at);
  need(end>=at&&end<expiry&&end-at<=120000,"RETAINED_FRAGMENT_CLOCK");
  rollback=true;await c.query("ROLLBACK");begun=false;
  if(signal.aborted||await assertCommissioned()!==true||signal.aborted)return result("RETAINED_FRAGMENT_HOLD");
  const missing=refs.size-found.size;
  return result(rejected||missing?"RETAINED_FRAGMENT_PARTIAL_READBACK":"RETAINED_FRAGMENT_BATCH_EXACT_READBACK_NO_GO",fragments,new Date(end).toISOString(),missing);
 }finally{try{if(begun&&!rollback)await c.query("ROLLBACK")}finally{c.release(true)}}
}
// The actual retained PRE and actual POST are assembled for the existing
// independent association reviewer, not qualified by caller-supplied flags.
// No original PRE read, new mapping, paid operation, or label publication.
// One retained-fragment snapshot and one actual signed-route POST readback;
// independently missing or conflicting peers do not veto valid evidence.
const detachedEvidenceReadbacks=new WeakSet();
export function requireDetachedAssociationEvidence(result){
 need(detachedEvidenceReadbacks.has(result),"ACTUAL_DETACHED_ASSOCIATION_EVIDENCE_REQUIRED");
 return result.privateEvidence;
}
export function labelCandidateCounts(drafts){
 const counts={};
 for(const d of drafts){
  const status=/^[A-Z_]{1,64}$/.test(d?.status??"")?d.status:"OTHER";
  counts[status]=(counts[status]??0)+1;
 }
 return counts;
}
export async function readDetachedAssociationEvidence({reader,expectedLogin,policy,readPostDrafts,entries,assertCommissioned,signal}){
 need(policies.has(policy)&&typeof readPostDrafts==="function"&&Array.isArray(entries)&&entries.length>=1&&entries.length<=96&&typeof assertCommissioned==="function"&&typeof signal?.aborted==="boolean","ASSOCIATION_EVIDENCE_SCOPE");
 const refs=new Map(),conflicts=new Set();let rejected=0;
 for(const raw of entries){
  if(!exact(raw,["reference","member"])||!validRetainedReference(raw.reference)||raw.reference.horizon!=="T-6h"||!obj(raw.member)||raw.member.packetId!==raw.reference.groupId||raw.member.horizon!=="T-6h"){rejected++;continue}
  const e=structuredClone(raw),id=e.reference.groupId;
  if(conflicts.has(id)){rejected++;continue}
  if(refs.has(id)){if(researchDigest(refs.get(id))!==researchDigest(e)){refs.delete(id);conflicts.add(id);rejected+=2}else rejected++;continue}
  refs.set(id,e);
 }
 const postConflicts=new Set();
 const finish=(status,items=[],observedAtUtc=null,missing=0)=>{
  const out={status,selected:entries.length,evidenceReady:items.length,rejected,missing,conflicts:conflicts.size+postConflicts.size,observedAtUtc,associationVerified:false,labelQualified:false,physicalGateOutVerified:false,originalPreRead:false,providerCalls:0,databaseWrites:0};
  Object.defineProperty(out,"privateEvidence",{value:Object.freeze(items),enumerable:false});const stable=Object.freeze(out);detachedEvidenceReadbacks.add(stable);return stable;
 };
 const admitted=async()=>!signal.aborted&&await assertCommissioned()===true&&!signal.aborted;
 if(!await admitted())return finish("ASSOCIATION_EVIDENCE_HOLD");
 if(!refs.size)return finish("ASSOCIATION_EVIDENCE_NO_ELIGIBLE_REFS");
 const fragmentRead=await readRetainedCanonicalPreBatch({reader,expectedLogin,policy,references:[...refs.values()].map(e=>e.reference),assertCommissioned,signal});
 if(fragmentRead.status==="RETAINED_FRAGMENT_HOLD"||!await admitted())return finish("ASSOCIATION_EVIDENCE_HOLD");
 const eligible=new Map();
 for(const fragment of fragmentRead.privateFragments){
  const e=refs.get(fragment.groupId);
  if(e&&e.reference.packetSha256===fragment.packetSha256&&e.reference.rowId===fragment.packet.rows[0].releaseRowId)eligible.set(fragment.groupId,{e,fragment});
 }
 if(!eligible.size)return finish("ASSOCIATION_EVIDENCE_PRE_UNAVAILABLE",[],fragmentRead.observedAtUtc,refs.size);
 const post=await readPostDrafts([...eligible.values()].map(x=>x.e.member));
 if(post?.status!=="DETACHED_POST_PRIVATE_COMPARISON_DRAFTS_NO_GO"||!post.privateOriginal||!Array.isArray(post.privateDrafts)||!await admitted())return finish("ASSOCIATION_EVIDENCE_POST_UNAVAILABLE",[],null,refs.size);
 const observed=clock(post.observedAtUtc),prior=clock(fragmentRead.observedAtUtc);
 need(observed>=prior&&observed<clock(policy.contract.researchExpiryUtc)&&observed<clock(post.privateOriginal.sourceExpiresAtUtc),"ASSOCIATION_EVIDENCE_CLOCK");
 // Why a record did or did not get a label: counts only, never a flight.
 console.log("UV022_LABEL_CANDIDATES "+JSON.stringify(labelCandidateCounts(post.privateDrafts)));
 const byGroup=new Map(),seen=new Set();
 // An unexpected group is still a broken route/scope contract. Repeated
 // drafts for an expected group invalidate that group alone; never select
 // a first/last winner or discard independently exact retained peers.
 need(post.privateDrafts.length<=192,"ASSOCIATION_EVIDENCE_POST_SCOPE");
 // The same outcome per record, kept so a missing label can be explained.
 for(const id of eligible.keys()){
  const draft=post.privateDrafts.find(d=>d?.packetId===id);
  noteLabelStatus(id,draft?.status??"NO_OUTCOME_DRAFT",policy.contract.researchExpiryUtc);
  if(draft?.reportedState)noteLabelStatus(id,draft.reportedState,policy.contract.researchExpiryUtc);
  if(draft?.estimateState)noteLabelStatus(id,draft.estimateState,policy.contract.researchExpiryUtc);
 }
 for(const draft of post.privateDrafts){
  const x=eligible.get(draft?.packetId);
  if(!x)fail("ASSOCIATION_EVIDENCE_POST_SCOPE");
  if(seen.has(draft.packetId)){
   byGroup.delete(draft.packetId);postConflicts.add(draft.packetId);continue;
  }
  seen.add(draft.packetId);
  if(draft.status!=="OBSERVED_CONDITIONAL_TARGET_DRAFT"||draft.outcomeDraft?.packetId!==draft.packetId||draft.physicalGateOutVerified!==false||![0,1].includes(draft.outcomeDraft.value)||x.e.member.postFrameSha256!==post.privateOriginal.frameSha256||x.e.member.manifestSha256!==post.privateOriginal.manifestSha256)continue;
  byGroup.set(draft.packetId,freeze({reference:x.e.reference,fragment:x.fragment,member:x.e.member,postOriginal:post.privateOriginal,draft}));
 }
 const items=[...byGroup.values()];
 return finish(items.length===refs.size&&!rejected?"ASSOCIATION_EVIDENCE_PRIVATE_NO_GO":"ASSOCIATION_EVIDENCE_PARTIAL_NO_GO",items,post.observedAtUtc,refs.size-items.length);
}
// The original single-reference API shares the exact same reader and
// retains its strict refusal behavior; no second implementation.
export async function readRetainedCanonicalPreFragment({reference,...config}){
 need(validRetainedReference(reference),"RETAINED_FRAGMENT_SCOPE");
 const batch=await readRetainedCanonicalPreBatch({...config,references:[reference]});
 if(batch.status==="RETAINED_FRAGMENT_HOLD")return Object.freeze({status:"RETAINED_FRAGMENT_HOLD",fragmentVerified:false,providerCalls:0,databaseWrites:0});
 need(batch.verified===1,"RETAINED_FRAGMENT_IDENTITY");
 const out={status:"RETAINED_FRAGMENT_EXACT_READBACK_NO_GO",fragmentVerified:true,observedAtUtc:batch.observedAtUtc,providerCalls:0,databaseWrites:0,scientificLabelQualified:false,originalPreRead:false};
 Object.defineProperty(out,"privateFragment",{value:batch.privateFragments[0],enumerable:false});return Object.freeze(out);
}

// S012: existing independently reviewed standalone T6 receipt-pair
// envelope. Never invent T24/T90 to satisfy a paired dataset shape.
// The receipt verifier must supply these exact authenticated digests;
// this pure assembler checks association/shape, not signer authority.
export function buildStandaloneConditionalBundle(policy,fragment,association){
 const fields=["policySha256","reviewEvidenceSha256","preReceiptSha256","postReceiptSha256","preCommitReceiptSha256","committedPostScopeSha256","sourceFreezeReviewSha256","missingT24ReviewSha256"];
 need(policies.has(policy)&&exact(association,[...fields,"originalPacketSha256","missingT24Class","value"])&&fields.every(k=>sha(association[k]))&&association.originalPacketSha256===fragment?.packetSha256&&association.preReceiptSha256!==association.postReceiptSha256&&isT24Class(association.missingT24Class)&&(association.value===0||association.value===1),"STANDALONE_RECEIPT_SCOPE");
 const original=validateCanonicalPreFragment(policy,fragment);
 need(original.horizon==="T-6h","STANDALONE_T6_ONLY");
 const row={...original,censoring:"censored",qualityFlags:original.qualityFlags|0x10000000};
 const packet={schema:"v39.phase6.phase7-derived-release-packet.v1",packetId:fragment.groupId,contractVersion:policy.contract.version,featureDictionarySha256:policy.contract.featureDictionarySha256,rows:[row]};
 const packetSha256=researchDigest(packet),a=association;
 const bundle={schema:"v39.phase7.conditional-schedule-derived-bundle.v1",packet,paired:{schema:"v39.phase7.standalone-t6-receipt-pair-association.v1",packetSha256,reviewEvidenceSha256:a.reviewEvidenceSha256,preReceiptSha256:a.preReceiptSha256,postReceiptSha256:a.postReceiptSha256,preCommitReceiptSha256:a.preCommitReceiptSha256,committedPostScopeSha256:a.committedPostScopeSha256,sourceFreezeReviewSha256:a.sourceFreezeReviewSha256,missingT24ReviewSha256:a.missingT24ReviewSha256,sourceMappingPersisted:false,approvedForUse:true},conditional:{schema:"v39.phase7.conditional-schedule-target.v1",policySha256:a.policySha256,derivedPacketSha256:packetSha256,targetName:"provider_schedule_revision_abs_ge_15_min",primaryHorizon:"T-6h",assessment:"FIRST_T_PLUS_2H",physicalGateOutCertified:false,rows:[{releaseRowId:row.releaseRowId,value:a.value,censoring:"observed"}]}};
 const bytes=canonicalResearchBytes(bundle);need(Buffer.byteLength(bytes)<=196608,"BUNDLE_SIZE");
 return freeze({bundle,bytes,bundleSha256:researchDigest(bundle),rowCount:1,researchExpiryUtc:policy.contract.researchExpiryUtc,receiptAuthorityVerifiedHere:false,durableCommitVerified:false});
}


// Existing Stage14 transaction integration. The authenticated scientific
// caller owns the exact signed permit, source binding, selected-field
// evidence and restricted writer connection. This function is NOT a
// substitute for that authentication, does not claim tasks or grant access,
// and never commits. V0088 holds its existing task fence in this transaction.
// Exact canonical vector, not merely a self-consistent digest. Missing
// values are real nulls in all sixteen slots, never absent slots or aliases.
function validateSnapshotFeatureVector(fields,missingness){
 canonicalResearchBytes({fields,missingness});
 need(Array.isArray(fields)&&fields.length===FEATURE_NAMES.length&&
  exact(missingness,FEATURE_NAMES),"SNAPSHOT_VECTOR_SHAPE");
 let observed=0;
 const sourceFamilyCoverage=Object.fromEntries(Object.keys(PRE_SOURCE_SLOT_COUNTS).map(k=>[k,{observedSlots:0,missingSlots:0}]));
 for(let i=0;i<FEATURE_NAMES.length;i++){
  const name=FEATURE_NAMES[i],f=fields[i];
  need(exact(f,["name","value"])&&f.name===name,"SNAPSHOT_VECTOR_SHAPE");
  const v=f.value;
  need(missingness[name]===(v===null?"missing":null),"SNAPSHOT_VECTOR_MISSINGNESS");
  const family=sourceFamilyCoverage[PRE_FEATURE_SOURCES[name]];
  if(v===null){family.missingSlots++;continue;}
  need(validSelectedPreValue(name,v),"SNAPSHOT_VECTOR_VALUE");
  observed++;family.observedSlots++;
 }
 // Source-family counts originate from the actual read-back JSONB, never
 // from caller-supplied review flags. They do not independently certify
 // provider rights, original source authenticity or model eligibility.
 for(const value of Object.values(sourceFamilyCoverage))Object.freeze(value);
 return {canonicalFeatureSlots:FEATURE_NAMES.length,observedFeatureSlots:observed,missingFeatureSlots:FEATURE_NAMES.length-observed,
  sourceFamilyCoverage:Object.freeze(sourceFamilyCoverage)};
}
export function validateSelectedPreVector(scope,features){
 // Validate all sixteen selected slots and exact as-of source metadata
 // before any mutating admission function or transaction query.
 // Capture the exact source-selected material before the first await.
 // Neither a sparse array nor an accessor can substitute a slot; the
 // private copied dates cannot drift between snapshot and Packet B writes.
 need(Array.isArray(features)&&Object.getPrototypeOf(features)===Array.prototype&&
  features.length===FEATURE_NAMES.length&&Reflect.ownKeys(features).length===FEATURE_NAMES.length+1,"SNAPSHOT_VECTOR_SHAPE");
 const keys=["featureName","value","source","sourceVersion","informationAvailableAt"];
 features=FEATURE_NAMES.map((name,i)=>{
  const d=Object.getOwnPropertyDescriptor(features,String(i));
  need(d?.enumerable===true&&Object.hasOwn(d,"value")&&obj(d.value)&&
   [Object.prototype,null].includes(Object.getPrototypeOf(d.value))&&Reflect.ownKeys(d.value).length===keys.length,"SNAPSHOT_VECTOR_SHAPE");
  const entry=Object.fromEntries(keys.map(k=>{
   const v=Object.getOwnPropertyDescriptor(d.value,k);
   need(v?.enumerable===true&&Object.hasOwn(v,"value"),"SNAPSHOT_VECTOR_SHAPE");return [k,v.value];
  }));
  need(entry.featureName===name&&entry.value!==undefined,"SNAPSHOT_VECTOR_SHAPE");
  if(entry.informationAvailableAt instanceof Date){
   const at=Date.prototype.getTime.call(entry.informationAvailableAt);
   need(Number.isFinite(at),"SNAPSHOT_VECTOR_PROVENANCE");entry.informationAvailableAt=new Date(at);
  }
  return Object.freeze(entry);
 });
 const issuedClock=clock(scope.issuedAtUtc);
 need(features.every(f=>f.value===null?
  f.source===null&&f.sourceVersion===null&&f.informationAvailableAt===null:
  f.source===PRE_FEATURE_SOURCES[f.featureName]&&typeof f.sourceVersion==="string"&&f.sourceVersion.length>=5&&
  f.informationAvailableAt instanceof Date&&Number.isFinite(f.informationAvailableAt.getTime())&&
  f.informationAvailableAt.getTime()<=issuedClock&&
  (f.source!=="AERODATABOX_FIDS"||f.sourceVersion===scope.sourceResponseSha256)),"SNAPSHOT_VECTOR_PROVENANCE");
 const snapshotFeatures=features.map(x=>({name:x.featureName,value:x.value}));
 const missingness=Object.fromEntries(features.map(x=>[x.featureName,x.value===null?"missing":null]));
 validateSnapshotFeatureVector(snapshotFeatures,missingness);
 return freeze({features,snapshotFeatures,missingness});
}
export async function writeClaimedCanonicalPreInTransaction(c,{claim,scope,policy,features,separatelyVerifiedFields=[],preparedFragment}){
 need(obj(claim)&&snapshotId(claim.taskId)&&typeof claim.owner==="string"&&/^[A-Za-z0-9_.:-]{5,96}$/.test(claim.owner)&&typeof claim.generation==="string"&&/^[1-9][0-9]{0,18}$/.test(claim.generation)&&sha(claim.packetSha256)&&obj(scope)&&Object.hasOwn(horizons,scope.horizon),"CLAIM_SCOPE");
 const selected=validateSelectedPreVector(scope,features);
 features=selected.features;
 const {snapshotFeatures,missingness}=selected;
 const args=[claim.taskId,claim.owner,claim.generation,claim.packetSha256,scope.manifestSha256,scope.flightInstanceId,scope.horizon,scope.selectedNativeTUtc,scope.cutoffUtc,scope.populationQueryId,scope.sourceResponseSha256,scope.rightsSha256];
 const fenceSql="SELECT clean.phase5_cd_admit_stage14_pre_v39($1::bigint,$2,$3::bigint,$4,$5,$6,$7,$8::timestamptz,$9::timestamptz,$10,$11,$12) AS ok";
 const fence=async()=>{const r=one(await c.query("WITH admitted AS MATERIALIZED ("+fenceSql+") SELECT ok,clock_timestamp() AS at FROM admitted",args));need(r.ok===true,"CLAIM_FENCE");return dbClock(r.at);};
 const cutoff=clock(scope.cutoffUtc),expiry=clock(scope.sourceExpiresAtUtc),issued=clock(scope.issuedAtUtc);
 // Validate the transaction and clocks BEFORE calling the mutating
 // V0088 admission function. The existing caller must open the transaction.
 const initial=one(await c.query("SELECT current_setting('transaction_isolation') AS isolation,current_setting('transaction_read_only') AS ro,clock_timestamp() AS at,transaction_timestamp() AS tx"));
 const initialAt=dbClock(initial.at);
 need(initial.isolation==="serializable"&&initial.ro==="off"&&issued>=dbClock(initial.tx)&&issued<=initialAt&&initialAt+2000<Math.min(cutoff,expiry),"SAME_LIVE_TRANSACTION");
 // Serialize the existing immutable flight/horizon identity. No second
 // snapshot is permissible merely because a later observation retimes T.
 await c.query("SELECT pg_advisory_xact_lock(hashtext('p5-one-flight-pre'),hashtext($1))",[scope.flightInstanceId+"|"+scope.horizon]);
 const before=await fence();
 need(before>=initialAt&&before+2000<Math.min(cutoff,expiry),"CLAIM_DEADLINE");
 const exists=await c.query("SELECT id FROM clean.flight_snapshots WHERE flight_instance_id=$1 AND horizon=$2 AND prediction_state='PRE_DEPARTURE' LIMIT 2",[scope.flightInstanceId,scope.horizon]);
 need(exists.rowCount===0,"EXISTING_PRE_NO_OVERWRITE");
 // The original 16-slot values and missingness are compared to actual
 // committed JSONB on the existing independent PRE readback connection.
 // Canonical digests compare JSON keys independent of PostgreSQL ordering;
 // no raw source value is exposed in an operator receipt or separate table.
 const snapshotFeatureSha256=researchDigest(snapshotFeatures),
  snapshotMissingnessSha256=researchDigest(missingness);
 // Packet A temporary custody only: commit per-field source/time/proof
 // fingerprints in the SAME original Stage14 PRE write. Packet B remains
 // separately reviewed, derived and free of raw source-shaped values.
 const selectedFieldProvenance=Object.fromEntries(features.map(f=>[
  f.featureName,f.value===null?null:{
   source:f.source,
   sourceVersionSha256:createHash("sha256").update(f.sourceVersion).digest("hex"),
   availableAtUtc:f.informationAvailableAt.toISOString(),
   selectionSha256:selectedPreFeatureDigest(f)
  }
 ]));
 const provenance={builderVersion:"uv022-bound-pre-v1",
  populationQueryId:scope.populationQueryId,fidsResponseHash:scope.sourceResponseSha256,
  scheduleVersion:null,frameHash:scope.frameSha256,configHash:scope.configSha256,
  missingnessFlags:missingness,issuedAtUtc:scope.issuedAtUtc,selectedFieldProvenance};
 const snapshotProvenanceSha256=researchDigest(provenance);
 const receipt=await persistCanonicalPreInTransaction(c,{policy,scope,features,separatelyVerifiedFields,preparedFragment,insertSnapshot:async client=>{
  const r=one(await client.query("INSERT INTO clean.flight_snapshots(flight_instance_id,prediction_state,horizon,prediction_cutoff_utc,selected_t_milestone_utc,selected_t_version,population_query_id,fids_response_hash,schedule_version,frame_hash,config_hash,features_json,missingness_flags,builder_version,provenance_json) VALUES($1,'PRE_DEPARTURE',$2,$3,$4,$5,$6,$7,NULL,$8,$9,$10::jsonb,$11::jsonb,$12,$13::jsonb) ON CONFLICT(flight_instance_id,horizon,prediction_cutoff_utc) DO NOTHING RETURNING id::text AS id",[scope.flightInstanceId,scope.horizon,scope.cutoffUtc,scope.selectedNativeTUtc,scope.selectedTVersion,scope.populationQueryId,scope.sourceResponseSha256,scope.frameSha256,scope.configSha256,JSON.stringify(snapshotFeatures),JSON.stringify(missingness),provenance.builderVersion,JSON.stringify(provenance)]));
  return r.id;
 }});
 const after=await fence();
 need(after>=before&&after+2000<Math.min(cutoff,expiry),"FINAL_COMMIT_MARGIN");
 // Ephemeral same-process source-version pins allow the independent
 // postcommit reader to reconstruct exact observed selected-value digests
 // for *all sixteen* field slots. The writer alone creates these pins
 // from the already admitted signed/rights-reviewed selection. They are
 // never enumerable, stored, logged, inserted in Packet B or a long-term
 // source mapping; only aggregate proof counts leave the readback.
 const versionPins=Object.freeze(Object.fromEntries(features.map(f=>[
  f.featureName,f.value===null?null:f.sourceVersion
 ])));
 const out={...receipt,flightInstanceId:scope.flightInstanceId,horizon:scope.horizon,populationQueryId:scope.populationQueryId,sourceResponseSha256:scope.sourceResponseSha256,selectedNativeTUtc:scope.selectedNativeTUtc,selectedTVersion:scope.selectedTVersion,frameSha256:scope.frameSha256,configSha256:scope.configSha256,snapshotFeatureSha256,snapshotMissingnessSha256,snapshotProvenanceSha256,issuedAtUtc:scope.issuedAtUtc,beforeCommitAtUtc:new Date(after).toISOString()};
 Object.defineProperty(out,"privateSelectionSourceVersions",{value:versionPins,enumerable:false});
 return freeze(out);
}

// Reconstruct the six FIDS-native selected-value commitments from the
// independently committed original SHA. Optional NOAA, ADS-B and historical
// rows still require their separate signed/rights reviewers; no fabricated
// source verification or new provider/SQL call occurs here.
export function verifyNativeFidsOriginalSelection(fields,provenance,originalSha256){
 need(sha(originalSha256)&&obj(provenance)&&
  provenance.fidsResponseHash===originalSha256&&
  obj(provenance.selectedFieldProvenance),
  "SNAPSHOT_FIDS_ORIGINAL_BINDING");
 const versionSha256=createHash("sha256").update(originalSha256).digest("hex");
 let verified=0;
 for(const f of fields){
  if(!FEATURE_NAMES.slice(0,6).includes(f?.name))continue;
  const v=provenance.selectedFieldProvenance[f.name];
  if(f.value===null){need(v===null,"SNAPSHOT_FIDS_MISSINGNESS");continue;}
  need(exact(v,["source","sourceVersionSha256","availableAtUtc","selectionSha256"])&&
   v.source==="AERODATABOX_FIDS"&&
   v.sourceVersionSha256===versionSha256,
   "SNAPSHOT_FIDS_ORIGINAL_BINDING");
  const digest=selectedPreFeatureDigest({featureName:f.name,value:f.value,
   source:v.source,sourceVersion:originalSha256,
   informationAvailableAt:new Date(v.availableAtUtc)});
  need(digest===v.selectionSha256,"SNAPSHOT_FIDS_SELECTION_BINDING");
  verified++;
 }
 return Object.freeze({verifiedFidsSourceFields:verified,
  independentSourceRightsVerifiedHere:false,all16SourceParityVerifiedHere:false});
}
// Use the existing snapshot readback actor separately from the restricted
// Phase7 fragment reader. Neither actor needs expanded table grants.
export async function readClaimedCanonicalSnapshot(c,receipt){
 need(obj(receipt)&&snapshotId(receipt.snapshotId)&&typeof receipt.flightInstanceId==="string"&&Object.hasOwn(horizons,receipt.horizon)&&sha(receipt.snapshotFeatureSha256)&&sha(receipt.snapshotMissingnessSha256)&&sha(receipt.snapshotProvenanceSha256),"SNAPSHOT_READBACK_SCOPE");
 const ro=one(await c.query("SELECT current_setting('transaction_read_only') AS ro"));
 need(ro.ro==="on","READBACK_READ_ONLY");
 const r=one(await c.query("SELECT id::text AS id,flight_instance_id,horizon,prediction_state,population_query_id,fids_response_hash,selected_t_milestone_utc,selected_t_version,prediction_cutoff_utc,frame_hash,config_hash,features_json,missingness_flags,provenance_json,population_member_id IS NOT NULL AS has_member,created_at,clock_timestamp() AS at FROM clean.flight_snapshots WHERE flight_instance_id=$1 AND horizon=$2 AND prediction_state='PRE_DEPARTURE' LIMIT 2",[receipt.flightInstanceId,receipt.horizon]));
 const at=dbClock(r.at),created=dbClock(r.created_at);
 need(r.id===receipt.snapshotId&&r.flight_instance_id===receipt.flightInstanceId&&r.horizon===receipt.horizon&&r.prediction_state==="PRE_DEPARTURE"&&r.population_query_id===receipt.populationQueryId&&r.fids_response_hash===receipt.sourceResponseSha256&&dbIso(r.selected_t_milestone_utc)===receipt.selectedNativeTUtc&&r.selected_t_version===receipt.selectedTVersion&&dbIso(r.prediction_cutoff_utc)===receipt.cutoffUtc&&r.frame_hash===receipt.frameSha256&&r.config_hash===receipt.configSha256&&r.has_member===true&&created<=at&&at>=clock(receipt.beforeCommitAtUtc)&&
  researchDigest(r.features_json)===receipt.snapshotFeatureSha256&&
  researchDigest(r.missingness_flags)===receipt.snapshotMissingnessSha256&&
  researchDigest(r.provenance_json)===receipt.snapshotProvenanceSha256,
  "SNAPSHOT_READBACK_MISMATCH");
 const vector=validateSnapshotFeatureVector(r.features_json,r.missingness_flags);
 // PostgreSQL created_at is the transaction-start timestamp; true issue
 // time is recorded later with clock_timestamp(). Bound issuance between
 // transaction start and the existing precommit fence.
 // Verify actual committed source/time/proof commitments. An altered but
 // internally consistent receipt still cannot claim a future observation,
 // a missing field with observed provenance or a foreign source family.
 // This verifies committed provenance, not independent provider authenticity.
 const p=r.provenance_json,selected=p?.selectedFieldProvenance;
 need(obj(p)&&p.builderVersion==="uv022-bound-pre-v1"&&
  p.issuedAtUtc===receipt.issuedAtUtc&&created<=clock(p.issuedAtUtc)&&
  clock(p.issuedAtUtc)<=clock(receipt.beforeCommitAtUtc)&&
  clock(p.issuedAtUtc)<clock(receipt.cutoffUtc)&&
  obj(selected)&&exact(selected,FEATURE_NAMES),"SNAPSHOT_PROVENANCE_SHAPE");
 for(const f of r.features_json){
  const v=selected[f.name];
  if(f.value===null){need(v===null,"SNAPSHOT_PROVENANCE_MISSINGNESS");continue;}
  need(exact(v,["source","sourceVersionSha256","availableAtUtc","selectionSha256"])&&
   v.source===PRE_FEATURE_SOURCES[f.name]&&sha(v.sourceVersionSha256)&&
   sha(v.selectionSha256)&&clock(v.availableAtUtc)<=clock(p.issuedAtUtc),
   "SNAPSHOT_PROVENANCE_AS_OF");
 }
 const nativeProof=verifyNativeFidsOriginalSelection(r.features_json,p,receipt.sourceResponseSha256);
 let exactSelectedSourceValueReadback=false,observedReadbackSelectedSlots=0;
 // Compatibility with historical receipts: legacy readbacks remain
 // explicitly partial, never silently upgraded to all-family parity.
 // The live UV022 writer always supplies these ephemeral private pins.
 const d=Object.getOwnPropertyDescriptor(receipt,"privateSelectionSourceVersions");
 if(d!==undefined){
  const versions=d.enumerable===false&&Object.hasOwn(d,"value")?d.value:null;
  need(obj(versions)&&exact(versions,FEATURE_NAMES),"SNAPSHOT_PRIVATE_SOURCE_VERSION_SHAPE");
  for(const f of r.features_json){
   const version=versions[f.name],v=selected[f.name];
   if(f.value===null){need(version===null&&v===null,"SNAPSHOT_PRIVATE_SOURCE_VERSION_MISSINGNESS");continue;}
   need(typeof version==="string"&&version.length>=5&&version.length<=200&&
    createHash("sha256").update(version).digest("hex")===v.sourceVersionSha256,
    "SNAPSHOT_PRIVATE_SOURCE_VERSION_MISMATCH");
   const digest=selectedPreFeatureDigest({featureName:f.name,value:f.value,
    source:v.source,sourceVersion:version,informationAvailableAt:new Date(v.availableAtUtc)});
   need(digest===v.selectionSha256,"SNAPSHOT_PRIVATE_SELECTED_FIELD_DRIFT");
   observedReadbackSelectedSlots++;
  }
  exactSelectedSourceValueReadback=true;
 }
 return Object.freeze({status:"COMMITTED_SNAPSHOT_READBACK",snapshotVerified:true,
  exactSelectedSourceValueReadback,observedReadbackSelectedSlots,
  sourceOriginalAuthenticityIndependentlyCertifiedHere:false,
  ...nativeProof,
  selectedFieldProvenanceReadbackVerified:true,...vector,
  onTimeReadback:created<clock(receipt.cutoffUtc)&&created<clock(receipt.sourceExpiresAtUtc)&&at<clock(receipt.cutoffUtc)&&at<clock(receipt.sourceExpiresAtUtc),observedAtUtc:new Date(at).toISOString()});
}


// Validate the same retained V0116 representation for both association
// routes. This is a mechanical check of already-reviewed derived bytes,
// not authentication of an upstream signed PRE/POST receipt.
export function validateCanonicalConditionalBundle(policy,b){
 need(policies.has(policy),"BUNDLE_SHAPE");
 return validateConditionalBundleForContract(policy.contract,b);
}
// Internal shared validation; the protected legacy adapter additionally
// binds the exact already authenticated candidate bytes and contract.
function validateConditionalBundleForContract(c,b){
 need(exact(b,["schema","packet","paired","conditional"])&&b.schema==="v39.phase7.conditional-schedule-derived-bundle.v1","BUNDLE_SHAPE");
 const x=b.packet,a=b.paired,y=b.conditional;
 need(exact(x,["schema","packetId","contractVersion","featureDictionarySha256","rows"])&&x.schema==="v39.phase6.phase7-derived-release-packet.v1"&&uuid(x.packetId)&&x.contractVersion===c.version&&x.featureDictionarySha256===c.featureDictionarySha256&&Array.isArray(x.rows)&&x.rows.length>=1&&x.rows.length<=3,"BUNDLE_PACKET");
 const rows=x.rows.map(row=>validateUnlabelledResearchRow(c,row,true)),packetSha256=researchDigest(x),t6=rows.find(row=>row.horizon==="T-6h");
 need(t6&&unique(rows.map(row=>row.horizon))&&unique(rows.map(row=>row.releaseRowId))&&rows.every(row=>row.cohortBucket===t6.cohortBucket&&row.split===t6.split),"BUNDLE_MEMBER_SCOPE");
 need(obj(a)&&a.packetSha256===packetSha256&&sha(a.reviewEvidenceSha256)&&a.sourceMappingPersisted===false&&a.approvedForUse===true,"BUNDLE_ASSOCIATION");
 if(a.schema==="v39.phase7.standalone-t6-receipt-pair-association.v1"){
  const keys=["preReceiptSha256","postReceiptSha256","preCommitReceiptSha256","committedPostScopeSha256","sourceFreezeReviewSha256","missingT24ReviewSha256"];
  need(rows.length===1&&exact(a,["schema","packetSha256","reviewEvidenceSha256",...keys,"sourceMappingPersisted","approvedForUse"])&&keys.every(k=>sha(a[k]))&&a.preReceiptSha256!==a.postReceiptSha256,"STANDALONE_BUNDLE_SCOPE");
 }else{
  need(a.schema==="v39.phase7.paired-derived-association-reviewed.v1"&&rows.length>=2&&rows.some(row=>row.horizon==="T-24h")&&exact(a,["schema","packetSha256","reviewEvidenceSha256","groups","sourceMappingPersisted","approvedForUse"])&&Array.isArray(a.groups)&&a.groups.length===1,"WITNESSED_BUNDLE_SCOPE");
  const g=a.groups[0];
  need(exact(g,["groupId","split","rows"])&&g.groupId===x.packetId&&g.split===t6.split&&Array.isArray(g.rows)&&g.rows.length===rows.length&&rows.every(row=>g.rows.filter(z=>exact(z,["horizon","releaseRowId"])&&z.horizon===row.horizon&&z.releaseRowId===row.releaseRowId).length===1),"BUNDLE_GROUP_DRIFT");
 }
 need(exact(y,["schema","policySha256","derivedPacketSha256","targetName","primaryHorizon","assessment","physicalGateOutCertified","rows"])&&y.schema==="v39.phase7.conditional-schedule-target.v1"&&sha(y.policySha256)&&y.derivedPacketSha256===packetSha256&&y.targetName==="provider_schedule_revision_abs_ge_15_min"&&y.primaryHorizon==="T-6h"&&y.assessment==="FIRST_T_PLUS_2H"&&y.physicalGateOutCertified===false&&Array.isArray(y.rows)&&y.rows.length===1&&exact(y.rows[0],["releaseRowId","value","censoring"])&&y.rows[0].releaseRowId===t6.releaseRowId&&y.rows[0].censoring==="observed"&&(y.rows[0].value===0||y.rows[0].value===1),"BUNDLE_TARGET_BINDING");
 const bytes=canonicalResearchBytes(b);need(Buffer.byteLength(bytes)<=196608,"BUNDLE_SIZE");
 return Object.freeze({packetId:x.packetId,bytes,bundleSha256:createHash("sha256").update(bytes).digest("hex"),rowCount:rows.length,researchExpiryUtc:c.researchExpiryUtc,value:y.rows[0].value});
}
// The existing restricted storage roles and actual grants are unchanged.
// These checks do not commission a role or confer any scientific authority.
const bundleTable="phase7_private.derived_release_bundle_v39";
const bundleRoles={writer:productionActors.BUNDLE_WRITER.login,reader:productionActors.BUNDLE_READER.login};
async function bundleActor(c,readOnly,expiry){
 const row=one(await c.query("SELECT clock_timestamp() AS at,current_user actor,session_user login,current_setting('transaction_read_only') ro,current_database() db,pg_is_in_recovery() replica,r.rolsuper,r.rolcreaterole,r.rolcreatedb,r.rolbypassrls,r.rolreplication,EXISTS(SELECT 1 FROM pg_auth_members m WHERE m.member=r.oid) AS member,has_schema_privilege(current_user,'phase7_private','USAGE') AS can_use,has_schema_privilege(current_user,'phase7_private','CREATE') AS can_create,has_table_privilege(current_user,'phase7_private.derived_release_bundle_v39','SELECT') AS can_read,has_table_privilege(current_user,'phase7_private.derived_release_bundle_v39','INSERT') AS can_write,has_any_column_privilege(current_user,'phase7_private.derived_release_bundle_v39','SELECT') AS can_read_any,has_any_column_privilege(current_user,'phase7_private.derived_release_bundle_v39','INSERT') AS can_write_any,has_any_column_privilege(current_user,'phase7_private.derived_release_bundle_v39','UPDATE') AS can_update,has_any_column_privilege(current_user,'phase7_private.derived_release_bundle_v39','REFERENCES') AS can_reference,has_table_privilege(current_user,'phase7_private.derived_release_bundle_v39','DELETE,TRUNCATE,TRIGGER') AS can_mutate FROM pg_catalog.pg_roles r WHERE r.rolname=current_user"));
 const expected=readOnly?bundleRoles.reader:bundleRoles.writer,at=dbClock(row.at);
 need(row.actor===expected&&row.login===expected&&restrictedSessionDatabaseMatches(c,row.db)&&row.ro===(readOnly?"on":"off")&&row.can_use===true&&["replica","rolsuper","rolcreaterole","rolcreatedb","rolbypassrls","rolreplication","member","can_create","can_update","can_reference","can_mutate"].every(k=>row[k]===false)&&row.can_read===readOnly&&row.can_read_any===readOnly&&row.can_write===!readOnly&&row.can_write_any===!readOnly&&at<expiry,"BUNDLE_RESTRICTED_ACTOR_OR_EXPIRY");
 return at;
}
async function readExactBundle(pool,v,allowAbsent,notBefore=-Infinity){
 const c=await pool.connect();let rollbackAttempted=false;
 try{
  await c.query("BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY");
  await c.query("SET LOCAL statement_timeout='12000ms'");
  const expiry=clock(v.researchExpiryUtc),before=await bundleActor(c,true,expiry);
  need(before>=notBefore,"BUNDLE_CLOCK_REGRESSION");
  const q=await c.query("SELECT bundle_sha256,approval_sha256,row_count,research_expiry_utc,payload_bytes FROM "+bundleTable+" WHERE packet_id=$1",[v.packetId]);
  let state;
  if(q.rowCount===0&&allowAbsent)state="ABSENT";
  else{
   const z=one(q);
   need(z.bundle_sha256===v.bundleSha256&&z.approval_sha256===v.approvalSha256&&z.row_count===v.rowCount&&dbIso(z.research_expiry_utc)===v.researchExpiryUtc&&Buffer.isBuffer(z.payload_bytes)&&z.payload_bytes.equals(Buffer.from(v.bytes)),"BUNDLE_READBACK_CONFLICT");
   state="EXACT";
  }
  const after=await bundleActor(c,true,expiry);need(after>=before,"BUNDLE_CLOCK_REGRESSION");
  rollbackAttempted=true;await c.query("ROLLBACK");
  return {state,observedAtUtc:new Date(after).toISOString()};
 }finally{try{if(!rollbackAttempted)await c.query("ROLLBACK")}finally{c.release(true)}}
}


// Cross-wake exact durable readback for already-authenticated conditional
// candidates. One bounded restricted snapshot; no marker, writer, new
// mapping or grant. A digest alone never excludes a member.
async function readConditionalBundleBatch(reader,policy,candidates,signal){
 need(policies.has(policy)&&candidates instanceof Map&&candidates.size>=1&&candidates.size<=8&&!signal.aborted,"BUNDLE_BATCH_SCOPE");
 const expected=new Map();
 for(const [id,{entry:e}] of candidates){
  const v=validateCanonicalConditionalBundle(policy,e.bundle);
  need(v.packetId===id&&sha(e.approvalSha256),"BUNDLE_BATCH_IDENTITY");
  expected.set(id,{v,approvalSha256:e.approvalSha256,notBefore:e.mode==="SETTLE"?clock(e.reviewedAtUtc):-Infinity});
 }
 const c=await reader.connect();let rollbackAttempted=false;
 try{
  await c.query("BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY");
  await c.query("SET LOCAL statement_timeout='12000ms'; SET LOCAL lock_timeout='1500ms'");
  const expiry=clock(policy.contract.researchExpiryUtc),before=await bundleActor(c,true,expiry);
  const q=await c.query("SELECT packet_id::text AS packet_id,bundle_sha256,approval_sha256,row_count,research_expiry_utc,CASE WHEN octet_length(payload_bytes)<=196608 THEN payload_bytes ELSE NULL END AS payload_bytes FROM "+bundleTable+" WHERE packet_id=ANY($1::uuid[])",[[...expected.keys()]]);
  need(Array.isArray(q.rows)&&q.rowCount===q.rows.length&&q.rows.length<=expected.size&&new Set(q.rows.map(x=>x.packet_id)).size===q.rows.length&&q.rows.every(x=>expected.has(x.packet_id)),"BUNDLE_BATCH_CARDINALITY");
  const states=new Map([...expected.keys()].map(id=>[id,"ABSENT"]));
  for(const z of q.rows){
   const {v,approvalSha256,notBefore}=expected.get(z.packet_id);
   let exact=false;
   try{exact=before>=notBefore&&z.bundle_sha256===v.bundleSha256&&z.approval_sha256===approvalSha256&&z.row_count===v.rowCount&&dbIso(z.research_expiry_utc)===v.researchExpiryUtc&&Buffer.isBuffer(z.payload_bytes)&&z.payload_bytes.equals(Buffer.from(v.bytes))}catch{/* one malformed retained peer remains a conflict */}
   states.set(z.packet_id,exact?"EXACT":"CONFLICT");
  }
  const after=await bundleActor(c,true,expiry);need(after>=before&&!signal.aborted,"BUNDLE_BATCH_CLOCK_OR_STOP");
  rollbackAttempted=true;await c.query("ROLLBACK");
  return states;
 }finally{try{if(!rollbackAttempted)await c.query("ROLLBACK")}finally{c.release(true)}}
}

// Phase 7B P7-0 structural audit, not scientific acceptance or a release.
// No source data, persistent identity mapping, model training or test-label
// distribution is exposed. A conditional target is not physical gate-out.
// Observational Wilson 95% bounds apply only to the *retained* and
// independently verified development T6 conditional envelopes. They do not
// correct cluster dependence or measure prospective member opportunity yield.
const descriptiveWilson95=(ones,n)=>{
 need(Number.isSafeInteger(ones)&&Number.isSafeInteger(n)&&ones>=0&&n>=ones,"RESEARCH_QA_WILSON");
 if(n===0)return {observations:0,observedFraction:null,lower:null,upper:null};
 const z=1.959963984540054,q=z*z,p=ones/n,d=1+q/n;
 const center=(p+q/(2*n))/d;
 const spread=z*Math.sqrt(p*(1-p)/n+q/(4*n*n))/d;
 return {observations:n,observedFraction:p,lower:Math.max(0,center-spread),upper:Math.min(1,center+spread)};
};
export function auditCanonicalResearch({policy,fragments,bundles,conditionalPolicySha256,observedAtUtc}){
 need(policies.has(policy)&&Array.isArray(fragments)&&Array.isArray(bundles)&&fragments.length+bundles.length<=4096&&sha(conditionalPolicySha256),"RESEARCH_QA_SCOPE");
 need(clock(observedAtUtc)<clock(policy.contract.researchExpiryUtc),"RESEARCH_QA_EXPIRED");
 canonicalResearchBytes({fragments,bundles});
 const rows=new Map(),groups=new Map(),fragmentPackets=new Map(),bundlePackets=new Map(),targets=new Set(),developmentTargets=new Map();
 let duplicateFragments=0,duplicateBundles=0;
 const remember=(map,key,digest,why)=>{
  if(map.has(key)){need(map.get(key)===digest,why);return false}
  map.set(key,digest);return true;
 };
 const add=(group,row,settled)=>{
  const g=groups.get(group)??{split:row.split,cohort:row.cohortBucket,horizons:new Map()};
  need(g.split===row.split&&g.cohort===row.cohortBucket,"RESEARCH_QA_CROSS_SPLIT_GROUP");
  need(!g.horizons.has(row.horizon)||g.horizons.get(row.horizon)===row.releaseRowId,"RESEARCH_QA_GROUP_HORIZON_CONFLICT");
  g.horizons.set(row.horizon,row.releaseRowId);groups.set(group,g);
  const pre=settled?{...row,censoring:"not_due",qualityFlags:row.qualityFlags&~0x10000000}:row;
  const digest=researchDigest(pre),old=rows.get(row.releaseRowId);
  need(!old||(old.group===group&&old.digest===digest),"RESEARCH_QA_ROW_CONFLICT");
  if(!old)rows.set(row.releaseRowId,{group,digest,row:pre});
 };
 for(const f of fragments){
  need(exact(f,["groupId","contractSha256","profileSha256","packetSha256","packet"]),"RESEARCH_QA_FRAGMENT_SHAPE");
  const row=validateCanonicalPreFragment(policy,f);
  if(!remember(fragmentPackets,f.packet.packetId,researchDigest(f),"RESEARCH_QA_FRAGMENT_PACKET_CONFLICT")){duplicateFragments++;continue}
  add(f.groupId,row,false);
 }
 for(const b of bundles){
  const v=validateCanonicalConditionalBundle(policy,b);
  need(b.conditional.policySha256===conditionalPolicySha256,"RESEARCH_QA_TARGET_POLICY");
  if(!remember(bundlePackets,v.packetId,v.bundleSha256,"RESEARCH_QA_BUNDLE_CONFLICT")){duplicateBundles++;continue}
  for(const row of b.packet.rows)add(v.packetId,row,true);
  const id=b.conditional.rows[0].releaseRowId;
  need(!targets.has(id),"RESEARCH_QA_DUPLICATE_TARGET");targets.add(id);
  // Development-only target balance for P7-0 QA; the test set's outcomes
  // are deliberately never returned or used to tune a model.
  const targetRow=b.packet.rows.find(row=>row.releaseRowId===id);
  need(targetRow&&targetRow.horizon==="T-6h","RESEARCH_QA_TARGET_ROW");
  if(targetRow.split!=="test")developmentTargets.set(id,{split:targetRow.split,value:b.conditional.rows[0].value});
 }
 const splits=Object.fromEntries(["train","validation","test"].map(s=>[s,{groups:0,rows:0,conditionalEnvelopeRows:0,withoutConditionalEnvelope:0,horizons:{"T-24h":0,"T-6h":0,"T-90m":0}}]));
 const developmentFeatureMissingness=Object.fromEntries(policy.contract.features.map(f=>[f.name,{observed:0,missing:0}]));
 // The leading T6 target and its field availability must not be inflated
 // by a valid T24 comparator or optional T90 sibling from the same flight.
 const developmentT6FeatureAvailability=Object.fromEntries(policy.contract.features.map(f=>
  [f.name,{observed:0,missing:0,observedFractionOfRetainedT6:null}]));
 // A T6 row is not an independent study-day observation. Track flight-row
 // concentration only in development splits, keeping exact day identity
 // private and the six held-out test-day feature/label counts sealed.
 const developmentT6DayCounts={train:new Map(),validation:new Map()};
 // A labeled retained T6 member is not a random sample of the prospective
 // eligible population. Compare feature presence in T6 rows with and without
 // an independently verified conditional envelope, for development only.
 const developmentT6Selection=Object.fromEntries(["train","validation"].map(split=>
  [split,{withConditionalEnvelope:0,withoutConditionalEnvelope:0,
   features:Object.fromEntries(policy.contract.features.map(f=>[f.name,{
    observedWithEnvelope:0,missingWithEnvelope:0,
    observedWithoutEnvelope:0,missingWithoutEnvelope:0
   }]))}]));

 // These are observed retained day buckets, not an eligible denominator
 // or proof that each signed day produced a usable scientific observation.
 // Preserve the original 20/5/6 chronological split in one bounded audit.
 const distinctDays={train:new Set(),validation:new Set(),test:new Set()};
 for(const g of groups.values()){
  splits[g.split].groups++;
  distinctDays[g.split].add(g.cohort);
 }
 for(const [split,expectedDays] of [["train",20],["validation",5],["test",6]]){
  splits[split].expectedStudyDayBuckets=expectedDays;
  splits[split].distinctRetainedDayBuckets=distinctDays[split].size;
  splits[split].unrepresentedStudyDayBuckets=expectedDays-distinctDays[split].size;
 }
 for(const [id,{row}] of rows){
  const s=splits[row.split];s.rows++;s.horizons[row.horizon]++;
  if(targets.has(id))s.conditionalEnvelopeRows++;else s.withoutConditionalEnvelope++;
  if(row.split!=="test"&&row.horizon==="T-6h"){
   const days=developmentT6DayCounts[row.split],
    day=days.get(row.cohortBucket)??{retained:0,conditional:0,conditionalOnes:0};
   day.retained++;
   if(targets.has(id)){
    day.conditional++;
    // Development-only conditional target. Held-out test target values
    // never enter this concentration/sensitivity computation.
    const target=developmentTargets.get(id);
    need(target?.split===row.split&&[0,1].includes(target.value),
     "RESEARCH_QA_DAY_TARGET_SCOPE");
    if(target.value===1)day.conditionalOnes++;
   }
   days.set(row.cohortBucket,day);
   const selection=developmentT6Selection[row.split],labeled=targets.has(id);
   if(labeled)selection.withConditionalEnvelope++;else selection.withoutConditionalEnvelope++;
   for(const f of policy.contract.features){
    const key=(row.missingness[f.name]?"missing":"observed")+
     (labeled?"WithEnvelope":"WithoutEnvelope");
    selection.features[f.name][key]++;
   }
  }
  if(row.split!=="test")for(const f of policy.contract.features){
   const condition=row.missingness[f.name]?"missing":"observed";
   developmentFeatureMissingness[f.name][condition]++;
   if(row.horizon==="T-6h")developmentT6FeatureAvailability[f.name][condition]++;
  }
 }
 // P7-0 reproducibility without opening the held-out test target. This
 // fingerprint binds the reviewed profile, exact group/row membership,
 // feature/missingness bytes and whether a conditional envelope exists.
 // It intentionally excludes the conditional outcome value and any claimed
 // physical label. This is NOT an approved dataset/release fingerprint.
 const structuralFingerprintSha256=researchDigest({
  schema:"v39.uv022.p7-structural-only.v1",
  reviewSha256:policy.reviewSha256,
  conditionalPolicySha256,
  rows:[...rows.entries()].map(([releaseRowId,{group,digest}])=>({
   groupId:group,releaseRowId,rowSha256:digest,
   conditionalEnvelopePresent:targets.has(releaseRowId)
  })).sort((a,b)=>a.releaseRowId<b.releaseRowId?-1:a.releaseRowId>b.releaseRowId?1:0)
 });
 const developmentConditionalTargetBalance={train:{observedZero:0,observedOne:0},
  validation:{observedZero:0,observedOne:0}};
 for(const {split,value} of developmentTargets.values())
  developmentConditionalTargetBalance[split][value===0?"observedZero":"observedOne"]++;
 // Retained row coverage is measurable even when the prospective eligible
 // member or planned-window denominators have not been authenticated.
 const retainedT6ConditionalCoverage=Object.fromEntries(["train","validation","test"].map(split=>{
  const x=splits[split],n=x.horizons["T-6h"],settled=x.conditionalEnvelopeRows;
  need(settled<=n,"RESEARCH_QA_T6_LABEL_ACCOUNTING");
  return [split,{retainedT6Rows:n,settledConditionalEnvelopes:settled,
   retainedT6WithoutEnvelope:n-settled,
   fractionOfRetainedT6:n?settled/n:null,prospectiveMemberDenominatorKnown:false}];
 }));
 const developmentT6Count=retainedT6ConditionalCoverage.train.retainedT6Rows+
  retainedT6ConditionalCoverage.validation.retainedT6Rows;
 for(const row of Object.values(developmentT6FeatureAvailability)){
  const n=row.observed+row.missing;
  need(n===developmentT6Count,"RESEARCH_QA_T6_FEATURE_ACCOUNTING");
  row.observedFractionOfRetainedT6=n?row.observed/n:null;
 }
 const developmentT6MissingnessByConditionalAvailability=Object.fromEntries(["train","validation"].map(split=>{
  const v=developmentT6Selection[split],
   retained=retainedT6ConditionalCoverage[split];
  need(v.withConditionalEnvelope===retained.settledConditionalEnvelopes&&
   v.withoutConditionalEnvelope===retained.retainedT6WithoutEnvelope,
   "RESEARCH_QA_T6_SELECTION_COUNT");
  const features=Object.fromEntries(Object.entries(v.features).map(([name,counts])=>{
   need(counts.observedWithEnvelope+counts.missingWithEnvelope===v.withConditionalEnvelope&&
    counts.observedWithoutEnvelope+counts.missingWithoutEnvelope===v.withoutConditionalEnvelope,
    "RESEARCH_QA_T6_SELECTION_FEATURE_COUNT");
   return [name,{...counts,
    observedFractionWithEnvelope:v.withConditionalEnvelope?
     counts.observedWithEnvelope/v.withConditionalEnvelope:null,
    observedFractionWithoutEnvelope:v.withoutConditionalEnvelope?
     counts.observedWithoutEnvelope/v.withoutConditionalEnvelope:null}];
  }));
  return [split,{withConditionalEnvelope:v.withConditionalEnvelope,
   withoutConditionalEnvelope:v.withoutConditionalEnvelope,features,
   prospectiveMemberDenominatorKnown:false,
   conditionalEnvelopeIsNotPhysicalGateOut:true,
   selectionBiasCausalityEstablished:false,
   dayClusterAdjusted:false}];
 }));
 const developmentObservedTargetWilson95=Object.fromEntries(["train","validation"].map(split=>{
  const y=developmentConditionalTargetBalance[split],observed=y.observedZero+y.observedOne;
  need(observed===retainedT6ConditionalCoverage[split].settledConditionalEnvelopes,
   "RESEARCH_QA_T6_TARGET_ACCOUNTING");
  return [split,descriptiveWilson95(y.observedOne,observed)];
 }));
 // The per-row Wilson interval is descriptive and assumes independence.
 // A large number of T6 rows in one parent day is NOT strong day-cluster
 // replication. Measure that imbalance, without a new scientific gate.
 const developmentT6DayConcentration=Object.fromEntries(["train","validation"].map(split=>{
  const days=[...developmentT6DayCounts[split].values()];
  const retained=days.reduce((a,d)=>a+d.retained,0),
   conditional=days.reduce((a,d)=>a+d.conditional,0),
   withTarget=days.filter(d=>d.conditional>0).length,
   counts=days.map(d=>d.retained).sort((a,b)=>a-b),
   n=counts.length;
  need(retained===retainedT6ConditionalCoverage[split].retainedT6Rows&&
   conditional===retainedT6ConditionalCoverage[split].settledConditionalEnvelopes&&
   n<=splits[split].distinctRetainedDayBuckets,
   "RESEARCH_QA_T6_DAY_ACCOUNTING");
  return [split,{
   expectedStudyDayBuckets:splits[split].expectedStudyDayBuckets,
   retainedStudyDayBuckets:splits[split].distinctRetainedDayBuckets,
   daysWithRetainedT6:n,
   daysWithConditionalT6:withTarget,
   daysWithT6ButNoConditionalEnvelope:n-withTarget,
   maxSingleDayFractionOfRetainedT6:retained?counts[n-1]/retained:null,
   medianT6RowsPerRepresentedT6Day:n?
    (counts[Math.floor((n-1)/2)]+counts[Math.floor(n/2)])/2:null,
   clusterAdjustedIntervalComputed:false,
   prospectiveMemberDenominatorKnown:false
  }];
 }));
 // Phase 7B: quantify whether the development-only conditional target
 // rate is carried by a single retained study day. This is a *descriptive*
 // leave-one-day-out influence range, NOT a cluster-adjusted confidence
 // interval, a representative eligible denominator, or a released label.
 // No day identifiers, held-out test values or raw feature bytes escape.
 const developmentT6LeaveOneDayOutSensitivity=Object.fromEntries(["train","validation"].map(split=>{
  const days=[...developmentT6DayCounts[split].values()].filter(x=>x.conditional>0);
  const observations=days.reduce((n,x)=>n+x.conditional,0);
  const ones=days.reduce((n,x)=>n+x.conditionalOnes,0);
  const balance=developmentConditionalTargetBalance[split];
  need(observations===balance.observedZero+balance.observedOne&&
   ones===balance.observedOne&&days.every(d=>d.conditionalOnes<=d.conditional),
   "RESEARCH_QA_DAY_TARGET_ACCOUNTING");
  const pooled=observations?ones/observations:null,
   rates=days.length>=2?days.filter(x=>observations>x.conditional)
    .map(x=>(ones-x.conditionalOnes)/(observations-x.conditional)):[];
  // An empty or single-day conditional cohort has no removable-day estimate.
  const allRemovable=days.length>=2&&rates.length===days.length;
  return [split,{
   retainedConditionalTargets:observations,
   labeledRetainedDayClusters:days.length,
   observedConditionalOneFraction:pooled,
   minLeaveOneDayOutFraction:allRemovable?Math.min(...rates):null,
   maxLeaveOneDayOutFraction:allRemovable?Math.max(...rates):null,
   maxAbsoluteOneDayInfluence:allRemovable?
    Math.max(...rates.map(v=>Math.abs(v-pooled))):null,
   allLabeledDaysIndividuallyRemovable:allRemovable,
   conditionalAvailabilitySelectionBiasUnresolved:true,
   prospectiveEligibleDenominatorKnown:false,
   formalClusterAdjustedConfidenceInterval:false,
   heldOutTestTargetsUsed:false,
   physicalGateOutLabelUsed:false,
   trainingAuthorized:false
  }];
 }));
 const dispositionCounts={REVIEWED_DERIVED_BUCKET:0,INDEPENDENT_SOURCE_EXACT_LANE:0,PURPOSE_BOUND_REFERENCE_LANE:0,LONG_TERM_RIGHTS_REQUIRED:0};
 for(const d of policy.dispositions)dispositionCounts[d.disposition]++;
 return freeze({status:rows.size?"P7_QA_STRUCTURAL_ONLY_NO_GO":"P7_QA_EMPTY_NO_GO",groups:groups.size,uniquePreRows:rows.size,uniqueConditionalBundles:bundlePackets.size,conditionalEnvelopeRows:targets.size,withoutConditionalEnvelope:rows.size-targets.size,physicalGateOutLabels:0,duplicateFragments,duplicateBundles,splits,developmentFeatureMissingness,developmentT6FeatureAvailability,
 retainedT6ConditionalCoverage,developmentConditionalTargetBalance,
 developmentObservedTargetWilson95,developmentT6DayConcentration,
 developmentT6LeaveOneDayOutSensitivity,developmentT6MissingnessByConditionalAvailability,
 wilson95IsClusterAware:false,
 prospectiveMemberDenominatorKnown:false,
 conditionallyLabeledIsNotPhysicalGateOut:true,
 dispositionCounts,structuralFingerprintSha256,testTargetDistributionExposed:false,testFeatureDistributionExposed:false,scopeComplete:false,independentScientificAcceptance:false,fullFeatureParityVerified:false,trainingAuthorized:false,datasetReleaseAuthorized:false,storageReadbackVerified:false,providerCalls:0,databaseWrites:0});
}

// Exact restricted V0116 readback of a caller-selected independently
// reviewed batch. No database-wide scan, raw source read, or new grants.
// Scope and approval digests come from the protected scientific receiver.
function selectRetainedConditionalEntries(policy,entries,conditionalPolicySha256){
 need(policies.has(policy)&&Array.isArray(entries)&&entries.length>=1&&entries.length<=96&&sha(conditionalPolicySha256),"RESEARCH_READBACK_SCOPE");
 canonicalResearchBytes(entries);
 const selected=entries.map(e=>{
  need(exact(e,["bundle","approvalSha256"])&&sha(e.approvalSha256),"RESEARCH_READBACK_ENTRY");
  const v=validateCanonicalConditionalBundle(policy,e.bundle);
  need(e.bundle.conditional.policySha256===conditionalPolicySha256,"RESEARCH_QA_TARGET_POLICY");
  return {...v,approvalSha256:e.approvalSha256,bundle:structuredClone(e.bundle)};
 });
 need(unique(selected.map(e=>e.packetId)),"RESEARCH_READBACK_DUPLICATE_PACKET");
 return selected;
}
async function readRetainedConditionalBatch({reader,policy,selected,assertCommissioned,signal}){
 need(typeof reader?.connect==="function"&&typeof assertCommissioned==="function"&&typeof signal?.aborted==="boolean","RESEARCH_READBACK_SCOPE");
 const admitted=async()=>!signal.aborted&&await assertCommissioned()===true&&!signal.aborted;
 need(await admitted(),"RESEARCH_READBACK_ADMISSION");
 const c=await reader.connect();let rollbackAttempted=false,bundles=[],observedAtUtc;
 try{
  await c.query("BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY");
  await c.query("SET LOCAL statement_timeout='12000ms'; SET LOCAL lock_timeout='1500ms'");
  const expiry=clock(policy.contract.researchExpiryUtc),before=await bundleActor(c,true,expiry);
  need(!signal.aborted,"RESEARCH_READBACK_STOPPED");
  const q=await c.query("SELECT b.packet_id::text AS packet_id,b.bundle_sha256,b.approval_sha256,b.row_count,b.research_expiry_utc,b.payload_bytes FROM "+bundleTable+" b JOIN unnest($1::uuid[],$2::text[],$3::text[]) AS r(packet_id,bundle_sha256,approval_sha256) ON b.packet_id=r.packet_id AND b.bundle_sha256=r.bundle_sha256 AND b.approval_sha256=r.approval_sha256 WHERE b.research_expiry_utc>clock_timestamp() AND octet_length(b.payload_bytes) BETWEEN 1 AND 196608",[selected.map(e=>e.packetId),selected.map(e=>e.bundleSha256),selected.map(e=>e.approvalSha256)]);
  need(Array.isArray(q?.rows)&&q.rowCount===q.rows.length&&q.rows.length<=selected.length&&unique(q.rows.map(z=>z.packet_id)),"RESEARCH_READBACK_MISSING_OR_CONFLICT");
  const byId=new Map(selected.map(v=>[v.packetId,v]));
  for(const z of q.rows){
   const v=byId.get(z.packet_id);
   need(v&&z.bundle_sha256===v.bundleSha256&&z.approval_sha256===v.approvalSha256&&z.row_count===v.rowCount&&dbIso(z.research_expiry_utc)===v.researchExpiryUtc&&Buffer.isBuffer(z.payload_bytes)&&z.payload_bytes.equals(Buffer.from(v.bytes)),"RESEARCH_READBACK_CONFLICT");
   bundles.push(v.bundle);
  }
  const after=await bundleActor(c,true,expiry);need(after>=before&&after-before<=120000&&!signal.aborted,"RESEARCH_READBACK_CLOCK_OR_STOP");
  observedAtUtc=new Date(after).toISOString();
  rollbackAttempted=true;await c.query("ROLLBACK");
 }finally{try{if(!rollbackAttempted)await c.query("ROLLBACK")}finally{c.release(true)}}
 need(await admitted(),"RESEARCH_READBACK_ADMISSION");
 return {bundles,missing:selected.length-bundles.length,observedAtUtc};
}
export async function auditRetainedConditionalResearch({reader,policy,entries,conditionalPolicySha256,assertCommissioned,signal}){
 const selected=selectRetainedConditionalEntries(policy,entries,conditionalPolicySha256);
 const r=await readRetainedConditionalBatch({reader,policy,selected,assertCommissioned,signal});
 // Preserve the existing exact-only caller contract.
 need(r.missing===0,"RESEARCH_READBACK_MISSING_OR_CONFLICT");
 const out=auditCanonicalResearch({policy,fragments:[],bundles:r.bundles,conditionalPolicySha256,observedAtUtc:r.observedAtUtc});
 return freeze({...out,status:"P7_QA_EXACT_BUNDLE_READBACK_NO_GO",storageReadbackVerified:true,readbackBundles:selected.length});
}

// P7-1 joint retained custody cannot be inferred from a selected number of
// unrelated PRE fragments and separately approved POST bundles. Bind each
// selected T-6h conditional row to an independently read-back, exact
// unlabeled PRE fragment in the SAME packet group. Do not require optional
// T-24/T-90 comparators or disqualify extra truthful unlabeled PRE rows.
// This checks derived bytes only, not original source authenticity/rights.
export function verifyRetainedP7JointPreBundleParity(policy,fragments,selected){
 need(policies.has(policy)&&Array.isArray(fragments)&&Array.isArray(selected)&&
  selected.length>=1&&selected.length<=96&&fragments.length<=96,
  "RESEARCH_CANDIDATE_JOINT_SCOPE");
 const byRow=new Map();
 for(const f of fragments){
  const row=validateCanonicalPreFragment(policy,f);
  const key=f.groupId+":"+row.releaseRowId;
  need(!byRow.has(key),"RESEARCH_CANDIDATE_DUPLICATE_PRE_FRAGMENT");
  byRow.set(key,row);
 }
 let verified=0;
 for(const e of selected){
  const b=e.bundle,v=validateCanonicalConditionalBundle(policy,b);
  need(v.packetId===b.packet.packetId&&
   b.conditional.rows[0].releaseRowId===b.packet.rows.find(x=>x.horizon==="T-6h")?.releaseRowId,
   "RESEARCH_CANDIDATE_JOINT_SCOPE");
  const settled=b.packet.rows.find(x=>x.horizon==="T-6h"),
   original=byRow.get(v.packetId+":"+settled.releaseRowId);
  need(original,"RESEARCH_CANDIDATE_T6_PRE_NOT_RETAINED");
  const stripped={...settled,censoring:"not_due",qualityFlags:settled.qualityFlags&~0x10000000};
  need(researchDigest(original)===researchDigest(stripped),
   "RESEARCH_CANDIDATE_T6_PRE_BUNDLE_DRIFT");
  verified++;
 }
 return Object.freeze({selectedT6Bundles:selected.length,
  exactIndependentlyRetainedT6Fragments:verified,
  matchedT6Rows:verified,optionalComparisonHorizonsRequired:false,
  crossRoleAtomicSnapshot:false,sourceAuthenticityVerifiedHere:false,
  physicalGateOutLabelVerifiedHere:false,trainingAuthorized:false});
}

// P7-1 candidate preparation, not a released dataset or a training grant.
// Reuse exact approved V0116 pins and the original chronological split.
// This receiver is private: development rows and review manifest are never
// enumerable/loggable. The held-out test payload is not returned at all.
// The independent reviewer retains only its exact bundle pins for a future
// separately authorized assessment, not a source mapping or new store.
function prepareConditionalCandidate(policy,selected,conditionalPolicySha256,observedAtUtc,inventory){
 const qa=inventory?.report??auditCanonicalResearch({policy,fragments:[],bundles:selected.map(e=>e.bundle),conditionalPolicySha256,observedAtUtc});
 const parts={train:[],validation:[]},counts={train:0,validation:0,test:0},pins={train:[],validation:[],test:[]};
 for(const e of selected){
  const b=e.bundle,y=b.conditional.rows[0],row=b.packet.rows.find(r=>r.releaseRowId===y.releaseRowId);
  need(row?.horizon==="T-6h"&&y.censoring==="observed"&&(y.value===0||y.value===1),"CANDIDATE_TARGET");
  const split=row.split;
  counts[split]++;
  pins[split].push({groupId:e.packetId,bundleSha256:e.bundleSha256,approvalSha256:e.approvalSha256});
  if(split!=="test")parts[split].push({groupId:e.packetId,releaseRowId:row.releaseRowId,cohortBucket:row.cohortBucket,featureBuckets:structuredClone(row.featureBuckets),missingness:Object.fromEntries(policy.contract.features.map(f=>[f.name,row.missingness[f.name]])),qualityFlags:row.qualityFlags&~0x10000000,target:y.value});
 }
 const order=(a,b)=>a.groupId<b.groupId?-1:a.groupId>b.groupId?1:0;
 for(const s of ["train","validation","test"]){pins[s].sort(order);if(s!=="test")parts[s].sort(order)}
 need(qa.conditionalEnvelopeRows===selected.length&&(inventory?qa.groups>=selected.length:qa.groups===selected.length)&&counts.train+counts.validation+counts.test===selected.length,"CANDIDATE_GROUP_ACCOUNTING");
 const development=freeze({schema:"v39.uv022.p7-conditional-development-input.v1",contractSha256:policy.review.contractSha256,profileSha256:policy.review.profileSha256,conditionalPolicySha256,targetName:"provider_schedule_revision_abs_ge_15_min",primaryHorizon:"T-6h",assessment:"FIRST_T_PLUS_2H",researchExpiryUtc:policy.contract.researchExpiryUtc,features:policy.contract.features.map(f=>({name:f.name,bucketCount:f.bucketCount})),train:parts.train,validation:parts.validation});
 const developmentSha256=researchDigest(development);
 // Bind exact retained approvals, not only reconstructed feature values.
 // No timestamp of a repeated read enters the immutable content identity.
 const manifest=freeze({schema:"v39.uv022.p7-conditional-candidate-manifest.v1",manifestSha256:policy.review.manifestSha256,rightsSha256:policy.review.rightsSha256,reviewSha256:policy.reviewSha256,contractSha256:policy.review.contractSha256,profileSha256:policy.review.profileSha256,featureDictionarySha256:policy.contract.featureDictionarySha256,conditionalPolicySha256,targetName:development.targetName,primaryHorizon:development.primaryHorizon,assessment:development.assessment,researchExpiryUtc:development.researchExpiryUtc,partition:"ORIGINAL_20_5_6_GROUPED_CHRONOLOGICAL",developmentSha256,selectedPins:pins,counts,...(inventory?{selectedPrePins:inventory.references.slice().sort((a,b)=>a.rowId.localeCompare(b.rowId)),selectedInventoryCoverage:qa.retainedT6ConditionalCoverage,prospectiveMemberDenominatorKnown:false}:{}),fullStudyScopeVerified:false,independentScientificAcceptance:false});
 const privateManifest=freeze({manifest,manifestSha256:researchDigest(manifest)});
 const report={status:counts.train?"P7_CONDITIONAL_CANDIDATE_PREPARED_NO_RELEASE":"P7_CONDITIONAL_CANDIDATE_NO_TRAIN_ROWS_NO_RELEASE",selectedBundles:selected.length,conditionalCandidateRows:selected.length,physicalGateOutLabels:0,splitCounts:freeze({...counts}),developmentRows:counts.train+counts.validation,heldOutTestRows:counts.test,testPayloadReturned:false,testTargetDistributionExposed:false,testFeatureDistributionExposed:false,scopeComplete:false,adequacyVerified:false,fullFeatureParityVerified:false,independentScientificAcceptance:false,datasetReleaseAuthorized:false,trainingAuthorized:false,storageReadbackVerified:true,observedAtUtc,providerCalls:0,databaseWrites:0};
 if(inventory)Object.assign(report,{selectedFragments:qa.selectedFragments,readbackFragments:qa.readbackFragments,retainedT6Rows:Object.values(qa.retainedT6ConditionalCoverage).reduce((n,x)=>n+x.retainedT6Rows,0),retainedT6WithoutConditionalEnvelope:Object.values(qa.retainedT6ConditionalCoverage).reduce((n,x)=>n+x.retainedT6WithoutEnvelope,0),prospectiveMemberDenominatorKnown:false,crossRoleAtomicSnapshot:false});
 Object.defineProperties(report,{privateDevelopment:{value:development,enumerable:false},privateReviewManifest:{value:privateManifest,enumerable:false}});
 return Object.freeze(report);
}
export async function prepareRetainedConditionalResearchCandidate({reader,fragmentReader,expectedLogin,references=[],policy,entries,conditionalPolicySha256,assertCommissioned,assertFragmentCommissioned,assertBundleCommissioned,signal}){
 need(Array.isArray(references)&&Array.isArray(entries)&&references.length+entries.length<=96,"RESEARCH_CANDIDATE_SCOPE");
 if(references.length){
  need(entries.length>0,"RESEARCH_CANDIDATE_SCOPE");
  const inventory=await readRetainedResearchInventory({fragmentReader,expectedLogin,bundleReader:reader,policy,references,entries,conditionalPolicySha256,assertCommissioned,assertFragmentCommissioned,assertBundleCommissioned,signal});
  need(inventory.report.storageReadbackVerified===true,"RESEARCH_CANDIDATE_INCOMPLETE");
  const parity=verifyRetainedP7JointPreBundleParity(policy,inventory.fragments,inventory.selected);
  const out=prepareConditionalCandidate(policy,inventory.selected,conditionalPolicySha256,inventory.report.observedAtUtc,inventory);
  need(parity.matchedT6Rows===out.conditionalCandidateRows,
   "RESEARCH_CANDIDATE_JOINT_ACCOUNTING");
  need(!signal.aborted&&await assertCommissioned()===true&&!signal.aborted,"RESEARCH_CANDIDATE_ADMISSION");
  return out;
 }
 const selected=selectRetainedConditionalEntries(policy,entries,conditionalPolicySha256);
 const r=await readRetainedConditionalBatch({reader,policy,selected,assertCommissioned,signal});
 // A partial or expired selection can still be examined by P7-0, but
 // cannot silently become the exact immutable candidate in this call.
 need(r.missing===0,"RESEARCH_CANDIDATE_INCOMPLETE");
 need(!signal.aborted,"RESEARCH_CANDIDATE_STOPPED");
 const out=prepareConditionalCandidate(policy,selected,conditionalPolicySha256,r.observedAtUtc);
 need(!signal.aborted&&await assertCommissioned()===true&&!signal.aborted,"RESEARCH_CANDIDATE_ADMISSION");
 return out;
}

// Offline-only P7-1 candidate exercise. Uses the same candidate compiler as
// the restricted retained-readback path, but explicitly cannot certify DB
// custody, field parity, rights, training or release. The held-out test
// payload and manifest remain private/non-enumerable in the returned object.
export function previewOfflineConditionalResearchCandidate({policy,entries,conditionalPolicySha256,observedAtUtc}){
 const selected=selectRetainedConditionalEntries(policy,entries,conditionalPolicySha256);
 const candidate=prepareConditionalCandidate(policy,selected,conditionalPolicySha256,observedAtUtc);
 const out={...candidate,status:"P7_CONDITIONAL_OFFLINE_PREVIEW_NO_RELEASE",storageReadbackVerified:false,
  independentScientificAcceptance:false,datasetReleaseAuthorized:false,trainingAuthorized:false,offlineOnly:true};
 Object.defineProperties(out,{privateDevelopment:{value:candidate.privateDevelopment,enumerable:false},
  privateReviewManifest:{value:candidate.privateReviewManifest,enumerable:false}});
 return Object.freeze(out);
}

// P7-0 selected-scope inventory. Read independent retained PRE and outcome
// bytes using only their existing readers, never operational source/link
// tables. Missing exact pins remain explicit, and verified partial rows
// survive missing outcomes. This is not a whole-study or atomic cross-role
// snapshot, nor an approved dataset/release or target qualification.
async function readRetainedResearchInventory({fragmentReader,expectedLogin,bundleReader,policy,references,entries,conditionalPolicySha256,assertCommissioned,assertFragmentCommissioned,assertBundleCommissioned,signal}){
 need(policies.has(policy)&&Array.isArray(references)&&references.length<=96&&Array.isArray(entries)&&entries.length<=96&&references.length+entries.length>0&&sha(conditionalPolicySha256)&&typeof assertCommissioned==="function"&&typeof signal?.aborted==="boolean","RESEARCH_INVENTORY_SCOPE");
 canonicalResearchBytes({references,entries});
 const refs=structuredClone(references);
 need(refs.every(validRetainedReference)&&unique(refs.map(x=>x.rowId)),"RESEARCH_INVENTORY_FRAGMENT_PINS");
 need((refs.length===0||typeof fragmentReader?.connect==="function"&&typeof expectedLogin==="string"&&/^phase7_[a-z0-9_]{6,60}$/.test(expectedLogin)&&expectedLogin!==productionActors.FRAGMENT_READER.login)&&(entries.length===0||typeof bundleReader?.connect==="function")&&(!refs.length||!entries.length||fragmentReader!==bundleReader),"RESEARCH_INVENTORY_ACTORS");
 const selected=entries.length?selectRetainedConditionalEntries(policy,entries,conditionalPolicySha256):[];
 const admitted=async()=>!signal.aborted&&await assertCommissioned()===true&&!signal.aborted;
 need([assertFragmentCommissioned,assertBundleCommissioned].every(f=>f===undefined||typeof f==="function"),"RESEARCH_INVENTORY_ROLE_SCOPE");
 const roleAdmission=check=>async()=>await admitted()&&(check===undefined||await check()===true)&&await admitted();
 const fragmentAdmitted=roleAdmission(assertFragmentCommissioned),bundleAdmitted=roleAdmission(assertBundleCommissioned);
 need(await admitted(),"RESEARCH_INVENTORY_ADMISSION");
 // Independent read-only roles start together, preserving each admission.
 const [fr,br]=await Promise.allSettled([
  refs.length?(async()=>{
   const r=await readRetainedCanonicalPreBatch({reader:fragmentReader,expectedLogin,policy,references:refs,assertCommissioned:fragmentAdmitted,signal});
   need(r.status!=="RETAINED_FRAGMENT_HOLD"&&typeof r.observedAtUtc==="string"&&await fragmentAdmitted(),"RESEARCH_INVENTORY_FRAGMENT_HOLD");
   return r;
  })():null,
  selected.length?readRetainedConditionalBatch({reader:bundleReader,policy,selected,assertCommissioned:bundleAdmitted,signal}):null
 ]);
 need(await admitted(),"RESEARCH_INVENTORY_ADMISSION");
 const f=fr.status==="fulfilled"?fr.value:null,b=br.status==="fulfilled"?br.value:null;
 const fragments=f?.privateFragments??[],bundles=b?.bundles??[];
 const fragmentReadbackUnverified=fr.status==="rejected",bundleReadbackUnverified=br.status==="rejected";
 // Never turn a failed catalog into an empty success: its peer must have
 // supplied independently verified evidence.
 if(fragmentReadbackUnverified&&!bundles.length)throw fr.reason;
 if(bundleReadbackUnverified&&!fragments.length)throw br.reason;
 if(f&&b)need(Math.abs(clock(f.observedAtUtc)-clock(b.observedAtUtc))<=120000,"RESEARCH_INVENTORY_CLOCK");
 // Independent reads may complete in either order. Use the later real DB
 // observation for QA and expiry, preserving the original clock bound.
 const observedAtUtc=f&&b?(clock(f.observedAtUtc)>=clock(b.observedAtUtc)?f.observedAtUtc:b.observedAtUtc):f?.observedAtUtc??b?.observedAtUtc;
 const missingFragments=f?.missing??0,rejectedFragments=f?.rejected??0,missingBundles=b?.missing??0;
 const out=auditCanonicalResearch({policy,fragments,bundles,conditionalPolicySha256,observedAtUtc});
 const partial=missingFragments+rejectedFragments+missingBundles>0||fragmentReadbackUnverified||bundleReadbackUnverified;
 const report=freeze({...out,status:partial?"P7_QA_PARTIAL_RETAINED_READBACK_NO_GO":"P7_QA_SELECTED_RETAINED_READBACK_NO_GO",selectedFragments:refs.length,readbackFragments:fragments.length,missingFragments,rejectedFragments,unverifiedFragmentPins:fragmentReadbackUnverified?refs.length:0,fragmentReadbackUnverified,selectedBundles:selected.length,readbackBundles:bundles.length,missingBundles,unverifiedBundlePins:bundleReadbackUnverified?selected.length:0,bundleReadbackUnverified,storageReadbackVerified:!partial,crossRoleAtomicSnapshot:false,observedAtUtc});
 return {report,selected,references:refs,fragments};
}
export async function auditRetainedResearch(input){return (await readRetainedResearchInventory(input)).report;}

// This is the existing protected caller's storage boundary. It receives a
// bundle and approval digest FROM the authenticated scientific receiver.
// It does not sign, infer rights, or accept provider rows as authority.
// The separate read-only function is usable after temporary source expiry.
export async function reconcileCanonicalConditionalBundle({reader,policy,bundle,approvalSha256}){
 const v=Object.freeze({...validateCanonicalConditionalBundle(policy,bundle),approvalSha256});
 need(sha(approvalSha256),"BUNDLE_APPROVAL_REQUIRED");
 const read=await readExactBundle(reader,v,false);
 return Object.freeze({status:"CONDITIONAL_BUNDLE_EXACT_READBACK_NO_REPLAY",packetId:v.packetId,bundleSha256:v.bundleSha256,rowCount:v.rowCount,value:v.value,observedAtUtc:read.observedAtUtc,databaseWrites:0,providerCalls:0,sourceMappingPersisted:false,physicalGateOutVerified:false,independentlyReadBack:true});
}
// Shared witnessed/standalone writer; no source link or second paid GET.
// Caller must use reconcile-only if its durable attempt state is uncertain.
// The DB INSERT and independent committed readback are the only mutations.
export async function settleCanonicalConditionalBundle({writer,reader,policy,bundle,approvalSha256,reviewedAtUtc,authorityExpiresAtUtc,liveAdmission,signal,claimAttempt}){
 const v=Object.freeze({...validateCanonicalConditionalBundle(policy,bundle),approvalSha256});
 return settleVerifiedConditionalBytes({writer,reader,v,reviewedAtUtc,authorityExpiresAtUtc,liveAdmission,signal,claimAttempt});
}
// The existing protected receipt/review verifier remains the scientific
// authority. This boundary receives only its frozen candidate and performs
// mechanical contract/canonical-byte/storage checks before opening roles.
function validateProtectedReviewedCandidate(contract,candidate,conditionalOnly=false){
 checkContract(contract);
 need(exact(candidate,["bytes","bundleSha256","packetId","rowCount","researchExpiryUtc","approvalSha256"])&&
  typeof candidate.bytes==="string"&&sha(candidate.bundleSha256)&&uuid(candidate.packetId)&&
  Number.isSafeInteger(candidate.rowCount)&&candidate.rowCount>=1&&candidate.rowCount<=100000&&
  candidate.researchExpiryUtc===contract.researchExpiryUtc&&sha(candidate.approvalSha256),"PROTECTED_SETTLEMENT_CANDIDATE");
 let b;try{b=JSON.parse(candidate.bytes)}catch{fail("PROTECTED_SETTLEMENT_CANDIDATE")}
 let v,maxBytes;
 if(b?.schema==="v39.phase7.conditional-schedule-derived-bundle.v1"){
  v=validateConditionalBundleForContract(contract,b);maxBytes=196608;
 }else{
  need(!conditionalOnly&&exact(b,["schema","packet","paired","continuous"])&&b.schema==="v39.phase7.durable-derived-bundle.v1","PROTECTED_SETTLEMENT_SCHEMA");
  const x=b.packet;
  need(exact(x,["schema","packetId","contractVersion","featureDictionarySha256","rows"])&&
   x.schema==="v39.phase6.phase7-derived-release-packet.v1"&&uuid(x.packetId)&&
   x.contractVersion===contract.version&&x.featureDictionarySha256===contract.featureDictionarySha256&&
   Array.isArray(x.rows)&&x.rows.length>=1&&x.rows.length<=100000,"PROTECTED_SETTLEMENT_PACKET");
  const bytes=canonicalResearchBytes(b);maxBytes=32*1024*1024;
  v=Object.freeze({packetId:x.packetId,bytes,bundleSha256:createHash("sha256").update(bytes).digest("hex"),
   rowCount:x.rows.length,researchExpiryUtc:contract.researchExpiryUtc});
 }
 need(Buffer.byteLength(candidate.bytes)<=maxBytes&&candidate.bytes===v.bytes&&
  ["bundleSha256","packetId","rowCount","researchExpiryUtc"].every(k=>candidate[k]===v[k]),"PROTECTED_SETTLEMENT_CANDIDATE_DRIFT");
 return Object.freeze({...v,approvalSha256:candidate.approvalSha256});
}
async function persistProtectedReviewed({writer,reader,contract,candidate,authorityExpiresAtUtc,observedAtUtc,signal,conditionalOnly=false}){
 const v=validateProtectedReviewedCandidate(contract,candidate,conditionalOnly);
 // Legacy receiver's exact signed/reviewed authority expires at the supplied
 // existing bound. Readback may survive that write deadline; no new grant,
 // approval, source mapping or durable marker is invented here.
 try{
  const receipt=await settleVerifiedConditionalBytes({writer,reader,v,reviewedAtUtc:observedAtUtc,authorityExpiresAtUtc,signal,liveAdmission:async()=>!signal.aborted,allowExpiredReadback:true});
  return Object.freeze({reused:receipt.status==="CONDITIONAL_BUNDLE_EXACT_READBACK_NO_REPLAY",observedAtUtc:receipt.observedAtUtc,databaseWrites:receipt.databaseWrites,insertAttempts:receipt.insertAttempts,commitAcknowledged:receipt.commitAcknowledged,independentlyReadBack:true});
 }catch(e){
  if(e?.message==="UV022_PACKET_B_BUNDLE_CLOCK_REGRESSION")fail("COMPLETED_CLOCK_REGRESSION");
  throw e;
 }
}
// Backward-compatible conditional-only owner boundary.
export async function persistProtectedConditionalSettlement(input){
 return persistProtectedReviewed({...input,conditionalOnly:true});
}
// F042/S014: same restricted V0116 transaction for independently verified
// continuous durable bundles and conditional schedule bundles. This function
// deliberately does NOT validate scientific target semantics; the existing
// independent verifier must have produced the exact frozen candidate first.
export async function persistProtectedReviewedSettlement(input){
 return persistProtectedReviewed(input);
}
async function settleVerifiedConditionalBytes({writer,reader,v,reviewedAtUtc,authorityExpiresAtUtc,liveAdmission,signal,claimAttempt,allowExpiredReadback=false}){
 const approvalSha256=v.approvalSha256,reviewed=clock(reviewedAtUtc),expires=Math.min(clock(authorityExpiresAtUtc),clock(v.researchExpiryUtc));
 need(writer!==reader&&typeof writer?.connect==="function"&&typeof reader?.connect==="function"&&sha(approvalSha256)&&(allowExpiredReadback||reviewed<expires)&&typeof liveAdmission==="function"&&typeof signal?.aborted==="boolean"&&(claimAttempt===undefined||typeof claimAttempt==="function"),"BUNDLE_REVIEW_SCOPE");
 // This is the existing authenticated receiver admission, not a new
 // scientific signature or a default allow. Bind its check to the exact
 // canonical payload and approval. Expired/stopped writes are never replayed.
 const scope=Object.freeze({packetId:v.packetId,bundleSha256:v.bundleSha256,approvalSha256,reviewedAtUtc,authorityExpiresAtUtc,researchExpiryUtc:v.researchExpiryUtc});
 const admit=async()=>need(!signal.aborted&&await liveAdmission(scope)===true&&!signal.aborted,"BUNDLE_LIVE_ADMISSION_HELD");
 let insertAttempts=0;
 const finish=(read,reused,acknowledged)=>Object.freeze({status:reused?"CONDITIONAL_BUNDLE_EXACT_READBACK_NO_REPLAY":"CONDITIONAL_BUNDLE_DURABLE_INDEPENDENT_READBACK",packetId:v.packetId,bundleSha256:v.bundleSha256,rowCount:v.rowCount,value:v.value,observedAtUtc:read.observedAtUtc,databaseWrites:acknowledged&&!reused?1:0,insertAttempts,recoveredUncertainCommit:commitAttempted&&!acknowledged,recoveredConcurrentInsert:concurrentInsert,commitAcknowledged:acknowledged,providerCalls:0,sourceMappingPersisted:false,physicalGateOutVerified:false,independentlyReadBack:true});
 let commitAttempted=false,concurrentInsert=false;
 const prior=await readExactBundle(reader,v,true,reviewed);
 const priorAt=clock(prior.observedAtUtc);
 need(priorAt>=reviewed,"BUNDLE_CLOCK_REGRESSION");
 if(prior.state==="EXACT")return finish(prior,true,false);
 need(priorAt<expires,"BUNDLE_AUTHORITY_EXPIRED");
 await admit();
 // A positive prior read and successful restricted writer preflight
 // are required BEFORE consuming the existing durable one-shot marker.
 // A transient writer checkout / BEGIN / actor / admission failure is
 // known not to have attempted a bundle write; it must not strand T6.
 let ack=false,error=null,c,latestClock=priorAt,rollbackKnown=false,rollbackAttempted=false;
 try{
  c=await writer.connect();
  await c.query("BEGIN");
  await c.query("SET LOCAL statement_timeout='12000ms'; SET LOCAL lock_timeout='2000ms'");
  const at=await bundleActor(c,false,expires);
  need(at>=priorAt,"BUNDLE_CLOCK_REGRESSION");
  await admit();
  // Last pre-insert boundary: preserve the durable one-shot marker.
  // Its uncertain result authorizes ONLY exact independent readback;
  // never issue a second INSERT based on a missing row.
  if(claimAttempt!==undefined){
   const disposition=await claimAttempt();
   if(disposition==="HOLD")fail("BUNDLE_LIVE_ADMISSION_HELD");
   need(["FRESH","RECONCILE_ONLY"].includes(disposition),"SETTLEMENT_ATTEMPT_DISPOSITION");
   if(disposition==="RECONCILE_ONLY"){
    rollbackAttempted=true;
    try{await c.query("ROLLBACK");rollbackKnown=true}
    catch{fail("BUNDLE_ROLLBACK_UNKNOWN_NO_REPLAY")}
    finally{c.release(true);c=null}
    const read=await readExactBundle(reader,v,false,priorAt);
    need(clock(read.observedAtUtc)>=priorAt,"BUNDLE_CLOCK_REGRESSION");
    return finish(read,true,false);
   }
   // The durable marker can involve an independently awaited transaction.
   // FRESH is not permission to insert after cancellation, STOP or expiry.
   // A consumed marker remains readback-only on restart even with no INSERT.
   await admit();
   latestClock=await bundleActor(c,false,expires);
   need(latestClock>=at,"BUNDLE_CLOCK_REGRESSION");
   need(!signal.aborted,"BUNDLE_LIVE_ADMISSION_HELD");
  }
  insertAttempts++;
  const insert=await c.query("INSERT INTO "+bundleTable+"(packet_id,bundle_sha256,approval_sha256,row_count,research_expiry_utc,payload_bytes) VALUES($1,$2,$3,$4,$5,$6)",[v.packetId,v.bundleSha256,v.approvalSha256,v.rowCount,v.researchExpiryUtc,Buffer.from(v.bytes)]);
  need(insert.rowCount===1,"BUNDLE_INSERT_COUNT");
  await admit();
  const finalClock=await bundleActor(c,false,expires);
  need(finalClock>=latestClock&&finalClock>=at,"BUNDLE_CLOCK_REGRESSION");
  latestClock=finalClock;
  need(!signal.aborted,"BUNDLE_LIVE_ADMISSION_HELD");
  commitAttempted=true;await c.query("COMMIT");ack=true;
 }catch(e){error=e;}
 finally{if(c){try{if(!commitAttempted&&!rollbackAttempted){rollbackAttempted=true;await c.query("ROLLBACK");rollbackKnown=true;}}catch{error=Error("UV022_PACKET_B_BUNDLE_ROLLBACK_UNKNOWN_NO_REPLAY");}finally{c.release(true);}}}
 // A concurrent exact insert is not a reason to issue another INSERT.
 // Only a known rollback following a uniqueness error admits readback.
 if(error&&!commitAttempted){
  if(error.code!=="23505"||!rollbackKnown||insertAttempts!==1)throw error;
  concurrentInsert=true;
 }
 // A lost COMMIT acknowledgment receives a single independent exact read.
 // No INSERT retry, fabricated count, or source/POST replay.
 let read;
 try{read=await readExactBundle(reader,v,false,latestClock);need(clock(read.observedAtUtc)>=latestClock,"BUNDLE_CLOCK_REGRESSION");}
 catch{fail(concurrentInsert?"BUNDLE_CONCURRENT_READBACK_CONFLICT_NO_REPLAY":ack?"COMMITTED_READBACK_UNVERIFIED_NO_REPLAY":"COMMIT_UNKNOWN_NO_REPLAY");}
 return finish(read,!ack,ack);
}


// A reviewer-selected Packet B page is *data*, never an executable iterator
// or accessors. Snapshot every indexed entry using the existing canonical
// strict JSON encoder before any protected settlement callback, so a later
// mutation of the selector cannot change the bundle or signed authority.
// Invalid individual JSON entries cannot erase independently valid peers.
export function snapshotReviewedSettlementPage(raw,limit){
 try{
  if(!Array.isArray(raw)||Object.getPrototypeOf(raw)!==Array.prototype||
     !Number.isSafeInteger(limit)||limit<1||limit>96)return null;
  const d=Object.getOwnPropertyDescriptors(raw),keys=Reflect.ownKeys(d);
  const size=d.length?.value,meta=d.unverified,excludedMeta=d.excludedFromPage;
  if(!Number.isSafeInteger(size)||size<0||size>limit||
     keys.length!==size+1+(meta?1:0)+(excludedMeta?1:0)||keys.some(k=>typeof k!=="string")||
     meta&&(meta.enumerable!==false||!Object.hasOwn(meta,"value"))||excludedMeta&&(excludedMeta.enumerable!==false||!Object.hasOwn(excludedMeta,"value")))return null;
  const unverified=meta?.value??0,excludedFromPage=excludedMeta?.value??0;
  if(!Number.isSafeInteger(unverified)||unverified<0||!Number.isSafeInteger(excludedFromPage)||excludedFromPage<0||
     unverified+size+excludedFromPage>limit)return null;
  const entries=[];let rejected=0;
  for(let i=0;i<size;i++){
   const slot=d[String(i)];
   if(!slot?.enumerable||!Object.hasOwn(slot,"value"))return null;
   // One explicitly returned malformed peer is incomplete signed
   // coverage, not a reason to lose other independently approved rows.
   if(!obj(slot.value)){rejected++;continue;}
   try{entries.push(freeze(JSON.parse(canonicalResearchBytes(slot.value))));}
   catch{rejected++;}
  }
  return Object.freeze({selected:size,unverified,rejected,excludedFromPage,
   entries:Object.freeze(entries)});
 }catch{return null}
}

// W075: existing receiver's exact approved bundle handoff, supervised by
// the existing independent worker. No source/paid role, new queue, signature
// format, or approval creation. The receiver owns durable attempt state:
// after restart, uncertain attempts MUST arrive as RECONCILE_ONLY. Local
// fences below are only additional process-local protection, not authority.
export function createProductionConditionalSettlementLane({mode,reader,writer,policy,readReviewedBundles,claimSelectedBundle,assertCommissioned,liveAdmission,signal,intervalMs,limit,batchDurableReadback=false}){
 need(typeof batchDurableReadback==="boolean"&&(!batchDurableReadback||limit<=8),"SETTLEMENT_BATCH_READBACK_BOUND");
 need(policies.has(policy)&&["SETTLE","RECONCILE_ONLY"].includes(mode)&&typeof reader?.connect==="function"&&typeof readReviewedBundles==="function"&&typeof assertCommissioned==="function"&&typeof signal?.aborted==="boolean"&&Number.isSafeInteger(intervalMs)&&intervalMs>=1&&intervalMs<=2147483647&&Number.isSafeInteger(limit)&&limit>=1&&limit<=96,"SETTLEMENT_LANE_SCOPE");
 need(mode==="SETTLE"?writer!==reader&&typeof writer?.connect==="function"&&typeof liveAdmission==="function"&&(claimSelectedBundle===undefined||typeof claimSelectedBundle==="function"):writer===undefined&&liveAdmission===undefined&&claimSelectedBundle===undefined,"SETTLEMENT_LANE_ACTORS");
 const pending=new Map(),verified=new Map(),deferred=new Set();
 let running=false;
 return Object.freeze({intervalMs,tick:async()=>{
  need(!running,"SETTLEMENT_LANE_OVERLAP");running=true;
  const out={status:"POST_TICK_COMPLETE",selected:0,processed:0,verified:0,reconciled:0,rejected:0,unverified:0,conflicts:0,locallyHeld:0,excludedFromPage:0,providerCalls:0,databaseWrites:0,outcomes:{}};
  const finish=status=>Object.freeze({...out,status,pending:pending.size,outcomes:Object.freeze(out.outcomes)});
  const outcome=k=>{out.outcomes[k]=(out.outcomes[k]??0)+1};
  const admitted=async()=>{try{return !signal.aborted&&await assertCommissioned()===true&&!signal.aborted}catch{return false}};
  try{
   if(signal.aborted)return finish("POST_STOPPED");
   if(!await admitted())return finish("POST_SETTLEMENT_COMMISSIONING_HELD");
   let entries;
   // A failed member yields to peers for exactly one successful scan,
   // not until the whole roster eventually becomes empty.
   const excludedDeferred=new Set(deferred);
   try{entries=await readReviewedBundles({limit,excludePacketIds:[...new Set([...verified.keys(),...excludedDeferred])],signal})}catch{return finish(signal.aborted?"POST_STOPPED":"POST_SETTLEMENT_SELECTION_UNAVAILABLE")}
   if(signal.aborted)return finish("POST_STOPPED");
   // The protected signed selector may return usable peers alongside a
   // bounded count of invalid/conflicting approvals. Absence of a usable
   // entry is not evidence that all signed settlement work is finished.
   const page=snapshotReviewedSettlementPage(entries,limit);
   if(!page)return finish("POST_SETTLEMENT_SELECTION_INVALID");
   out.selected=page.selected;
   out.unverified=page.unverified;
   out.rejected=page.rejected;
   out.excludedFromPage=page.excludedFromPage;
   deferred.clear();
   if(!page.entries.length){
    // The bounded selection intentionally skips local unresolved attempts
    // for one wake. This is not evidence that the durable attempt was
    // reconciled, or that an authority-held candidate ceased to exist.
    const pendingReadback=pending.size>0,authorityDeferred=excludedDeferred.size>0;
    return finish(pendingReadback?"POST_SETTLEMENT_PENDING_RECONCILIATION":authorityDeferred?"POST_SETTLEMENT_AUTHORITY_DEFERRED":
     out.unverified||out.rejected?"POST_SETTLEMENT_PARTIAL_RECONCILIATION_REQUIRED":out.excludedFromPage>0?"POST_SETTLEMENT_EXCLUDED_PAGE_ADVANCED":"NO_DUE_WORK");
   }
   const candidates=new Map(),conflicts=new Set();
   for(const e of page.entries){
    try{
     const writing=e?.mode==="SETTLE";
     need((writing&&mode==="SETTLE"&&exact(e,["mode","bundle","approvalSha256","reviewedAtUtc","authorityExpiresAtUtc"])||e?.mode==="RECONCILE_ONLY"&&exact(e,["mode","bundle","approvalSha256"]))&&sha(e.approvalSha256),"SETTLEMENT_ENTRY");
     if(writing)need(clock(e.reviewedAtUtc)<clock(e.authorityExpiresAtUtc),"SETTLEMENT_ENTRY_CLOCK");
     const v=validateCanonicalConditionalBundle(policy,e.bundle),id=v.packetId,key=researchDigest([v.bundleSha256,e.approvalSha256]);
     const known=verified.get(id)??pending.get(id);
     if(known!==undefined&&known!==key){conflicts.add(id);candidates.delete(id);out.rejected++;continue}
     if(verified.has(id)||excludedDeferred.has(id)){out.locallyHeld++;continue}
     if(conflicts.has(id)){out.rejected++;continue}
     const prior=candidates.get(id);
     if(prior){
      // Conflicting authorizations (including expiry) cannot be selected
      // first-wins. An exact duplicate is redundant, not another outcome.
      if(researchDigest(prior.entry)!==researchDigest(e)){candidates.delete(id);conflicts.add(id);out.rejected+=2}else out.rejected++;
      continue;
     }
     candidates.set(id,{entry:e,key});
    }catch{out.rejected++}
   }
   out.conflicts=conflicts.size;
   let durableStates;
   // Read-only acceleration, never a new admission authority. A global
   // snapshot/transport failure falls back to existing exact single-member
   // readback; one invalid retained row cannot suppress a lawful peer.
   if(batchDurableReadback&&candidates.size>0&&await admitted()){
    try{durableStates=await readConditionalBundleBatch(reader,policy,candidates,signal)}catch{/* existing independent per-member path remains */}
   }
   for(const [id,{entry:e,key}] of candidates){
    if(signal.aborted)break;
    if(!await admitted())return finish("POST_SETTLEMENT_COMMISSIONING_HELD");
    out.processed++;
    const durableState=durableStates?.get(id);
    if(durableState==="EXACT"){
     verified.set(id,key);pending.delete(id);deferred.delete(id);out.verified++;out.reconciled++;outcome("CONDITIONAL_BUNDLE_EXACT_READBACK_NO_REPLAY");continue;
    }
    if(durableState==="CONFLICT"){
     pending.set(id,key);deferred.add(id);out.unverified++;outcome("POST_SETTLEMENT_READBACK_REQUIRED_NO_REPLAY");continue;
    }
    const readOnly=mode==="RECONCILE_ONLY"||e.mode==="RECONCILE_ONLY"||pending.has(id);
    // Only the protected stored selector has an external durable attempt
    // marker. Track whether it was even invoked; before that boundary a
    // read/authority outage is known not to have attempted any mutation.
    let markerAttempted=false;
    const claimAttempt=claimSelectedBundle===undefined?undefined:async()=>{
     markerAttempted=true;
     const disposition=await claimSelectedBundle(e,signal);
     if(disposition==="HOLD")markerAttempted=false;
     return disposition;
    };
    try{
     const receipt=readOnly?await reconcileCanonicalConditionalBundle({reader,policy,bundle:e.bundle,approvalSha256:e.approvalSha256}):await settleCanonicalConditionalBundle({writer,reader,policy,bundle:e.bundle,approvalSha256:e.approvalSha256,reviewedAtUtc:e.reviewedAtUtc,authorityExpiresAtUtc:e.authorityExpiresAtUtc,signal,claimAttempt,liveAdmission:async scope=>await admitted()&&await liveAdmission(scope)===true&&!signal.aborted});
     need(receipt.independentlyReadBack===true&&receipt.packetId===id,"SETTLEMENT_READBACK");
     verified.set(id,key);pending.delete(id);deferred.delete(id);out.verified++;
     if(receipt.status==="CONDITIONAL_BUNDLE_EXACT_READBACK_NO_REPLAY")out.reconciled++;
     out.databaseWrites+=receipt.databaseWrites;outcome(receipt.status);
    }catch(error){
     // Only the existing explicit, known no-commit admission/expiry holds
     // can be reconsidered by the receiver. Every other failed write path
     // is readback-only locally; a missing row never grants another write.
     const knownHold=!readOnly&&(claimSelectedBundle!==undefined?!markerAttempted:["UV022_PACKET_B_BUNDLE_LIVE_ADMISSION_HELD","UV022_PACKET_B_BUNDLE_AUTHORITY_EXPIRED"].includes(error?.message));
     if(!knownHold)pending.set(id,key);
     deferred.add(id);out.unverified++;
     outcome(knownHold?"POST_SETTLEMENT_AUTHORITY_HELD":"POST_SETTLEMENT_READBACK_REQUIRED_NO_REPLAY");
    }
   }
   // Keep successful independent settlements, but do not present a
   // partially rejected or uncertain page as a clean entire wake.
   // A stopped session after a verified readback may still contain
   // selected, unattempted peers. Keep the successful bundle and surface
   // unfinished scientific work; do not mislabel it a clean POST_STOPPED
   // or silently reenter a write on restart.
   const partial=out.unverified||out.rejected||out.conflicts||out.locallyHeld||pending.size||
    excludedDeferred.size||signal.aborted&&out.processed>0&&out.processed<page.entries.length;
   return finish(partial?"POST_SETTLEMENT_PARTIAL_RECONCILIATION_REQUIRED":
    signal.aborted&&out.processed===0?"POST_STOPPED":"POST_TICK_COMPLETE");
  }finally{running=false}
 }});
}
