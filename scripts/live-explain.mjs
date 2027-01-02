#!/usr/bin/env node
// Dec 28: why each live score came out the way it did, for the team to act on (Karim's ask: for every graded result,
// know exactly why and how to fix it). Reads the frozen scores and grades of one live run and writes, per flight and
// horizon: the score and alert level, the outcome once graded, the verdict, the inputs that moved the score most
// (each input set to unknown and the flight scored again), missing inputs, and each input family's source and age.
//   node scripts/live-explain.mjs --prefix travnr-live-experiment-11/ [--out explain-out]   (reads the Object Storage backup)
//   node scripts/live-explain.mjs --dir pilot-private/live-reset [--out explain-out]        (reads a local live data folder)
// Writes <out>/explanations.json and <out>/explanations.md. Reads only; changes nothing in the run.
import { mkdirSync, writeFileSync, readFileSync, readdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { loadModel, score } from '../server/live/scoring.mjs';
import { levelOf, thresholdsFor, parseDotLines } from '../server/live/alerts.mjs';

const arg = k => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : null; };
const out = arg('--out') || 'explain-out';
// Jan 1 2027: --dot-lines "24:0.35/0.5" grades with per-horizon alert lines (as LIVE_ALERT_DOT_LINES); default: LIVE_ALERT_DOT_LINES, else the shared lines.
// Default to the setting the alerts were sent with, so grading matches them.
const dotLines = parseDotLines(arg('--dot-lines') ?? process.env.LIVE_ALERT_DOT_LINES ?? '');

export async function readRun({ dir, prefix, includeChainHead = false }) {
  const files = {}; let chainHead = null;
  if (dir) {
    for (const top of ['scores', 'grades']) {
      const d = join(dir, top);
      if (!existsSync(d)) continue;
      for (const f of readdirSync(d)) if (f.endsWith('.jsonl')) files[`${top}/${f}`] = readFileSync(join(d, f), 'utf8');
    }
    if(includeChainHead && existsSync(join(dir,'scores','head.json'))) chainHead=JSON.parse(readFileSync(join(dir,'scores','head.json'),'utf8'));
  } else {
    const { objectStorageClient } = await import('../server/live/experiment.mjs');
    const c = await objectStorageClient(prefix);
    for (const k of await c.list()) {
      if (/^(scores|grades)\/.*\.jsonl$/.test(k)) files[k] = await c.get(k);
      else if(includeChainHead && k==='scores/head.json') chainHead=JSON.parse(await c.get(k));
    }
  }
  const rows = top => Object.entries(files).filter(([k]) => k.startsWith(top + '/')).sort()
    .flatMap(([, t]) => (t ?? '').split('\n').filter(Boolean).map(l => JSON.parse(l)));
  return { scores: rows('scores'), grades: rows('grades'), ...(includeChainHead?{chainHead}:{}) };
}

const HEADS = ['material', 'cancel', 'dot'];
const pct = p => typeof p === 'number' && Number.isFinite(p) ? `${Math.round(p * 1000) / 10}%` : 'n/a';

/** Inputs that moved the score most: each known input set to unknown, the flight scored again. */
export function drivers(bundle, row, top = 6) {
  const input = row.input;
  if (!input || typeof input !== 'object') return [];
  const base = score(bundle, input, row.hoursLeft, row.horizon);
  const effects = [];
  const tryOne = (name, mutate) => {
    try {
      const s = score(bundle, mutate(), row.hoursLeft, row.horizon);
      const d = {}; for (const h of HEADS) d[h] = (base[h] ?? NaN) - (s[h] ?? NaN);
      if (HEADS.some(h => Number.isFinite(d[h]) && Math.abs(d[h]) > 1e-4)) effects.push({ input: name, value: name.startsWith('extra.') ? input.extra[name.slice(6)] : input[name], pushedUp: d });
    } catch { /* an input the model refuses unknown for is skipped */ }
  };
  for (const [k, v] of Object.entries(input)) if (k !== 'extra' && typeof v === 'number' && Number.isFinite(v)) tryOne(k, () => ({ ...input, [k]: null }));
  for (const [k, v] of Object.entries(input.extra ?? {})) if (typeof v === 'number' && Number.isFinite(v)) tryOne('extra.' + k, () => ({ ...input, extra: { ...input.extra, [k]: null } }));
  return effects.sort((a, b) => Math.abs(b.pushedUp.material ?? 0) + Math.abs(b.pushedUp.dot ?? 0) - Math.abs(a.pushedUp.material ?? 0) - Math.abs(a.pushedUp.dot ?? 0)).slice(0, top);
}

export function verdict(level, outcome) {
  if (!outcome) return { kind: 'not graded yet' };
  // Jan 1 2027: operated flights carry material=null (no gate-out time), so 60+ min late is read from arrival.
  const late60 = outcome.material === 1 || (outcome.material == null && Number.isFinite(outcome.arrDelayMin) && outcome.arrDelayMin >= 60);
  const disrupted = late60 || outcome.cancel === 1, late15 = outcome.dot === 1;
  if (level === 'unscored') return { kind: 'unscored' };
  if (disrupted) return { kind: level === 'act' ? 'caught' : level === 'watch' ? 'flagged (watch)' : 'missed', event: outcome.cancel === 1 ? 'cancelled' : outcome.material === 1 ? '60+ min late' : '60+ min late at arrival' };
  if (late15) return { kind: level === 'normal' ? 'minor delay, not flagged' : 'minor delay, flagged', event: '15-59 min late' };
  return { kind: level === 'act' ? 'false alarm' : level === 'watch' ? 'watch, on time' : 'quiet, on time', event: 'on time' };
}

