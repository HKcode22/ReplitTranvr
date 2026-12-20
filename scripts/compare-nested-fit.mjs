#!/usr/bin/env node
// Bounded, offline/public-BTS experiment; never a live model release.
// Usage: node scripts/compare-nested-fit.mjs --out NEW_DIR JAN FEB MAR APR
import {createHash} from 'node:crypto';
import {mkdirSync,writeFileSync} from 'node:fs';
import {resolve,join,basename} from 'node:path';
import {execFileSync} from 'node:child_process';
import {loadPublicCsv} from '../server/ml/model.mjs';
import {trainFamilyResearch,familyResearchAdmission,FAMILY_NAMES} from '../server/ml/family-training.mjs';
import {nestedJanuaryCohorts} from '../server/ml/nested-fit-cohort.mjs';
const args=process.argv.slice(2);
if(args.length!==6||args[0]!=='--out'||
 args.slice(2).some((p,i)=>basename(p)!=='bts_2024_0'+(i+1)+'.csv'))
 throw Error('Usage: node scripts/compare-nested-fit.mjs --out NEW_DIR bts_2024_01.csv bts_2024_02.csv bts_2024_03.csv bts_2024_04.csv');
const git=(...a)=>execFileSync('git',a,{encoding:'utf8'}).trim();
if(git('branch','--show-current')!=='pilot')throw Error('Pilot branch only');
execFileSync('git',['diff','--quiet','HEAD','--','server/ml','scripts']);
const codeSha=git('rev-parse','HEAD');
const out=resolve(args[1]);
mkdirSync(out); // new directory only; no overwriting historical artifacts
const sourceSelectionMode='SCHEDULE_ONLY_ALL_OUTCOMES';
const loaded=await loadPublicCsv(args.slice(2),{sampleFraction:.25,maxRows:240000,
 selectionMode:sourceSelectionMode,auditThrough:'2024-03-31'});
const cohort=nestedJanuaryCohorts(loaded.rows,{smallTrainRows:30000});
const opts={trainThrough:'2024-02-29',validationThrough:'2024-03-31',
 calibrationStart:'2024-02-01',sourceSelectionMode,featureVariant:'BASELINE_9'};
const sha=s=>createHash('sha256').update(s).digest('hex');
const sources=loaded.sources.map(({filename,sha256,rawRows})=>({filename:basename(filename),sha256,rawRows}));
const write=(name,value)=>{
 const bytes=JSON.stringify(value,null,2)+'\n';
 writeFileSync(join(out,name),bytes,{flag:'wx',mode:0o600});
 return sha(bytes);
};
const results={};
for(const [name,rows] of [['small',cohort.small],['expanded',cohort.expanded]]){
 const {model,report}=trainFamilyResearch(rows,opts);
 if(model.holdoutEvaluated!==false||report.cohort.holdout.outcomes!=='SEALED'||
    model.customerReady!==false||report.cohort.comparison!==cohort.manifest.developmentRows||
    report.cohort.calibration!==cohort.manifest.calibrationRows||
    report.cohort.holdout.rows!==cohort.manifest.sealedRows)
  throw Error('Fixed cohort/holdout invariant failed');
 const reportHash=write(name+'-report.json',{...report,codeSha,sourceSha256:sources,
  sourceAudit:loaded.audit,cohortIdentityManifest:cohort.manifest});
 const modelHash=write(name+'-model.json',model);
 results[name]={modelSha256:modelHash,reportSha256:reportHash,train:report.cohort.train,
  targets:Object.fromEntries(FAMILY_NAMES.map(n=>{const x=report.targets[n];return [n,{
   n:x.comparedOn,positives:x.comparisonPositives,brier:x.model.brier,logLoss:x.model.logLoss,
   auc:x.model.rocAuc,ap:x.model.averagePrecision,trainConstantBrier:x.trainOnlyConstant.brier,
   smoothedRateBrier:x.trainOnlySmoothedScheduleRate.brier,
   supportQualified:x.trainingSupportDevelopmentCoverage.supportQualifiedRows}]})),
  coverage:report.fullSixScheduleCoverage,
  advisorCapacity:report.supportConstrainedAdvisorCapacity,
  quantiles:report.operatedDelayQuantileRegressionDevelopment,
  admission:familyResearchAdmission(report)};
}
for(const n of FAMILY_NAMES){
 const a=results.small.targets[n],b=results.expanded.targets[n];
 if(a.n!==b.n||a.positives!==b.positives)throw Error('Target development denominator mismatch '+n);
}
const result={status:'HISTORICAL_NESTED_FIT_RESEARCH_ONLY',codeSha,sources,
 cohort:cohort.manifest,results,customerReady:false,promotionAllowed:false,holdoutEvaluated:false,
 caveat:'Pre-exposed March development only. Fit size is the experimental factor. Compare all-member Brier/log loss on identical per-head development rows; support-conditioned errors cannot be directly compared across different eligible pools. This is not live evidence.'};
write('comparison.json',result);
console.log(JSON.stringify(result,null,2));
