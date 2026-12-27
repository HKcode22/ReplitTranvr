// Live flight feed and advisor alerts: offline tests on SYNTHETIC data (no AeroDataBox key, no network).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { zonedToUtc, localMinutes, localDate, parseAdbTime } from '../server/live/util.mjs';
import { legFromAdb, legsFromBoard, outcomeOf, depStateAt, mergeLegs, isDomestic } from '../server/live/normalize.mjs';
import { scoreGroup, metarAt, tafAt, parseVisibility, fetchWeather } from '../server/live/weather.mjs';
import { parseAdvisory, faaFeatures, parseAdvisoryList, fetchAdvisories } from '../server/live/faa.mjs';
import { nwsFeatures } from '../server/live/nws.mjs';
import { inboundState, daysToHoliday, holidays, flightHistory, sameFlightHistory, buildInput } from '../server/live/inputs.mjs';
import { dueHorizon, missedHorizons, freeze, verifyChain, loadModel, score, inputCoverageByHead, loadedModelIdentity, savedModelIdentity } from '../server/live/scoring.mjs';
import { levelOf, buildAlert, deliveries, emailText } from '../server/live/alerts.mjs';
import { gradeRows } from '../server/live/grading.mjs';
import { createAeroDataBox, BudgetExceeded, MissingKey, memoryLedger } from '../server/live/aerodatabox.mjs';
import { memoryStore, readJson, readJsonl } from '../server/live/store.mjs';
import { createFeed, halfCovered } from '../server/live/feed.mjs';
import { fakeAdb, fakeFetch, FAKE_NOW, FAKE_WATCHLIST } from '../server/live/fake-sources.mjs';
import { featureVector } from '../server/ml/combined/features.mjs';
import { rulesCheck } from '../server/booking/rules-engine.mjs';

const H = 3_600_000, M = 60_000;

test('time zones: local wall clock to UTC across DST', () => {
  assert.equal(new Date(zonedToUtc('2026-12-22', 720, 'America/Chicago')).toISOString(), '2026-12-22T18:00:00.000Z');
  assert.equal(new Date(zonedToUtc('2026-07-04', 720, 'America/Chicago')).toISOString(), '2026-07-04T17:00:00.000Z');
  assert.equal(localMinutes(Date.parse('2026-12-22T18:00:00Z'), 'America/Denver'), 660);
  assert.equal(localDate(Date.parse('2026-12-22T05:30:00Z'), 'America/Chicago'), '2026-12-21');
  assert.equal(parseAdbTime({ utc: '2026-12-22 18:05Z' }), Date.parse('2026-12-22T18:05:00Z'));
});

test('spring DST local midnight-noon board completes at local noon, not 12 elapsed hours',()=>{
  const date='2026-03-08',tz='America/Los_Angeles';
  const start=zonedToUtc(date,0,tz),end=zonedToUtc(date,720,tz);
  assert.equal(new Date(start).toISOString(),'2026-03-08T08:00:00.000Z');
  assert.equal(new Date(end).toISOString(),'2026-03-08T19:00:00.000Z');
  assert.equal((end-start)/H,11);
  const T=Date.parse('2026-03-08T20:10:00Z');
  // Received 30 minutes before real local noon: qualifies under 1h margin.
  assert.equal(halfCovered({pulledAt:Date.parse('2026-03-08T18:30:00Z')},
    date,0,tz,T),true);
  assert.equal(halfCovered({pulledAt:Date.parse('2026-03-08T17:55:00Z')},
    date,0,tz,T),false);
});

test('fall DST local midnight-noon board must include repeated 01:00 hour',()=>{
  const date='2026-11-01',tz='America/Los_Angeles';
  const start=zonedToUtc(date,0,tz),end=zonedToUtc(date,720,tz);
  assert.equal(new Date(start).toISOString(),'2026-11-01T07:00:00.000Z');
  assert.equal(new Date(end).toISOString(),'2026-11-01T20:00:00.000Z');
  assert.equal((end-start)/H,13);
  const T=Date.parse('2026-11-01T21:10:00Z');
  // The old fixed 12h calculation admitted this premature board pull.
  assert.equal(halfCovered({pulledAt:Date.parse('2026-11-01T18:30:00Z')},
    date,0,tz,T),false);
  assert.equal(halfCovered({pulledAt:Date.parse('2026-11-01T19:30:00Z')},
    date,0,tz,T),true);
});

test('second local board half and non-transition day remain stable',()=>{
  const tz='America/Los_Angeles',date='2026-11-01';
  const noon=zonedToUtc(date,720,tz);
  const nextMidnight=zonedToUtc('2026-11-02',0,tz);
  assert.equal((nextMidnight-noon)/H,12);
  assert.equal(halfCovered({pulledAt:nextMidnight-30*M},date,1,tz,nextMidnight+H),true);
  assert.equal(halfCovered({pulledAt:nextMidnight-70*M},date,1,tz,nextMidnight+H),false);
  assert.equal(halfCovered(null,'2026-12-22',1,tz,
    zonedToUtc('2026-12-22',300,tz)),true); // future half
});

const adbFlight = (over = {}) => ({
  number: 'AA 5042', callSign: 'JIA5042', status: 'Departed', isCargo: false, airline: { iata: 'AA', icao: 'AAL' },
  aircraft: { reg: 'N 551NN', model: 'CRJ-900' }, greatCircleDistance: { mile: 468 },
  departure: { airport: { iata: 'DCA', timeZone: 'America/New_York', countryCode: 'US' }, scheduledTime: { utc: '2026-10-23 23:50Z' },
    revisedTime: { utc: '2026-10-24 00:20Z' }, runwayTime: { utc: '2026-10-24 00:34Z' }, quality: ['Basic', 'Live'] },
  arrival: { airport: { iata: 'AGS', timeZone: 'America/New_York', countryCode: 'US' }, scheduledTime: { utc: '2026-10-24 01:35Z' }, quality: ['Basic'] },
  ...over,
});

test('legs: regional flights are filed under the operating carrier, like BTS', () => {
  const l = legFromAdb(adbFlight(), { seenAt: 0 });
  assert.equal(l.carrier, 'OH'); assert.equal(l.flight, 'OH5042'); assert.equal(l.marketing, 'AA');
  assert.equal(l.key, 'OH5042|DCA|2026-10-23');
  assert.equal(l.reg, 'N551NN'); assert.equal(l.distanceMiles, 468);
  assert.equal((l.actDep - l.schedDep) / M, 30); assert.equal(l.taxiOutMin, 14);
  assert.equal(legFromAdb(adbFlight({ isCargo: true })), null);
});

