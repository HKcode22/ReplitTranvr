// 8-day shadow experiment helpers: data retention, flight picking, supervisor decisions, backup, calibration.
// Offline and SYNTHETIC: no AeroDataBox key, no network, no Object Storage.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, existsSync, readFileSync, chmodSync, unlinkSync, utimesSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { planRetention, applyRetention, redactGradeRow } from '../server/live/retention.mjs';
import { pickDepartures, watchlistTrip, mergeWatchlist } from '../server/live/sample.mjs';
import { nextWaitMs, classifyCycle, deadLease, clearDeadLease, unitsSpent, estimateUnits, capacityPreflight, experimentSettings, verifyCycleReceipt, backupOnce, auditBackupSnapshot, restoreIfEmpty, acquireSupervisorLock } from '../server/live/experiment.mjs';
import { calibrationReport } from '../server/live/experiment-report.mjs';
import { loadWatchlist } from '../server/live/feed.mjs';
import { legsFromBoard } from '../server/live/normalize.mjs';
import { fakeAdb, FAKE_NOW } from '../server/live/fake-sources.mjs';

const DAY = 86_400_000;
const tmp = () => { const d = mkdtempSync(join(tmpdir(), 'travnr-exp-')); chmodSync(d, 0o700); return d; };
const put = (root, rel, text) => { mkdirSync(join(root, rel, '..'), { recursive: true }); writeFileSync(join(root, rel), text); };

test('retention: AeroDataBox answers go before they are 7 days old; scores, grades and ledger stay', () => {
  const root = tmp();
  const now = Date.parse('2026-12-26T12:00:00Z');
  put(root, 'boards/2026-12-19/STL-0.json', '{}');   // aged from Dec 18: 8.5 days, goes
  put(root, 'boards/2026-12-21/STL-0.json', '{}');   // aged from Dec 20: 6.5 days, goes (margin day)
  put(root, 'boards/2026-12-22/STL-0.json', '{}');   // 5.5 days, stays
  put(root, 'planes/2026-12-10/N1.json', '{}');
  put(root, 'history/WN1-2026-12-12.json', JSON.stringify({ pulledAt: now - 9 * DAY }));
  put(root, 'history/WN1-2026-12-25.json', JSON.stringify({ pulledAt: now - 1 * DAY }));
  put(root, 'cache/aircraft/N1.json', JSON.stringify({ at: now - 8 * DAY }));
  put(root, 'provider-originals/receipt-a/receipt.json', JSON.stringify({ receivedAtUtc: new Date(now - 7.5 * DAY).toISOString() }));
  put(root, 'provider-originals/receipt-b/receipt.json', JSON.stringify({ receivedAtUtc: new Date(now - 1 * DAY).toISOString() }));
  for (const keep of ['scores/2026-12-01.jsonl', 'ledger/units-2026-12-01.json', 'frozen/x.json', 'cache/faa-pages.json', 'cache/nws/STL.json'])
    put(root, keep, '{}\n');
  put(root, 'grades/2026-12-10.jsonl', JSON.stringify({ hash: 'h', gradedAt: now - 9 * DAY, outcome: { dot: 1, cancel: 0, material: 0, depDelayMin: 22, arrDelayMin: 31 } }) + '\n');
  const plan = planRetention(root, { now, days: 6 }).map(p => p.path).sort();
  assert.deepEqual(plan, ['boards/2026-12-19', 'boards/2026-12-21', 'cache/aircraft/N1.json', 'history/WN1-2026-12-12.json', 'planes/2026-12-10', 'provider-originals/receipt-a'].sort());
  const r = applyRetention(root, { now, days: 6 });
  assert.equal(r.deleted, 6); assert.equal(r.gradeRowsRedacted, 1);
  for (const p of plan) assert.ok(!existsSync(join(root, p)), p);
  for (const keep of ['boards/2026-12-22/STL-0.json', 'provider-originals/receipt-b', 'scores/2026-12-01.jsonl', 'ledger/units-2026-12-01.json', 'frozen/x.json', 'cache/faa-pages.json', 'cache/nws/STL.json'])
    assert.ok(existsSync(join(root, keep)), keep);
  const g = JSON.parse(readFileSync(join(root, 'grades/2026-12-10.jsonl'), 'utf8'));
  assert.deepEqual(g.outcome, { dot: 1, cancel: 0, material: 0 }); assert.equal(g.minutesRedacted, true);
  assert.ok(readFileSync(join(root, 'retention', 'log-2026-12-26.jsonl'), 'utf8').includes('boards/2026-12-19'));
  assert.equal(redactGradeRow({ gradedAt: now, outcome: { dot: 0, depDelayMin: 3 } }, now - DAY).outcome.depDelayMin, 3);
});

