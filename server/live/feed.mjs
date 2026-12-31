// One run of the live feed: pull what the watched flights need, keep the daily outcome log, score, freeze,
// update advisor alerts and grade finished flights. Run it every 15 minutes (scripts/live-feed.mjs --loop).
// Spends AeroDataBox units only for airports and planes tied to a watched flight in the next 26 hours.
import { inputProvenance, relevantGaps, horizonFeatures } from './provenance.mjs';
import { loadCombined, scoreCombined } from '../ml/combined/combined-model.mjs';
import {exactShadow6Horizon,shadow6Binding,shadow6ScoreState,gradeableShadow6} from './shadow-6h-evidence.mjs';
import { TOP30, buildNationalDay, finalPullAfter, NATIONAL_FINAL_MINUTES_DEFAULT } from './national.mjs';
import { readZip, buildVerifiedList, registryFacts, modelString, FAA_REGISTRY_URL, modelListPath, compactRegistry, expandRegistry } from './faa-registry.mjs';
import { readFileSync as readFileSyncFs, existsSync as existsSyncFs } from 'node:fs';
import {readBoundedAuditFile,parseAuditJson} from '../../scripts/read-bounded-audit-file.mjs';
import { readOrFetchAirport } from './airport-record.mjs';
import {validateMailboxTripIndex} from '../booking/mailbox/intake.mjs';
import { resolve } from 'node:path';
import { getHeapStatistics } from 'node:v8';
import { localDate, localMinutes, addDays, zonedToUtc, MIN, HOUR, DAY, canonical, sha256 } from './util.mjs';
import { legsFromBoard, legFromAdb, mergeLegs, outcomeOf, consistentRotationDays, isDomestic, boardResponseScopeQualified, mergeVisibleLegs, legSeenBy, normalizeRotationResponse, liveRotationTargetCompatible } from './normalize.mjs';
import { readJson, writeJson, appendJsonl, readJsonl } from './store.mjs';
import { fetchWeather, mergeWeather } from './weather.mjs';
import { fetchAdvisories } from './faa.mjs';
import { fetchPoint, mergeNwsPoint, NWS_FAMILIES } from './nws.mjs';
import { inboundState, buildInput, bookingDeparture, sameFlightHistory, operatorFromHistory, aircraftFactsReceipt, normalizedRegistration, aircraftResponseMatchesRegistration, historyReceiptRows, scheduleBoardCovered } from './inputs.mjs';
import { loadModel, score, dueHorizon, missedHorizons, freeze, reconcileFrozenChainHead, restoreFrozenHorizonManifest, frozenBookingBinding, loadedModelIdentity, officialShadowBinding, assertShadowBinding } from './scoring.mjs';
import { buildAlert, deliveries, emailText, LEVELS } from './alerts.mjs';
import {matchesAdvisorSchedule} from '../booking/advisor-schedule-binding.mjs';
import { gradeRows, frozenOutcomeCoverage, conflictingFrozenHashes } from './grading.mjs';
import { frozenReviewCapacity } from './frozen-review-capacity.mjs';
import { sourceReceiptFor } from './source-receipt-link.mjs';
import { verifyBoardScheduleWitness } from './board-schedule-witness.mjs';
import {recoverGradeReceipts} from './grade-receipt-recovery.mjs';
import { dayPairs, usualInboundInputs, UI_PAIR_DAYS } from './usual-inbound.mjs';
import { fetchLampRuns, lampFeatures, lampOn, lampRunAvailable, lampRunFor, LAMP_KEYS } from './lamp.mjs';
// Dec 30: the 39 airports the LAMP training files cover (plane-source-research lamp/lav_<IATA>.csv)
export const LAMP_AIRPORTS = Object.freeze(['ATL', 'AUS', 'BNA', 'BOS', 'BWI', 'CLT', 'DAL', 'DCA', 'DEN', 'DFW', 'DTW', 'EWR', 'FLL',
  'HOU', 'IAD', 'IAH', 'IND', 'JFK', 'LAS', 'LAX', 'LGA', 'MCI', 'MCO', 'MDW', 'MIA', 'MSP', 'MSY', 'ORD', 'PDX', 'PHL', 'PHX', 'RDU',
  'SAN', 'SEA', 'SFO', 'SLC', 'SMF', 'STL', 'TPA']);
const LAMP_AIRPORT_SET = new Set(LAMP_AIRPORTS);

const HALVES = [['00:00', '11:59', 0], ['12:00', '23:59', 720]];
// Dec 28: the fields of a merged log leg that logFeatures (inputs.mjs) and its helpers read.
const LOG_LEG_FIELDS = ['key', 'flight', 'carrier', 'origin', 'dest', 'originTz', 'destTz', 'schedDep', 'schedArr', 'actDep', 'actArr',
  'taxiOutMin', 'status', 'cancelled', 'cancelUncertain', 'diverted', 'identityConflict', 'sourceStateConflict', 'seenAt'];
export const slimLogLeg = l => { const o = {}; for (const k of LOG_LEG_FIELDS) if (l[k] !== undefined) o[k] = l[k]; return o; };
// The fields mergeLegs (normalize.mjs) reads to merge copies and flag conflicts, kept until the merge is done.
const MERGE_LEG_FIELDS = [...LOG_LEG_FIELDS, 'reg', 'model', 'originLoc', 'destLoc', 'distanceMiles'];
export const preMergeLeg = l => { const o = {}; for (const k of MERGE_LEG_FIELDS) if (l[k] !== undefined) o[k] = l[k]; return o; };
const LOOKAHEAD_H = 26, KEEP_AFTER_H = 12;

/** The 29 days before a flight's date (date-29 .. date-1), split into requests of at most
 * maxDays calendar days each, oldest first. */