test('legs: international flights are left out, outcomes match the model heads', () => {
  const board = { departures: [adbFlight(), adbFlight({ number: 'AA 100', arrival: { airport: { iata: 'LHR', countryCode: 'GB' }, scheduledTime: { utc: '2026-10-24 10:00Z' } } })] };
  assert.equal(legsFromBoard(board, { airport: 'DCA', seenAt: 0 }).length, 1);
  const base = legFromAdb(adbFlight(), { seenAt: 0 });
  assert.deepEqual(outcomeOf({ ...base, cancelled: true }), { dot: 1, cancel: 1, material: 1, dep15: 1, depDelayMin: null, arrDelayMin: null });
  const landed = { ...base, actArr: base.schedArr + 20 * M };
  assert.equal(outcomeOf(landed).dot, 1);
  assert.equal(outcomeOf(landed).material, null); assert.equal(outcomeOf(base), null);
  assert.equal(outcomeOf({ ...landed, actDep: base.schedDep + 75 * M }).material, null);
});

test('BTS domestic board scope requires explicit US country at both airports', () => {
  const f = adbFlight();
  const noCountry = { ...f, arrival: { ...f.arrival,
    airport: { ...f.arrival.airport, countryCode: undefined } } };
  assert.equal(isDomestic(legFromAdb(noCountry, { seenAt: 0 })), false);
  assert.equal(legsFromBoard({ departures: [noCountry] }, { airport: 'DCA', seenAt: 0 }).length, 0);
  assert.equal(legsFromBoard({ departures: [noCountry] },
    { airport: 'DCA', seenAt: 0, known: { AGS: { country: 'US' } } }).length, 1);
  const explicitForeign = { ...f, arrival: { ...f.arrival,
    airport: { ...f.arrival.airport, countryCode: 'CA' } } };
  assert.equal(isDomestic(legFromAdb(explicitForeign, { seenAt: 0 })), false);
  assert.equal(legsFromBoard({ departures: [explicitForeign] },
    { airport: 'DCA', seenAt: 0, known: { AGS: { country: 'US' } } }).length, 0);
});

test('legs: departure state as of T counts only what was known by then', () => {
  const l = legFromAdb(adbFlight(), { seenAt: 0 });
  assert.equal(depStateAt(l, l.schedDep - M).due, false);
  const stale={ ...l, status:'Scheduled', cancelled:false, actDep:null,
    seenAt:l.schedDep-5*M };
  assert.equal(depStateAt(stale, l.schedDep + 10 * M).unknown, true);
  assert.equal(depStateAt(stale, l.schedDep + 16 * M).unknown, true);
  // A genuinely newer source observation of the still-open scheduled state
  // is required before claiming a 15+ minute observed departure delay.
  assert.equal(depStateAt({ ...stale, seenAt:l.schedDep+16*M },
    l.schedDep + 17 * M).bad, 1);
  const lateReceipt=depStateAt({ ...l, cancelled: true,
    seenAt: l.schedDep + 60 * M }, l.schedDep + 30 * M);
  assert.equal(lateReceipt.unknown,true); assert.equal(lateReceipt.bad,0);
  assert.equal(depStateAt({ ...stale, seenAt:0 }, l.schedDep + 30 * M).unknown,
    true); // first receipt before schedule cannot prove later delay
  const validArrival = l.schedArr + 5 * M;
  const merged = mergeLegs([{ ...l, seenAt: validArrival + M, actArr: validArrival }],
    [{ ...l, seenAt: validArrival + 2 * M, actArr: null }]);
  assert.equal(merged[0].actArr, validArrival);
});

test('mergeLegs quarantines even minute-scale scheduled-departure revisions', () => {
  const l = legFromAdb(adbFlight(), { seenAt: 10 });
  const previouslyObserved = { ...l, actArr: l.schedArr + 18 * M, seenAt: 10 };
  const newerVersion = { ...l, schedDep: l.schedDep + 5 * M,
    actDep: null, actArr: null, seenAt: 20 };
  for (const pair of [[previouslyObserved, newerVersion], [newerVersion, previouslyObserved]]) {
    const x = mergeLegs(pair)[0];
    assert.equal(x.identityConflict, true);
    assert.equal(x.actDep, null);
    assert.equal(x.actArr, null);
    assert.equal(x.reg, null);
    assert.equal(outcomeOf(x), null);
    assert.equal(depStateAt(x, x.schedDep + 30 * M).unknown, true);
  }
  // Exact same schedule is still safely mergeable: do not discard an
  // independently observed actual just because the newer response omits it.
  // Source actual event must already have occurred when the earlier
  // response arrived; later receipt cannot launder a future event.
  const validObserved = { ...previouslyObserved, seenAt: previouslyObserved.actArr + M };
  const stable = mergeLegs([validObserved],
    [{ ...l, seenAt: validObserved.seenAt + M, actArr: null }])[0];
  assert.notEqual(stable.identityConflict, true);
  assert.equal(stable.actArr, validObserved.actArr);
});

test('mergeLegs refuses arrival-timetable revisions that would change DOT labels', () => {
  const l = legFromAdb(adbFlight(), { seenAt: 10 });
  const observed = { ...l, actArr: l.schedArr + 12 * M };
  const revisedArrival = { ...l, schedArr: l.schedArr + 10 * M,
    seenAt: 20, actArr: null };
  const x = mergeLegs([observed], [revisedArrival])[0];
  assert.equal(x.identityConflict, true);
  assert.equal(x.actArr, null);
  assert.equal(outcomeOf(x), null);
  // One source lacking scheduled arrival does not assert a revised schedule.
  const partial = mergeLegs([observed], [{ ...l, schedArr: null, actArr: null, seenAt: 20 }])[0];
  assert.notEqual(partial.identityConflict, true);
});

test('mergeLegs does not pool conflicting operating-flight identifiers under a reused key', () => {
  const l = legFromAdb(adbFlight(), { seenAt: 10 });
  const competing = { ...l, flight: 'OH8888', seenAt: 20, actDep: null };
  const x = mergeLegs([l], [competing])[0];
  assert.equal(x.identityConflict, true);
  assert.equal(x.reg, null);
  assert.equal(outcomeOf(x), null);
});

