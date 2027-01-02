import {advisorScheduleBinding} from '../booking/advisor-schedule-binding.mjs';
import {featureFamily} from './provenance.mjs';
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
// Model input completeness is an advisor-facing descriptive property only.
// No original source-issued/received clock, vendor rights or live GO follows.
const COVERAGE_HEADS=['dot','material','cancel'];
// Static, non-sensitive labels only: never send model feature names, provider
// event details, raw source values or PII to the advisor for this diagnostic.
const MODEL_GAP_FAMILY_LABELS=Object.freeze({
 faaAdvisories:'FAA advisories',faaPlans:'FAA plans',planeLegs:'Predecessor legs',
 weatherOrigin:'Origin weather',weatherDest:'Destination weather',
 flightHistory:'Historical flight inputs',aircraft:'Aircraft attributes',
 nationalFeed:'Network/airline history',targetFlight:'Schedule inputs',
 airportBoards:'Airport-board inputs',nwsOrigin:'Origin NWS context',
 nwsDest:'Destination NWS context',nwsInboundOrigin:'Inbound NWS context',
 modelEncoding:'Model encoding',ownOutcomeLog:'Prior historical outcomes',
 aircraftModelCode:'Aircraft model code'
});
export function advisorMissingModelFamilies(missingInputs){
 if(!Array.isArray(missingInputs)||missingInputs.length>1000)return [];
 const counts=new Map();
 const unique=new Set(missingInputs.filter(x=>typeof x==='string'&&x.length>0&&x.length<=80));
 for(const name of unique){
  const family=featureFamily(name);
  if(!Object.hasOwn(MODEL_GAP_FAMILY_LABELS,family))continue;
  const label=MODEL_GAP_FAMILY_LABELS[family];
  counts.set(label,(counts.get(label)||0)+1);
 }
 return [...counts].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0]))
  .slice(0,5).map(([family,missingModelInputs])=>({family,missingModelInputs}));
}
const asPct=v=>typeof v==='number'&&Number.isFinite(v)&&v>=0&&v<=1?Math.round(100*v):null;
const asCount=v=>Number.isSafeInteger(v)&&v>=0&&v<=1000000?v:null;
export function advisorModelInputEvidence(coverageByHead,missingInputs){
 const raw=coverageByHead&&typeof coverageByHead==='object'&&!Array.isArray(coverageByHead)?coverageByHead:{};
 const heads={};
 for(const name of COVERAGE_HEADS){
  const h=raw[name]&&typeof raw[name]==='object'&&!Array.isArray(raw[name])?raw[name]:{};
  heads[name]={modelFeatureCoveragePct:asPct(h.share),
   explicitFeatureCoveragePct:asPct(h.explicitInputShare),
   structuralWarnings:asCount(h.structuralWarningCount),
   nonfiniteFeatures:asCount(h.nonFiniteFeatureCount)};
 }
 const gaps=Array.isArray(missingInputs)&&missingInputs.length<=1000
   ?new Set(missingInputs.filter(x=>typeof x==='string'&&x.length<=80)).size:null;
 return {kind:'RETROSPECTIVE_MODEL_FEATURE_COMPLETENESS_ONLY',heads,
  distinctMissingInputIndicators:gaps,modelGapFamilies:advisorMissingModelFamilies(missingInputs),
  modelInputGapsAreNotProviderOutages:true,sourceFamilyOutageVerified:false,
  originalSourceClocksVerified:false,
  providerRightsVerified:false,prospectiveProbabilityValidated:false,bookingAuthority:false};
}

// Honest contemporary research status, not per-flight precision borrowed from old
// DOT-only retrospective cohorts. Actual airline/source receipts are unqualified.
const RESEARCH_PRECISION_NOTE =
  'Historical research only: no independently verified original T-minus flight/source receipts or TravelPlex advisor-trial precision for this flight.';

export function inconsistentNestedRiskHeads(s) {
  return Boolean(s && ['dot','material','cancel'].every(k=>
    typeof s[k]==='number'&&Number.isFinite(s[k])&&s[k]>=0&&s[k]<=1) &&
    (s.cancel>s.material+1e-10 || s.cancel>s.dot+1e-10));
}
/**
 * Jan 1 2027: per-horizon "15+ min late" (dot) alert lines, OFF unless LIVE_ALERT_DOT_LINES is set.
 * The shared dot lines (watch 0.6, act 0.8) suit 2 h; calibrated 24 h probabilities rarely reach 0.6
 * (Dec 30 live run: 2 of 26 late flights flagged at 24 h, though the riskiest tenth was 64% late).
 * Format "24:0.35/0.5,6:0.5/0.7" = horizon:watch/act. Other heads and horizons keep THRESHOLDS.
 */
