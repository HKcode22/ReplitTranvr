#!/usr/bin/env node
// Validate committed progress history and enforce one new timestamped report
// for each substantive pilot commit (called by GitHub CI, no automatic writes).
import {readFileSync,readdirSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {checkpointFilename,indexMarkdown,dayMarkdown,PROGRESS_ROOT} from './write-pilot-checkpoint.mjs';
const ROOT=fileURLToPath(new URL('../',import.meta.url));
// A single historical checkpoint was authored with a semantically equivalent
// governance heading. Preserve its original bytes; no other filename, source SHA
// or future checkpoint can use this legacy spelling. All subsequent checkpoints
// must use renderCheckpoint's canonical exact section headings.
export function scopedLegacyProgressHeading(day,filename,sourceSha,content){
 return day==='2026-12-24' &&
  filename==='2026-12-24T01-43-41-953Z-e2008ddbc4f6.md' &&
  sourceSha==='e2008ddbc4f6671f0720380a0f0e386baaa3ca19' &&
  content.includes('## Verified science and prospective boundaries') &&
  content.includes('## Next actual actions without waiting for running CI') &&
  content.includes('## Non-negotiable scientific and branch boundaries');
}
export function verifyProgressFiles(root){
 const dir=join(root,PROGRESS_ROOT);
 const days=readdirSync(dir,{withFileTypes:true})
  .filter(x=>x.isDirectory()&&/^\d{4}-\d{2}-\d{2}$/.test(x.name))
  .map(x=>x.name).sort();
 const all=[];
 for(const day of days){
   const files=readdirSync(join(dir,day))
    .filter(x=>x.endsWith('.md')&&x!=='README.md');
   if(readFileSync(join(dir,day,'README.md'),'utf8')!==dayMarkdown(day,files))
     throw Error('Checkpoint date index missing or unsorted '+day);
   for(const filename of files){
     const content=readFileSync(join(dir,day,filename),'utf8');
     const match=/^# Pilot engineering progress — ([^\n]+)\n/.exec(content);
     const sha=/\*\*Git source\/base HEAD before this progress checkpoint was committed:\*\* \x60([0-9a-f]{40})\x60/.exec(content);
     if(!match||!sha||checkpointFilename(new Date(match[1]),sha[1])!==filename||
       filename.slice(0,10)!==day||
       !content.includes('**New commit CI state:** NOT YET VERIFIED')||
       !content.includes('## Progress actually made')||
       (!content.includes('## Pilot governing progress and remaining dependencies') &&
        !scopedLegacyProgressHeading(day,filename,sha?.[1],content))||
       !content.includes('## Non-negotiable scientific and branch boundaries'))
       throw Error('Malformed timestamp/source CI scope checkpoint '+day+'/'+filename);
     all.push(day+'/'+filename);
   }
 }
 if(!all.length)throw Error('No dated pilot progress records');
 if(readFileSync(join(dir,'README.md'),'utf8')!==indexMarkdown(all))
   throw Error('Checkpoint index missing or unsorted');
 if(!readFileSync(join(dir,'LATEST_PILOT_HANDOFF.md'),'utf8').includes('## Where we are now'))
   throw Error('Canonical handoff missing or incomplete');
 return {status:'PILOT_TIMESTAMPED_PROGRESS_INDEX_VERIFIED',files:all.length,
   dateFolders:days.length,latest:all.sort().at(-1)};
}
export function verifyLatestCommit({paths,baseSha,checkpointContents}){
 if(!Array.isArray(paths)||!/^[0-9a-f]{40}$/.test(baseSha))
  throw Error('Changed file list and first-parent SHA required');
 const substantive=paths.some(p=>!p.startsWith(PROGRESS_ROOT+'/'));
 if(!substantive)return {status:'CHECKPOINTS_ONLY_CHANGE',required:false};
 const candidates=paths.filter(x=>/^checkpoints-progress\/\d{4}-\d{2}-\d{2}\/\d{4}-\d{2}-\d{2}T.*\.md$/.test(x));
 if(!candidates.length)throw Error('PROGRESS_CHECKPOINT_MISSING_FOR_SUBSTANTIVE_COMMIT');
 const marker='source/base HEAD before this progress checkpoint was committed:** '+
   String.fromCharCode(96)+baseSha+String.fromCharCode(96);
 if(!candidates.some(p=>checkpointContents[p]?.includes(marker)))
  throw Error('Progress checkpoint does not bind previous source SHA');
 return {status:'SUBSTANTIVE_COMMIT_HAS_TIMESTAMPED_PROGRESS_CHECKPOINT',required:true,
  sourceParentSha:baseSha,reportCount:candidates.length};
}
if(process.argv[1]&&process.argv[1].endsWith('verify-pilot-checkpoints.mjs')){
 const good=verifyProgressFiles(ROOT);
 if(process.argv.includes('--require-head')){
  const git=(...args)=>execFileSync('git',args,{cwd:ROOT,encoding:'utf8'}).trim();
  if(git('branch','--show-current')!=='pilot'&&process.env.GITHUB_REF!=='refs/heads/pilot')
   throw Error('Only check pilot push commits');
  const baseSha=git('rev-parse','HEAD^');
  const paths=git('diff-tree','--no-commit-id','--name-only','-r','HEAD').split('\n').filter(Boolean);
  const added=git('diff-tree','--no-commit-id','--name-only','--diff-filter=A','-r','HEAD').split('\n').filter(Boolean);
  const actual={};
  for(const p of added)if(p.startsWith(PROGRESS_ROOT+'/')&&p.endsWith('.md'))
   actual[p]=readFileSync(join(ROOT,p),'utf8');
  const result=verifyLatestCommit({paths:paths.filter(p=>p.startsWith(PROGRESS_ROOT+'/')?
    added.includes(p):true),baseSha,checkpointContents:actual});
  console.log(JSON.stringify({...good,...result},null,2));
 }else console.log(JSON.stringify(good,null,2));
}
