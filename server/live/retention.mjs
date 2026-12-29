// Keeps the live feed inside AeroDataBox's caching terms (aerodatabox.com/terms, Article 5, read 2026-12-26):
// on the Basic, Pro, Pro 2 and Ultra plans, Contents (what the API returns, and copies or extracts of single records)
// may be stored for at most 7 days and must then be deleted (5.5). Derived Works (non-trivial computed results that
// cannot be used to rebuild a single record, such as model scores, rates and accuracy summaries) are exempt from the
// 7-day limit and the no-permanent-copy rule (5.6), but may not be sublicensed (5.7).
//
// This module lists, and on request deletes, provider Contents older than LIVE_RETENTION_DAYS (default 6, one day
// of margin under the 7-day limit). It never touches frozen scores, grades, alerts, the unit ledger or the free
// government data (FAA, NWS, METAR/TAF), and it never deletes anything outside the live data folder.
import { readdirSync, lstatSync, readFileSync, rmSync, mkdirSync, appendFileSync, writeFileSync, renameSync } from 'node:fs';
import { join, resolve, relative, sep } from 'node:path';

export const DEFAULT_RETENTION_DAYS = 6;
// Dec 27: plans with Extended caching (api.market Ultra 2, Mega; AeroDataBox direct Growth and up)
// allow keeping Contents "any duration while subscribed". The owner declares that plan with
// AERODATABOX_CACHING=extended; only then may the window run past 6 days (up to 400).
export const EXTENDED_RETENTION_MAX_DAYS = 400;
const DAY = 86_400_000;
const DATE_DIR = /^\d{4}-\d{2}-\d{2}$/;
const validateWindow=(now,days,extended=false)=>{
 const max=extended?EXTENDED_RETENTION_MAX_DAYS:6;
 if(!Number.isFinite(now)||!Number.isSafeInteger(days)||days<1||days>max)
  throw Error('LIVE_RETENTION_WINDOW_REFUSED: days must be 1..'+max+' whole days');
};

const inside = (root, p) => { const r = relative(root, p); return r && !r.startsWith('..') && !r.split(sep).includes('..'); };
const ls = d => { try { return readdirSync(d, { withFileTypes: true }); } catch (e) { if (e.code === 'ENOENT') return []; throw e; } };
const jsonOr = (p, fb) => { try { return JSON.parse(readFileSync(p, 'utf8')); } catch { return fb; } };

/**
 * Lists provider Contents older than the retention window. Nothing is deleted.
 * Returns [{path, kind, ageDays}] with paths relative to the live data folder.
 */
