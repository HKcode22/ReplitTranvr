#!/usr/bin/env node
// Read-only audit of actual nine frozen LightGBM heads, feature provenance,
// and original peer trainer. This NEVER invents missing train/valid row counts.
import {readFileSync,existsSync,mkdirSync,writeFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {join,resolve,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {provenanceGroup} from './audit-pilot-v2-feature-provenance.mjs';
const root=resolve(fileURLToPath(new URL('../',import.meta.url)));
const fail=msg=>{throw Error('PILOT_SCIENTIFIC_LINEAGE_REFUSED: '+msg)};
function source(path){
 const full=resolve(root,path);if(!full.startsWith(root+'/'))fail('Outside pilot');
 return readFileSync(full,'utf8');
}
function meta(path){
 const full=resolve(root,path+'.gz');if(!existsSync(full))fail('Missing original metadata '+path);
 return JSON.parse(gunzipSync(readFileSync(full)).toString('utf8'));
}
const trainMonths=['2025-10','2025-11','2025-12','2026-01','2026-02','2026-03',
                   '2026-04','2026-05','2026-06','2026-07','2026-08'];
const check=(x,msg)=>{if(!x)fail(msg)};
export function inspectOriginalTeamLineage(){
 const manifest=JSON.parse(source('models/combined/v2/manifest.json'));
 check(manifest.version==='travnr-combined-v2'&&manifest.horizons.length===3,'Actual v2 manifest');
 const queue=source('research/model-showdown/scripts/round2/queue_prod_v2.sh');
 const trainer=source('research/model-showdown/scripts/round2/train_combined.py');
 const hist=source('research/model-showdown/scripts/round2/build_extra_hist.py');
 const live=source('research/model-showdown/scripts/round2/build_extra_live.py');
 const raw=source('research/model-showdown/scripts/round2/raw_cache.py');
 check(queue.includes('--train 2025-10:2026-08 --calib 2026-09 --eval 2026-10') &&
       queue.includes('--max-fit-rows 3000000')&&queue.includes('--blind'),
       'Actual 2026 original training queue and cap');
 check(trainer.includes('KFold(5, shuffle=True') &&
       trainer.includes('num_boost_round=params.get("rounds", 800)') &&
       trainer.includes('rng.choice(len(tri), size=min(a.max_fit_rows, len(tri)), replace=False)'),
       'Actual historical trainer changed');
 check(hist.includes("d['tail']")&&hist.includes("Z['z_legs_today']")&&
       live.includes("E.loc[E.end < 0, 'end'] = E.start + 3 * HR")&&
       live.includes("e['issue']")&&raw.includes("to_parquet('data/raw_all.parquet'"),
       'Existing documented source-leakage risks changed');
 const heads=[];
 for(const hz of [2,6,24]){
  const h=manifest.horizons.find(x=>x.hours===hz);check(h,'Missing horizon');
  for(const target of ['dot','cancel','material']){
   const part=h.heads?.[target]?.[0];
   check(part?.kind==='lgbm'&&part?.meta?.endsWith('.meta.json'),'Not saved LightGBM');
   const m=meta('models/combined/v2/'+part.meta);
   check(Array.isArray(m.features)&&m.features.length>=10&&
         new Set(m.features).size===m.features.length,'Invalid saved feature schema');
   check(Array.isArray(m.train_months)&&m.train_months.join(',')===trainMonths.join(','),
         'Training months differ from original queue');
   check(Array.isArray(m.calib_months)&&m.calib_months.join(',')==='2026-09',
         'Calibration months differ from original queue');
   const groups={},examples={};
   for(const f of m.features){
    const category=provenanceGroup(f);
    groups[category]=(groups[category]??0)+1;
    examples[category]??=[];
    if(examples[category].length<4)examples[category].push(f);
   }
   heads.push({horizonHours:hz,target,label:manifest.label[target],
     trainingMonths:m.train_months,calibrationMonths:m.calib_months,
     originalFeatureCount:m.features.length,sourceGroups:groups,featureExamples:examples,
     calibratedFromSeptember:m.isotonic!==null,
     originalActualFitRows:null,originalActualCalibrationRows:null,
     originalActualOctoberBlindPredictionRows:null,originalFittingSeconds:null,
     actualSourceFeatureSnapshotKnownBeforeCutoff:false});
  }
 }
 const grade=JSON.parse(source('research/model-showdown/round2/results/sealed-apr-jun-2026/grade.json'));
 const practice=['apr','jun'].map(m=>{
  const x=grade[m+'_2h_all'];check(x&&x.v1.n===x.v2.n&&x.v1.n===x.flights,'Archived DOT grade');
  return {month:m,archivedTwoHourScoredFlights:x.flights,
    historicalDOTTestNotTrainPopulationCount:true,
    separateRollingOriginNotFinalOctoberBlindPredictions:true};
 });
 return {schema:'travnr-pilot-real-peer-v2-training-schema-and-unknown-source-count-audit-v1',
  status:'ACTUAL_NINE_FROZEN_HEAD_SCHEMAS_VERIFIED_ORIGINAL_TRAIN_COUNT_UNRECORDED',
  originalExternalWorkspace:'/home/user/work',
  originalSourcePaths:['data/bts_early/*.zip','data/csv/bts_*.csv','data/raw_all.parquet',
   'data/faa_adv/YYYY-MM-DD.jsonl','data/faa_events.parquet','data/faa_plans.parquet',
   'data/nws/<airport>.json','data/faa/tails.parquet',
   'feat/zx_hist_{2,6,24}h.parquet','feat/zx_live_{2,6,24}h.parquet',
   'feat/wx2_{2,6}h.parquet','feat/wx_24h.parquet',
   'out/prod_v2/c{2,6,24}/result.json'],
  originalSourcePathsInCurrentRepoComplete:false,
  claudeDeletionEstablished:false,trainingMonths:trainMonths,
  calibrationMonths:['2026-09'],finalBlindPredictionMonths:['2026-10'],
  actualTrainMonths:11,originalTrainCapPerHead:3000000,
  actualTrainRows:null,actualCalibrationRows:null,actualOctoberPredictionRows:null,
  capDoesNotEstablishActualFittedRows:true,originalFullTrainingSeconds:null,
  configuredBoostRounds:800,configuredThreads:4,calibration:'September isotonic',
  historicalDOTGradeExamples:practice,
  recordedSourceRisks:{
    shuffledWithinTrainingKFoldOutOfFoldEncodesFutureChronologicalLabels:true,
    eventualBtsTailUsedAsPredictor:true,
    sameDayTailLegsFromFinalBtsData:true,
    missingFAAProgramBoundAssumedThreeHours:true,
    NWSVtecEventStartUsedAsIssuanceProxy:true,
    monthlyBtsLabelPublicationAndOriginalReceiverUnverified:true,
    historicalBtsScheduleNotAnIssuedVersion:true},
  sourceRightsAndActualReceiptsProved:false,
  customerReady:false,originalMultiMillionModelReproducedInThisCI:false,
  modelPromoted:false,heads};
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const a=process.argv.slice(2);
 if(a.length!==2||a[0]!=='--out'||a[1].includes('..')||!a[1].endsWith('.json'))
   fail('Only new relative JSON path');
 const r=inspectOriginalTeamLineage();
 mkdirSync(dirname(a[1]),{recursive:true});
 writeFileSync(a[1],JSON.stringify(r,null,2)+'\n',{flag:'wx'});
 for(const h of r.heads)console.log('REAL_PEER_LIGHTGBM_TRAINING_HEAD',
   JSON.stringify({hours:h.horizonHours,target:h.target,features:h.originalFeatureCount,
     trainingMonths:h.trainingMonths.length,calibrationMonths:h.calibrationMonths.length,
     actualFittedRowsVerified:h.originalActualFitRows,
     actualSecondsVerified:h.originalFittingSeconds,
     examples:h.featureExamples,customerReady:false}));
}
