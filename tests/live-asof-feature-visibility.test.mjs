import test from 'node:test';
import assert from 'node:assert/strict';
import {legSeenBy,depStateAt,arrStateAt,boardResponseShapeQualified,mergeVisibleLegs} from '../server/live/normalize.mjs';
import {inboundState,logFeatures,eveningBefore,flightHistory,buildInput,planeFacts,aircraftFactsReceipt,aircraftResponseMatchesRegistration,normalizedRegistration,historyReceiptRows} from '../server/live/inputs.mjs';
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
 // Complete synthetic board coverage isolates received-row as-of visibility.
 const no=buildInput({T,target,network:[future],covered:()=>true,log:[]});
 const yes=buildInput({T,target,network:[old],covered:()=>true,log:[]});
 assert.equal(no.input.extra.x_origin_daily_deps,0);
 assert.ok(yes.input.extra.x_origin_daily_deps>no.input.extra.x_origin_daily_deps);
});

test('historical DOT/cancellation denominator refuses arrival events after first source receipt',()=>{
  const one={...predecessor,origin:'STL',dest:'DEN',carrier:'WN',
    schedDep:Date.parse('2026-12-21T09:00:00Z'),
    schedArr:Date.parse('2026-12-21T11:00:00Z'),
    actDep:Date.parse('2026-12-21T09:10:00Z'),
    actArr:Date.parse('2026-12-21T11:30:00Z'),
    cancelled:false,diverted:false,status:'Arrived',
    seenAt:Date.parse('2026-12-21T10:30:00Z')};
  const cutoff=(log)=>logFeatures(target,T,{log,covered:()=>true});
  const invalid=cutoff([one]);
  assert.equal(invalid.z.z_org_d1_rate,null);
  assert.ok(invalid.missing.includes('z_org_d1'));
  assert.equal(cutoff([{...one,seenAt:Date.parse('2026-12-21T12:00:00Z')}])
    .z.z_org_d1_rate!==null,true);
  assert.equal(cutoff([{...one,actArr:T+M,seenAt:T-M}]).z.z_org_d1_rate,null);
  // An observed cancellation with no claimed arrival is a valid witnessed
  // historical event; the conservative clock test must retain it.
  const cancelled={...one,cancelled:true,status:'Canceled',
    actDep:null,actArr:null,seenAt:Date.parse('2026-12-21T12:00:00Z')};
  assert.notEqual(cutoff([cancelled]).z.z_org_d1_canc,null);
});

test('historical route padding and taxi metrics do not ingest future or never-seen event clocks',()=>{
  const base=Date.parse('2026-12-10T09:00:00Z');
  const rows=Array.from({length:5},(_,i)=>{
    const dep=base+i*24*H,arr=dep+2*H;
    return {key:'history'+i,origin:target.origin,dest:target.dest,
      carrier:target.carrier,flight:target.flight,originTz:'UTC',destTz:'UTC',
      schedDep:dep,schedArr:arr,actDep:dep+5*M,actArr:arr+10*M,
      taxiOutMin:20,seenAt:arr+H,status:'Arrived',cancelled:false};
  });
  const good=logFeatures(target,T,{log:rows,covered:()=>true});
  assert.notEqual(good.z.z_pad,null);
  assert.notEqual(good.z.z_org_taxiout30,null);
  const tooEarly=rows.map(l=>({...l,seenAt:l.actDep+5*M}));
  const bad=logFeatures(target,T,{log:tooEarly,covered:()=>true});
  assert.equal(bad.z.z_pad,null);
  assert.equal(bad.z.z_org_taxiout30,null);
  assert.ok(bad.missing.includes('z_pad'));
  assert.ok(bad.missing.includes('z_org_taxiout30'));
  const future=rows.map(l=>({...l,seenAt:T-M,actArr:T+M}));
  const invalid=logFeatures(target,T,{log:future,covered:()=>true});
  assert.equal(invalid.z.z_pad,null);
});

test('yesterday aircraft previous arrival delay requires receiver receipt after arrival event',()=>{
  const last={...predecessor,
    schedDep:Date.parse('2026-12-21T04:00:00Z'),
    schedArr:Date.parse('2026-12-21T06:00:00Z'),
    actDep:Date.parse('2026-12-21T04:10:00Z'),
    actArr:Date.parse('2026-12-21T07:00:00Z'),
    seenAt:Date.parse('2026-12-21T06:30:00Z'),
    status:'Arrived'};
  const early=eveningBefore(target,T,[last]);
  assert.equal(early.z_prev_legs,1);
  assert.equal(early.z_prev_last_arrdelay,null);
  const later=eveningBefore(target,T,[{...last,seenAt:Date.parse('2026-12-21T07:30:00Z')}]);
  assert.equal(later.z_prev_last_arrdelay,60);
});

