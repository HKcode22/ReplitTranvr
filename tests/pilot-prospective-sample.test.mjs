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

import { auditProspectiveWindowCoverage,auditReconstructedProspectiveWindowCoverage } from '../scripts/pilot-prospective-sample.mjs';
const coverage=(a)=>a.selected.map((w,i)=>({id:w.id,captureStatus:i%3===0?'complete':i%3===1?'partial':'missed',
  eligibleFlights:i%3===0?10:null,matchedFlights:i%3===2?null:8,
  t2FrozenScores:i%3===2?null:6,knownCancellationLabels:i%3===2?null:8,
  knownMaterialLabels:i%3===2?null:5}));
test('coverage reconciliation preserves all missed and partial windows instead of biased total rate',()=>{
  const p=planProspectiveWindows(frame());const rows=coverage(p);
  const r=auditProspectiveWindowCoverage(p,rows);
  assert.equal(r.overall.selected,4);
  assert.equal(r.overall.complete,2);
  assert.equal(r.overall.partial,1);
  assert.equal(r.overall.missed,1);
  assert.equal(r.overall.eligibleInComplete,20);
  assert.equal(r.overall.t2CaptureFractionWithinComplete,.6);
  assert.equal(r.overall.allSelectedFlightCaptureRate,null);
  assert.equal(r.statisticallyRepresentativeOfFlights,false);
  assert.equal(Object.values(r.byTier).reduce((s,x)=>s+x.selected,0),4);
});
test('coverage refuses unseen, omitted, duplicate and invalid complete or partial denominators',()=>{
  const p=planProspectiveWindows(frame());const rows=coverage(p);
  for (const changed of [
    rows.slice(1),[...rows,rows[0]],rows.map((x,i)=>i?x:{...x,id:'OTHER'}),
    rows.map((x,i)=>i?x:{...x,eligibleFlights:null}),
    rows.map((x,i)=>i===1?{...x,eligibleFlights:5}:x),
    rows.map((x,i)=>i===2?{...x,t2FrozenScores:0}:x),
  ]) assert.throws(()=>auditProspectiveWindowCoverage(p,changed),/PILOT_WINDOW_FRAME_REFUSED/);
});

test('precommitted sample must precede earliest T-6 cutoff and stable whole-block tier identity',()=>{
 const f=frame();f.frozenAtUtc='2026-12-22T18:00:00.000Z';assert.equal(planProspectiveWindows(f).selectedWindows,4);
 f.frozenAtUtc='2026-12-22T18:01:00.000Z';assert.throws(()=>planProspectiveWindows(f),/earliest T-6/);
 const g=frame();g.windows[0].startUtc='2026-12-23T00:00:01.000Z';assert.throws(()=>planProspectiveWindows(g),/windows must start/);
 const h=frame();h.windows[1].tier='MID';assert.throws(()=>planProspectiveWindows(h),/tier changed/);
});
test('reconstructed selection audit rejects modified seed, frame, selected weights and reordered selection',()=>{
 const f=frame(),p=planProspectiveWindows(f),rows=coverage(p);
 const r=auditReconstructedProspectiveWindowCoverage(f,p,rows);
 assert.equal(r.selectionReconstructedFromFrame,true);
 assert.equal(r.independentlyVerifiedFrameFreezeClock,false);assert.equal(r.independentlyVerifiedFlightRoster,false);
 assert.equal(r.customerReady,false);
 assert.equal(auditProspectiveWindowCoverage(p,rows).selectionReconstructedFromFrame,false);
 for(const change of [
  q=>q.seedSha256='0'.repeat(64),
  q=>q.frameSha256='0'.repeat(64),
  q=>q.selected[0].designWeight=999,
  q=>q.selected.reverse(),
  q=>q.strata.HUB.eligibleWindows=99
 ]){const q=structuredClone(p);change(q);assert.throws(()=>auditReconstructedProspectiveWindowCoverage(f,q,rows),/selection differs/)}
 assert.throws(()=>auditReconstructedProspectiveWindowCoverage({...f,seed:f.seed+'changed'},p,rows),/selection differs/);
});


test('complete-window aggregate overflow is refused even with safe per-window census',()=>{
 const f=frame(),p=planProspectiveWindows(f);
 const keys=['eligibleFlights','matchedFlights','t2FrozenScores','knownCancellationLabels','knownMaterialLabels'];
 const complete=(w,n)=>({id:w.id,captureStatus:'complete',...Object.fromEntries(keys.map(k=>[k,n]))});
 const large=p.selected.map((w,i)=>complete(w,i===0?Number.MAX_SAFE_INTEGER:i===1?2:0));
 assert.throws(()=>auditReconstructedProspectiveWindowCoverage(f,p,large),/aggregate exceeds safe integer range/);
 const boundary=p.selected.map((w,i)=>complete(w,i===0?Number.MAX_SAFE_INTEGER:0));
 assert.equal(auditReconstructedProspectiveWindowCoverage(f,p,boundary).overall.eligibleInComplete,Number.MAX_SAFE_INTEGER);
 const ordinary=p.selected.map(w=>complete(w,2));
 assert.equal(auditReconstructedProspectiveWindowCoverage(f,p,ordinary).overall.eligibleInComplete,2*p.selected.length);
});
