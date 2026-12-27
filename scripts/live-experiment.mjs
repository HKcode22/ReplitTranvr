#!/usr/bin/env node
// 8-day shadow experiment for the live feed.
//   node scripts/live-experiment.mjs --check    readiness check: keys, locks, storage, backup, budget, retention, model. No paid calls.
//   node scripts/live-experiment.mjs --run      supervised run: picks flights daily, runs one feed cycle per tick, keeps the
//                                               7-day data limit, backs up, stops at the budget or time limit
//   node scripts/live-experiment.mjs --report   accuracy so far: hit rate, recall, false warnings, calibration
// The feed's own locks still apply to every paid call (PILOT_LIVE_PAID_AUTHORIZED, PILOT_ADB_ORIGINAL_RETENTION_AUTHORIZED).
import { spawn, execFileSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync, renameSync, mkdirSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { experimentSettings, estimateUnits, unitsSpent, classifyCycle, clearDeadLease, deadLease, acquireSupervisorLock,
  storageFacts, capacityPreflight, readExperimentState, experimentLedger, verifyCycleReceipt, objectStorageClient, backupOnce, auditBackupSnapshot, restoreIfEmpty } from '../server/live/experiment.mjs';
import { planRetention, applyRetention } from '../server/live/retention.mjs';
import { pickDepartures, watchlistTrip, mergeWatchlist } from '../server/live/sample.mjs';
import { conflictingFrozenHashes } from '../server/live/grading.mjs';
import { calibrationReport } from '../server/live/experiment-report.mjs';
import { MODEL_DIR,loadModel,loadedModelIdentity,officialShadowBinding,bindExperimentModel,assertShadowBinding } from '../server/live/scoring.mjs';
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
  if ((env.AERODATABOX_PROVIDER || 'apimarket') !== 'rapidapi') problems.push('AERODATABOX_PROVIDER is not "rapidapi" (your key is from RapidAPI)');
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
    try { const c = await objectStorageClient(); const audit = await auditBackupSnapshot(cfg.dataDir,c); backup = { mode: 'replit', reachable: true, filesBackedUp: audit.remoteObjects, audit }; }
    catch (e) { backup = { mode: 'replit', reachable: false, error: e.message }; }
  }
  let commit = null; try { commit = execFileSync('git', ['rev-parse', '--short', 'HEAD'], { cwd: ROOT, encoding: 'utf8' }).trim(); } catch { /* not a checkout */ }
  const overdue = storage.exists ? planRetention(cfg.dataDir, { days: cfg.retentionDays }) : [];
  const problems = gates();
  problems.push(...capacityPreflight(cfg,{inDeployment}));
  let model=null;
  try{
    const bundle=loadModel(),binding=officialShadowBinding(bundle);
    model={scored:'models/combined/v3',identity:loadedModelIdentity(bundle),binding,qualifiedLivePrediction:false,
      faaPlanStatus:'UNKNOWN_POSTING_CLOCK',inboundParity:'PARTIAL_SOURCE_QUALIFIED_FIELDS_ONLY'};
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
  const rows = [];
  const dir = join(cfg.dataDir, 'grades');
  if (existsSync(dir)) for (const f of readdirSync(dir).filter(x => x.endsWith('.jsonl')).sort())
    for (const l of readFileSync(join(dir, f), 'utf8').split('\n').filter(Boolean)) rows.push(JSON.parse(l));
  const frozen=[];
  const scoreDir=join(cfg.dataDir,'scores');
  if(existsSync(scoreDir))for(const f of readdirSync(scoreDir).filter(x=>x.endsWith('.jsonl')).sort())
    for(const l of readFileSync(join(scoreDir,f),'utf8').split('\n').filter(Boolean))frozen.push(JSON.parse(l));
  console.log(JSON.stringify({ experiment: readJson(join(cfg.dataDir, 'experiment', 'state.json'), null),
    summary: readJson(join(cfg.dataDir, 'grades', 'summary.json'), null), calibration: calibrationReport(rows,{quarantinedFrozenHashes:conflictingFrozenHashes(frozen)}) }, null, 2));
  process.exit(0);
}

// ---- --run
const problems = [...gates(),...capacityPreflight(cfg,{inDeployment:Boolean(env.REPLIT_DEPLOYMENT)})];
if (problems.length) { console.error('EXPERIMENT_NOT_READY:\n- ' + problems.join('\n- ')); process.exit(2); }
mkdirSync(cfg.dataDir, { recursive: true, mode: 0o700 });
const releaseLock = acquireSupervisorLock(cfg.dataDir);
process.once('exit', () => releaseLock());
let backup = null;
if (cfg.backup === 'replit') {
  backup = await objectStorageClient();
  const r = await restoreIfEmpty(cfg.dataDir, backup);
  say('backup restore:', JSON.stringify(r));
  if (r.reviewRequired) { console.error('EXPERIMENT_RESTORE_REVIEW_REQUIRED: reconcile provider spend, snapshot and retention before paid resume'); process.exit(2); }
  try{say('backup integrity:',JSON.stringify(await auditBackupSnapshot(cfg.dataDir,backup)));}
  catch(e){console.error('EXPERIMENT_BACKUP_AUDIT_REFUSED:',e.message);process.exit(2);}
}
// Enforce provider-content retention before the first paid sample/score,
// rather than discovering an overdue/invalid original after acquiring data.
try { applyRetention(cfg.dataDir,{days:cfg.retentionDays}); }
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