test('airport departed and arrived states reject future-to-receipt actual events',()=>{
  const sched=T-40*M,act=T-39*M,earlyReceipt=T-50*M,lateReceipt=T-M;
  const source={key:'WN456|STL|2026-12-22',flight:'WN456',carrier:'WN',
    origin:'STL',dest:'DEN',schedDep:sched,schedArr:sched,
    actDep:act,actArr:act,cancelled:false,status:'Arrived',seenAt:earlyReceipt};
  // The receiver only saw the schedule before the event happened. At T an
  // overdue/unknown state must not be rewritten to a punctual observed event.
  assert.equal(depStateAt(source,T).unknown,true);
  assert.equal(arrStateAt(source,T).unknown,true);
  const witnessed={...source,seenAt:lateReceipt};
  assert.equal(depStateAt(witnessed,T).bad,0);
  assert.equal(arrStateAt(witnessed,T).bad,0);
});

test('previous aircraft cannot claim landed before its actual-arrival receipt',()=>{
  const p={...predecessor,schedArr:T-20*M,
    actDep:T-60*M,actArr:T-5*M,seenAt:T-30*M};
  const before=inboundState(target,[p,target],T);
  assert.match(before.inboundBucket,/^left_/);
  assert.notEqual(before.inboundBucket,'landed_15_30');
  const received=inboundState(target,[{...p,seenAt:T-M},target],T);
  assert.equal(received.inboundBucket,'landed_15_30');
  assert.equal(received.inboundDelayMin,15);
});

test('aircraft upstream chain delay refuses departure event later than source receipt',()=>{
  const p={...predecessor,actDep:T-55*M,seenAt:T-65*M,
    schedArr:T+5*M};
  const hidden=inboundState(target,[p,target],T);
  assert.equal(hidden.chainDelayMin,0);
  assert.equal(hidden.inboundBucket,'none_known');
  assert.equal(hidden.sourceUncertain,true);
  const seen=inboundState(target,[{...p,seenAt:T-10*M},target],T);
  assert.equal(seen.chainDelayMin,15);
  assert.match(seen.inboundBucket,/left_/);
});

test('aircraft metadata receipt clock is authoritative for both current and typical-aircraft features',()=>{
 const raw={numSeats:180,ageYears:5,numEngines:2,manufacturer:'Boeing',
   receiverObservedAtMs:T-30*H};
 const received=aircraftFactsReceipt({at:T+M,data:raw});
 assert.equal(received.receiverObservedAtMs,T+M);
 assert.equal(raw.receiverObservedAtMs,T-30*H);
 assert.equal(aircraftFactsReceipt({data:raw}),null);
 assert.equal(aircraftFactsReceipt({at:NaN,data:raw}),null);
 assert.equal(aircraftFactsReceipt({at:T,data:[]}),null);
 assert.equal(planeFacts(received,'2026-12-22',T).z_seats,null);
 assert.equal(planeFacts(received,'2026-12-22').z_seats,null);
 assert.equal(planeFacts(received,'2026-12-22',T+M).z_seats,180);
 const early=aircraftFactsReceipt({at:T,data:raw});
 const pastDep=target.schedDep-3*24*H;
 const past={...target,key:'prior',schedDep:pastDep,schedArr:pastDep+2*H,
   actDep:pastDep+20*M,actArr:pastDep+2*H,seenAt:T-M,
   status:'Arrived',cancelled:false,reg:'N12345'};
 const future=flightHistory(target,[past],{N12345:received},T);
 assert.deepEqual(future.recent,{n:1,disrupted:1});
 assert.equal(future.z_ftyp_seats,null);
 assert.equal(future.z_ftyp_age,null);
 const good=flightHistory(target,[past],{N12345:early},T);
 assert.deepEqual(good.recent,future.recent);
 assert.equal(good.z_ftyp_seats,180);
 assert.equal(good.z_ftyp_age,5);
 const ctx={T,target,history:[past],covered:()=>false,network:[],log:[]};
 const bad=buildInput({...ctx,aircraft:received,aircraftByReg:{N12345:received}});
 assert.equal(bad.input.extra.z_seats,null);
 assert.equal(bad.input.extra.z_ftyp_seats,null);
 assert.ok(bad.missing.includes('plane facts'));
 const ok=buildInput({...ctx,aircraft:early,aircraftByReg:{N12345:early}});
 assert.equal(ok.input.extra.z_seats,180);
 assert.equal(ok.input.extra.z_ftyp_seats,180);
 assert.ok(!ok.missing.includes('plane facts'));
});

test('only explicitly shaped original board responses can refresh a both-direction receipt',()=>{
 for(const row of [null,undefined,{},[],{error:'rate limit'},{departures:[]},
   {departures:[],arrivals:null},{departures:[null],arrivals:[]},
   {departures:[[]],arrivals:[]},{departures:['flight'],arrivals:[]}])
   assert.equal(boardResponseShapeQualified(row),false);
 assert.equal(boardResponseShapeQualified({departures:[],arrivals:[]}),true);
 assert.equal(boardResponseShapeQualified({departures:[{}],arrivals:[]}),true);
});
test('a later source identity contradiction cannot erase the earlier visible operating leg',()=>{
 const first={...target,seenAt:T-M,reg:'N1'};
 const later={...first,seenAt:T+M,dest:'ATL'};
 const known=mergeVisibleLegs([first,later],T);
 assert.equal(known.length,1);
 assert.equal(known[0].dest,'DEN');
 assert.equal(known[0].identityConflict,undefined);
 const both=mergeVisibleLegs([first,later],T+M);
 assert.equal(both.length,1);
 assert.equal(both[0].identityConflict,true);
});


