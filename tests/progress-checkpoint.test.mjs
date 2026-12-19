import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {checkpointFilename,renderCheckpoint,indexMarkdown} from '../scripts/write-pilot-checkpoint.mjs';
import {verifyLatestCommit} from '../scripts/verify-pilot-checkpoints.mjs';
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
 const index=indexMarkdown([older,name]);
 assert.ok(index.indexOf(name)<index.indexOf(older));
 assert.throws(()=>indexMarkdown([older,older]),/Duplicate/);
 assert.throws(()=>indexMarkdown(['no-time.md']),/Invalid/);
});
test('substantive commit without a newly dated checkpoint is rejected',()=>{
 const path='checkpoints/'+name;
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