/** Great-circle distance in statute miles between two {lat, lon} points, or NaN. */
export function greatCircleMiles(a, b) {
  if (![a?.lat, a?.lon, b?.lat, b?.lon].every(Number.isFinite)) return NaN;
  const r = x => x * Math.PI / 180, R = 3958.7613;
  const dLat = r(b.lat - a.lat), dLon = r(b.lon - a.lon);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(r(a.lat)) * Math.cos(r(b.lat)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

export function historyRanges(date, maxDays = 14) {
  const n = Number.isSafeInteger(maxDays) && maxDays >= 1 && maxDays <= 30 ? maxDays : 14;
  const out = [];
  for (let back = 29; back >= 1; back -= n) {
    const span = Math.min(n, back);
    out.push([addDays(date, -back), addDays(date, -(back - span + 1))]);
  }
  return out;
}

export function settings(env = process.env) {
  return {
    boardRefreshMin: Number(env.LIVE_BOARD_REFRESH_MINUTES || 30),
    rollingRefreshMin: Number(env.LIVE_ROLLING_REFRESH_MINUTES || 120),
    // Dec 29: one extra arrival-board pull this many minutes after scheduled arrival, so a flight that
    // landed on time is graded without waiting for the 3 h pull (0 turns it off; the 3 h pull stays)
    // Dec 29: 'estimate' keeps a not-yet-flown leg's estimated runway time as an estimate; 'reject' is the original rule
    rotationFutureRunway: env.LIVE_ROTATION_FUTURE_RUNWAY === 'reject' ? 'reject' : 'estimate',
    earlyGradePullMin: Math.max(0, Number(env.LIVE_EARLY_GRADE_PULL_MINUTES ?? 60) || 0),
    maxAircraftLookups: Number(env.LIVE_MAX_AIRCRAFT_LOOKUPS || 10),
    // AeroDataBox plan limit on one history request, in days (Ultra 14, Basic/Pro 7, Mega 30).
    historyMaxDays: Number(env.AERODATABOX_HISTORY_MAX_DAYS || 14),
    // Dec 28: read a target past the airport forecast's end as training did (weather.mjs tafAt).
    // LIVE_TAF_TRAINING_TAIL=0 switches back to Hamza's rule (such a target stays unknown).
    tafTrainingTail: env.LIVE_TAF_TRAINING_TAIL !== '0',
    // Dec 29: save the inputs of refused horizon points (incomplete/<date>/) for side-by-side scoring later;
    // LIVE_SAVE_INCOMPLETE_INPUTS=0 turns it off
    saveIncompleteInputs: env.LIVE_SAVE_INCOMPLETE_INPUTS !== '0',
    // Dec 29: LIVE_USUAL_INBOUND=on writes the free "usual inbound" 2 h inputs (usual-inbound.mjs) for each
    // 2 h point to shadow-ui/<date>/ beside the run. Read only from boards already stored; no provider call,
    // no change to any live score, frozen record or input. Off by default.
    usualInbound: env.LIVE_USUAL_INBOUND === 'on',
    // Dec 29: with usualInbound on, LIVE_UI_SHADOW_MODEL names a candidate folder (models/candidates/...) that
    // reads the usual-inbound inputs instead of the plane. Scored beside the run at each 2 h point and graded
    // from the run's own boards (shadow/ui2h/). Never changes a live score, frozen record or alert.
    uiShadowModel: env.LIVE_UI_SHADOW_MODEL || null,
    // Dec 30: LIVE_SHADOW_6H_MODEL names a 6 h candidate folder (no plane, availability lag, usual-inbound inputs)
    // scored beside the run at each flight's 6 h point (shadow/ui6h/). Never changes a live score.
    shadow6Model: env.LIVE_SHADOW_6H_MODEL || null,
    // Dec 31: side-by-side models load and score only while the heap is under this share of its limit
    // (LIVE_SHADOW_HEAP_MAX_SHARE, default 0.7), so a shadow never pushes the live run out of memory.
    // Dec 31: LAMP fetches share one time budget per cycle (LIVE_LAMP_BUDGET_MS, default 45 s) so a slow
    // Iowa State server cannot hold up live scoring; airports not fetched in time stay gaps for the shadow.
    lampBudgetMs: (v => Number.isFinite(v) && v >= 1000 ? v : 45000)(Number(env.LIVE_LAMP_BUDGET_MS ?? 45000)),
    shadowHeapMaxShare: (v => Number.isFinite(v) && v > 0 && v <= 1 ? v : 0.7)(Number(env.LIVE_SHADOW_HEAP_MAX_SHARE ?? 0.7)),
    // Dec 30: LIVE_LAMP=on adds NOAA GFS-LAMP forecasts (lamp.mjs, free IEM source, no API units) to the 6 h
    // shadow candidate's input. Training had them only at LAMP_AIRPORTS; elsewhere they are NaN, as in training.
    lamp: lampOn(env),
    // days of the usual-inbound pairs index built per cycle (0..30), at the end of the cycle
    usualInboundBuildDays: Math.max(0, Math.min(30, Math.floor(Number(env.LIVE_USUAL_INBOUND_BUILD_DAYS ?? 3)) || 0)),
    // Dec 29: drop a later, not-yet-flown leg that overlaps the plane's day (a copy of yesterday's
    // rotation) instead of refusing the day (normalize.mjs); LIVE_ROTATION_DROP_STALE_FUTURE=0 restores the refusal
    rotationDropStaleFuture: env.LIVE_ROTATION_DROP_STALE_FUTURE !== '0',
    // Dec 29: a forecast group with visibility "" (not given) is read as no value, as training did (weather.mjs);
    // LIVE_TAF_EMPTY_VISIB_ABSENT=0 restores the original rule (such a group is refused)
    tafEmptyVisibAbsent: env.LIVE_TAF_EMPTY_VISIB_ABSENT !== '0',
    // Dec 30: LIVE_CANC_TODAY_MIN_PAST=60 counts a cancel in x_o/x_oc/x_d_canc_today only once its scheduled
    // departure is 60+ min before T, as the leak-fixed training does; off (0) by default, for models trained
    // the original way
    // Dec 30: LIVE_LAG_RULE=availability counts yesterday's outcomes only once the national record is final
    // (02:00 Pacific + nationalFinalMin); for a model trained the same way (rt build_extra_hist_av.py). Default off.
    lagRule: env.LIVE_LAG_RULE === 'availability' ? 'availability' : 'localdate',
    cancTodayMinPastMin: (v => Number.isFinite(v) && v >= 0 && v <= 600 ? Math.floor(v) : 0)(Number(env.LIVE_CANC_TODAY_MIN_PAST ?? 0)),
    // Dec 30: pull the destination's next-day boards for a flight that lands after local midnight there
    // (LIVE_PULL_ARRIVAL_DAY=0 turns it off)
    pullArrivalDay: env.LIVE_PULL_ARRIVAL_DAY !== '0',
    // Dec 30: refetch a board copy taken before its half began once the half has started (LIVE_REFETCH_PRESTART_BOARD=0 off)
    refetchPrestartBoard: env.LIVE_REFETCH_PRESTART_BOARD !== '0',
    // Dec 28: read Iowa State alert rows as training did; LIVE_NWS_TRAINING_ROWS=0 restores Hamza's stricter rule
    nwsTrainingRows: env.LIVE_NWS_TRAINING_ROWS !== '0',
    // Dec 29: V3 inbound inputs that training itself leaves empty are not gaps (inputs.mjs v3InboundGaps);
    // LIVE_V3_INBOUND_TRAINING_NAN=0 restores the original check (any empty value is a gap)
    v3InboundTrainingNaN: env.LIVE_V3_INBOUND_TRAINING_NAN !== '0',
    // Dec 29: no same-date inbound predecessor means x_up_* = 0, as in training (inputs.mjs);
    // LIVE_X_UP_TRAINING_ZERO=0 restores the original check (it counted as missing)
    xUpTrainingZero: env.LIVE_X_UP_TRAINING_ZERO !== '0',
    // Dec 27 (Karim): no fill-ins. 'strict' refuses to score a flight with any input missing.
    // The supervised live experiment is always strict; LIVE_INPUT_POLICY=strict turns it on elsewhere.
    strictInputs: env.LIVE_INPUT_POLICY === 'strict' || env.LIVE_EXPERIMENT_START_DAY !== undefined,
    // Dec 27: the national feed (national.mjs). LIVE_NATIONAL_FEED=on pulls the 30 busiest airports'
    // boards daily; LIVE_NATIONAL_BACKFILL_DAYS (0..120) fills past days, at most
    // LIVE_NATIONAL_BACKFILL_CALLS board calls (2 units each) per cycle.
    nationalFeed: env.LIVE_NATIONAL_FEED === 'on',
    // Dec 29: minutes after the next local midnight when a day's boards count as final (national.mjs finalPullAfter)
    nationalFinalMin: (v => Number.isFinite(v) && v >= 0 && v <= 600 ? Math.floor(v) : NATIONAL_FINAL_MINUTES_DEFAULT)(Number(env.LIVE_NATIONAL_FINAL_MINUTES || NATIONAL_FINAL_MINUTES_DEFAULT)),
    // Dec 27: the FAA aircraft registry, the training source for plane facts and the aircraft-model
    // code. FAA_REGISTRY_ZIP is a local copy of ReleasableAircraft.zip; FAA_REGISTRY_DOWNLOAD=on fetches
    // it from the FAA (free) once a week. A registry file older than FAA_REGISTRY_MAX_AGE_DAYS is not used.
    faaRegistryZip: env.FAA_REGISTRY_ZIP || null,
    faaRegistryDownload: env.FAA_REGISTRY_DOWNLOAD === 'on',
    faaRegistryMaxAgeDays: Math.max(1, Number(env.FAA_REGISTRY_MAX_AGE_DAYS || 14) || 14),
    // Dec 27: LIVE_SCORE_ONLY_AT_HORIZONS=on pulls and scores a flight only at its 24, 6 and 2 h marks
    // (no first-sight or rolling refresh), to keep units for a 90-flight day.
    horizonsOnly: env.LIVE_SCORE_ONLY_AT_HORIZONS === 'on',
    nationalBackfillDays: Math.max(0, Math.min(120, Math.floor(Number(env.LIVE_NATIONAL_BACKFILL_DAYS || 0)) || 0)),
    nationalBackfillCalls: Math.max(0, Math.min(2000, Math.floor(Number(env.LIVE_NATIONAL_BACKFILL_CALLS || 240)) || 0)),
    // Dec 28: LIVE_RETENTION_DAYS is how long the experiment keeps provider answers (retention.mjs). A board
    // folder is aged from its date minus one day, and a US local date can trail the UTC date by one, so a
    // backfill day d survives every deletion only when d <= LIVE_RETENTION_DAYS - 3. Past that, retention
    // deleted the oldest days after each cycle and the next cycle bought them again (2 units a call).
    retentionDays: env.LIVE_RETENTION_DAYS ? Math.floor(Number(env.LIVE_RETENTION_DAYS)) : null,
    emailMode: env.ALERT_EMAIL_MODE === 'send' ? 'send' : 'shadow',
    emailTo: (env.ALERT_EMAIL_TO || '').split(',').map(s => s.trim()).filter(Boolean),
    emailWebhook: env.ALERT_EMAIL_WEBHOOK_URL || '',
    advisorUrl: env.ADVISOR_PUBLIC_URL || '',
    watchlistFile: env.LIVE_WATCHLIST || '',
  };
}

// The legacy schedule-only format is still supported; it has no authority
// to label an imported booking as verified or supply arbitrary extra fields.
function legacyScheduleWatchlist(w){
  if(!w||Object.hasOwn(w,'schema')||!Array.isArray(w.trips)||w.trips.length>400)
    throw Error('Unsupported private watchlist schema');
  const fields=['carrier','flightNumber','date','origin','dest','departureLocal','arrivalLocal'];
  const clock=/^(?:[01][0-9]|2[0-3]):[0-5][0-9]$/;
  const airport=/^[A-Z]{3}$/;
  return w.trips.map(t=>{
    if(!t||typeof t.id!=='string'||!/^[0-9a-f]{24}$/.test(t.id)||
       !Array.isArray(t.flights)||t.flights.length<1||t.flights.length>12)
      throw Error('Malformed private watchlist trip');
    const flights=t.flights.map(f=>{
      if(!f||typeof f!=='object'||Array.isArray(f)||
         !fields.every(k=>typeof f[k]==='string')||
         Object.keys(f).some(k=>!fields.includes(k))||
         !/^[A-Z0-9]{2,3}$/.test(f.carrier)||!/^[0-9]{1,4}$/.test(f.flightNumber)||Number(f.flightNumber)===0||
         !/^\d{4}-\d{2}-\d{2}$/.test(f.date)||!airport.test(f.origin)||!airport.test(f.dest)||f.origin===f.dest||
         !clock.test(f.departureLocal)||!clock.test(f.arrivalLocal))
        throw Error('Malformed or privacy-unsafe private watchlist flight');
      const d=new Date(f.date+'T00:00:00Z');
      if(!Number.isFinite(d.getTime())||d.toISOString().slice(0,10)!==f.date)
        throw Error('Invalid private watchlist service date');
      return Object.fromEntries(fields.map(k=>[k,f[k]]));
    });
    return {id:t.id,flights};
  });
}

/** Watched flights: private booking index plus optional private schedule-only watchlist. */
export async function loadWatchlist({ readTrips, watchlistFile }) {
  const trips = [];
  if (readTrips) trips.push(...readTrips());
  if (watchlistFile) {
    // No symlink-follow, unbounded parse or permissive customer watch file.
    // Missing optional file retains previous behavior; malformed file refuses.
    let bytes;
    try{bytes=readBoundedAuditFile(resolve(watchlistFile),4*1024*1024,{privateOnly:true})}
    catch(e){if(e.code!=='ENOENT')throw Error('Unsafe, non-private or invalid bounded watchlist file')}
    if(bytes){
      const w=parseAuditJson(bytes);
      const selected=w?.schema==='travnr-mailbox-trips-v1'?validateMailboxTripIndex(w):legacyScheduleWatchlist(w);
      for(const t of selected)trips.push({id:t.id,flights:t.flights});
    }
  }
  if(new Set(trips.map(t=>t.id)).size!==trips.length)
    throw Error('Duplicate watchlist trip identity across booking sources');
  const out = [];
  for (const t of trips) (t.flights ?? []).forEach((f, i) => out.push({ trip: t, flightIndex: i, f }));
  return out;
}

const halfOf = minutes => (minutes < 720 ? 0 : 1);

// A flight-number/origin/day key is only a lookup hint. Grade a frozen
// research score against its own exact schedule and subsequent observation,
// never a changed schedule or an outcome that had not arrived at grading time.
/** Dec 30: the destination's local date of arrival when it is the day after the departure's local date
 * there (the flight lands after local midnight), else null. arrivalLocal is the booked HH:MM at the
 * destination; flights last under a day, so an arrival clock before the departure clock means next day. */
export function arrivalDayAtDest(arrivalLocal, dep, destTz) {
  const m = /^(\d{2}):(\d{2})$/.exec(arrivalLocal ?? '');
  if (!m || !Number.isFinite(dep) || !destTz) return null;
  const arrMin = Number(m[1]) * 60 + Number(m[2]);
  if (arrMin >= 24 * 60) return null;
  return arrMin < localMinutes(dep, destTz) ? addDays(localDate(dep, destTz), 1) : null;
}
/** Dec 31: fetchLampRuns for many airports, 4 at a time, inside one time budget. A failed airport for a run
 * is not asked again for 15 min. Late or failed airports are missing from the result, which lampInputs
 * reports as gaps, so the shadow refuses those flights instead of filling anything in. */
export async function boundedLampRuns(apts, T, { fetch = globalThis.fetch, cache, receivedAt, failedAt = new Map(), budgetMs = 45000, now = Date.now, workers = 4 } = {}) {
  const runtime = lampRunFor(T), out = {};
  if (runtime === null) return out;
  const deadline = now() + budgetMs, queue = [...new Set(apts)];
  const timedFetch = (url, opts) => {
    const left = deadline - now();
    if (left <= 0) return Promise.reject(Error('LAMP budget spent'));
    const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), left);
    opts?.signal?.addEventListener?.('abort', () => ctl.abort());
    return fetch(url, { ...opts, signal: ctl.signal }).finally(() => clearTimeout(t));
  };
  const work = async () => {
    for (let apt; (apt = queue.shift()) !== undefined;) {
      const k = `${apt}|${runtime}`;
      if (failedAt.has(k) && now() - failedAt.get(k) < 15 * 60_000) continue;
      const r = await fetchLampRuns([apt], T, { fetch: timedFetch, cache, receivedAt, timeoutMs: Math.max(1, Math.min(15000, deadline - now())) });
      if (r[apt]) { out[apt] = r[apt]; failedAt.delete(k); } else failedAt.set(k, now());
    }
  };
  await Promise.all(Array.from({ length: Math.max(1, workers) }, work));
  return out;
}
/** Dec 31: true while the heap leaves room for the side-by-side models (used below maxShare of its limit). */
export function shadowHeapOk(maxShare, report = null, stats = getHeapStatistics()) {
  const ok = stats.used_heap_size < maxShare * stats.heap_size_limit;
  if (!ok && report) report.shadowSkippedHeap = (report.shadowSkippedHeap ?? 0) + 1;
  return ok;
}
/** Dec 30: the 22 LAMP inputs for one flight at T, and the gaps that block a LAMP-reading candidate. At an
 * airport outside LAMP_AIRPORTS the values are null, as training's NaN; at a covered airport a run missing or
 * received after T is a gap. */
export function lampInputs(runs, leg, T) {
  const z = lampFeatures(runs, { origin: leg.origin, dest: leg.dest, T, dep: leg.schedDep, arr: leg.schedArr }), gaps = [];
  for (const [side, apt] of [['o', leg.origin], ['d', leg.dest]]) {
    if (!LAMP_AIRPORT_SET.has(apt)) { for (const k of LAMP_KEYS) if (k.startsWith(`z_${side}_`)) z[k] = null; continue; }
    const r = runs?.[apt];
    if (!lampRunAvailable(r, T)) gaps.push(`z_${side}_lamp_* (LAMP run not received by T)`);
    else if (LAMP_KEYS.filter(k => k.startsWith(`z_${side}_`)).every(k => z[k] === null))
      gaps.push(`z_${side}_lamp_* (no usable target-time forecast values)`);
  }
  return { z, gaps };
}
/** Dec 30: true when a board copy was fetched before its half began and the half has now begun. */
export function prestartBoardCopy(pulledAt, halfStart, T) {
  return Number.isFinite(pulledAt) && Number.isFinite(halfStart) && Number.isFinite(T) && pulledAt < halfStart && halfStart <= T;
}
export function matchedFrozenOutcome(record, leg, gradingAt) {
  if (!leg || leg.identityConflict || leg.key !== record.flightKey ||
      !Number.isFinite(record.departure) || leg.schedDep !== record.departure ||
      !Number.isFinite(record.scoredAt) || record.scoredAt >= record.departure ||
      !Number.isFinite(gradingAt) || !Number.isFinite(leg.seenAt) ||
      leg.seenAt <= record.scoredAt || leg.seenAt > gradingAt) return null;
  // The original frozen feature input must identify the operating route.
  // Legacy records without this metadata remain unqualified, not negatives.
  // New frozen rows bind the received scheduled-arrival version too. A later
  // revised timetable must never change the label of the original prediction.
  // Legacy rows without the field remain historical research proxies only.
  if(Object.hasOwn(record,'scheduledArrival') &&
     (!Number.isSafeInteger(record.scheduledArrival) || record.scheduledArrival<=record.departure ||
      record.scheduledArrival!==leg.schedArr)) return null;
  const input = record.input;
  if (!input || input.origin !== leg.origin || input.dest !== leg.dest ||
      typeof input.origin !== 'string' || typeof input.dest !== 'string' ||
      input.origin === input.dest || input.flight !== leg.flight ||
      // Operating-carrier continuity is part of the frozen flight identity.
      // A reused flight number/route or marketing/operating substitution is
      // not an observed outcome for the originally frozen operating flight.
      typeof input.carrier !== 'string' || !input.carrier ||
      input.carrier !== leg.carrier) return null;
  // Future event timestamps cannot be used merely because a status says
  // arrived. Cancellation remains a provider proxy, not physical gate-out.
  for (const k of ['actDep','actArr']) {
    if (leg[k] != null && (!Number.isFinite(leg[k]) || leg[k] > leg.seenAt)) return null;
  }
  return outcomeOf(leg, gradingAt);
}

// Recovery uses a real, bounded UTC date and exact original operating identity.
// Malformed frozen rows stay in the audit denominator but cannot drive lookups.
export function frozenRecoveryDate(r) {
  if(!r||typeof r.hash!=='string'||!r.hash||typeof r.flightKey!=='string'||!r.flightKey||
     ![2,6,24].includes(r.horizon)||!Number.isSafeInteger(r.departure)||
     Math.abs(r.departure)>8.64e15-DAY) return null;
  const dates=[-DAY,0,DAY].map(offset=>new Date(r.departure+offset).toISOString());
  return dates.every(s=>/^\d{4}-\d{2}-\d{2}T/.test(s))?dates[1].slice(0,10):null;
}
export function frozenRecoveryIdentity(r) {
  const i=r?.input;
  if(!frozenRecoveryDate(r)||!i||typeof i.carrier!=='string'||!/^[A-Z0-9]{2,3}$/.test(i.carrier)||
     typeof i.flight!=='string'||!i.flight||typeof i.origin!=='string'||typeof i.dest!=='string'||
     !/^[A-Z]{3}$/.test(i.origin)||!/^[A-Z]{3}$/.test(i.dest)||i.origin===i.dest||
     !Number.isFinite(r.scoredAt)||r.scoredAt>=r.departure) return null;
  return JSON.stringify([r.departure,i.carrier,i.flight,i.origin,i.dest,r.scheduledArrival??null]);
}
export function frozenRecoveryCandidate(r,leg,T) {
  const identity=frozenRecoveryIdentity(r);
  if(identity===null||!Number.isFinite(T))return null;
  const i=r.input;
  const validArrival=a=>Number.isSafeInteger(a)&&a>=r.departure&&a<=r.departure+48*HOUR;
  if(!leg) {
    if(!validArrival(r.scheduledArrival)||typeof i.date!=='string'||
       r.flightKey!==i.flight+'|'+i.origin+'|'+i.date) return null;
    return {dest:i.dest,schedArr:r.scheduledArrival,carrier:i.carrier,departure:r.departure};
  }
  if(leg.identityConflict||leg.key!==r.flightKey||leg.schedDep!==r.departure||
     leg.origin!==i.origin||leg.dest!==i.dest||leg.flight!==i.flight||leg.carrier!==i.carrier||
     !Number.isFinite(leg.seenAt)||leg.seenAt>T||!validArrival(leg.schedArr))return null;
  // If both sources carry an arrival version, a changed schedule is not a
  // reason to pull a different board using the old frozen prediction.
  if(Object.hasOwn(r,'scheduledArrival')&&(!validArrival(r.scheduledArrival)||r.scheduledArrival<=r.departure||r.scheduledArrival!==leg.schedArr))return null;
  return {dest:i.dest,schedArr:leg.schedArr,carrier:i.carrier,departure:r.departure};
}