test('simultaneously received provider boards cannot choose contradictory actuals or states arbitrarily', () => {
  // The original simulated source must have actually observed the
  // October 2026 flight before its conflicting actual clocks can be tested.
  const l=legFromAdb(adbFlight(),{
    seenAt:Date.parse('2026-10-24T02:30:00Z')});
  const contradictory=[
    {...l,actDep:l.actDep+M},
    {...l,actArr:l.schedArr+4*M},
    {...l,cancelled:true,status:'Canceled',actDep:null,actArr:null},
    {...l,diverted:true,status:'Diverted'},
    {...l,cancelUncertain:true,status:'CanceledUncertain',cancelled:false},
  ];
  const baseline=[l,{...l,actArr:l.schedArr+10*M}];
  // An arrival-only copy with no observed actual cannot be considered a
  // contradiction; the old ordinary same-timetable merge is still valid.
  const noArrival={...l,actArr:null};
  assert.notEqual(mergeLegs([noArrival,l])[0].identityConflict,true);
  for(const bad of contradictory){
    const left=bad.actArr !== null && l.actArr === null &&
      bad.actDep===l.actDep && bad.cancelled===l.cancelled &&
      bad.diverted===l.diverted && bad.status===l.status &&
      bad.cancelUncertain===l.cancelUncertain;
    if(left) {
      // One valid actual and one unknown is not a source conflict.
      assert.notEqual(mergeLegs([l,bad])[0].identityConflict,true);
      continue;
    }
    for(const rows of [[l,bad],[bad,l]]) {
      const merged=mergeLegs(rows)[0];
      assert.equal(merged.identityConflict,true);
      assert.equal(merged.actDep,null);
      assert.equal(merged.actArr,null);
      assert.equal(merged.reg,null);
      assert.equal(merged.model,null);
      assert.equal(outcomeOf(merged),null);
      assert.equal(depStateAt(merged,l.schedDep+30*M).unknown,true);
    }
  }
  for(const rows of [[baseline[0],baseline[1]],[baseline[1],baseline[0]]]){
    const merged=mergeLegs(rows)[0];
    assert.notEqual(merged.identityConflict,true);
  }
});

test('quarantined old board identity cannot be revived by a later clean input in either order', () => {
  const received=Date.parse('2026-10-24T01:30:00Z');
  const l=legFromAdb(adbFlight(),{seenAt:received});
  const bad={...l,identityConflict:true,actDep:null,actArr:null,
    reg:null,seenAt:received+M};
  const newGood={...l,seenAt:received+2*M};
  for(const rows of [[bad,newGood],[newGood,bad]]) {
    const merged=mergeLegs(rows)[0];
    assert.equal(merged.identityConflict,true);
    assert.equal(merged.actDep,null);
    assert.equal(merged.actArr,null);
    assert.equal(merged.reg,null);
    assert.equal(outcomeOf(merged),null);
  }
  // A genuine later receipt may update an earlier value if both source
  // versions were otherwise consistent; do not freeze ordinary telemetry.
  const later={...l,seenAt:received+3*M,actDep:l.actDep+2*M};
  const updated=mergeLegs([l,later])[0];
  assert.notEqual(updated.identityConflict,true);
  assert.equal(updated.actDep,later.actDep);
});
test('weather: categories and flags scored like the training METAR/TAF code', () => {
  assert.equal(parseVisibility('1 1/2'), 1.5); assert.equal(parseVisibility('10+'), 10); assert.equal(parseVisibility('1/4'), 0.25);
  assert.deepEqual(scoreGroup({ visib: '10+', clouds: [{ cover: 'BKN', base: 2500 }] }), { cat: 'MVFR', ts: 0, fz: 0, windy: 0 });
  assert.equal(scoreGroup({ visib: '1/2', clouds: [] }).cat, 'LIFR');
  assert.equal(scoreGroup({ visib: null, clouds: [] }).cat, 'UNKNOWN');
  assert.deepEqual(scoreGroup({ visib: 6, wxString: 'TSRA', wspd: 12, wgst: 28 }), { cat: 'VFR', ts: 1, fz: 0, windy: 1 });
  assert.equal(scoreGroup({ visib: 5, wxString: '-FZDZ' }).fz, 1);
  const T = Date.parse('2026-12-22T16:00:00Z');
  assert.equal(metarAt([{ obsTime: (T + 60_000) / 1000, visib: 1 }], T).known, false);   // after T: invisible
  assert.equal(metarAt([{ obsTime: (T - 4 * H) / 1000, visib: 1 }], T).known, false);   // older than 3 h
  const taf = [{ issueTime: new Date(T - H).toISOString(), fcsts: [
    { timeFrom: (T - H) / 1000, timeTo: (T + 10 * H) / 1000, fcstChange: null, visib: '6+', clouds: [] },
    { timeFrom: (T + 2 * H) / 1000, timeTo: (T + 4 * H) / 1000, fcstChange: 'TEMPO', visib: '1', wxString: 'TSRA' }] }];
  assert.deepEqual(tafAt(taf, T, T + 3 * H), { cat: 'VFR', ts: 0, fz: 0, windy: 0, tts: 1, tifr: 1, known: true, issueTime: T - H });
  assert.equal(tafAt(taf, T, T + 5 * H).tts, 0);
  assert.equal(tafAt(taf, T - 2 * H, T + 3 * H).known, false);   // issued after T
});

test('METAR same-time conflicting visibility or hazards cannot become arbitrary model facts', () => {
  const T=Date.parse('2026-12-22T16:00:00Z');
  const safe={icaoId:'KSTL',obsTime:T/1000,visib:'10+',clouds:[],wxString:'',wspd:5};
  const storm={...safe,visib:'1/2',wxString:'TSRA',wgst:35};
  for(const records of [[safe,storm],[storm,safe]]){
    const v=metarAt(records,T);
    assert.equal(v.known,false);
    assert.equal(v.sourceConflict,true);
    assert.equal(v.cat,'UNKNOWN');
    assert.equal(v.obsTime,T);
  }
  assert.equal(metarAt([safe,{...safe}],T).known,true);
  assert.equal(metarAt([storm,{...safe,obsTime:(T+M)/1000}],T).cat,'LIFR');
  assert.equal(metarAt([{...storm,obsTime:(T-4*H)/1000},safe],T).cat,'VFR');
  assert.equal(metarAt({error:'provider error'},T).known,false);
});

