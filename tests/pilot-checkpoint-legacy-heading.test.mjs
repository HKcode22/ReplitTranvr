import test from 'node:test';
import assert from 'node:assert/strict';
import {scopedLegacyProgressHeading} from '../scripts/verify-pilot-checkpoints.mjs';
const day='2026-12-24';
const name='2026-12-24T01-43-41-953Z-e2008ddbc4f6.md';
const sha='e2008ddbc4f6671f0720380a0f0e386baaa3ca19';
const content=['# Pilot engineering progress — 2026-12-24T01:43:41.953Z',
 '## Verified science and prospective boundaries',
 '## Next actual actions without waiting for running CI',
 '## Non-negotiable scientific and branch boundaries'].join('\n');
test('preserves exact original timestamped checkpoints with synonymous historical headings',()=>{
 assert.equal(scopedLegacyProgressHeading(day,name,sha,content),true);
});
test('different timestamp, different source or missing boundary cannot bypass canonical section verification',()=>{
 for(const [d,n,s,c] of [
  ['2026-12-23',name,sha,content],
  [day,'2026-12-24T01-44-41-953Z-e2008ddbc4f6.md',sha,content],
  [day,name,'0'.repeat(40),content],
  [day,name,sha,content.replace('## Verified science and prospective boundaries','')],
  [day,name,sha,content.replace('## Non-negotiable scientific and branch boundaries','')],
  [day,name,sha,content.replace('## Next actual actions without waiting for running CI','')]])
   assert.equal(scopedLegacyProgressHeading(d,n,s,c),false);
});
const olderName='2026-12-24T02-24-37-622Z-f251183909a6.md';
const olderSha='f251183909a61d118752701a5392cda7baaa96e5';
const olderContent=['# Pilot engineering progress — 2026-12-24T02:24:37.622Z',
 '## Progress actually made','## Existing evidence before this commit',
 '## New commit CI state','NOT YET VERIFIED','## Real pilot status',
 '## Non-negotiable scientific boundary'].join('\n');
const auditName='2026-12-24T02-25-15-759Z-588195abdc8b.md';
const auditSha='588195abdc8b0c59d0b5b44f599a7779ebba2c8a';
const auditContent=['# Pilot engineering progress — 2026-12-24T02:25:15.759Z',
 '## Progress actually made','## Evidence','## New commit CI state','NOT YET VERIFIED',
 '## Scientific boundary'].join('\n');
const recencyName='2026-12-24T02-26-36-025Z-514002cd3cfe.md';
const recencySha='514002cd3cfeabcc540975f7a03c54f2b07f22c0';
const recencyContent=['# Pilot engineering progress — 2026-12-24T02:26:36.025Z',
 '## Progress actually made','## Implementation','## Scientific boundary',
 '## New commit CI state','NOT YET VERIFIED'].join('\n');
test('preserves exact earlier checkpoints without broadening future exceptions',()=>{
 for(const [n,s,c] of [[olderName,olderSha,olderContent],
   [auditName,auditSha,auditContent],[recencyName,recencySha,recencyContent]])
   assert.equal(scopedLegacyProgressHeading(day,n,s,c),true);
 for(const [d,n,s,c] of [
  ['2026-12-23',olderName,olderSha,olderContent],
  [day,'2026-12-24T02-25-37-622Z-f251183909a6.md',olderSha,olderContent],
  [day,olderName,'0'.repeat(40),olderContent],
  [day,olderName,olderSha,olderContent.replace('## New commit CI state','')],
  [day,olderName,olderSha,olderContent.replace('NOT YET VERIFIED','')],
  [day,auditName,auditSha,auditContent.replace('## Evidence','')],
  [day,recencyName,recencySha,recencyContent.replace('## Implementation','')]])
   assert.equal(scopedLegacyProgressHeading(d,n,s,c),false);
});