export function parseDotLines(text) {
  if (text === undefined || text === null || text === '') return null;
  const out = {};
  for (const part of String(text).split(',')) {
    const m = /^\s*(2|6|24):(0?\.\d+|1)\/(0?\.\d+|1)\s*$/.exec(part);
    if (!m) throw Error('LIVE_ALERT_DOT_LINES must look like 24:0.35/0.5');
    const watch = Number(m[2]), act = Number(m[3]);
    if (!(watch > 0 && watch <= act && act <= 1)) throw Error('LIVE_ALERT_DOT_LINES needs 0 < watch <= act <= 1');
    out[m[1]] = { watch, act };
  }
  return out;
}
// A mistyped setting must not stop every alert: warn once and use the shared lines.
let warnedDotLines = null;
function configuredDotLines() {
  try { return parseDotLines(process.env.LIVE_ALERT_DOT_LINES); }
  catch (e) {
    if (warnedDotLines !== process.env.LIVE_ALERT_DOT_LINES) {
      warnedDotLines = process.env.LIVE_ALERT_DOT_LINES;
      console.error(`[alerts] ${e.message}. Using the shared alert lines.`);
    }
    return null;
  }
}
export function thresholdsFor(horizon, lines = configuredDotLines()) {
  const l = lines?.[String(horizon)];
  if (!l) return THRESHOLDS;
  return { ...THRESHOLDS, act: { ...THRESHOLDS.act, dot: l.act }, watch: { ...THRESHOLDS.watch, dot: l.watch } };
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

/** Research-source indications are NOT independently verified FAA, airline,
 * forecast or assigned-aircraft facts at a real T-minus decision cutoff. */
export function reasons(input) {
  if (!input || typeof input !== 'object') return [];
  const out=[], x=input.extra??{}, c=input.counts??{}, w=input.weather??{};
  const strong=(v,n)=>typeof v==='number'&&Number.isFinite(v)&&v>=n;
  const flag=v=>v===true||v===1;
  const b=input.inboundBucket??'';
  if (b==='prev_cancelled') out.push('Predecessor source input reports cancellation, but the current aircraft assignment is not verified.');
  else if ((/^(late|left|landed)_(30|60|120)/.test(b)||/_(60p|120p)$/.test(b)) &&
    strong(input.inboundDelayMin,0))
    out.push(`Unverified predecessor-leg delay indicator: approximately ${Math.round(input.inboundDelayMin)} minutes; aircraft assignment needs verification.`);
  if (strong(x.z_o_gs,1)) out.push(`Possible FAA ground-stop indicator at ${input.origin}.`);
  else if (x.z_o_gs===0.5) out.push(`Possible proposed FAA ground-stop indicator at ${input.origin}.`);
  if (strong(x.z_d_gs,1)) out.push(`Possible FAA ground-stop indicator at ${input.dest}.`);
  for (const [side,apt] of [['o',input.origin],['d',input.dest]]) {
    if (strong(x[`z_${side}_gdp`],Number.EPSILON)) {
      const avg=x[`z_${side}_gdp_avg`];
      out.push(`Possible FAA delay-program indicator at ${apt}${strong(avg,0)?`, input average ${Math.round(avg)} minutes`:''}.`);
    }
    const warn=['winter','svr','wind','fog','trop','flood'].filter(n=>strong(x[`z_${side}_nws_${n}`],2));
    if (warn.length)out.push(`NWS research input indicates possible ${warn.map(n=>({
      winter:'winter weather',svr:'severe storm',wind:'wind',fog:'fog',trop:'tropical',flood:'flood'
    })[n]).join(' and ')} advisory near ${apt}.`);
    if (strong(x[`z_${side}_spc`],3))out.push(`Severe-storm risk input near ${apt}.`);
  }
  for (const [side,apt] of [['wxfo',input.origin],['wxfd',input.dest]]) {
    const f=w[side]??{};
    if (flag(f.tts)||flag(f.ts))out.push(`Research forecast input suggests thunderstorms near ${apt} around flight time.`);
    else if (f.cat==='LIFR'||f.cat==='IFR'||flag(f.tifr))
      out.push(`Research forecast input suggests low cloud or poor visibility near ${apt}.`);
    else if (flag(f.fz))out.push(`Research forecast input suggests snow/freezing precipitation near ${apt}.`);
  }
  const rate=v=>Number.isSafeInteger(v?.n)&&v.n>=10&&Number.isSafeInteger(v?.bad)&&
    v.bad>=0&&v.bad<=v.n?v.bad/v.n:null;
  const o=rate(c.o_today);
  if (o!==null&&o>=.35)out.push(`Research count input indicates ${Math.round(o*100)}% disruptions at ${input.origin} so far today.`);
  if (strong(x.x_o_canc_today,.05))out.push(`Possible increased cancellation indicators at ${input.origin}.`);
  if (x.z_prev_last_arr_late===1)out.push('Unverified prior-day aircraft-arrival delay indicator.');
  return [...new Set(out)].slice(0,4).map(reason=>
    `Unverified historical source: ${reason} Confirm with current airline or original issued/received source.`);
}

/** Source-only possible cause for an explanatory advisor NOTE, not for an
 * airline-confirmed disruption or a ticket/waiver decision. */
export function suggestedCause(input) {
  const x = input.extra ?? {}, w = input.weather ?? {};
  const weather = ['wxo', 'wxd', 'wxfo', 'wxfd'].some(k => w[k]?.ts || w[k]?.tts || w[k]?.fz || w[k]?.cat === 'IFR' || w[k]?.cat === 'LIFR') ||
    ['o', 'd'].some(s => x[`z_${s}_spc`] >= 3 || ['winter', 'svr', 'wind', 'fog', 'trop'].some(k => x[`z_${s}_nws_${k}`] >= 2));
  if (weather) return 'weather';
  if (x.z_o_gs > 0 || x.z_d_gs > 0 || x.z_o_gdp > 0 || x.z_d_gdp > 0) return 'air_traffic_control';
  return 'unknown';
}

/** Any stored older advisor card may have prefilled historical FAA/weather
 * input as a *confirmed* ticket-policy disruption cause. Fail closed when
 * loading it for display or a rules-check request, without rewriting the
 * archive or trusting old client-controlled confidence flags. This helper
 * is deliberately pure and preserves the card's research score/level.
 */
export function researchOnlyAdvisorCard(alert) {
  if (!alert || typeof alert !== 'object') throw Error('PILOT_ADVISOR_CARD_INVALID');
  const original = alert.rulesCheck;
  const check = original?.check;
  // A legacy cached alert can disagree with its own "Not scored:" headline.
  // A stored act/watch level cannot override the explicit no-prediction state.
  const noScoreHeadline=typeof alert.headline==='string'&&alert.headline.startsWith('Not scored:');
  const level = noScoreHeadline ? 'unscored' :
    Object.hasOwn(LEVELS, alert.level) ? alert.level : 'unscored';
  // An unscored model must not carry a prediction-based ticket-policy handoff,
  // including when a legacy archived card retained an earlier rulesCheck.
  const rulesCheck = level !== 'unscored' && original && typeof original === 'object' && check && typeof check === 'object'
    ? {
        tripId: original.tripId,
        ...(typeof original.scheduleBinding==='string'&&/^[a-f0-9]{64}$/.test(original.scheduleBinding)?{scheduleBinding:original.scheduleBinding}:{}),
        check: {
          affectedFlight: check.affectedFlight,
          disruption: {kind:'predicted_disruption',status:'predicted',cause:'unknown'}
        },
        causeNote: 'Cause is UNKNOWN for policy checking. Historical model FAA/weather/inbound hints are not a verified airline action, current waiver or source receipt. Confirm with the airline before acting.'
      }
    : null;
  // A pre-existing stored advisor card may come from an older build that
  // presented a historical score or inferred cause as a live probability.
  // Re-label on READ only: retain the immutable stored record and its original
  // hash, but never republish an unqualified old headline to an advisor.
  // Preserve benign legacy research notes exactly (including idempotence of
  // old cached readback). Redact only demonstrably unsupported certainty:
  // nonempty pre-qualification percentage/probability, confirmation or
  // asserted live status. Source flags and policy causes still always downgrade.
  // A research/no-score prefix never authenticates appended certainty or booking claims.
  // This is a read-only display downgrade: the archived source stays immutable.
  const unsafeCertainty = typeof alert.headline === 'string' &&
    /\b(?:confirmed|guaranteed|definitely|verified live|real.time forecast|certain cancellation|customer approved|production ready|book now|rebook automatically)\b/i.test(alert.headline);
  // Do not accept a forged numeric risk estimate after a no-score prefix.
  // The legitimate generated no-score text mentions missing "probabilities"
  // without asserting any percentage, and must remain unchanged.
  const unsafeNoScorePercentage=noScoreHeadline&&/\b\d+(?:\.\d+)?\s*(?:%|percent\b)/i.test(alert.headline);
  const safeHeadline = typeof alert.headline === 'string' && alert.headline.trim().length > 0 &&
    alert.headline.length <= 1000 && !unsafeCertainty && !unsafeNoScorePercentage && (
      alert.headline.startsWith('Historical research model scores only—not validated live flight probabilities:') ||
      alert.headline.startsWith('Not scored:') ||
      !/%/.test(alert.headline));
  return {...alert,
    level,
    headline: safeHeadline ? alert.headline :
      'Archived unqualified model alert: its original headline is not a validated live flight probability, confirmed disruption, or verified airline status. Review manually.',
    lowData: level === 'unscored' ? true : safeHeadline ? Boolean(alert.lowData) : true,
    precisionNote: level === 'unscored' ? null : RESEARCH_PRECISION_NOTE,
    // Older saved cards could contain historically asserted or live-sounding
    // causal explanations and action instructions. Preserve original storage
    // but only return our constrained source-unverified reason contract and
    // current human-only advisor instructions.
    reasons: Array.isArray(alert.reasons) ? alert.reasons.filter(reason =>
      typeof reason === 'string' &&
      reason.startsWith('Unverified historical source: ') &&
      reason.endsWith('Confirm with current airline or original issued/received source.') &&
      !/\b(?:confirmed|guaranteed|certified|proven)\b/i.test(reason)).slice(0,4) : [],
    actions: actionsFor(level, level === 'unscored' ? true : safeHeadline ? Boolean(alert.lowData) : true),
    modelInputEvidence:advisorModelInputEvidence(alert.coverageByHead,alert.missingInputs),
    researchOnly:true,
    qualifiedLivePrediction:false,
    sourceReceiptsIndependentlyVerified:false,
    partnerOutboundApproved:false,
    rulesCheck
  };
}

/**
 * Freshness is separate from basic research-only sanitization. The feed may
 * have stopped, a prior score may have expired, or departure may have passed
 * before the next read. Do not redisplay a stale 2026 research score as "Act
 * now" or open a policy handoff from it. Never alter the durable source.
 */
export function advisorReadbackCard(alert, at = Date.now()) {
  const safe = researchOnlyAdvisorCard(alert);
  // Three hours exceeds the feed's usual 120-minute rolling refresh while
  // allowing short scheduler delays. It is NOT independent source validity.
  const stale = !Number.isFinite(at) ||
    !Number.isFinite(safe.scoredAt) || !Number.isFinite(safe.schedDep) ||
    safe.scoredAt > at || safe.scoredAt >= safe.schedDep ||
    at - safe.scoredAt > 3 * 3_600_000 || at >= safe.schedDep;
  if (!stale) return safe;
  return {...safe, level:'unscored', lowData:true, staleResearchScore:true,
    headline:'This historical research score is stale or the scheduled departure has passed. Ignore its previous risk level and verify the flight directly with the airline.',
    reasons:[],actions:['Check the current airline flight status and actual disruption with an authorized source; do not act on this old model score.'],
    precisionNote:null,rulesCheck:null};
}

/**
 * Builds the advisor alert for one watched flight from its latest score.
 * trip: booking-index trip ({id, flights}); flightIndex: which flight of the trip.
 */
export function buildAlert({ trip, flightIndex, leg, score, input, missing, scoredAt, frozen }) {
  const level = levelOf(score, thresholdsFor(score?.horizonHours));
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
      (score.coverageByHead[h]?.structuralWarningCount??0)>0 ||
      (score.coverageByHead[h]?.nonFiniteFeatureCount??0)>0) : false;
  const validShare = v => typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= 1;
  const lowData=Boolean(implicitSourceUnknown || malformedNumericSource || (shares ?
    shares.some((share,i)=>{
      const h=['dot','cancel','material'][i],card=score.coverageByHead[h];
      const explicit=card?.explicitInputShare;
      return !validShare(share)||share<THRESHOLDS.lowCoverage||
        (explicit!==undefined&&(!validShare(explicit)||
          explicit<THRESHOLDS.lowCoverage));
    }) : (score?.coverage ?
      !validShare(score.coverage.share) || score.coverage.share < THRESHOLDS.lowCoverage : true)));
  const pct = p => p >= 0.995 ? 'over 99%' : p < 0.005 ? 'under 1%' : `${Math.round(p * 100)}%`;
  const H = score?.horizonHours;
  const headline = level === 'unscored'
    ? (score?.abstain
      ? 'Not scored: this route, airport or airline was too rare in the training data. Check the flight by hand.'
      : (inconsistentNestedRiskHeads(score)
        ? 'Not scored: cancellation risk exceeds a broader disruption risk. Model outputs disagree; check manually.'
        : 'Not scored: one or more model probabilities were missing or invalid. Check the flight by hand.'))
    : `Historical research model scores only—not validated live flight probabilities: DOT 15+ minute delay/cancellation/diversion proxy ${pct(score.dot)}; cancellation-or-departure-60+ proxy ${pct(score.material)}; cancellation proxy ${pct(score.cancel)}. Confirm current airline status independently.`;
  const cause = input ? suggestedCause(input) : 'unknown';
  return researchOnlyAdvisorCard({
    id: `${trip?.id ?? 'watch'}:${flightIndex}:${leg.key}`,
    tripId: trip?.id ?? null, flightIndex, flight: leg.flight, marketing: leg.marketing !== leg.carrier ? `${leg.marketing}${leg.digits}` : null,
    origin: leg.origin, dest: leg.dest, schedDep: leg.schedDep, status: leg.status, estDep: leg.estDep,
    level, lowData, headline, horizonHours:H??null,scoredAt,frozenHorizons:frozen??[],modelVersion:score?.modelVersion??null,faaPlanStatus:score?.faaPlanStatus??null,
    researchOnly:true, qualifiedLivePrediction:false, sourceReceiptsIndependentlyVerified:false,
    precisionNote: level!=='unscored' ? RESEARCH_PRECISION_NOTE : null,
    reasons: input ? reasons(input) : [],
    missingInputs: missing ?? [],
    coverage: score?.coverage ?? null,
    coverageByHead: score?.coverageByHead ?? null,
    modelInputEvidence:advisorModelInputEvidence(score?.coverageByHead,missing),
    actions: actionsFor(level, lowData),
    rulesCheck: trip && level!=='unscored' ? {
      // Handed to the private booking review's rules check (server/booking/rules-routes.mjs); the advisor adds the
      // ticket facts and the options they find in the GDS. Nothing is booked or changed.
      tripId: trip.id,
      scheduleBinding:advisorScheduleBinding(trip,flightIndex),
      check: { affectedFlight: flightIndex, disruption: { kind: 'predicted_disruption', status: 'predicted', cause } },
      causeNote: cause === 'unknown' ? 'No clear cause yet; confirm with the airline.' : `Unverified historical model hint: possible ${cause.replace(/_/g, ' ')}; do not prefill this as an airline-verified cause for ticket or waiver rules.`,
    } : null,
  });
}