/** A first read on why: what the data at scoring time showed against what happened. */
export function cause(row, v, drv) {
  const notes = [];
  const missing = [...new Set([...(row.sourceGaps ?? []), ...(row.unknownModelValues ?? [])])];
  if (missing.length) notes.push(`inputs unknown at scoring: ${missing.slice(0, 8).join(', ')}${missing.length > 8 ? ` (+${missing.length - 8})` : ''}`);
  if (row.faaPlanStatus && row.faaPlanStatus !== 'POSTED_BY_CUTOFF') notes.push('FAA plan inputs not usable (posting time not proven)');
  const ages = Object.entries(row.inputProvenance?.families ?? row.inputProvenance ?? {})
    .map(([k, p]) => [k, Number.isFinite(p?.dataTime) ? (row.sourceSnapshotAt - p.dataTime) / 3_600_000 : null]).filter(([, h]) => h !== null && h > 6);
  if (ages.length) notes.push(`stale inputs (>6 h old): ${ages.map(([k, h]) => `${k} ${h.toFixed(1)} h`).join(', ')}`);
  if (v.kind === 'missed') notes.push(row.horizon >= 6 ? 'disruption may have built after scoring; compare with the later horizons of this flight' : 'missed at 2 h: check the inbound plane and the origin board in the last hours');
  if (v.kind === 'false alarm' && drv[0]) notes.push(`score pushed up most by ${drv[0].input}`);
  return notes;
}

export function explain(bundle, scores, grades, lines = null) {
  const byHash = new Map(grades.map(g => [g.hash, g]));
  return scores.map(r => {
    const g = byHash.get(r.hash) ?? null;
    const level = levelOf(r.score, thresholdsFor(r.horizon, lines));
    const v = verdict(level, g?.outcome ?? null);
    let drv = [];
    try { drv = drivers(bundle, r); } catch (e) { drv = [{ error: e.message }]; }
    return { flightKey: r.flightKey, horizon: r.horizon, scoredAt: new Date(r.scoredAt).toISOString(), hoursLeft: r.hoursLeft,
      departure: new Date(r.departure).toISOString(), score: r.score, level, outcome: g?.outcome ?? null, verdict: v,
      drivers: drv, missing: [...new Set([...(r.sourceGaps ?? []), ...(r.unknownModelValues ?? [])])],
      provenance: r.inputProvenance ?? null, cause: cause(r, v, drv), hash: r.hash };
  });
}

export function markdown(ex) {
  const lines = ['# Live test: why each score came out as it did', '', `Generated ${new Date().toISOString()}. ${ex.length} frozen scores, ${ex.filter(e => e.outcome).length} graded.`, ''];
  const tally = {};
  for (const e of ex) tally[e.verdict.kind] = (tally[e.verdict.kind] ?? 0) + 1;
  lines.push('| Verdict | Scores |', '|---|---:|', ...Object.entries(tally).map(([k, n]) => `| ${k} | ${n} |`), '');
  for (const e of [...ex].sort((a, b) => a.flightKey < b.flightKey ? -1 : a.flightKey > b.flightKey ? 1 : b.horizon - a.horizon)) {
    lines.push(`## ${e.flightKey} at ${e.horizon} h`);
    lines.push(`- Score: cancel-or-60 ${pct(e.score?.material)}, cancel ${pct(e.score?.cancel)}, 15+ late ${pct(e.score?.dot)}; level ${e.level}; scored ${e.scoredAt} (${Number(e.hoursLeft).toFixed(2)} h before departure)`);
    lines.push(`- Outcome: ${e.outcome ? `${e.verdict.event}; departure ${e.outcome.depDelayMin ?? 'n/a'} min, arrival ${e.outcome.arrDelayMin ?? 'n/a'} min` : 'not graded yet'}; verdict ${e.verdict.kind}`);
    if (e.drivers.length) lines.push(`- Moved the score most: ${e.drivers.map(d => d.error ? d.error : `${d.input}=${d.value} (cancel-or-60 ${d.pushedUp.material >= 0 ? '+' : ''}${(d.pushedUp.material * 100).toFixed(1)} pts)`).join('; ')}`);
    if (e.cause.length) lines.push(`- Why, first read: ${e.cause.join('; ')}`);
    lines.push('');
  }
  return lines.join('\n');
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const dir = arg('--dir'), prefix = arg('--prefix');
  if (!dir && !prefix) { console.error('Usage: node scripts/live-explain.mjs --prefix PREFIX | --dir DIR [--out DIR]'); process.exit(2); }
  const { scores, grades } = await readRun({ dir, prefix });
  const ex = explain(loadModel(), scores, grades, dotLines);
  mkdirSync(out, { recursive: true });
  writeFileSync(join(out, 'explanations.json'), JSON.stringify(ex, null, 1) + '\n');
  writeFileSync(join(out, 'explanations.md'), markdown(ex) + '\n');
  console.log(JSON.stringify({ scores: scores.length, grades: grades.length, out }));
}
