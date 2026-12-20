// Scorer for scikit-learn HistGradientBoosting trees exported as plain arrays (same format as Murtada's gbm-*.json).
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
export function loadHgb(path) {
  const buf = readFileSync(path);
  return JSON.parse((path.endsWith('.gz') ? gunzipSync(buf) : buf).toString('utf8'));
}
export function hgbProbability(model, x) {
  let s = model.baseline;
  for (const t of model.trees) {
    let n = 0;
    while (!t.leaf[n]) { const v = x[t.f[n]]; n = Number.isNaN(v) ? (t.m[n] ? t.l[n] : t.r[n]) : (v <= t.t[n] ? t.l[n] : t.r[n]); }
    s += t.v[n];
  }
  return 1 / (1 + Math.exp(-s));
}
