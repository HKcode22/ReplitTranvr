// The 8-day shadow experiment around the live feed: one supervisor that picks the flights, runs one feed cycle at a
// time (scripts/live-feed.mjs, unchanged, with all of its locks), keeps AeroDataBox data inside the 7-day caching
// terms, backs up what may be kept to Replit Object Storage, and stops on a budget or time limit.
import { readdirSync, readFileSync, existsSync, openSync, writeSync, closeSync, unlinkSync, mkdirSync, lstatSync, statfsSync } from 'node:fs';
import { join, resolve } from 'node:path';

export const EXPERIMENT_DEFAULTS = {
  days: 8, tickMinutes: 10, airports: ['STL', 'ORD'], perAirportPerDay: 10, experimentUnitCap: 10_000,
  maxHardFailures: 6, retentionDays: 6,
};

export function experimentSettings(env = process.env) {
  const num = (k, d) => { const v = env[k]; if (v === undefined || v === '') return d; const n = Number(v); if (!Number.isFinite(n) || n < 0) throw Error(`${k} must be a non-negative number`); return n; };
  const airports = (env.LIVE_EXPERIMENT_AIRPORTS ? env.LIVE_EXPERIMENT_AIRPORTS.split(',') : EXPERIMENT_DEFAULTS.airports).map(s => s.trim().toUpperCase()).filter(Boolean);
  if (!airports.every(a => /^[A-Z]{3}$/.test(a))) throw Error('LIVE_EXPERIMENT_AIRPORTS must be 3-letter airport codes');
  const retentionDays=num('LIVE_RETENTION_DAYS', EXPERIMENT_DEFAULTS.retentionDays);
  if(!Number.isSafeInteger(retentionDays)||retentionDays<1||retentionDays>6)
    throw Error('LIVE_RETENTION_DAYS must be an integer in 1..6');
  return {
    days: num('LIVE_EXPERIMENT_DAYS', EXPERIMENT_DEFAULTS.days),
    tickMinutes: num('LIVE_EXPERIMENT_TICK_MINUTES', EXPERIMENT_DEFAULTS.tickMinutes),
    airports, perAirportPerDay: num('LIVE_EXPERIMENT_FLIGHTS_PER_AIRPORT', EXPERIMENT_DEFAULTS.perAirportPerDay),
    experimentUnitCap: num('AERODATABOX_EXPERIMENT_UNIT_CAP', EXPERIMENT_DEFAULTS.experimentUnitCap),
    dailyUnitCap: num('AERODATABOX_DAILY_UNIT_CAP', 1200),
    maxHardFailures: num('LIVE_MAX_HARD_FAILED_CYCLES', EXPERIMENT_DEFAULTS.maxHardFailures),
    retentionDays,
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
export function estimateUnits({ airports, perAirportPerDay, days }) {
  const flights = airports.length * perAirportPerDay;
  const perDay = flights * 48 + airports.length * 52;
  return { flightsPerDay: flights, perDay, total: Math.ceil(perDay * days) };
}

/** Same planned-cap and deployment backup checks for --check and --run.
 * Never substitutes for the provider reservation ledger or owner permissions.
 */
export function capacityPreflight(cfg,{inDeployment=false}={}){
 const est=estimateUnits(cfg),problems=[];
 for(const [name,value] of [['daily unit cap',cfg.dailyUnitCap],['experiment unit cap',cfg.experimentUnitCap]]){
  if(!Number.isSafeInteger(value)||value<1)problems.push(name+' must be a positive whole unit limit');
 }
 if(est.perDay>cfg.dailyUnitCap)problems.push('Expected '+est.perDay+' units/day exceeds daily cap '+cfg.dailyUnitCap);
 if(est.total>cfg.experimentUnitCap)problems.push('Expected '+est.total+' experiment units exceeds cap '+cfg.experimentUnitCap);
 if(inDeployment&&cfg.backup!=='replit')problems.push('Replit deployment requires reachable configured Object Storage backup');
 return problems;
}

/** Units spent per the feed's ledger (ledger/units-YYYY-MM-DD.json), from a UTC day on. */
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
  return { total: Object.values(byDay).reduce((s, x) => s + x, 0), byDay };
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

/** One supervisor per data folder. A lock left by a dead supervisor process is replaced. */
export function acquireSupervisorLock(dataDir) {
  mkdirSync(dataDir, { recursive: true, mode: 0o700 });
  const file = join(dataDir, '.pilot-experiment-supervisor.lock');
  for (let k = 0; k < 2; k++) {
    try {
      const fd = openSync(file, 'wx', 0o600);
      writeSync(fd, JSON.stringify({ pid: process.pid, startedAt: new Date().toISOString() }) + '\n'); closeSync(fd);
      return () => { try { const r = JSON.parse(readFileSync(file, 'utf8')); if (r.pid === process.pid) unlinkSync(file); } catch { /* gone */ } };
    } catch (e) {
      if (e.code !== 'EEXIST') throw e;
      let rec = null; try { rec = JSON.parse(readFileSync(file, 'utf8')); } catch { /* unreadable */ }
      if (rec && Number.isInteger(rec.pid) && pidAlive(rec.pid)) throw Error(`EXPERIMENT_SUPERVISOR_RUNNING: pid ${rec.pid} already supervises this data folder`);
      unlinkSync(file);
    }
  }
  throw Error('EXPERIMENT_SUPERVISOR_LOCK_FAILED');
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
export const BACKUP_DIRS = ['scores', 'frozen', 'grades', 'grading', 'alerts', 'ledger', 'status', 'retention', 'experiment', 'outbox'];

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
    list: async () => (val(await c.list({ prefix })) ?? []).map(o => (o.name ?? o.key ?? String(o)).slice(prefix.length)),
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

/** Uploads changed backup files. manifest: {relPath: lengthAndMtime}, kept in experiment/backup-manifest.json. */
export async function backupOnce(dataDir, client) {
  const manPath = join(dataDir, 'experiment', 'backup-manifest.json');
  let man = {}; try { man = JSON.parse(readFileSync(manPath, 'utf8')); } catch { /* first run */ }
  let uploaded = 0;
  for (const d of BACKUP_DIRS) for (const rel of walk(join(dataDir, d))) {
    const key = `${d}/${rel}`, st = lstatSync(join(dataDir, key)), sig = `${st.size}:${Math.floor(st.mtimeMs)}`;
    if (key === 'experiment/backup-manifest.json' || man[key] === sig) continue;
    await client.put(key, readFileSync(join(dataDir, key), 'utf8'));
    man[key] = sig; uploaded++;
  }
  mkdirSync(join(dataDir, 'experiment'), { recursive: true, mode: 0o700 });
  const { writeFileSync } = await import('node:fs');
  writeFileSync(manPath, JSON.stringify(man) + '\n', { mode: 0o600 });
  return { uploaded, files: Object.keys(man).length };
}

/** Restores the backup into an empty data folder (after a redeploy wiped the VM disk). */
export async function restoreIfEmpty(dataDir, client) {
  if (existsSync(join(dataDir, 'scores')) || existsSync(join(dataDir, 'ledger'))) return { restored: 0, skipped: 'local data present' };
  const { writeFileSync } = await import('node:fs');
  let restored = 0;
  for (const key of await client.list()) {
    if (!BACKUP_DIRS.some(d => key.startsWith(d + '/')) || key.includes('..')) continue;
    const text = await client.get(key);
    if (text === null) continue;
    const p = join(dataDir, key);
    mkdirSync(join(p, '..'), { recursive: true, mode: 0o700 });
    writeFileSync(p, text, { mode: 0o600 }); restored++;
  }
  return { restored };
}
