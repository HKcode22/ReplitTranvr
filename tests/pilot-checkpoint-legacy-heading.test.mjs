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
test('preserves precisely one original timestamped checkpoint with synonymous original governance heading',()=>{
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