test('flight picking: evenly spread, supported, far enough ahead, in the format the feed reads', async () => {
  const { adb } = fakeAdb({ now: FAKE_NOW - 2 * DAY });
  const legs = legsFromBoard(await adb.board('STL'), { airport: 'STL', seenAt: FAKE_NOW - 2 * DAY });
  const picks = pickDepartures(legs, { airport: 'STL', date: '2026-12-22', count: 5, now: FAKE_NOW - 2 * DAY, supported: l => l.dest !== 'MDW' });
  assert.equal(picks.length, 5);
  assert.ok(picks.every(l => l.dest !== 'MDW' && !l.cancelled));
  assert.ok(picks.at(-1).schedDep - picks[0].schedDep > 8 * 3_600_000);   // spread over the day
  assert.equal(pickDepartures(legs, { airport: 'STL', date: '2026-12-22', count: 5, now: FAKE_NOW }).length < legs.length, true);
  const trips = picks.map(watchlistTrip);
  assert.match(trips[0].id, /^[0-9a-f]{24}$/);
  const root = tmp();
  const file = join(root, 'watchlist.json');
  writeFileSync(file, JSON.stringify(mergeWatchlist(null, trips, { keepAfter: FAKE_NOW })), { mode: 0o600 });
  const watch = await loadWatchlist({ readTrips: null, watchlistFile: file });
  assert.equal(watch.length, 5);
  assert.equal(watch[0].f.origin, 'STL');
  const merged = mergeWatchlist({ trips: [{ id: 'a'.repeat(24), flights: [{ ...trips[0].flights[0], date: '2026-12-01' }] }] }, trips, { keepAfter: FAKE_NOW });
  assert.equal(merged.trips.length, 5);   // the old flight is dropped
});

test('supervisor: sorts feed cycles into continue, wait, stop', () => {
  assert.equal(classifyCycle({ exitCode: 0, errors: [] }), 'ok');
  assert.equal(classifyCycle({ exitCode: 1, errors: ['WN1234 2026-12-22: not found on the board or by flight number', 'final pull X: timeout'] }), 'soft');
  assert.equal(classifyCycle({ exitCode: 1, errors: ['AA10 2026-12-22: Daily AeroDataBox cap of 1200 units reached'] }), 'budget');
  assert.equal(classifyCycle({ exitCode: 1, errors: ['FAA advisories: fetch failed'] }), 'hard');
  assert.equal(classifyCycle({ exitCode: 2, stderr: 'PILOT_LIVE_PAID_NOT_AUTHORIZED: research-only' }), 'fatal');
  assert.equal(classifyCycle({ exitCode: 2, stderr: 'PILOT_FEED_LEASE_HELD: a pilot feed may already be active' }), 'lease');
});

test('supervisor: a feed lock is cleared only when its process is gone', () => {
  const root = tmp();
  const lock = join(root, '.pilot-feed-exclusive.lock');
  writeFileSync(lock, JSON.stringify({ pid: process.pid, startedAt: new Date(Date.now() - 600_000).toISOString() }));
  assert.equal(deadLease(root), null);   // this test process is alive
  writeFileSync(lock, JSON.stringify({ pid: 2 ** 22 + 12345, startedAt: new Date(Date.now() - 600_000).toISOString() }));
  assert.ok(deadLease(root));
  writeFileSync(lock, JSON.stringify({ pid: 2 ** 22 + 12345, startedAt: new Date().toISOString() }));
  assert.equal(deadLease(root), null);   // too new to judge
  writeFileSync(lock, JSON.stringify({ pid: 2 ** 22 + 12345, startedAt: new Date(Date.now() - 600_000).toISOString() }));
  assert.ok(clearDeadLease(root)); assert.ok(!existsSync(lock));
  const release = acquireSupervisorLock(root);
  assert.throws(() => acquireSupervisorLock(root), /EXPERIMENT_SUPERVISOR_RUNNING/);
  release();
});

