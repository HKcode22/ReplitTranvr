#!/usr/bin/env node
// Independent audit of the genuine NEW teammate v3 9-head LightGBM archive.
// Quantifies inbound feature sensitivity on stored authentic parity inputs and
// checks historical DOT grade claims. NOT a fitted or prospectively qualified
// customer prediction, peer rerun, original tail assignment or source receipt.
import {readFileSync,mkdirSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {gunzipSync} from 'node:zlib';
import {resolve,join,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {loadCombined,scoreCombined} from '../server/ml/combined/combined-model.mjs';
import {featureVector} from '../server/ml/combined/features.mjs';
import {auditImplicitModelDefaults} from '../server/ml/combined/implicit-defaults.mjs';
import {provenanceGroup} from './audit-pilot-v2-feature-provenance.mjs';

const sha256=b=>createHash('sha256').update(b).digest('hex');
const fail=(ok,why)=>{if(!ok)throw Error('PILOT_V3_ORIGINAL_SCIENCE_REFUSED: '+why);};
const root=resolve(fileURLToPath(new URL('../',import.meta.url)));
const v2dir=join(root,'models/combined/v2'),v3dir=join(root,'models/combined/v3');
const readJson=p=>JSON.parse(readFileSync(p,'utf8'));
const readGzip=p=>JSON.parse(gunzipSync(readFileSync(p)).toString('utf8'));
const heads=['cancel','dot','material'];
const inboundName=/^z_in_/;
const inboundFamilies=Object.freeze({
 operatingAircraft:'INBOUND_OPERATING_TAIL_SCHEDULE_AND_STATUS_NEEDS_ASOF',
 predecessorOriginFAA:'FAA_INBOUND_ORIGIN_ISSUED_ADVISORY_NEEDS_RECEIPT',
 predecessorOriginNWS:'NWS_SPC_INBOUND_ORIGIN_ISSUED_SOURCE_NEEDS_RECEIPT'
});
const expectInboundCounts=Object.freeze({operatingAircraft:5,predecessorOriginFAA:6,predecessorOriginNWS:4});
function chosen(scores){
 const take=Math.ceil(scores.length/10);
 return new Set(scores.map((score,i)=>({score,i})).sort((a,b)=>
   b.score-a.score||a.i-b.i).slice(0,take).map(x=>x.i));
}

function grade(gradeFile,month){
 const obj=readJson(gradeFile); const ret={};
 for(const h of [2,6]){
  for(const cohort of ['all','no_blank_tail']){
   const key=month+'_'+h+'h_'+cohort, r=obj[key];
   fail(r && Number.isSafeInteger(r.flights) && r.flights>500_000 &&
     r.v2?.n===r.flights && r.v3?.n===r.flights,
     'actual paired grade population '+key);
   const ci=r.diff_v3_minus_v2_top10_ci95;
   fail(Array.isArray(ci)&&ci.length===2&&ci.every(Number.isFinite)&&
     ci[0]>0&&ci[1]>=ci[0]&&
     Number.isFinite(r.v2.top10_precision)&&Number.isFinite(r.v3.top10_precision)&&
     r.v3.top10_precision>r.v2.top10_precision &&
     Number.isFinite(r.v3.brier)&&r.v3.brier<r.v2.brier,
     'original peer DOT grade integrity '+key);
   ret[key]={archivedReportedRows:r.flights,
     v2TopDecilePrecision:r.v2.top10_precision,
     v3TopDecilePrecision:r.v3.top10_precision,
     deltaTopDecilePrecision:r.v3.top10_precision-r.v2.top10_precision,
     archivedReportedDailyBootstrapCI95:ci,
     v2Brier:r.v2.brier,v3Brier:r.v3.brier,
     target:'DOT_ARRIVAL_15_OR_CANCELLED_OR_DIVERTED_ONLY',
     cancellationMaterialGradeFromThisFile:false};
  }
 }
 fail(Object.keys(obj).length===4,'each month has exactly 2 horizons x all/known-tail = four paired DOT cohorts');
 return ret;
}
function hashRead(path){return sha256(readFileSync(path));}
export function auditCombinedV3Science(){
 const b2=loadCombined(v2dir),b3=loadCombined(v3dir);
 fail(b2.manifest.version==='travnr-combined-v2' &&
   b3.manifest.version==='travnr-combined-v3','Original 2/version and v3 models');
 fail(b3.horizons.map(x=>x.hours).join(',')==='2,6,24'&&
   b3.horizons.every(h=>heads.every(name=>h.heads[name]?.length===1)),
   'Real v3 two/six/twentyfour all 9 heads');
 const originalFixture=readGzip(join(v3dir,'parity.json.gz'));
 fail(Array.isArray(originalFixture)&&originalFixture.length===9,
   'Exactly nine authentic original peer fixture sets');
 const artifactHashes=[],byHorizon=[],sourceGroups={},archivedFeatureSourceHealth=[];
 for(const h of [2,6,24]){
  const current=b3.horizons.find(x=>x.hours===h);
  const matched=originalFixture.filter(x=>x.hours===h);
  fail(matched.length===3&&heads.every(x=>matched.some(y=>y.head===x)),
   'Original per-head parity evidence '+h);
  for(const name of heads){
   const c=current.heads[name][0],f=matched.find(x=>x.head===name);
   fail(c.kind==='lgbm'&&Array.isArray(c.model.trees)&&c.model.trees.length>=100,
     'Real saved original LightGBM trees '+h+name);
   fail(Array.isArray(c.meta.features)&&c.meta.features.length>=100&&
     f.rows.length>=30 && f.rows.length<=100,
     'Real model feature array/archived original fixture '+h+name);
   const original=b3.manifest.horizons.find(x=>x.hours===h).heads[name][0];
   fail(/^[a-z0-9_]+\.model\.json$/.test(original.model)&&
     /^[a-z0-9_]+\.meta\.json$/.test(original.meta),
     'Unsafe original model path');
   const modelFile=join(v3dir,original.model+'.gz'),metaFile=join(v3dir,original.meta+'.gz');
   artifactHashes.push({horizonHours:h,head:name,
     compressedModelSha256:hashRead(modelFile),
     compressedMetaSha256:hashRead(metaFile),
     originalTreeCount:c.model.trees.length,modelFeatureCount:c.meta.features.length,
     originalsFromGitNotTrainingRunReproduced:true});
   if(h===24){
    fail(hashRead(modelFile)===hashRead(join(v2dir,original.model+'.gz'))&&
      hashRead(metaFile)===hashRead(join(v2dir,original.meta+'.gz')),
      '24-hour original v3 must exactly reuse existing v2 same weight/meta');
   }
   // True original preserved 40-input fixture per head: measure the actual
   // difference between numeric feature completeness and raw-input supplied
   // coverage. Do not treat either as original publication/receiver proof.
   let numericCells=0,explicitCells=0,defaultCells=0;
   const defaultNames=new Map();
   for(const saved of f.rows){
    const vector=featureVector(c.meta,saved.input);
    const health=auditImplicitModelDefaults(c.meta,saved.input,vector);
    numericCells+=health.numericKnown;
    explicitCells+=health.explicitInputKnown;
    defaultCells+=health.implicitDefaulted;
    for(const k of health.implicitDefaultNames)
     defaultNames.set(k,(defaultNames.get(k)??0)+1);
   }
   archivedFeatureSourceHealth.push({
    horizonHours:h,head:name,archivedHistoricalParityRows:f.rows.length,
    originalModelColumnCount:c.meta.features.length,
    originalNumericallyFiniteCellCount:numericCells,
    explicitInputKnownCellCount:explicitCells,
    finiteButImplicitDefaultOrUnknownCellCount:defaultCells,
    mostFrequentImplicitDefaultOrUnknownFields:[...defaultNames.entries()]
     .sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0]))
     .slice(0,20).map(([feature,rows])=>({feature,rows})),
    identityAndOutcomeLabelsNotInspected:true,
    genuineOriginalSourceReceiptOrRightsVerified:false,
    representativeProductionCoverage:false,
    originalSavedModelRefitted:false
   });
   fail(explicitCells+defaultCells===numericCells&&
    numericCells<=f.rows.length*c.meta.features.length,
    'raw explicit vs finite original model cells accounting');
   const features=c.meta.features.filter(x=>inboundName.test(x));
   const groups={};
   for(const k of features){
    const group=provenanceGroup(k);
    fail(group!=='UNCLASSIFIED_SOURCE_PROVENANCE_BLOCKER',
     'New inbound feature lacks explicit source group '+k);
    groups[group]=(groups[group]??0)+1;
   }
   sourceGroups[h+'_'+name]=groups;
   fail(h===24?features.length===0:
     ['z_in_left','z_in_depdelay','z_in_turn','z_in_overdue',
      'z_in_late_vs_turn'].every(x=>features.includes(x)),
     'v3 actual inbound group 24h exclusions and 2/6 coverage');
  }
  const base=matched.find(x=>x.head==='material');
  let diffs={dot:0,cancel:0,material:0},max={dot:0,cancel:0,material:0},
      available=0,total=0,hasAny=0,coherence={cancelAboveMaterial:0,cancelAboveDot:0};
  // Genuine saved v2 versus v3 on EXACTLY the same stored frozen 40 inputs;
  // no outcomes, calibration refit, cherry-picked flights or feature-data download.
  const compared={};
  for(const head of heads)compared[head]={absoluteTotal:0,maxAbsolute:0,
    v2Scores:[],v3Scores:[]};
  const bySourceFamily=Object.fromEntries(Object.keys(inboundFamilies).map(f=>[f,{
    inputFieldsInOriginalModel:0,
    resultScores:Object.fromEntries(heads.map(head=>[head,{
      original:[],familyAbsent:[],sumAbs:0,maxAbs:0
    }]))
  }]));
  for(const family of Object.keys(inboundFamilies)){
   const inOriginal=current.heads.dot[0].meta.features.filter(n=>
    inboundName.test(n)&&provenanceGroup(n)===inboundFamilies[family]);
   bySourceFamily[family].inputFieldsInOriginalModel=inOriginal.length;
   fail(inOriginal.length===(h===24?0:expectInboundCounts[family]),
     'saved original inbound source groups not as expected '+family+' '+h);
  }
  for(const row of base.rows){
   fail(row.input&&typeof row.input==='object'&&typeof row.input.extra==='object',
     'Real peer parity row source-input shape');
   // A stored final BTS tail does not certify actual operating aircraft assigned
   // at horizon T. Mask v3 inbound group ONLY, not historical target/label.
   const removed=structuredClone(row.input);
   const names=Object.keys(removed.extra).filter(x=>inboundName.test(x));
   for(const key of names)delete removed.extra[key];
   const orig=scoreCombined(b3,row.input,h),without=scoreCombined(b3,removed,h),
     older=scoreCombined(b2,row.input,h);
   let had=false;
   for(const key of names){
    total++;
    if(typeof row.input.extra[key]==='number'&&Number.isFinite(row.input.extra[key])){
     available++;had=true;
    }
   }
   hasAny+=Number(had);
   for(const [family,group] of Object.entries(inboundFamilies)){
    const filtered=structuredClone(row.input);
    for(const key of Object.keys(filtered.extra))
     if(inboundName.test(key)&&provenanceGroup(key)===group)
       delete filtered.extra[key];
    const masked=scoreCombined(b3,filtered,h);
    for(const name of heads){
     const part=bySourceFamily[family].resultScores[name],v=masked[name];
     fail(Number.isFinite(v)&&v>=0&&v<=1,
       'one-family masked original peer output finite '+family+' '+h+' '+name);
     const delta=Math.abs(orig[name]-v);
     part.sumAbs+=delta;part.maxAbs=Math.max(part.maxAbs,delta);
     part.original.push(orig[name]);part.familyAbsent.push(v);
    }
   }
   for(const name of heads){
    fail(Number.isFinite(orig[name])&&orig[name]>=0&&orig[name]<=1&&
      Number.isFinite(without[name])&&without[name]>=0&&without[name]<=1,
      'Genuine model outputs finite probability '+h+name);
    fail(Number.isFinite(older[name])&&older[name]>=0&&older[name]<=1,
      'Genuine original v2 saved model output bounds '+h+name);
    const d=Math.abs(orig[name]-without[name]);
    diffs[name]+=d;max[name]=Math.max(max[name],d);
    const pair=compared[name],shift=Math.abs(orig[name]-older[name]);
    pair.absoluteTotal+=shift;pair.maxAbsolute=Math.max(pair.maxAbsolute,shift);
    pair.v2Scores.push(older[name]);pair.v3Scores.push(orig[name]);
   }
   coherence.cancelAboveMaterial+=Number(orig.cancel>orig.material+1e-10);
   coherence.cancelAboveDot+=Number(orig.cancel>orig.dot+1e-10);
   if(h===24){
    const compare=scoreCombined(b2,row.input,24);
    for(const name of heads)
     fail(Math.abs(orig[name]-compare[name])<1e-12,
       'v3 must have exactly original v2 24h calibrated probabilities');
   }
  }
  // Top-decile *selection churn*, not precision/hit-rate: parity input
  // fixtures have no independently qualified cancellation/material labels.
  const changes={},ranking={};
  for(const head of heads){
   const x=compared[head],n=x.v2Scores.length,k=Math.ceil(n*0.10);
   fail(n===base.rows.length&&k>=1,'same-population model comparison');
   const earlier=chosen(x.v2Scores),later=chosen(x.v3Scores);
   const overlap=[...earlier].filter(i=>later.has(i)).length;
   const orderedPairDifferences=x.v3Scores.filter((p,i)=>Math.abs(p-x.v2Scores[i])>1e-12).length;
   if(h===24)fail(x.maxAbsolute<1e-12&&overlap===k,
     'v2 and v3 24-hour exact identical original model outputs');
   changes[head]={meanAbsoluteProbabilityDifference:x.absoluteTotal/n,
     maximumAbsoluteProbabilityDifference:x.maxAbsolute,
     savedRowsWithChangedProbability:orderedPairDifferences};
   ranking[head]={frozenInputRows:n,topDecileSlots:k,
     identicalOriginalFrozenRowsInTopDecile:overlap,
     changedTopDecileSelections:k-overlap,
     basedOnStoredHistoricalInputsWithoutOutcomeLabels:true};
  }
  const byFamily={};
  for(const [family,data] of Object.entries(bySourceFamily)){
   const impacts={};
   for(const head of heads){
    const x=data.resultScores[head],
      full=chosen(x.original),dropped=chosen(x.familyAbsent);
    const common=[...full].filter(i=>dropped.has(i)).length;
    impacts[head]={
     originalSameInputMeanAbsoluteScoreChange:x.sumAbs/base.rows.length,
     originalSameInputMaximumAbsoluteScoreChange:x.maxAbs,
     originalTopDecileReplacementsWhenOneFamilyMissing:full.size-common,
     originalTopDecileSlots:full.size
    };
    if(h===24)fail(x.maxAbs===0&&common===full.size,
     '24-hour model unmodified by any missing inbound family');
   }
   byFamily[family]={inputFieldsInOriginalModel:data.inputFieldsInOriginalModel,
    effectByTarget:impacts};
  }
  byHorizon.push({horizonHours:h,actualSavedTrainingParityRows:base.rows.length,
    oneFamilyAtATimeOriginalInboundSourceSensitivity:byFamily,
    sourceFamilyAblationIsMissingValueDistributionStressNotNewFittedModel:true,
    sourceFamilyEffectsNotCausalAndDoNotSumToAllFeaturesEffect:true,
    sameSavedInputV2VersusV3ProbabilityDifferencesByHead:changes,
    sameSavedInputV2VersusV3TopDecileMembershipByHead:ranking,
    originalGenuineHeadCount:3,
    inboundV3FeatureCount:current.heads.dot[0].meta.features.filter(x=>inboundName.test(x)).length,
    archivedInputExtraInboundFieldsWithFiniteValue:available,
    archivedInputExtraInboundFieldsPresent:total,
    archivedRowsWithAtLeastOneFiniteInbound:hasAny,
    meanAbsoluteScoreChangeWhenAllInboundInputsMasked:Object.fromEntries(
      heads.map(k=>[k,diffs[k]/base.rows.length])),
    maxAbsoluteScoreChangeWhenAllInboundInputsMasked:max,
    originalHeadCoherenceViolations:coherence,
    v3T24EqualsV2SavedScoresAtMachinePrecision:h===24,
    archivedBtsTailAssignedAtActualCutoffVerified:false,
    thisMissingnessIs40StoredFixtureRowsNotPopulation:true,
    noOutcomeBasedCalibrationRankingOrLiveSourceQualification:true});
 }
 const grades={april:grade(join(root,'reports/combined-round2/sealed-v3-apr-jun-2026/grade_apr.json'),'apr'),
  june:grade(join(root,'reports/combined-round2/sealed-v3-apr-jun-2026/grade_jun_2m.json'),'jun')};
 return {schema:'travnr-pilot-original-team-v3-inbound-source-sensitivity-and-DOT-grade-v1',
  status:'GENUINE_ARCHIVED_V3_WEIGHT_AND_DOT_GRADE_AUDIT_NOT_ASOF_ACCEPTANCE',
  modelVersion:b3.manifest.version,
  archivedModelManifestSha256:hashRead(join(v3dir,'manifest.json')),
  serializedNineWeightsAndMetadata:artifactHashes,
  byHorizon,archivedModelInboundSourceGroupCounts:sourceGroups,
  originalSavedParityNumericVsExplicitInputHealth:archivedFeatureSourceHealth,
  sealedReportedDOTGrade:grades,
  aprilClaimedOriginalTrainFitCap:3_000_000,
  juneClaimedOriginalTrainFitCap:2_000_000,
  trueOriginalExternalTrainRowCountsAndElapsedSecondsIndependentlyVerified:false,
  sameFlightSourceAsOfTailAssignmentProven:false,
  customerReady:false,liveScoringAuthorized:false,
  cancellationAndMaterial60GradeNotInSealedDOTFiles:true,
  gradeRecordsOriginalClaimsOnlyNotIndependentlyRecomputedWithOutcomes:true,
  calendarSplitNotFreshProjectWideProspective:false,
  representativeProductionInputMissingnessMeasured:false,
  improvementInPredictionAccuracyFromThisCode:false};
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const args=process.argv.slice(2);
 fail(args.length===2&&args[0]==='--out'&&/^[a-z0-9/_-]+\.json$/.test(args[1])&&
  !args[1].includes('..'), 'Only aggregate JSON research output');
 const r=auditCombinedV3Science();
 mkdirSync(dirname(args[1]),{recursive:true});
 writeFileSync(args[1],JSON.stringify(r,null,2)+'\n',{flag:'wx',mode:0o600});
 for(const h of r.byHorizon)console.log('GENUINE_V3_INBOUND_MODEL_SOURCE_SENSITIVITY',
  JSON.stringify(h));
 console.log('V3_REAL_SAVED_NINE_HEAD_AND_ARCHIVED_DOT_GRADE_AUDIT_PASS_NO_ASOF_TAIL');
}
