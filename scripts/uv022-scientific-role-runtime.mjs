// One bounded scientific review step in an EXISTING protected owner process.
// Issuer and publisher are invoked in different step-scoped role processes.
// The existing owner transports private wires; this module never creates
// a second workflow, signer, queue, IPC protocol, or paid/admission authority.
import {pathToFileURL} from "node:url";
import {createProtectedSignedReviewTick,snapshotPublisherAck} from "../server/collection/review-wake.mjs";
import {canonicalResearchBytes,researchDigest} from "../server/collection/packet.mjs";
import {createProtectedPreReviewPublicationTick} from "../server/collection/protected-runtime.mjs";
import {openUv022ProtectedReviewRole} from "./uv022-one-wake-runtime.mjs";
const need=(ok,why)=>{if(!ok)throw Error("UV022_SCIENTIFIC_ROLE_"+why)};
const modes=Object.freeze({
 ISSUE_PRE_PROOF:Object.freeze({family:"PRE_PROOF",issuer:true}),
 PUBLISH_PRE_PROOF:Object.freeze({family:"PRE_PROOF",issuer:false}),
 ISSUE_DETACHED_PRE_ATTESTATION:Object.freeze({family:"SIGNED",kind:"PRE_ATTESTATION",issuer:true}),
 PUBLISH_DETACHED_PRE_ATTESTATION:Object.freeze({family:"SIGNED",kind:"PRE_ATTESTATION",issuer:false}),
 ISSUE_DETACHED_SETTLEMENT_SWEEP:Object.freeze({family:"SIGNED",kind:"POST_REVIEW",issuer:true}),
 PUBLISH_DETACHED_SETTLEMENT:Object.freeze({family:"SIGNED",kind:"POST_REVIEW",issuer:false}),
 PUBLISH_DETACHED_POST_ROUTE:Object.freeze({family:"ROUTE",issuer:false}),
 AUDIT_RETAINED_RESEARCH:Object.freeze({family:"RESEARCH",issuer:false}),
 PREPARE_RETAINED_CONDITIONAL_CANDIDATE:Object.freeze({family:"RESEARCH",issuer:false})
});
const count=(x,limit)=>Number.isSafeInteger(x)&&x>=0&&x<=limit;
const plain=x=>x!==null&&typeof x==="object"&&!Array.isArray(x)&&Object.getPrototypeOf(x)===Object.prototype;
const exact=(x,keys)=>plain(x)&&Reflect.ownKeys(x).length===keys.length&&keys.every(k=>{
 const d=Object.getOwnPropertyDescriptor(x,k);return !!d&&d.enumerable===true&&!d.get&&!d.set;
});
// One canonical value snapshot before checking or handing an externally
// supplied route to an asynchronous restricted publisher. The caller cannot
// substitute a different request/run/proof after preflight or an attempted
// irreversible COMMIT. No new route, rights or writer is authorized.
// Frozen, owner-selected retained Packet B references only. Never scan
// unrelated tables or allow a mutable selection to change after a role
// has been commissioned; no original SOURCE bytes are admitted here.
const snapshotResearchSelection=(raw,mode)=>{
 try{
  const bytes=canonicalResearchBytes(raw);
  if(bytes.length>262144)return null;
  const x=JSON.parse(bytes),audit=mode==="AUDIT_RETAINED_RESEARCH";
  const joint=!audit&&plain(x)&&Object.hasOwn(x,"references");
  if(!plain(x)||Reflect.ownKeys(x).sort().join("|")!==(audit||joint?"entries|references":"entries")||
   !Array.isArray(x.entries)||x.entries.length>96||
   ((audit||joint)&&(!Array.isArray(x.references)||x.references.length>96||x.entries.length+x.references.length===0))||
   (!audit&&(x.entries.length===0||joint&&x.references.length===0)))return null;
  const freeze=v=>{if(v&&typeof v==="object"){for(const a of Object.values(v))freeze(a);Object.freeze(v)}return v};
  return freeze(x);
 }catch{return null}
};
// Reconcile the private candidate with the exact owner-selected retained
// bytes, not merely the public counts. Held-out payloads never enter
// development, and no new read, signature or training authority is created.
const candidatePrivateMatches=(ds,selected,counts)=>{
 const rawDevelopment=ds.privateDevelopment.value,rawManifest=ds.privateReviewManifest.value;
 const developmentBytes=canonicalResearchBytes(rawDevelopment),manifestBytes=canonicalResearchBytes(rawManifest);
 if(developmentBytes.length>262144||manifestBytes.length>262144)return false;
 const d=JSON.parse(developmentBytes),wrapper=JSON.parse(manifestBytes),m=wrapper.manifest;
 const eq=(a,b)=>canonicalResearchBytes(a)===canonicalResearchBytes(b);
 const splits=["train","validation","test"];
 if(!exact(d,["schema","contractSha256","profileSha256","conditionalPolicySha256","targetName","primaryHorizon","assessment","researchExpiryUtc","features","train","validation"])||
  d.schema!=="v39.uv022.p7-conditional-development-input.v1"||
  d.targetName!=="provider_schedule_revision_abs_ge_15_min"||d.primaryHorizon!=="T-6h"||d.assessment!=="FIRST_T_PLUS_2H"||
  !exact(wrapper,["manifest","manifestSha256"])||!plain(m)||wrapper.manifestSha256!==researchDigest(m)||
  m.schema!=="v39.uv022.p7-conditional-candidate-manifest.v1"||m.developmentSha256!==researchDigest(d)||
  m.partition!=="ORIGINAL_20_5_6_GROUPED_CHRONOLOGICAL"||m.fullStudyScopeVerified!==false||m.independentScientificAcceptance!==false||
  !["contractSha256","profileSha256","conditionalPolicySha256","targetName","primaryHorizon","assessment","researchExpiryUtc"].every(k=>m[k]===d[k])||
  !eq(m.counts,counts)||!exact(m.selectedPins,splits)||
  !Array.isArray(d.features)||!d.features.length||d.features.length>16||
  !d.features.every(f=>exact(f,["name","bucketCount"])&&typeof f.name==="string"&&Number.isSafeInteger(f.bucketCount)&&f.bucketCount>=1)||
  new Set(d.features.map(f=>f.name)).size!==d.features.length)return false;
 const pins={train:[],validation:[],test:[]},parts={train:[],validation:[]};
 const names=d.features.map(f=>f.name),groups=new Set();
 for(const entry of selected.entries){
  const b=entry.bundle,y=b?.conditional?.rows?.[0],row=b?.packet?.rows?.find(r=>r.releaseRowId===y?.releaseRowId);
  const groupId=b?.packet?.packetId,split=row?.split;
  if(typeof groupId!=="string"||groups.has(groupId)||!splits.includes(split)||row.horizon!=="T-6h"||
   b.conditional.policySha256!==d.conditionalPolicySha256||b.packet.featureDictionarySha256!==m.featureDictionarySha256||
   !Number.isSafeInteger(row.cohortBucket)||row.cohortBucket<0||row.cohortBucket>30||
   split!==(row.cohortBucket<20?"train":row.cohortBucket<25?"validation":"test"))return false;
  groups.add(groupId);
  pins[split].push({groupId,bundleSha256:researchDigest(b),approvalSha256:entry.approvalSha256});
  if(split!=="test"){
   if(!exact(row.featureBuckets,names)||y.censoring!=="observed"||!(y.value===0||y.value===1))return false;
   parts[split].push({groupId,releaseRowId:row.releaseRowId,cohortBucket:row.cohortBucket,featureBuckets:row.featureBuckets,
    missingness:Object.fromEntries(names.map(name=>[name,row.missingness[name]])),qualityFlags:row.qualityFlags&~0x10000000,target:y.value});
  }
 }
 const order=(a,b)=>a.groupId<b.groupId?-1:a.groupId>b.groupId?1:0;
 for(const split of splits){
  pins[split].sort(order);
  if(pins[split].length!==counts[split]||!eq(m.selectedPins[split],pins[split]))return false;
  if(split!=="test"&&!eq(d[split],parts[split].sort(order)))return false;
 }
 if(selected.references){
  // A private joint selected reference inventory must actually contain
  // the exact T-6h PRE for EVERY approved Packet B conditional target.
  // A matching total PRE count plus unrelated unlabeled rows is not
  // source-to-derived lineage. T-24/T-90 comparator absence is harmless.
  const retainedT6=new Set(selected.references.filter(x=>x.horizon==="T-6h"&&
   typeof x.groupId==="string"&&typeof x.rowId==="string")
   .map(x=>x.groupId+"|"+x.rowId));
  for(const e of selected.entries){
   const b=e.bundle,y=b?.conditional?.rows?.[0],row=b?.packet?.rows?.find(r=>
    r.releaseRowId===y?.releaseRowId&&r.horizon==="T-6h");
   if(!row||!retainedT6.has(b.packet.packetId+"|"+row.releaseRowId))return false;
  }
  if(!eq(m.selectedPrePins,selected.references.slice().sort((a,b)=>a.rowId.localeCompare(b.rowId)))||
   m.prospectiveMemberDenominatorKnown!==false||!exact(m.selectedInventoryCoverage,splits))return false;
  let total=0,missing=0;
  for(const split of splits){
   const c=m.selectedInventoryCoverage[split];
   if(!plain(c)||!count(c.retainedT6Rows,96)||!count(c.retainedT6WithoutEnvelope,96)||
    c.retainedT6Rows!==counts[split]+c.retainedT6WithoutEnvelope)return false;
   total+=c.retainedT6Rows;missing+=c.retainedT6WithoutEnvelope;
  }
  if(total!==ds.retainedT6Rows.value||missing!==ds.retainedT6WithoutConditionalEnvelope.value)return false;
 }else if(["selectedPrePins","selectedInventoryCoverage","prospectiveMemberDenominatorKnown"].some(k=>Object.hasOwn(m,k)))return false;
 return true;
};
// A protected NO_RELEASE disposition also needs truthful retained readback.
const validResearchOutput=(r,mode,selected)=>{
 try{
  if(!plain(r)||!plain(selected))return false;
  const ds=Object.getOwnPropertyDescriptors(r),v=k=>ds[k]?.enumerable===true&&Object.hasOwn(ds[k],"value")?ds[k].value:undefined;
  if(Reflect.ownKeys(ds).some(k=>typeof k!=="string"||!Object.hasOwn(ds[k],"value"))||
   v("providerCalls")!==0||v("databaseWrites")!==0||v("trainingAuthorized")!==false||
   v("datasetReleaseAuthorized")!==false||v("independentScientificAcceptance")!==false||
   v("physicalGateOutLabels")!==0)return false;
  const c=k=>count(v(k),96);
  if(mode==="AUDIT_RETAINED_RESEARCH"){
   if(!["selectedFragments","readbackFragments","missingFragments","rejectedFragments",
    "unverifiedFragmentPins","selectedBundles","readbackBundles","missingBundles","unverifiedBundlePins"].every(c)||
    v("selectedFragments")!==selected.references.length||v("selectedBundles")!==selected.entries.length)return false;
   const fu=v("fragmentReadbackUnverified"),bu=v("bundleReadbackUnverified");
   if(typeof fu!=="boolean"||typeof bu!=="boolean"||
    v("unverifiedFragmentPins")!==(fu?v("selectedFragments"):0)||
    v("unverifiedBundlePins")!==(bu?v("selectedBundles"):0)||
    v("readbackFragments")+v("missingFragments")+v("rejectedFragments")+v("unverifiedFragmentPins")!==v("selectedFragments")||
    v("readbackBundles")+v("missingBundles")+v("unverifiedBundlePins")!==v("selectedBundles"))return false;
   const partial=fu||bu||v("missingFragments")+v("rejectedFragments")+v("missingBundles")>0;
   return v("status")===(partial?"P7_QA_PARTIAL_RETAINED_READBACK_NO_GO":"P7_QA_SELECTED_RETAINED_READBACK_NO_GO")&&
    v("storageReadbackVerified")===!partial&&v("crossRoleAtomicSnapshot")===false;
  }
  if(mode!=="PREPARE_RETAINED_CONDITIONAL_CANDIDATE"||
   !["privateDevelopment","privateReviewManifest"].every(k=>ds[k]?.enumerable===false&&Object.hasOwn(ds[k],"value"))||
   !["selectedBundles","conditionalCandidateRows","developmentRows","heldOutTestRows"].every(c)||
   v("selectedBundles")!==selected.entries.length||v("conditionalCandidateRows")!==selected.entries.length||
   v("storageReadbackVerified")!==true||v("testPayloadReturned")!==false||
   v("testTargetDistributionExposed")!==false||v("testFeatureDistributionExposed")!==false||
   v("scopeComplete")!==false||v("adequacyVerified")!==false||v("fullFeatureParityVerified")!==false)return false;
  if(selected.references){
   if(v("selectedFragments")!==selected.references.length||v("readbackFragments")!==selected.references.length||
    !count(v("retainedT6Rows"),96)||!count(v("retainedT6WithoutConditionalEnvelope"),96)||
    v("retainedT6Rows")!==v("conditionalCandidateRows")+v("retainedT6WithoutConditionalEnvelope")||
    v("prospectiveMemberDenominatorKnown")!==false||v("crossRoleAtomicSnapshot")!==false)return false;
  }
  const s=v("splitCounts");if(!plain(s))return false;
  const d=Object.getOwnPropertyDescriptors(s);
  if(Reflect.ownKeys(d).length!==3||!["train","validation","test"].every(k=>d[k]?.enumerable===true&&
   Object.hasOwn(d[k],"value")&&count(d[k].value,96)))return false;
  const a=d.train.value,b=d.validation.value,t=d.test.value;
  return a+b+t===v("selectedBundles")&&v("developmentRows")===a+b&&v("heldOutTestRows")===t&&
   v("status")===(a>0?"P7_CONDITIONAL_CANDIDATE_PREPARED_NO_RELEASE":"P7_CONDITIONAL_CANDIDATE_NO_TRAIN_ROWS_NO_RELEASE")&&
   candidatePrivateMatches(ds,selected,{train:a,validation:b,test:t});
 }catch{return false}
};
const snapshotRoutePublication=value=>{
 try{
  const copy=JSON.parse(canonicalResearchBytes(value));
  const freeze=x=>{if(x&&typeof x==="object"){for(const v of Object.values(x))freeze(v);Object.freeze(x)}return x};
  return freeze(copy);
 }catch{return null}
};
const routePublicationValid=x=>{
 if(!exact(x,["reference","input"])||!exact(x.reference,["runDayIndex","requestSha256","githubRunId"])||
  !Number.isSafeInteger(x.reference.runDayIndex)||x.reference.runDayIndex<1||x.reference.runDayIndex>31||
  !/^[a-f0-9]{64}$/.test(x.reference.requestSha256??"")||!(/^[1-9][0-9]{4,24}$/).test(x.reference.githubRunId??"")||
  !exact(x.input,["githubRunId","route","wire"])||x.input.githubRunId!==x.reference.githubRunId||!plain(x.input.route)||
  !exact(x.input.wire,["review","signatureBase64"])||!plain(x.input.wire.review)||typeof x.input.wire.signatureBase64!=="string"||
  x.input.wire.signatureBase64.length<80||x.input.wire.signatureBase64.length>100000)return false;
 for(const record of [x.reference,x.input,x.input.route,x.input.wire,x.input.wire.review]){
  for(const k of Reflect.ownKeys(record)){const d=Object.getOwnPropertyDescriptor(record,k);if(typeof k!=="string"||!d?.enumerable||d.get||d.set)return false;}
 }
 return true;
};
// Validate an opaque private signer handoff before the restricted publisher
// pool is even constructed. Only existing proof/settlement schemas are used;
// signature authenticity and custody remain the publisher's responsibility.
// Freeze one original signer-to-publisher handoff via own data descriptors.
// No iterator, getter, mutable peer or extra retention/authority layer.
function snapshotPrivateHandoff(cfg,raw){
 const privateKey=cfg.family==="PRE_PROOF"?"privateProofs":"privateWires";
 const state={nodes:0,stack:new Set()};
 const clone=(v,depth,top=false)=>{
  if(v===null||typeof v==="string"&&v.length<=262144||
    typeof v==="boolean"||typeof v==="number"&&Number.isFinite(v))return v;
  if(!v||typeof v!=="object"||depth>12||++state.nodes>8192||state.stack.has(v))
   throw Error("UV022_PRIVATE_HANDOFF_BOUNDS");
  const arr=Array.isArray(v),proto=Object.getPrototypeOf(v);
  if(!(arr?proto===Array.prototype:[Object.prototype,null].includes(proto)))
   throw Error("UV022_PRIVATE_HANDOFF_PROTOTYPE");
  const desc=Object.getOwnPropertyDescriptors(v),keys=Reflect.ownKeys(desc);
  if(keys.length>256)throw Error("UV022_PRIVATE_HANDOFF_KEYS");
  state.stack.add(v);
  try{
   if(arr){
    const length=desc.length?.value;
    if(!Number.isSafeInteger(length)||length<0||length>255||keys.length!==length+1)
     throw Error("UV022_PRIVATE_HANDOFF_ARRAY");
    const result=[];
    for(let i=0;i<length;i++){
     const d=desc[String(i)];
     if(!d?.enumerable||!Object.hasOwn(d,"value"))throw Error("UV022_PRIVATE_HANDOFF_SLOT");
     result.push(clone(d.value,depth+1));
    }
    return Object.freeze(result);
   }
   const copy=proto===null?Object.create(null):{};
   for(const name of keys){
    const d=desc[name];
    if(typeof name!=="string"||["__proto__","constructor","prototype"].includes(name)||
     !Object.hasOwn(d,"value")||(!d.enumerable&&!(top&&name===privateKey)))
     throw Error("UV022_PRIVATE_HANDOFF_PROPERTY");
    Object.defineProperty(copy,name,{value:clone(d.value,depth+1),
     enumerable:d.enumerable,configurable:false,writable:false});
   }
   return Object.freeze(copy);
  }finally{state.stack.delete(v)}
 };
 try{
  if(!plain(raw))return null;
  const d=Object.getOwnPropertyDescriptor(raw,privateKey);
  if(!d||d.enumerable!==false||!Object.hasOwn(d,"value"))return null;
  return clone(raw,0,true);
 }catch{return null}
}
const safeHandoffValue=(value,depth=0,stack=new Set())=>{
 if(value===null||["string","number","boolean"].includes(typeof value))
  return typeof value!=="number"||Number.isFinite(value);
 if(depth>10||stack.has(value)||!Array.isArray(value)&&!plain(value))return false;
 const keys=Reflect.ownKeys(value);
 if(keys.length>256)return false;
 stack.add(value);
 for(const key of keys){
  if(typeof key!=="string"){stack.delete(value);return false}
  if(Array.isArray(value)&&key==="length")continue;
  const d=Object.getOwnPropertyDescriptor(value,key);
  if(!d||!d.enumerable||!Object.hasOwn(d,"value")||
    !safeHandoffValue(d.value,depth+1,stack)){stack.delete(value);return false}
 }
 stack.delete(value);
 return true;
};
const exactPrivate=(obj,keys)=>plain(obj)&&Reflect.ownKeys(obj).length===keys.length&&
 keys.every(k=>Object.getOwnPropertyDescriptor(obj,k)?.enumerable===true)&&safeHandoffValue(obj);