test('budget: ledger totals, estimates and settings', () => {
  const root = tmp();
  put(root, 'ledger/units-2026-12-25.json', JSON.stringify({ units: 300 }));
  put(root, 'ledger/units-2026-12-26.json', JSON.stringify({ units: 120 }));
  assert.deepEqual(unitsSpent(root, '2026-12-26'), { total: 120, byDay: { '2026-12-26': 120 } });
  assert.equal(unitsSpent(root).total, 420);
  const e = estimateUnits({ airports: ['STL', 'ORD'], perAirportPerDay: 10, days: 8 });
  assert.deepEqual(e, { flightsPerDay: 20, perDay: 1064, total: 8512 });
  const s = experimentSettings({ LIVE_EXPERIMENT_AIRPORTS: 'stl, den', AERODATABOX_EXPERIMENT_UNIT_CAP: '5000' });
  assert.deepEqual(s.airports, ['STL', 'DEN']); assert.equal(s.experimentUnitCap, 5000); assert.equal(s.backup, 'none');
  assert.throws(() => experimentSettings({ LIVE_EXPERIMENT_AIRPORTS: 'ST1' }));
});

test('backup: only kept records go to the bucket, and come back after a wiped disk', async () => {
  const root = tmp();
  put(root, 'scores/2026-12-26.jsonl', '{"hash":"a"}\n');
  put(root, 'ledger/units-2026-12-26.json', '{"units":5}');
  put(root, 'boards/2026-12-26/STL-0.json', '{"legs":[]}');
  put(root, 'provider-originals/receipt-a/body.bin', 'raw');
  const bucket = new Map();
  const client = { put: async (k, t) => bucket.set(k, t), get: async k => bucket.get(k) ?? null, list: async () => [...bucket.keys()] };
  assert.equal((await backupOnce(root, client)).uploaded, 2);
  assert.deepEqual([...bucket.keys()].sort(), ['ledger/units-2026-12-26.json', 'scores/2026-12-26.jsonl']);
  assert.equal((await backupOnce(root, client)).uploaded, 0);   // unchanged files are not sent again
  const fresh = tmp();
  assert.equal((await restoreIfEmpty(fresh, client)).restored, 2);
  assert.equal(readFileSync(join(fresh, 'scores/2026-12-26.jsonl'), 'utf8'), '{"hash":"a"}\n');
  assert.equal((await restoreIfEmpty(fresh, client)).skipped, 'local data present');
});

test('accuracy readout: calibration bands, alert levels and false warnings', () => {
  const rows = [];
  for (let i = 0; i < 40; i++) {
    const p = i < 10 ? 0.85 : 0.15;
    rows.push({ flightKey: `F${i}`, horizon: 2, score: { dot: p, material: p / 2, cancel: 0.02 }, outcome: { dot: i < 8 || i === 20 ? 1 : 0, material: i < 3 ? 1 : 0, cancel: 0 } });
  }
  rows.push({ ...rows[0] });   // duplicate counted once
  const c = calibrationReport(rows).byHorizon[2];
  assert.equal(c.flights, 40);
  const bands = c.heads.dot.bands;
  assert.deepEqual(bands.map(b => [b.band, b.flights]), [['10-20%', 30], ['80-90%', 10]]);
  assert.ok(Math.abs(bands[1].observedRate - 0.8) < 1e-9);
  assert.equal(c.levels.act.flights, 10); assert.equal(c.levels.act.falseWarnings, 2);
  assert.match(c.note, /first look/);
});

test('malformed experiment unit ledgers fail closed rather than silently resetting paid spend to zero',()=>{
 const root=tmp(),file='ledger/units-2026-12-26.json';
 for(const bad of ['{','{}','{"units":"120"}','{"units":-2}','{"units":2.5}','{"units":1e100}']){
  put(root,file,bad);assert.throws(()=>unitsSpent(root),/LIVE_EXPERIMENT_LEDGER_REFUSED/);
 }
 put(root,file,'{"units":0}');assert.equal(unitsSpent(root).total,0);
 put(root,file,'{"units":120}');assert.equal(unitsSpent(root).total,120);
});
test('unqualified original receipt clocks cannot indefinitely bypass retention by directory mtime',()=>{
 const root=tmp(),now=Date.parse('2026-12-26T12:00:00Z');
 for(const [id,receipt] of [
  ['missing',null],['malformed','{'],['future',JSON.stringify({receivedAtUtc:'2099-01-01T00:00:00Z'})]
 ]){
  put(root,'provider-originals/'+id+'/body.bin','synthetic-only');
  if(receipt!==null)put(root,'provider-originals/'+id+'/receipt.json',receipt);
 }
 put(root,'provider-originals/fresh/receipt.json',JSON.stringify({receivedAtUtc:new Date(now-1000).toISOString()}));
 const plan=planRetention(root,{now,days:6});
 assert.deepEqual(plan.map(x=>x.path).sort(),[
  'provider-originals/future','provider-originals/malformed','provider-originals/missing'
 ]);
 assert.ok(plan.every(x=>x.kind==='provider-original-untrusted-clock'));
 const result=applyRetention(root,{now,days:6});
 assert.equal(result.deleted,3);
 assert.equal(existsSync(join(root,'provider-originals/fresh')),true);
 for(const id of ['future','malformed','missing'])
  assert.equal(existsSync(join(root,'provider-originals',id)),false);
});
test('retention cannot be extended beyond six whole days by settings or direct helper calls',()=>{
 const root=tmp();
 assert.equal(experimentSettings({LIVE_RETENTION_DAYS:'6'}).retentionDays,6);
 for(const v of ['0','7','30','1.5','Infinity'])
  assert.throws(()=>experimentSettings({LIVE_RETENTION_DAYS:v}),/LIVE_RETENTION_DAYS/);
 for(const days of [0,7,100,1.5]){
  assert.throws(()=>planRetention(root,{days}),/LIVE_RETENTION_WINDOW_REFUSED/);
  assert.throws(()=>applyRetention(root,{days}),/LIVE_RETENTION_WINDOW_REFUSED/);
 }
});

