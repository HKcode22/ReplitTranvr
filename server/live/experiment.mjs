// The 8-day shadow experiment around the live feed: one supervisor that picks the flights, runs one feed cycle at a
// time (scripts/live-feed.mjs, unchanged, with all of its locks), keeps AeroDataBox data inside the 7-day caching
// terms, backs up what may be kept to Replit Object Storage, and stops on a budget or time limit.
import { TOP30 } from './national.mjs';
import { readdirSync, readFileSync, existsSync, openSync, writeSync, closeSync, unlinkSync, mkdirSync, lstatSync, statfsSync, writeFileSync, renameSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { randomUUID, createHash } from 'node:crypto';
import { BudgetExceeded } from './aerodatabox.mjs';

export const EXPERIMENT_DEFAULTS = {
  days: 8, tickMinutes: 10, airports: ['STL', 'ORD'], perAirportPerDay: 10, experimentUnitCap: 10_000,
  maxHardFailures: 6, retentionDays: 6,
};

export function experimentSettings(env = process.env) {
  const num = (k, d) => { const v = env[k]; if (v === undefined || v === '') return d; const n = Number(v); if (!Number.isFinite(n) || n < 0) throw Error(`${k} must be a non-negative number`); return n; };
  // Dec 27: LIVE_EXPERIMENT_AIRPORTS=TOP30 picks from the 30 national-feed airports.
  const airports = (env.LIVE_EXPERIMENT_AIRPORTS === 'TOP30' ? [...TOP30] : env.LIVE_EXPERIMENT_AIRPORTS ? env.LIVE_EXPERIMENT_AIRPORTS.split(',') : EXPERIMENT_DEFAULTS.airports).map(s => s.trim().toUpperCase()).filter(Boolean);
  if (!airports.every(a => /^[A-Z]{3}$/.test(a))) throw Error('LIVE_EXPERIMENT_AIRPORTS must be 3-letter airport codes');
  const retentionDays=num('LIVE_RETENTION_DAYS', EXPERIMENT_DEFAULTS.retentionDays);
  const extendedCaching=(env.AERODATABOX_CACHING??'')==='extended';
  if(!Number.isSafeInteger(retentionDays)||retentionDays<1||retentionDays>(extendedCaching?400:6))
    throw Error('LIVE_RETENTION_DAYS must be an integer in 1..'+(extendedCaching?400:6));
  return {
    days: num('LIVE_EXPERIMENT_DAYS', EXPERIMENT_DEFAULTS.days),
    tickMinutes: num('LIVE_EXPERIMENT_TICK_MINUTES', EXPERIMENT_DEFAULTS.tickMinutes),
    airports, perAirportPerDay: num('LIVE_EXPERIMENT_FLIGHTS_PER_AIRPORT', EXPERIMENT_DEFAULTS.perAirportPerDay),
    experimentUnitCap: num('AERODATABOX_EXPERIMENT_UNIT_CAP', EXPERIMENT_DEFAULTS.experimentUnitCap),
    dailyUnitCap: num('AERODATABOX_DAILY_UNIT_CAP', 1200),
    maxHardFailures: num('LIVE_MAX_HARD_FAILED_CYCLES', EXPERIMENT_DEFAULTS.maxHardFailures),
    retentionDays, extendedCaching,
    nationalFeed: env.LIVE_NATIONAL_FEED === 'on', horizonsOnly: env.LIVE_SCORE_ONLY_AT_HORIZONS === 'on',
    destScope: env.LIVE_EXPERIMENT_DEST_SCOPE === 'top30' ? 'top30' : 'any',
    backup: env.LIVE_BACKUP === 'replit' ? 'replit' : 'none',
    clearDeadLease: env.LIVE_CLEAR_DEAD_PID_LEASE === 'YES',
    dataDir: resolve(env.LIVE_DATA_DIR || 'pilot-private/live'),
  };
}

/**
 * Units one experiment day is expected to use, from the feed's own call pattern (counted as 2 units per board,
 * flight, plane or aircraft call and 6 per history call): per watched flight about 8 (plane today) + 2 (plane last
 * night) + 6 (flight history) + 20 (up to 10 aircraft looked up) + 12 (destination boards); per watched airport about
 * 48 (origin boards through the day) + 4 (picking tomorrow's flights). The real figure is in the ledger after day 1.
 */
export function estimateUnits({ airports, perAirportPerDay, days, nationalFeed = false, horizonsOnly = false }) {
  const flights = airports.length * perAirportPerDay;
  // Dec 27: scoring only at 24/6/2 h is about 38 units a flight (3 x flight status and plane legs,
  // 18 for the 29-day history in 14-day pieces, up to 8 for the inbound origin's board, 2 at grading);
  // the national feed adds about 240 a day.
  const perDay = flights * (horizonsOnly ? 38 : 48) + airports.length * 52 + (nationalFeed ? 240 : 0);
  return { flightsPerDay: flights, perDay, total: Math.ceil(perDay * days) };
}

/** Same planned-cap and deployment backup checks for --check and --run.
 * Never substitutes for the provider reservation ledger or owner permissions.
 */
export function capacityPreflight(cfg,{inDeployment=false}={}){
 const est=estimateUnits(cfg),problems=[];
 for(const [name,value] of [['experiment days',cfg.days],['tick minutes',cfg.tickMinutes],
   ['flights per airport',cfg.perAirportPerDay],['max hard failures',cfg.maxHardFailures]])
  if(!Number.isSafeInteger(value)||value<1)problems.push(name+' must be a positive whole number');
 if(!cfg.airports.length||new Set(cfg.airports).size!==cfg.airports.length)
  problems.push('experiment airports must be nonempty and unique');
 if(!Number.isSafeInteger(est.total)||est.flightsPerDay>200)problems.push('experiment plan exceeds supported watchlist/count bounds');
 for(const [name,value] of [['daily unit cap',cfg.dailyUnitCap],['experiment unit cap',cfg.experimentUnitCap]]){
  if(!Number.isSafeInteger(value)||value<1)problems.push(name+' must be a positive whole unit limit');
 }
 if(est.perDay>cfg.dailyUnitCap)problems.push('Expected '+est.perDay+' units/day exceeds daily cap '+cfg.dailyUnitCap);
 if(est.total>cfg.experimentUnitCap)problems.push('Expected '+est.total+' experiment units exceeds cap '+cfg.experimentUnitCap);
 if(cfg.backup!=='replit')problems.push('8-day paid experiment requires configured Object Storage backup, including workspace shell');
 return problems;
}

/** Units spent per the feed's ledger (ledger/units-YYYY-MM-DD.json), from a UTC day on. */
/** Dec 28: wait so cycles START every tick, not tick after each cycle ends. A score is frozen only
 * within 15 minutes before each horizon (dueHorizon), so a 9-minute cycle plus a fixed 10-minute wait
 * (19 minutes between looks) let about one flight in four pass a horizon unscored. Never under 30 s. */
export function nextWaitMs(startedAt, now, tickMinutes) {
  return Math.max(30_000, tickMinutes * 60_000 - Math.max(0, now - startedAt));
}

/** Dec 30 (Karim: always keep units left): the same-day 2 h lane runs only while today's units are under
 * 70% of the daily cap and more than stopUnitsLeft units remain under the run's total cap, so the
 * watched flights keep what is left. */
/**
 * Fail closed on future or cross-airport cached same-day provider boards.
 * Feed caches must retain the feed's positive source-scope qualifications;
 * the separate same-day cache is written only after its own scope check.
 * Never silently replace an invalid retained snapshot with a paid call.
 */
export function sameDayCachedBoardFresh(record,{airport,date,half,now,maxAgeMs=30*60_000,source}={}){
 if(record===null||record===undefined)return false;
 const validDate=typeof date==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(date)&&
   Number.isFinite(Date.parse(date+'T00:00:00Z'))&&
   new Date(Date.parse(date+'T00:00:00Z')).toISOString().slice(0,10)===date;
 if(!validDate||typeof airport!=='string'||!/^[A-Z]{3}$/.test(airport)||
   ![0,1].includes(half)||!['feed','sameday'].includes(source)||
   !Number.isSafeInteger(now)||now<0||
   !Number.isSafeInteger(maxAgeMs)||maxAgeMs<0)
   throw Error('SAME_DAY_BOARD_SOURCE_HOLD: invalid request scope or evaluation clock');
 if(!record||typeof record!=='object'||Array.isArray(record)||
   record.airport!==airport||record.date!==date||record.half!==half||
   !Number.isSafeInteger(record.pulledAt)||record.pulledAt<0||record.pulledAt>now||
   !Array.isArray(record.legs)||
   record.responseShapeQualified===false||record.responseAirportScopeQualified===false||
   (source==='feed'&&(record.responseShapeQualified!==true||
                       record.responseAirportScopeQualified!==true)))
   throw Error('SAME_DAY_BOARD_SOURCE_HOLD: cache timestamp, airport, date, half or source scope');
 // A past wrapper may contain a future movement. It cannot be interpreted
 // as an original observation at this source timestamp, even if the wrapper
 // is too old to reuse. An invalid receipt requires operator reconciliation.
 if(record.legs.some(l=>!l||typeof l!=='object'||
    !Number.isSafeInteger(l.seenAt)||l.seenAt<0||l.seenAt>record.pulledAt))
   throw Error('SAME_DAY_BOARD_SOURCE_HOLD: future or invalid leg receipt');
 return record.legs.length>0&&now-record.pulledAt<=maxAgeMs;
}

export function sameDayLaneOpen({ spentToday, spentTotal, dailyCap, experimentCap, stopUnitsLeft = 2000 }) {
  if (![spentToday, spentTotal, dailyCap, experimentCap, stopUnitsLeft].every(Number.isFinite)) return false;
  return spentToday < 0.7 * dailyCap && experimentCap - spentTotal > stopUnitsLeft;
}
export function unitsSpent(dataDir, sinceDay = '0000-00-00') {
  const dir = join(dataDir, 'ledger');
  if (!existsSync(dir)) return { total: 0, byDay: {} };
  const byDay = {};
  for (const f of readdirSync(dir)) {
    const m = /^units-(\d{4}-\d{2}-\d{2})\.json$/.exec(f);
    if (!m || m[1] < sinceDay) continue;
    // Corrupt or non-integer cost evidence is UNKNOWN, not zero spending.
    // Refuse further supervised paid cycles until ledger readback is repaired.
    let rec;
    try { rec=JSON.parse(readFileSync(join(dir,f),'utf8')); }
    catch { throw Error('LIVE_EXPERIMENT_LEDGER_REFUSED: invalid JSON '+f); }
    if(!rec||!Number.isSafeInteger(rec.units)||rec.units<0)
      throw Error('LIVE_EXPERIMENT_LEDGER_REFUSED: invalid unit count '+f);
    byDay[m[1]]=rec.units;
  }
  const total=Object.values(byDay).reduce((s,x)=>s+x,0);
  if(!Number.isSafeInteger(total))throw Error('LIVE_EXPERIMENT_LEDGER_REFUSED: unsafe total');
  return {total,byDay};
}

// A missing/corrupt persisted state must never reset the experiment clock
// or its spend window when local paid history already exists.
export function readExperimentState(cfg,{now=Date.now()}={}){
  if(existsSync(join(cfg.dataDir,'experiment','restore-review-required.json')))
    throw Error('EXPERIMENT_STATE_REFUSED: restored backup requires owner reconciliation before paid resume');
  const p=join(cfg.dataDir,'experiment','state.json');
  let state;
  if(existsSync(p)){
    try{state=JSON.parse(readFileSync(p,'utf8'));}
    catch{throw Error('EXPERIMENT_STATE_REFUSED: unreadable persisted state');}
  }else{
    if(unitsSpent(cfg.dataDir).total>0||existsSync(join(cfg.dataDir,'scores')))
      throw Error('EXPERIMENT_STATE_REFUSED: prior experiment data without state');
    state={startedAt:now,startDay:new Date(now).toISOString().slice(0,10),
      endsAt:now+cfg.days*86_400_000,cycles:0,hardFailures:0,lastSampleAt:0,results:{}};
  }
  if(!state||!Number.isSafeInteger(state.startedAt)||state.startedAt<=0||state.startedAt>now||
    !Number.isSafeInteger(state.endsAt)||state.endsAt<=state.startedAt||
    state.endsAt-state.startedAt!==cfg.days*86_400_000||
    state.startDay!==new Date(state.startedAt).toISOString().slice(0,10)||
    !Number.isSafeInteger(state.cycles)||state.cycles<0||
    !Number.isSafeInteger(state.hardFailures)||state.hardFailures<0||
    !Number.isSafeInteger(state.lastSampleAt)||state.lastSampleAt<0||state.lastSampleAt>now||
    !state.results||typeof state.results!=='object'||Array.isArray(state.results))
    throw Error('EXPERIMENT_STATE_REFUSED: invalid persisted state');
  // A partial VM restore or deleted local ledger must never reset paid spend.
  // Source/score evidence surviving without any positive reserved units is a
  // custody conflict, not proof that the account used zero paid API units.
  const paidHistoryDirs=['provider-originals','boards','planes','history','scores','frozen','grades'];
  const paidEvidence=paidHistoryDirs.some(d=>{
    const p=join(cfg.dataDir,d);
    return existsSync(p)&&readdirSync(p).length>0;
  });
  if(paidEvidence&&unitsSpent(cfg.dataDir).total===0)
    throw Error('LIVE_EXPERIMENT_LEDGER_REFUSED: retained paid evidence without positive unit history; owner spend reconciliation required');
  if(state.stopReason||now>=state.endsAt)
    throw Error('EXPERIMENT_STATE_REFUSED: previous stop or expired window requires owner review');
  return state;
}

// Both the sampler and feed use this wrapper while holding the existing local
// exclusive feed lease. A reservation that would cross the overall limit is
// rejected BEFORE ledger.add and BEFORE the provider transport (including retries).
export function experimentLedger(ledger,dataDir,{startDay,cap}){
  if(!/^\d{4}-\d{2}-\d{2}$/.test(startDay??'') ||
     !Number.isFinite(Date.parse(startDay+'T00:00:00Z')) ||
     new Date(startDay+'T00:00:00Z').toISOString().slice(0,10)!==startDay ||
     !Number.isSafeInteger(cap)||cap<1)
    throw Error('LIVE_EXPERIMENT_BUDGET_REFUSED: invalid experiment scope');
  return {
    spent:day=>ledger.spent(day),
    async add(day,cost,kind){
      if(day<startDay||!Number.isSafeInteger(cost)||cost<1)
        throw Error('LIVE_EXPERIMENT_BUDGET_REFUSED: invalid reservation');
      const {total}=unitsSpent(dataDir,startDay);
      if(cost>cap-total)throw new BudgetExceeded('Experiment AeroDataBox cap of '+cap+' units reached');
      await ledger.add(day,cost,kind);
    }
  };
}

const PER_FLIGHT = /^(final pull |[A-Z0-9]{2,3}\d{1,4}( \d{4}-\d{2}-\d{2})?: )/;
const BUDGET = /cap of \d+ units reached|BudgetExceeded/i;

/**
 * Sorts one feed cycle's result. The feed stops itself after any reported error ("review hold"); the supervisor
 * decides whether the next tick may run:
 *  ok      no errors
 *  soft    only single-flight problems (a flight not found, one lookup failing); the other flights are fine
 *  budget  the daily unit cap was reached; wait for the next UTC day
 *  hard    a shared source failed (FAA, weather, model, storage); counted, the run stops after several in a row
 *  lease   another feed worker holds the lock
 *  fatal   a lock is off, the key is missing or the mode was refused; stop and tell the operator
 */
export function classifyCycle({ exitCode, stderr = '', errors = [] }) {
  if (exitCode === 2 || /PILOT_[A-Z_]*(NOT_AUTHORIZED|REFUSED|UNSUPPORTED)|AERODATABOX_API_KEY is not set/.test(stderr)) {
    return /PILOT_FEED_LEASE_HELD/.test(stderr) ? 'lease' : 'fatal';
  }
  if (errors.some(e => BUDGET.test(e)) || BUDGET.test(stderr)) return 'budget';
  if (exitCode === 0 && !errors.length) return 'ok';
  if (errors.length && errors.every(e => PER_FLIGHT.test(e))) return 'soft';
  return 'hard';
}


/**
 * A child exit status alone does not prove a feed cycle actually completed.
 * Refuse absent, stale, malformed or future-dated writeback even if the child
 * returned zero. The caller must STOP (not retry paid work) on a refusal.
 */
export function verifyCycleReceipt({before,after,startedAt,finishedAt}){
  if(!Number.isSafeInteger(startedAt)||startedAt<=0||
     !Number.isSafeInteger(finishedAt)||finishedAt<startedAt)
    return {ok:false,reason:'INVALID_SUPERVISOR_CLOCK'};
  if(!after||typeof after!=='object'||Array.isArray(after)||
     !Number.isSafeInteger(after.at)||after.at<startedAt||after.at>finishedAt||
     (Number.isSafeInteger(before?.at)&&after.at<=before.at))
    return {ok:false,reason:'MISSING_STALE_OR_INVALID_CYCLE_TIME'};
  if(!Array.isArray(after.errors)||after.errors.some(e=>typeof e!=='string'))
    return {ok:false,reason:'MALFORMED_CYCLE_ERRORS'};
  for(const key of ['watched','scored','frozen','alerts','graded'])
    if(!Number.isSafeInteger(after[key])||after[key]<0)
      return {ok:false,reason:'MALFORMED_CYCLE_COUNT_'+key.toUpperCase()};
  return {ok:true,errors:after.errors};
}

const pidAlive = pid => { try { process.kill(pid, 0); return true; } catch (e) { return e.code === 'EPERM'; } };

/**
 * The feed's lock (lease.mjs) is never removed automatically by the feed. The supervisor removes it only when the
 * operator turned that on (LIVE_CLEAR_DEAD_PID_LEASE=YES) and the process that wrote it no longer exists on this
 * machine, which is what happens after a crash or a kill. A lock held by a live process is never touched.
 */
export function deadLease(dataDir, { leaseName = '.pilot-feed-exclusive.lock', now = Date.now(), minAgeMs = 120_000 } = {}) {
  const file = join(dataDir, leaseName);
  if (!existsSync(file)) return null;
  let rec = null;
  try { rec = JSON.parse(readFileSync(file, 'utf8')); } catch { return null; }
  const age = now - Date.parse(rec.startedAt);
  if (!Number.isInteger(rec.pid) || !(age >= minAgeMs) || pidAlive(rec.pid)) return null;
  return { file, pid: rec.pid, startedAt: rec.startedAt };
}
export function clearDeadLease(dataDir, opts) {
  const d = deadLease(dataDir, opts);
  if (!d) return null;
  unlinkSync(d.file);
  return d;
}

/** One supervisor per local data folder. Never steal an existing lock:
 * an empty/unreadable record may belong to a process between open and write,
 * and competing stale-lock removers can unlink a newly acquired lock.
 * A stale lock requires a human-confirmed stopped runtime before removal.
 */
export function acquireSupervisorLock(dataDir) {
  mkdirSync(dataDir, { recursive: true, mode: 0o700 });
  const file = join(dataDir, '.pilot-experiment-supervisor.lock');
  const token = randomUUID();
  let fd;
  try { fd = openSync(file, 'wx', 0o600); }
  catch (e) {
    if (e.code !== 'EEXIST') throw e;
    throw Error('EXPERIMENT_SUPERVISOR_RUNNING_OR_UNVERIFIED: existing supervisor lock; owner review required');
  }
  try {
    writeSync(fd, JSON.stringify({ pid: process.pid, token, startedAt: new Date().toISOString() }) + '\n');
  } finally { closeSync(fd); }
  return () => {
    try {
      const r = JSON.parse(readFileSync(file, 'utf8'));
      if (r.pid === process.pid && r.token === token) unlinkSync(file);
    } catch { /* never remove an unknown lock */ }
  };
}

/** Free disk and folder permissions for the readiness check. */
export function storageFacts(dataDir) {
  const out = { dataDir, exists: existsSync(dataDir), privateMode: null, freeMb: null };
  if (out.exists) {
    out.privateMode = (lstatSync(dataDir).mode & 0o077) === 0;
    try { const s = statfsSync(dataDir); out.freeMb = Math.floor(s.bavail * s.bsize / 1e6); } catch { /* not supported */ }
  }
  return out;
}

// ---- backup of what may be kept, to Replit Object Storage (Reserved VM disks are wiped on redeploy)
// Only Derived Works and our own records go to the bucket; raw AeroDataBox answers stay on the VM and expire there.
// Dec 29: 'shadow' holds side-by-side candidate scores and their grades (derived numbers, no raw provider answers).
export const BACKUP_DIRS = ['scores', 'frozen', 'grades', 'grading', 'alerts', 'ledger', 'status', 'retention', 'experiment', 'outbox', 'shadow'];

/** Object names under `prefix`, with the prefix removed. Names under any other prefix are dropped. */
export function namesUnderPrefix(objects, prefix) {
  return objects.map(o => String(o?.name ?? o?.key ?? o)).filter(n => n.startsWith(prefix)).map(n => n.slice(prefix.length));
}
/** The Repl's default Object Storage bucket id from the local Replit sidecar, or null. For logs only. */
export async function defaultBucketId() {
  try {
    const r = await fetch('http://127.0.0.1:1106/object-storage/default-bucket', { signal: AbortSignal.timeout(3000) });
    const j = r.ok ? await r.json() : null;
    return typeof j?.bucketId === 'string' ? j.bucketId : null;
  } catch { return null; }
}
export async function objectStorageClient(prefix = process.env.LIVE_OBJECT_PREFIX || 'travnr-live-experiment/') {
  let mod;
  try { mod = await import('@replit/object-storage'); }
  catch { throw Error('LIVE_BACKUP=replit needs @replit/object-storage: run `npm install --no-save @replit/object-storage` (deployment build command)'); }
  const c = new mod.Client();
  const val = r => { if (r && typeof r === 'object' && 'ok' in r) { if (!r.ok) throw Error(String(r.error?.message ?? r.error)); return r.value; } return r; };
  return {
    prefix,
    put: async (key, text) => val(await c.uploadFromText(prefix + key, text)),
    get: async key => { const r = await c.downloadAsText(prefix + key); return r && r.ok === false ? null : val(r); },
    // Dec 27: keep only names under this prefix, even if the storage client ignores the prefix option,
    // so a fresh LIVE_OBJECT_PREFIX never restores another run's objects.
    list: async () => namesUnderPrefix(val(await c.list({ prefix })) ?? [], prefix),
  };
}

function walk(dir, base = dir, out = []) {
  if (!existsSync(dir)) return out;
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) walk(p, base, out); else if (e.isFile() && !e.name.endsWith('.part')) out.push(p.slice(base.length + 1));
  }
  return out;
}