import {readFileSync} from 'node:fs';
import {exactScaleEvidenceHeading} from '../scripts/verify-pilot-checkpoints.mjs';
test('published scale checkpoint exception binds exact immutable bytes and all identity fields',()=>{
 const d='2026-12-28',n='2026-12-28T03-33-33-974Z-43f95ea85ad1.md',s='43f95ea85ad10007fc88498c071d78d0c67101f0';
 const c=readFileSync(new URL('../checkpoints-progress/'+d+'/'+n,import.meta.url),'utf8');
 assert.equal(exactScaleEvidenceHeading(d,n,s,c),true);
 assert.equal(exactScaleEvidenceHeading(d,n,s,c+'\n'),false);
 assert.equal(exactScaleEvidenceHeading(d,n,'0'.repeat(40),c),false);
 assert.equal(exactScaleEvidenceHeading('2026-12-29',n,s,c),false);
 assert.equal(exactScaleEvidenceHeading(d,n.replace('03-33','03-34'),s,c),false);
});

import {exactE08EvidenceHeading} from '../scripts/verify-pilot-checkpoints.mjs';
test('only the immutable published E08 report can use its exact heading compatibility rule',()=>{
 const d='2026-12-28',n='2026-12-28T14-34-00-000Z-8ddda2606fda.md',s='8ddda2606fda8ec42bd5e1e91e9cf096bf68e19b';
 const c=readFileSync(new URL('../checkpoints-progress/'+d+'/'+n,import.meta.url),'utf8');
 assert.equal(exactE08EvidenceHeading(d,n,s,c),true);
 for(const [day,name,sha,body] of [[d,n,s,c+'\n'],[d,n,'0'.repeat(40),c],['2026-12-29',n,s,c],[d,n.replace('14-34','14-35'),s,c]])
  assert.equal(exactE08EvidenceHeading(day,name,sha,body),false);
});

import {exactDec29OriginalCensusHeading} from '../scripts/verify-pilot-checkpoints.mjs';
test('two Dec29 original BTS evidence checkpoints remain immutable and exactly pinned',()=>{
 const day='2026-12-29';
 for(const [name,parent] of [
  ['2026-12-29T14-30-17-472Z-739affa87a80.md','739affa87a807f213f12a85eac03e7e4d927dc86'],
  ['2026-12-29T14-33-54-028Z-06977b38b35c.md','06977b38b35cd21c47b69913ab2b2822e6449129']
 ]){
  const content=readFileSync(new URL('../checkpoints-progress/'+day+'/'+name,import.meta.url),'utf8');
  assert.equal(exactDec29OriginalCensusHeading(day,name,parent,content),true);
  assert.equal(exactDec29OriginalCensusHeading(day,name,parent,content+'\n'),false);
  assert.equal(exactDec29OriginalCensusHeading(day,name,'0'.repeat(40),content),false);
  assert.equal(exactDec29OriginalCensusHeading('2026-12-28',name,parent,content),false);
  assert.equal(exactDec29OriginalCensusHeading(day,name.replace('T14-','T15-'),parent,content),false);
 }
});

import {exactE11ReceiptHeading} from '../scripts/verify-pilot-checkpoints.mjs';
test('E11 published receipt checkpoint has one exact immutable dependency-heading exception',()=>{
 const day='2026-12-30',name='2026-12-30T07-57-00-000Z-c59bf488aa2d.md',parent='c59bf488aa2d773bec057a9c8649bc7a588de768';
 const body=readFileSync(new URL('../checkpoints-progress/'+day+'/'+name,import.meta.url),'utf8');
 assert.equal(exactE11ReceiptHeading(day,name,parent,body),true);
 for(const [d,n,s,c] of [[day,name,parent,body+'\n'],[day,name,'0'.repeat(40),body],['2026-12-29',name,parent,body],[day,name.replace('07-57','07-58'),parent,body]])
  assert.equal(exactE11ReceiptHeading(d,n,s,c),false);
});