test('supervised paid --run preflight uses same budget and deployment limits as --check',()=>{
 const cfg=experimentSettings({});
 assert.ok(capacityPreflight(cfg).some(x=>x.includes('Object Storage backup')));
 assert.ok(capacityPreflight({...cfg,dailyUnitCap:10}).some(x=>x.includes('daily cap')));
 assert.ok(capacityPreflight({...cfg,experimentUnitCap:100}).some(x=>x.includes('experiment units')));
 assert.ok(capacityPreflight(cfg,{inDeployment:true}).some(x=>x.includes('Object Storage')));
 assert.deepEqual(capacityPreflight({...cfg,backup:'replit'},{inDeployment:true}),[]);
 for(const invalid of [0,1.5,-4])assert.ok(capacityPreflight({...cfg,dailyUnitCap:invalid}).some(x=>x.includes('positive whole')));
});

test('experiment overall cap is reserved before actual adapter transport, including retries and restart',async()=>{
 const {createAeroDataBox}=await import('../server/live/aerodatabox.mjs');
 const {fsStore,storeLedger}=await import('../server/live/store.mjs');
 const {experimentLedger}=await import('../server/live/experiment.mjs');
 const root=tmp(),day='2026-12-26',now=()=>Date.parse(day+'T12:00:00Z');
 put(root,'ledger/units-2026-12-25.json',JSON.stringify({units:6}));
 put(root,'ledger/units-2026-12-26.json',JSON.stringify({units:2}));
 let transports=0;
 const make=()=>createAeroDataBox({env:{AERODATABOX_API_KEY:'fixture',AERODATABOX_DAILY_UNIT_CAP:'100'},now,
   ledger:experimentLedger(storeLedger(fsStore(root)),root,{startDay:'2026-12-25',cap:10}),
   fetch:async()=>{transports++;return new Response('',{status:503})},sleep:async()=>{}});
 await assert.rejects(make().board('STL','x','y'),/Experiment AeroDataBox cap of 10 units reached/);
 assert.equal(transports,1);assert.equal(unitsSpent(root).total,10);
 await assert.rejects(make().airport('STL'),/Experiment AeroDataBox cap/);
 assert.equal(transports,1);assert.equal(unitsSpent(root).total,10);
 assert.throws(()=>experimentLedger(storeLedger(fsStore(root)),root,{startDay:'2026-02-31',cap:10}),/invalid experiment scope/);
 put(root,'ledger/units-2026-12-25.json',JSON.stringify({units:Number.MAX_SAFE_INTEGER}));
 assert.throws(()=>unitsSpent(root),/unsafe total/);
});