/** SHA-256 manifest for locally changed derived-record backup candidates.
 * Historical "size:mtime" manifest entries are re-uploaded once, never
 * trusted as proof of byte identity. Each new upload requires byte-for-byte
 * remote readback BEFORE it can be recorded as backed up.
 * This guarantees only the checked object, not global snapshot atomicity,
 * full durability after VM loss, source rights, or customer readiness.
 */
export async function backupOnce(dataDir, client) {
  const manPath = join(dataDir, 'experiment', 'backup-manifest.json');
  let man = Object.create(null);
  if (existsSync(manPath)) {
    let prior;
    try { prior = JSON.parse(readFileSync(manPath, 'utf8')); }
    catch { throw Error('EXPERIMENT_BACKUP_MANIFEST_REFUSED: unreadable manifest'); }
    if (!prior || typeof prior !== 'object' || Array.isArray(prior) ||
        Object.values(prior).some(v => typeof v !== 'string'))
      throw Error('EXPERIMENT_BACKUP_MANIFEST_REFUSED: invalid manifest values');
    man = Object.assign(Object.create(null), prior);
  }
  let uploaded = 0;
  for (const d of BACKUP_DIRS) for (const rel of walk(join(dataDir, d))) {
    const key = `${d}/${rel}`;
    if (key === 'experiment/backup-manifest.json') continue;
    const bytes = readFileSync(join(dataDir, key));
    const body = bytes.toString('utf8');
    if (!Buffer.from(body, 'utf8').equals(bytes))
      throw Error('EXPERIMENT_BACKUP_VERIFY_REFUSED: non-UTF8 record');
    const digest = 'sha256:' + createHash('sha256').update(bytes).digest('hex');
    if (man[key] === digest) continue;
    await client.put(key, body);
    let saved;
    try { saved = await client.get(key); }
    catch { throw Error('EXPERIMENT_BACKUP_VERIFY_REFUSED: remote readback unavailable'); }
    if (typeof saved !== 'string' ||
        'sha256:' + createHash('sha256').update(saved, 'utf8').digest('hex') !== digest)
      throw Error('EXPERIMENT_BACKUP_VERIFY_REFUSED: remote byte mismatch');
    man[key] = digest;
    uploaded++;
  }
  mkdirSync(join(dataDir, 'experiment'), { recursive: true, mode: 0o700 });
  writeFileSync(manPath + '.part', JSON.stringify(man) + '\n', { mode: 0o600 });
  renameSync(manPath + '.part', manPath);
  return { uploaded, files: Object.keys(man).length, verifiedUploads: uploaded };
}