test('partial malformed METAR provider reply preserves genuine independently returned TAF', async () => {
  const T=Date.parse('2026-12-22T16:00:00Z'), urls=[];
  const issued={icaoId:'KSTL',issueTime:new Date(T-H).toISOString(),
    fcsts:[{timeFrom:(T-H)/1000,timeTo:(T+6*H)/1000,
      visib:'6+',clouds:[]}]};
  const fake=async url => {
    urls.push(url);
    return {status:200,ok:true,json:async()=>url.includes('/metar?')
      ? {error:'malformed metar array'} : [issued,{...issued,icaoId:'KOUT'}]};
  };
  const wx=await fetchWeather(['KSTL'],{fetch:fake,receivedAt:()=>T});
  assert.equal(urls.length,2);
  assert.equal(wx.KSTL.metars.length,0);
  assert.deepEqual(wx.KSTL.tafs,[{...issued,receiverObservedAtMs:T}]);
  assert.equal(tafAt(wx.KSTL.tafs,T,T+2*H).known,true);
  assert.equal(metarAt(wx.KSTL.metars,T).known,false);
});

test('weather decoder excludes later-received METAR and TAF independently', async () => {
  const T=Date.parse('2026-12-22T16:00:00Z');
  const m={icaoId:'KSTL',obsTime:(T-H)/1000,visib:'10+',clouds:[],
    receiverObservedAtMs:T-10*H};
  const taf={icaoId:'KSTL',issueTime:new Date(T-H).toISOString(),
    fcsts:[{timeFrom:(T-H)/1000,timeTo:(T+6*H)/1000,visib:'6+',clouds:[]}]};
  let clock=T;
  const fetched=await fetchWeather(['KSTL'],{receivedAt:()=>clock,
    fetch:async url=>({ok:true,status:200,json:async()=>{
      if(url.includes('/metar?')) { clock=T+M; return [m]; }
      return [taf];
    }})});
  for(const row of [...fetched.KSTL.metars,...fetched.KSTL.tafs])
    assert.equal(row.receiverObservedAtMs,T+M);
  assert.equal(metarAt(fetched.KSTL.metars,T).known,false);
  assert.equal(tafAt(fetched.KSTL.tafs,T,T+2*H).known,false);
  assert.equal(metarAt(fetched.KSTL.metars,T+M).known,true);
  assert.equal(tafAt(fetched.KSTL.tafs,T+M,T+2*H).known,true);
  assert.equal(metarAt([{...m,receiverObservedAtMs:null}],T).known,false);
  assert.equal(tafAt({error:'malformed'},T,T+2*H).known,false);
});

test('missing or conflicting weather is not falsely observed as clear-condition binary zeros', () => {
  const l=legFromAdb(adbFlight(),{seenAt:1});
  const T=l.schedDep-2*H;
  const no=buildInput({T,target:l,network:[l],log:[],covered:()=>false,weather:{}});
  assert.ok(no.missing.includes('wxo'));
  assert.ok(no.missing.includes('wxfo'));
  assert.equal(no.input.weather.wxo.cat,'UNKNOWN');
  assert.equal(no.input.weather.wxo.ts,null);
  assert.equal(no.input.weather.wxd.windy,null);
  assert.equal(no.input.weather.wxfo.tts,null);
  assert.equal(no.input.weather.wxfo.tifr,null);
  const m={icaoId:l.originIcao??'KDCA',obsTime:T/1000,visib:'10+',clouds:[]};
  const conflict={...m,visib:'1/2'};
  const malformed=buildInput({T,target:l,network:[l],covered:()=>false,log:[],
    weather:{[l.originIcao??'KDCA']:{metars:[m,conflict],tafs:[]}}});
  assert.ok(malformed.missing.includes('wxo'));
  assert.equal(malformed.input.weather.wxo.sourceConflict,true);
  assert.equal(malformed.input.weather.wxo.ts,null);
});

const GS = ['ATCSCC ADVZY 002 SEA/ZSE 12/21/2026 CDM GROUND STOP', 'MESSAGE:', 'CTL ELEMENT: SEA', 'GROUND STOP PERIOD: 20/2347Z - 21/0200Z',
  'NEW TOTAL, MAXIMUM, AVERAGE DELAYS: 2023 / 262 / 119', 'IMPACTING CONDITION: WEATHER / SNOW-ICE', 'SIGNATURE:', '26/12/21 00:08'];

test('FAA collection cannot backdate a completed original response', async () => {
  const T=Date.parse('2026-12-22T16:00:00Z');
  const source=await fetchAdvisories(T,{fetch:fakeFetch({now:T}),receivedAt:()=>T+M});
  assert.equal(source.complete,true);
  assert.equal(source.fetchedAt,T+M);
  const ctx={origin:'STL',dest:'DEN',T,dep:T+2*H,arr:T+4*H};
  assert.equal(faaFeatures(source,ctx).z_o_gdp,null);
  assert.equal(faaFeatures(source,{...ctx,T:T+M}).z_o_gdp,1);
});

test('FAA collection bounds stalled headers and stalled body, never reporting a complete zero-program census', async () => {
  const T=Date.parse('2026-12-22T16:00:00Z');
  for(const fetch of [
    async()=>new Promise(()=>{}),
    async()=>({ok:true,text:()=>new Promise(()=>{})})
  ]) {
    const result=await fetchAdvisories(T,{fetch,receivedAt:()=>T,
      collectionDeadlineMs:60,requestDeadlineMs:30});
    assert.equal(result.complete,false);
    assert.ok(result.failed>0||result.truncated);
    assert.equal(faaFeatures(result,{origin:'STL',dest:'DEN',T,dep:T+2*H}).z_o_gs,null);
  }
});