const validPrivateHandoff=(cfg,r)=>{
 if(!plain(r))return false;
 const key=cfg.family==="PRE_PROOF"?"privateProofs":"privateWires";
 const descriptors=Object.getOwnPropertyDescriptors(r),own=Reflect.ownKeys(r);
 if(own.some(k=>typeof k!=="string"||!Object.hasOwn(descriptors[k],"value")||
   (k===key?descriptors[k].enumerable!==false:descriptors[k].enumerable!==true)))return false;
 const itemCount=descriptors.issued?.value,secret=descriptors[key]?.value;
 if(!Number.isSafeInteger(itemCount)||itemCount<0||itemCount>96||
  !Array.isArray(secret)||secret.length!==itemCount||Reflect.ownKeys(secret).length!==itemCount+1)return false;
 return secret.every((item,i)=>{
  if(!Object.getOwnPropertyDescriptor(secret,String(i))?.enumerable)return false;
  const keys=cfg.family==="PRE_PROOF"?["kind","permit","wire"]:
   cfg.kind==="PRE_ATTESTATION"?["reference","member","wire"]:["reference","wire"];
  if(!exactPrivate(item,keys)||!exactPrivate(item.wire,["payloadBase64","signatureBase64"])||
   typeof item.wire.payloadBase64!=="string"||item.wire.payloadBase64.length<1||
   item.wire.payloadBase64.length>22000||typeof item.wire.signatureBase64!=="string"||
   item.wire.signatureBase64.length<1||item.wire.signatureBase64.length>256)return false;
  return cfg.family==="PRE_PROOF"?item.kind==="PRE_PROOF"&&plain(item.permit):
   plain(item.reference)&&(cfg.kind!=="PRE_ATTESTATION"||plain(item.member));
 });
};
const signedExpected=cfg=>cfg.kind==="PRE_ATTESTATION"?"DETACHED_PRE_ATTESTATION_BATCH_NO_GO":"DETACHED_POST_SETTLEMENT_REVIEW_BATCH_NO_GO";
const preProofStatuses=new Set(["PRE_REVIEW_SWEEP_COMPLETE","PRE_REVIEW_SWEEP_PARTIAL","NO_DUE_WORK",
 "PRE_REVIEW_STOPPED","PRE_REVIEW_HOLD","PRE_REVIEW_COMMISSIONING_UNAVAILABLE","PRE_REVIEW_ROSTER_UNAVAILABLE"]);
