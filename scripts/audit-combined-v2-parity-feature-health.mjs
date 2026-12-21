#!/usr/bin/env node
// Real archived nine-head v2 *parity fixture sample* missingness and model-tree
// split-use inventory. Not representative population coverage, true feature
// importance, prospective timing evidence or a retrained performance result.
import {readFileSync,mkdirSync,writeFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {resolve,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {loadCombined} from '../server/ml/combined/combined-model.mjs';
import {featureVector} from '../server/ml/combined/features.mjs';
import {provenanceGroup} from './audit-pilot-v2-feature-provenance.mjs';
const fail=(msg)=>{throw Error('COMBINED_FEATURE_HEALTH_REFUSED: '+msg)};
export function auditActualV2ParityFeatures(){
 const dir=resolve(fileURLToPath(new URL('../models/combined/v2/',import.meta.url)));
 const bundle=loadCombined(dir);
 if(bundle.manifest.version!=='travnr-combined-v2'||bundle.horizons.length!==3)fail('Not v2');
 const fixtures=JSON.parse(gunzipSync(readFileSync(resolve(dir,'parity.json.gz'))));
 if(!Array.isArray(fixtures)||fixtures.length!==9)fail('9 original per-head fixtures required');
 const rows=[];
 for(const fx of fixtures){
  const horizon=bundle.horizons.find(h=>h.hours===fx.hours);
  const part=horizon?.heads?.[fx.head]?.[fx.component??0];
  if(!part||!Array.isArray(fx.rows)||fx.rows.length<25)fail('Invalid peer parity fixture');
  const names=part.meta.features;
  const seen=Array(names.length).fill(0),missing=Array(names.length).fill(0);
  const splitUse=Array(names.length).fill(0);
  for(const t of part.model.trees){
   for(const f of t.feature??[]){
    if(!Number.isInteger(f)||f<0||f>=names.length)fail('Model split feature index');
    splitUse[f]++;
   }
  }
  for(const r of fx.rows){
   const v=featureVector(part.meta,r.input);
   if(v.length!==names.length)fail('Feature vector contract mismatch');
   for(let i=0;i<v.length;i++){
    if(Number.isFinite(v[i]))seen[i]++;
    else missing[i]++;
   }
  }
  const groups={};const splits={};
  for(let i=0;i<names.length;i++){
   const g=provenanceGroup(names[i]);
   groups[g]??={features:0,observedCells:0,missingCells:0,treeSplits:0};
   groups[g].features++;
   groups[g].observedCells+=seen[i];
   groups[g].missingCells+=missing[i];
   groups[g].treeSplits+=splitUse[i];
   splits[names[i]]=splitUse[i];
  }
  const topSplitUse=Object.entries(splits).sort((a,b)=>b[1]-a[1]).slice(0,15)
    .map(([name,uses])=>({name,uses,group:provenanceGroup(name),
      observedInFixture:seen[names.indexOf(name)],missingInFixture:missing[names.indexOf(name)]}));
  rows.push({horizonHours:fx.hours,head:fx.head,fixtureRows:fx.rows.length,
    featureCount:names.length,observedFeatureCells:seen.reduce((a,b)=>a+b,0),
    missingFeatureCells:missing.reduce((a,b)=>a+b,0),
    nonFiniteFeatureCells:missing.reduce((a,b)=>a+b,0),
    groups,topTreeSplitCountsNotGain:topSplitUse,
    sourceReceiptTimeVerified:false,sourceRightsVerified:false,
    fixtureSampleRepresentative:false,performanceReestimated:false,
    customerReady:false});
 }
 return {schema:'travnr-pilot-combined-v2-archived-parity-feature-health-v1',
  status:'REAL_PACKAGED_MODEL_AND_SAMPLE_FEATURE_READBACK_NOT_QUALIFIED_ASOF',
  evidenceViews:rows,fixtureHeadCount:rows.length,
  inputRowsContainHistoricalPostflightSourceRisk:true,
  originalRawSourcePopulationVerified:false,
  generatedFromFrozenParityFixtureNotTrainingPopulation:true,
  modelFittedThisRun:false,sourceOriginalIssueReceiptDurableUnproven:true,
  treeSplitCountNotCausalFeatureImportance:true,
  customerReady:false,promotionAllowed:false};
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const a=process.argv.slice(2);
 if(a.length!==2||a[0]!=='--out'||!a[1].endsWith('.json')||a[1].includes('..'))
   fail('Only relative JSON output');
 const result=auditActualV2ParityFeatures();
 mkdirSync(dirname(a[1]),{recursive:true});
 writeFileSync(a[1],JSON.stringify(result,null,2)+'\n',{flag:'wx',mode:0o600});
 for(const v of result.evidenceViews)
  console.log('REAL_V2_HISTORICAL_PARITY_FEATURE_HEALTH',JSON.stringify({
   horizonHours:v.horizonHours,head:v.head,fixtureRows:v.fixtureRows,
   features:v.featureCount,missingFeatureCells:v.missingFeatureCells,
   topThreeSplitCounts:v.topTreeSplitCountsNotGain.slice(0,3),
   representative:false,actualAsOf:false,trainingRun:false}));
}
