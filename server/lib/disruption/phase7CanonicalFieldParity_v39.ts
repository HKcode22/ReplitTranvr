/** Full-field parity check for Amendment E before bounded source custody ends.
 * This is an audit of a supplied authenticated source/derived cohort, not a
 * replacement for external provenance, contract review or actual model parity.
 * Only aggregate counters leave the function; no identifiers/source values.
 */
import {P5_E_ALLOWED_PRE_FEATURES,type P5EPreField} from "./phase5AmendmentEAsOfFeatureSelectionOffline_v39";
import {assessP5AmendmentEGateOutDelayCandidate,type P5EGateOutFirstCycleInput} from "./phase5AmendmentEGateOutDelayLabel_v39";
import {validatePhase7DerivedReleaseContract,type Phase7DerivedReleaseContract,type Phase6ReleaseHorizon} from "./phase6DerivedTrainingReleaseContract_v39";
import type {Phase7DurableDerivedBundle} from "./phase7DurableDerivedBundleCandidate_v39";
import {serializePhase7DerivedReleasePacket} from "./phase6DerivedTrainingReleasePacket_v39";
import {createHash} from "node:crypto";
const H=/^[a-f0-9]{64}$/;
const hash=(s:string)=>createHash("sha256").update(s).digest("hex");
const fail=(s:string):never=>{throw Error("PHASE7_CANONICAL_PARITY_REJECTED:"+s)};
const need=(v:unknown,s:string)=>{if(!v)fail(s)};
const clock=(x:string)=>{const t=Date.parse(x);need(Number.isFinite(t)&&new Date(t).toISOString()===x,"clock");return t};
const horizons=["T-24h","T-6h","T-90m"] as const;
type FieldDisposition="REVIEWED_DERIVED_BUCKET"|"INDEPENDENT_SOURCE_EXACT_LANE"|"PURPOSE_BOUND_REFERENCE_LANE"|"LONG_TERM_RIGHTS_REQUIRED";
export interface Phase7CanonicalFieldDisposition{
 field:P5EPreField;disposition:FieldDisposition; outputField:string|null; reviewSha256:string;
}
export interface Phase7CanonicalParityInput{
 // Only in-memory during source custody. The source/row association must
 // already be authentically established by the actual operational reader.
 releaseRowId:string;flightInstanceId:string;horizon:Phase6ReleaseHorizon;
 issuedAtUtc:string;sourceExpiresAtUtc:string;
 sourceFields:readonly {field:P5EPreField;availableAtUtc:string|null;present:boolean}[];
 // For independent/reference lanes this is an authenticated, purpose-specific
 // evidence decision, not a second copy of the source value.
 separatelyVerifiedFields:readonly P5EPreField[];
 gateOut:P5EGateOutFirstCycleInput|null;
}
/** Custody-window and final cohort audits use one strict field inventory. */
function canonicalInventory(contract:Phase7DerivedReleaseContract,dispositions:readonly Phase7CanonicalFieldDisposition[],pre=false){
 const expected=new Set<string>(P5_E_ALLOWED_PRE_FEATURES);
 const error=(code:string)=>pre?"pre-"+code:code;
 if(pre)need(validatePhase7DerivedReleaseContract(contract).pass,error("contract"));
 need(Array.isArray(dispositions)&&dispositions.length===expected.size&&new Set(dispositions.map(x=>x?.field)).size===expected.size&&
  dispositions.every(x=>x&&expected.has(x.field)&&typeof x.reviewSha256==="string"&&H.test(x.reviewSha256)&&
   ["REVIEWED_DERIVED_BUCKET","INDEPENDENT_SOURCE_EXACT_LANE","PURPOSE_BOUND_REFERENCE_LANE","LONG_TERM_RIGHTS_REQUIRED"].includes(x.disposition)),error("complete-field-inventory"));
 const byField=new Map(dispositions.map(x=>[x.field,x])),byOutput=new Map(contract.features.map(x=>[x.name,x.bucketCount]));
 const mapped=new Set<string>();
 for(const x of dispositions){
  if(x.disposition==="REVIEWED_DERIVED_BUCKET"){
   need(typeof x.outputField==="string"&&byOutput.has(x.outputField)&&!mapped.has(x.outputField),pre?"pre-derived-output":"unique-derived-output");
   mapped.add(x.outputField!);
  }else need(x.outputField===null,pre?"pre-separate-lane":"separate-lane-not-bucket");
 }
 need(mapped.size===byOutput.size,error("unmapped-output"));
 return {expected,byField,byOutput,mapped};
}
function canonicalSourceInventory(fields:Phase7CanonicalParityInput["sourceFields"],separate:readonly P5EPreField[],expected:Set<string>,byField:Map<P5EPreField,Phase7CanonicalFieldDisposition>,pre=false){
 need(Array.isArray(fields)&&fields.length===expected.size&&new Set(fields.map(f=>f?.field)).size===expected.size&&
  fields.every(f=>f&&expected.has(f.field)&&typeof f.present==="boolean"&&(f.availableAtUtc===null||typeof f.availableAtUtc==="string")),pre?"pre-source-denominator":"explicit-source-denominator");
 need(Array.isArray(separate)&&new Set(separate).size===separate.length&&separate.every(f=>expected.has(f)&&
  ["INDEPENDENT_SOURCE_EXACT_LANE","PURPOSE_BOUND_REFERENCE_LANE"].includes(byField.get(f)!.disposition)),pre?"pre-separate-lane-scope":"separate-lane-scope");
}
export function auditCanonicalPhase7FieldParity(contract:Phase7DerivedReleaseContract,bundle:Phase7DurableDerivedBundle,dispositions:readonly Phase7CanonicalFieldDisposition[],inputs:readonly Phase7CanonicalParityInput[],nowUtc:string){
 const now=clock(nowUtc);
 const bytes=serializePhase7DerivedReleasePacket(contract,bundle.packet),packetSha=hash(bytes);
 need(bundle.paired.packetSha256===packetSha&&bundle.continuous.derivedPacketSha256===packetSha,"packet-hash");
 const {expected,byField}=canonicalInventory(contract,dispositions);
 const rows=new Map(bundle.packet.rows.map(x=>[x.releaseRowId,x])),targets=new Map(bundle.continuous.rows.map(x=>[x.releaseRowId,x]));
 need(rows.size===bundle.packet.rows.length&&targets.size===bundle.continuous.rows.length&&inputs.length===rows.size&&inputs.length>0&&inputs.length<=100000,"denominator");
 const sourceByRow=new Map<string,Phase7CanonicalParityInput>(),seenFlightHorizon=new Set<string>();
 const counters=Object.fromEntries(horizons.map(h=>[h,Object.fromEntries(P5_E_ALLOWED_PRE_FEATURES.map(f=>[f,{sourcePresent:0,outputPresent:0,sourceMissingOutputPresent:0,presentLost:0}]))])) as Record<Phase6ReleaseHorizon,Record<P5EPreField,{sourcePresent:number;outputPresent:number;sourceMissingOutputPresent:number;presentLost:number}>>;
 let labelObserved=0,labelMissing=0,labelMismatch=0;
 for(const x of inputs){
  const row=rows.get(x.releaseRowId),key=JSON.stringify([x.flightInstanceId,x.horizon]);
  need(row&&row.horizon===x.horizon&&typeof x.flightInstanceId==="string"&&x.flightInstanceId.length>=5&&!sourceByRow.has(x.releaseRowId)&&!seenFlightHorizon.has(key),"source-membership");
  sourceByRow.set(x.releaseRowId,x);seenFlightHorizon.add(key);
  const issued=clock(x.issuedAtUtc);need(issued<=now&&now<clock(x.sourceExpiresAtUtc),"source-custody-expired");
  canonicalSourceInventory(x.sourceFields,x.separatelyVerifiedFields,expected,byField);
  for(const f of x.sourceFields){
   const disposition=byField.get(f.field)!;
   const present=f.present&&f.availableAtUtc!==null&&clock(f.availableAtUtc)<=issued;
   // Explicitly reject leakage rather than count it as lawful coverage.
   need(!f.present||present,"source-late-or-unclocked");
   const out=disposition.disposition==="REVIEWED_DERIVED_BUCKET"?row!.featureBuckets[disposition.outputField!]!==null&&row!.featureBuckets[disposition.outputField!]!==undefined:
     disposition.disposition==="LONG_TERM_RIGHTS_REQUIRED"?false:x.separatelyVerifiedFields.includes(f.field);
   const c=counters[x.horizon][f.field];if(present)c.sourcePresent++;if(out)c.outputPresent++;
   if(present&&!out)c.presentLost++;if(!present&&out)c.sourceMissingOutputPresent++;
  }
  if(x.horizon==="T-6h"){
   const t=targets.get(x.releaseRowId);need(t&&t.censoring===row!.censoring,"continuous-denominator");
   if(x.gateOut){
    need(x.gateOut.flightInstanceId===x.flightInstanceId&&x.gateOut.horizon==="T-6h"&&clock(x.gateOut.preIssuedAtUtc)===issued,"label-leg-and-issued-binding");
    if(x.gateOut.outcome.firstAvailableAtUtc!==null)need(clock(x.gateOut.outcome.firstAvailableAtUtc)<=now,"label-after-release");
    const label=assessP5AmendmentEGateOutDelayCandidate(x.gateOut);
    if(label.hasNumericalCandidate){labelObserved++;if(t!.censoring!=="observed"||t!.value===null||Math.abs(t!.value-label.candidateDelayMinutes!)>0.0000005)labelMismatch++}
    else{labelMissing++;if(t!.censoring==="observed"||t!.value!==null)labelMismatch++}
   }else{labelMissing++;if(t!.censoring==="observed"||t!.value!==null)labelMismatch++}
  }else need(x.gateOut===null,"primary-target-only");
 }
 const seenPair=new Set<string>(),seenLeg=new Set<string>();
 for(const g of bundle.paired.groups){
  need(g.rows.length===3&&new Set(g.rows.map(x=>x.horizon)).size===3&&horizons.every(h=>g.rows.some(x=>x.horizon===h)),"paired-horizons");
  const sameLeg=new Set(g.rows.map(x=>sourceByRow.get(x.releaseRowId)?.flightInstanceId));
  need(sameLeg.size===1&&!sameLeg.has(undefined)&&!seenLeg.has([...sameLeg][0]!),"same-leg-unique-group");
  seenLeg.add([...sameLeg][0]!);
  for(const x of g.rows){need(!seenPair.has(x.releaseRowId)&&sourceByRow.get(x.releaseRowId)?.horizon===x.horizon&&rows.get(x.releaseRowId)?.split===g.split,"pair-membership");seenPair.add(x.releaseRowId)}
 }
 need(seenPair.size===rows.size&&targets.size===labelObserved+labelMissing,"all-horizon-and-primary-denominator");
 const fieldsRequiringRights=dispositions.filter(x=>x.disposition==="LONG_TERM_RIGHTS_REQUIRED").map(x=>x.field);
 const losses=Object.values(counters).flatMap(x=>Object.values(x)).reduce((a,x)=>a+x.presentLost,0);
 const falsePresence=Object.values(counters).flatMap(x=>Object.values(x)).reduce((a,x)=>a+x.sourceMissingOutputPresent,0);
 return {schema:"v39.phase7.canonical-field-parity-audit.v1",rows:rows.size,groups:seenLeg.size,fields:expected.size,byHorizon:counters,fieldsRequiringRights,sourcePresentLost:losses,sourceMissingPromoted:falsePresence,continuousObserved:labelObserved,continuousMissing:labelMissing,continuousMismatch:labelMismatch,structuralCoverageParity:losses===0&&falsePresence===0&&labelMismatch===0&&fieldsRequiringRights.length===0,actualPredictiveModelParityCertified:false,reconstructionRiskCertified:false,sourceMembershipAuthenticatedHere:false,sourceValuesPersisted:false,providerCalls:0,databaseWrites:0,phase6PaidGo:false};
}

