// Scores watched flights with combined model v2 and freezes the 24, 6 and 2 hour scores before departure.
// Frozen scores are append-only and hash-chained, so a score cannot be changed after its flight leaves
// (the same rule as the research tests: predictions are hashed before any outcome is read).
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadCombined, scoreCombined } from '../ml/combined/combined-model.mjs';
import { featureVector } from '../ml/combined/features.mjs';
import { canonical, sha256, HOUR } from './util.mjs';
import { readJson, writeJson, appendJsonl } from './store.mjs';

export const HORIZONS = [24, 6, 2];
export const FREEZE_WINDOW_H = 0.75;   // a horizon is due from H hours before departure until H - 0.75
export const MODEL_DIR = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'models', 'combined', 'v2');

let cached = null;
export const loadModel = (dir = MODEL_DIR) => (cached?.dir === dir ? cached.bundle : (cached = { dir, bundle: loadCombined(dir) }).bundle);

/** The frozen horizon due now, or null. */
export function dueHorizon(hoursLeft, frozen = []) {
  for (const H of HORIZONS) if (!frozen.includes(H) && hoursLeft <= H && hoursLeft > H - FREEZE_WINDOW_H) return H;
  return null;
}
/** Horizons that were never frozen and can no longer be (the feed was off at the time). */
export const missedHorizons = (hoursLeft, frozen = []) => HORIZONS.filter(H => !frozen.includes(H) && hoursLeft <= H - FREEZE_WINDOW_H);

/** Share of the model's own inputs that are known (not NaN) for this flight, per head at this horizon. */
export function inputCoverage(bundle, input, H) {
  const hz = bundle.horizons.find(h => h.hours === H) ?? bundle.horizons.at(-1);
  const meta = hz.heads.dot[0].meta;
  const v = featureVector(meta, input);
  const known = v.filter(x => !Number.isNaN(x)).length;
  return { known, total: v.length, share: known / v.length };
}

/** Scores with the horizon model chosen by time left (the rolling advisor view) or a fixed horizon (frozen). */
export function score(bundle, input, hoursLeft, fixedH) {
  const s = scoreCombined(bundle, input, fixedH ?? hoursLeft);
  return { ...s, coverage: inputCoverage(bundle, input, s.horizonHours) };
}

/**
 * Appends one frozen score. record: { flightKey, tripIds, horizon, scoredAt, departure, input, missing, score }.
 * Returns the stored row with its chain hash.
 */
export async function freeze(store, record) {
  const head = await readJson(store, 'scores/head.json', { hash: 'genesis', count: 0 });
  const body = { ...record, prevHash: head.hash };
  const hash = sha256(canonical(body));
  const row = { ...body, hash };
  const day = new Date(record.scoredAt).toISOString().slice(0, 10);
  await appendJsonl(store, `scores/${day}.jsonl`, [row]);
  await writeJson(store, 'scores/head.json', { hash, count: head.count + 1, last: row.flightKey + '@' + row.horizon });
  return row;
}

/** Re-checks the chain over every stored score; returns {ok, count, brokenAt}. */
export async function verifyChain(store) {
  const files = (await store.list('scores/')).filter(f => f.endsWith('.jsonl'));
  let prev = 'genesis', count = 0;
  for (const f of files) {
    for (const line of ((await store.read(f)) ?? '').split('\n').filter(Boolean)) {
      const row = JSON.parse(line);
      const { hash, ...body } = row;
      if (row.prevHash !== prev || sha256(canonical(body)) !== hash) return { ok: false, count, brokenAt: `${f}#${count}` };
      prev = hash; count++;
    }
  }
  const head = await readJson(store, 'scores/head.json', { hash: 'genesis', count: 0 });
  return { ok: head.hash === prev && head.count === count, count };
}

export const hoursBetween = (a, b) => (b - a) / HOUR;
