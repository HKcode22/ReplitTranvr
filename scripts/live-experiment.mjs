#!/usr/bin/env node
// 8-day shadow experiment for the live feed.
//   node scripts/live-experiment.mjs --check    readiness check: keys, locks, storage, backup, budget, retention, model. No paid calls.
//   node scripts/live-experiment.mjs --run      supervised run: picks flights daily, runs one feed cycle per tick, keeps the
//                                               7-day data limit, backs up, stops at the budget or time limit
//   node scripts/live-experiment.mjs --report   accuracy so far: hit rate, recall, false warnings, calibration
// The feed's own locks still apply to every paid call (PILOT_LIVE_PAID_AUTHORIZED, PILOT_ADB_ORIGINAL_RETENTION_AUTHORIZED).
import { spawn, execFileSync } from 'node:child_process';
import { totalmem } from 'node:os';
import { getHeapStatistics } from 'node:v8';
import { existsSync, readFileSync, writeFileSync, renameSync, mkdirSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { experimentSettings, nextWaitMs, estimateUnits, unitsSpent, classifyCycle, clearDeadLease, deadLease, acquireSupervisorLock,
  storageFacts, capacityPreflight, readExperimentState, experimentLedger, verifyCycleReceipt, sameDayLaneOpen, sameDayCachedBoardFresh, objectStorageClient, backupOnce, auditBackupSnapshot, restoreIfEmpty, defaultBucketId } from '../server/live/experiment.mjs';
import { planRetention, applyRetention } from '../server/live/retention.mjs';
import { pickDepartures, sameDayPickTime, sameDaySelection, watchlistTrip, mergeWatchlist, pruneDeparted, cachedAirport, unknownDestinations, boardCensus, nextSampleAfterEmpty, dropReasons, shapeKeys } from '../server/live/sample.mjs';
import { readExperimentEvidence } from '../server/live/experiment-evidence.mjs';
import { fsStore } from '../server/live/store.mjs';
import { TOP30 } from '../server/live/national.mjs';
import { MODEL_DIR,loadModel,loadedModelIdentity,officialShadowBinding,bindExperimentModel,assertShadowBinding,LIVE_UNKNOWN_INPUT_POLICY } from '../server/live/scoring.mjs';
import { outOfSupport } from '../server/ml/combined/combined-model.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const mode = args[0];
if (args.length !== 1 || !['--check', '--run', '--report'].includes(mode)) { console.error('Use exactly one of --check, --run, --report'); process.exit(2); }
const env = process.env;
const cfg = experimentSettings(env);
const say = (...a) => console.log(new Date().toISOString(), ...a);
const readJson = (p, fb) => { try { return JSON.parse(readFileSync(p, 'utf8')); } catch { return fb; } };
const today = () => new Date().toISOString().slice(0, 10);

function gates() {
  const problems = [];
  if (!env.AERODATABOX_API_KEY) problems.push('AERODATABOX_API_KEY is not set in this runtime (Replit Secrets)');
  // Dec 27: either marketplace works; the owner names the one the key came from. An unset
  // provider is still refused, so a RapidAPI key is never sent to api.market by default.
  if (!['rapidapi', 'apimarket'].includes(env.AERODATABOX_PROVIDER ?? '')) problems.push('AERODATABOX_PROVIDER must be "rapidapi" or "apimarket" (the marketplace your key came from)');
  if (env.PILOT_LIVE_PAID_AUTHORIZED !== 'YES') problems.push('Hamza\'s paid-call lock PILOT_LIVE_PAID_AUTHORIZED is not YES');
  if (env.PILOT_ADB_ORIGINAL_RETENTION_AUTHORIZED !== 'YES') problems.push('Hamza\'s retention lock PILOT_ADB_ORIGINAL_RETENTION_AUTHORIZED is not YES');
  if ((env.LIVE_STORE || 'fs') !== 'fs') problems.push('LIVE_STORE must be unset (the paid feed refuses Object Storage as its working store)');
  if (env.ALERT_EMAIL_MODE === 'send') problems.push('ALERT_EMAIL_MODE=send would email advisors; leave it unset for the shadow experiment');
  return problems;
}

if (mode === '--check') {
  const est = estimateUnits(cfg);
  const spent = unitsSpent(cfg.dataDir);
  const storage = storageFacts(cfg.dataDir);
  const inDeployment = Boolean(env.REPLIT_DEPLOYMENT);
  let backup = { mode: cfg.backup };
  if (cfg.backup === 'replit') {
    let c = null;
    try { c = await objectStorageClient(); const audit = await auditBackupSnapshot(cfg.dataDir,c); backup = { mode: 'replit', prefix: c.prefix, prefixFromEnv: Boolean(env.LIVE_OBJECT_PREFIX), bucketId: await defaultBucketId(), reachable: true, filesBackedUp: audit.remoteObjects, audit }; }
    catch (e) { backup = { mode: 'replit', prefix: c?.prefix ?? null, reachable: false, error: e.message }; }
  }
  let commit = null; try { commit = execFileSync('git', ['rev-parse', '--short', 'HEAD'], { cwd: ROOT, encoding: 'utf8' }).trim(); } catch { /* not a checkout */ }
  const overdue = storage.exists ? planRetention(cfg.dataDir, { days: cfg.retentionDays, extended: cfg.extendedCaching }) : [];
  const problems = gates();
  problems.push(...capacityPreflight(cfg,{inDeployment}));
  let model=null;
  try{
    const bundle=loadModel(),binding=officialShadowBinding(bundle);
    model={scored:'models/combined/v3',identity:loadedModelIdentity(bundle),binding,qualifiedLivePrediction:false,
      faaPlanStatus:'POSTED_BY_CUTOFF_WHEN_FAA_LIST_TIMES_KNOWN',inboundParity:'PARTIAL_SOURCE_QUALIFIED_FIELDS_ONLY',
      inboundOriginFaa:'LIVE_AT_INBOUND_CUTOFF',unknownInputPolicy:LIVE_UNKNOWN_INPUT_POLICY};
    bindExperimentModel(readExperimentState(cfg),binding,{existing:existsSync(join(cfg.dataDir,'experiment','state.json'))});
  }catch(e){problems.push(e.message);}
  if (cfg.backup === 'replit' && !backup.reachable) problems.push('Object Storage backup is on but not reachable: ' + backup.error);
  if (existsSync(join(cfg.dataDir,'.pilot-experiment-supervisor.lock'))) problems.push('Existing supervisor lock: stop and verify the runtime before any owner recovery');
  if (backup.filesBackedUp > 0 && !existsSync(join(cfg.dataDir,'scores')) && !existsSync(join(cfg.dataDir,'ledger'))) problems.push('Remote backup exists without local scores or ledger: restore requires owner reconciliation before paid resume');
  if (deadLease(cfg.dataDir)) problems.push('A feed lock from a process that no longer runs is in the data folder (set LIVE_CLEAR_DEAD_PID_LEASE=YES to let the supervisor clear it)');
  const report = {
    pilotCommit: commit,
    model,
    secrets: { keySet: Boolean(env.AERODATABOX_API_KEY), provider: env.AERODATABOX_PROVIDER || 'apimarket (default)', advisorTokenSet: (env.ADVISOR_TOKEN || '').length >= 24,
      paidLock: env.PILOT_LIVE_PAID_AUTHORIZED === 'YES', retentionLock: env.PILOT_ADB_ORIGINAL_RETENTION_AUTHORIZED === 'YES', emailMode: env.ALERT_EMAIL_MODE || 'shadow' },
    flights: { airports: cfg.airports, perAirportPerDay: cfg.perAirportPerDay, perDay: est.flightsPerDay, days: cfg.days, total: est.flightsPerDay * cfg.days },
    budget: { expectedUnitsPerDay: est.perDay, expectedUnitsTotal: est.total, dailyCap: cfg.dailyUnitCap, experimentCap: cfg.experimentUnitCap,
      spentToday: spent.byDay[today()] ?? 0, spentAllTime: spent.total, planNote: 'RapidAPI Ultra is 50,000 units a month; check units left on the RapidAPI dashboard, since other apps may share the key' },
    storage: { ...storage, inReplitDeployment: inDeployment, backup },
    retention: { keepAeroDataBoxDays: cfg.retentionDays, overdueForDeletion: overdue.length, rule: 'AeroDataBox terms 5.5: Contents at most 7 days; computed scores and summaries may be kept (5.6)' },
    ready: problems.length === 0, problems,
  };
  console.log(JSON.stringify(report, null, 2));
  process.exit(problems.length ? 1 : 0);
}

if (mode === '--report') {
  // Read the exact bytes of the frozen chain once. Never trust a cached grade
  // summary or report a mismatched grade as an independently observed outcome.
  try {
    const result=await readExperimentEvidence(fsStore(cfg.dataDir),{at:Date.now()});
    console.log(JSON.stringify(result,null,2));
  } catch(e) {
    console.error('EXPERIMENT_REPORT_REFUSED:',e.message);
    process.exit(2);
  }
  process.exit(0);
}

// ---- --run
const problems = [...gates(),...capacityPreflight(cfg,{inDeployment:Boolean(env.REPLIT_DEPLOYMENT)})];
if (problems.length) { console.error('EXPERIMENT_NOT_READY:\n- ' + problems.join('\n- ')); process.exit(2); }
mkdirSync(cfg.dataDir, { recursive: true, mode: 0o700 });
const releaseLock = acquireSupervisorLock(cfg.dataDir);
process.once('exit', () => releaseLock());
// Dec 27: in a Replit deployment an exit makes Replit restart the process every second, and the
// restart then trips a different refusal. Hold instead: log the reason once, make no paid call,
// stay up until someone fixes the cause and republishes. Outside a deployment, exit as before.
async function holdOrExit(message) {
  console.error(message);
  if (!env.REPLIT_DEPLOYMENT) process.exit(2);
  console.error('EXPERIMENT_HOLD: no paid calls; holding until the cause is fixed and the deployment is republished');
  setInterval(() => console.error('EXPERIMENT_HOLD (still holding):', message), 3_600_000);
  for (const sig of ['SIGTERM', 'SIGINT']) process.on(sig, () => process.exit(0));
  await new Promise(() => {});
}
let backup = null;
if (cfg.backup === 'replit') {
  backup = await objectStorageClient();
  // Dec 27: say exactly where this process reads and writes, before any restore.
  say('backup target:', JSON.stringify({ prefix: backup.prefix, prefixFromEnv: Boolean(env.LIVE_OBJECT_PREFIX), bucketId: await defaultBucketId(), dataDir: cfg.dataDir, dataDirFromEnv: Boolean(env.LIVE_DATA_DIR) }));
  const r = await restoreIfEmpty(cfg.dataDir, backup);
  say('backup restore:', JSON.stringify({ ...r, prefix: backup.prefix }));
  if (r.reviewRequired) await holdOrExit(`EXPERIMENT_RESTORE_REVIEW_REQUIRED: restored ${r.restored} objects from backup prefix ${backup.prefix}; reconcile provider spend, snapshot and retention before paid resume, or start a new run with a new LIVE_OBJECT_PREFIX`);
  try{say('backup integrity:',JSON.stringify(await auditBackupSnapshot(cfg.dataDir,backup)));}
  catch(e){await holdOrExit('EXPERIMENT_BACKUP_AUDIT_REFUSED: '+e.message);}
}
// Enforce provider-content retention before the first paid sample/score,
// rather than discovering an overdue/invalid original after acquiring data.
try { applyRetention(cfg.dataDir,{days:cfg.retentionDays,extended:cfg.extendedCaching}); }
catch(e){ console.error('EXPERIMENT_RETENTION_PREFLIGHT_REFUSED:',e.message); process.exit(2); }
let stopping = false;
for (const sig of ['SIGTERM', 'SIGINT']) process.on(sig, () => { stopping = true; say('stop requested; finishing the current step'); });

const statePath = join(cfg.dataDir, 'experiment', 'state.json');
mkdirSync(dirname(statePath), { recursive: true, mode: 0o700 });
const modelBinding=officialShadowBinding(loadModel());
const state=bindExperimentModel(readExperimentState(cfg),modelBinding,{existing:existsSync(statePath)});
const save = () => {
  writeFileSync(statePath+'.part',JSON.stringify(state,null,1)+'\n',{mode:0o600});
  renameSync(statePath+'.part',statePath);
};
save();
const watchPath = join(cfg.dataDir, 'experiment', 'watchlist.json');
const SAMPLE_AIRPORT_LOOKUPS = 30;
// Departures the boards sent vs legs the picker could read, for the last sample.
let lastSampleRead = { departures: 0, legs: 0 };
// False when the watchlist holds no flight dated yesterday (UTC) or later; then the supervisor
// samples now instead of waiting out the 20 hours after an empty pick.
function watchlistHasFutureFlights(now) {
  if (!existsSync(watchPath)) return false;
  try {
    const w = JSON.parse(readFileSync(watchPath, 'utf8'));
    const today = new Date(now - 86_400_000).toISOString().slice(0, 10);
    return Array.isArray(w?.trips) && w.trips.some(t => t?.flights?.[0]?.date >= today);
  } catch { return true; } // unreadable: leave it to sampleFlights, which refuses it
}

async function sampleFlights(pickDate = null) {
  const { createAeroDataBox } = await import('../server/live/aerodatabox.mjs');
  const { fsStore, storeLedger, readJson: readStoreJson, writeJson } = await import('../server/live/store.mjs');
  const { createOriginalReceiptWriter } = await import('../server/live/source-receipt.mjs');
  const { acquirePilotFeedLease } = await import('../server/live/lease.mjs');
  const { legsFromBoard, boardResponseScopeQualified } = await import('../server/live/normalize.mjs');
  const { localDate } = await import('../server/live/util.mjs');
  const release = acquirePilotFeedLease(cfg.dataDir);
  try {
    const store = fsStore(cfg.dataDir);
    const adb = createAeroDataBox({ ledger: experimentLedger(storeLedger(store),cfg.dataDir,{startDay:state.startDay,cap:cfg.experimentUnitCap}), originalReceipt: createOriginalReceiptWriter(cfg.dataDir) });
    const bundle = loadModel();
    const now = Date.now();
    const date = pickDate ?? localDate(now + 30 * 3_600_000, 'America/Chicago');
    const added = [];
    // Board rows leave out the queried airport, so give the picker the same
    // airport facts the feed uses (cache/airports, 1 unit on a miss). Without
    // them every leg lacked an origin country and time zone, and every pick was empty.
    const io = { readJson: readStoreJson, writeJson };
    const known = {};
    let lookups = 0;
    lastSampleRead = { departures: 0, legs: 0 };
    for (const apt of cfg.airports) {
      // Dec 27: ask again if the saved record for a sample airport has no verified country, and log the answer's shape.
      known[apt] = await cachedAirport(store, adb, apt, { ...io, refreshUnverified: true,
        onFetch: (i, r) => say(`airport ${i} answer shape:`, JSON.stringify({ keys: shapeKeys(r), country: shapeKeys(r?.country) })) });
      const boards = [];
      for (const [from, to] of [['00:00', '11:59'], ['12:00', '23:59']]) {
        const r = await adb.board(apt, `${date}T${from}`, `${date}T${to}`);
        if(!boardResponseScopeQualified(r,apt))throw Error('Experiment sample board unavailable or wrong airport scope');
        boards.push([r, Date.now()]);
      }
      // Destinations the board gives no country for: look up the busiest, at most SAMPLE_AIRPORT_LOOKUPS per sample.
      const all = { departures: boards.flatMap(([r]) => r.departures) };
      for (const iata of unknownDestinations(all, known)) {
        if (lookups >= SAMPLE_AIRPORT_LOOKUPS) break;
        known[iata] = await cachedAirport(store, adb, iata, { ...io, onFetch: () => lookups++ });
      }
      say(`board ${apt} ${date}:`, JSON.stringify({ ...boardCensus(all), airportLookups: lookups }));
      const legs = boards.flatMap(([r, seenAt]) => legsFromBoard(r, { airport: apt, seenAt, known }));
      lastSampleRead.departures += all.departures.length; lastSampleRead.legs += legs.length;
      say(`board ${apt} ${date} rows:`, JSON.stringify(dropReasons(all, { airport: apt, known })));
      const picks = pickDepartures(legs, { airport: apt, date, count: cfg.perAirportPerDay, now:Date.now(),
        // Dec 27: LIVE_EXPERIMENT_DEST_SCOPE=top30 keeps flights between two of the 30 national-feed airports.
        supported: l => outOfSupport(bundle, { carrier: l.carrier, origin: l.origin, dest: l.dest }).length === 0 &&
          (cfg.destScope !== 'top30' || TOP30.includes(l.dest)) });
      added.push(...picks.map(watchlistTrip));
      say(`picked ${picks.length} of ${legs.length} legs at ${apt} for ${date}`);
    }
    let prior=null;
    if(existsSync(watchPath)) {
      try { prior=JSON.parse(readFileSync(watchPath,'utf8')); }
      catch { throw Error('EXPERIMENT_WATCHLIST_REFUSED: unreadable prior enrollment'); }
      if(!prior||!Array.isArray(prior.trips))throw Error('EXPERIMENT_WATCHLIST_REFUSED: invalid prior enrollment');
    }
    // Dec 29: drop flights that left 3+ hours ago (their scores are frozen; grading reads those), so a
    // new day and the same-day lane fit the watch list.
    const pruned = pruneDeparted(prior, now, iata => known[iata]?.tz ?? null);
    if (pruned.dropped) say(`watchlist: ${pruned.dropped} departed flights dropped`);
    const next = mergeWatchlist(pruned.kept, added, { keepAfter: now, max: WATCH_MAX });
    writeFileSync(watchPath+'.part', JSON.stringify(next, null, 1) + '\n', { mode: 0o600 });
    renameSync(watchPath+'.part',watchPath);
    return added.length;
  } finally { release(); }
}

// ---- Dec 29: same-day 2 h lane ----
// The daily pick takes flights about 30 h ahead, so its first 2 h scores come a day later. Each hour this
// lane adds flights leaving 2 h 20 min to 3 h 20 min from now at the 30 airports, so the feed scores them at
// the 2 h point (with every input real, as for any watched flight) and grades them the same day. It uses the
// boards the feed already keeps and pays only for a board half it lacks (2 units). It waits until the
// 60-day history is in (no flight scores without it) and stops for the day at 70% of the daily unit cap,
// so the daily lane keeps its room.
const WATCH_MAX = 400;
const SAMEDAY_PER_HOUR = Math.max(0, Math.min(30, Math.floor(Number(env.LIVE_SAMEDAY_PER_HOUR ?? 10)) || 0));
const SAMEDAY_LEAD = [140, 200];
// Dec 30 (Karim: always keep units left): the lane pauses once the run's units left under its own total
// cap fall to LIVE_SAMEDAY_STOP_UNITS_LEFT (default 2000), so the watched flights keep the rest.
const SAMEDAY_STOP_UNITS_LEFT = Math.max(0, Math.floor(Number(env.LIVE_SAMEDAY_STOP_UNITS_LEFT ?? 2000)) || 0);
const SAMEDAY_BOARD_MAX_AGE = 30 * 60_000; // minutes before departure
function historyReady(now) {
  const days = Math.floor(Number(env.LIVE_NATIONAL_BACKFILL_DAYS || 0));
  if (!(days >= 10)) return false;
  const day = new Date(now - (days - 3) * 86_400_000).toISOString().slice(0, 10);
  try { return readdirSync(join(cfg.dataDir, 'boards', day)).filter(f => f.endsWith('.json')).length >= 50; }
  catch { return false; }
}
async function sameDayPick() {
  const { createAeroDataBox } = await import('../server/live/aerodatabox.mjs');
  const { fsStore, storeLedger, readJson: readStoreJson, writeJson } = await import('../server/live/store.mjs');
  const { createOriginalReceiptWriter } = await import('../server/live/source-receipt.mjs');
  const { acquirePilotFeedLease } = await import('../server/live/lease.mjs');
  const { legsFromBoard, boardResponseScopeQualified } = await import('../server/live/normalize.mjs');
  const { localDate, localMinutes, addDays } = await import('../server/live/util.mjs');
  const release = acquirePilotFeedLease(cfg.dataDir);
  try {
    const store = fsStore(cfg.dataDir);
    const adb = createAeroDataBox({ ledger: experimentLedger(storeLedger(store),cfg.dataDir,{startDay:state.startDay,cap:cfg.experimentUnitCap}), originalReceipt: createOriginalReceiptWriter(cfg.dataDir) });
    const bundle = loadModel();
    const now = Date.now();
    const io = { readJson: readStoreJson, writeJson };
    let prior = null;
    if (existsSync(watchPath)) prior = JSON.parse(readFileSync(watchPath, 'utf8'));
    const enrolled = new Set((prior?.trips ?? []).map(t => t.id));
    const known = {};
    const airports = [...cfg.airports];
    const start = (state.sameDayRound ?? 0) % airports.length;
    const added = [];
    let boardCalls = 0;
    const selectionCensus=[];
    let k = 0;
    for (; k < airports.length && added.length < SAMEDAY_PER_HOUR; k++) {
      const apt = airports[(start + k) % airports.length];
      known[apt] = await cachedAirport(store, adb, apt, io);
      const tz = known[apt]?.tz; if (!tz) continue;
      const legs = [];
      const halves = new Set(SAMEDAY_LEAD.map(m => now + m * 60_000).map(t => `${localDate(t, tz)}|${localMinutes(t, tz) < 720 ? 0 : 1}`));
      for (const dh of halves) {
        const [date, half] = dh.split('|');
        // the feed's own board first, then this lane's copy (kept apart, so the feed's board receipts
        // and stamps stay its own), then a paid pull. Dec 29: a copy counts only when it is at most
        // SAMEDAY_BOARD_MAX_AGE old, because AeroDataBox names a flight's plane only close to departure
        const fresh = (r, source) => sameDayCachedBoardFresh(r,{airport:apt,date,half:Number(half),
          now,maxAgeMs:SAMEDAY_BOARD_MAX_AGE,source});
        const feedRec = await readStoreJson(store, `boards/${date}/${apt}-${half}.json`);
        // An invalid or future-dated feed original must not silently fall
        // through to another cache or an extra paid board purchase.
        if (fresh(feedRec,'feed')) { legs.push(...feedRec.legs); continue; }
        const rec = await readStoreJson(store, `sameday/boards/${date}/${apt}-${half}.json`);
        if (fresh(rec,'sameday')) { legs.push(...rec.legs); continue; }
        const [from, to] = half === '0' ? ['00:00', '11:59'] : ['12:00', '23:59'];
        const r = await adb.board(apt, `${date}T${from}`, `${date}T${to}`); boardCalls++;
        if (!boardResponseScopeQualified(r, apt)) continue;
        const got = legsFromBoard(r, { airport: apt, seenAt: Date.now(), known });
        await writeJson(store, `sameday/boards/${date}/${apt}-${half}.json`, { airport: apt, date, half: Number(half), pulledAt: Date.now(), legs: got });
        legs.push(...got);
      }
      const dates = [...new Set([...halves].map(h => h.split('|')[0]))];
      // Dec 29: only flights whose plane is already named. The 2 h model reads the plane's day (inbound
      // leg, turn time, plane facts); AeroDataBox names the plane for about 5-20% of flights 3 h out, and a
      // flight without it can only end as incomplete, never as a real 2 h score
      const pickAt = sameDayPickTime(now, legs);
      // Dec 29: yesterday's boards at this airport (from the national feed, no extra units) show where a
      // named plane spent the night; LIVE_SAMEDAY_PLANE_AT_ORIGIN=0 turns the check off
      let planeRows = null;
      if (env.LIVE_SAMEDAY_PLANE_AT_ORIGIN !== '0') {
        planeRows = [...legs];
        for (const date of dates) for (const half of [0, 1]) {
          const y = await readStoreJson(store, `boards/${addDays(date, -1)}/${apt}-${half}.json`);
          if (Array.isArray(y?.legs)) planeRows.push(...y.legs);
        }
      }
      const {pick,census}=sameDaySelection(legs,{airport:apt,dates,now:pickAt,
        minLeadMinutes:SAMEDAY_LEAD[0],maxLeadMinutes:SAMEDAY_LEAD[1],
        supported:l=>outOfSupport(bundle,{carrier:l.carrier,origin:l.origin,dest:l.dest}).length===0&&
          (cfg.destScope!=='top30'||TOP30.includes(l.dest)),enrolled,added,planeRows});
      selectionCensus.push({airport:apt,...census});
      if(pick)added.push(pick);
    }
    // next hour starts after the last airport looked at, so every airport takes its turn
    state.sameDayRound = (start + k) % airports.length;
    const pruned = pruneDeparted(prior, now, iata => known[iata]?.tz ?? null);
    const next = mergeWatchlist(pruned.kept, added, { keepAfter: now, max: WATCH_MAX });
    writeFileSync(watchPath+'.part', JSON.stringify(next, null, 1) + '\n', { mode: 0o600 });
    renameSync(watchPath+'.part',watchPath);
    // Aggregate counts only; repeated airport/hour observations are not unique flights.
    say('same-day selection census:',JSON.stringify({schema:'travnr-sameday-selection-census-v1',airportWindows:selectionCensus,selected:added.length,boardCalls,allScheduledCoverageVerified:false}));
    say(`same-day lane: ${added.length} flights leaving in 2-3 h added (${added.map(t => `${t.flights[0].carrier}${t.flights[0].flightNumber} ${t.flights[0].origin} ${t.flights[0].departureLocal}`).join(', ') || 'none'}); ${boardCalls} board calls; ${pruned.dropped} departed dropped; ${next.trips.length} watched`);
    return added.length;
  } finally { release(); }
}

// Dec 28: the feed cycle ran out of JavaScript heap on Dec 27 at Node's default limit. Give the cycle
// up to 75% of the machine's memory (the container limit where Node can read it), and never less
// than the default. LIVE_FEED_HEAP_MB sets it by hand.
function feedHeapArgs() {
  const mb = 1024 * 1024;
  const def = Math.floor(getHeapStatistics().heap_size_limit / mb);
  const limit = Math.min(totalmem(), typeof process.constrainedMemory === 'function' && process.constrainedMemory() > 0 ? process.constrainedMemory() : Infinity);
  const want = env.LIVE_FEED_HEAP_MB ? Math.floor(Number(env.LIVE_FEED_HEAP_MB)) : Math.floor(limit / mb * 0.75);
  return Number.isSafeInteger(want) && want > def ? [`--max-old-space-size=${want}`] : [];
}

function runFeedCycle() {
  return new Promise(res => {
    const child = spawn(process.execPath, [...feedHeapArgs(), join(ROOT, 'scripts', 'live-feed.mjs')], {
      cwd: ROOT, env: { ...env, LIVE_WATCHLIST: watchPath, LIVE_DATA_DIR: cfg.dataDir, LIVE_EXPERIMENT_START_DAY:state.startDay, AERODATABOX_EXPERIMENT_UNIT_CAP:String(cfg.experimentUnitCap),LIVE_EXPERIMENT_MODEL_POLICY:modelBinding.policy,LIVE_EXPERIMENT_MODEL_SHA256:modelBinding.artifactSetSha256 }, stdio: ['ignore', 'inherit', 'pipe'] });
    let stderr = '';
    child.stderr.on('data', d => { stderr += d; process.stderr.write(d); });
    child.on('error',e=>res({exitCode:1,stderr:e.message}));
    child.on('close', code => res({ exitCode: code ?? 1, stderr }));
  });
}

say('feed memory:', JSON.stringify({ machineMB: Math.floor(totalmem() / 1048576), containerMB: typeof process.constrainedMemory === 'function' ? Math.floor(process.constrainedMemory() / 1048576) : null, defaultHeapMB: Math.floor(getHeapStatistics().heap_size_limit / 1048576), feedArgs: feedHeapArgs() }));
let pauseUntil = 0;
while (!stopping) {
  const now = Date.now();
  if (now >= state.endsAt) { say('experiment window over'); state.finishedAt = now; state.stopReason = 'time'; break; }
  const spent = unitsSpent(cfg.dataDir, state.startDay);
  if (spent.total >= cfg.experimentUnitCap) { say(`experiment unit cap reached (${spent.total})`); state.stopReason = 'experiment cap'; break; }
  if (now >= pauseUntil && (spent.byDay[today()] ?? 0) < cfg.dailyUnitCap) {
    try {
      // Before Dec 27 an empty pick still counted as the day's sample, so the
      // supervisor waited 20 hours with nothing to watch. Now an empty pick
      // retries in 30 minutes, at most 6 empty tries per UTC day.
      const retry = state.sampleRetry && Number.isSafeInteger(state.sampleRetry.nextAt) ? state.sampleRetry : null;
      // Dec 29: pick each day once, as soon as the Chicago date 30 h ahead changes (00:00 UTC), so every
      // day's flights, morning ones included, get all three horizons. A 20-hour gap drifted later each day.
      const { localDate: ld } = await import('../server/live/util.mjs');
      const target = ld(now + 30 * 3_600_000, 'America/Chicago');
      const due = Array.isArray(state.sampledDates) ? !state.sampledDates.includes(target)
        : (now - state.lastSampleAt > 20 * 3_600_000 || !watchlistHasFutureFlights(now));
      if (due && now >= (retry?.nextAt ?? 0)) {
        const n = await sampleFlights(target);
        if (n > 0) { state.lastSampleAt = now; delete state.sampleRetry; state.sampledDates = [...(state.sampledDates ?? []), target].slice(-14); say(`watchlist: ${n} new flights`); }
        else if (lastSampleRead.departures > 0 && lastSampleRead.legs === 0) {
          // The boards had flights but none could be read: a code or data-format problem that a
          // retry cannot fix. Stop paying for retries until the next UTC day and say so.
          state.sampleRetry = { ...nextSampleAfterEmpty(retry, now), nextAt: Date.parse(new Date(now).toISOString().slice(0, 10) + 'T00:00:00Z') + 86_400_000 };
          console.error(`EXPERIMENT_SAMPLE_UNREADABLE: boards sent ${lastSampleRead.departures} departures but the picker read 0 legs; no more sample retries until ${new Date(state.sampleRetry.nextAt).toISOString()}`);
        }
        else {
          state.sampleRetry = nextSampleAfterEmpty(retry, now);
          say(`watchlist: 0 new flights; empty try ${state.sampleRetry.tries} today, next try ${new Date(state.sampleRetry.nextAt).toISOString()}`);
        }
        save();
      }
      // Dec 29: same-day 2 h lane, once an hour (see sameDayPick)
      const laneSpent = unitsSpent(cfg.dataDir, state.startDay);
      if (SAMEDAY_PER_HOUR > 0 && now - (state.lastSameDayAt ?? 0) >= 60 * 60_000 && historyReady(now) &&
          sameDayLaneOpen({ spentToday: laneSpent.byDay[today()] ?? 0, spentTotal: laneSpent.total ?? 0,
            dailyCap: cfg.dailyUnitCap, experimentCap: cfg.experimentUnitCap, stopUnitsLeft: SAMEDAY_STOP_UNITS_LEFT })) {
        state.lastSameDayAt = now;
        try { await sameDayPick(); }
        catch (e) { say('same-day lane: skipped this hour: ' + String(e?.message ?? e).slice(0, 200)); }
        save();
      }
      if (stopping) break;
      if (Date.now() >= state.endsAt) {
        state.finishedAt = Date.now();
        state.stopReason = 'time';
        break;
      }
      const before = readJson(join(cfg.dataDir, 'status', 'last-cycle.json'), null);
      const startedAt = Date.now();
      const r = await runFeedCycle();
      const finishedAt = Date.now();
      const last = readJson(join(cfg.dataDir, 'status', 'last-cycle.json'), null);
      const receipt = verifyCycleReceipt({before,after:last,startedAt,finishedAt});
      if(receipt.ok){try{assertShadowBinding({policy:last.scoringPolicy,artifactSetSha256:last.modelArtifactSetSha256},modelBinding);}catch{receipt.ok=false;receipt.reason='MODEL_BINDING_MISMATCH';}}
      if(!receipt.ok){
        // A nominally successful child without a NEW verified cycle receipt
        // must not be counted as a successful flight-collection cycle.
        state.cycles++;
        state.results.unverified=(state.results.unverified??0)+1;
        state.lastResult={at:finishedAt,kind:'unverified',errors:[receipt.reason]};
        state.stopReason='PILOT_EXPERIMENT_CYCLE_RECEIPT_REFUSED: '+receipt.reason;
        say(state.stopReason);
        break;
      }
      const errors = receipt.errors;
      const kind = classifyCycle({ ...r, errors });
      state.cycles++; state.results[kind] = (state.results[kind] ?? 0) + 1; state.lastResult = { at: now, kind, errors: errors.slice(0, 5) };
      if(kind==='budget'&&/Experiment AeroDataBox cap/.test([r.stderr,...errors].join(' '))){
        state.stopReason='experiment cap';break;
      }
      if (kind === 'fatal') { state.stopReason = 'feed refused: ' + r.stderr.trim().split('\n').at(-1); say(state.stopReason); break; }
      if (kind === 'lease') {
        const cleared = cfg.clearDeadLease ? clearDeadLease(cfg.dataDir) : null;
        if (!cleared) { state.stopReason = 'feed lock held by a running process or by a crashed one (LIVE_CLEAR_DEAD_PID_LEASE not YES)'; say(state.stopReason); break; }
        say('cleared a feed lock left by dead process', cleared.pid);
      }
      if (kind === 'budget') { const d = new Date(); pauseUntil = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + 1); say('daily unit cap reached; paused until the next UTC day'); }
      if (kind === 'hard') { state.hardFailures++; if (state.hardFailures >= cfg.maxHardFailures) { state.stopReason = `${state.hardFailures} shared-source failures in a row`; say(state.stopReason); break; } }
      else if (kind !== 'lease') state.hardFailures = 0;
    } catch (e) {
      if(/Experiment AeroDataBox cap|LIVE_EXPERIMENT_LEDGER_REFUSED|LIVE_EXPERIMENT_BUDGET_REFUSED|EXPERIMENT_WATCHLIST_REFUSED/.test(e.message)){
        state.stopReason=e.message;break;
      }
      state.hardFailures++; state.lastResult = { at: now, kind: 'supervisor-error', errors: [e.message] }; say('supervisor step failed:', e.message);
      if (state.hardFailures >= cfg.maxHardFailures) { state.stopReason = 'supervisor errors: ' + e.message; break; }
    }
  }
  try { const r = applyRetention(cfg.dataDir, { days: cfg.retentionDays, extended: cfg.extendedCaching }); if (r.deleted || r.gradeRowsRedacted) say('retention:', JSON.stringify({ deleted: r.deleted, redacted: r.gradeRowsRedacted })); }
  catch (e) {
    say('retention failed:', e.message);state.lastRetentionError=e.message;
    state.stopReason='retention failure: no further provider cycles';stopping=true;process.exitCode=1;
  }
  save();
  if (backup&&!state.lastRetentionError) { try { const b = await backupOnce(cfg.dataDir, backup); state.lastBackup = { at: Date.now(), ...b }; save(); } catch (e) {
    say('backup failed:', e.message);state.lastBackupError=e.message;
    state.stopReason='backup failure: no further provider cycles';stopping=true;process.exitCode=1;
  } }
  if (stopping) break;
  await new Promise(r => setTimeout(r, nextWaitMs(now, Date.now(), cfg.tickMinutes)));
}
save();
// Early cap/error exits must not skip the final retention check. Never
// silently swallow a failed final backup or report successful completion.
try{applyRetention(cfg.dataDir,{days:cfg.retentionDays,extended:cfg.extendedCaching});}
catch(e){state.lastRetentionError=e.message;state.stopReason='final retention failure';process.exitCode=1;}
save();
if(backup&&!state.lastRetentionError&&!state.lastBackupError){
  try{await backupOnce(cfg.dataDir,backup);}
  catch(e){state.lastBackupError=e.message;state.stopReason='final backup failure';process.exitCode=1;save();}
}
// A terminal refusal is a failed run for the deployment supervisor.
if (state.stopReason && !['time', 'experiment cap'].includes(state.stopReason)) {
  process.exitCode = 1;
}
say('supervisor stopped:', state.stopReason ?? 'requested');