test('calibration refuses conflict groups and mixed versions; unknown outcomes are not false warnings',()=>{
 const base={flightKey:'actual-shaped-fixture',horizon:2,modelVersion:'v2',modelArtifactSetSha256:'a'.repeat(64),
   score:{dot:.9,material:.5,cancel:.1},outcome:{dot:null,material:null,cancel:null}};
 const negative={...base,flightKey:'negative',outcome:{dot:0,material:0,cancel:0}};
 const conflict={...negative,flightKey:'conflict'};
 const rows=[base,{...base},negative,conflict,{...conflict,outcome:{dot:1,material:0,cancel:0}},{...base,flightKey:''}];
 const c=calibrationReport(rows);
 assert.equal(c.customerReady,false);assert.equal(c.gradedRows,2);
 assert.equal(c.byHorizon[2].conflictingFlightHorizonGroups,1);
 assert.equal(c.invalidIdentityRows,1);
 assert.equal(c.byHorizon[2].heads.dot.flights,1);
 assert.equal(c.byHorizon[2].heads.dot.unknownLabel,1);
 assert.equal(c.byHorizon[2].levels.act.falseWarnings,1);
 assert.equal(c.byHorizon[2].levels.act.unknownDot,1);
 assert.deepEqual(calibrationReport(rows.slice().reverse()),c);
 const mixed=calibrationReport([base,{...negative,modelArtifactSetSha256:'b'.repeat(64)}]).byHorizon[2];
 assert.equal(mixed.heads.dot.calibrationError,null);assert.equal(mixed.levels,null);
 assert.equal(calibrationReport([{...negative,hash:'bad'}],{quarantinedFrozenHashes:new Set(['bad'])}).gradedRows,0);
});

test('sampler excludes conflicting flight schedule versions rather than choosing first',async()=>{
 const now=FAKE_NOW-2*DAY;
 const {adb}=fakeAdb({now});
 const legs=legsFromBoard(await adb.board('STL'),{airport:'STL',seenAt:now});
 const opts={airport:'STL',date:'2026-12-22',count:200,now};
 const original=pickDepartures(legs,opts);
 assert.ok(original.length);
 const target=original[0];
 const revised={...target,schedDep:target.schedDep+60000};
 assert.ok(!pickDepartures([...legs,revised],opts).some(x=>x.key===target.key));
 assert.ok(!pickDepartures([revised,...legs],opts).some(x=>x.key===target.key));
});

test('supervisor state cannot reset the experiment deadline or spend after corrupt or missing state',async()=>{
 const {readExperimentState}=await import('../server/live/experiment.mjs');
 const root=tmp(),cfg={...experimentSettings({}),dataDir:root};
 const now=Date.parse('2026-12-26T12:00:00Z');
 const state=readExperimentState(cfg,{now});
 assert.equal(state.startDay,'2026-12-26');
 put(root,'ledger/units-2026-12-26.json','{"units":2}');
 assert.throws(()=>readExperimentState(cfg,{now}),/prior experiment data without state/);
 for(const bad of ['{','null','{}',JSON.stringify({...state,startDay:'2026-12-27'}),
  JSON.stringify({...state,stopReason:'backup failure'})]){
  put(root,'experiment/state.json',bad);
  assert.throws(()=>readExperimentState(cfg,{now}),/EXPERIMENT_STATE_REFUSED/);
 }
 put(root,'experiment/state.json',JSON.stringify(state));
 assert.deepEqual(readExperimentState(cfg,{now:now+DAY}),state);
 assert.throws(()=>readExperimentState(cfg,{now:state.endsAt}),/expired window/);
 assert.ok(capacityPreflight({...cfg,tickMinutes:0}).length);
 assert.ok(capacityPreflight({...cfg,airports:['STL','STL']}).length);
});


test('supervisor never steals empty, corrupt or dead-owner locks; only original token releases',()=>{
 const root=tmp(),lock=join(root,'.pilot-experiment-supervisor.lock');
 for(const body of ['', '{', JSON.stringify({pid:2**22+12345,startedAt:'2020-01-01T00:00:00Z'})]){
   writeFileSync(lock,body);
   assert.throws(()=>acquireSupervisorLock(root),/EXPERIMENT_SUPERVISOR_RUNNING_OR_UNVERIFIED/);
   assert.equal(readFileSync(lock,'utf8'),body);
 }
 unlinkSync(lock);
 const first=acquireSupervisorLock(root);
 unlinkSync(lock); // simulate explicit owner intervention, not automatic recovery
 const second=acquireSupervisorLock(root);
 first(); assert.ok(existsSync(lock));
 second(); assert.ok(!existsSync(lock));
});