const signedStatuses=Object.freeze({
 PRE_ATTESTATION:new Set(["DETACHED_PRE_ATTESTATION_BATCH_NO_GO","DETACHED_PRE_ATTESTATION_HOLD",
  "DETACHED_PRE_ATTESTATION_COMMISSIONING_UNAVAILABLE","DETACHED_PRE_ATTESTATION_SELECTION_UNAVAILABLE"]),
 POST_REVIEW:new Set(["DETACHED_POST_SETTLEMENT_REVIEW_BATCH_NO_GO","DETACHED_POST_SWEEP_HOLD",
  "DETACHED_POST_SWEEP_SELECTION_UNAVAILABLE"])
});
const validIssuer=(cfg,r,limit)=>{
 if(!r||typeof r!=="object"||Array.isArray(r)||r.providerCalls!==0||r.databaseWrites!==0)return false;
 if(cfg.family==="PRE_PROOF"){
  if(!preProofStatuses.has(r.status)||!count(r.selected,limit)||!count(r.issued,limit)||r.issued>r.selected||
   !count(r.unverified,limit)||!count(r.rejected,limit))return false;
  const already=r.alreadyVerified??0;
  if(!count(already,limit)||r.issued+r.unverified+r.rejected+already>r.selected)return false;
  const proofs=r.privateProofs;
  return Array.isArray(proofs)&&proofs.length===r.issued&&Object.getOwnPropertyDescriptor(r,"privateProofs")?.enumerable===false;
 }
 if(!signedStatuses[cfg.kind]?.has(r.status)||!count(r.selected,limit)||!count(r.issued,limit)||r.issued>r.selected||!count(r.unverified,limit))return false;
 const already=r.alreadyVerified??0,notDue=r.notDue??0;
 if(!count(already,limit)||!count(notDue,limit)||r.issued+r.unverified+already+notDue>r.selected)return false;
 return Array.isArray(r.privateWires)&&r.privateWires.length===r.issued&&
  Object.getOwnPropertyDescriptor(r,"privateWires")?.enumerable===false;
};