/** Startup/readiness audit of persisted SHA-256 backup objects.
 * Read-only point-in-time check, not atomic snapshot or source-rights proof.
 */
export async function auditBackupSnapshot(dataDir, client) {
 const file=join(dataDir,'experiment','backup-manifest.json');
 const exists=existsSync(file);
 let manifest={};
 if(exists){
  try{manifest=JSON.parse(readFileSync(file,'utf8'));}
  catch{throw Error('EXPERIMENT_BACKUP_AUDIT_REFUSED: invalid manifest JSON');}
 }
 if(!manifest||typeof manifest!=='object'||Array.isArray(manifest))
  throw Error('EXPERIMENT_BACKUP_AUDIT_REFUSED: invalid manifest');
 const entries=Object.entries(manifest);
 const valid=k=>typeof k==='string'&&BACKUP_DIRS.some(d=>k.startsWith(d+'/'))&&
  !k.includes('\\')&&k.split('/').every(x=>x&&x!=='.'&&x!=='..')&&
  k!=='experiment/backup-manifest.json'&&!k.endsWith('.part');
 if(entries.length>20000||entries.some(([k,v])=>!valid(k)||!/^sha256:[a-f0-9]{64}$/.test(v)))
  throw Error('EXPERIMENT_BACKUP_AUDIT_REFUSED: invalid key or legacy fingerprint');
 const local=[];
 for(const d of BACKUP_DIRS)for(const rel of walk(join(dataDir,d))){
  const key=d+'/'+rel;
  if(key==='experiment/backup-manifest.json')continue;
  if(!valid(key))throw Error('EXPERIMENT_BACKUP_AUDIT_REFUSED: invalid local path');
  local.push(key);
 }
 const wanted=new Set(entries.map(([k])=>k));
 if(local.length!==wanted.size||local.some(k=>!wanted.has(k)))
  throw Error('EXPERIMENT_BACKUP_AUDIT_REFUSED: unbacked local or missing manifest file');
 let remote;
 try{remote=await client.list();}
 catch{throw Error('EXPERIMENT_BACKUP_AUDIT_REFUSED: listing unavailable');}
 if(!Array.isArray(remote)||remote.length!==wanted.size||
    new Set(remote).size!==remote.length||remote.some(k=>!valid(k)||!wanted.has(k)))
  throw Error('EXPERIMENT_BACKUP_AUDIT_REFUSED: remote inventory mismatch');
 for(const [key,digest] of entries){
  if('sha256:'+createHash('sha256').update(readFileSync(join(dataDir,key))).digest('hex')!==digest)
   throw Error('EXPERIMENT_BACKUP_AUDIT_REFUSED: local hash mismatch');
  let body;
  try{body=await client.get(key);}catch{throw Error('EXPERIMENT_BACKUP_AUDIT_REFUSED: readback unavailable');}
  if(typeof body!=='string'||'sha256:'+createHash('sha256').update(body,'utf8').digest('hex')!==digest)
   throw Error('EXPERIMENT_BACKUP_AUDIT_REFUSED: remote hash mismatch');
 }
 return {status:exists?'verified':'empty',checked:entries.length,remoteObjects:remote.length};
}

