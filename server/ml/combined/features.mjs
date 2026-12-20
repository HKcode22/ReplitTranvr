// Builds the combined model's input vector from what a live system knows at prediction time.
// Mirrors research/model-showdown/scripts/train_combined.py matrix() exactly (parity-tested).
const logit = p => { const q = Math.min(Math.max(p, 1e-4), 1 - 1e-4); return Math.log(q / (1 - q)); };
const WXCAT = { UNKNOWN: -1, VFR: 0, MVFR: 1, IFR: 2, LIFR: 3 };
const INB = ['none_known', 'prev_cancelled', 'left_0', 'left_1_15', 'left_15_30', 'left_30_60', 'left_60_120', 'left_120p',
  'late_0_15', 'late_15_30', 'late_30_60', 'late_60p', 'landed_0', 'landed_1_15', 'landed_15_30', 'landed_30_60', 'landed_60p'];
const SLK = ['unknown', 'lt_0', '0_15', '15_30', '30_60', '60p'];
const DEP_SIDES = new Set(['o_today', 'd_today', 'o_hour', 'd_hour', 'oc_today', 'x_up_today', 'x_up_hour']);

/**
 * input: {
 *  carrier, origin, dest, flight (e.g. "AA100"), date "YYYY-MM-DD", depMin (local minutes after midnight), distanceMiles,
 *  recent: {n, disrupted}                       // flight number's last 14 days (departed 15+ late or cancelled)
 *  inboundBucket, inboundDelayMin, slackBucket, // plane's previous leg as of now (see INB / SLK)
 *  chainDelayMin, chainCancelled,               // earlier legs of the plane today
 *  counts: { o_today:{n,bad}, d_today, o_hour, d_hour, oc_today, o_arr_today, o_arr_hour, d_arr_today, d_arr_hour, x_up_today, x_up_hour },
 *  weather: { wxo:{cat,ts,fz,windy}, wxd:{...}, wxfo:{cat,ts,fz,windy,tts,tifr}, wxfd:{...} },
 *  extra: { x_origin_bank, x_dest_arr_bank, x_origin_daily_deps, x_o_canc_today, x_oc_canc_today, x_d_canc_today,
 *           h_origin_hour_deps, h_carrier_origin_hour_deps, h_route_day_deps }   // as defined in build_features.py
 * }
 */
export function featureVector(meta, input) {
  const prior = meta.prior, priorBad = meta.prior_bad, enc = meta.encodings;
  const route = `${input.origin}-${input.dest}`;
  const keys = { carrier: input.carrier, origin: input.origin, dest: input.dest, route, flight: input.flight };
  const v = {};
  for (const k of ['carrier', 'origin', 'dest', 'route', 'flight']) v[`enc_${k}`] = logit(enc[k][keys[k]] ?? prior);
  const rn = input.recent?.n ?? 0, rd = input.recent?.disrupted ?? 0;
  v.recent_rate = logit((rd + 5 * prior) / (rn + 5)); v.recent_log_n = Math.log1p(rn);
  const d = new Date(input.date + 'T00:00:00Z');
  v.log_distance = Math.log1p(input.distanceMiles ?? 0); v.hour = Math.min(23, Math.floor(input.depMin / 60));
  v.dow = (d.getUTCDay() + 6) % 7; v.month = d.getUTCMonth() + 1;
  v.log_inbound_est = Math.log1p(input.inboundDelayMin ?? 0);
  v.inbound_bucket = Math.max(0, INB.indexOf(input.inboundBucket ?? 'none_known'));
  v.slack_bucket = Math.max(0, SLK.indexOf(input.slackBucket ?? 'unknown'));
  v.log_chain_delay = Math.log1p(input.chainDelayMin ?? 0); v.chain_canc = input.chainCancelled ? 1 : 0;
  for (const [s, c] of Object.entries(input.counts ?? {})) {
    const p = DEP_SIDES.has(s) ? priorBad : prior;
    v[`${s}_rate`] = logit(((c.bad ?? 0) + 10 * p) / ((c.n ?? 0) + 10)); v[`${s}_log_n`] = Math.log1p(c.n ?? 0);
  }
  for (const [side, w] of Object.entries(input.weather ?? {})) {
    v[`${side}_cat`] = WXCAT[w.cat] ?? -1;
    for (const f of ['ts', 'fz', 'windy', 'tts', 'tifr']) if (f in w) v[`${side}_${f}`] = w[f] ? 1 : 0;
  }
  for (const [k, x] of Object.entries(input.extra ?? {})) v[k] = x ?? NaN;   // null or missing = unknown, as in training (NaN)
  v.dep_min = input.depMin;
  return meta.features.map(name => (name in v ? Math.fround(v[name]) : NaN));
}
