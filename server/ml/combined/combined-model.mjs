// Combined Travnr disruption model (Murtada's as-of inputs + Hamza's heads, calibration and support checks).
// Research artifact: historical BTS backtest only; not approved for customer alerts (see research/model-showdown).
import { readFileSync, existsSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { join, basename } from 'node:path';
import { fromCompact, probability as lgbProbability, isotonic } from './lightgbm-text.mjs';
import { hgbProbability } from './hgb-json.mjs';
import { featureVector } from './features.mjs';

const pick = (dir, base) => [base + '.gz', base].map(f => join(dir, f)).find(existsSync);

/** Loads models/combined/<version>/manifest.json and every component it lists. */
export function loadCombined(dir, {onArtifact} = {}) {
  // One physical read supplies both inference parsing and optional identity
  // observer; never hash a second read and claim it was the loaded model.
  const readJson=p=>{
    const bytes=readFileSync(p);
    const parsed=JSON.parse((p.endsWith('.gz')?gunzipSync(bytes):bytes).toString('utf8'));
    if(onArtifact)onArtifact(basename(p),bytes);
    return parsed;
  };
  const manifest = readJson(join(dir, 'manifest.json'));
  const support = readJson(pick(dir, 'support.json'));
  const horizons = manifest.horizons.map(h => ({
    hours: h.hours,
    heads: Object.fromEntries(Object.entries(h.heads).map(([head, comps]) => [head, comps.map(c => ({
      kind: c.kind, meta: readJson(pick(dir, c.meta)),
      model: c.kind === 'lgbm' ? fromCompact(readJson(pick(dir, c.model))) : readJson(pick(dir, c.model)),
    }))])),
  })).sort((a, b) => a.hours - b.hours);
  return { manifest, support, horizons };
}

/** Same rule as Murtada's pickModel: the smallest horizon at or beyond the time left, else the largest. */
export function pickHorizon(bundle, hoursUntilDeparture) {
  const h = hoursUntilDeparture ?? Infinity;
  return bundle.horizons.find(x => x.hours >= h) ?? bundle.horizons[bundle.horizons.length - 1];
}

export function validateProbability(value, label = 'model probability') {
  if (!Number.isFinite(value) || value < 0 || value > 1)
    throw Error(`PILOT_MODEL_PROBABILITY_INVALID:${label}`);
  return value;
}

function headProbability(comps, input) {
  let s = 0;
  for (const c of comps) {
    const x = featureVector(c.meta, input);
    const raw = c.kind === 'lgbm' ? lgbProbability(c.model, x) : hgbProbability(c.model, x);
    const calibrated = isotonic(c.meta.isotonic, raw);
    s += validateProbability(calibrated, c.kind + ' head');
  }
  return validateProbability(s / comps.length, 'ensemble head');
}

/** Hamza's out-of-support check: inputs seen too rarely in training are flagged, not silently scored as low risk. */
export function outOfSupport(bundle, input) {
  const { support, minimumSupport } = bundle.support;
  const keys = { carrier: input.carrier, origin: input.origin, dest: input.dest, route: `${input.origin}-${input.dest}` };
  return Object.entries(keys).filter(([k, v]) => (support[k][v] ?? 0) < minimumSupport[k]).map(([k]) => k);
}

/** Scores one flight. Returns calibrated probabilities per head and the support check. */
export function scoreCombined(bundle, input, hoursUntilDeparture) {
  const hz = pickHorizon(bundle, hoursUntilDeparture);
  const out = { modelVersion: bundle.manifest.version, horizonHours: hz.hours, outOfSupport: outOfSupport(bundle, input) };
  for (const [head, comps] of Object.entries(hz.heads)) out[head] = headProbability(comps, input);
  out.abstain = out.outOfSupport.length > 0;
  return out;
}