/** Has the board half been pulled late enough to know what happened up to min(end, T)? */
export function halfCovered(pull, date, half, tz, T) {
  // HALVES are LOCAL midnight/noon boundaries, not fixed-length UTC spans.
  // On US DST spring/fall transition dates the midnight-to-noon half lasts
  // 11 or 13 elapsed hours. The old start+12h silently misqualified board
  // source completeness and downstream airport disruption denominators.
  const start = zonedToUtc(date, HALVES[half][2], tz);
  const end = half === 0
    ? zonedToUtc(date, 12 * 60, tz)
    : zonedToUtc(addDays(date, 1), 0, tz);
  if (!Number.isFinite(T)) return false;
  // Future halves contain no yet-due movements; this exception must NOT
  // authorize a board already received *after* an as-of scoring cutoff.
  if (start > T) return true;
  // Coverage says which original board had already arrived at T, not
  // whether an eventual future response could be read in a later replay.
  // A prestart prefetch is schedule evidence, not a poststart *outcome*
  // census, and cannot qualify a completed/freshly active interval.
  return Number.isFinite(pull?.pulledAt) &&
    pull.pulledAt >= start && pull.pulledAt <= T &&
    pull.pulledAt >= Math.min(end, T) - 60 * MIN;
}

// A timestamp alone is not evidence that a complete, correctly scoped board
// was received. Old cache rows remain untouched and may supply separately
// observed legs, but never establish aggregate timetable/outcome coverage.
export function boardCoverageReceipt(path, row) {
  if (!row || !Array.isArray(row.legs) || row.responseShapeQualified !== true ||
      row.responseAirportScopeQualified !== true || !Number.isFinite(row.pulledAt) ||
      !/^[A-Z]{3}$/.test(row.airport ?? '') || !/^\d{4}-\d{2}-\d{2}$/.test(row.date ?? '') ||
      ![0,1].includes(row.half) ||
      path !== `boards/${row.date}/${row.airport}-${row.half}.json`) return null;
  return { pulledAt: row.pulledAt };
}

