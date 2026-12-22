import test from 'node:test';
import assert from 'node:assert/strict';
import { planProspectiveWindows } from '../scripts/pilot-prospective-sample.mjs';
const seed='fixed-before-acquiring-source-data-20261221';
const start=(d,h)=>`2026-12-${d}T${String(h).padStart(2,'0')}:00:00.000Z`;
const rows=()=>[
  {airport:'ATL',tier:'HUB',startUtc:start(23,0)},
  {airport:'ATL',tier:'HUB',startUtc:start(23,4)},
  {airport:'ORD',tier:'HUB',startUtc:start(23,0)},
  {airport:'SJC',tier:'MID',startUtc:start(23,0)},
  {airport:'SJC',tier:'MID',startUtc:start(23,4)},
  {airport:'FAT',tier:'REGIONAL',startUtc:start(23,0)},
];
const frame=()=>({schema:'travnr-pilot-prospective-window-frame-v1',seed,
  frozenAtUtc:start(22,0),windowMinutes:240,quotas:{HUB:2,MID:1,REGIONAL:1},windows:rows()});
test('seeded schedule-window selection is order invariant, exact tier probabilities, no paid calls',()=>{
  const a=planProspectiveWindows(frame());
  const b=planProspectiveWindows({...frame(),windows:rows().reverse()});
  assert.deepEqual(a,b);
  assert.equal(a.eligibleWindows,6);
  assert.equal(a.selectedWindows,4);
  assert.equal(a.strata.HUB.inclusionProbability,2/3);
  assert.equal(a.strata.MID.inclusionProbability,1/2);
  assert.equal(a.strata.REGIONAL.inclusionProbability,1);
  assert.equal(a.selected.filter(x=>x.tier==='HUB').length,2);
  assert.equal(a.selected.find(x=>x.tier==='MID').designWeight,2);
  assert.equal(a.paidProviderCallsMade,false);
});
test('forbids label, risk, customer, post-event or other undeclared selection inputs',()=>{
  const f=frame(); f.windows[0].outcome='cancelled';
  assert.throws(()=>planProspectiveWindows(f),/unexpected or missing fields/);
  const g=frame();g.modelScore=.99;
  assert.throws(()=>planProspectiveWindows(g),/unexpected or missing fields/);
  const h=frame();h.windows[0].traveler='Alice';
  assert.throws(()=>planProspectiveWindows(h),/unexpected or missing fields/);
});
test('rejects duplicate, malformed, backdated, nonaligned and invalid tier frames',()=>{
  for (const mutate of [
    f=>f.windows.push({...f.windows[0]}),
    f=>f.windows[0].startUtc=start(21,0),
    f=>f.windows[0].startUtc=start(23,2),
    f=>f.windows[0].tier='OTHER',
    f=>f.windows[0].airport='XXXX',
    f=>f.quotas.HUB=-1,
    f=>f.windowMinutes=90,
    f=>f.frozenAtUtc='not-a-time',
  ]) { const f=frame(); mutate(f);assert.throws(()=>planProspectiveWindows(f),/PILOT_WINDOW_FRAME_REFUSED/); }
});
test('empty stratum is counted rather than replaced by favorable flights',()=>{
  const f=frame();f.windows=f.windows.filter(x=>x.tier!=='REGIONAL');
  const a=planProspectiveWindows(f);
  assert.equal(a.strata.REGIONAL.eligibleWindows,0);
  assert.equal(a.strata.REGIONAL.selectedWindows,0);
  assert.equal(a.strata.REGIONAL.inclusionProbability,0);
  assert.equal(a.selectedWindows,3);
});
test('quota above available yields census without invented observations or inflated weights',()=>{
  const f=frame();f.quotas={HUB:99,MID:99,REGIONAL:99};
  const a=planProspectiveWindows(f);
  assert.equal(a.selectedWindows,6);
  assert.ok(a.selected.every(x=>x.selectionProbability===1&&x.designWeight===1));
});
