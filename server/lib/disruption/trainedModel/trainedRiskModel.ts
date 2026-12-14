/**
 * travnr trained disruption models: scorer.
 *
 * Reads a model.json written by train_model.py (v0.1, a day or more out) or
 * train_horizon.py / train_horizon_v3.py (v0.2 / v0.3, H hours out) and turns one flight into a probability
 * that it is disrupted (arrival 15+ min late, cancelled or diverted). No imports
 * and no I/O, so it can sit next to server/lib/disruption/riskScorer.ts as is.
 *
 * Intended wiring (not done yet, needs repo access and Hamza's review):
 *   - load the horizon models once at startup (paths from an env var, off by default)
 *   - in scoreFlightRisk(), pick the model with pickModel(models, hoursUntilDeparture)
 *   - feed it the flight, the HistoricalOtpResult the scorer already has
 *     (recentFlights = sampleSize, recentDisrupted = round(sampleSize * (1 - onTimeRate))),
 *     the inbound plane's state from flight status, and, for the airport
 *     "today so far" inputs, today's departures at origin and destination
 *   - use modelRiskPoints() in place of the hand-set points it was compared with
 */

/** One regression tree from scikit-learn's HistGradientBoostingClassifier, as parallel arrays. */
export interface GbmTree {
  f: number[]; // feature index
  t: number[]; // threshold: go left when value <= t
  m: number[]; // 1: a missing value goes left
  l: number[];
  r: number[];
  leaf: number[];
  v: number[]; // leaf value (learning rate already applied)
}

export interface TrainedRiskModel {
  version: string;
  /** "gbm" for a gradient boosted model; absent for logistic regression */
  type?: "gbm";
  /** gbm only: input order, then the trees */
  features?: string[];
  baseline?: number;
  trees?: GbmTree[];
  horizonHours?: number; // absent on v0.1 (a day or more out)
  prior: number;
  priorDepBad?: number;
  recentSmoothing: number;
  intercept?: number;
  continuous?: Record<string, { mean: number; std: number; coef: number }>;
  /** v0.2: one weight per category, e.g. "hour_17", "dow_4", "month_9", "inbound_late_15_30" */
  categorical?: Record<string, number>;
  /** v0.1 only */
  hourCoef?: number[];
  dowCoef?: number[];
  monthCoef?: number[];
  distanceMedian: number;
  encodings: {
    carrier: Record<string, number>;
    origin: Record<string, number>;
    dest: Record<string, number>;
    route: Record<string, number>;
    flight: Record<string, number>;
  };
}

/** What is known about the plane's previous flight at the moment of scoring. */
export interface InboundState {
  /**
   * none_known: no earlier flight today, or it isn't due to leave yet
   * cancelled: it was cancelled
   * departed: it has left; delayMinutes = how late it left
   * not_departed_yet: it should have left and hasn't; delayMinutes = minutes late so far
   * landed: it has already arrived here; delayMinutes = how late it arrived (v0.3 models with landed_* weights)
   */
  status: "none_known" | "cancelled" | "departed" | "not_departed_yet" | "landed";
  delayMinutes: number;
  /** scheduled minutes between its arrival here and this flight's departure */
  scheduledTurnMinutes?: number | null;
}

export interface AirportToday {
  /** departures from the airport today scheduled 15+ minutes before now */
  scheduled: number;
  /** of those, how many left 15+ minutes late or were cancelled */
  disrupted: number;
}

/** The airport's latest weather report, as weatherSignal.ts decodes it (WeatherSignal has these fields). */
export interface AirportWeather {
  flightCategory: "VFR" | "MVFR" | "IFR" | "LIFR" | "UNKNOWN";
  hasThunderstorm: boolean | null;
  hasFreezing: boolean | null;
  windSpeedKt: number | null;
  gustSpeedKt: number | null;
}

/**
 * The airport forecast (TAF) read at the scheduled departure time (origin) or
 * scheduled arrival time (destination): the prevailing conditions, plus two
 * flags from any TEMPO or PROB group covering that time.
 */
export interface AirportForecast extends AirportWeather {
  /** a TEMPO or PROB group covering the time forecasts thunderstorms */
  temporaryThunderstorm?: boolean | null;
  /** a TEMPO or PROB group covering the time forecasts IFR or LIFR */
  temporaryIfr?: boolean | null;
}