export function createFeed({ adb, store, env = process.env, fetch = globalThis.fetch, readTrips = null, now = () => Date.now(), log = () => {} }) {
  const cfg = settings(env);
  const state = { units: 0, errors: [] };

  async function airport(iata) {
    // Dec 27: one reader for the airport answer's country object (airport-record.mjs).
    // Only the provider's actual country code can prove domestic scope.
    // Earlier cache rows wrote an inferred US default without provenance:
    // never silently grandfather that guessed country into real scoring.
    // Return UNKNOWN for legacy cache entries lacking the new explicit
    // provider-country proof. Keep their original bytes rather than
    // erasing, replacing or silently re-fetching paid source data.
    return readOrFetchAirport(store, adb, iata, { readJson, writeJson });
  }

  const boardPath = (date, iata, half) => `boards/${date}/${iata}-${half}.json`;

  // Dec 29: per-day pairs for the usual-inbound inputs (usual-inbound.mjs dayPairs), cached in
  // uiindex/<D>/pairs.json. Built at the END of a cycle (uiIndexTick), a few days per cycle, from the stored
  // boards of D-1 and D once D's boards are final (03:00 Pacific on D+1), so it never delays a scoring
  // point. A 2 h point reads only cached days and records how many it had. Reads only; no provider call.
  const uiPairPath = D => `uiindex/${D}/pairs.json`;
  async function uiIndexTick(T, report) {
    const todayPT = localDate(T, 'America/Los_Angeles');
    let built = 0;
    for (let k = 1; k <= UI_PAIR_DAYS + 1 && built < cfg.usualInboundBuildDays; k++) {
      const D = addDays(todayPT, -k);
      if (T < zonedToUtc(addDays(D, 1), 180, 'America/Los_Angeles')) continue;
      if (await readJson(store, uiPairPath(D))) continue;
      const files = [];
      for (const d of [addDays(D, -1), D]) files.push(...(await store.list(`boards/${d}/`)));
      if (!files.some(f => f.startsWith(`boards/${D}/`))) continue;
      const rows = [];
      for (const f of files) { const r = await readJson(store, f); for (const l of r?.legs ?? []) rows.push(preMergeLeg(l)); }
      await writeJson(store, uiPairPath(D), { ...dayPairs(mergeVisibleLegs(rows, T), D), builtAt: T, boardFiles: files.length });
      built++;
    }
    if (built) report.usualInboundIndexDaysBuilt = built;
  }
  async function uiPairDays(oDate) {
    const out = new Map();
    for (let k = 1; k <= UI_PAIR_DAYS; k++) {
      const D = addDays(oDate, -k), day = await readJson(store, uiPairPath(D));
      if (day) out.set(D, day);
    }
    return out;
  }

  async function pullBoard(iata, date, half, known, force = false) {
    const p = boardPath(date, iata, half);
    const old = await readJson(store, p);
    const T = now();
    if (old && Number.isFinite(old.pulledAt) && old.pulledAt > T)
      throw Error('Future board cache receipt; preserve original and do not refetch');
    // Dec 30: a copy fetched before this half began holds only the schedule, so it cannot cover the half once it
    // has started (halfCovered); DL113 (Dec 30) was refused 12 min after local midnight on such a copy. Refetch it
    // once the half has begun instead of waiting out the refresh interval. LIVE_REFETCH_PRESTART_BOARD=0 turns it off.
    const halfStart = cfg.refetchPrestartBoard && known?.[iata]?.tz ? zonedToUtc(date, HALVES[half][2], known[iata].tz) : null;
    const prestartCopy = Boolean(old) && prestartBoardCopy(old.pulledAt, halfStart, T);
    if (old && !force && !prestartCopy && Number.isFinite(old.pulledAt) &&
        T - old.pulledAt < cfg.boardRefreshMin * MIN) return old;
    const [from, to] = HALVES[half];
    const r = await adb.board(iata, `${date}T${from}`, `${date}T${to}`);
    const receivedAt = now();
    if (!Number.isFinite(receivedAt) || receivedAt < T) throw Error('Board source clock reversed or invalid');
    if (!boardResponseScopeQualified(r,iata,known))
      throw Error('Board response unavailable or incomplete; no fresh receipt recorded (including wrong airport scope)');
    const legs = legsFromBoard(r, { airport: iata, seenAt: receivedAt, known });
    const merged = mergeVisibleLegs([...(old?.legs ?? []), ...legs], receivedAt);
    const original = sourceReceiptFor(r,'board',receivedAt);
    // This links the latest raw response only, not every field of merged historical legs.
    const rec = { airport: iata, date, half, pulledAt: receivedAt, responseShapeQualified: true, responseAirportScopeQualified: true, pulls: (old?.pulls ?? 0) + 1, legs: merged,
      ...(original ? { latestOriginalResponse: original } : {}) };
    // the cached stamp and coverage receipt go first, so a crash between the two writes leaves them
    // unknown (read again from the board) and never older than the board
    await stampBoard(date, p, null);
    await writeJson(store, p, rec);
    await stampBoard(date, p, rec);
    return rec;
  }

  // ---- scoring log cache (Dec 28) ----
  // The log inputs read every leg touching a flight's two airports over 60+ days. Building that from all
  // 30 airports' boards each cycle (about 1.5 million board rows) ran the 2 GB machine out of memory.
  // logindex/<D>/ keeps the merged legs whose key date is D, read from the boards of D-1, D and D+1
  // (every board a leg of date D can appear on), one file per airport the leg touches. A date is rebuilt
  // only when one of those boards was pulled again (logindex/<D>/stamps.json lists each board's pulledAt).
  const stampsPath = d => `logindex/${d}/stamps.json`;
  const receiptsPath = d => `logindex/${d}/receipts.json`;
  /** Record (rec) or forget (null) a board's pulledAt and coverage receipt in the cache. */
  async function stampBoard(date, path, rec) {
    metaMemo.delete(date);
    const s = await readJson(store, stampsPath(date), {}), c = await readJson(store, receiptsPath(date), {});
    if (rec) { s[path] = rec.pulledAt; c[path] = receiptEntry(path, rec); } else { delete s[path]; delete c[path]; }
    await writeJson(store, stampsPath(date), s);
    await writeJson(store, receiptsPath(date), c);
  }
  const receiptEntry = (path, r) => { const receipt = boardCoverageReceipt(path, r); return receipt ? { key: `${r.airport}|${r.date}|${r.half}`, receipt } : null; };
  const keyDate = l => typeof l.key === 'string' ? l.key.split('|')[2] : null;
  /**
   * Bring logindex/<D>/ up to date for every date D asked for, and return Map D -> Set of airports with legs.
   * Dates whose boards did not change since the last build are read from the cache. The rest are rebuilt in
   * date order, holding the parsed boards of at most four dates at a time, so memory stays small.
   */
  async function refreshDateLogs(dates, cutoff) {
    const sorted = [...new Set(dates)].sort();
    const stampMemo = new Map();
    const stampsOf = async d => {
      if (!stampMemo.has(d)) stampMemo.set(d, { s: await readJson(store, stampsPath(d), {}), files: await store.list(`boards/${d}/`), dirty: false });
      return stampMemo.get(d);
    };
    const fingerprint = async D => {
      const entries = [];
      for (const a of [addDays(D, -1), D, addDays(D, 1)]) {
        const st = await stampsOf(a);
        for (const f of st.files) { if (!Number.isFinite(st.s[f])) return null; entries.push([f, st.s[f]]); }
      }
      return JSON.stringify(entries.sort((x, y) => x[0] < y[0] ? -1 : x[0] > y[0] ? 1 : 0));
    };
    const out = new Map(), stale = [];
    for (const D of sorted) {
      const meta = await readJson(store, `logindex/${D}/meta.json`);
      const fp = await fingerprint(D);
      if (fp !== null && meta?.fp === fp && Number.isFinite(meta.builtAt) && meta.builtAt <= cutoff && Array.isArray(meta.airports))
        out.set(D, new Set(meta.airports));
      else stale.push(D);
    }
    const parsed = new Map();
    const boardsOf = async d => {
      if (parsed.has(d)) return parsed.get(d);
      const st = await stampsOf(d), rows = [];
      for (const f of st.files) {
        const r = await readJson(store, f);
        if (!r) continue;
        if (Number.isFinite(r.pulledAt) && st.s[f] !== r.pulledAt) { st.s[f] = r.pulledAt; st.dirty = true; }
        for (const l of r.legs ?? []) rows.push(preMergeLeg(l));
      }
      parsed.set(d, rows);
      return rows;
    };
    const started = Date.now();
    if (stale.length) log(`log cache: rebuilding ${stale.length} of ${sorted.length} days`);
    for (const D of stale) {
      for (const k of [...parsed.keys()]) if (k < addDays(D, -1)) parsed.delete(k);
      const rows = [];
      for (const a of [addDays(D, -1), D, addDays(D, 1)]) for (const l of await boardsOf(a)) if (keyDate(l) === D) rows.push(l);
      const builtAt = now();
      const byApt = new Map();
      for (const l of mergeVisibleLegs(rows, builtAt).map(slimLogLeg)) for (const apt of new Set([l.origin, l.dest])) {
        if (!byApt.has(apt)) byApt.set(apt, []);
        byApt.get(apt).push(l);
      }
      for (const [apt, legs] of byApt) await writeJson(store, `logindex/${D}/apt/${apt}.json`, legs);
      const airports = [...byApt.keys()].sort();
      await writeJson(store, `logindex/${D}/meta.json`, { fp: await fingerprint(D), builtAt, airports });
      out.set(D, new Set(airports));
    }
    for (const [d, st] of stampMemo) if (st.dirty) await writeJson(store, stampsPath(d), st.s);
    if (stale.length) log(`log cache: ${stale.length} days rebuilt in ${Math.round((Date.now() - started) / 1000)} s`);
    return out;
  }

  /** Every leg seen at any airport on the given local dates (the outcome log). */
  async function readLog(dates, cutoff = now()) {
    const files = [];
    for (const d of dates) files.push(...(await store.list(`boards/${d}/`)));
    const all = [];
    for (const f of files) { const r = await readJson(store, f); if (r) all.push(...r.legs); }
    return mergeVisibleLegs(all,cutoff);
  }

  // Dec 28: the outcome-log index for the log inputs, read file by file and trimmed before the merge,
  // so 60 days of 30 airports fit the deployment's 2 GB machine. Same legs as readLog, fewer fields.
  async function readLogSlim(dates, cutoff = now()) {
    const all = [];
    for (const d of dates) for (const f of await store.list(`boards/${d}/`)) {
      const r = await readJson(store, f);
      if (r) for (const l of r.legs) all.push(preMergeLeg(l));
    }
    return mergeVisibleLegs(all, cutoff).map(slimLogLeg);
  }

  // Dec 28: coverage receipts come from logindex/<D>/receipts.json (kept by pullBoard), so a scored flight
  // no longer parses every board file of 33 days; a board with no cached receipt is read once.
  async function pullsIndex(dates) {
    const idx = new Map();
    for (const d of dates) {
      const c = await readJson(store, receiptsPath(d), {});
      let changed = false;
      for (const f of await store.list(`boards/${d}/`)) {
        if (!Object.hasOwn(c, f)) { c[f] = receiptEntry(f, await readJson(store, f)); changed = true; }
        if (c[f]?.receipt) idx.set(c[f].key, c[f].receipt);
      }
      if (changed) await writeJson(store, receiptsPath(d), c);
    }
    return idx;
  }

  // ---- national feed (Dec 27) ----
  // A board for local date D counts as final once received after 04:00 local on D+1,
  // when the day's last flights have landed and their outcomes are on the board.
  const finalAfter = (date, tz) => finalPullAfter(date, tz, cfg.nationalFinalMin);
  async function boardRecord(iata, date, half) { return readJson(store, boardPath(date, iata, half)); }
  // Dec 28: whether a board exists and when it was pulled, from the per-day stamps (logindex/<D>/stamps.json)
  // instead of parsing the whole board. The backfill and summary checks asked this for every airport, half
  // and kept day each cycle: about 3,600 board parses (near 2 GB of JSON) per cycle on a 0.5 vCPU machine.
  // A board with no stamp (written before stamps existed, or mid-write) is read once, as before.
  const metaMemo = new Map();
  async function boardMeta(iata, date, half) {
    let m = metaMemo.get(date);
    if (!m) { m = { s: await readJson(store, stampsPath(date), {}), files: new Set(await store.list(`boards/${date}/`)) }; metaMemo.set(date, m); }
    const p = boardPath(date, iata, half);
    if (!m.files.has(p)) return null;
    if (Number.isFinite(m.s[p])) return { pulledAt: m.s[p] };
    const r = await readJson(store, p);
    return r ? { pulledAt: r.pulledAt } : null;
  }
  /** Backfill days that retention keeps (see cfg.retentionDays). */
  const keptBackfillDays = () => Number.isSafeInteger(cfg.retentionDays) && cfg.retentionDays > 0
    ? Math.max(0, Math.min(cfg.nationalBackfillDays, cfg.retentionDays - 3)) : cfg.nationalBackfillDays;
  async function nationalAirports(known, report) {
    for (const a of TOP30) {
      if (known[a]) continue;
      try { known[a] = await airport(a); }
      catch (e) { (report.nationalErrors ??= []).push(`${a}: ${e.message}`); }
    }
    return TOP30.filter(a => known[a]?.tz);
  }
  /** Pull what is missing: yesterday's final boards, tomorrow's schedule, then past days (backfill). */
  async function nationalPulls(T, known, report) {
    const airports = await nationalAirports(known, report);
    let calls = 0;
    const pullStarted = Date.now();
    const pull = async (a, date, half, force) => {
      try {
        await pullBoard(a, date, half, known, force); calls++; report.nationalBoardCalls = (report.nationalBoardCalls ?? 0) + 1;
        // Dec 28: a long history pull is otherwise silent until the cycle ends
        if (calls % 300 === 0) log(`national pull: ${calls} board calls so far, ${Math.round((Date.now() - pullStarted) / 1000)} s`);
      }
      catch (e) { (report.nationalErrors ??= []).push(`${a} ${date}/${half}: ${e.message}`); if (/cap/i.test(e.message)) throw e; }
    };
    for (const a of airports) {
      const tz = known[a].tz, today = localDate(T, tz);
      const yesterday = addDays(today, -1), tomorrow = addDays(today, 1);
      if (T >= finalAfter(yesterday, tz)) for (const half of [0, 1]) {
        const r = await boardMeta(a, yesterday, half);
        if (!(r?.pulledAt >= finalAfter(yesterday, tz))) await pull(a, yesterday, half, true);
      }
      // Dec 29: today's boards are otherwise pulled only as the day before's "tomorrow", so after a restart
      // same-day flights lacked the national schedule of their own day (z_car_day_vs_typ); pull once if missing
      for (const half of [0, 1]) if (!(await boardMeta(a, today, half))) await pull(a, today, half, false);
      for (const half of [0, 1]) if (!(await boardMeta(a, tomorrow, half))) await pull(a, tomorrow, half, false);
    }
    // backfill, newest first, bounded per cycle
    const backfillDays = keptBackfillDays();
    if (backfillDays < cfg.nationalBackfillDays) report.nationalBackfillDaysKept = backfillDays;
    for (let d = 2; d <= backfillDays && calls < cfg.nationalBackfillCalls; d++) {
      for (const a of airports) {
        const tz = known[a].tz, date = addDays(localDate(T, tz), -d);
        for (const half of [0, 1]) {
          if (calls >= cfg.nationalBackfillCalls) break;
          const r = await boardMeta(a, date, half);
          if (!(r?.pulledAt >= finalAfter(date, tz))) await pull(a, date, half, true);
        }
      }
    }
    if (calls) log(`national pull: ${calls} board calls in ${Math.round((Date.now() - pullStarted) / 1000)} s`);
    return airports;
  }
  /** Build or refresh the daily national summaries the pulls made possible. */
  // Dec 27: FAA registry + training aircraft-model list, checked against the 40 saved training rows
  // every time it loads (faa-registry.mjs). Plane facts need the registry join to reproduce all 40
  // rows; the model code needs the list to as well, and to equal the committed list when there is one.
  let faaMemo = null;
  let weatherMemo = {};
  const lampFailedAt = new Map(); // Dec 31: airport|runtime -> last failed LAMP fetch (ms), retried after 15 min
  const WEATHER_LAST_GOOD = 'weather/last-good.json';
  // Dec 28: the checked registry is kept as a compact file (faa/registry-checked.json) and reused by
  // every cycle; the FAA file is fetched and checked again only when that copy is missing or stale.
  const FAA_CACHE = 'faa/registry-checked.json';
  const committedList = () => existsSyncFs(modelListPath) ? JSON.parse(readFileSyncFs(modelListPath, 'utf8')).list : null;
  function faaMemoFrom(c) {
    const registry = expandRegistry(c.registry);
    const list = c.list;
    return { fileDate: c.fileDate, fetchedAt: c.fetchedAt, from: c.from, list, listSource: c.listSource, registryName: c.registryName,
      facts: (reg, year) => registryFacts(reg, registry, year, list),
      modelOf: reg => { const f = registry.get(reg); return f && f.mfr !== null ? modelString(reg, registry) : null; } };
  }
  async function faaRegistry(T, report) {
    if (!cfg.faaRegistryZip && !cfg.faaRegistryDownload) return null;
    const fresh = m => m && T - Date.parse(m.fileDate + 'Z') <= cfg.faaRegistryMaxAgeDays * DAY;
    const current = m => fresh(m) && (!cfg.faaRegistryDownload || T - m.fetchedAt < 7 * DAY);
    if (faaMemo?.failedAt && T - faaMemo.failedAt < 6 * HOUR) return null;
    if (faaMemo && !faaMemo.failedAt && current(faaMemo)) return faaMemo;
    try {
      // the checked copy, when it is current, was made from the same source and the same committed list
      const cached = await readJson(store, FAA_CACHE);
      const listNow = committedList();
      if (cached?.schema === 'travnr-faa-registry-checked-v1' && current(cached) &&
          (cached.from === (cfg.faaRegistryZip ?? FAA_REGISTRY_URL)) &&
          (listNow === null ? true : (cached.list ?? []).join('\n') === listNow.join('\n'))) {
        faaMemo = faaMemoFrom(cached);
        return faaMemo;
      }
      let buf, fetchedAt, from;
      if (cfg.faaRegistryZip) { buf = readFileSyncFs(cfg.faaRegistryZip); fetchedAt = T; from = cfg.faaRegistryZip; }
      else {
        const r = await fetch(FAA_REGISTRY_URL);
        if (!r.ok) throw new Error(`FAA registry download: HTTP ${r.status}`);
        buf = Buffer.from(await r.arrayBuffer()); fetchedAt = T; from = FAA_REGISTRY_URL;
      }
      const files = readZip(buf, ['MASTER.TXT', 'ACFTREF.TXT', 'DEREG.TXT']);
      buf = null;
      if (!files['MASTER.TXT'] || !files['ACFTREF.TXT']) throw new Error('FAA registry zip lacks MASTER or ACFTREF');
      const fileDate = files['MASTER.TXT'].modified;
      if (!fresh({ fileDate })) throw new Error(`FAA registry file dated ${fileDate} is older than ${cfg.faaRegistryMaxAgeDays} days`);
      const v = buildVerifiedList({ MASTER: files['MASTER.TXT'].text, ACFTREF: files['ACFTREF.TXT'].text, DEREG: files['DEREG.TXT']?.text });
      if (!v.registry) throw new Error('FAA registry does not reproduce the saved training plane facts');
      let list = v.list, listSource = list ? `rebuilt and checked against 40 training rows (${v.passing.map(c => `${c.registry}; ${c.window}`).join(' / ')})` : null;
      if (listNow) {
        if (!list || listNow.join('\n') !== list.join('\n')) { list = null; listSource = null; log('FAA registry: rebuilt aircraft-model list differs from models/combined/aircraft-model/model-list.json; z_model left unknown'); }
        else listSource = 'models/combined/aircraft-model/model-list.json, matched by this registry file';
      }
      const checked = { schema: 'travnr-faa-registry-checked-v1', fileDate, fetchedAt, from, list, listSource, registryName: v.registryName,
        registry: compactRegistry(v.registry) };
      await store.write(FAA_CACHE, JSON.stringify(checked));
      faaMemo = faaMemoFrom(checked);
      log(`FAA registry: file ${fileDate} from ${from}; plane facts checked; aircraft-model list ${list ? 'checked' : 'NOT available'}`);
      return faaMemo;
    } catch (e) {
      faaMemo = { failedAt: T };
      (report.registryErrors ??= []).push('FAA registry: ' + e.message);
      log(`FAA registry: ${e.message}`);
      return null;
    }
  }

  async function nationalSummaries(T, known, airports, report, faa = null) {
    const B = now();
    const sample = known[airports[0] ?? 'ATL']?.tz ?? 'America/New_York';
    const today = localDate(T, sample);
    const dates = [addDays(today, 1), today, ...Array.from({ length: Math.max(keptBackfillDays(), 1) }, (_, k) => addDays(today, -(k + 1)))];
    for (const D of dates) {
      const old = await readJson(store, `national/${D}.json`);
      const modelKey = faa ? `faa-registry ${faa.fileDate}` : 'adb';
      if (old?.complete && old?.scheduleComplete && (old.modelKey ?? 'adb') === modelKey) continue;
      const outcomeCovered = new Set(), scheduleCovered = new Set();
      for (const a of airports) {
        const tz = known[a].tz;
        const recs = await Promise.all([0, 1].map(h => boardMeta(a, D, h)));
        const prev = await Promise.all([0, 1].map(h => boardMeta(a, addDays(D, -1), h)));
        if (recs.every(r => Number.isFinite(r?.pulledAt) && r.pulledAt <= B)) scheduleCovered.add(a);
        if ([...recs.map(r => [r, D]), ...prev.map(r => [r, addDays(D, -1)])].every(([r, d]) => r?.pulledAt >= finalAfter(d, tz) && r.pulledAt <= B))
          outcomeCovered.add(a);
      }
      if (old && (old.modelKey ?? 'adb') === modelKey && old.complete === (outcomeCovered.size === TOP30.length) && old.scheduleComplete === (scheduleCovered.size === TOP30.length)) continue;
      if (!scheduleCovered.size) continue;
      const legs = await readLog([addDays(D, -1), D], B);
      const summary = buildNationalDay(D, legs, B, { outcomeCovered, scheduleCovered, modelOf: faa?.modelOf ?? null, modelKey: faa ? modelKey : null });
      await writeJson(store, `national/${D}.json`, summary);
      report.nationalSummariesBuilt = (report.nationalSummariesBuilt ?? 0) + 1;
    }
  }
  async function nationalDays(dates) {
    const m = new Map();
    for (const d of dates) { const r = await readJson(store, `national/${d}.json`); if (r?.schema === 'travnr-national-day-v1') m.set(d, r); }
    return m;
  }

  async function runCycle() {
    const T = now();
    metaMemo.clear();
    // Dec 28: elapsed time at each step of a cycle, so a slow step shows in the deployment log
    const cycleStart = Date.now();
    const stage = m => log(`stage ${Math.round((Date.now() - cycleStart) / 1000)} s: ${m}`);
    // Model bytes are loaded and validated before airport/board/provider calls,
    // even if this becomes an idle cycle.
    const bundle=loadModel(),modelIdentity=loadedModelIdentity(bundle),binding=officialShadowBinding(bundle);
    if(env.LIVE_EXPERIMENT_START_DAY!==undefined)assertShadowBinding(
      {policy:env.LIVE_EXPERIMENT_MODEL_POLICY,artifactSetSha256:env.LIVE_EXPERIMENT_MODEL_SHA256},binding);
    const today = new Date(T).toISOString().slice(0, 10);
    const watch = await loadWatchlist({ readTrips, watchlistFile: cfg.watchlistFile });
    // An idle grade-only cycle can inspect old research/legacy frozen rows
    // without authoring ANY new immutable prediction. Its separate scope
    // checks must still run even if legacy rows have unverified hashes.
    // Before any provider request for a WATCHED flight, repair only a
    // verified append-before-head crash gap; never rewrite original rows.
    const chainHead = watch.length
      ? await reconcileFrozenChainHead(store, {includeHorizonIndex:true})
      : { recovered: false, verifiedHorizonIndex:new Map() };
    const known = {};
    const logIndex = new Map();
    const report = { at:T,scoringPolicy:binding.policy,modelArtifactSetSha256:binding.artifactSetSha256,watched:0,scored:0,frozen:0,alerts:0,graded:0,errors:[] };
    // Reconcile derived advisor cards against the whole successfully loaded
    // watchlist before any source calls, including empty/idle cycles. Never
    // delete original alert history or frozen score records.
    const alerts = await readJson(store, 'alerts/current.json', {});
    const watchByKey=new Map(watch.map(w=>[`${w.trip.id}:${w.flightIndex}`,w]));
    for(const [key,card] of Object.entries(alerts)){
      const w=watchByKey.get(key);
      if(!w || !matchesAdvisorSchedule(card,w.trip) || card.flightIndex!==w.flightIndex){
        delete alerts[key];
        report.staleBookingAlertsRemoved=(report.staleBookingAlertsRemoved??0)+1;
      }
    }
    if(report.staleBookingAlertsRemoved)await writeJson(store,'alerts/current.json',alerts);
    if (chainHead.recovered) report.recoveredVerifiedFrozenScoreHead = {
      originalCount: chainHead.previousHeadCount, verifiedRows: chainHead.count };
    const faaReg = await faaRegistry(T, report);
    if (faaReg) report.faaRegistry = { fileDate: faaReg.fileDate, aircraftModelList: Boolean(faaReg.list) };
    if (cfg.nationalFeed) {
      try { const airports = await nationalPulls(T, known, report); await nationalSummaries(T, known, airports, report, faaReg); }
      catch (e) { (report.nationalErrors ??= []).push('national feed: ' + e.message); }
      if (report.nationalErrors?.length) log(`national feed: ${report.nationalErrors.length} problem(s); first: ${report.nationalErrors[0]}`);
      stage(`national pulls and summaries done (${report.nationalSummariesBuilt ?? 0} summaries built)`);
    }
    // 1. which flights matter now
    const active = [];
    for (const w of watch) {
      try {
        const o = await airport(w.f.origin); known[o.iata] = o;
        const d = await airport(w.f.dest); known[d.iata] = d;
        if (o.country !== 'US' || d.country !== 'US') {
          // Fail before requesting flight boards, history, aircraft or model
          // scoring. UNKNOWN country is not a negative or a domestic flight.
          report.unqualifiedDomesticScopeSkipped =
            (report.unqualifiedDomesticScopeSkipped ?? 0) + 1;
          continue;
        }
        const dep = bookingDeparture(w.f, o.tz);
        const hoursLeft = (dep - T) / HOUR;
        if (hoursLeft > LOOKAHEAD_H || hoursLeft < -KEEP_AFTER_H) continue;
        active.push({ ...w, dep, hoursLeft, o, d });
      } catch (e) { report.errors.push(`${w.f.carrier}${w.f.flightNumber}: ${e.message}`); }
    }
    report.watched = active.length;
    if (!active.length) {
      // Dec 28: say so, since a quiet log reads as a stuck run while the watched flights are still
      // more than LOOKAHEAD_H hours away.
      log(`cycle: 0 watched (no flight within ${LOOKAHEAD_H} h yet)${report.nationalBoardCalls ? `, ${report.nationalBoardCalls} national board calls` : ''}`);
      // Previously the early return skipped final destination pulls forever
      // once the last watched flight left the active lookahead window. This
      // silently censored frozen predictions even with a valid later label.
      // First grade cached receipts to register pending flights, then make
      // ONLY their already-due final pulls, and grade the resulting receipts.
      // Never start unrelated paid board/history calls without an open score.
      // Do not censor at the three-day grace deadline before attempting an
      // eligible, already-frozen final source. Older snapshots with no
      // grounded scheduled-arrival evidence still fail closed.
      const qualified = await gradeAll(T, report, { deferCensor: true });
      const pending = await readJson(store, 'grading/pending.json', {});
      const finalDue = Object.entries(pending).some(([k,v]) =>
        qualified.has(k) && Number.isFinite(v?.schedArr) && !v.finalPulled && !v.conflict &&
        (T - v.schedArr >= 3 * HOUR || earlyPullDue(v, T)));
      if (finalDue) await finalPulls(T, known, report, qualified);
      await gradeAll(T, report);
      // Persist the FINAL grade/error counts, not a pre-grading snapshot.
      await writeJson(store, 'status/last-cycle.json', report);
      return report;
    }

    // 2. free sources: FAA advisories, NWS points, weather
    const pageCache = await readJson(store, 'cache/faa-pages.json', {});
    let faa = null;
    try {
      faa = await fetchAdvisories(T, { fetch, receivedAt: now, utcDays: 3, cache: {
        get: async k => Number.isFinite(pageCache[k]?.t) && pageCache[k].t <= now()
          ? pageCache[k].lines ?? null : null,
        set: async (k, lines) => { pageCache[k] = { lines, t: now() }; },
        // Dec 27: first time this feed received the page, for the FAA plan posting clock.
        firstSeen: async k => Number.isFinite(pageCache[k]?.t) && pageCache[k].t <= now() ? pageCache[k].t : null
      } });
      for (const k of Object.keys(pageCache)) if (T - (pageCache[k].t ?? 0) > 3 * DAY) delete pageCache[k];
      await writeJson(store, 'cache/faa-pages.json', pageCache);
    } catch (e) { report.errors.push('FAA advisories: ' + e.message); }
    const airports = new Set(active.flatMap(a => [a.o.iata, a.d.iata]));
    const nws = {};
    const nwsFails = {};
    const nwsPoint = async iata => {
      if (Object.hasOwn(nws, iata)) return nws[iata];
      const p = `cache/nws/${iata}.json`;
      let pt = await readJson(store, p);
      // Dec 28: refetch while any family is missing, and keep each family's last good copy (mergeNwsPoint).
      // About 1 Iowa State request in 7 waits 15 s and fails, and a second try nearly always answers,
      // so allow 30 s (room for the retry) and ask only for the families still missing and those
      // whose copy is over an hour old.
      const famAt = x => pt?.familyFetchedAt?.[x] ?? pt?.fetchedAt;
      const families = NWS_FAMILIES.filter(x => !pt || pt[x] == null || !Number.isFinite(famAt(x)) || T - famAt(x) > HOUR);
      if (families.length) {
        const loc = known[iata]?.loc;
        if (loc) {
          const f = await fetchPoint(loc, T, { fetch, receivedAt: now, requestDeadlineMs: 30000, families, trainingRows: cfg.nwsTrainingRows,
            onFail: (fam, why) => { const k = `${fam}: ${why}`; nwsFails[k] = (nwsFails[k] ?? 0) + 1; } });
          const merged = mergeNwsPoint(pt, f, now());
          pt = merged;
          if (merged) await writeJson(store, p, pt);
        }
      }
      nws[iata] = pt;
      return pt;
    };
    for (const iata of airports) await nwsPoint(iata);
    if (Object.keys(nwsFails).length) log(`weather alerts: ${Object.values(nwsFails).reduce((a, b) => a + b, 0)} Iowa State request(s) failed after 3 tries: ` +
      Object.entries(nwsFails).map(([k, n]) => `${k} x${n}`).join('; '));
    // Dec 28: 20 s per family (was 9 s) and the last good copy per airport when a family's request fails
    const freshWeather = await fetchWeather([...airports].map(i => known[i]?.icao ?? 'K' + i), { fetch, receivedAt: now, requestDeadlineMs: 20000 }).catch(e => { report.errors.push('weather: ' + e.message); return null; });
    const failedWx = freshWeather === null ? Object.keys(weatherMemo).length : Object.values(freshWeather).filter(w => w.metarsOk === false || w.tafsOk === false).length;
    if (failedWx) log(`weather: a request failed for ${failedWx} airport(s); using each one's last good copy where it is recent enough`);
    // Dec 29: each cycle runs in a new process, so the last good copy is kept in the store too; before,
    // one failed weather request left wxo/wxd unknown for every flight scored in that cycle
    if (!Object.keys(weatherMemo).length) weatherMemo = (await readJson(store, WEATHER_LAST_GOOD, {})) ?? {};
    const weather = mergeWeather(weatherMemo, freshWeather, now());
    weatherMemo = weather;
    try { await writeJson(store, WEATHER_LAST_GOOD, weather); } catch (e) { log('weather: last good copy not saved: ' + e.message); }
    stage(`free sources done for ${active.length} watched flights`);

    // 3. per flight
    // Dec 30: NOAA LAMP runs for the 6 h shadow candidate, fetched once per run and kept in the store.
    let lampRuns = null;
    if (cfg.lamp && cfg.usualInbound && cfg.shadow6Model) {
      try {
        lampRuns = await boundedLampRuns(LAMP_AIRPORTS, T, { fetch, receivedAt: now, failedAt: lampFailedAt, budgetMs: cfg.lampBudgetMs,
          cache: { get: k => readJson(store, `${k}.json`), set: (k, v) => writeJson(store, `${k}.json`, v) } });
        report.lampRuns = Object.keys(lampRuns).length;
      } catch (e) { log('note: LAMP runs: ' + e.message); lampRuns = {}; }
    }
    for (const a of active) {
      // Once an immutable score append begins, ANY storage error must abort
      // this cycle. Continuing to another flight after an uncertain head or
      // manifest write could fork the chain or double-freeze the same horizon.
      let immutableWriteStarted = false;
      try {
        const key = `${a.trip.id}:${a.flightIndex}`;
        // A stale prior advisor card cannot suppress first-sight scoring or
        // remain active after the booking revision is observed.
        const previous=alerts[key];
        if(previous&&!matchesAdvisorSchedule(previous,a.trip)) {
          delete alerts[key];
          report.staleBookingAlertsRemoved=(report.staleBookingAlertsRemoved??0)+1;
        }
        const bookingBinding=frozenBookingBinding(a.trip.id,a.flightIndex,a.f);
        const recovery = await restoreFrozenHorizonManifest(store,
          chainHead.verifiedHorizonIndex, {tripId:a.trip.id,flightIndex:a.flightIndex,
            departure:a.dep,serviceDate:a.f.date,bookingBinding});
        const frozenRows = recovery.manifest;
        if (recovery.restored) report.recoveredVerifiedFrozenHorizons =
          (report.recoveredVerifiedFrozenHorizons ?? 0) + recovery.restored;
        const due = a.hoursLeft > 0 ? dueHorizon(a.hoursLeft, frozenRows.horizons) : null;
        const prevAlert = alerts[key];
        const rollingDue = a.hoursLeft > 0 && a.hoursLeft <= 12 && (!prevAlert || T - prevAlert.scoredAt >= cfg.rollingRefreshMin * MIN);
        const firstSight = !prevAlert && a.hoursLeft > 0;
        if (!due && (cfg.horizonsOnly || (!rollingDue && !firstSight))) continue;
        stage(`flight ${a.f.carrier}${a.f.flightNumber} ${a.f.date} (${due ? due + ' h' : 'refresh'}) started`);
        // boards: the halves of the flight's date at both ends that have started (or hold the departure)
        const oDate = a.f.date, depMin = localMinutes(a.dep, a.o.tz);
        const wanted = [[a.o.iata, oDate, halfOf(depMin)], [a.d.iata, localDate(a.dep, a.d.tz), halfOf(localMinutes(a.dep, a.d.tz))]];
        for (const [iata, date, h] of wanted) for (const half of [0, 1]) {
          const tz = known[iata].tz;
          const start = zonedToUtc(date, HALVES[half][2], tz);
          if (half === h || start <= T) await pullBoard(iata, date, half, known);
        }
        // Dec 30: a flight that lands after local midnight at its destination needs that next day's
        // schedule there (destination arrival bank, z_dst_arrhour_vs_typ); the national pulls reach only
        // each airport's tomorrow, so a 24 h point lacked it (WN1622 Dec 30). Pull the arrival day's two
        // halves once if missing (2 units each). LIVE_PULL_ARRIVAL_DAY=0 turns it off.
        const arrDay = cfg.pullArrivalDay ? arrivalDayAtDest(a.f.arrivalLocal, a.dep, a.d.tz) : null;
        if (arrDay) for (const half of [0, 1]) if (!(await boardMeta(a.d.iata, arrDay, half))) {
          try { await pullBoard(a.d.iata, arrDay, half, known); report.arrivalDayBoardPulls = (report.arrivalDayBoardPulls ?? 0) + 1; }
          catch (e) { log(`note: arrival day board ${a.d.iata} ${arrDay}/${half}: ${e.message}`); }
        }
        const dates = [addDays(oDate, -2), addDays(oDate, -1), oDate, addDays(oDate, 1)];
        let network = await readLog(dates);
        // Route alone is not flight identity, even when the provider was queried
        // by number. Require the booked number (operating or marketing), date
        // and route on BOTH board and direct responses. Do not select the first
        // of multiple operating identities or contradictory same-receipt rows.
        const bookedNumber = `${a.f.carrier}${Number(a.f.flightNumber)}`;
        const matchesBooking = l => l && isDomestic(l) &&
          l.origin === a.f.origin && l.dest === a.f.dest &&
          localDate(l.schedDep, a.o.tz) === oDate &&
          (l.flight === bookedNumber || `${l.marketing}${l.digits}` === bookedNumber);
        let candidates = network.filter(matchesBooking);
        let targetOriginalResponse = null;
        if (!candidates.length) {
          const startedAt = now();
          if (!Number.isFinite(startedAt) || startedAt<T) throw Error('Direct flight request clock reversed or invalid');
          const r = await adb.flight(`${a.f.carrier}${a.f.flightNumber}`, a.f.date);
          const list = Array.isArray(r) ? r : r ? [r] : [];
          const receivedAt = now();
          if (!Number.isFinite(receivedAt) || receivedAt < startedAt) throw Error('Direct flight source clock reversed or invalid');
          targetOriginalResponse = sourceReceiptFor(r,'flight',receivedAt);
          // Merge before selection so conflicting copies of one operating
          // identity remain quarantined instead of choosing response order.
          candidates = mergeLegs(list.map(x => legFromAdb(x, { seenAt: receivedAt, known })))
            .filter(matchesBooking);
        }
        if (candidates.length > 1) {
          report.identityConflictsSkipped=(report.identityConflictsSkipped??0)+1;
          continue;
        }
        let leg = candidates[0];
        if (!leg) { report.errors.push(`${a.f.carrier}${a.f.flightNumber} ${a.f.date}: not found on the board or by flight number`); continue; }
        if (leg.identityConflict) {
          report.identityConflictsSkipped=(report.identityConflictsSkipped??0)+1;
          // No customer alert, frozen score, or grading based on cross-route
          // merged source identity. A later independently verified version is required.
          continue;
        }
        // A provider-updated schedule and the booking's enrolled schedule are
        // two distinct time versions. No T−2/T−6 inference can mix one
        // schedule's feature hour with the other's horizon and claimed flight.
        if (leg.schedDep !== a.dep) {
          report.scheduleMismatchSkipped=(report.scheduleMismatchSkipped??0)+1;
          continue;
        }
        // plane: today's legs (2 and 6 h), last night, and its facts
        let planeLegs = null, planeLegsYesterday = null, aircraft = null;
        if (normalizedRegistration(leg.reg) === leg.reg && leg.reg && a.hoursLeft <= 8) {
          planeLegs = await cachedReg(leg.reg, oDate, T, known, 30, report);
          planeLegsYesterday = await cachedReg(leg.reg, addDays(oDate, -1), T, known, 24 * 60, report);
          // the FAA registry gives the training plane facts for free; AeroDataBox only without it
          if (!faaReg) aircraft = await aircraftInfo(leg.reg);
          // Dec 27: the inbound plane's origin board (x_up_* inputs: how that airport's departures
          // are running). Pull its started halves when the inbound comes from an airport we don't cover.
          // Dec 29: the first flight of the day comes from last night's leg, so look in yesterday's legs too
          const inbound = [...(planeLegs ?? []), ...(planeLegsYesterday ?? [])].filter(l => l && l.dest === leg.origin && Number.isFinite(l.schedDep) &&
            l.schedDep < leg.schedDep && /^[A-Z]{3}$/.test(l.origin ?? '')).sort((x, y) => y.schedDep - x.schedDep)[0];
          if (inbound) {
            try {
              if (!known[inbound.origin]) known[inbound.origin] = await airport(inbound.origin);
              const tz = known[inbound.origin]?.tz;
              if (tz) {
                const upDate = localDate(T, tz);
                for (const half of [0, 1]) if (zonedToUtc(upDate, HALVES[half][2], tz) <= T) await pullBoard(inbound.origin, upDate, half, known);
                network = await readLog(dates);
              }
            } catch (e) { log(`note: inbound origin board ${inbound.origin}: ${e.message}`); }
            // Dec 29: the inbound origin's weather alerts must be received before this flight's
            // capture time (v3InboundOriginNws refuses a later receipt); fetched after it, they were
            // always unknown. The later call below reuses this copy.
            try { if (known[inbound.origin]?.loc) await nwsPoint(inbound.origin); }
            catch (e) { log(`note: inbound origin weather ${inbound.origin}: ${e.message}`); }
          }
        }
        // Dec 28: a regional flight named only by its selling airline takes the operator its own
        // past legs show (operatorFromHistory), so its history matches and the model sees the
        // operating carrier, as in training. The history pieces are the ones cachedHistory buys anyway.
        if (leg.carrier === leg.marketing) {
          try {
            const pieceLegs = [];
            for (const [from, to] of historyRanges(oDate, cfg.historyMaxDays)) pieceLegs.push(...(await historyPiece(a.f, from, to, known)).legs);
            const op = operatorFromHistory(leg, pieceLegs, now());
            if (op) {
              log(`operator: ${leg.flight} ${oDate} is ${op.carrier}${leg.digits} on its last ${op.legs} legs; scored as ${op.carrier}${leg.digits}`);
              leg = { ...leg, carrier: op.carrier, flight: `${op.carrier}${leg.digits}`,
                key: `${op.carrier}${leg.digits}|${leg.origin}|${oDate}`, operatorFrom: { source: 'flight number history', legs: op.legs } };
            }
          } catch (e) { log(`note: operator check ${leg.flight} ${oDate}: ${e.message}`); }
        }
        const history = await cachedHistory(leg, a.f, oDate, known);
        const aircraftByReg = {};
        let lookups = 0;
        for (const r of [...new Set((history ?? []).map(l => l.reg).filter(r=>r && normalizedRegistration(r)===r))]) {
          const c = await readJson(store, `cache/aircraft/${r}.json`);
          if (c) aircraftByReg[r] = aircraftFactsReceipt(c,r);
          else if (!faaReg && lookups < cfg.maxAircraftLookups) { lookups++; aircraftByReg[r] = await aircraftInfo(r); }
        }
        const pulls = await pullsIndex([...dates, ...Array.from({ length: 30 }, (_, k) => addDays(oDate, -3 - k))]);
        const covered = (apt, date) => {
          const tz = known[apt]?.tz; if (!tz) return false;
          return [0, 1].every(h => halfCovered(pulls.get(`${apt}|${date}|${h}`), date, h, tz, capturedAt));
        };
        // Schedule comparisons can use an already received next-day board;
        // include the same loaded service dates without any extra paid call.
        const logDates = [...new Set([...dates, ...Array.from({ length: 62 }, (_, k) => addDays(oDate, -k))])];
        // Dec 27: with the national feed the log holds 60+ days of 30 airports' boards. Read and
        // merge it once per cycle, index it by airport, and pass each flight only the legs at its
        // two airports (all that the log inputs use).
        // Dec 28: one index per cycle covering every watched flight's dates (one copy per flight date
        // ran the feed out of memory once the national log held 60 days). The log inputs filter by
        // their own day windows, so extra days in the index change no value.
        // Dec 28: the log comes from the per-date cache (dateLog), read only for this flight's two airports.
        if (!logIndex.has('dates')) {
          const all = new Set(logDates);
          for (const b of active) {
            const d0 = b.f.date;
            for (const d of [addDays(d0, -2), addDays(d0, -1), d0, addDays(d0, 1)]) all.add(d);
            for (let k = 0; k < 62; k++) all.add(addDays(d0, -k));
          }
          stage('log cache check started');
          logIndex.set('dates', await refreshDateLogs([...all], T));
          stage('log cache ready');
        }
        const outcomeLog = [];
        {
          const seen = new Set();
          for (const apt of [leg.origin, leg.dest]) for (const [d, apts] of logIndex.get('dates')) {
            if (!apts.has(apt)) continue;
            for (const l of await readJson(store, `logindex/${d}/apt/${apt}.json`, [])) if (!seen.has(l.key)) { seen.add(l.key); outcomeLog.push(l); }
          }
        }
        const capturedAt = now();
        const leadAtCapture = (leg.schedDep - capturedAt) / HOUR;
        if (!Number.isFinite(capturedAt) || capturedAt < T) throw Error('Feature source clock reversed or invalid');
        if (!legSeenBy(leg,capturedAt)) {
          report.unqualifiedTargetReceiptSkipped = (report.unqualifiedTargetReceiptSkipped ?? 0) + 1;
          continue;
        }
        if (leadAtCapture <= 0) {
          report.skippedAfterDeparture = (report.skippedAfterDeparture ?? 0) + 1;
          continue;
        }
        // Evaluate all source availability at the per-flight instant AFTER
        // network responses, never the earlier cycle start.
        // The original saved v2/v3 aircraft features are sensitive to assignment
        // errors. A registration-query row can refer to another plane or stale
        // flight version; never pass those rows as known predecessor features.
        // Preserve the other independent feature families and research-only mode.
        const {today: qualifiedToday, yesterday: qualifiedYesterday, crossDayConflict} =
          consistentRotationDays(planeLegs, planeLegsYesterday, leg, capturedAt, oDate, addDays(oDate,-1), { dropStaleFuture: cfg.rotationDropStaleFuture });
        if (qualifiedToday?.droppedStaleFuture)
          report.staleFutureRotationLegsDropped = (report.staleFutureRotationLegsDropped ?? 0) + qualifiedToday.droppedStaleFuture.length;
        const targetRotationCompatible=liveRotationTargetCompatible(qualifiedToday,leg,capturedAt);
        const matchedToday=targetRotationCompatible?qualifiedToday:null;
        const matchedYesterday=targetRotationCompatible?qualifiedYesterday:null;
        if(qualifiedToday&&!targetRotationCompatible)
          report.rotationTargetStateOrClockHolds=(report.rotationTargetStateOrClockHolds??0)+1;
        if (crossDayConflict)
          report.crossDayRotationConflicts = (report.crossDayRotationConflicts ?? 0) + 1;
        if (planeLegs && !matchedToday)
          report.unqualifiedRotationResponses = (report.unqualifiedRotationResponses ?? 0) + 1;
        if (planeLegsYesterday && matchedToday && !matchedYesterday)
          report.unqualifiedPreviousDayRotationResponses = (report.unqualifiedPreviousDayRotationResponses ?? 0) + 1;
        const scheduleCovered = (apt,date,window) =>
          scheduleBoardCovered(pulls,apt,date,known[apt]?.tz,capturedAt,window);
        // Dec 27: a missing distance is computed from the two airports' coordinates (great circle, miles),
        // the same measure the training data's distance uses; it is never a silent zero.
        if (!Number.isFinite(leg.distanceMiles)) {
          const gc = greatCircleMiles(known[leg.origin]?.loc, known[leg.dest]?.loc);
          if (Number.isFinite(gc)) leg.distanceMiles = gc;
        }
        // Dec 27: weather alerts at the airport the inbound plane left from (free, Iowa State IEM),
        // read at the inbound leg's own cutoff inside buildInput.
        if (matchedToday) {
          const prev = inboundState(leg, [...matchedToday, ...(matchedYesterday ?? [])], capturedAt).prevLeg;
          if (prev?.origin && /^[A-Z]{3}$/.test(prev.origin)) {
            try { if (!known[prev.origin]) known[prev.origin] = await airport(prev.origin); await nwsPoint(prev.origin); }
            catch (e) { log(`note: inbound origin weather ${prev.origin}: ${e.message}`); }
          }
        }
        const national = cfg.nationalFeed ? {
          days: await nationalDays(Array.from({ length: 64 }, (_, k) => addDays(oDate, 1 - k))),
          tailReg: matchedToday && normalizedRegistration(leg.reg) === leg.reg ? leg.reg : null,
          model: matchedToday ? (faaReg ? (normalizedRegistration(leg.reg) === leg.reg ? faaReg.modelOf(leg.reg) : null) : (leg.model ?? null)) : null,
          historyModels: faaReg ? [...new Set((history ?? []).map(l => l.reg ? faaReg.modelOf(l.reg) : null).filter(Boolean))]
            : [...new Set((history ?? []).map(l => l.model).filter(Boolean))],
          modelKey: faaReg ? `faa-registry ${faaReg.fileDate}` : 'adb',
        } : null;
        const inputCtx = { T: capturedAt, target: leg, network, log: outcomeLog, covered, scheduleCovered,
          planeLegs: matchedToday, planeLegsYesterday: matchedYesterday,
          aircraft: matchedToday ? aircraft : null, history, aircraftByReg, weather, faa, nws, national, tafTrainingTail: cfg.tafTrainingTail, tafEmptyVisibAbsent: cfg.tafEmptyVisibAbsent, cancTodayMinPastMin: cfg.cancTodayMinPastMin, lagFinalAt: cfg.lagRule === 'availability' ? (d => finalPullAfter(d, 'America/Los_Angeles', cfg.nationalFinalMin)) : null, nwsTrainingRows: cfg.nwsTrainingRows, v3InboundTrainingNaN: cfg.v3InboundTrainingNaN, xUpTrainingZero: cfg.xUpTrainingZero,
          registry: faaReg ?? null };
        const { input, missing, sourceTimes } = buildInput(inputCtx);
        // For the board-selected path, re-read only the four existing relevant
        // local board originals. No extra provider request. This witnesses
        // schedule identity alone, not every feature of the merged leg.
        let targetBoardScheduleOriginalResponse=null;
        if(due&&!targetOriginalResponse&&store.kind==='fs'){
          const witnesses=[];
          for(const [iata,date] of wanted)for(const half of [0,1]){
            try{
              const rec=await readJson(store,boardPath(date,iata,half));
              const w=verifyBoardScheduleWitness(store.root,rec,leg,known,capturedAt);
              if(w)witnesses.push(w);
            }catch{report.boardScheduleWitnessIntegrityHolds=(report.boardScheduleWitnessIntegrityHolds??0)+1;}
          }
          witnesses.sort((x,y)=>y.bodyDurableReadbackUtc.localeCompare(x.bodyDurableReadbackUtc)||x.receiptId.localeCompare(y.receiptId));
          targetBoardScheduleOriginalResponse=witnesses[0]??null;
          if(!targetBoardScheduleOriginalResponse)report.boardScheduleWitnessMissing=(report.boardScheduleWitnessMissing??0)+1;
        }
        // Dec 29: shadow usual-inbound 2 h inputs (LIVE_USUAL_INBOUND=on). Written beside the run for
        // later side-by-side scoring; never read by the live score below. A failure here is logged only.
        let uiShadowInputs = null;
        const shadowRoom = (due === 2 || due === 6) && (cfg.uiShadowModel || cfg.shadow6Model) ? shadowHeapOk(cfg.shadowHeapMaxShare, report) : true;
        if (cfg.usualInbound && due === 2) {
          try {
            const pairDays = await uiPairDays(oDate);
            const ui = usualInboundInputs({ target: leg, T: capturedAt, legs: network, pairDays });
            uiShadowInputs = ui.inputs;
            const up = `shadow-ui/${a.f.date}/${a.f.carrier}${a.f.flightNumber}-${a.f.origin}-2h.json`;
            if (!(await readJson(store, up))) {
              await writeJson(store, up, { schema: 'travnr-shadow-ui-v1', flight: `${a.f.carrier}${a.f.flightNumber}`, flightKey: leg.key,
                date: a.f.date, origin: a.f.origin, dest: a.f.dest, horizonHours: 2, capturedAt, hoursLeft: leadAtCapture,
                planeNamed: !!(matchedToday && leg.reg), inputs: ui.inputs, provenance: ui.provenance });
              report.usualInboundSaved = (report.usualInboundSaved ?? 0) + 1;
            }
          } catch (e) { log('note: usual-inbound inputs not saved: ' + e.message); }
        }
        const s = score(bundle, input, leadAtCapture);
        // Dec 27 (Karim): no fill-ins. Every input source must have arrived. A NaN the saved
        // model also saw in training (for example no program in force, so no program length)
        // is a real value; a source that never arrived is a gap, and the flight is not scored.
        // Only gaps in inputs the head at this horizon actually uses count (provenance.mjs relevantGaps).
        const sourceGaps = relevantGaps([...new Set(missing)], horizonFeatures(bundle, due ?? s.horizonHours));
        // Dec 30: 6 h shadow candidate (LIVE_SHADOW_6H_MODEL): no plane inputs, yesterday's outcomes only once the
        // national record is final (availability lag), plus the 17 usual-inbound inputs. Its own input is built from
        // the same stored boards (no provider call); never changes a live score, frozen record or alert.
        if (due === 6 && cfg.usualInbound && cfg.shadow6Model && shadowRoom && shadow6Bundle()) {
          try {
            const pairDays = await uiPairDays(oDate);
            const ui6 = usualInboundInputs({ target: leg, T: capturedAt, legs: network, pairDays });
            const b6 = buildInput({ ...inputCtx, lagFinalAt: d => finalPullAfter(d, 'America/Los_Angeles', cfg.nationalFinalMin) });
            const lamp = lampRuns ? lampInputs(lampRuns, leg, capturedAt) : null;
            await shadow6Score({ a, leg, input: b6.input, missing: b6.missing, capturedAt, leadAtCapture, uiInputs: ui6.inputs, lamp,
              liveGaps: relevantGaps([...new Set(missing)], horizonFeatures(bundle, 6)), report });
          } catch (e) { log('note: 6 h shadow score: ' + e.message); }
        }
        if (uiShadowInputs && shadowRoom && uiModelBundle()) {
          try { await shadowUiScore({ a, leg, input, missing, capturedAt, leadAtCapture, uiInputs: uiShadowInputs, liveGaps: sourceGaps, report }); }
          catch (e) { log('note: usual-inbound shadow score: ' + e.message); }
        }
        if (cfg.strictInputs && sourceGaps.length) {
          report.incompleteNotScored = (report.incompleteNotScored ?? 0) + 1;
          (report.incomplete ??= []).length < 50 && report.incomplete.push({ flight: `${a.f.carrier}${a.f.flightNumber} ${a.f.date}`, missing: sourceGaps });
          log(`incomplete: ${a.f.carrier}${a.f.flightNumber} ${a.f.date} missing ${sourceGaps.join('; ')}`);
          // Dec 29: keep the inputs of a refused horizon point (first try only) so a model that does not
          // read the missing inputs, such as the no-plane 2 h/6 h candidate, can be scored on it later
          // and graded side by side. Nothing is scored or frozen here. LIVE_SAVE_INCOMPLETE_INPUTS=0 turns it off.
          if (cfg.saveIncompleteInputs && due) {
            const ip = `incomplete/${a.f.date}/${a.f.carrier}${a.f.flightNumber}-${a.f.origin}-${due}h.json`;
            try {
              if (!(await readJson(store, ip))) {
                await writeJson(store, ip, { flight: `${a.f.carrier}${a.f.flightNumber}`, date: a.f.date, origin: a.f.origin,
                  dest: a.f.dest, horizonHours: due, capturedAt, hoursLeft: leadAtCapture, missing: sourceGaps, input });
                report.incompleteInputsSaved = (report.incompleteInputsSaved ?? 0) + 1;
              }
            } catch (e) { log('note: incomplete inputs not saved: ' + e.message); }
          }
          continue;
        }
        report.scored++;
        if (due) {
          const fs = score(bundle, input, leadAtCapture, due);
          const completedAt = now();
          const actualHoursLeft = (leg.schedDep - completedAt) / HOUR;
          // Do not backdate scores to the cycle start or silently substitute a changed schedule.
          if (leg.schedDep === a.dep && completedAt >= T &&
              dueHorizon(actualHoursLeft, frozenRows.horizons) === due) {
            immutableWriteStarted = true;
            await freeze(store, { flightKey: leg.key, tripId: a.trip.id, flightIndex: a.flightIndex, horizon: due, bookingBinding,
              scoredAt: completedAt, cycleStartedAt: T, sourceSnapshotAt: capturedAt,
              departure: leg.schedDep,
              // Original received flight-version schedule, inside the
              // immutable score hash. Allows final outcome recovery without
              // relying on a now-vanished watchlist or source cache. Never
              // infer an unknown arrival from a generic 3h flight duration.
              scheduledArrival: Number.isFinite(leg.schedArr) ? leg.schedArr : null,
              hoursLeft: actualHoursLeft,
              ...(targetOriginalResponse ? { targetOriginalResponse } : {}),
              ...(targetBoardScheduleOriginalResponse ? {targetBoardScheduleOriginalResponse} : {}),
              qualifiedLivePrediction: false, modelVersion: fs.modelVersion,
              modelArtifactSetSha256:modelIdentity.artifactSetSha256,
              faaPlanStatus:fs.faaPlanStatus,
              unknownInputPolicy:fs.unknownInputPolicy,sourceGaps,unknownModelValues:fs.missingInputs,
              inputProvenance:inputProvenance(sourceTimes,wanted.flatMap(([iata,date])=>[0,1].map(half=>({airport:iata,date,half,pulledAt:pulls.get(`${iata}|${date}|${half}`)?.pulledAt})).filter(r=>Number.isFinite(r.pulledAt)))),
              score: { dot: fs.dot, cancel: fs.cancel, material: fs.material, abstain: fs.abstain, outOfSupport: fs.outOfSupport },
              coverage:fs.coverage,coverageByHead:fs.coverageByHead,missing:[...new Set(missing)],input:fs.qualifiedInput });
            frozenRows.horizons.push(due);
            await writeJson(store, `frozen/${a.trip.id}-${a.flightIndex}-${a.f.date}.json`, frozenRows);
            immutableWriteStarted = false;
            report.frozen++;
          } else {
            report.skippedFreeze = (report.skippedFreeze ?? 0) + 1;
          }
        }
        const missed = missedHorizons(leadAtCapture, frozenRows.horizons);
        const alert = buildAlert({ trip: a.trip, flightIndex: a.flightIndex, leg, score:s,input:s.qualifiedInput,missing:[...new Set(missing)],scoredAt:now(),frozen:frozenRows.horizons });
        alert.missedHorizons = missed;
        const prev = alerts[key];
        const sends = deliveries(prev, alert, { mode: cfg.emailMode, now: T });
        alert.emailedAt = prev?.emailedAt ?? null;
        for (const d of sends.filter(x => x.channel === 'email')) {
          const mail = emailText(alert, { advisorUrl: cfg.advisorUrl });
          const sent = d.send && cfg.emailWebhook && cfg.emailTo.length ? await sendEmail(cfg, mail) : false;
          await appendJsonl(store, `outbox/${today}.jsonl`, [{ at: T, alertId: alert.id, sent, ...mail }]);
          alert.emailedAt = T;
        }
        if (!prev || prev.level !== alert.level) await appendJsonl(store, `alerts/log/${today}.jsonl`, [{ at: T, id: alert.id, from: prev?.level ?? null, to: alert.level, dot: s.dot, material: s.material, cancel: s.cancel, horizon: s.horizonHours }]);
        alerts[key] = alert;
        if (LEVELS[alert.level] >= LEVELS.watch) report.alerts++;
      } catch (e) {
        if (immutableWriteStarted)
          throw Error('PILOT_FROZEN_WRITE_UNCERTAIN_ABORT_CYCLE', {cause:e});
        if(typeof e?.message==='string'&&e.message.startsWith('PILOT_FROZEN_MANIFEST_')) {
          // Remove only the derived current card, never the original alert log.
          delete alerts[`${a.trip.id}:${a.flightIndex}`];
          report.frozenManifestHoldCount=(report.frozenManifestHoldCount??0)+1;
        }
        report.errors.push(`${a.f.carrier}${a.f.flightNumber} ${a.f.date}: ${e.message}`);
      }
    }
    // drop alerts for flights long gone
    for (const [k, v] of Object.entries(alerts)) if (T - v.schedDep > KEEP_AFTER_H * HOUR) delete alerts[k];
    await writeJson(store, 'alerts/current.json', alerts);
    stage('flights done; grading');
    // 4. final board pulls for grading: halves that ended 3+ hours ago at airports with frozen scores
    const qualified = await gradeAll(T, report, { deferCensor: true });
    await finalPulls(T, known, report, qualified);
    await gradeAll(T, report);
    // Dec 29: usual-inbound pairs index, after scoring and grading (LIVE_USUAL_INBOUND=on only)
    if (cfg.usualInbound) {
      try { await uiIndexTick(T, report); } catch (e) { log('note: usual-inbound index: ' + e.message); }
    }
    if (cfg.usualInbound && (uiModelBundle() || shadow6Bundle())) {
      try { await shadowUiGrade(T, report); } catch (e) { log('note: usual-inbound shadow grades: ' + e.message); }
    }
    await writeJson(store, 'status/last-cycle.json', report);
    const hs = getHeapStatistics();
    report.heapUsedMB = Math.round(hs.used_heap_size / 1048576); report.heapLimitMB = Math.round(hs.heap_size_limit / 1048576);
    log(`cycle: ${report.watched} watched, ${report.scored} scored, ${report.frozen} frozen, ${report.alerts} alerts, ${report.graded} graded, ${report.errors.length} errors, heap ${report.heapUsedMB}/${report.heapLimitMB} MB`);
    return report;
  }

  // Dec 29: usual-inbound shadow candidate (cfg.uiShadowModel). One score per flight at its 2 h point, from
  // the same input the live model saw plus the 17 usual-inbound inputs (z_ prefix, as in training), under the
  // same no-fill-in rule for the inputs this candidate reads. Graded later with the frozen-row outcome rule.
  let uiModel;
  function uiModelBundle() {
    if (uiModel === undefined) {
      try { uiModel = cfg.uiShadowModel ? loadCombined(resolve(cfg.uiShadowModel)) : null; }
      catch (e) { log('note: usual-inbound shadow model not loaded: ' + e.message); uiModel = null; }
    }
    return uiModel;
  }
  async function shadowUiScore({ a, leg, input, missing, capturedAt, leadAtCapture, uiInputs, liveGaps, report }) {
    const p = `shadow/ui2h/${a.f.date}/${a.f.carrier}${a.f.flightNumber}-${a.f.origin}.json`;
    if (await readJson(store, p)) return;
    const m = uiModelBundle();
    const extra = { ...(input.extra ?? {}) };
    for (const [k, v] of Object.entries(uiInputs ?? {})) extra['z_' + k] = v ?? null;
    const gaps = relevantGaps([...new Set(missing)], horizonFeatures(m, 2));
    const rec = { schema: 'travnr-shadow-ui-score-v1', model: m.manifest.version, flightKey: leg.key,
      flight: `${a.f.carrier}${a.f.flightNumber}`, date: a.f.date, origin: a.f.origin, dest: a.f.dest,
      departure: leg.schedDep, scheduledArrival: leg.schedArr, scoredAt: capturedAt, hoursLeft: leadAtCapture,
      identity: { origin: input.origin, dest: input.dest, flight: input.flight, carrier: input.carrier },
      liveComplete: !liveGaps.length, gaps, uiInputs };
    if (!gaps.length) {
      const c = scoreCombined(m, { ...input, extra }, 2);
      rec.p = { dot: c.dot, cancel: c.cancel, material: c.material }; rec.abstain = c.abstain;
      report.uiShadowScored = (report.uiShadowScored ?? 0) + 1;
    } else report.uiShadowIncomplete = (report.uiShadowIncomplete ?? 0) + 1;
    await writeJson(store, p, rec);
  }
  // Dec 30: 6 h shadow candidate (cfg.shadow6Model), scored once per flight at its 6 h point; graded with the 2 h ones.
  let model6;
  function shadow6Bundle() {
    if (model6 === undefined) {
      try {
        model6 = cfg.shadow6Model ? loadModel(resolve(cfg.shadow6Model)) : null;
        if(model6)shadow6Binding(model6,loadedModelIdentity(model6));
      }
      catch (e) { log('note: 6 h shadow model not loaded: ' + e.message); model6 = null; }
    }
    return model6;
  }
  async function shadow6Score({ a, leg, input, missing, capturedAt, leadAtCapture, uiInputs, lamp = null, liveGaps, report }) {
    const p = `shadow/ui6h/${a.f.date}/${a.f.carrier}${a.f.flightNumber}-${a.f.origin}.json`;
    if (await readJson(store, p)) return;
    const m = shadow6Bundle();
    const extra = { ...(input.extra ?? {}) };
    for (const [k, v] of Object.entries(uiInputs ?? {})) extra['z_' + k] = v ?? null;
    const hz=exactShadow6Horizon(m);
    const binding=shadow6Binding(m,loadedModelIdentity(m));
    const feats6 = new Set(Object.values(hz.heads).flat().flatMap(c=>c.meta.features));
    const gaps = relevantGaps([...new Set(missing)], feats6);
    // Dec 30: a candidate that reads LAMP needs the run at each covered airport; no run means no score (no fill-in).
    if (LAMP_KEYS.some(k => feats6.has(k))) {
      if (!lamp) gaps.push('z_*_lamp_* (LIVE_LAMP off)'); else { Object.assign(extra, lamp.z); gaps.push(...lamp.gaps); }
    }
    const rec = { schema: 'travnr-shadow-6h-score-v1', ...binding, flightKey: leg.key,
      flight: `${a.f.carrier}${a.f.flightNumber}`, date: a.f.date, origin: a.f.origin, dest: a.f.dest,
      departure: leg.schedDep, scheduledArrival: leg.schedArr, scoredAt: capturedAt, hoursLeft: leadAtCapture,
      identity: { origin: input.origin, dest: input.dest, flight: input.flight, carrier: input.carrier },
      liveComplete: !liveGaps.length, gaps, uiInputs, lamp: lamp ? lamp.z : null };
    Object.assign(rec,shadow6ScoreState(gaps.length?null:scoreCombined(m,{...input,extra},6),gaps));
    if(rec.scoreStatus==='SCORED_RESEARCH_ONLY')report.shadow6Scored=(report.shadow6Scored??0)+1;
    else if(rec.scoreStatus==='ABSTAINED_RESEARCH_ONLY')report.shadow6Abstained=(report.shadow6Abstained??0)+1;
    else report.shadow6Incomplete=(report.shadow6Incomplete??0)+1;
    await writeJson(store, p, rec);
  }
  async function shadowUiGrade(T, report) {
    if (uiModelBundle()) await shadowGradeDir('ui2h', T, report);
    if (shadow6Bundle()) await shadowGradeDir('ui6h', T, report);
  }
  async function shadowGradeDir(dir, T, report) {
    const today = new Date(T).toISOString().slice(0, 10);
    const open = [];
    for (const d of [addDays(today, -2), addDays(today, -1), today])
      for (const f of await store.list(`shadow/${dir}/${d}/`)) {
        const g = f.replace(`shadow/${dir}/`, `shadow/${dir}-grades/`);
        if (await readJson(store, g)) continue;
        const rec = await readJson(store, f);
        if(dir==='ui6h'&&!gradeableShadow6(rec)){
          report.shadow6GradeHeld=(report.shadow6GradeHeld??0)+1;
          continue;
        }
        if (rec?.p && Number.isFinite(rec.scheduledArrival) && T > rec.scheduledArrival + HOUR) open.push({ g, rec });
      }
    if (!open.length) return;
    const dates = [...new Set(open.flatMap(o => [addDays(o.rec.date, -1), o.rec.date, addDays(o.rec.date, 1)]))];
    const byKey = new Map((await readLog(dates)).map(l => [l.key, l]));
    for (const { g, rec } of open) {
      const o = matchedFrozenOutcome({ flightKey: rec.flightKey, departure: rec.departure, scoredAt: rec.scoredAt,
        scheduledArrival: rec.scheduledArrival, input: rec.identity }, byKey.get(rec.flightKey), T);
      if (!o) continue;
      await writeJson(store, g, { schema: 'travnr-shadow-ui-grade-v1', flightKey: rec.flightKey, gradedAt: T, outcome: o, p: rec.p, liveComplete: rec.liveComplete,
        ...(dir==='ui6h'?{evidenceVersion:rec.evidenceVersion,horizonHours:6,model:rec.model,modelArtifactSetSha256:rec.modelArtifactSetSha256,
          scoredAt:rec.scoredAt,scoreRecordSha256:sha256(canonical(rec)),independentlyQualified:false,promotionAllowed:false}:{}) });
      if(dir==='ui6h')report.shadow6Graded=(report.shadow6Graded??0)+1;
      report.uiShadowGraded = (report.uiShadowGraded ?? 0) + 1;
    }
  }

  // Dec 29: report is passed in; the hold counter below referenced it out of scope, which threw
  // "report is not defined" and dropped the flight's 2 h score whenever a plane answer was held
  async function cachedReg(reg, date, T, known, maxAgeMin, report = null) {
    const p = `planes/${date}/${reg}.json`;
    const old = await readJson(store, p);
    if (old && Number.isFinite(old.pulledAt) && old.pulledAt > now()) return null;
    if (old && Number.isFinite(old.pulledAt) && T - old.pulledAt < maxAgeMin * MIN) {
      // Old caches never established complete row normalization; do not
      // retroactively qualify them. Hold until the usual refresh is due.
      if(old.responseRowsQualified!==true||old.registration!==reg||old.date!==date||
         !Array.isArray(old.legs)||!old.legs.length||old.legs.length>400||
         old.legs.some(l=>!l||l.seenAt!==old.pulledAt||l.reg!==reg||!isDomestic(l)||
           !Number.isSafeInteger(l.schedDep)||!Number.isSafeInteger(l.schedArr)||l.schedArr<=l.schedDep||
           !l.originTz||!l.destTz||['actDep','actArr'].some(k=>l[k]!=null&&(!Number.isFinite(l[k])||l[k]>l.seenAt))))return null;
      return old.legs;
    }
    const startedAt = now();
    if (!Number.isFinite(startedAt) || startedAt<T) throw Error('Rotation request clock reversed or invalid');
    const r = await adb.flightsByReg(reg, date);
    const receivedAt = now();
    if (!Number.isFinite(receivedAt) || receivedAt < startedAt) throw Error('Rotation source clock reversed or invalid');
    const legs = normalizeRotationResponse(r,{seenAt:receivedAt,known,futureRunway:cfg.rotationFutureRunway});
    const qualified=Array.isArray(legs)&&legs.every(l=>l.reg===reg);
    const original = sourceReceiptFor(r,'reg',receivedAt);
    await writeJson(store, p, { pulledAt: receivedAt, registration:reg,date,responseRowsQualified:qualified,legs:qualified?legs:null, ...(original ? { latestOriginalResponse: original } : {}) });
    if(!qualified&&report)report.rotationPayloadHolds=(report.rotationPayloadHolds??0)+1;
    return qualified?legs:null;
  }
  async function aircraftInfo(reg) {
    const p = `cache/aircraft/${reg}.json`;
    const c = await readJson(store, p);
    if (c) return aircraftFactsReceipt(c,reg);
    const startedAt = now();
    const r = await adb.aircraft(reg);
    const receivedAt = now();
    if (!Number.isFinite(startedAt) || !Number.isFinite(receivedAt) || receivedAt < startedAt)
      throw Error('Aircraft facts receiver clock reversed or invalid');
    const responseRegistrationVerified = aircraftResponseMatchesRegistration(r,reg);
    const data = responseRegistrationVerified ? { numSeats: r.numSeats ?? null, ageYears: r.ageYears ?? null, numEngines: r.numEngines ?? r.numOfEngines ?? null,
      manufacturer: r.manufacturer ?? null, typeName: r.typeName ?? null, model: r.model ?? r.modelCode ?? null,
      firstFlightDate: r.firstFlightDate ?? null, deliveryDate: r.deliveryDate ?? null } : null;
    const original = sourceReceiptFor(r,'aircraft',receivedAt);
    const record = { at: receivedAt, registration: reg, responseRegistrationVerified, data, ...(original ? { latestOriginalResponse: original } : {}) };
    await writeJson(store, p, record);
    return aircraftFactsReceipt(record,reg);
  }
  async function cachedHistory(leg, f, date, known) {
    const p = `history/${leg.flight}-${date}.json`;
    const old = await readJson(store, p);
    // Do not trust an earlier cache or an operating/marketing-number search
    // to contain only this flight. Keep existing persisted cache bytes intact;
    // qualify rows in memory before feature calculation and aircraft lookups.
    const startedAt = now();
    if (!Number.isFinite(startedAt)) throw Error('History request clock invalid');
    if (old) return historyReceiptRows(leg,old,startedAt);
    // Dec 27: AeroDataBox refuses a history range longer than the plan allows
    // (Ultra: 14 days) with HTTP 400. Ask for the same 29 days in pieces, each
    // cached on its own, so a later failure never re-buys a piece already received.
    const legs = [], originals = [];
    let pulledAt = startedAt;
    for (const [from, to] of historyRanges(date, cfg.historyMaxDays)) {
      const piece = await historyPiece(f, from, to, known);
      for (const l of piece.legs) if (sameFlightHistory(leg, l)) legs.push(l);
      if (piece.latestOriginalResponse) originals.push(piece.latestOriginalResponse);
      pulledAt = Math.max(pulledAt, piece.pulledAt);
    }
    const record = { pulledAt, legs, ranges: historyRanges(date, cfg.historyMaxDays),
      ...(originals.length ? { latestOriginalResponse: originals.at(-1), originalResponses: originals } : {}) };
    await writeJson(store, p, record);
    return historyReceiptRows(leg,record,pulledAt);
  }

  /** One history request, cached. A request that failed is not bought again the
   * same UTC day: the stored refusal is reported instead. */
  async function historyPiece(f, from, to, known) {
    const number = `${f.carrier}${f.flightNumber}`;
    const p = `history/pieces/${number}-${from}-${to}.json`;
    const refusedPath = `history/refused/${number}-${from}-${to}.json`;
    const cached = await readJson(store, p);
    if (cached) return cached;
    const startedAt = now();
    if (!Number.isFinite(startedAt)) throw Error('History request clock invalid');
    const today = new Date(startedAt).toISOString().slice(0, 10);
    const refused = await readJson(store, refusedPath);
    if (refused?.utcDay === today)
      throw Error(`${refused.message} (already failed today; not requested again until the next UTC day)`);
    let r;
    try { r = await adb.flightHistory(number, from, to); }
    catch (e) {
      if (/^AeroDataBox history /.test(e.message))
        await writeJson(store, refusedPath, { utcDay: today, at: now(), from, to, message: e.message });
      throw e;
    }
    // One HTTP response has one receiver clock. Per-row clocks would give
    // contradictory duplicates artificial precedence during reconciliation.
    const receivedAt = now();
    if (!Number.isFinite(receivedAt) || receivedAt < startedAt) throw Error('History source clock reversed or invalid');
    const legs = (Array.isArray(r) ? r : r ? [r] : []).map(x => legFromAdb(x, { seenAt: receivedAt, known }));
    const original = sourceReceiptFor(r,'history',receivedAt);
    const piece = { pulledAt: receivedAt, from, to, legs, ...(original ? { latestOriginalResponse: original } : {}) };
    await writeJson(store, p, piece);
    return piece;
  }

  // Dec 29: the early pull happens once, between earlyGradePullMin after scheduled arrival and the 3 h pull
  function earlyPullDue(v, T) {
    return cfg.earlyGradePullMin > 0 && cfg.earlyGradePullMin * MIN < 3 * HOUR && !v.earlyPulled && !v.finalPulled &&
      T - v.schedArr >= cfg.earlyGradePullMin * MIN && T - v.schedArr < 3 * HOUR;
  }
  async function finalPulls(T, known, report, qualified) {
    const pending = await readJson(store, 'grading/pending.json', {});
    for (const [k, v] of Object.entries(pending)) {
      // Persisted pending cache alone is not authority to initiate a request.
      if (!qualified.has(k) || !v || v.conflict || !Number.isFinite(v.schedArr) ||
          typeof v.dest !== 'string' || !/^[A-Z]{3}$/.test(v.dest) || v.finalPulled) continue;
      const early = earlyPullDue(v, T);
      if (!early && T - v.schedArr < 3 * HOUR) continue;
      try {
        // Paid postflight board retrieval is not exempt from the original
        // US-domestic source scope. Old persisted pending data and legacy
        // inferred-US airport caches are NOT independent country evidence.
        const destination = known[v.dest] ?? await airport(v.dest);
        if (destination.countryVerified !== true || destination.country !== 'US') {
          report.unqualifiedFinalScopeSkipped =
            (report.unqualifiedFinalScopeSkipped ?? 0) + 1;
          continue;
        }
        const tz = destination.tz;
        const date = localDate(v.schedArr, tz), half = halfOf(localMinutes(v.schedArr, tz));
        await pullBoard(v.dest, date, half, known, true);
        if (early) v.earlyPulled = T; else v.finalPulled = T;
      } catch (e) { report.errors.push(`final pull ${k}: ${e.message}`); }
    }
    await writeJson(store, 'grading/pending.json', pending);
  }

  /** Grades frozen scores whose flights now have an outcome in the log. */
  async function gradeAll(T, report, { deferCensor = false } = {}) {
    const priorGraded = await readJson(store, 'grading/done.json', {});
    const pending = await readJson(store, 'grading/pending.json', {});
    const files = (await store.list('scores/')).filter(f => f.endsWith('.jsonl'));
    const rows = [];
    for (const f of files) rows.push(...(await readJsonl(store, f)));
    const validRecoveryRows=rows.filter(r=>frozenRecoveryDate(r)!==null);
    // Reconcile globally before any outcome matching, recovery or grade mutation.
    const hashConflicts=conflictingFrozenHashes(rows);
    // A process may stop after appending the grade but before writing done.json.
    // Restore only a matching original grade pointer; never append it twice.
    const all=[];
    for(const p of (await store.list('grades/')).filter(x=>x.endsWith('.jsonl')))all.push(...await readJsonl(store,p));
    const recovery=recoverGradeReceipts(rows,all,priorGraded,T,hashConflicts);
    const graded=recovery.statuses;
    if(recovery.recovered.length)report.recoveredGradePointers=(report.recoveredGradePointers??0)+recovery.recovered.length;
    // Same hash repeated byte-identically is not a second grade authority.
    const open = [...new Map(validRecoveryRows.filter(r=>!recovery.held.has(r.hash)&&!Object.hasOwn(graded,r.hash)).map(r=>[r.hash,r])).values()];
    for(const hash of recovery.recovered){
      const row=rows.find(r=>r.hash===hash);
      if(row)delete pending[row.flightKey];
    }
    const qualified=new Set(),identities=new Map(),identityConflicts=new Set();
    for(const r of open) {
      const i=frozenRecoveryIdentity(r);
      if(i===null)continue;
      if(identities.has(r.flightKey)&&identities.get(r.flightKey)!==i)
        identityConflicts.add(r.flightKey);
      else identities.set(r.flightKey,i);
    }
    // Even pending-only and already-closed cohorts need a current denominator.
    // Invalid source rows remain visible but cannot crash valid recovery dates.
    const dates = [...new Set(open.map(frozenRecoveryDate))].flatMap(d => [addDays(d, -1), d, addDays(d, 1)]);
    const logLegs = open.length ? await readLog([...new Set(dates)]) : [];
    const byKey = new Map(logLegs.map(l => [l.key, l]));
    const newGrades = [];
    for (const r of open) {
      const leg = byKey.get(r.flightKey);
      const o = matchedFrozenOutcome(r, leg, T);
      if (!o) {
        const next=frozenRecoveryCandidate(r,leg,T);
        if(next) {
          const prev=pending[r.flightKey];
          const conflict=identityConflicts.has(r.flightKey)||Boolean(prev?.conflict)||
            Boolean(prev&&(prev.dest!==next.dest||prev.schedArr!==next.schedArr||
              (prev.carrier!=null&&prev.carrier!==next.carrier)||
              (prev.departure!=null&&prev.departure!==next.departure)));
          if(conflict) {
            pending[r.flightKey]={...(prev??next),conflict:true};
            qualified.delete(r.flightKey);
          } else {
            // Reconstruct a legacy cache entry from this exact open score.
            // Preserve any previous pull receipt to avoid duplicate spend.
            pending[r.flightKey]={...prev,...next};
            qualified.add(r.flightKey);
          }
        }
        // A failed/delayed final pull is not allowed to censor a flight BEFORE
        // the one eligible recovery attempt in this idle cycle.
        if (!deferCensor && T - r.departure > 3 * DAY)
          graded[r.hash] = 'no-outcome';
        continue;
      }
      graded[r.hash] = 'graded'; delete pending[r.flightKey];
      newGrades.push({ hash: r.hash, flightKey: r.flightKey, horizon: r.horizon, departure: r.departure, modelVersion: r.modelVersion ?? null, ...(Object.hasOwn(r,'modelArtifactSetSha256')?{modelArtifactSetSha256:r.modelArtifactSetSha256}:{}), scoredAt: r.scoredAt, score: r.score, coverage: r.coverage?.share ?? null, outcome: o, gradedAt: T });
    }
    if (newGrades.length) {
      await appendJsonl(store, `grades/${new Date(T).toISOString().slice(0, 10)}.jsonl`, newGrades);
      report.graded += newGrades.length;
    }
    // Recompute from durable frozen rows and grade receipts, including when
    // no new outcome arrived. Otherwise new pending flights disappear from
    // the denominator until an unrelated grade/censor changes. Rebuild even
    // on an all-closed pass to repair a stale or missing derived summary.
    all.push(...newGrades);
    const coverageStatuses=Object.assign(Object.create(null),graded);
    for(const hash of recovery.held)delete coverageStatuses[hash];
    const summary={
      ...gradeRows(all,{quarantinedFrozenHashes:recovery.held}),frozenOutcomeCoverage:frozenOutcomeCoverage(rows,coverageStatuses),
      heldGradeReceiptHashes:recovery.held.size,
      invalidFrozenRecoveryRows:rows.length-validRecoveryRows.length,
      frozenReviewCapacity:frozenReviewCapacity(rows,all,coverageStatuses)
    };
    await writeJson(store, 'grading/done.json', graded);
    await writeJson(store, 'grading/pending.json', pending);
    const previous=await readJson(store,'grades/summary.json');
    if(JSON.stringify(previous)!==JSON.stringify(summary))
      await writeJson(store,'grades/summary.json',summary);
    return new Set([...qualified].filter(k=>pending[k]&&!pending[k].conflict&&!identityConflicts.has(k)));
  }

  return { runCycle, gradeAll: () => gradeAll(now(), { graded: 0, errors: [] }), state, refreshDateLogs };
}

/** Sends one advisor email through a webhook (for example a Zapier, Make or mail-service hook) the team sets up. */
async function sendEmail(cfg, mail) {
  try {
    const r = await fetch(cfg.emailWebhook, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ to: cfg.emailTo, subject: mail.subject, text: mail.text }) });
    return r.ok;
  } catch { return false; }
}