test('aircraft facts require explicit matching response and cache registration for live consumers',()=>{
 const reg='N12345',raw={numSeats:180};
 assert.equal(normalizedRegistration('n 12345'),reg);
 assert.equal(normalizedRegistration('../N12345'),null);
 for(const body of [{},{reg:'N54321'},{reg,registration:'N54321'},{reg:[reg]},null])
  assert.equal(aircraftResponseMatchesRegistration(body,reg),false);
 for(const body of [{reg},{registration:'n 12345'},{reg,registration:reg}])
  assert.equal(aircraftResponseMatchesRegistration(body,reg),true);
 const valid={at:T,data:raw,registration:reg,responseRegistrationVerified:true};
 assert.equal(aircraftFactsReceipt(valid,reg).numSeats,180);
 for(const record of [{at:T,data:raw},{...valid,registration:'N54321'},
  {...valid,responseRegistrationVerified:false},{...valid,data:null}])
  assert.equal(aircraftFactsReceipt(record,reg),null);
});
test('history source envelope rejects future rows and reconciles eligible aircraft before lookup',()=>{
 const pastDep=target.schedDep-3*24*H;
 const prior={...target,key:'prior',schedDep:pastDep,schedArr:pastDep+2*H,
  seenAt:T-M,actDep:pastDep,actArr:pastDep+2*H,status:'Arrived',reg:'N12345'};
 const far={...prior,key:'far',schedDep:pastDep-40*24*H,schedArr:pastDep-40*24*H+2*H,reg:'NFAR'};
 const future={...prior,seenAt:T+1,reg:'NFUTURE'};
 const r=historyReceiptRows(target,{pulledAt:T,legs:[prior,far,future]},T);
 assert.equal(r.length,1);assert.equal(r[0].reg,'N12345');
 assert.deepEqual(historyReceiptRows(target,{pulledAt:T+1,legs:[prior]},T),[]);
 assert.deepEqual(historyReceiptRows(target,{legs:[prior]},T),[]);
 const contested=historyReceiptRows(target,{pulledAt:T,legs:[prior,{...prior,reg:'N54321'}]},T);
 assert.equal(contested.length,1);assert.equal(contested[0].reg,null);
});

test('with the FAA registry loaded, plane facts and the model code come from it, as in training',()=>{
 const pastDep=target.schedDep-3*24*H;
 const past={...target,key:'prior',schedDep:pastDep,schedArr:pastDep+2*H,
   actDep:pastDep+20*M,actArr:pastDep+2*H,seenAt:T-M,status:'Arrived',cancelled:false,reg:'N12345'};
 const facts=(reg,year)=>reg==='N12345'?{inRegistry:true,z_seats:189,z_age:year-2019,z_eng:2,z_mfr:1,z_model:17,model:'BOEING|737-8H4'}
   :{inRegistry:false,z_seats:null,z_age:null,z_eng:null,z_mfr:null,z_model:null,model:null};
 const registry={facts,list:['x'],fileDate:'2026-12-26T00:00:00',fetchedAt:T-H,from:'ReleasableAircraft.zip',listSource:'checked'};
 const ctx={T,target:{...target,reg:'N12345'},history:[past],covered:()=>false,network:[],log:[],registry};
 const r=buildInput(ctx);
 assert.equal(r.input.extra.z_seats,189);
 assert.equal(r.input.extra.z_model,17);
 assert.equal(r.input.extra.z_ftyp_seats,189);
 assert.ok(!r.missing.some(m=>m.startsWith('z_model')));
 assert.ok(!r.missing.includes('plane facts'));
 assert.equal(r.sourceTimes.aircraft.source.startsWith('FAA aircraft registry'),true);
 // a tail the registry lacks: unknown, as training's NaN, and not a source gap
 const unreg=buildInput({...ctx,target:{...target,reg:'N99999'}});
 assert.equal(unreg.input.extra.z_model,null);
 assert.ok(!unreg.missing.some(m=>m.startsWith('z_model')));
 // no registration known: a gap
 const noreg=buildInput({...ctx,target:{...target,reg:null}});
 assert.ok(noreg.missing.some(m=>m.startsWith('z_model')));
 // registry without a checked list: the model code stays a gap, plane facts still come through
 const nolist=buildInput({...ctx,registry:{...registry,list:null}});
 assert.equal(nolist.input.extra.z_seats,189);
 assert.ok(nolist.missing.includes('z_model'));
 // without the registry, nothing changes from before
 assert.ok(buildInput({...ctx,registry:undefined}).missing.includes('z_model'));
});
