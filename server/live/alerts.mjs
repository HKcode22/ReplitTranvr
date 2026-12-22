// What a TravelPlex advisor sees when a watched flight looks risky, and how it hands off to the rules engine.
// Advisor-only: nothing here contacts a traveler, books, rebooks or changes a ticket. The advisor decides.
// The cut-offs are starting points for the shadow pilot, not validated alert thresholds (PILOT_CONTRACT.md):
// on the sealed April/June 2026 check, flights v2 scored 0.6 or higher for "15+ minutes late, cancelled or
// diverted" were disrupted 84% of the time at 2 h, 70% at 6 h and 65% at 24 h (round2 sealed grade, no-blank-tail).
// Cut-offs for the cancellation and 60+ minute heads are set after the first two weeks of shadow scores.

export const LEVELS = { act: 3, watch: 2, normal: 1, unscored: 0 };
export const THRESHOLDS = {
  act: { material: 0.5, cancel: 0.25, dot: 0.8 },
  watch: { material: 0.3, cancel: 0.12, dot: 0.6 },
  lowCoverage: 0.75,
};
// Honest contemporary research status, not per-flight precision borrowed from old
// DOT-only retrospective cohorts. Actual airline/source receipts are unqualified.
const RESEARCH_PRECISION_NOTE =
  'Historical research only: no independently verified original T-minus flight/source receipts or TravelPlex advisor-trial precision for this flight.';

export function inconsistentNestedRiskHeads(s) {
  return Boolean(s && ['dot','material','cancel'].every(k=>
    typeof s[k]==='number'&&Number.isFinite(s[k])&&s[k]>=0&&s[k]<=1) &&
    (s.cancel>s.material+1e-10 || s.cancel>s.dot+1e-10));
}
export function levelOf(s, th = THRESHOLDS) {
  // A missing, NaN, invalid or logically contradictory trained probability
  // must never masquerade as ordinary low risk or a credible alert.
  if (!s || s.abstain || ['dot', 'material', 'cancel'].some(k =>
    typeof s[k] !== 'number' || !Number.isFinite(s[k]) || s[k] < 0 || s[k] > 1) ||
    inconsistentNestedRiskHeads(s)) return 'unscored';
  const hit = t => s.material >= t.material || s.cancel >= t.cancel || s.dot >= t.dot;
  return hit(th.act) ? 'act' : hit(th.watch) ? 'watch' : 'normal';
}

/** Plain-language reasons from the inputs the model saw (facts, not a model explanation). */
export function reasons(input) {
  const out = [];
  const x = input.extra ?? {}, c = input.counts ?? {}, w = input.weather ?? {};
  const b = input.inboundBucket ?? '';
  if (b === 'prev_cancelled') out.push('The plane\'s previous flight was cancelled.');
  else if (/^(late|left|landed)_(30|60|120)/.test(b) || /_(60p|120p)$/.test(b)) out.push(`The plane's previous flight is running about ${Math.round(input.inboundDelayMin)} minutes late.`);
  if (x.z_o_gs >= 1) out.push(`FAA ground stop in effect at ${input.origin}.`);
  else if (x.z_o_gs === 0.5) out.push(`FAA proposed a ground stop at ${input.origin}.`);
  if (x.z_d_gs >= 1) out.push(`FAA ground stop in effect at ${input.dest}.`);
  if (x.z_o_gdp > 0) out.push(`FAA delay program at ${input.origin}${x.z_o_gdp_avg ? `, average delay ${Math.round(x.z_o_gdp_avg)} minutes` : ''}.`);
  if (x.z_d_gdp > 0) out.push(`FAA delay program at ${input.dest}${x.z_d_gdp_avg ? `, average delay ${Math.round(x.z_d_gdp_avg)} minutes` : ''}.`);
  for (const [side, apt] of [['o', input.origin], ['d', input.dest]]) {
    const warn = ['winter', 'svr', 'wind', 'fog', 'trop', 'flood'].filter(k => x[`z_${side}_nws_${k}`] >= 2);
    if (warn.length) out.push(`NWS ${warn.map(k => ({ winter: 'winter weather', svr: 'severe storm', wind: 'wind', fog: 'fog', trop: 'tropical', flood: 'flood' })[k]).join(' and ')} watch or warning near ${apt}.`);
    if (x[`z_${side}_spc`] >= 3) out.push(`Storm Prediction Center risk of severe storms near ${apt}.`);
  }
  for (const [k, apt] of [['wxfo', input.origin], ['wxfd', input.dest]]) {
    const f = w[k] ?? {};
    if (f.tts || f.ts) out.push(`Thunderstorms forecast at ${apt} around flight time.`);
    else if (f.cat === 'LIFR' || f.cat === 'IFR' || f.tifr) out.push(`Low clouds or poor visibility forecast at ${apt} around flight time.`);
    else if (f.fz) out.push(`Snow or freezing precipitation forecast at ${apt}.`);
  }
  const rate = s => (s?.n ?? 0) >= 10 ? s.bad / s.n : null;
  const o = rate(c.o_today);
  if (o !== null && o >= 0.35) out.push(`${Math.round(o * 100)}% of departures from ${input.origin} so far today left late or were cancelled.`);
  if (x.x_o_canc_today >= 0.05) out.push(`Cancellations are building at ${input.origin} today.`);
  if (x.z_prev_last_arr_late === 1) out.push('The plane finished late last night.');
  return [...new Set(out)].slice(0, 4);
}

