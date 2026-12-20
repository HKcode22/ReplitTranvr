// Dependency-free reader and scorer for LightGBM text model files (binary objective, numeric features).
// Follows LightGBM's NumericalDecision: decision_type bit 1 = default_left, bits 2-3 = missing type (0 none, 1 zero, 2 NaN).
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';

export function parseLightGbm(text) {
  const lines = text.split('\n');
  const head = {}; const trees = [];
  let cur = null;
  for (const raw of lines) {
    const line = raw.trim();
    if (line.startsWith('Tree=')) { cur = {}; trees.push(cur); continue; }
    if (line === 'end of trees') break;
    const eq = line.indexOf('='); if (eq < 0) continue;
    const k = line.slice(0, eq), v = line.slice(eq + 1);
    if (cur) cur[k] = v; else head[k] = v;
  }
  if (!/^binary sigmoid:1/.test(head.objective || '')) throw new Error('Only binary sigmoid:1 models are supported');
  const num = w => (w === 'inf' ? Infinity : w === '-inf' ? -Infinity : Number(w));   // LightGBM writes 'inf' thresholds
  const nums = s => (s ? s.split(' ').map(num) : []);
  const parsed = trees.map(t => {
    if (Number(t.num_cat || 0) > 0) throw new Error('Categorical splits are not supported');
    return { numLeaves: Number(t.num_leaves), feature: nums(t.split_feature), threshold: nums(t.threshold),
      decision: nums(t.decision_type), left: nums(t.left_child), right: nums(t.right_child), leaf: nums(t.leaf_value),
      shrinkage: Number(t.shrinkage ?? 1) };
  });
  return { featureNames: head.feature_names.split(' '), trees: parsed };
}

export function loadLightGbm(path) {
  const buf = readFileSync(path);
  return parseLightGbm((path.endsWith('.gz') ? gunzipSync(buf) : buf).toString('utf8'));
}

function treeValue(t, x) {
  if (t.numLeaves <= 1) return t.leaf[0] ?? 0;
  let node = 0;
  for (;;) {
    let v = x[t.feature[node]];
    const dt = t.decision[node]; const missing = (dt >> 2) & 3; const defaultLeft = (dt & 2) !== 0;
    if (missing !== 2 && Number.isNaN(v)) v = 0;
    let goLeft;
    if ((missing === 1 && Math.abs(v) <= 1e-35) || (missing === 2 && Number.isNaN(v))) goLeft = defaultLeft;
    else goLeft = v <= t.threshold[node];
    const next = goLeft ? t.left[node] : t.right[node];
    if (next < 0) return t.leaf[~next];
    node = next;
  }
}

export function rawScore(model, x) { let s = 0; for (const t of model.trees) s += treeValue(t, x); return s; }
export function probability(model, x) { return 1 / (1 + Math.exp(-rawScore(model, x))); }

// Isotonic calibration as fitted by scikit-learn (linear interpolation between thresholds, clipped at the ends).
export function isotonic(cal, p) {
  if (!cal) return p;
  const { x, y } = cal; if (p <= x[0]) return y[0]; if (p >= x[x.length - 1]) return y[y.length - 1];
  let lo = 0, hi = x.length - 1;
  while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (x[mid] <= p) lo = mid; else hi = mid; }
  if (x[hi] === x[lo]) return y[hi];
  return y[lo] + (y[hi] - y[lo]) * (p - x[lo]) / (x[hi] - x[lo]);
}

// Compact JSON form written by research/model-showdown/scripts/compact_lgbm.py (same trees, 9 significant digits).
export function fromCompact(j) {
  if (j.type !== 'lightgbm-compact') throw new Error('Not a compact LightGBM model');
  return { featureNames: j.features, trees: j.trees.map(t => t.f ? { numLeaves: t.v.length, feature: t.f, threshold: t.t, decision: t.d, left: t.l, right: t.r, leaf: t.v } : { numLeaves: 1, leaf: t.v }) };
}
