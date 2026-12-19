#!/usr/bin/env node
// Validate committed progress history and enforce one new timestamped report
// for each substantive pilot commit (called by GitHub CI, no automatic writes).
import {readFileSync,readdirSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {checkpointFilename,indexMarkdown} from './write-pilot-checkpoint.mjs';
const ROOT=fileURLToPath(new URL('../',import.meta.url));
export function verifyProgressFiles(root){
 const dir=join(root,'checkpoints');
 const files=readdirSync(dir).filter(x=>x.endsWith('.md')&&x!=='README.md');
 if(!files.length)throw Error('No dated pilot progress records');
 const expected=indexMarkdown(files);
 if(readFileSync(join(dir,'README.md'),'utf8')!==expected)
  throw Error('Checkpoint index missing or out of chronological sync');
 for(const filename of files){
  const content=readFileSync(join(dir,filename),'utf8');
  const match=/^# Pilot engineering progress — ([^\n]+)\n/.exec(content);
  const sha=/\*\*Git source\/base HEAD before this progress checkpoint was committed:\*\* `([0-9a-f]{40})`/.exec(content);
  if(!match||!sha||
    checkpointFilename(new Date(match[1]),sha[1])!==filename||
    !content.includes('**New commit CI state:** NOT YET VERIFIED')||
    !content.includes('## Progress actually made')||
    !content.includes('## Pilot governing progress and remaining dependencies')||
    !content.includes('## Non-negotiable scientific and branch boundaries'))
   throw Error('Malformed timestamp/source CI scope checkpoint '+filename);
 }
 return {status:'PILOT_TIMESTAMPED_PROGRESS_INDEX_VERIFIED',files:files.length,
  latest:files.sort().at(-1)};
}
export function verifyLatestCommit({paths,baseSha,checkpointContents}){
 if(!Array.isArray(paths)||!/^[0-9a-f]{40}$/.test(baseSha))
  throw Error('Changed file list and first-parent SHA required');
 // Any commit outside checkpoint-only notes must add a new progress report.
 const substantive=paths.some(p=>!p.startsWith('checkpoints/'));
 if(!substantive)return {status:'CHECKPOINTS_ONLY_CHANGE',required:false};
 const candidates=paths.filter(x=>/^checkpoints\/\d{4}-\d{2}-\d{2}T.*\.md$/.test(x));
 if(!candidates.length)throw Error('PROGRESS_CHECKPOINT_MISSING_FOR_SUBSTANTIVE_COMMIT');
 if(candidates.some(p=>!checkpointContents[p]?.includes('source/base HEAD before this progress checkpoint was committed:** `'+baseSha+'`')))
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
  for(const p of added)if(p.startsWith('checkpoints/')&&p.endsWith('.md'))
   actual[p]=readFileSync(join(ROOT,p),'utf8');
  const result=verifyLatestCommit({paths:paths.filter(p=>p.startsWith('checkpoints/')?
    added.includes(p):true),baseSha,checkpointContents:actual});
  console.log(JSON.stringify({...good,...result},null,2));
 }else console.log(JSON.stringify(good,null,2));
}