export interface TrainedModelInput {
  carrierIata: string;
  /** e.g. "AA123" or "AA 0123" */
  flightNumber: string;
  originIata: string;
  destinationIata: string;
  /** YYYY-MM-DD, local date of departure */
  departureDate: string;
  /** 0..23, local scheduled departure hour */
  departureHour: number;
  distanceMiles?: number | null;
  /** flights of this flight number seen in the last 14 days */
  recentFlights: number;
  /** of those, departed 15+ min late or cancelled */
  recentDisrupted: number;
  /** v0.2 inputs; leave out for v0.1 */
  inbound?: InboundState | null;
  originToday?: AirportToday | null;
  destinationToday?: AirportToday | null;
  /** v0.3 inputs: same counts over the 60 minutes ending 15 minutes before now */
  originLastHour?: AirportToday | null;
  /** destination, in its own local time */
  destinationLastHour?: AirportToday | null;
  /** this airline's departures from the origin today, scheduled 15+ minutes before now */
  carrierAtOriginToday?: AirportToday | null;
  /** weather models: the latest report at each airport at the moment of scoring */
  originWeather?: AirportWeather | null;
  destinationWeather?: AirportWeather | null;
  /** forecast models: the latest forecast issued before now, at departure and arrival time */
  originForecast?: AirportForecast | null;
  destinationForecast?: AirportForecast | null;
  /**
   * arrival models: flights arriving at each airport today whose scheduled
   * arrival was 15+ minutes before now (destination in its own local time),
   * today so far and over the last 60 minutes of that; "disrupted" counts
   * those that arrived 15+ minutes late, were cancelled or diverted
   */
  originArrivalsToday?: AirportToday | null;
  originArrivalsLastHour?: AirportToday | null;
  destinationArrivalsToday?: AirportToday | null;
  destinationArrivalsLastHour?: AirportToday | null;
  /** chain models: the same plane's earlier flights today, as known now */
  aircraftEarlier?: AircraftEarlier | null;
}

/**
 * The nearest earlier flight of the same plane today that has already left
 * (legsBack 1 = the flight right before this one, 2 = the one before that),
 * and whether any earlier flight of the plane today was cancelled once its
 * departure time had passed. legsBack 0 when none has left yet. Count only an
 * unbroken chain: each earlier flight landed where the next one leaves from.
 * The shipped models use the delay and the cancellation, not legsBack itself
 * (that part reflected recorded plane swaps in training; see the README).
 */
export interface AircraftEarlier {
  legsBack: number;
  /** that flight's departure delay, minutes (early counts as 0) */
  delayMinutes: number;
  cancelledEarlier?: boolean;
}

function chainCategories(a: AircraftEarlier | null | undefined): string[] {
  const back = Math.max(0, Math.floor(a?.legsBack ?? 0));
  const out = [`chain_lag_${back === 0 ? "none" : back === 1 ? "1" : back === 2 ? "2" : "3p"}`];
  if (a?.cancelledEarlier) out.push("chain_canc");
  return out;
}

function weatherCategories(side: string, w: AirportWeather | null | undefined): string[] {
  const out = [`wx${side}_${w?.flightCategory ?? "UNKNOWN"}`];
  if (w?.hasThunderstorm) out.push(`wx${side}_ts`);
  if (w?.hasFreezing) out.push(`wx${side}_fz`);
  if ((w?.gustSpeedKt ?? 0) >= 25 || (w?.windSpeedKt ?? 0) >= 30) out.push(`wx${side}_windy`);
  return out;
}

function forecastCategories(side: "o" | "d", f: AirportForecast | null | undefined): string[] {
  const out = weatherCategories(`f${side}`, f);
  if (f?.temporaryThunderstorm) out.push(`wxf${side}_tts`);
  if (f?.temporaryIfr) out.push(`wxf${side}_tifr`);
  return out;
}

function allWeatherCategories(f: TrainedModelInput): string[] {
  return [
    ...weatherCategories("o", f.originWeather), ...weatherCategories("d", f.destinationWeather),
    ...forecastCategories("o", f.originForecast), ...forecastCategories("d", f.destinationForecast),
  ];
}

function logit(p: number): number {
  const q = Math.min(1 - 1e-4, Math.max(1e-4, p));
  return Math.log(q / (1 - q));
}

