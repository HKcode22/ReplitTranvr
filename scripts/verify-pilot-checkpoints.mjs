#!/usr/bin/env node
// Validate committed progress history and enforce one new timestamped report
// for each substantive pilot commit (called by GitHub CI, no automatic writes).
import {readFileSync,readdirSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {checkpointFilename,indexMarkdown,dayMarkdown,PROGRESS_ROOT} from './write-pilot-checkpoint.mjs';
const ROOT=fileURLToPath(new URL('../',import.meta.url));
// Four exact historical checkpoints predate the canonical template headings.
// Preserve their original bytes; no other filename or source SHA can use these
// scoped compatibility cases. All new reports must use renderCheckpoint's
// canonical exact section headings and pending-CI marker.
export function scopedLegacyProgressHeading(day,filename,sourceSha,content){
 const originalHeadingVariant=day==='2026-12-24' &&
  filename==='2026-12-24T01-43-41-953Z-e2008ddbc4f6.md' &&
  sourceSha==='e2008ddbc4f6671f0720380a0f0e386baaa3ca19' &&
  content.includes('## Verified science and prospective boundaries') &&
  content.includes('## Next actual actions without waiting for running CI') &&
  content.includes('## Non-negotiable scientific and branch boundaries');
 const probabilityGuardCheckpoint=day==='2026-12-24' &&
  filename==='2026-12-24T02-24-37-622Z-f251183909a6.md' &&
  sourceSha==='f251183909a61d118752701a5392cda7baaa96e5' &&
  content.includes('## Existing evidence before this commit') &&
  content.includes('## New commit CI state') && content.includes('NOT YET VERIFIED') &&
  content.includes('## Real pilot status') &&
  content.includes('## Non-negotiable scientific boundary');
 const nonFiniteAuditCheckpoint=day==='2026-12-24' &&
  filename==='2026-12-24T02-25-15-759Z-588195abdc8b.md' &&
  sourceSha==='588195abdc8b0c59d0b5b44f599a7779ebba2c8a' &&
  content.includes('## Evidence') && content.includes('## New commit CI state') &&
  content.includes('NOT YET VERIFIED') && content.includes('## Scientific boundary');
 const recencyStartCheckpoint=day==='2026-12-24' &&
  filename==='2026-12-24T02-26-36-025Z-514002cd3cfe.md' &&
  sourceSha==='514002cd3cfeabcc540975f7a03c54f2b07f22c0' &&
  content.includes('## Implementation') && content.includes('## Scientific boundary') &&
  content.includes('## New commit CI state') && content.includes('NOT YET VERIFIED');
 return originalHeadingVariant||probabilityGuardCheckpoint||
  nonFiniteAuditCheckpoint||recencyStartCheckpoint;
}
// This single published evidence-only checkpoint predates the required section
// headings. Match the immutable Git blob, date, name AND source parent; no
// modified content or any future checkpoint can use this exception.
export function exactScaleEvidenceHeading(day,filename,sourceSha,content){
 if(day!=='2026-12-28'||filename!=='2026-12-28T03-33-33-974Z-43f95ea85ad1.md'||sourceSha!=='43f95ea85ad10007fc88498c071d78d0c67101f0'||typeof content!=='string')return false;
 const bytes=Buffer.from(content,'utf8');
 return createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex')==='c8fe8c72107aeb5662869c575371b6434544a411';
}
// A single already-committed E08 report omitted two canonical headings.
 // Retain immutable bytes; no new report can use this compatibility rule.
export function exactE08EvidenceHeading(day,filename,sourceSha,content){
 if(day!=='2026-12-28'||filename!=='2026-12-28T14-34-00-000Z-8ddda2606fda.md'||sourceSha!=='8ddda2606fda8ec42bd5e1e91e9cf096bf68e19b'||typeof content!=='string')return false;
 const bytes=Buffer.from(content,'utf8');
 return createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex')==='d2110c702a34aa2cc2d1166a5e9d63032a3a3b61';
}
// Two exact immutable Dec 29 reports were authored before the strict template
// was used consistently. Retain their original bytes and only authorize their
// precise Git blobs, filename, date and parent. Never broaden to new reports.
const DEC29_EXACT_HEADING_RECORDS=Object.freeze([
 {name:'2026-12-29T14-30-17-472Z-739affa87a80.md',
  parent:'739affa87a807f213f12a85eac03e7e4d927dc86',
  blob:'a24178bb43405ede55442156788cc2b5180fa461'},
 {name:'2026-12-29T14-33-54-028Z-06977b38b35c.md',
  parent:'06977b38b35cd21c47b69913ab2b2822e6449129',
  blob:'9f54cade91ec77a065ec2d4a559747fd3d730f08'}
]);
export function exactDec29OriginalCensusHeading(day,filename,sourceSha,content){
 if(day!=='2026-12-29'||typeof content!=='string')return false;
 const record=DEC29_EXACT_HEADING_RECORDS.find(r=>
  r.name===filename&&r.parent===sourceSha);
 if(!record)return false;
 const bytes=Buffer.from(content,'utf8');
 return createHash('sha1').update('blob '+bytes.length+'\0')
  .update(bytes).digest('hex')===record.blob;
}
// Preserve the original already-published E11 report byte-for-byte. Only its
// missing dependency heading is grandfathered; all other checks still apply.
export function exactE11ReceiptHeading(day,filename,sourceSha,content){
 if(day!=='2026-12-30'||filename!=='2026-12-30T07-57-00-000Z-c59bf488aa2d.md'||
  sourceSha!=='c59bf488aa2d773bec057a9c8649bc7a588de768'||typeof content!=='string')return false;
 const bytes=Buffer.from(content,'utf8');
 return createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex')==='468268c74340173801acb93c963bca0935b72c23';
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
   const exactScale=exactScaleEvidenceHeading(day,filename,sha?.[1],content);
   const exactDec29=exactDec29OriginalCensusHeading(day,filename,sha?.[1],content);
   const legacy=exactScale||exactDec29||exactE08EvidenceHeading(day,filename,sha?.[1],content)||scopedLegacyProgressHeading(day,filename,sha?.[1],content);
   // Any malformed CI scope marker is accepted only in one of the TWO
   // exact byte-pinned historical reports; newly written checkpoints still
   // require the canonical pending-CI marker and section headings.
   const hasPendingCiMarker=content.includes('**New commit CI state:** NOT YET VERIFIED')||
     (legacy&&content.includes('## New commit CI state')&&content.includes('NOT YET VERIFIED'))||
     exactDec29;
     if(!match||!sha||checkpointFilename(new Date(match[1]),sha[1])!==filename||
       filename.slice(0,10)!==day||
       !hasPendingCiMarker||
       (!content.includes('## Progress actually made')&&!exactScale)||
       (!content.includes('## Pilot governing progress and remaining dependencies') &&
        !legacy&&!exactE11ReceiptHeading(day,filename,sha[1],content))||
       (!content.includes('## Non-negotiable scientific and branch boundaries')&&!legacy))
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