export function planRetention(rootDir, { now = Date.now(), days = DEFAULT_RETENTION_DAYS, extended = false } = {}) {
  validateWindow(now,days,extended);
  const root = resolve(rootDir);
  const cutoff = now - days * DAY;
  const out = [];
  const add = (abs, kind, t) => { if (Number.isFinite(t) && t < cutoff && inside(root, abs)) out.push({ path: relative(root, abs), kind, ageDays: Math.floor((now - t) / DAY) }); };
  // date folders of AeroDataBox answers: airport boards (the outcome log) and plane rotations
  for (const top of ['boards', 'planes']) {
    for (const e of ls(join(root, top))) {
      if (!e.isDirectory() || !DATE_DIR.test(e.name)) continue;
      // a folder dated D holds flights of local date D; its oldest answer can be fetched the day before (24 h score),
      // so the folder is aged from D minus one day and every answer in it is deleted before it is 7 days old
      add(join(root, top, e.name), top, Date.parse(e.name + 'T00:00:00Z') - DAY);
    }
  }
  // Dec 29: the same-day 2 h lane's board copies (scripts/live-experiment.mjs) are AeroDataBox legs too
  for (const e of ls(join(root, 'sameday', 'boards'))) {
    if (!e.isDirectory() || !DATE_DIR.test(e.name)) continue;
    add(join(root, 'sameday', 'boards', e.name), 'boards', Date.parse(e.name + 'T00:00:00Z') - DAY);
  }
  // Dec 28: the scoring log cache (feed.mjs) holds the legs of local date D taken from the boards of D-1, D
  // and D+1, so it is aged from D minus two days and never outlives the oldest board it was read from.
  for (const e of ls(join(root, 'logindex'))) {
    if (!e.isDirectory() || !DATE_DIR.test(e.name)) continue;
    add(join(root, 'logindex', e.name), 'logindex', Date.parse(e.name + 'T00:00:00Z') - 2 * DAY);
  }
  // Dec 29: inputs of refused horizon points (feed.mjs) are built from the same boards, so the same window
  for (const e of ls(join(root, 'incomplete'))) {
    if (!e.isDirectory() || !DATE_DIR.test(e.name)) continue;
    add(join(root, 'incomplete', e.name), 'incomplete', Date.parse(e.name + 'T00:00:00Z') - 2 * DAY);
  }
  // Dec 27: national daily summaries hold per-plane daily counts built from AeroDataBox boards;
  // they follow the same window (kept past 6 days only on a plan with Extended caching).
  for (const e of ls(join(root, 'national'))) {
    const m = /^(\d{4}-\d{2}-\d{2})\.json$/.exec(e.name);
    if (e.isFile() && m) add(join(root, 'national', e.name), 'national', Date.parse(m[1] + 'T00:00:00Z') - DAY);
  }
  // raw provider answers kept by the original-receipt writer
  for (const e of ls(join(root, 'provider-originals'))) {
    if (!e.isDirectory()) continue;
    const dir = join(root, 'provider-originals', e.name);
    const m = jsonOr(join(dir, 'receipt.json'), null);
    const at = typeof m?.receivedAtUtc==='string' ? Date.parse(m.receivedAtUtc) : NaN;
    // A malformed/missing/future receive clock cannot establish original age;
    // never treat a freshly copied directory's mtime as fresh provider custody.
    const trusted=Number.isFinite(at)&&at>0&&at<=now;
    add(dir, trusted?'provider-original':'provider-original-untrusted-clock', trusted?at:0);
  }
  // flight-number history, aircraft and airport answers
  // Dec 27: history pieces and refused-request notes (feed.mjs historyPiece) are history answers too.
  for (const [top, field] of [['history', 'pulledAt'], ['history/pieces', 'pulledAt'], ['history/refused', 'at'], ['cache/aircraft', 'at'], ['cache/airports', null]]) {
    for (const e of ls(join(root, top))) {
      if (!e.isFile() || !e.name.endsWith('.json')) continue;
      const p = join(root, top, e.name);
      const v = field ? jsonOr(p, {})[field] : null;
      add(p, top, Number.isFinite(v) ? v : lstatSync(p).mtimeMs);
    }
  }
  return out.sort((a, b) => a.path.localeCompare(b.path));
}

/** Grade rows keep the binary outcome labels (derived) and drop exact delay minutes once older than the window. */
export function redactGradeRow(row, cutoff) {
  if (!row?.outcome || (row.gradedAt ?? 0) >= cutoff) return row;
  const { depDelayMin: _d, arrDelayMin: _a, ...labels } = row.outcome;
  return { ...row, outcome: labels, minutesRedacted: true };
}

/** Deletes what planRetention lists and redacts old grade rows. Logs file names (never contents). */
export function applyRetention(rootDir, { now = Date.now(), days = DEFAULT_RETENTION_DAYS, extended = false } = {}) {
  validateWindow(now,days,extended);
  const root = resolve(rootDir);
  const plan = planRetention(root, { now, days, extended });
  for (const item of plan) {
    const abs = resolve(root, item.path);
    if (!inside(root, abs)) throw Error('Retention path escapes the live data folder');
    rmSync(abs, { recursive: true, force: true });
  }
  const cutoff = now - days * DAY;
  let redacted = 0;
  for (const e of ls(join(root, 'grades'))) {
    if (!e.isFile() || !e.name.endsWith('.jsonl')) continue;
    const p = join(root, 'grades', e.name);
    const lines = readFileSync(p, 'utf8').split('\n').filter(Boolean);
    let changed = false;
    const next = lines.map(l => {
      const row = JSON.parse(l);
      if (row.minutesRedacted || !row.outcome || !('depDelayMin' in row.outcome || 'arrDelayMin' in row.outcome)) return l;
      const r = redactGradeRow(row, cutoff);
      if (r === row) return l;
      changed = true; redacted++;
      return JSON.stringify(r);
    });
    if (changed) { writeFileSync(p + '.part', next.join('\n') + '\n', { mode: 0o600 }); renameSync(p + '.part', p); }
  }
  mkdirSync(join(root, 'retention'), { recursive: true, mode: 0o700 });
  const day = new Date(now).toISOString().slice(0, 10);
  if (plan.length || redacted)
    appendFileSync(join(root, 'retention', `log-${day}.jsonl`), JSON.stringify({ at: now, days, deleted: plan.map(p => p.path), gradeRowsRedacted: redacted }) + '\n', { mode: 0o600 });
  return { deleted: plan.length, gradeRowsRedacted: redacted, items: plan };
}
