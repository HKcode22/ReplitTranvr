#!/usr/bin/env node
// The only role of this file is traceability: verify links and immutable historical
// run metadata; never train/publish/release a model or create extra schedulers.
import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';

export function validateEvidenceCatalog(catalog,checkpoint,index){
 if(catalog?.schema!=='travnr-pilot-ml-ci-evidence-v1'||
  catalog.repository!=='HKcode22/ReplitTranvr'||catalog.branch!=='pilot'||
  !Array.isArray(catalog.runs))throw Error('Invalid pilot CI catalog');
 if(typeof checkpoint!=='string'||typeof index!=='string')throw Error('Missing Markdown');
 const ids=new Set(),stages=new Set();let successes=0,failures=0;
 for(const r of catalog.runs){
  if(!Number.isSafeInteger(r.runId)||r.runId<=0||ids.has(r.runId))
   throw Error('CI run ID missing/duplicated');
  ids.add(r.runId);
  if(typeof r.stage!=='string'||!r.stage||stages.has(r.stage))
   throw Error('Duplicate/missing CI stage');
  stages.add(r.stage);
  if(!/^[0-9a-f]{40}$/.test(r.sha))throw Error('Missing immutable commit SHA for '+r.runId);
  if(!['success','failure'].includes(r.conclusion))throw Error('Unknown CI conclusion '+r.runId);
  if(!r.what||!r.how||!r.why||!r.report||r.what.length<10)
   throw Error('CI entry needs what/how/why/report '+r.runId);
  if(r.conclusion==='success')successes++;else failures++;
  const link='https://github.com/'+catalog.repository+'/actions/runs/'+r.runId;
  if(!index.includes(']('+link+')'))throw Error('Evidence index missing CI link '+r.runId);
  if(r.conclusion==='success'&&!checkpoint.includes(']('+link+')'))
   throw Error('CHECKPOINTS missing successful exact CI link '+r.runId);
 }
 for(const must of ['34_month_challengers','six_head_catboost_training',
  'may_june_temporal_transfer','science_admission','trained_weights_readback',
  'clean_feature_ablation','int8_calibration_failure'])
  if(!stages.has(must))throw Error('Missing crucial source-backed stage '+must);
 return {status:'ML_CI_LINKS_AND_EXACT_SHA_CATALOG_PASS',successes,failures,
  evidenceEntries:catalog.runs.length,allSuccessfulRunsLinkedInCheckpoints:true,
  failedRunsPreserved:true,customerModelPromoted:false};
}

export function checkRunMetadata(entry,live){
 if(Number(live?.id)!==entry.runId||live.head_sha!==entry.sha||
  live.head_branch!=='pilot'||live.status!=='completed'||
  live.conclusion!==entry.conclusion||
  live.repository?.full_name!=='HKcode22/ReplitTranvr')
  throw Error('GH run metadata differs from pinned source evidence '+entry.runId);
 return true;
}

if(process.argv[1]&&process.argv[1].endsWith('verify-ml-ci-links.mjs')){
 const read=p=>readFileSync(p,'utf8');
 const catalog=JSON.parse(read('governance/ML_CI_RUNS.json'));
 const result=validateEvidenceCatalog(catalog,read('governance/CHECKPOINTS.md'),
  read('governance/ML_CI_EVIDENCE.md'));
 if(process.argv.includes('--online')){
  if(!process.env.GH_TOKEN&&!process.env.GITHUB_TOKEN)
   throw Error('CI online run verification requires GH_TOKEN or GITHUB_TOKEN');
  for(const e of catalog.runs){
   const b=execFileSync('gh',['api','repos/HKcode22/ReplitTranvr/actions/runs/'+e.runId],
    {encoding:'utf8',timeout:30000});
   checkRunMetadata(e,JSON.parse(b));
  }
  result.githubRunStatusAndSHAReadback='VERIFIED_VIA_GITHUB_API';
 }
 console.log(JSON.stringify(result,null,2));
}