/** Suggested disruption cause for the rules check (the advisor confirms it). */
export function suggestedCause(input) {
  const x = input.extra ?? {}, w = input.weather ?? {};
  const weather = ['wxo', 'wxd', 'wxfo', 'wxfd'].some(k => w[k]?.ts || w[k]?.tts || w[k]?.fz || w[k]?.cat === 'IFR' || w[k]?.cat === 'LIFR') ||
    ['o', 'd'].some(s => x[`z_${s}_spc`] >= 3 || ['winter', 'svr', 'wind', 'fog', 'trop'].some(k => x[`z_${s}_nws_${k}`] >= 2));
  if (weather) return 'weather';
  if (x.z_o_gs > 0 || x.z_d_gs > 0 || x.z_o_gdp > 0 || x.z_d_gdp > 0) return 'air_traffic_control';
  return 'unknown';
}

/**
 * Builds the advisor alert for one watched flight from its latest score.
 * trip: booking-index trip ({id, flights}); flightIndex: which flight of the trip.
 */
export function buildAlert({ trip, flightIndex, leg, score, input, missing, scoredAt, frozen }) {
  const level = levelOf(score);
  // The previous single DOT-head fraction could hide sparse cancellation/material
  // model inputs. Use the least-complete head when the full saved-model audit is present.
  const shares=score?.coverageByHead ? ['dot','cancel','material'].map(h=>score.coverageByHead[h]?.share) : null;
  const implicitSourceUnknown=score?.coverageByHead ?
    ['dot','cancel','material'].some(h=>Array.isArray(
      score.coverageByHead[h]?.implicitDefaultNames)&&
      score.coverageByHead[h].implicitDefaultNames.some(name=>
        ['log_inbound_est','inbound_bucket','slack_bucket',
         'log_chain_delay','chain_canc'].includes(name))) : false;
  const malformedNumericSource=score?.coverageByHead ?
    ['dot','cancel','material'].some(h=>
      (score.coverageByHead[h]?.structuralWarningCount??0)>0) : false;
  const lowData=Boolean(implicitSourceUnknown || malformedNumericSource || (shares ?
    shares.some((share,i)=>{
      const h=['dot','cancel','material'][i],card=score.coverageByHead[h];
      const explicit=card?.explicitInputShare;
      return !Number.isFinite(share)||share<THRESHOLDS.lowCoverage||
        (explicit!==undefined&&(!Number.isFinite(explicit)||
          explicit<THRESHOLDS.lowCoverage));
    }) : (score?.coverage ? score.coverage.share < THRESHOLDS.lowCoverage : true)));
  const pct = p => p >= 0.995 ? 'over 99%' : p < 0.005 ? 'under 1%' : `${Math.round(p * 100)}%`;
  const H = score?.horizonHours;
  const headline = level === 'unscored'
    ? (score?.abstain
      ? 'Not scored: this route, airport or airline was too rare in the training data. Check the flight by hand.'
      : (inconsistentNestedRiskHeads(score)
        ? 'Not scored: cancellation risk exceeds a broader disruption risk. Model outputs disagree; check manually.'
        : 'Not scored: one or more model probabilities were missing or invalid. Check the flight by hand.'))
    : `${pct(score.dot)} chance of 15+ minutes late, cancelled or diverted; ${pct(score.material)} of cancelled or 60+ minutes late; ${pct(score.cancel)} of cancelled.`;
  const cause = input ? suggestedCause(input) : 'unknown';
  return {
    id: `${trip?.id ?? 'watch'}:${flightIndex}:${leg.key}`,
    tripId: trip?.id ?? null, flightIndex, flight: leg.flight, marketing: leg.marketing !== leg.carrier ? `${leg.marketing}${leg.digits}` : null,
    origin: leg.origin, dest: leg.dest, schedDep: leg.schedDep, status: leg.status, estDep: leg.estDep,
    level, lowData, headline, horizonHours: H ?? null, scoredAt, frozenHorizons: frozen ?? [],
    precisionNote: level!=='unscored' ? RESEARCH_PRECISION_NOTE : null,
    reasons: input ? reasons(input) : [],
    missingInputs: missing ?? [],
    coverage: score?.coverage ?? null,
    coverageByHead: score?.coverageByHead ?? null,
    actions: actionsFor(level, lowData),
    rulesCheck: trip ? {
      // Handed to the private booking review's rules check (server/booking/rules-routes.mjs); the advisor adds the
      // ticket facts and the options they find in the GDS. Nothing is booked or changed.
      tripId: trip.id,
      check: { affectedFlight: flightIndex, disruption: { kind: 'predicted_disruption', status: 'predicted', cause } },
      causeNote: cause === 'unknown' ? 'No clear cause yet; confirm with the airline.' : `Suggested cause ${cause.replace(/_/g, ' ')}, from the weather and FAA inputs; confirm with the airline before relying on it.`,
    } : null,
  };
}

