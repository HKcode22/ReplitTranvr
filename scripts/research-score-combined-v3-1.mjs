// Additive research candidate. Reuses the saved v3 weights and source-clock gate.
import {researchScoreCombinedAsOf} from './research-score-combined-asof.mjs';

const PLAN_KEYS = ['z_o_plan', 'z_d_plan', 'z_in_o_plan'];
const MAX_AGE_MS = 18 * 60 * 60 * 1000;

function epoch(value) {
  if (typeof value !== 'string' ||
      !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z$/.test(value)) return NaN;
  const time = Date.parse(value);
  const canonical = value.length === 20 ? value.slice(0, -1) + '.000Z' : value;
  return Number.isFinite(time) && new Date(time).toISOString() === canonical ? time : NaN;
}

/** Select a witnessed plan level for one feature. Null means unknown. */
export function qualifiedPlanValue(batch, airport, cutoff) {
  if (!Number.isFinite(cutoff) || !/^[A-Z]{3}$/.test(airport ?? '') ||
      batch?.complete !== true || !Array.isArray(batch.rows) ||
      !Number.isFinite(epoch(batch.proof?.durableAtUtc)) ||
      epoch(batch.proof.durableAtUtc) > cutoff) return null;
  const received = epoch(batch.proof.receivedAtUtc);
  if (!Number.isFinite(received)) return null;
  let latest = -Infinity;
  const eligible = [];
  for (const row of batch.rows) {
    const posted = epoch(row?.postedAtUtc);
    const signed = epoch(row?.signedAtUtc);
    if (posted > cutoff || signed < cutoff - MAX_AGE_MS) continue;
    // A potentially current row with an uncertain clock can supersede a
    // known plan. Silence and an explicit zero are different evidence.
    if (!Number.isFinite(signed) || !Number.isFinite(posted) ||
        signed > posted || posted > received ||
        typeof row.airport !== 'string' || !/^[A-Z]{3}$/.test(row.airport) ||
        ![0, 1, 2].includes(row.level)) return null;
    latest = Math.max(latest, signed);
    eligible.push({signed, airport: row.airport, level: row.level});
  }
  if (!Number.isFinite(latest)) return null;
  const levels = new Set(eligible.filter(row => row.signed === latest &&
    row.airport === airport).map(row => row.level));
  if (levels.size > 1) return null;
  const [level] = levels;
  return level === undefined ? 0 : level + 1;
}

export function researchScoreCombinedV31(bundle, input, proofs, config, plans = {}) {
  if (bundle?.manifest?.version !== 'travnr-combined-v3') {
    throw Error('V3.1 research candidate requires the saved V3 weights');
  }
  const cutoff = epoch(config?.scheduledDepartureUtc) - config?.horizonMinutes * 60_000;
  if (!input || typeof input !== 'object' || Array.isArray(input) ||
      (input.extra !== undefined &&
       (!input.extra || typeof input.extra !== 'object' || Array.isArray(input.extra))) ||
      !proofs || typeof proofs !== 'object' || Array.isArray(proofs)) {
    throw Error('V3.1 research candidate requires a model input and proof map');
  }
  const extra = {...input.extra};
  const qualifiedProofs = {...proofs};
  const airports = [input.origin, input.dest, plans.inboundOrigin];
  for (const [index, key] of PLAN_KEYS.entries()) {
    const path = 'extra.' + key;
    const batch = index === 2 ? plans.inbound : plans.flight;
    const value = qualifiedPlanValue(batch, airports[index], cutoff);
    delete extra[key];
    delete qualifiedProofs[path];
    if (value !== null) {
      extra[key] = value;
      qualifiedProofs[path] = batch.proof;
    }
  }
  const result = researchScoreCombinedAsOf(bundle, {...input, extra}, qualifiedProofs, config);
  const planStatus = Object.fromEntries(PLAN_KEYS.map(key => [key,
    result.includedInputPaths?.includes('extra.' + key) ? 'DECLARED_ASOF_PLAN_INPUT' : 'UNKNOWN',
  ]));
  return {
    ...result,
    candidateVersion: 'travnr-combined-v3.1-faa-plan-research',
    planStatus,
  };
}
