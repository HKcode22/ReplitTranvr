// Dec 27: where every live model input comes from. Karim's rule for the live test:
// every input is real live data, each score records its source, when we received it
// and the time the data describes, and a flight with any input missing is not scored.

/** Source and endpoint for each input family. Times come from buildInput's sourceTimes. */
export const INPUT_FAMILIES = Object.freeze({
  targetFlight: { source: 'AeroDataBox', endpoint: '/flights/airports/iata/{airport}/{from}/{to} or /flights/number/{number}/{date}' },
  airportBoards: { source: 'AeroDataBox', endpoint: '/flights/airports/iata/{airport}/{from}/{to}' },
  flightHistory: { source: 'AeroDataBox', endpoint: '/flights/number/{number}/{from}/{to}' },
  planeLegs: { source: 'AeroDataBox', endpoint: '/flights/reg/{registration}/{date}' },
  inboundLeg: { source: 'AeroDataBox', endpoint: '/flights/reg/{registration}/{date}' },
  aircraft: { source: 'AeroDataBox', endpoint: '/aircrafts/reg/{registration}' },
  weatherOrigin: { source: 'aviationweather.gov', endpoint: '/api/data/metar and /api/data/taf' },
  weatherDest: { source: 'aviationweather.gov', endpoint: '/api/data/metar and /api/data/taf' },
  faaAdvisories: { source: 'FAA ATCSCC', endpoint: 'https://www.fly.faa.gov/adv/adv_list and /adv/adv_otherdis' },
  faaPlans: { source: 'FAA ATCSCC operations plan', endpoint: 'https://www.fly.faa.gov/adv/adv_list and /adv/adv_otherdis' },
  nwsOrigin: { source: 'Iowa Environmental Mesonet (NWS SPC and VTEC)', endpoint: '/json/spcoutlook.py and /json/vtec_events_bypoint.py' },
  nwsDest: { source: 'Iowa Environmental Mesonet (NWS SPC and VTEC)', endpoint: '/json/spcoutlook.py and /json/vtec_events_bypoint.py' },
  nwsInboundOrigin: { source: 'Iowa Environmental Mesonet (NWS SPC and VTEC)', endpoint: '/json/spcoutlook.py and /json/vtec_events_bypoint.py' },
  ownOutcomeLog: { source: 'Travnr outcome log built from AeroDataBox boards', endpoint: 'local log' },
  nationalFeed: { source: 'Travnr national feed (AeroDataBox boards, top 30 US airports)', endpoint: 'not built yet' },
  aircraftModelCode: { source: 'FAA aircraft registry + the training 80-model list rebuilt from US DOT on-time counts (models/combined/aircraft-model)', endpoint: 'needs FAA_REGISTRY_ZIP or FAA_REGISTRY_DOWNLOAD' },
  modelEncoding: { source: 'saved model artifact (training-time encodings)', endpoint: 'models/combined/v3' },
});

const RULES = [
  [/^enc_/, 'modelEncoding'],
  [/^(recent_rate|recent_log_n|z_ftyp_seats|z_ftyp_age)$/, 'flightHistory'],
  [/^(log_distance|hour|dow|month|dep_min|h_days_to_holiday)$/, 'targetFlight'],
  [/^(log_inbound_est|inbound_bucket|slack_bucket|log_chain_delay|chain_canc|z_legs_today|z_prev_.*|z_in_turn|z_in_left|z_in_depdelay|z_in_overdue|z_in_late_vs_turn)$/, 'planeLegs'],
  [/^z_in_o_(gs|gdp|dly|dly_avg|prog24)$/, 'faaAdvisories'],
  [/^z_(o|d|in_o)_plan$/, 'faaPlans'],
  [/^z_in_o_(spc|nws_.*)$/, 'nwsInboundOrigin'],
  [/^(z_o_|z_d_|z_nas_)/, null], // split below
  [/^wx(o|fo)_/, 'weatherOrigin'],
  [/^wx(d|fd)_/, 'weatherDest'],
  [/^(z_seats|z_age|z_eng|z_mfr)$/, 'aircraft'],
  [/^z_model$/, 'aircraftModelCode'],
  [/^(z_tail30_.*|z_tail7_rate|z_type60_.*|z_ftyp_type60|z_car_.*)$/, 'nationalFeed'],
  [/^(z_org_d1_.*|z_dst_d1_.*|z_orgcar_d1_.*|z_pad|z_pad_ratio|z_org_taxiout30|z_org_hour_vs_typ|z_dst_arrhour_vs_typ|z_org_day_vs_typ)$/, 'ownOutcomeLog'],
  [/^(o_|d_|oc_|x_|h_origin|h_carrier|h_route)/, 'airportBoards'],
];

