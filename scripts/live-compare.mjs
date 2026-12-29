#!/usr/bin/env node
// Dec 28: side-by-side grading of a candidate model on a live run's own frozen inputs.
// Each frozen score row keeps the exact input the live model saw at the freeze (plan inputs already
// qualified). The candidate scores that same input at the same horizon, so both models face identical,
// as-of information. Grades come from the run itself. The live run is never touched.
//
// Fair test: a flight counts only if it departed after the candidate's training cut-off
// (--trained-through, or manifest.liveTrainedThrough), so the candidate never saw its outcome.
//   node scripts/live-compare.mjs --prefix travnr-live-experiment-11/ --candidate models/candidates/c1 --trained-through 2026-12-29
//   node scripts/live-compare.mjs --dir <live data folder> --candidate <model dir>
// Writes <out>/compare.json and <out>/compare.md, and appends one line to <out>/history.jsonl.
import { mkdirSync, writeFileSync, appendFileSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { loadModel, loadedModelIdentity } from '../server/live/scoring.mjs';
import { loadCombined, scoreCombined } from '../server/ml/combined/combined-model.mjs';
import { readRun } from './live-explain.mjs';

export const HEADS = ['dot', 'cancel', 'material'];
export const MIN_ROWS = 150; // graded score rows on unseen flights before any promotion

export function auc(ps, ys) {
  const pos = [], neg = [];
  ps.forEach((p, i) => (ys[i] ? pos : neg).push(p));
  if (!pos.length || !neg.length) return null;
  let s = 0;
  for (const a of pos) for (const b of neg) s += a > b ? 1 : a === b ? 0.5 : 0;
  return s / (pos.length * neg.length);
}
export const brier = (ps, ys) => ps.length ? ps.reduce((s, p, i) => s + (p - ys[i]) ** 2, 0) / ps.length : null;
/** Share of real events among the riskiest 10% (at least one row). */
export function topHit(ps, ys, share = 0.1) {
  if (!ps.length) return null;
  const k = Math.max(1, Math.round(ps.length * share));
  const order = ps.map((p, i) => [p, i]).sort((a, b) => b[0] - a[0]).slice(0, k);
  return order.reduce((s, [, i]) => s + ys[i], 0) / k;
}

/** Pairs every graded frozen score with the candidate's score on the same frozen input. */
export function pairRows(scores, grades, candidate, { trainedThrough = null } = {}) {
  const byHash = new Map(grades.filter(g => g.outcome).map(g => [g.hash, g]));
  const cut = trainedThrough ? Date.parse(trainedThrough + 'T00:00:00Z') + 86400000 : null;
  if (trainedThrough !== null && (!/^\d{4}-\d{2}-\d{2}$/.test(trainedThrough) || !Number.isFinite(cut) || new Date(cut-86400000).toISOString().slice(0,10)!==trainedThrough)) throw Error('Invalid candidate training cutoff');
  const rows = [];
  let seenInTraining = 0;
  for (const r of scores) {
    const g = byHash.get(r.hash);
    if (!g || !r.input || !r.score) continue;
    if (!Number.isFinite(r.departure) || (cut !== null && r.departure < cut)) { seenInTraining++; continue; }
    let c;
    try { c = scoreCombined(candidate, r.input, r.horizon); } catch { continue; }
    rows.push({ hash: r.hash, flightKey: r.flightKey, horizon: r.horizon, departure: r.departure, live: r.score, cand: c, outcome: g.outcome });
  }
  return { rows, seenInTraining };
}

export function metrics(rows) {
  const out = {};
  for (const H of [...new Set(rows.map(r => r.horizon))].sort((a, b) => b - a).concat('all')) {
    const at = H === 'all' ? rows : rows.filter(r => r.horizon === H);
    out[H] = {};
    for (const h of HEADS) {
      const use = at.filter(r => [0,1].includes(r.outcome?.[h]) && Number.isFinite(r.live?.[h]) && r.live[h]>=0 && r.live[h]<=1 && Number.isFinite(r.cand?.[h]) && r.cand[h]>=0 && r.cand[h]<=1);
      const ys = use.map(r => r.outcome[h]);
      const m = ps => ({ auc: auc(ps, ys), brier: brier(ps, ys), top10: topHit(ps, ys) });
      out[H][h] = { n: use.length, events: ys.reduce((s, y) => s + y, 0), live: m(use.map(r => r.live[h])), candidate: m(use.map(r => r.cand[h])) };
    }
  }
  return out;
}

/** Diagnostic signal only: independent signed promotion gate is sole authority. */
export function decide(m) {
  const d = m.all?.dot;
  if (!d || d.n < MIN_ROWS) return { promote: false, why: `only ${d?.n ?? 0} graded unseen rows (need ${MIN_ROWS})` };
  if (d.events === 0 || d.events === d.n) return { promote: false, why: 'no mix of on-time and late flights yet' };
  const better = d.candidate.brier < d.live.brier, rankOk = (d.candidate.auc ?? 0) >= (d.live.auc ?? 0) - 0.005;
  const cancelOk = !(m.all.cancel?.events > 0) || (m.all.cancel.candidate.brier <= m.all.cancel.live.brier * 1.02);
  return { promote: false, researchSignal: better && rankOk && cancelOk,
    why: `late-arrival Brier ${d.live.brier.toFixed(4)} live vs ${d.candidate.brier.toFixed(4)} candidate; AUC ${(d.live.auc ?? NaN).toFixed(3)} vs ${(d.candidate.auc ?? NaN).toFixed(3)}${cancelOk ? '' : '; cancellation Brier worse'}` };
}

export function markdown(res) {
  const f = x => x === null || x === undefined || !Number.isFinite(x) ? 'n/a' : x.toFixed(3);
  const lines = [`# Live model vs candidate on the same frozen inputs`, '',
    `Run: ${res.run}. Candidate: ${res.candidate.version} (${res.candidate.dir}). Trained through: ${res.trainedThrough ?? 'not given'}.`,
    `Unseen graded rows: ${res.rows}. Rows left out as possibly in candidate training: ${res.seenInTraining}.`,
    `Decision: HOLD — research comparison only; ${res.decision.researchSignal ? 'favorable diagnostic signal' : 'no favorable diagnostic signal'} (${res.decision.why}).`, '',
    '| Horizon | Head | n | events | AUC live | AUC cand | Brier live | Brier cand | top10 live | top10 cand |', '|---|---|---|---|---|---|---|---|---|---|'];
  for (const [H, heads] of Object.entries(res.metrics)) for (const [h, v] of Object.entries(heads))
    lines.push(`| ${H} | ${h} | ${v.n} | ${v.events} | ${f(v.live.auc)} | ${f(v.candidate.auc)} | ${f(v.live.brier)} | ${f(v.candidate.brier)} | ${f(v.live.top10)} | ${f(v.candidate.top10)} |`);
  return lines.join('\n') + '\n';
}

async function main() {
  const arg = k => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : null; };
  const dir = arg('--dir'), prefix = arg('--prefix'), candDir = arg('--candidate'), out = arg('--out') || 'compare-out';
  if (!candDir || (!dir && !prefix)) { console.error('usage: live-compare.mjs (--prefix P | --dir D) --candidate <model dir> [--trained-through YYYY-MM-DD] [--out dir]'); process.exit(2); }
  const manifest = JSON.parse(readFileSync(join(candDir, 'manifest.json'), 'utf8'));
  const declared = manifest.liveTrainedThrough ?? null;
  const supplied = arg('--trained-through');
  if (!declared && !supplied) throw Error('Candidate training cutoff required');
  if (declared && supplied && supplied < declared) throw Error('Cannot override manifest training cutoff with an earlier date');
  const trainedThrough = supplied ?? declared;
  const { scores, grades } = await readRun({ dir, prefix });
  const candidate = loadCombined(candDir);
  const { rows, seenInTraining } = pairRows(scores, grades, candidate, { trainedThrough });
  const m = metrics(rows);
  const res = { at: new Date().toISOString(), run: prefix ?? dir, live: loadedModelIdentity(loadModel()), candidate: { dir: candDir, version: manifest.version },
    trainedThrough, rows: rows.length, seenInTraining, metrics: m, decision: decide(m) };
  mkdirSync(out, { recursive: true });
  writeFileSync(join(out, 'compare.json'), JSON.stringify(res, null, 1));
  writeFileSync(join(out, 'compare.md'), markdown(res));
  appendFileSync(join(out, 'history.jsonl'), JSON.stringify({ at: res.at, run: res.run, candidate: res.candidate.version, rows: res.rows, decision: res.decision }) + '\n');
  console.log(markdown(res));
}
if (import.meta.url === `file://${process.argv[1]}`) main().catch(e => { console.error(e); process.exit(1); });
