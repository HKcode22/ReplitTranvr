#!/usr/bin/env node
// Inspect original teammate model generations and original Git blobs. Never modify source.
import {execFileSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
const ROOT=fileURLToPath(new URL('../',import.meta.url));
const git=(...x)=>execFileSync('git',x,{cwd:ROOT,encoding:'utf8',maxBuffer:8_000_000}).trimEnd();
export const ROUND={
 firstTrainer:'research/model-showdown/scripts/train_combined.py',
 secondTrainer:'research/model-showdown/scripts/round2/train_combined.py',
 firstLgbm:'research/model-showdown/scripts/compact_lgbm.py',
 secondLgbm:'research/model-showdown/scripts/round2/compact_lgbm.py',
 research:'research/model-showdown/round2/README.md',
 faa:'research/model-showdown/round2/data/faa_events.parquet',
 plans:'research/model-showdown/round2/data/faa_plans.parquet',
 earlierResults:'research/model-showdown/results/dev-rounds/README.md'
};
export function parseGit(raw){
 const m=new Map();
 for(const line of raw.split('\n').filter(Boolean)){
  const z=/^([0-7]{6}) blob ([0-9a-f]{40})\t(.+)$/.exec(line);
  if(!z)throw Error('PILOT_ROUND_BAD_ORIGINAL_TREE');
  m.set(z[3],{mode:z[1],sha:z[2]});
 }
 return m;
}
export function analyze(tree,manifests){
 const get=path=>{const x=tree.get(path);if(!x||x.mode!=='100644')
   throw Error('PILOT_ROUND_MISSING_ORIGINAL: '+path);return x.sha;};
 for(const key of Object.keys(ROUND))get(ROUND[key]);
 const trainer={old:{path:ROUND.firstTrainer,sha:get(ROUND.firstTrainer)},
  second:{path:ROUND.secondTrainer,sha:get(ROUND.secondTrainer)}};
 if(trainer.old.sha===trainer.second.sha||
    get(ROUND.firstLgbm)===get(ROUND.secondLgbm))
  throw Error('PILOT_ROUND_INCORRECT_IDENTICAL_TRAINER_ASSUMPTION');
 const versions={};
 for(const v of ['v1','v2','v3']){
  const m=manifests[v];
  if(m?.version!=='travnr-combined-'+v||
     m.horizons?.map(h=>h.hours).join(',')!=='2,6,24')
   throw Error('PILOT_ROUND_INVALID_VERSION_MANIFEST: '+v);
  get('models/combined/'+v+'/manifest.json');
  const horizons={};
  for(const h of m.horizons){
   if(Object.keys(h.heads).sort().join(',')!=='cancel,dot,material')
    throw Error('PILOT_ROUND_MISSING_TARGETS: '+v);
   const heads={};
   for(const [head,rows] of Object.entries(h.heads)){
    if(!Array.isArray(rows)||rows.length<1)throw Error('PILOT_ROUND_EMPTY_MODEL');
    heads[head]=rows.map(row=>{
     if(!/^[a-zA-Z0-9_.-]+$/.test(row.model)||!/^[a-zA-Z0-9_.-]+$/.test(row.meta))
      throw Error('PILOT_ROUND_UNSAFE_MANIFEST_MODEL');
     const model='models/combined/'+v+'/'+row.model+'.gz';
     const meta='models/combined/'+v+'/'+row.meta+'.gz';
     return {model,modelSha:get(model),meta,metaSha:get(meta)};
    });
   }
   horizons[h.hours]=heads;
  }
  versions[v]={trainedOn:m.trainedOn,inputs:m.inputs||'original first-generation feature contract',horizons};
 }
 for(const head of ['cancel','dot','material']){
  const a=versions.v2.horizons[24][head];
  const z=versions.v3.horizons[24][head];
  if(a.length!==1||z.length!==1||a[0].modelSha!==z[0].modelSha||
     a[0].metaSha!==z[0].metaSha)throw Error('PILOT_ROUND_T24_SHARED_V2_V3_BYTES_MISMATCH: '+head);
 }
 const grouped=new Map();
 for(const [path,item] of tree)if(path.startsWith('models/combined/')&&
    !path.endsWith('/manifest.json')){
  const list=grouped.get(item.sha)||[];list.push(path);grouped.set(item.sha,list);
 }
 const same=[...grouped].filter(([,p])=>p.length>1);
 if(same.length!==7||same.reduce((s,[,p])=>s+p.length-1,0)!==8)
  throw Error('PILOT_ROUND_IDENTICAL_FITTED_BUNDLE_PROVENANCE_CHANGED');
 return {status:'PILOT_ROUND2_AND_COMBINED_LINEAGE_PASS',
  trainer,sameNamedTrainersAreDifferentGitObjects:true,
  firstLgbmSha:get(ROUND.firstLgbm),secondLgbmSha:get(ROUND.secondLgbm),
  originalFaaAndPlansTracked:true,
  versions,sharedExactModelBlobGroups:7,
  extraIdenticalOriginalVersionPaths:8,v3T24ReusesV2Weights:true,
  noOriginalFilesModified:true,customerReady:false};
}
export function audit(){
 const tree=parseGit(git('ls-tree','-r','--full-tree','HEAD'));
 const m=Object.fromEntries(['v1','v2','v3'].map(v=>[v,JSON.parse(readFileSync(
  resolve(ROOT,'models/combined/'+v+'/manifest.json'),'utf8'))]));
 return analyze(tree,m);
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url))
 console.log(JSON.stringify(audit(),null,2));