/** Input family for one saved-model feature name. */
// Recognize posted FAA plans before the broad z_o_/z_d_ advisory prefix.
// Otherwise an unknown posting clock appears as an advisory gap, obscuring
// source-specific readiness and source-outage routing diagnostics.
export function featureFamily(name) {
  if (/^z_(?:o|d|in_o)_plan$/.test(name)) return 'faaPlans';
  if (/^z_(o|d)_(spc|nws_.*)$/.test(name)) return name.startsWith('z_o_') ? 'nwsOrigin' : 'nwsDest';
  if (/^(z_o_|z_d_|z_nas_)/.test(name)) return 'faaAdvisories';
  for (const [re, fam] of RULES) if (fam && re.test(name)) return fam;
  return 'unmapped';
}

/** Model inputs a score would be missing: unknown numbers, silent defaults and
 * malformed encodings in any saved component, from the all-head coverage audit. */
export function missingModelInputs(coverageByHead) {
  const names = new Set();
  for (const head of Object.values(coverageByHead ?? {}))
    for (const list of [head?.nonFiniteFeatureNames, head?.implicitDefaultNames, head?.structuralWarningNames])
      for (const n of list ?? []) names.add(n);
  return [...names].sort();
}

/** Families of the missing inputs, for a short log line. */
export function missingFamilies(names) {
  const out = {};
  for (const n of names) { const f = featureFamily(n); (out[f] ??= []).push(n); }
  return out;
}

/** Per-family provenance for a frozen score: source, endpoint, fetched-at and data time (ISO UTC). */
export function inputProvenance(sourceTimes, boardReceipts = []) {
  // Source receipt and original data/issuance times are distinct evidence.
  // Invalid JavaScript dates cannot be rendered as a truthful ISO UTC clock.
  const iso = t => Number.isSafeInteger(t) && t >= 0 && t <= 8_640_000_000_000_000
    ? new Date(t).toISOString() : null;
  const out = {};
  for (const [family, times] of Object.entries(sourceTimes ?? {})) {
    const meta = INPUT_FAMILIES[family] ?? { source: 'unknown', endpoint: 'unknown' };
    // Never rewrite a METAR observation as a provider receipt, or infer an
    // original source timestamp solely because the payload was fetched.
    const fetchedAt = times.receivedAt ?? times.fetchedAt ?? null;
    const dataTime = times.dataTime ?? times.observedAt ?? times.latestSignedAt ?? null;
    out[family] = { ...meta, ...(typeof times.source === 'string' ? { source: times.source } : {}),
      ...(typeof times.endpoint === 'string' ? { endpoint: times.endpoint } : {}),
      ...(typeof times.list === 'string' ? { list: times.list } : {}), fetchedAt: iso(fetchedAt), dataTime: iso(dataTime),
      ...(Number.isFinite(times.forecastIssuedAt) ? { forecastIssuedAt: iso(times.forecastIssuedAt) } : {}),
      ...(Number.isFinite(times.latestSignedAt) ? { latestSignedAt: iso(times.latestSignedAt) } : {}) };
  }
  if (boardReceipts.length) out.airportBoards = { ...INPUT_FAMILIES.airportBoards,
    pulls: boardReceipts.map(r => ({ airport: r.airport, date: r.date, half: r.half, fetchedAt: iso(r.pulledAt) })) };
  return out;
}

