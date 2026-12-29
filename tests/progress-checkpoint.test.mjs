import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {readFileSync,mkdtempSync,mkdirSync,writeFileSync,rmSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {checkpointFilename,renderCheckpoint,indexMarkdown,dayMarkdown,changedFileInventory} from '../scripts/write-pilot-checkpoint.mjs';
import {verifyLatestCommit,verifyProgressFiles} from '../scripts/verify-pilot-checkpoints.mjs';
const at=new Date('2026-12-19T12:09:00.000Z'),sha='a'.repeat(40),name=checkpointFilename(at,sha);
const entry=()=>({at,baseSha:sha,summary:'Actually implemented meaningful pilot backend features',
 changes:['Added tests and research source parity without deploying anything'],
 ciRuns:[{runId:50484447159,sha:'b'.repeat(40),conclusion:'success',
 what:'Real original and expanded model hashes verified'}],
 tiers:[{id:'F008',status:'BLOCKED',scope:'Genuine provider receipt source rights'},
  {id:'T001',status:'VERIFIED',scope:'Existing historical test'}]});
test('timestamp report includes UTC Pacific, immutable base SHA, previous CI and prospective no-go',()=>{
 const report=renderCheckpoint(entry());
 assert.match(report,/2026-12-19T12:09:00\.000Z/);
 assert.match(report,/Pacific:/);
 assert.ok(report.includes(sha));
 assert.ok(report.includes('actions/runs/50484447159'));
 assert.ok(report.includes('F008 Genuine provider receipt source rights'));
 assert.ok(report.includes('NOT YET VERIFIED'));
 assert.ok(report.includes('SEALED'));
 assert.throws(()=>renderCheckpoint({...entry(),changes:[]}),/Incomplete/);
});
test('index sorts dated reports and rejects malformed names and duplicates',()=>{
 const older=checkpointFilename(new Date('2026-12-19T12:00:00.000Z'),sha);
 const index=indexMarkdown(['2026-12-19/'+older,'2026-12-19/'+name]);
 assert.ok(index.indexOf(name)<index.indexOf(older));
 assert.throws(()=>indexMarkdown(['2026-12-19/'+older,'2026-12-19/'+older]),/duplicate/i);
 assert.throws(()=>indexMarkdown(['no-time.md']),/Invalid/);
});
test('root complete index refuses a dated report omitted from the global index',()=>{
 const root=mkdtempSync(join(tmpdir(),'travnr-root-index-'));
 try{
  const dir=join(root,'checkpoints-progress','2026-12-19');mkdirSync(dir,{recursive:true});
  const otherAt=new Date('2026-12-19T12:08:00.000Z'),other=checkpointFilename(otherAt,sha);
  writeFileSync(join(dir,name),renderCheckpoint(entry()));
  writeFileSync(join(dir,other),renderCheckpoint({...entry(),at:otherAt}));
  writeFileSync(join(dir,'README.md'),dayMarkdown('2026-12-19',[name,other]));
  writeFileSync(join(root,'checkpoints-progress','README.md'),indexMarkdown(['2026-12-19/'+name]));
  writeFileSync(join(root,'checkpoints-progress','LATEST_PILOT_HANDOFF.md'),'# test\n\n## Where we are now\n');
  assert.throws(()=>verifyProgressFiles(root),/Checkpoint index missing or unsorted/);
 }finally{rmSync(root,{recursive:true,force:true})}
});

test('root latest list contains only 25 even when complete index has 27 reports',()=>{
 const entries=Array.from({length:27},(_,i)=>'2026-12-19/'+checkpointFilename(
  new Date('2026-12-19T12:'+String(i).padStart(2,'0')+':00.000Z'),sha));
 const page=indexMarkdown(entries);
 const latest=page.split('## Most recent reports\n\n')[1].split('\n\n## Complete immutable index')[0];
 const complete=page.split('## Complete immutable index (27 reports)\n\n')[1].split('\n\nOld original index')[0];
 assert.equal(latest.split('\n').filter(x=>x.startsWith('- [')).length,25);
 assert.equal(complete.split('\n').filter(x=>x.startsWith('- [')).length,27);
});

test('substantive commit without a newly dated checkpoint is rejected',()=>{
 const path='checkpoints-progress/2026-12-19/'+name;
 const txt=renderCheckpoint(entry());
 assert.equal(verifyLatestCommit({paths:['server/ml/a.mjs',path],baseSha:sha,
   checkpointContents:{[path]:txt}}).required,true);
 assert.throws(()=>verifyLatestCommit({paths:['server/ml/a.mjs'],baseSha:sha,
  checkpointContents:{}}),/MISSING/);
 assert.throws(()=>verifyLatestCommit({paths:['server/ml/a.mjs',path],baseSha:'c'.repeat(40),
  checkpointContents:{[path]:txt}}),/does not bind/);
});

test('progress Markdown uses actual newline-separated UTC/Pacific/head fields not raw escaped n',()=>{
 const page=renderCheckpoint(entry());
 assert.ok(page.includes('**UTC:** 2026-12-19T12:09:00.000Z  '+String.fromCharCode(10)+'**Pacific:**'));
 assert.ok(!page.includes('\\\\n**Pacific:**'));
});

test('full committed checkpoint history refuses modified heading, not just filename/CI state',()=>{
 const root=mkdtempSync(join(tmpdir(),'travnr-checkpoint-'));
 try{
  mkdirSync(join(root,'checkpoints-progress','2026-12-19'),{recursive:true});
  const page=renderCheckpoint(entry());
  writeFileSync(join(root,'checkpoints-progress','2026-12-19',name),page);
  writeFileSync(join(root,'checkpoints-progress','2026-12-19','README.md'),dayMarkdown('2026-12-19',[name]));
  writeFileSync(join(root,'checkpoints-progress','README.md'),indexMarkdown(['2026-12-19/'+name]));
  writeFileSync(join(root,'checkpoints-progress','LATEST_PILOT_HANDOFF.md'),'# test\n\n## Where we are now\n');
  assert.equal(verifyProgressFiles(root).files,1);
  writeFileSync(join(root,'checkpoints-progress','2026-12-19',name),page.replace('## Non-negotiable scientific and branch boundaries',
   '## Non-negotiable branch and security boundaries'));
  assert.throws(()=>verifyProgressFiles(root),/Malformed timestamp\/source CI scope checkpoint/);
 }finally{rmSync(root,{recursive:true,force:true})}
});

test('new report contains actual change table and dating navigation',()=>{
 const report=renderCheckpoint({...entry(),changes:['server/ml/check.mjs — added source-aware model verification'],
  fileInventory:[{status:'M',path:'server/ml/check.mjs'},{status:'??',path:'reports/current.md'}]});
 assert.match(report,/Files or code changed/);
 assert.match(report,/server\/ml\/check.mjs/);
 assert.match(report,/Exact file inventory visible at checkpoint authoring/);
 assert.match(report,/reports\/current\.md/);
 assert.match(report,/Real pilot progress and readiness/);
 const index=indexMarkdown(['2026-12-19/'+name]);
 assert.match(index,/LATEST_PILOT_HANDOFF/);
 assert.match(index,/2026-12-19\/README.md/);
 assert.match(dayMarkdown('2026-12-19',[name]),/Latest first/);
 assert.throws(()=>dayMarkdown('2026-12-20',[name]),/Invalid/);
});

test('changed-file inventory reads the real Git worktree and includes untracked files',()=>{
 const root=mkdtempSync(join(tmpdir(),'travnr-inventory-'));
 try{
  execFileSync('git',['init','-q'],{cwd:root});
  execFileSync('git',['config','user.email','test@example.invalid'],{cwd:root});
  execFileSync('git',['config','user.name','test'],{cwd:root});
  writeFileSync(join(root,'tracked.txt'),'before\n');
  execFileSync('git',['add','tracked.txt'],{cwd:root});
  execFileSync('git',['commit','-qm','base'],{cwd:root});
  const base=execFileSync('git',['rev-parse','HEAD'],{cwd:root,encoding:'utf8'}).trim();
  writeFileSync(join(root,'tracked.txt'),'after\n');
  writeFileSync(join(root,'new.txt'),'new\n');
  assert.deepEqual(changedFileInventory(root,base),[
   {status:'??',path:'new.txt'},{status:'M',path:'tracked.txt'}
  ]);
 }finally{rmSync(root,{recursive:true,force:true})}
});
