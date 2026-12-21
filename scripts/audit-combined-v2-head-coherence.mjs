#!/usr/bin/env node
// One-team combined-v2 real frozen weight coherence and aircraft sensitivity.
// This measures 40 saved parity inputs at each horizon, NOT flight outcome
// accuracy, representative missingness or valid original source receipts.
import {readFileSync,mkdirSync,writeFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {join,resolve,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {loadCombined,scoreCombined} from '../server/ml/combined/combined-model.mjs';
const assert=(condition,msg)=>{if(!condition)throw Error('V2_HEAD_COHERENCE_REFUSED: '+msg);};
const dir=resolve(fileURLToPath(new URL('../models/combined/v2/',import.meta.url)));
const tailFeature=/^z_(?:tail|prev|legs_today|seats|age|eng|mfr|model|type60)/;
function masked(row){
 const x=structuredClone(row);
 for(const k of ['inboundBucket','inboundDelayMin','slackBucket','chainDelayMin','chainCancelled'])
   delete x[k];
 if(x.extra)for(const k of Object.keys(x.extra))if(tailFeature.test(k))delete x.extra[k];
 return x;
}
export function auditCombinedV2Coherence(){
 const model=loadCombined(dir);
 const f=JSON.parse(gunzipSync(readFileSync(join(dir,'parity.json.gz'))));
 assert(Array.isArray(f)&&f.length===9,'Nine authentic fixture files expected');
 const byHorizon=[];
 for(const hz of [2,6,24]){
  const rows=f.filter(x=>x.hours===hz);
  assert(rows.length===3&&['cancel','dot','material'].every(h=>rows.some(x=>x.head===h)),
    'Three existing prediction heads per horizon');
  const base=rows.find(x=>x.head==='material');
  assert(base.rows.length>=30,'Only authentic stored parity samples');
  const out={horizonHours:hz,sourceRealParityRows:base.rows.length,
   distinctSavedSourceHeadCount:rows.length,
   cancellationGreaterThanMaterial:0,cancellationGreaterThanDot:0,
   materialMinusCancellationMin:Infinity,dotMinusCancellationMin:Infinity,
   materialMaxAbsoluteAircraftDependence:0,
   materialMeanAbsoluteAircraftDependence:0,
   cancelMeanAbsoluteAircraftDependence:0,
   cancelledModelSupportAbstentions:0,
   removedAircraftSourceFeaturesIsSensitivityNotMatchedForecast:true};
  let mad=0,cad=0;
  for(const row of base.rows){
    const original=scoreCombined(model,row.input,hz);
    const noAircraft=scoreCombined(model,masked(row.input),hz);
    for(const name of ['dot','cancel','material'])
      assert(Number.isFinite(original[name])&&original[name]>=0&&original[name]<=1&&
        Number.isFinite(noAircraft[name])&&noAircraft[name]>=0&&noAircraft[name]<=1,
        'Real model probability bounds');
    if(original.cancel>original.material+1e-10)out.cancellationGreaterThanMaterial++;
    if(original.cancel>original.dot+1e-10)out.cancellationGreaterThanDot++;
    out.materialMinusCancellationMin=Math.min(out.materialMinusCancellationMin,
      original.material-original.cancel);
    out.dotMinusCancellationMin=Math.min(out.dotMinusCancellationMin,original.dot-original.cancel);
    const delta=Math.abs(original.material-noAircraft.material);
    out.materialMaxAbsoluteAircraftDependence=Math.max(out.materialMaxAbsoluteAircraftDependence,delta);
    mad+=delta;cad+=Math.abs(original.cancel-noAircraft.cancel);
    if(original.abstain)out.cancelledModelSupportAbstentions++;
  }
  out.materialMeanAbsoluteAircraftDependence=mad/base.rows.length;
  out.cancelMeanAbsoluteAircraftDependence=cad/base.rows.length;
  byHorizon.push(out);
 }
 return {schema:'travnr-pilot-peer-combined-v2-calibrated-head-coherence-and-tail-sensitivity-v1',
  status:'REAL_ARCHIVED_MODEL_PARITY_SAMPLE_ONLY_NOT_TRAINING_OR_PERFORMANCE',
  byHorizon,originalIndependentFitDurationVerified:false,
  sampleRepresentative:false,sourceLiveAvailabilityQualified:false,
  tailRemovalSimulationNotEqualNewFittedModel:true,
  headCoherenceCorrectionApplied:false,
  outcomeLabelsExamined:false,customerReady:false,promotionAllowed:false};
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const args=process.argv.slice(2);
 assert(args.length===2&&args[0]==='--out'&&
  !args[1].includes('..')&&args[1].endsWith('.json'),'Only bounded JSON output');
 const r=auditCombinedV2Coherence();
 mkdirSync(dirname(args[1]),{recursive:true});
 writeFileSync(args[1],JSON.stringify(r,null,2)+'\n',{flag:'wx',mode:0o600});
 for(const h of r.byHorizon)
   console.log('REAL_COMBINED_V2_HEAD_COHERENCE',JSON.stringify(h));
}