test('FAA advisories: parsed with their send time; nothing counts before it was sent', () => {
  const { events } = parseAdvisory(GS);
  assert.equal(events.length, 1);
  const e = events[0];
  assert.equal(e.apt, 'SEA'); assert.equal(e.fam, 'GS'); assert.equal(e.kind, 'on'); assert.equal(e.avg, 119);
  assert.equal(new Date(e.sig).toISOString(), '2026-12-21T00:08:00.000Z');
  assert.equal(new Date(e.start).toISOString(), '2026-12-20T23:47:00.000Z');
  assert.equal(new Date(e.end).toISOString(), '2026-12-21T02:00:00.000Z');
  const dep = Date.parse('2026-12-21T01:00:00Z');
  const after = faaFeatures({ events, plans: [] }, { origin: 'SEA', dest: 'SFO', T: Date.parse('2026-12-21T00:30:00Z'), dep, arr: dep + 2 * H });
  assert.equal(after.z_o_gs, 1); assert.equal(after.z_o_gs_avg, 119); assert.equal(after.z_o_prog24, 1); assert.equal(after.z_nas_prog3h, 1);
  const before = faaFeatures({ events, plans: [] }, { origin: 'SEA', dest: 'SFO', T: Date.parse('2026-12-21T00:05:00Z'), dep, arr: dep + 2 * H });
  assert.equal(before.z_o_gs, 0); assert.equal(before.z_o_gs_age, 48); assert.equal(before.z_o_plan, null);
  const cnx = parseAdvisory(['ATCSCC ADVZY 030 SEA/ZSE 12/21/2026 CDM GROUND STOP CNX', 'GS CNX PERIOD: 21/0120Z - 21/0200Z', 'SIGNATURE:', '26/12/21 01:20']).events;
  const later = faaFeatures({ events: [...events, ...cnx], plans: [] }, { origin: 'SEA', dest: 'SFO', T: Date.parse('2026-12-21T01:30:00Z'), dep, arr: dep + 2 * H });
  assert.equal(later.z_o_gs, 0);
  assert.deepEqual(parseAdvisoryList('<tr><td><a href="/adv/adv_otherdis?adv_date=12212026&amp;advn=2">2</a></td><td>REROUTE FYI</td></tr>' +
    '<tr><td><a href="/adv/adv_otherdis?adv_date=12212026&amp;advn=3">3</a></td><td>SEA GROUND STOP</td></tr>'), ['/adv/adv_otherdis?adv_date=12212026&advn=3']);
});

test('NWS and SPC: a warning counts once it starts, an outlook once its product is issued', () => {
  const X = Date.parse('2026-12-22T18:00:00Z');
  const pt = { spc1: [{ utc_issue: '2026-12-22T12:00:00Z', utc_expire: '2026-12-23T12:00:00Z', utc_product_issue: '2026-12-22T06:00:00Z', threshold: 'SLGT' }],
    spc2: [], spc3: [],
    vtec: [{ issue: '2026-12-22T10:00:00Z', expire: '2026-12-23T00:00:00Z', phenomena: 'WS', significance: 'W' }] };
  const f = nwsFeatures(pt, X, Date.parse('2026-12-22T16:00:00Z'));
  assert.equal(f.spc, 3); assert.equal(f.winter, 3);
  const early = nwsFeatures(pt, X, Date.parse('2026-12-22T05:00:00Z'));
  assert.equal(early.spc, 0); assert.equal(early.winter, 0);
  assert.equal(nwsFeatures(null, X, X).known, false);
});

test('inbound plane: late, landed and cancelled buckets as in the training code', () => {
  const target = { key: 'WN1234|STL|2026-12-22', flight: 'WN1234', origin: 'STL', dest: 'DEN', schedDep: Date.parse('2026-12-22T18:00:00Z'), originTz: 'America/Chicago' };
  const T = Date.parse('2026-12-22T16:10:00Z');
  // A *real* 2026 first receipt at T establishes this previous leg was
  // still Scheduled 40 minutes after departure. Epoch-zero did not.
  const prev = { key: 'p', flight: 'WN777', origin: 'MDW', dest: 'STL', schedDep: Date.parse('2026-12-22T15:30:00Z'), schedArr: Date.parse('2026-12-22T16:45:00Z'),
    originTz: 'America/Chicago', actDep: null, actArr: null, cancelled: false, status: 'Scheduled', seenAt: T };
  const late = inboundState(target, [prev, target], T);
  assert.equal(late.inboundBucket, 'late_30_60'); assert.equal(late.inboundDelayMin, 40); assert.equal(late.slackBucket, '30_60'); assert.equal(late.legsToday, 2);
  const left = inboundState(target, [{ ...prev, actDep: prev.schedDep + 20 * M, seenAt: T }, target], T);
  assert.equal(left.inboundBucket, 'left_15_30');
  const landed = inboundState(target, [{ ...prev, actDep: prev.schedDep + 20 * M, actArr: prev.schedArr + 70 * M,
    seenAt: prev.schedArr + 80 * M }, target], prev.schedArr + 80 * M);
  assert.equal(landed.inboundBucket, 'landed_60p'); assert.equal(landed.slackBucket, '0_15');
  assert.equal(inboundState(target, [{ ...prev, cancelled: true }, target], T).inboundBucket, 'prev_cancelled');
  assert.equal(inboundState(target, [{ ...prev, dest: 'ORD' }, target], T).inboundBucket, 'none_known');
  assert.equal(inboundState(target, null, T).known, false);
});

test('flight-number history uses only same operating route and prior dates', () => {
  const T = Date.parse('2026-12-22T16:00:00Z');
  const target = { flight:'WN1234',carrier:'WN',origin:'STL',dest:'DEN',
    originTz:'America/Chicago',schedDep:T+2*H };
  const earlier = target.schedDep-2*24*H;
  const base = { flight:target.flight,carrier:target.carrier,
    origin:target.origin,dest:target.dest,schedDep:earlier,
    originTz:target.originTz,seenAt:T-H,actDep:earlier+20*M,
    status:'Arrived',cancelled:false,reg:'N12345' };
  const invalid = [
    {...base,flight:'WN9999'},
    {...base,carrier:'AA'},
    {...base,origin:'MDW'},
    {...base,dest:'ATL'},
    {...base,schedDep:target.schedDep},
    {...base,identityConflict:true},
    {...base,seenAt:T+H},
  ];
  for(const row of invalid) assert.equal(sameFlightHistory(target,row) && row.seenAt<=T,false);
  const result=flightHistory(target,[base,...invalid],{'N12345':{numSeats:180,ageYears:5}},T);
  assert.equal(result.known,true);
  assert.deepEqual(result.recent,{n:1,disrupted:1});
  assert.equal(result.z_ftyp_seats,180);
  assert.equal(flightHistory(target,invalid,{},T).known,false);
});