/** Restore for inspection only. A periodic snapshot cannot prove all
 * reservations survived a lost VM. The durable review marker is written
 * before retrieval; paid startup remains refused even after partial restore.
 */
export async function restoreIfEmpty(dataDir, client) {
  // A retained score chain alongside a missing unit ledger is incomplete
  // paid history. Never replace the missing ledger from an unreviewed periodic
  // backup and resume as though the snapshot were transactionally current.
  if (existsSync(join(dataDir, 'scores')) && !existsSync(join(dataDir, 'ledger')))
    throw Error('EXPERIMENT_BACKUP_RESTORE_REFUSED: scores survive but paid unit ledger is missing; reconcile before retry');
  if (existsSync(join(dataDir, 'scores')) || existsSync(join(dataDir, 'ledger'))) return { restored: 0, skipped: 'local data present' };
  const { writeFileSync } = await import('node:fs');
  const keys = (await client.list()).filter(key =>
    typeof key === 'string' && BACKUP_DIRS.some(d => key.startsWith(d + '/')));
  if (!keys.length) return { restored: 0 };
  const marker = join(dataDir, 'experiment', 'restore-review-required.json');
  mkdirSync(join(dataDir, 'experiment'), { recursive: true, mode: 0o700 });
  writeFileSync(marker, JSON.stringify({ at: new Date().toISOString(), reason: 'reconcile provider spend, exact snapshot and retention before paid resume' })+'\n', { mode: 0o600, flag: 'wx' });
  const records = [];
  for (const key of keys) {
    if (key.includes('\\') || key.split('/').some(part => !part || part === '.' || part === '..') ||
        key === 'experiment/restore-review-required.json' || key === 'experiment/backup-manifest.json')
      throw Error('EXPERIMENT_BACKUP_RESTORE_REFUSED: invalid or reserved backup path');
    const body = await client.get(key);
    if (typeof body !== 'string') throw Error('EXPERIMENT_BACKUP_RESTORE_REFUSED: listed backup object unavailable');
    records.push([key,body]);
  }
  for (const [key,body] of records) {
    const target = join(dataDir,key);
    mkdirSync(join(target,'..'), { recursive: true, mode: 0o700 });
    writeFileSync(target,body,{ mode: 0o600, flag: 'wx' });
  }
  return { restored: records.length, reviewRequired: true };
}