/** "AA 0123" -> "AA123", matching how the trainers key flights. */
export function normalizeFlightKey(carrierIata: string, flightNumber: string): string {
  const carrier = (carrierIata || "").trim().toUpperCase();
  const compact = (flightNumber || "").replace(/\s+/g, "").toUpperCase();
  const digits = compact.startsWith(carrier) ? compact.slice(carrier.length) : compact.replace(/^[A-Z0-9]{2}(?=\d)/, "");
  const n = parseInt(digits.replace(/\D/g, ""), 10);
  return `${carrier}${Number.isFinite(n) ? n : 0}`;
}

/** Same bucketing as train_horizon.py. */
export function inboundBuckets(inbound: InboundState | null | undefined): {
  inboundBucket: string;
  slackBucket: string;
  delay: number;
} {
  if (!inbound || inbound.status === "none_known") return { inboundBucket: "none_known", slackBucket: "unknown", delay: 0 };
  if (inbound.status === "cancelled") return { inboundBucket: "prev_cancelled", slackBucket: "unknown", delay: 0 };
  const d = Math.max(0, inbound.delayMinutes || 0);
  let b: string;
  if (inbound.status === "landed") {
    b = d <= 0 ? "landed_0" : d < 15 ? "landed_1_15" : d < 30 ? "landed_15_30" : d < 60 ? "landed_30_60" : "landed_60p";
  } else if (inbound.status === "departed") {
    b = d <= 0 ? "left_0" : d < 15 ? "left_1_15" : d < 30 ? "left_15_30" : d < 60 ? "left_30_60" : d < 120 ? "left_60_120" : "left_120p";
  } else {
    b = d < 15 ? "late_0_15" : d < 30 ? "late_15_30" : d < 60 ? "late_30_60" : "late_60p";
  }
  let slack = "unknown";
  const turn = inbound.scheduledTurnMinutes;
  if (d > 0 && typeof turn === "number" && Number.isFinite(turn)) {
    const s = turn - d;
    slack = s < 0 ? "lt_0" : s < 15 ? "0_15" : s < 30 ? "15_30" : s < 60 ? "30_60" : "60p";
  }
  return { inboundBucket: b, slackBucket: slack, delay: d };
}