test('flight-history outcome denominator excludes arrival-only and future departure proxies', () => {
  const T=Date.parse('2026-12-22T16:00:00Z'), dep=T-2*24*H;
  const target={flight:'WN1234',carrier:'WN',origin:'STL',dest:'DEN',
    originTz:'America/Chicago',schedDep:T+2*H};
  const base={...target,schedDep:dep,seenAt:T-H,status:'Arrived',
    cancelled:false,actDep:dep,actArr:dep+4*H};
  const history=[
    base,
    {...base,schedDep:dep-24*H,actDep:null}, // arrival known, gate-out unknown
    {...base,schedDep:dep-2*24*H,actDep:T+M}, // event after cutoff
    {...base,schedDep:dep-3*24*H,actDep:T-H/2,seenAt:T-H}, // event after receipt
    {...base,schedDep:dep-4*24*H,actDep:null,actArr:null,
      cancelled:true,status:'Canceled'},
  ];
  const r=flightHistory(target,history,{},T);
  assert.deepEqual(r.recent,{n:2,disrupted:1}); // one known on-time, one cancellation
  assert.equal(r.known,true);
});

test('flight-history reconciles repeated service days without future receipt or contradictory label leakage', () => {
  const T=Date.parse('2026-12-22T16:00:00Z');
  const target={flight:'WN1234',carrier:'WN',origin:'STL',dest:'DEN',
    originTz:'America/Chicago',schedDep:T+2*H};
  const dep=target.schedDep-2*24*H;
  const base={...target,schedDep:dep,seenAt:T-H,status:'Arrived',
    cancelled:false,actDep:dep+20*M,reg:'N12345'};
  const other={...base,schedDep:dep-24*H,actDep:dep-24*H,reg:'N54321'};
  const ac={N12345:{numSeats:180,ageYears:5},N54321:{numSeats:100,ageYears:3}};
  const r=flightHistory(target,[base,base,other,{...base,seenAt:T+M,actDep:dep}],ac,T);
  assert.deepEqual(r.recent,{n:2,disrupted:1});
  assert.equal(r.z_ftyp_seats,140);
  const conflicting={...base,actDep:dep};
  for(const rows of [[base,conflicting,other],[conflicting,base,other]]) {
    const got=flightHistory(target,rows,ac,T);
    assert.deepEqual(got.recent,{n:1,disrupted:0});
    assert.equal(got.z_ftyp_seats,100);
  }
  const old={...base,schedDep:dep-40*24*H,actDep:dep-40*24*H};
  assert.equal(flightHistory(target,[old],ac,T).known,false);
});

test('holidays follow the federal calendar with observed days, plus Dec 24 and Dec 31', () => {
  const iso = holidays(2026).map(t => new Date(t).toISOString().slice(0, 10));
  for (const d of ['2026-01-01', '2026-01-19', '2026-05-25', '2026-07-03', '2026-11-26', '2026-12-25', '2026-12-24', '2026-12-31', '2026-06-19'])
    assert.ok(iso.includes(d), d);
  assert.equal(daysToHoliday('2026-12-22'), 2); assert.equal(daysToHoliday('2026-03-20'), 30);
});

test('frozen scores: due windows, and the chain catches any change', async () => {
  assert.equal(dueHorizon(23.8), 24); assert.equal(dueHorizon(23.6), null); assert.equal(dueHorizon(1.74), null); assert.equal(dueHorizon(23.0), null); assert.equal(dueHorizon(1.9), 2);
  assert.equal(dueHorizon(1.9, [2]), null); assert.deepEqual(missedHorizons(1.0, [24]), [6, 2]);
  const store = memoryStore();
  await freeze(store, { flightKey: 'a', horizon: 24, scoredAt: Date.parse('2026-12-21T18:00:00Z'), score: { dot: 0.2 } });
  await freeze(store, { flightKey: 'a', horizon: 6, scoredAt: Date.parse('2026-12-22T12:00:00Z'), score: { dot: 0.4 } });
  assert.deepEqual(await verifyChain(store), { ok: true, count: 2 });
  const f = 'scores/2026-12-21.jsonl';
  store.files.set(f, store.files.get(f).replace('0.2', '0.1'));
  assert.equal((await verifyChain(store)).ok, false);
});

test('alerts: levels, advisor-only handoff to the rules engine, email held in shadow mode', () => {
  assert.equal(levelOf({ dot: 0.3, material: 0.1, cancel: 0.02 }), 'normal');
  assert.equal(levelOf({ dot: 0.65, material: 0.2, cancel: 0.02 }), 'watch');
  assert.equal(levelOf({ dot: 0.5, material: 0.55, cancel: 0.02 }), 'act');
  assert.equal(levelOf({ dot: 0.9, abstain: true }), 'unscored');
  const ex = JSON.parse(readFileSync(new URL('../examples/rules-check-synthetic.json', import.meta.url), 'utf8'));
  const leg = { key: 'k', flight: 'DL1820', marketing: 'DL', digits: '1820', carrier: 'DL', origin: 'STL', dest: 'ATL', schedDep: Date.parse('2025-11-29T13:00:00Z'), status: 'Expected' };
  const input = { origin: 'STL', dest: 'ATL', inboundBucket: 'none_known', extra: { z_o_nws_winter: 3 }, weather: {}, counts: {} };
  const a = buildAlert({ trip: ex.trip, flightIndex: 0, leg, score: { dot: 0.7, material: 0.55, cancel: 0.1, horizonHours: 6, coverage: { share: 0.9 } }, input, missing: [], scoredAt: 0 });
  assert.equal(a.level, 'act'); assert.equal(a.rulesCheck.check.disruption.kind, 'predicted_disruption'); assert.equal(a.rulesCheck.check.disruption.cause, 'unknown');
   assert.match(a.rulesCheck.causeNote,/UNKNOWN for policy checking/i);
  assert.ok(a.reasons.some(r => r.includes('winter weather')));
  // the rules engine, called as it stands, accepts the alert's check once the advisor adds ticket and options
  const out = rulesCheck(ex.trip, { ...ex.check, ...a.rulesCheck.check }, ex.asOf);
  assert.equal(out.ok, true, JSON.stringify(out.errors));
  assert.ok(out.result.options.length >= 1);
  assert.deepEqual(deliveries(null, a).map(d => [d.channel, d.send]), [['screen', undefined], ['email', false]]);
  assert.equal(deliveries({ level: 'act', emailedAt: 1000 }, a, { now: 2000 }).length, 1);   // no repeat within 6 h
  const mail = emailText(a, {});
  assert.match(mail.subject, /DL1820 STL-ATL/); assert.ok(!/@/.test(mail.text));
});

