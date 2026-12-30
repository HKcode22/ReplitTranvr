#!/usr/bin/env node
// E08 / E11: source-free, exact saved V3 shadow-head logical consistency audit.
// These are archival parity inputs, NOT independent flights or outcomes.
import {readFileSync,mkdirSync,writeFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {dirname,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {loadModel,score,officialShadowBinding,OFFICIAL_SHADOW_ARTIFACT_SHA256} from '../server/live/scoring.mjs';
import {scoreCombined} from '../server/ml/combined/combined-model.mjs';
import {featureFamily} from '../server/live/provenance.mjs';

const HORIZONS=[24,6,2],HEADS=['cancel','material','dot'];
const need=(v,reason)=>{if(!v)throw Error('E08_V31_HEAD_COHERENCE_HOLD: '+reason)};
const sum=x=>x.reduce((a,b)=>a+b,0);
const avg=x=>x.length?sum(x)/x.length:null;
const SHA=b=>createHash('sha256').update(b).digest('hex');

/** Validates probability and reports nested cancellation subset violations.
 * DOT 15+ must NOT be presumed to be a superset of cancellations.
 * No correction, projection, selection or predictive performance. */
export function nestedCancellationMaterial(rows){
 need(Array.isArray(rows)&&rows.length>0,'empty matched score rows');
 const gaps=[],c=[],m=[],dot=[];
 for(const r of rows){
  need(r&&typeof r==='object'&&HEADS.every(h=>typeof r[h]==='number'&&
    Number.isFinite(r[h])&&r[h]>=0&&r[h]<=1),'invalid calibrated head');
  c.push(r.cancel);m.push(r.material);dot.push(r.dot);
  gaps.push(Math.max(0,r.cancel-r.material));
 }
 const bad=gaps.filter(x=>x>1e-10);
 return {rows:rows.length,cancellationGreaterThanMaterialRows:bad.length,
  maxExcessCancelOverMaterial:Math.max(...gaps),
  meanPositiveExcessCancelOverMaterial:avg(gaps),
  meanCancelProbability:avg(c),meanMaterial60Probability:avg(m),
  meanDot15Probability:avg(dot),
  materialIncludesCancellationInTargetDefinition:true,
  dot15NotAssumedToIncludeCancellation:true,
  projectionOrScoreCorrectionApplied:false,
  thisIsNotOutcomeAccuracy:true};
}

function noFaa(input){
 need(input&&typeof input==='object'&&input.extra&&typeof input.extra==='object',
   'missing original archived feature object');
 const extra={...input.extra};let maskCount=0,previouslyFinite=0;
 for(const [k,v] of Object.entries(extra)){
  if(['faaAdvisories','faaPlans'].includes(featureFamily(k))){
   maskCount++;previouslyFinite+=Number(Number.isFinite(v));extra[k]=null;
  }
 }
 need(maskCount>0,'expected saved FAA input family');
 return {input:{...input,extra},maskCount,previouslyFinite};
}
function rowsByHorizon(fixtures,h){
 const groups=fixtures.filter(x=>x?.hours===h);
 need(groups.length===3&&['dot','cancel','material'].every(head=>
  groups.filter(g=>g.head===head).length===1),'exact original three heads at horizon');
 const row=groups.find(x=>x.head==='material')?.rows;
 need(Array.isArray(row)&&row.length>=30&&row.length<=500,
  'bounded original material parity input rows');
 return row;
}
function summarize(rows){
 const p=nestedCancellationMaterial(rows);
 const hasCoverageProof=rows.every(r=>typeof r.complete==='boolean');
 const complete=hasCoverageProof?rows.filter(r=>r.complete===true):[];
 return {...p,
  // Raw scoreCombined has no component-by-component coverage witness. Do
  // not misrepresent that unknown field as a measured 0% complete cohort.
  modelInputCompletenessMeasured:hasCoverageProof,
  scoreCompleteAndStructurallyKnownRows:hasCoverageProof?complete.length:null,
  supportAbstentionRows:rows.filter(r=>r.abstain===true).length,
  noModelInputCompletenessOrSourceAsOfInferredFromFiniteProbability:true,
  completeRowsNested:complete.length?nestedCancellationMaterial(complete):null};
}
export function auditV31FrozenHeadCoherence(){
 const bundle=loadModel(),binding=officialShadowBinding(bundle);
 need(binding.artifactSetSha256===OFFICIAL_SHADOW_ARTIFACT_SHA256,'unrecognized exact V3 weights');
 const bytes=readFileSync(new URL('../models/combined/v3/parity.json.gz',import.meta.url));
 need(bytes.length>0&&bytes.length<30_000_000,'non-bounded original archived parity data');
 const original=JSON.parse(gunzipSync(bytes).toString('utf8'));
 need(Array.isArray(original)&&original.length===9,'original nine genuine head/horizon groups required');
 const byHorizon=[],inputProvenance=[];
 for(const h of HORIZONS){
  const raw=rowsByHorizon(original,h);const frozen=JSON.stringify(raw);
  const originalModel=[],official=[],simulatedOutage=[];
  let maskedFields=0,maskedInitiallyFinite=0;
  for(const row of raw){
   need(row&&row.input&&row.input.extra&&typeof row.input.extra==='object',
    'invalid original archived model input');
   const o=scoreCombined(bundle,row.input,h);
   const v=score(bundle,row.input,h);
   const {input,maskCount,previouslyFinite}=noFaa(row.input);
   const masked=score(bundle,input,h);
   for(const z of [o,v,masked]){
    need(z.horizonHours===h,'horizon binding changed');
    for(const k of HEADS)need(typeof z[k]==='number'&&
      Number.isFinite(z[k])&&z[k]>=0&&z[k]<=1,
      'invalid original loaded model probability');
   }
   need(v.modelVersion===binding.policy&&masked.modelVersion===binding.policy,
    'wrong active shadow policy');
   need(['z_o_plan','z_d_plan','z_in_o_plan'].every(k=>v.qualifiedInput.extra[k]===null),
    'actual V3.1 plan quarantine missing');
   const direct=scoreCombined(bundle,v.qualifiedInput,h);
   need(HEADS.every(k=>direct[k]===v[k]),
    'V3.1 output does not match its actual sanitized model input');
   maskedFields+=maskCount;maskedInitiallyFinite+=previouslyFinite;
   originalModel.push(o);official.push(v);simulatedOutage.push(masked);
  }
  need(JSON.stringify(raw)===frozen,'source archive mutated during calculation');
  const rawMetrics=summarize(originalModel),officialMetrics=summarize(official),
    outageMetrics=summarize(simulatedOutage);
  // No scientific claim that a finite numeric score is a valid prospective
  // forecast, even if all three probability values fall inside [0,1].
  const byHeadChange=Object.fromEntries(HEADS.map(key=>[key,{
   officialVsRawMeanAbsolute:avg(originalModel.map((z,i)=>Math.abs(official[i][key]-z[key]))),
   sourceMaskVsOfficialMeanAbsolute:avg(official.map((z,i)=>Math.abs(simulatedOutage[i][key]-z[key]))),
   sourceMaskVsOfficialChangedRows:official.filter((z,i)=>
     Math.abs(simulatedOutage[i][key]-z[key])>1e-12).length}]));
  byHorizon.push({horizonHours:h,archivedMaterialHeadInputRows:raw.length,
   sourceMaskCells:maskedFields,sourceMaskOriginallyFiniteCells:maskedInitiallyFinite,
   originalSavedModel:rawMetrics,officialV31PlanQuarantine:officialMetrics,
   syntheticFaaUnavailability:outageMetrics,byHeadChange});
  inputProvenance.push({horizonHours:h,originalParityCount:raw.length,
    maskedFaaNumericalFeatureCells:maskedInitiallyFinite});
 }
 return {schema:'travnr-e08-official-v31-archived-head-coherence-v1',
  status:'REAL_SAVED_MODEL_ARCHIVE_DESCRIPTIVE_ONLY',modelBinding:binding,
  archivedParityCompressedSha256:SHA(bytes),originalComponentCount:9,
  actualNewModelFitCount:0,originalModelWeightsAltered:false,
  byHorizon,inputProvenance,sourceMasksUseOutcomes:false,
  customerReady:false,modelPromotionAllowed:false,
  actualOriginalSourceReceiptVerified:false,independentProspectiveAccuracyMeasured:false,
  performanceBenefitFromSourceMaskClaimed:false,
  originalSavedFlightOutputsAreNotIndependentCurrentFlights:true};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
 const args=process.argv.slice(2);
 need(args.length===2&&args[0]==='--out'&&
   /^[A-Za-z0-9_./-]+\.json$/.test(args[1])&&!args[1].split('/').includes('..'),
   'one bounded --out JSON path');
 const report=auditV31FrozenHeadCoherence();
 mkdirSync(dirname(resolve(args[1])),{recursive:true});
 writeFileSync(resolve(args[1]),JSON.stringify(report,null,2)+'\n',{flag:'wx',mode:0o600});
 for(const b of report.byHorizon)
  console.log('E08_REAL_OFFICIAL_V31_SAVED_HEAD_COHERENCE',JSON.stringify(b));
}