async function sampleFlights() {
  const { createAeroDataBox } = await import('../server/live/aerodatabox.mjs');
  const { fsStore, storeLedger } = await import('../server/live/store.mjs');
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
    const date = localDate(now + 30 * 3_600_000, 'America/Chicago');
    const added = [];
    for (const apt of cfg.airports) {
      const legs = [];
      for (const [from, to] of [['00:00', '11:59'], ['12:00', '23:59']]) {
        const r = await adb.board(apt, `${date}T${from}`, `${date}T${to}`);
        if(!boardResponseScopeQualified(r,apt))throw Error('Experiment sample board unavailable or wrong airport scope');
        legs.push(...legsFromBoard(r, { airport: apt, seenAt: Date.now() }));
      }
      const picks = pickDepartures(legs, { airport: apt, date, count: cfg.perAirportPerDay, now:Date.now(),
        supported: l => outOfSupport(bundle, { carrier: l.carrier, origin: l.origin, dest: l.dest }).length === 0 });
      added.push(...picks.map(watchlistTrip));
      say(`picked ${picks.length} of ${legs.length} legs at ${apt} for ${date}`);
    }
    let prior=null;
    if(existsSync(watchPath)) {
      try { prior=JSON.parse(readFileSync(watchPath,'utf8')); }
      catch { throw Error('EXPERIMENT_WATCHLIST_REFUSED: unreadable prior enrollment'); }
      if(!prior||!Array.isArray(prior.trips))throw Error('EXPERIMENT_WATCHLIST_REFUSED: invalid prior enrollment');
    }
    const next = mergeWatchlist(prior, added, { keepAfter: now });
    writeFileSync(watchPath+'.part', JSON.stringify(next, null, 1) + '\n', { mode: 0o600 });
    renameSync(watchPath+'.part',watchPath);
    return added.length;
  } finally { release(); }
}

function runFeedCycle() {
  return new Promise(res => {
    const child = spawn(process.execPath, [join(ROOT, 'scripts', 'live-feed.mjs')], {
      cwd: ROOT, env: { ...env, LIVE_WATCHLIST: watchPath, LIVE_DATA_DIR: cfg.dataDir, LIVE_EXPERIMENT_START_DAY:state.startDay, AERODATABOX_EXPERIMENT_UNIT_CAP:String(cfg.experimentUnitCap),LIVE_EXPERIMENT_MODEL_POLICY:modelBinding.policy,LIVE_EXPERIMENT_MODEL_SHA256:modelBinding.artifactSetSha256 }, stdio: ['ignore', 'inherit', 'pipe'] });
    let stderr = '';
    child.stderr.on('data', d => { stderr += d; process.stderr.write(d); });
    child.on('error',e=>res({exitCode:1,stderr:e.message}));
    child.on('close', code => res({ exitCode: code ?? 1, stderr }));
  });
}

let pauseUntil = 0;
while (!stopping) {
  const now = Date.now();
  if (now >= state.endsAt) { say('experiment window over'); state.finishedAt = now; state.stopReason = 'time'; break; }
  const spent = unitsSpent(cfg.dataDir, state.startDay);
  if (spent.total >= cfg.experimentUnitCap) { say(`experiment unit cap reached (${spent.total})`); state.stopReason = 'experiment cap'; break; }
  if (now >= pauseUntil && (spent.byDay[today()] ?? 0) < cfg.dailyUnitCap) {
    try {
      if (now - state.lastSampleAt > 20 * 3_600_000) { const n = await sampleFlights(); state.lastSampleAt = now; say(`watchlist: ${n} new flights`); }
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
  try { const r = applyRetention(cfg.dataDir, { days: cfg.retentionDays }); if (r.deleted || r.gradeRowsRedacted) say('retention:', JSON.stringify({ deleted: r.deleted, redacted: r.gradeRowsRedacted })); }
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
  await new Promise(r => setTimeout(r, cfg.tickMinutes * 60_000));
}
save();
// Early cap/error exits must not skip the final retention check. Never
// silently swallow a failed final backup or report successful completion.
try{applyRetention(cfg.dataDir,{days:cfg.retentionDays});}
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
