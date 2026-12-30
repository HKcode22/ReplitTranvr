#!/usr/bin/env node
// E08/E11 follow-on: ACTUAL saved V3.1 head sensitivity to one NON-FAA
// extra-feature family absent at a time, on selected archival parity vectors.
// NOT original source-outage observations, model fitting, efficacy or promotion.
import {readFileSync,mkdirSync,writeFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {dirname,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {loadModel,score,officialShadowBinding,OFFICIAL_SHADOW_ARTIFACT_SHA256} from '../server/live/scoring.mjs';
import {featureFamily} from '../server/live/provenance.mjs';

export const FAMILIES=Object.freeze(['planeLegs','nationalFeed','ownOutcomeLog','nwsOrigin','nwsDest','aircraft']);
const HORIZONS=[24,6,2],HEADS=['cancel','material','dot'];
const refuse=(ok,msg)=>{if(!ok)throw Error('E08_NONFAA_FAMILY_STRESS_HOLD: '+msg)};
const sha=b=>createHash('sha256').update(b).digest('hex');
const avg=(sum,n)=>n?sum/n:null;

/** Mask only existing finite extra numerical values in ONE prespecified family.
 * The original archived feature vector and all nonselected fields stay untouched. */
export function maskNonFaaExtraFamily(input,family){
 refuse(FAMILIES.includes(family),'unrecognized or FAA/multiple-source family');
 refuse(input&&typeof input==='object'&&!Array.isArray(input)&&
   input.extra&&typeof input.extra==='object'&&!Array.isArray(input.extra),'bad archival input');
 const extra={...input.extra};let candidates=0,originallyFinite=0;
 for(const [name,value] of Object.entries(extra)){
  if(featureFamily(name)!==family)continue;
  candidates++;
  if(typeof value==='number'&&Number.isFinite(value)){extra[name]=null;originallyFinite++;}
 }
 return {input:{...input,extra},candidateFeatureCells:candidates,
   changedFiniteFeatureCells:originallyFinite};
}
function rowsForHorizon(groups,h){
 refuse(Array.isArray(groups)&&groups.length===9,'exact original nine parity groups');
 const g=groups.filter(x=>x?.hours===h);
 refuse(g.length===3&&['dot','cancel','material'].every(head=>
  g.filter(x=>x.head===head).length===1),'missing or ambiguous original horizon heads');
 const rows=g.find(x=>x.head==='material')?.rows;
 refuse(Array.isArray(rows)&&rows.length>=30&&rows.length<=500,
  'original bounded material-head parity rows');
 return rows;
}
function assertScore(result,h,policy){
 refuse(result?.modelVersion===policy&&result.horizonHours===h,'unexpected saved model/policy');
 for(const key of HEADS)
  refuse(typeof result[key]==='number'&&Number.isFinite(result[key])&&
   result[key]>=0&&result[key]<=1,'invalid saved head '+key);
}
export function auditNonFaaFamilyStress(){
 const bundle=loadModel(),binding=officialShadowBinding(bundle);
 refuse(binding.artifactSetSha256===OFFICIAL_SHADOW_ARTIFACT_SHA256,'wrong original V3 component SHA');
 const bytes=readFileSync(new URL('../models/combined/v3/parity.json.gz',import.meta.url));
 refuse(bytes.length>0&&bytes.length<30_000_000,'archival input bytes out of bounds');
 const original=JSON.parse(gunzipSync(bytes).toString('utf8'));
 const byHorizon=[];
 for(const h of HORIZONS){
  const rows=rowsForHorizon(original,h),originalBytes=JSON.stringify(rows);
  const acc=Object.fromEntries(FAMILIES.map(f=>[f,{
   family:f,archivedHorizonInputs:rows.length,candidateFeatureCells:0,
   initiallyFiniteExtraFeatureCellsMasked:0,archivedInputsWithFiniteMask:0,
   headDeltaTotals:Object.fromEntries(HEADS.map(k=>[k,0])),
   changedRowsByHead:Object.fromEntries(HEADS.map(k=>[k,0])),
   nestedCancelMaterialViolations:0}]));
  let baselineIncomplete=0;
  for(const row of rows){
   refuse(row?.input?.extra&&typeof row.input.extra==='object',
    'original material parity input missing');
   const before=JSON.stringify(row.input),baseline=score(bundle,row.input,h);
   assertScore(baseline,h,binding.policy);
   baselineIncomplete+=Number(baseline.complete===false);
   for(const family of FAMILIES){
    const masked=maskNonFaaExtraFamily(row.input,family);
    const next=score(bundle,masked.input,h);
    assertScore(next,h,binding.policy);
    const stats=acc[family];
    stats.candidateFeatureCells+=masked.candidateFeatureCells;
    stats.initiallyFiniteExtraFeatureCellsMasked+=masked.changedFiniteFeatureCells;
    stats.archivedInputsWithFiniteMask+=Number(masked.changedFiniteFeatureCells>0);
    for(const key of HEADS){
     const delta=Math.abs(next[key]-baseline[key]);
     stats.headDeltaTotals[key]+=delta;
     stats.changedRowsByHead[key]+=Number(delta>1e-12);
    }
    stats.nestedCancelMaterialViolations+=Number(next.cancel>next.material+1e-10);
   }
   refuse(JSON.stringify(row.input)===before,'original archived vector mutated');
  }
  refuse(JSON.stringify(rows)===originalBytes,'original parity archive mutated');
  const families=Object.fromEntries(FAMILIES.map(f=>{
   const v=acc[f],delta={};
   for(const key of HEADS)delta[key]=avg(v.headDeltaTotals[key],rows.length);
   return [f,{family:f,archivedHorizonInputs:rows.length,
    candidateFeatureCells:v.candidateFeatureCells,
    initiallyFiniteExtraFeatureCellsMasked:v.initiallyFiniteExtraFeatureCellsMasked,
    archivedInputsWithFiniteMask:v.archivedInputsWithFiniteMask,
    status:v.initiallyFiniteExtraFeatureCellsMasked?'SYNTHETIC_FAMILY_MASK_MEASURED':'NO_FINITE_FAMILY_VALUES_TO_STRESS',
    meanAbsoluteProbabilityShiftByHead:delta,
    changedRowsByHead:v.changedRowsByHead,
    nestedCancelMaterialViolations:v.nestedCancelMaterialViolations,
    noSourceOutageOrAccuracyInferred:true}];
  }));
  byHorizon.push({horizonHours:h,archivedInputs:rows.length,
   incompleteBeforeStress:baselineIncomplete,families});
 }
 return {schema:'travnr-e08-official-v31-nonfaa-family-stress-v1',
  status:'BOUNDED_ARCHIVED_INPUT_COUNTERFACTUAL_ONLY',
  originalOfficialArtifactSetSha256:binding.artifactSetSha256,
  archivedParitySha256:sha(bytes),
  archivedInputHorizonCount:byHorizon.reduce((a,x)=>a+x.archivedInputs,0),
  actualNewBaseModelFits:0,originalModelWeightsAltered:false,
  comparedSameArchivedInputsWithoutOutcomeLabels:true,
  independentlyVerifiedOriginalSourceAvailability:false,
  measuredProviderOutageFrequency:false,measuredPredictiveAccuracy:false,
  modelPromoted:false,customerReady:false,byHorizon};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
 const args=process.argv.slice(2);
 refuse(args.length===2&&args[0]==='--out'&&
  /^[A-Za-z0-9_./-]+\.json$/.test(args[1])&&!args[1].split('/').includes('..'),
  'expected bounded --out JSON destination');
 const report=auditNonFaaFamilyStress();
 mkdirSync(dirname(resolve(args[1])),{recursive:true});
 writeFileSync(resolve(args[1]),JSON.stringify(report,null,2)+'\n',{flag:'wx',mode:0o600});
 for(const h of report.byHorizon)console.log('E08_NONFAA_SAVED_MODEL_FAMILY_STRESS',JSON.stringify(h));
}