test('remote restore cannot silently resume paid work or accept missing listed data',async()=>{
 const {readExperimentState}=await import('../server/live/experiment.mjs');
 const root=tmp(),cfg={...experimentSettings({}),dataDir:root};
 const client={list:async()=>['ledger/units-2026-12-26.json','scores/a.jsonl'],
  get:async key=>key.startsWith('ledger/')?'{"units":5}':null};
 await assert.rejects(restoreIfEmpty(root,client),/EXPERIMENT_BACKUP_RESTORE_REFUSED/);
 assert.ok(!existsSync(join(root,'ledger')));
 assert.ok(existsSync(join(root,'experiment','restore-review-required.json')));
 assert.throws(()=>readExperimentState(cfg),/restored backup requires owner reconciliation/);
 const clean=tmp();
 const complete={...client,get:async key=>key.startsWith('ledger/')?'{"units":5}':'{"hash":"a"}\n'};
 assert.deepEqual(await restoreIfEmpty(clean,complete),{restored:2,reviewRequired:true});
 assert.throws(()=>readExperimentState({...cfg,dataDir:clean}),/restored backup requires owner reconciliation/);
 const fresh=tmp(),freshCfg={...cfg,dataDir:fresh};
 const now=Date.parse('2026-12-26T12:00:00Z'),state=readExperimentState(freshCfg,{now});
 put(fresh,'experiment/state.json',JSON.stringify({...state,endsAt:state.endsAt+DAY}));
 assert.throws(()=>readExperimentState(freshCfg,{now}),/invalid persisted state/);
});


test('enrollment rejects ambiguous marketing identities before support filtering and ignores future receipts',async()=>{
 const now=FAKE_NOW-2*DAY;
 const {adb}=fakeAdb({now});
 const legs=legsFromBoard(await adb.board('STL'),{airport:'STL',seenAt:now});
 const opts={airport:'STL',date:'2026-12-22',count:200,now};
 const t=pickDepartures(legs,opts)[0]; assert.ok(t);
 const alt={...t,key:'ZZ'+t.digits+'|'+t.origin+'|'+opts.date,flight:'ZZ'+t.digits,carrier:'ZZ'};
 for(const rows of [[...legs,alt],[alt,...legs]]) {
   const picks=pickDepartures(rows,{...opts,supported:l=>l.carrier!=='ZZ'});
   assert.ok(!picks.some(l=>l.marketing===t.marketing&&l.digits===t.digits));
 }
 assert.ok(pickDepartures([...legs,{...alt,seenAt:now+1}],opts).some(l=>l.key===t.key));
 assert.ok(!pickDepartures([{...t,schedArr:t.schedDep}],opts).length);
 const trip=watchlistTrip(t);
 const revised={...trip,flights:[{...trip.flights[0],arrivalLocal:'00:00'}]};
 if(trip.flights[0].arrivalLocal==='00:00')revised.flights[0].arrivalLocal='00:01';
 assert.throws(()=>mergeWatchlist({trips:[trip]},[revised],{keepAfter:now}),/conflicting enrolled schedule/);
 assert.deepEqual(mergeWatchlist({trips:[trip]},[trip],{keepAfter:now}).trips,[trip]);
 const other={...trip,id:'b'.repeat(24)};
 assert.throws(()=>mergeWatchlist({trips:[trip]},[other],{keepAfter:now,max:1}),/capacity would discard/);
 assert.throws(()=>mergeWatchlist({},[trip],{keepAfter:now}),/invalid enrollment input/);
});

test('calibration preserves missing entire outcome as unknown without crashing or declaring a false warning',()=>{
 const row={flightKey:'missing-label',horizon:2,modelVersion:'v2',modelArtifactSetSha256:'a'.repeat(64),
  score:{dot:.9,material:.5,cancel:.1}};
 const h=calibrationReport([row]).byHorizon[2];
 assert.equal(h.heads.dot.unknownLabel,1);
 assert.equal(h.heads.dot.flights,0);
 assert.equal(h.heads.dot.calibrationError,null);
 assert.equal(h.levels.act.unknownDot,1);
 assert.equal(h.levels.act.falseWarnings,0);
 assert.equal(h.levels.act.disrupted15,0);
});

test('supervisor: child success without a fresh verified persisted cycle is an immediate STOP',()=>{
  const counts={watched:3,scored:2,frozen:1,alerts:1,graded:0};
  const original={at:900,...counts,errors:[]};
  const after={at:1500,...counts,errors:[]};
  const run=(row,opts={})=>verifyCycleReceipt({before:original,after:row,startedAt:1000,finishedAt:2000,...opts});
  assert.deepEqual(run(after),{ok:true,errors:[]});
  assert.deepEqual(run({...after,errors:['WN1: not found']}),{ok:true,errors:['WN1: not found']});
  for(const row of [null,original,{...after,at:800},{...after,at:2200},
    {...after,at:1.5},{...after,errors:null},{...after,errors:['valid',{}]},
    {...after,watched:-1},{...after,scored:NaN},{...after,graded:1.5}]){
    assert.equal(run(row).ok,false,'reject missing, stale, future or malformed original receipt');
  }
  assert.equal(run(after,{finishedAt:999}).ok,false,'clock reversal refuses collection');
  assert.equal(run(after,{startedAt:1600}).ok,false,'receipt predating spawned subprocess refuses');
  assert.equal(run(after,{before:{at:1500}}).ok,false,'unchanged prior receipt refuses');
});

