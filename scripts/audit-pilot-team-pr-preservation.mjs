#!/usr/bin/env node
// Read-only snapshot audit of merged Raya/Mahid pilot PRs and research relocations.
// It verifies tracked Git blob identities and refuses lost files. It never edits
// sources, fetches credentials, starts model fitting or uses any customer data.
import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
export const ROOT=fileURLToPath(new URL('../',import.meta.url));
const git=(...args)=>execFileSync('git',args,{cwd:ROOT,encoding:'utf8',maxBuffer:16_000_000}).trim();
const expectedIds=[1096,1097,1098,1099,1100,1101,1102];
const NAME=/^(?:[A-Za-z0-9_.-]+\/)*[A-Za-z0-9_.-]+$/;
const SHA=/^[0-9a-f]{40}$/;
const safePath=p=>typeof p==='string'&&NAME.test(p)&&
 p.split('/').every(segment=>segment!=='.'&&segment!=='..');
export function parseTree(text){
 const map=new Map();
 for(const line of text.split('\n').filter(Boolean)){
  const match=/^([0-7]{6}) blob ([0-9a-f]{40})\t(.+)$/.exec(line);
  if(!match||!safePath(match[3])||map.has(match[3]))
   throw Error('PILOT_TEAM_BAD_GIT_TREE_RECORD');
  map.set(match[3],{mode:match[1],sha:match[2]});
 }
 return map;
}
export function validateTeamSnapshots(manifest,tree,relocation){
 if(manifest?.schema!=='travnr-pilot-team-pr-preservation-v1'||
  !Array.isArray(manifest.prs)||!Array.isArray(relocation.relocations))
  throw Error('PILOT_TEAM_PRESERVATION_MANIFEST_INVALID');
 const ids=manifest.prs.map(p=>p.id).sort((a,b)=>a-b);
 if(JSON.stringify(ids)!==JSON.stringify(expectedIds))
  throw Error('PILOT_TEAM_UNEXPECTED_PR_HISTORY');
 const moved=new Map([...relocation.relocations,
    ...(relocation.checkpointRelocations??[])].map(x=>[x.from,x.to]));
 let rows=0, frozen=0, unchanged=0, modified=0, restored=0;
 const byPR=[];
 for(const pr of manifest.prs){
  if(!SHA.test(pr.merge)||!['mahidbma','raya-media'].includes(pr.author)||
     (pr.id===1101)!==(pr.author==='raya-media')||
     !Array.isArray(pr.paths)||!pr.paths.length)
   throw Error('PILOT_TEAM_INVALID_PR_PROVENANCE');
  const seen=new Set();let count=0;
  for(const item of pr.paths){
   if(!safePath(item.from)||!safePath(item.to)||!SHA.test(item.sha)||
      !['100644','100755'].includes(item.mode)||seen.has(item.from)||
      ![true,false].includes(item.freeze))
    throw Error('PILOT_TEAM_INVALID_SOURCE_RECORD '+pr.id);
   seen.add(item.from);
   if((moved.get(item.from)||item.from)!==item.to)
    throw Error('PILOT_TEAM_UNREVIEWED_RELOCATION '+item.from);
   const current=tree.get(item.to);
   if(!current)throw Error('PILOT_TEAM_CONTRIBUTION_MISSING '+pr.id+' '+item.to);
   if(current.mode!==item.mode)
    throw Error('PILOT_TEAM_CONTRIBUTION_MODE_CHANGED '+pr.id+' '+item.to);
   if(item.freeze&&current.sha!==item.sha)
    throw Error('PILOT_TEAM_FROZEN_ORIGINAL_CHANGED '+pr.id+' '+item.to);
   if(item.freeze)frozen++;
   if(current.sha===item.sha)unchanged++;else modified++;
   if(item.source==='original-pr-head'){
    if(!item.from.startsWith('checkpoints/')||!item.freeze||
       !SHA.test(pr.sourceBranchHead||''))
     throw Error('PILOT_TEAM_ORIGINAL_CHECKPOINT_UNVERIFIED');
    restored++;
   }else if(item.source!=='merge')
    throw Error('PILOT_TEAM_UNKNOWN_PROVENANCE');
   rows++;count++;
  }
  byPR.push({pr:pr.id,author:pr.author,tracked:count,merged:true});
 }
 if(rows!==350||restored!==2||frozen<250)
  throw Error('PILOT_TEAM_PR_COVERAGE_REGRESSION '+JSON.stringify({rows,restored,frozen}));
 return {status:'PILOT_ALL_TEAM_PR_FILES_RETAINED',trackedPRPathRecords:rows,
  originalsCurrentlyByteIdentical:unchanged,originalsLegitimatelyRevised:modified,
  sourceOrEvidenceFilesFrozenByOriginalSHA:frozen,
  originalPRHeadCheckpointsRestored:restored,teamContributions:byPR,
  modelTrainingOrCustomerReleaseEstablished:false};
}
export function audit(){
 const m=JSON.parse(readFileSync(resolve(ROOT,'governance/PILOT_TEAM_PR_PRESERVATION.json'),'utf8'));
 const r=JSON.parse(readFileSync(resolve(ROOT,'governance/PILOT_RESEARCH_RELOCATION_MANIFEST.json'),'utf8'));
 const cp=JSON.parse(readFileSync(resolve(ROOT,'governance/PILOT_CHECKPOINT_RELOCATION_MANIFEST.json'),'utf8'));
 const tree=parseTree(git('ls-tree','-r','--full-tree','HEAD'));
 return validateTeamSnapshots(m,tree,{...r,checkpointRelocations:cp.relocations});
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url))
 console.log(JSON.stringify(audit(),null,2));