export function actionsFor(level, lowData) {
  const a = {
    act: ['Look at the trip now and check the airline\'s current status and any travel waiver.',
      'Run the rebooking rules check with the ticket facts and two or three options from the GDS.',
      'Decide with the traveler\'s policy whether to rebook early, hold a backup, or wait. Travnr does not contact the traveler.'],
    watch: ['Keep an eye on this flight; it will be scored again before departure.',
      'If a waiver is posted, consider moving the traveler early while seats are open.'],
    normal: [lowData
      ? 'Model risk looks low, but inputs are incomplete; verify current airline status manually before deciding no action.'
      : 'No escalation from this historical research score. Confirm airline status before travel.'],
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
  // No real source receipt or partner scope has been commissioned in this pilot.
  // Environment flags alone must never send historical research probabilities.
  if (rose) out.push({ channel: 'email', send: false,
    heldReason: mode === 'send' ? 'RESEARCH_ONLY_NO_SOURCE_OR_PARTNER_RIGHTS' : 'SHADOW_DRAFT_ONLY' });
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
      alert.precisionNote ?? 'Historical research only: no qualified prediction-time source or trial calibration.',
      ...alert.reasons.map(r => '- ' + r),
      '',
      ...alert.actions.map((a, i) => `${i + 1}. ${a}`),
      advisorUrl ? `\nOpen the advisor screen: ${advisorUrl}` : '',
      '\nTravnr pilot score. The advisor confirms everything in the GDS and with the airline before acting.',
    ].filter(x => x !== '').join('\n'),
  };
}