// Dec 27: which saved-model inputs each source gap leaves unknown. A gap matters only
// when the head scoring this horizon uses one of its inputs (the 24 h heads, for example,
// never use the inbound plane's state, so an unfetched rotation is not a gap there).
const GAP_FEATURES = [
  ['destination scheduled arrival', /^(wxfd_|d_arr_|x_dest_arr_bank$|z_d_)/],
  ['origin board', /^(o_today|o_hour|oc_today|o_arr_|x_origin|x_o_canc|x_oc_canc|h_origin|h_carrier|h_route)/],
  ['destination departure board', /^(d_today|d_hour|x_d_canc)/],
  ['destination board', /^(d_arr_|x_dest_arr_bank$)/],
  ['origin schedule bank', /^x_origin_bank$/],
  ['origin schedule hour', /^h_(origin|carrier_origin)_hour_deps$/],
  ['origin schedule day', /^(x_origin_daily_deps|h_route_day_deps)$/],
  ['destination schedule bank', /^x_dest_arr_bank$/],
  ['plane legs today', /^(z_legs_today|log_chain_delay|chain_canc|z_in_(turn|left|depdelay|overdue|late_vs_turn))$/],
  ['inbound previous departure state', /^(log_inbound_est|inbound_bucket|slack_bucket|z_in_)/],
  ['inbound origin board', /^x_up_/], ['inbound upstream source', /^x_up_/],
  ['wxo', /^wxo_/], ['wxd', /^wxd_/], ['wxfo', /^wxfo_/], ['wxfd', /^wxfd_/],
  ['FAA advisories', /^(z_o_(gs|gdp|dly|prog24)|z_d_(gs|gdp|dly|prog24)|z_nas_)/],
  ['FAA plan posting times', /^z_(o|d)_plan$/],
  ['NWS SPC origin', /^z_o_spc$/], ['NWS VTEC origin', /^z_o_nws_/],
  ['NWS SPC destination', /^z_d_spc$/], ['NWS VTEC destination', /^z_d_nws_/],
  ['z_orgcar_d1', /^z_orgcar_d1_/], ['z_org_d1', /^z_org_d1_/], ['z_dst_d1', /^z_dst_d1_/],
  ['z_pad', /^z_pad/], ['z_org_taxiout30', /^z_org_taxiout30$/],
  ['z_org_hour_vs_typ', /^z_org_hour_vs_typ$/], ['z_dst_arrhour_vs_typ', /^z_dst_arrhour_vs_typ$/],
  ['z_org_day_vs_typ', /^z_org_day_vs_typ$/], ['z_car_day_vs_typ', /^z_car_day_vs_typ$/],
  ['z_car_d1', /^z_car_d1_/], ['z_car_d3', /^z_car_d3_/], ['z_car_*', /^z_car_/],
  ['z_tail', /^z_tail/], ['z_type60', /^z_type60_/], ['z_ftyp_type60', /^z_ftyp_type60$/], ['z_model', /^z_model$/],
  ['plane facts', /^z_(seats|age|eng|mfr)$/],
  ['flight number history', /^(recent_|z_ftyp_seats$|z_ftyp_age$)/],
  ['V3 inbound state partially unknown', /^z_in_(turn|left|depdelay|overdue|late_vs_turn)$/],
  ['V3 predecessor-origin FAA plan posting times', /^z_in_o_plan$/],
  ['V3 predecessor-origin FAA unknown', /^z_in_o_(gs|gdp|dly|dly_avg|prog24)$/],
  ['V3 predecessor-origin NWS unknown', /^z_in_o_(spc|nws_)/],
];

/** Gaps that leave at least one of these model inputs unknown. An unrecognized gap always counts. */
export function relevantGaps(gaps, featureNames) {
  const names = [...featureNames];
  return gaps.filter(g => {
    const rule = GAP_FEATURES.find(([label]) => g.startsWith(label));
    return !rule || names.some(n => rule[1].test(n));
  });
}

/** Every input name the saved heads use at one horizon. */
export function horizonFeatures(bundle, hours) {
  const hz = bundle.horizons.find(h => h.hours === hours) ?? bundle.horizons.at(-1);
  return new Set(Object.values(hz.heads).flat().flatMap(c => c.meta.features));
}