export function predictDisruptionProbability(model: TrainedRiskModel, f: TrainedModelInput): number {
  const carrier = (f.carrierIata || "").trim().toUpperCase();
  const origin = (f.originIata || "").trim().toUpperCase();
  const dest = (f.destinationIata || "").trim().toUpperCase();
  const prior = model.prior;
  const enc = (table: Record<string, number>, key: string) => logit(table[key] ?? prior);

  const n = Math.max(0, f.recentFlights || 0);
  const dis = Math.min(n, Math.max(0, f.recentDisrupted || 0));
  const k = model.recentSmoothing;
  const distance =
    typeof f.distanceMiles === "number" && Number.isFinite(f.distanceMiles) ? f.distanceMiles : model.distanceMedian;

  const ib = inboundBuckets(f.inbound);
  const pb = model.priorDepBad ?? prior;
  const todayRate = (t?: AirportToday | null) => logit(((t?.disrupted ?? 0) + 10 * pb) / ((t?.scheduled ?? 0) + 10));

  const raw: Record<string, number> = {
    enc_carrier: enc(model.encodings.carrier, carrier),
    enc_origin: enc(model.encodings.origin, origin),
    enc_dest: enc(model.encodings.dest, dest),
    enc_route: enc(model.encodings.route, `${origin}-${dest}`),
    enc_flight: enc(model.encodings.flight, normalizeFlightKey(carrier, f.flightNumber)),
    recent_rate: logit((dis + k * prior) / (n + k)),
    recent_log_n: Math.log1p(n),
    log_distance: Math.log1p(distance),
    log_inbound_est: Math.log1p(ib.delay),
    o_today_rate: todayRate(f.originToday),
    o_today_log_n: Math.log1p(f.originToday?.scheduled ?? 0),
    d_today_rate: todayRate(f.destinationToday),
    d_today_log_n: Math.log1p(f.destinationToday?.scheduled ?? 0),
    o_hour_rate: todayRate(f.originLastHour),
    o_hour_log_n: Math.log1p(f.originLastHour?.scheduled ?? 0),
    d_hour_rate: todayRate(f.destinationLastHour),
    d_hour_log_n: Math.log1p(f.destinationLastHour?.scheduled ?? 0),
    oc_today_rate: todayRate(f.carrierAtOriginToday),
    oc_today_log_n: Math.log1p(f.carrierAtOriginToday?.scheduled ?? 0),
    o_arr_today_rate: todayRate(f.originArrivalsToday),
    o_arr_today_log_n: Math.log1p(f.originArrivalsToday?.scheduled ?? 0),
    o_arr_hour_rate: todayRate(f.originArrivalsLastHour),
    o_arr_hour_log_n: Math.log1p(f.originArrivalsLastHour?.scheduled ?? 0),
    d_arr_today_rate: todayRate(f.destinationArrivalsToday),
    d_arr_today_log_n: Math.log1p(f.destinationArrivalsToday?.scheduled ?? 0),
    d_arr_hour_rate: todayRate(f.destinationArrivalsLastHour),
    d_arr_hour_log_n: Math.log1p(f.destinationArrivalsLastHour?.scheduled ?? 0),
    log_chain_delay: (f.aircraftEarlier?.legsBack ?? 0) > 0 ? Math.log1p(Math.max(0, f.aircraftEarlier!.delayMinutes || 0)) : 0,
  };

  const hour = Math.min(23, Math.max(0, Math.floor(f.departureHour)));
  const d = new Date(`${f.departureDate}T12:00:00Z`);
  const dowMon0 = (d.getUTCDay() + 6) % 7;
  const month = d.getUTCMonth(); // 0 = Jan

  if (model.type === "gbm" && model.trees && model.features) {
    const active = new Set([
      `hour_${hour}`, `dow_${dowMon0}`, `month_${month + 1}`,
      `inbound_${ib.inboundBucket}`, `slack_${ib.slackBucket}`,
      ...allWeatherCategories(f), ...chainCategories(f.aircraftEarlier),
    ]);
    const x = model.features.map((name) => (name in raw ? raw[name] : active.has(name) ? 1 : 0));
    let z = model.baseline ?? 0;
    for (const t of model.trees) {
      let i = 0;
      while (!t.leaf[i]) {
        const v = x[t.f[i]];
        i = Number.isNaN(v) ? (t.m[i] ? t.l[i] : t.r[i]) : v <= t.t[i] ? t.l[i] : t.r[i];
      }
      z += t.v[i];
    }
    return 1 / (1 + Math.exp(-z));
  }

  let z = model.intercept ?? 0;
  for (const [name, spec] of Object.entries(model.continuous ?? {})) {
    z += spec.coef * (((raw[name] ?? 0) - spec.mean) / spec.std);
  }

  if (model.categorical) {
    const c = model.categorical;
    z += c[`hour_${hour}`] ?? 0;
    z += c[`dow_${dowMon0}`] ?? 0;
    z += c[`month_${month + 1}`] ?? 0;
    z += c[`inbound_${ib.inboundBucket}`] ?? 0;
    z += c[`slack_${ib.slackBucket}`] ?? 0;
    for (const k of [...allWeatherCategories(f), ...chainCategories(f.aircraftEarlier)]) z += c[k] ?? 0;
  } else {
    z += model.hourCoef?.[hour] ?? 0;
    z += model.dowCoef?.[dowMon0] ?? 0;
    z += model.monthCoef?.[month] ?? 0;
  }

  return 1 / (1 + Math.exp(-z));
}

/**
 * Picks the model trained for the nearest horizon at or beyond the time left,
 * so a model never relies on information that wouldn't exist yet. Models
 * without horizonHours (v0.1) count as "a day or more out".
 */
export function pickModel(models: TrainedRiskModel[], hoursUntilDeparture: number | null): TrainedRiskModel | null {
  if (!models.length) return null;
  const h = hoursUntilDeparture ?? Infinity;
  const ranked = models.map((m) => ({ m, h: m.horizonHours ?? 24 })).sort((a, b) => a.h - b.h);
  const fit = ranked.find((x) => x.h >= h);
  return (fit ?? ranked[ranked.length - 1]).m;
}

/**
 * Probability -> points on the scorer's 0 to 100 scale, relative to the
 * average flight in training. maxPoints is the ceiling of the hand-set points
 * the model replaces at that horizon.
 */
export function modelRiskPoints(model: TrainedRiskModel, probability: number, maxPoints = 30): number {
  const ratio = probability / Math.max(1e-6, model.prior);
  return Math.round(Math.min(maxPoints, Math.max(0, (maxPoints / 2) * ratio)));
}