test('AeroDataBox client: key from the environment only, daily cap, empty answers', async () => {
  await assert.rejects(createAeroDataBox({ env: {} }).board('STL', 'a', 'b'), MissingKey);
  const seen = [];
  const fetch = async (url, opts) => { seen.push({ url, opts }); return { ok: true, status: url.includes('/airports/iata/XXX') ? 204 : 200, text: async () => '{"departures":[]}' }; };
  const ledger = memoryLedger();
  const adb = createAeroDataBox({ env: { AERODATABOX_API_KEY: 'k'.repeat(30), AERODATABOX_DAILY_UNIT_CAP: '5' }, fetch, ledger, now: () => FAKE_NOW });
  assert.deepEqual(await adb.board('STL', '2026-12-22T00:00', '2026-12-22T11:59'), { departures: [] });
  assert.equal(await adb.airport('XXX'), null);
  assert.equal(seen[0].opts.headers['x-api-market-key'], 'k'.repeat(30));
  assert.ok(!seen.some(s => s.url.includes('k'.repeat(30))));
  assert.match(seen[0].url, /withLeg=true/);
  await adb.board('STL', 'a', 'b');
  await assert.rejects(adb.board('STL', 'a', 'b'), BudgetExceeded);   // 2 + 1 + 2 spent, next 2 would pass 5
  assert.equal(await ledger.spent(new Date(FAKE_NOW).toISOString().slice(0, 10)), 5);
});

test('end to end on synthetic data: scores, freezes once, alerts the advisor, then grades', async () => {
  const store = memoryStore();
  const a1 = fakeAdb();
  const feed = createFeed({ adb: a1.adb, store, fetch: fakeFetch(), now: () => FAKE_NOW, readTrips: () => FAKE_WATCHLIST.trips, env: {} });
  const r = await feed.runCycle();
  assert.deepEqual(r.errors, []); assert.equal(r.frozen, 1);
  const alerts = Object.values(await readJson(store, 'alerts/current.json', {}));
  assert.equal(alerts.length, 1); assert.equal(alerts[0].frozenHorizons[0], 2);
  assert.ok(['act', 'watch'].includes(alerts[0].level));
  assert.ok(alerts[0].coverage.share >= 0 && alerts[0].coverage.share <= 1);
  assert.equal(r.scoringPolicy, 'travnr-combined-v3.1-faa-plan');
  const rows = await readJsonl(store, 'scores/2026-12-22.jsonl');
  // every v1 core input is filled (no NaN) for the frozen 2 h score
  const bundle = loadModel();
  const meta = bundle.horizons.find(h => h.hours === 2).heads.dot[0].meta;
  const v = featureVector(meta, rows[0].input);
  for (const name of ['enc_carrier', 'recent_rate', 'inbound_bucket', 'o_today_rate', 'wxo_cat', 'wxfo_cat', 'x_origin_bank', 'z_o_gdp', 'z_o_nws_winter', 'z_seats'])
    assert.ok(!Number.isNaN(v[meta.features.indexOf(name)]), name);
  const again = await feed.runCycle();
  assert.equal(again.frozen, 0);   // same moment: nothing new to freeze, no second rolling score
  // eight hours later the flight has landed; the destination board is pulled once more and the score is graded
  const later = FAKE_NOW + 8 * H;
  const feed2 = createFeed({ adb: fakeAdb({ now: later }).adb, store, fetch: fakeFetch({ now: later }), now: () => later, readTrips: () => FAKE_WATCHLIST.trips, env: {} });
  const r2 = await feed2.runCycle();
  assert.equal(r2.graded, 1, JSON.stringify(r2));
  const summary = await readJson(store, 'grades/summary.json');
  assert.equal(summary.gradedFlights, 1); assert.match(summary.byHorizon[2].note, /first look/);
});

test('legacy cached US defaults never establish provider-verified domestic scope', async () => {
  const store = memoryStore();
  await store.write('cache/airports/STL.json', JSON.stringify({
    iata: 'STL', icao: 'KSTL', tz: 'America/Chicago',
    country: 'US', loc: { lat: 38.7487, lon: -90.37 },
    // Legacy file has NO countryVerified flag: US was previously defaulted.
  }));
  const { adb, calls } = fakeAdb();
  const feed = createFeed({ adb, store, fetch: fakeFetch(), now: () => FAKE_NOW,
    readTrips: () => FAKE_WATCHLIST.trips, env: {} });
  const result = await feed.runCycle();
  assert.equal(result.unqualifiedDomesticScopeSkipped, 1);
  assert.equal(result.watched, 0);
  assert.equal(result.scored, 0);
  assert.equal(result.frozen, 0);
  assert.ok(!calls.some(([kind]) => kind === 'board' || kind === 'flight'));
  assert.equal((await readJson(store, 'cache/airports/STL.json')).country, 'US'); // original cache preserved
});

test('direct flight fallback cannot bypass verified US domestic board filtering', async () => {
  const store = memoryStore(), { adb } = fakeAdb();
  const original = await adb.board('STL', 'ignored', 'ignored');
  const leg = original.departures.find(x => x.number === 'WN 1234');
  assert.ok(leg);
  const source = { ...adb,
    board: async () => ({ departures: [], arrivals: [] }),
    flight: async () => [{ ...leg, arrival: { ...leg.arrival,
      airport: { ...leg.arrival.airport, countryCode: 'CA' } } }] };
  const feed = createFeed({ adb: source, store, fetch: fakeFetch(), now: () => FAKE_NOW,
    readTrips: () => FAKE_WATCHLIST.trips, env: {} });
  const result = await feed.runCycle();
  assert.equal(result.watched, 1);
  assert.equal(result.scored, 0);
  assert.equal(result.frozen, 0);
  assert.ok(result.errors.some(e => e.includes('not found on the board')));
});

test('model coverage: a live score reports how many of its inputs were known', () => {
  const bundle = loadModel();
  const s = score(bundle, { carrier: 'WN', origin: 'STL', dest: 'DEN', flight: 'WN1234', date: '2026-12-22', depMin: 720, distanceMiles: 768 }, 5);
  assert.equal(s.horizonHours, 6); assert.ok(s.coverage.share < 0.6);
  assert.deepEqual(gradeRows([]).byHorizon[2].flights, 0);
});


