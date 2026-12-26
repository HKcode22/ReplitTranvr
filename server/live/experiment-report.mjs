// Accuracy readout for the shadow experiment, on top of grading.mjs (which already gives hit rate, recall, false
// reviews, missed events, AUC and Brier skill at the 0.6 cut-off): calibration by score band and a confusion table
// for the advisor alert levels. Small samples are labeled as a first look, never as a result.
import { levelOf } from './alerts.mjs';

const HEADS = ['dot', 'material', 'cancel'];
const BANDS = [0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1.0000001];
const valid = p => typeof p === 'number' && p >= 0 && p <= 1;

/** rows: grade rows ({horizon, score, outcome}). Duplicate flight/horizon rows count once (first seen). */
export function calibrationReport(rows) {
  const seen = new Set(), use = [];
  for (const r of rows) {
    const k = `${r.flightKey}|${r.horizon}`;
    if (seen.has(k) || !r.score || r.score.abstain) continue;
    seen.add(k); use.push(r);
  }
  const out = {};
  for (const H of [24, 6, 2]) {
    const h = use.filter(r => r.horizon === H);
    const heads = {};
    for (const head of HEADS) {
      const r = h.filter(x => valid(x.score[head]) && (x.outcome?.[head] === 0 || x.outcome?.[head] === 1));
      const bands = [];
      for (let i = 0; i < BANDS.length - 1; i++) {
        const b = r.filter(x => x.score[head] >= BANDS[i] && x.score[head] < BANDS[i + 1]);
        if (!b.length) continue;
        bands.push({ band: `${Math.round(BANDS[i] * 100)}-${Math.min(100, Math.round(BANDS[i + 1] * 100))}%`, flights: b.length,
          meanScore: b.reduce((s, x) => s + x.score[head], 0) / b.length, observedRate: b.reduce((s, x) => s + x.outcome[head], 0) / b.length });
      }
      // expected calibration error: flight-weighted gap between predicted and observed per band
      const ece = r.length ? bands.reduce((s, b) => s + b.flights * Math.abs(b.meanScore - b.observedRate), 0) / r.length : null;
      heads[head] = { flights: r.length, bands, calibrationError: ece };
    }
    // advisor levels against "15+ min late, cancelled or diverted" (dot) and "cancelled or 60+ late" (material)
    const levels = {};
    for (const lvl of ['act', 'watch', 'normal']) {
      const l = h.filter(x => levelOf(x.score) === lvl && x.outcome);
      levels[lvl] = { flights: l.length, disrupted15: l.filter(x => x.outcome.dot === 1).length, cancelledOr60: l.filter(x => x.outcome.material === 1).length };
      levels[lvl].falseWarnings = lvl === 'normal' ? null : l.length - levels[lvl].disrupted15;
    }
    out[H] = { flights: h.length, heads, levels, note: h.length < 200 ? `Only ${h.length} graded flights at ${H} h: a first look, not a result.` : null };
  }
  return { byHorizon: out, gradedRows: use.length };
}