// Pure step executor. The supplied port must already be opened by the
// protected role plan; in production only openUv022ProtectedReviewRole does so.
// The issuer result intentionally retains non-enumerable privateWires for
// the owner's existing same-run private handoff, NEVER for stdout or logs.
export async function executeUv022ScientificRoleStep({mode,port,issuerReceipt,routePublication,researchSelection,limit,signal}){
 const cfg=modes[mode];
 const pinnedRoute=cfg?.family==="ROUTE"?snapshotRoutePublication(routePublication):null;
 const pinnedResearch=cfg?.family==="RESEARCH"?snapshotResearchSelection(researchSelection,mode):null;
 const pinnedIssuer=cfg&&!cfg.issuer&&!["ROUTE","RESEARCH"].includes(cfg.family)?
  snapshotPrivateHandoff(cfg,issuerReceipt):null;
 need(port&&typeof port.run==="function"&&typeof port.close==="function","CONFIG");
 try{
  need(cfg&&Number.isSafeInteger(limit)&&limit>=1&&(cfg.family==="ROUTE"?limit===1:limit<=96)&&typeof signal?.aborted==="boolean","CONFIG");
  need(cfg.issuer?issuerReceipt===undefined:cfg.family==="ROUTE"?routePublicationValid(pinnedRoute):cfg.family==="RESEARCH"?pinnedResearch!==null:issuerReceipt&&typeof issuerReceipt==="object","HANDOFF_SCOPE");
  if(cfg.family==="RESEARCH")need((pinnedResearch.references?.length??0)+pinnedResearch.entries.length<=limit,"RESEARCH_LIMIT");
  if(signal.aborted)return Object.freeze({status:cfg.family==="ROUTE"?"DETACHED_POST_ROUTE_PUBLISH_STOPPED":cfg.family==="RESEARCH"?"P7_RESEARCH_STOPPED_NO_RELEASE":"SIGNED_REVIEW_STOPPED",providerCalls:0,scientificPreVerified:false});
  if(cfg.family==="RESEARCH"){
   // The already commissioned read-only role supplies genuine retained
   // fragment/bundle readback. No signed label or training permission is
   // created by this bridge, including when the selected inventory is small.
   const r=await port.run(pinnedResearch);
   need(validResearchOutput(r,mode,pinnedResearch),"RESEARCH_ROLE_RESULT");
   return r;
  }
  if(cfg.family==="ROUTE"){
   let result;try{result=snapshotPublisherAck(await port.run(pinnedRoute))}catch{return Object.freeze({status:"POST_ROUTE_PUBLISH_UNKNOWN_NO_REPLAY",providerCalls:0,scientificPreVerified:false})}
   const successFlags={
    POST_ROUTE_COMMITTED_VERIFIED:[true,true],
    POST_ROUTE_ALREADY_VERIFIED:[false,false],
    POST_ROUTE_RECONCILED_VERIFIED:[true,false]
   };
   const held=new Set(["POST_ROUTE_PUBLISH_HOLD","POST_ROUTE_PUBLISH_READBACK_UNKNOWN_NO_REPLAY","POST_ROUTE_PUBLISH_CONFLICT_NO_REPLAY"]);
   if(!result||!(Object.hasOwn(successFlags,result.status)||held.has(result.status))||
    (Object.hasOwn(successFlags,result.status)?
     result.verified!==true||result.insertAttempted!==successFlags[result.status][0]||result.commitAcknowledged!==successFlags[result.status][1]:
     result.verified!==false))
    return Object.freeze({status:"POST_ROUTE_PUBLISH_UNVERIFIED_NO_REPLAY",providerCalls:0,scientificPreVerified:false});
   return Object.freeze({status:result.status,verified:result.verified===true,
    insertAttempted:result.insertAttempted===true,commitAcknowledged:result.commitAcknowledged===true,
    providerCalls:0,scientificPreVerified:false});
  }
  if(cfg.issuer){
   const r=await port.run();
   // The publisher preflight and issuer completion use one exact validator,
   // so a malformed private handoff cannot be accepted on only one side.
   const pinned=snapshotPrivateHandoff(cfg,r);
   need(pinned&&validPrivateHandoff(cfg,pinned)&&validIssuer(cfg,pinned,limit),"ISSUER_RESULT");
   return pinned;
  }
  // The PRE publisher boundary repeats its issuer's exact validator. A
  // stripped proof must be refused before its publisher adapter can run.
  // Detached review sweeps retain their existing member-local hold behavior;
  // the protected production adapter validates their handoff before opening.
  if(cfg.family==="PRE_PROOF")need(pinnedIssuer&&validPrivateHandoff(cfg,pinnedIssuer)&&validIssuer(cfg,pinnedIssuer,limit),"ISSUER_RESULT");
  if(cfg.family==="PRE_PROOF"){
   const tick=createProtectedPreReviewPublicationTick({
    limit,signal,issue:async()=>pinnedIssuer,publish:entries=>port.run(entries)
   });
   return await tick();
  }
  // A malformed original may contain accessor slots or mutable private
  // evidence. After snapshot rejection NEVER return to caller-owned bytes.
  // No restricted publisher or mutation may run; no synthetic receipt,
  // readback success or source rights are created by this scoped hold.
  if(!pinnedIssuer)return Object.freeze({
   status:"SIGNED_REVIEW_PRIVATE_WIRES_UNVERIFIED_NO_REPLAY",
   selected:0,issued:0,published:0,insertAttempts:0,unverified:0,
   rejected:0,providerCalls:0,scientificPreVerified:false,
   physicalGateOutVerified:false
  });
  // Reuse the existing publisher's exact readback/ACK logic: once per
  // identity, no mutation retry after an unknown write, independent peers
  // continue. Only an immutable fully captured issuer enters that logic.
  const tick=createProtectedSignedReviewTick({
   kind:cfg.kind,limit,signal,issue:async()=>pinnedIssuer,
   publish:entry=>port.run(entry)
  });
  return await tick();
 }finally{await port.close()}
}