test('backup uses SHA-256, not same-size same-mtime, and verifies new remote bytes',async()=>{
  const root=tmp(),file=join(root,'scores','a.jsonl');
  put(root,'scores/a.jsonl','AAAA');
  const bucket=new Map(),client={
    put:async(k,v)=>{bucket.set(k,v);},
    get:async k=>bucket.get(k)??null,
    list:async()=>[...bucket.keys()]
  };
  assert.equal((await backupOnce(root,client)).verifiedUploads,1);
  const original=statSync(file);
  put(root,'scores/a.jsonl','BBBB');  // equal length, restore original modified time
  utimesSync(file,original.atime,original.mtime);
  const next=await backupOnce(root,client);
  assert.equal(next.uploaded,1,'changed content reuploads even with identical size and mtime');
  assert.equal(bucket.get('scores/a.jsonl'),'BBBB');
  assert.equal((await backupOnce(root,client)).uploaded,0);
  const manifest=JSON.parse(readFileSync(join(root,'experiment','backup-manifest.json'),'utf8'));
  assert.match(manifest['scores/a.jsonl'],/^sha256:[a-f0-9]{64}$/);
});

test('backup refuses corrupted remote readback and does not certify its upload',async()=>{
  const root=tmp();
  put(root,'ledger/units-2026-12-26.json','{"units":5}');
  const client={
    put:async()=>{},get:async()=> '{"units":6}',list:async()=>['ledger/units-2026-12-26.json']
  };
  await assert.rejects(backupOnce(root,client),/EXPERIMENT_BACKUP_VERIFY_REFUSED/);
  assert.ok(!existsSync(join(root,'experiment','backup-manifest.json')),
    'failed readback cannot advance a success manifest');
  const missing={...client,get:async()=>null};
  await assert.rejects(backupOnce(root,missing),/EXPERIMENT_BACKUP_VERIFY_REFUSED/);
});

test('backup refuses corrupted manifest and migrates old size-time entries by verified reupload',async()=>{
  const root=tmp();
  put(root,'scores/a.jsonl','{"x":1}\n');
  put(root,'experiment/backup-manifest.json','{');
  const bucket=new Map(),client={put:async(k,v)=>bucket.set(k,v),
    get:async k=>bucket.get(k)??null,list:async()=>[...bucket.keys()]};
  await assert.rejects(backupOnce(root,client),/EXPERIMENT_BACKUP_MANIFEST_REFUSED/);
  put(root,'experiment/backup-manifest.json',JSON.stringify({'scores/a.jsonl':'8:1000'}));
  assert.equal((await backupOnce(root,client)).uploaded,1);
  assert.equal(bucket.get('scores/a.jsonl'),'{"x":1}\n');
});

