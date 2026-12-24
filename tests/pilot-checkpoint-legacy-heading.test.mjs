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