// Real role-local owner adapter. Existing main GitHub workflow, code pin,
// signer isolation, database roles and actual owner admission are enforced
// before the first connection by openUv022ProtectedReviewRole.
export async function runUv022ProtectedScientificRoleStep({env,actualCodeSha,mode,input,issuerReceipt,routePublication,researchSelection,limit,signal,ownerAdmission}){
 need(Object.hasOwn(modes,mode),"MODE");
 need(Number.isSafeInteger(limit)&&limit>=1&&limit<=96&&typeof signal?.aborted==="boolean","CONFIG");
 const cfg=modes[mode];
 const pinnedRoute=cfg.family==="ROUTE"?snapshotRoutePublication(routePublication):null;
 const pinnedResearch=cfg.family==="RESEARCH"?snapshotResearchSelection(researchSelection,mode):null;
 let pinnedIssuer=issuerReceipt;
 need(cfg.issuer?issuerReceipt===undefined:cfg.family==="ROUTE"?limit===1&&routePublicationValid(pinnedRoute):cfg.family==="RESEARCH"?pinnedResearch!==null:issuerReceipt&&typeof issuerReceipt==="object","HANDOFF_SCOPE");
 if(cfg.family==="RESEARCH")need((pinnedResearch.references?.length??0)+pinnedResearch.entries.length<=limit,"RESEARCH_LIMIT");
 if(cfg.family==="RESEARCH"&&mode==="AUDIT_RETAINED_RESEARCH"){
  const withFragments=pinnedResearch.references.length>0,withBundles=pinnedResearch.entries.length>0;
  // Do not evaluate a caller's scope getter while deciding which restricted
  // actors may open. The role opener repeats the same descriptor boundary.
  const d=input&&typeof input==="object"&&!Array.isArray(input)?
   Object.getOwnPropertyDescriptor(input,"inventoryScope"):null;
  const scope=d?.enumerable&&Object.hasOwn(d,"value")?d.value:null;
  need((scope==="JOINT"&&withFragments&&withBundles)||
   (scope==="FRAGMENTS_ONLY"&&withFragments&&!withBundles)||
   (scope==="BUNDLES_ONLY"&&!withFragments&&withBundles),
   "RESEARCH_SCOPE");
 }
 if(mode==="PREPARE_RETAINED_CONDITIONAL_CANDIDATE"){
  const d=input&&typeof input==="object"?Object.getOwnPropertyDescriptor(input,"inventoryScope"):undefined;
  need(pinnedResearch.references?d?.enumerable===true&&Object.hasOwn(d,"value")&&d.value==="JOINT":d===undefined,"RESEARCH_SCOPE");
 }
 // Validate the full private handoff before opening a reader/publisher pool.
 // Invalid bytes cannot consume a restricted DB connection or become an
 // oracle for which part of a malformed review passed database admission.
 if(!cfg.issuer&&!["ROUTE","RESEARCH"].includes(cfg.family)){
  pinnedIssuer=snapshotPrivateHandoff(cfg,issuerReceipt);
  need(pinnedIssuer&&validPrivateHandoff(cfg,pinnedIssuer)&&validIssuer(cfg,pinnedIssuer,limit),"HANDOFF_RESULT");
  // Zero-work PRE proof receipts and any non-publishable detached HOLD are
  // resolved without opening the independent publisher/readback roles.
  // The existing tick logic still supplies the exact sanitized disposition.
  const publishable=cfg.family==="PRE_PROOF"||pinnedIssuer.status===signedExpected(cfg);
  if(!publishable||pinnedIssuer.issued===0){
   const inert=Object.freeze({run:async()=>{throw Error("UV022_SCIENTIFIC_ROLE_INERT_PUBLISHER_CALLED")},close:async()=>{}});
   return executeUv022ScientificRoleStep({mode,port:inert,issuerReceipt:pinnedIssuer,limit,signal});
  }
 }
 const port=await openUv022ProtectedReviewRole({env,actualCodeSha,mode,input,signal,ownerAdmission});
 return executeUv022ScientificRoleStep({mode,port,issuerReceipt:pinnedIssuer,routePublication:pinnedRoute,researchSelection:pinnedResearch,limit,signal});
}

// Not an executable on the isolated branch and never self-authorizes.
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
 console.error("UV022_SCIENTIFIC_ROLE_PROTECTED_OWNER_REQUIRED");
 process.exitCode=2;
}