/** PRE-time audit for one horizon batch. Execute while each original is
 * live; retain only approved aggregate review evidence, never the source
 * crosswalk. It deliberately does not require T24 to survive until POST.
 * An actual source-bound transform/persist integration and approved
 * grouping lifecycle remain necessary. */
export function auditCanonicalPrePreservationWindow(
 contract:Phase7DerivedReleaseContract,
 dispositions:readonly Phase7CanonicalFieldDisposition[],
 rows:readonly {horizon:Phase6ReleaseHorizon;issuedAtUtc:string;sourceExpiresAtUtc:string;sourceFields:Phase7CanonicalParityInput["sourceFields"];separatelyVerifiedFields:readonly P5EPreField[];derivedFeatureBuckets:Readonly<Record<string,number|null>>}[],
 nowUtc:string
){
 const now=clock(nowUtc),{expected,byField,byOutput,mapped}=canonicalInventory(contract,dispositions,true);
 need(Array.isArray(rows)&&rows.length>0&&rows.length<=100000&&horizons.includes(rows[0].horizon)&&contract.allowedHorizons.includes(rows[0].horizon)&&rows.every(x=>x.horizon===rows[0].horizon),"pre-single-horizon-window");
 const counts=Object.fromEntries(P5_E_ALLOWED_PRE_FEATURES.map(f=>[f,{present:0,preserved:0,lost:0,falsePresence:0}])) as Record<P5EPreField,{present:number;preserved:number;lost:number;falsePresence:number}>;
 for(const r of rows){
  const issued=clock(r.issuedAtUtc);
  need(issued<=now&&now<clock(r.sourceExpiresAtUtc),"pre-custody-expired");
  canonicalSourceInventory(r.sourceFields,r.separatelyVerifiedFields,expected,byField,true);
  need(Object.keys(r.derivedFeatureBuckets).length===mapped.size&&[...mapped].every(k=>Object.hasOwn(r.derivedFeatureBuckets,k)),"pre-output-denominator");
  for(const f of r.sourceFields){
   const d=byField.get(f.field)!,present=f.present&&f.availableAtUtc!==null&&clock(f.availableAtUtc)<=issued;
   need(!f.present||present,"pre-feature-after-issue");
   const bucket=d.outputField===null?null:r.derivedFeatureBuckets[d.outputField];
   if(d.outputField!==null)need(bucket===null||Number.isSafeInteger(bucket)&&bucket!>=0&&bucket!<byOutput.get(d.outputField)!,"pre-output-bucket");
   const out=d.disposition==="REVIEWED_DERIVED_BUCKET"?bucket!==null:d.disposition==="LONG_TERM_RIGHTS_REQUIRED"?false:r.separatelyVerifiedFields.includes(f.field);
   const c=counts[f.field];if(present)c.present++;if(out)c.preserved++;if(present&&!out)c.lost++;if(!present&&out)c.falsePresence++;
  }
 }
 return {schema:"v39.phase7.pre-custody-window-field-preservation.v1",horizon:rows[0].horizon,rows:rows.length,fields:expected.size,counts,sourceValuesPersisted:false,sourceMappingPersisted:false,sourceMembershipAuthenticatedHere:false,actualPredictiveParityCertified:false,providerCalls:0,databaseWrites:0,phase6PaidGo:false};
}
