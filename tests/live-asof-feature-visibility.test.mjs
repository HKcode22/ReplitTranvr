import test from 'node:test';
import assert from 'node:assert/strict';
import {legSeenBy,depStateAt,arrStateAt} from '../server/live/normalize.mjs';
import {inboundState,logFeatures,eveningBefore,flightHistory,buildInput} from '../server/live/inputs.mjs';
const M=60_000,H=3_600_000,T=Date.parse('2026-12-22T16:10:00Z');
const target={key:'WN1234|STL|2026-12-22',flight:'WN1234',carrier:'WN',
  origin:'STL',dest:'DEN',originTz:'UTC',destTz:'UTC',
  schedDep:T+110*M,schedArr:T+5*H,seenAt:T,distanceMiles:300};
const predecessor={key:'prev',flight:'WN987',carrier:'WN',origin:'MDW',dest:'STL',
  schedDep:T-70*M,schedArr:T+5*M,originTz:'UTC',destTz:'UTC',
  actDep:T-55*M,actArr:null,seenAt:T-10*M,cancelled:false};
test('post-cutoff first receipt never rewinds into a flight state from earlier T',()=>{
  const past={...predecessor,schedArr:T-20*M,actArr:T-10*M};
  assert.equal(legSeenBy(past,T),true);
  assert.equal(depStateAt(past,T).unknown,undefined);
  assert.equal(arrStateAt(past,T).unknown,undefined);
  const late={...past,seenAt:T+M};
  assert.equal(legSeenBy(late,T),false);
  assert.equal(depStateAt(late,T).unknown,true);
  assert.equal(arrStateAt(late,T).unknown,true);
  assert.equal(legSeenBy({...past,seenAt:undefined},T),false);
});
test('inbound predecessor source received after T cannot create tail chain or observed delay',()=>{
  const before=inboundState(target,[predecessor,target],T);
  assert.match(before.inboundBucket,/left/);
  assert.ok(before.prevLeg);
  const late=inboundState(target,[{...predecessor,seenAt:T+M},target],T);
  assert.equal(late.inboundBucket,'none_known');
  assert.equal(late.prevLeg,undefined);
  assert.equal(late.chainDelayMin,0);
});
test('past outcome logs received after cutoff cannot inflate recent rates or taxi time',()=>{
  const earlier={...predecessor,origin:'STL',dest:'DEN',carrier:'WN',
    schedDep:Date.parse('2026-12-21T10:00:00Z'),schedArr:Date.parse('2026-12-21T12:00:00Z'),
    cancelled:true,actDep:null,actArr:null,seenAt:T-M};
  const covered=()=>true;
  const good=logFeatures(target,T,{log:[earlier],covered});
  assert.notEqual(good.z.z_org_d1_rate,null);
  const late=logFeatures(target,T,{log:[{...earlier,seenAt:T+M}],covered});
  assert.equal(late.z.z_org_d1_rate,null);
  assert.ok(late.missing.includes('z_org_d1'));
});
test('yesterday aircraft facts and last-14-day flight history require actual recorded visibility',()=>{
  const last={...predecessor,schedDep:Date.parse('2026-12-21T04:00:00Z'),
    schedArr:Date.parse('2026-12-21T06:00:00Z'),actArr:Date.parse('2026-12-21T07:00:00Z')};
  const targetSameDay={...target};
  assert.equal(eveningBefore(targetSameDay,T,[{...last,seenAt:T+M}]).z_prev_legs,null);
  assert.equal(eveningBefore(targetSameDay,T,[{...last,seenAt:T-M}]).z_prev_legs,1);
  const h=flightHistory(target,[{...last,seenAt:T+M}],{},T);
  assert.equal(h.recent.n,0);assert.equal(h.known,false);
  // Visibility alone does not qualify a provider search item as the same
  // operating flight. WN987 is the preceding aircraft leg, not WN1234.
  const unrelated=flightHistory(target,[{...last,seenAt:T-M}],{},T);
  assert.equal(unrelated.known,false);
  const sameOperatingFlight={...last,flight:target.flight,carrier:target.carrier,
    origin:target.origin,dest:target.dest,seenAt:T-M};
  const qualified=flightHistory(target,[sameOperatingFlight],{},T);
  assert.equal(qualified.known,true);
  assert.throws(()=>flightHistory(target,[last],{}),/explicit as-of cutoff/);
});
test('future-observed airport board cannot become a pre-cutoff scheduled traffic bank',()=>{
 const future={...predecessor,origin:'STL',seenAt:T+M,schedDep:T-30*M};
 const old={...future,seenAt:T-M};
 const no=buildInput({T,target,network:[future],covered:()=>false,log:[]});
 const yes=buildInput({T,target,network:[old],covered:()=>false,log:[]});
 assert.equal(no.input.extra.x_origin_daily_deps,0);
 assert.ok(yes.input.extra.x_origin_daily_deps>no.input.extra.x_origin_daily_deps);
});