test('partial retained source/score history with no or zero unit ledger refuses paid restart',async()=>{
  const {readExperimentState}=await import('../server/live/experiment.mjs');
  const now=Date.parse('2026-12-26T12:00:00Z'),root=tmp();
  const cfg={...experimentSettings({}),dataDir:root};
  const fresh=readExperimentState(cfg,{now});
  put(root,'experiment/state.json',JSON.stringify(fresh));
  put(root,'scores/2026-12-26.jsonl','{"hash":"a"}\n');
  assert.throws(()=>readExperimentState(cfg,{now}),/LIVE_EXPERIMENT_LEDGER_REFUSED/);
  let remoteCalls=0;
  const remote={list:async()=>{remoteCalls++;return [];},get:async()=>{remoteCalls++;return null;}};
  await assert.rejects(restoreIfEmpty(root,remote),/EXPERIMENT_BACKUP_RESTORE_REFUSED/);
  assert.equal(remoteCalls,0,'no remote snapshot may silently replace an erased paid ledger');
  put(root,'ledger/units-2026-12-26.json','{"units":0}');
  assert.throws(()=>readExperimentState(cfg,{now}),/LIVE_EXPERIMENT_LEDGER_REFUSED/);
  put(root,'ledger/units-2026-12-26.json','{"units":5}');
  assert.equal(readExperimentState(cfg,{now}).startDay,'2026-12-26');

  const sourceRoot=tmp(),sourceCfg={...cfg,dataDir:sourceRoot};
  const sourceState=readExperimentState(sourceCfg,{now});
  put(sourceRoot,'experiment/state.json',JSON.stringify(sourceState));
  put(sourceRoot,'provider-originals/one/receipt.json','{"receivedAtUtc":"2026-12-26T11:00:00Z"}');
  assert.throws(()=>readExperimentState(sourceCfg,{now}),/LIVE_EXPERIMENT_LEDGER_REFUSED/);
  put(sourceRoot,'ledger/units-2026-12-26.json','{"units":4}');
  assert.equal(readExperimentState(sourceCfg,{now}).startDay,'2026-12-26');

  const ledgerOnly=tmp(),ledgerCfg={...cfg,dataDir:ledgerOnly};
  const baseState=readExperimentState(ledgerCfg,{now});
  put(ledgerOnly,'experiment/state.json',JSON.stringify(baseState));
  put(ledgerOnly,'ledger/units-2026-12-26.json','{"units":3}');
  assert.equal(readExperimentState(ledgerCfg,{now}).cycles,0,
    'spent reservation with no frozen score is a valid incomplete cycle');
});


test('read-only startup audit rejects corrupt, missing and orphaned remote backups',async()=>{
 const root=tmp(),remote=new Map();
 put(root,'scores/a.jsonl','{"hash":"a"}\n');
 const client={put:async(k,v)=>remote.set(k,v),get:async k=>remote.get(k)??null,
  list:async()=>[...remote.keys()]};
 await assert.rejects(auditBackupSnapshot(root,client),/EXPERIMENT_BACKUP_AUDIT_REFUSED/);
 await backupOnce(root,client);
 assert.deepEqual(await auditBackupSnapshot(root,client),{status:'verified',checked:1,remoteObjects:1});
 remote.set('scores/a.jsonl','tampered');
 await assert.rejects(auditBackupSnapshot(root,client),/remote hash mismatch/);
 remote.delete('scores/a.jsonl');
 await assert.rejects(auditBackupSnapshot(root,client),/remote inventory mismatch/);
 remote.set('scores/a.jsonl','{"hash":"a"}\n');
 remote.set('scores/orphan.jsonl','leftover');
 await assert.rejects(auditBackupSnapshot(root,client),/remote inventory mismatch/);
 remote.delete('scores/orphan.jsonl');
 put(root,'scores/a.jsonl','{"hash":"b"}\n');
 await assert.rejects(auditBackupSnapshot(root,client),/local hash mismatch/);
 const newRoot=tmp(),emptyClient={list:async()=>[],get:async()=>null};
 assert.deepEqual(await auditBackupSnapshot(newRoot,emptyClient),
  {status:'empty',checked:0,remoteObjects:0});
 put(newRoot,'experiment/backup-manifest.json',JSON.stringify({'scores/a.jsonl':'6:123'}));
 await assert.rejects(auditBackupSnapshot(newRoot,emptyClient),/legacy fingerprint/);
});


test('eight-day supervised paid experiment always requires backup, not only deployment',()=>{
 const cfg=experimentSettings({});
 for(const deployed of [true,false]){
  assert.ok(capacityPreflight(cfg,{inDeployment:deployed}).some(e=>e.includes('Object Storage backup')));
  assert.deepEqual(capacityPreflight({...cfg,backup:'replit'},{inDeployment:deployed}),[]);
 }
 assert.ok(capacityPreflight(experimentSettings({LIVE_BACKUP:'invalid'})).some(e=>e.includes('Object Storage backup')));
});

test('cycles start every tick: the wait counts the cycle time, never under 30 s', () => {
  const t0 = Date.UTC(2026, 11, 28, 16, 0);
  assert.equal(nextWaitMs(t0, t0 + 9 * 60_000, 10), 60_000);      // a 9-minute cycle waits 1 minute
  assert.equal(nextWaitMs(t0, t0 + 2 * 60_000, 10), 8 * 60_000);  // a short cycle waits the rest of the tick
  assert.equal(nextWaitMs(t0, t0 + 14 * 60_000, 10), 30_000);     // a long cycle still pauses 30 s
  assert.equal(nextWaitMs(t0, t0 - 5_000, 10), 10 * 60_000);      // a clock step back never lengthens the tick
});