test('each actual saved cancellation, DOT and material model component has separate numeric input coverage',()=>{
 const b=loadModel();
 const f={carrier:'WN',origin:'STL',dest:'DEN',flight:'WN1234',
   date:'2026-12-22',depMin:720,distanceMiles:768};
 const scores=score(b,f,5);
 assert.deepEqual(Object.keys(scores.coverageByHead).sort(),['cancel','dot','material']);
 for(const h of ['dot','cancel','material']){
  const card=scores.coverageByHead[h];
  assert.ok(card.total>0);
  assert.ok(card.known>=0&&card.known<=card.total);
  assert.ok(card.share>=0&&card.share<=1);
  assert.equal(card.total,card.components.reduce((s,p)=>s+p.total,0));
  assert.equal(card.known,card.components.reduce((s,p)=>s+p.known,0));
 }
 const hz=b.horizons.find(x=>x.hours===6);
 const changed={...b,horizons:b.horizons.map(x=>x.hours===6 ? {
    ...x,heads:{...x.heads,cancel:[{...hz.heads.cancel[0],
      meta:{...hz.heads.cancel[0].meta,features:['dep_min','fake_unreceived_faa']}}]}
   } : x)};
 const independently=inputCoverageByHead(changed,f,6);
 assert.equal(independently.cancel.total,2);
 assert.equal(independently.cancel.known,1);
 assert.equal(independently.cancel.share,.5);
 assert.ok(independently.dot.total>2);
 assert.throws(()=>inputCoverageByHead({horizons:[{hours:6,heads:{dot:[]}}]},f,6),
   /MISSING_SAVED_COMPONENT/);
});

test('advisor low-data warning cannot rely on DOT coverage while cancellation source is absent',()=>{
 const leg={key:'WN123|STL|2026-12-22',flight:'WN123',carrier:'WN',marketing:'WN',
   origin:'STL',dest:'DEN',schedDep:Date.parse('2026-12-22T20:00:00Z'),
   status:'Scheduled',estDep:null};
 const good={dot:.1,cancel:.01,material:.2,abstain:false,horizonHours:6,
   coverage:{known:10,total:10,share:1},
   coverageByHead:{dot:{known:10,total:10,share:1},cancel:{known:1,total:10,share:.1},
    material:{known:10,total:10,share:1}}};
 const alert=buildAlert({trip:null,flightIndex:0,leg,score:good,input:null,missing:[],
   scoredAt:Date.parse('2026-12-22T14:00:00Z'),frozen:[]});
 assert.equal(alert.lowData,true);
 assert.equal(alert.coverageByHead.cancel.share,.1);
 assert.ok(alert.actions.some(x=>x.includes('missing')));
 const fallback=buildAlert({trip:null,flightIndex:0,leg,score:{...good,coverageByHead:undefined},
   input:null,missing:[],scoredAt:Date.parse('2026-12-22T14:00:00Z'),frozen:[]});
 assert.equal(fallback.lowData,false);
});

test('missing departure label and uncertain cancellation are not negative outcomes', () => {
  const base = legFromAdb(adbFlight(), { seenAt: 0 });
  const landed = { ...base, actArr: base.schedArr + 20 * M, actDep: null };
  assert.equal(outcomeOf(landed).material, null);
  assert.equal(outcomeOf(landed).dot, 1);
  assert.equal(outcomeOf({ ...landed, cancelled:true, status:'CanceledUncertain' }), null);
});
test('shadow grades count unique legs and never turn missing outcomes into negatives', () => {
  const a={flightKey:'a',horizon:2,modelVersion:'v2',score:{dot:.8,material:.7,cancel:.2},outcome:{dot:1,material:null,cancel:0}};
  const b={...a,flightKey:'b',score:{dot:.7,material:.7,cancel:.2},outcome:{dot:0,material:1,cancel:0}};
  const c={...a,flightKey:'c'};
  const result=gradeRows([a,{...a},b,c,{...c,score:{...c.score,dot:.1}},{...a,horizon:6}]);
  assert.equal(result.gradedFlights,3);
  assert.equal(result.gradedFlightHorizons,4);
  assert.equal(result.duplicateRecords,2);
  const h=result.byHorizon[2];
  assert.equal(h.conflictingFlightHorizonGroups,1);
  assert.equal(h.dot.count,2);
  assert.equal(h.material.count,1);
  assert.equal(h.headCoverage.material.unknownLabel,1);
  assert.equal(h.dot.falseReviewsAt0_6,1);
  assert.equal(h.material.rate,1);
  assert.equal(gradeRows([a,{...b,modelVersion:'v3'}]).byHorizon[2].dot,null);
  assert.equal(gradeRows([{...a,score:{dot:NaN,material:2,cancel:.2}}]).byHorizon[2].dot,null);
});
test('shadow rank AUC handles ties and does not require quadratic pair iteration', () => {
  const rows=Array.from({length:10},(_,i)=>({flightKey:String(i),horizon:2,score:{dot:.5},outcome:{dot:i<5?1:0}}));
  assert.equal(gradeRows(rows).byHorizon[2].dot.auc,.5);
  rows.forEach((r,i)=>r.score.dot=i<5?.8:.2);
  assert.equal(gradeRows(rows).byHorizon[2].dot.auc,1);
});

test('revised departure, runway departure and diversion never certify physical gate-out material targets',()=>{
  const base=legFromAdb(adbFlight(),{seenAt:0});
  const arrived={...base,actArr:base.schedArr+30*M};
  assert.equal(outcomeOf(arrived).material,null);
  assert.equal(outcomeOf({...arrived,actDep:base.schedDep+90*M}).material,null);
  assert.equal(outcomeOf({...arrived,actDep:base.schedDep+90*M}).dep15,null);
  assert.equal(outcomeOf({...arrived,diverted:true}).material,null);
  assert.equal(outcomeOf({...arrived,cancelled:true,status:'Canceled'}).material,1);
});


test('actual loaded artifact bytes bind frozen prediction, matching independent disk census',async()=>{
 const bundle=loadModel(),identity=loadedModelIdentity(bundle);
 assert.deepEqual(identity,savedModelIdentity());
 assert.equal(identity.componentCount,9);
 assert.throws(()=>loadedModelIdentity({}),/PILOT_LOADED_MODEL_IDENTITY_MISSING/);
 const store=memoryStore(),source=fakeAdb();
 const report=await createFeed({adb:source.adb,store,fetch:fakeFetch(),now:()=>FAKE_NOW,readTrips:()=>FAKE_WATCHLIST.trips,env:{}}).runCycle();
 const [row]=await readJsonl(store,'scores/2026-12-22.jsonl');
 assert.equal(report.modelArtifactSetSha256,identity.artifactSetSha256);
 assert.equal(row.modelArtifactSetSha256,identity.artifactSetSha256);
 assert.deepEqual(await verifyChain(store),{ok:true,count:1});
});