export function actionsFor(level, lowData) {
  const a = {
    act: ['Look at the trip now and check the airline\'s current status and any travel waiver.',
      'Run the rebooking rules check with the ticket facts and two or three options from the GDS.',
      'Decide with the traveler\'s policy whether to rebook early, hold a backup, or wait. Travnr does not contact the traveler.'],
    watch: ['Keep an eye on this flight; it will be scored again before departure.',
      'If a waiver is posted, consider moving the traveler early while seats are open.'],
    normal: ['No action needed now.'],
    unscored: ['Check this flight by hand; the model has too little history for it.'],
  }[level];
  return lowData && level !== 'unscored' ? [...a, 'Some model inputs were missing or structurally invalid; verify the current airline/source facts before relying on this score.'] : a;
}

/**
 * Decides who gets told and how. Advisor screen always; email only for a change up to "act" (or a new "act"
 * after 6 hours), and only when ALERT_EMAIL_MODE is "send". Default "shadow" writes the email to the outbox only.
 */
export function deliveries(prev, alert, { mode = 'shadow', now = Date.now() } = {}) {
  const out = [{ channel: 'screen' }];
  const rose = alert.level === 'act' && (!prev || LEVELS[prev.level] < LEVELS.act || now - (prev.emailedAt ?? 0) > 6 * 3_600_000);
  if (rose) out.push({ channel: 'email', send: mode === 'send' });
  return out;
}

/** Plain-text advisor email (no traveler details: trip id, flight and times only). */
export function emailText(alert, { advisorUrl } = {}) {
  const t = new Date(alert.schedDep).toISOString().replace('T', ' ').slice(0, 16) + ' UTC';
  return {
    subject: `Travnr: ${alert.flight} ${alert.origin}-${alert.dest} looks at risk (${alert.level === 'act' ? 'act now' : 'watch'})`,
    text: [
      `${alert.flight} ${alert.origin} to ${alert.dest}, scheduled ${t}.`,
      alert.headline,
      ...alert.reasons.map(r => '- ' + r),
      '',
      ...alert.actions.map((a, i) => `${i + 1}. ${a}`),
      advisorUrl ? `\nOpen the advisor screen: ${advisorUrl}` : '',
      '\nTravnr pilot score. The advisor confirms everything in the GDS and with the airline before acting.',
    ].filter(x => x !== '').join('\n'),
  };
}
