import { getFlightStatus, type FlightStatusResult } from "./flightStatus";
import { getAirportWeather, type WeatherSignal } from "./weatherSignal";
import { getNasStatus, type NasStatusResult } from "./nasStatus";
import { getCarrierHealth, type CarrierHealthResult } from "./carrierHealth";
import type { HistoricalOtpResult } from "./historicalOtp";
import { fetchAirportTaf, forecastAt, forecastRiskPoints, type ParsedTaf } from "./trainedModel/forecastSignal";
import { localHour, localToUtc } from "./trainedModel/airportTimeZones";
import type { AirportForecast } from "./trainedModel/trainedRiskModel";
import { liveTrainedScore, tierCutoffs, type LiveTrainedScore } from "./trainedModel/liveTrainedScore";

export interface MonitoredFlightInput {
  flightNumber: string;
  carrierIata: string;
  departureDate: string;
  departureTime?: string | null;
  /** Optional; when given, the destination forecast is read at arrival instead of departure. */
  arrivalTime?: string | null;
  originIata: string;
  destinationIata: string;
  historicalOtpCache?: HistoricalOtpResult | null;
  forceRefreshNas?: boolean;
}

export type RiskTier = "green" | "amber" | "red";

export type Horizon = "short" | "medium" | "long";

export type WeatherPointsSource = "forecast" | "current" | "none";

export interface RiskScoreSignals {
  // Live operational (T-4h dominant)
  inboundAircraftDelay: number;
  atcGroundStop: number;
  atcGroundDelay: number;

  // Weather (horizon-weighted)
  originWeather: number;
  destinationWeather: number;

  // Carrier and systemic
  carrierHealth: number;

  // Historical / static (T-24h dominant)
  historicalOtp: number;
  /** @deprecated mirrors historicalOtp so legacy consumers keep compiling */
  historicalRisk: number;
  timeOfDayRisk: number;
  dayOfWeekRisk: number;
  connectionRisk: number;

  // Where the weather points came from: the airport forecast for the flight's
  // time, the current report (only within SHORT_HORIZON_HOURS), or none.
  originWeatherSource?: WeatherPointsSource;
  destinationWeatherSource?: WeatherPointsSource;

  // Metadata
  horizon: Horizon;
  hoursUntilDeparture: number | null;

  // Data coverage — used by the health report to detect fallback-only scores
  historicalOtpSampleSize: number;
  historicalOtpSource: string;

  // Trained model (trainedModel/liveTrainedScore.ts). When scoreSource is
  // "trained", score = the model's chance of disruption in percent plus the
  // FAA ground stop / delay points (the model has no FAA history), and the
  // tier comes from the model's cut-offs. ruleScore / ruleTier are what the
  // hand-set points alone would have given.
  scoreSource?: "trained" | "rules";
  trainedProbability?: number | null;
  trainedModelVersion?: string | null;
  trainedHorizonHours?: number | null;
  /** which live inputs the model got: airport boards, plane lookup, the flight before's state */
  trainedLiveInputs?: LiveTrainedScore["live"] | null;
  /**
   * exactly what the model was given, so a saved score can later become a
   * training row (ml/disruption-model/export_tracked.ts)
   */
  trainedInput?: LiveTrainedScore["input"] | null;
  ruleScore?: number;
  ruleTier?: RiskTier;
}

export interface RiskScoreResult {
  score: number;
  tier: RiskTier;
  signals: RiskScoreSignals;
  flightStatus: FlightStatusResult | null;
  originWeather: WeatherSignal;
  destinationWeather: WeatherSignal;
  nasOrigin: NasStatusResult;
  nasDestination: NasStatusResult;
  carrierHealth: CarrierHealthResult;
  cancelled: boolean;
}

function defaultWeather(iataCode: string): WeatherSignal {
  return {
    iataCode: (iataCode || "").toUpperCase(),
    icaoCode: "",
    flightCategory: "UNKNOWN",
    windSpeedKt: 0,
    gustSpeedKt: 0,
    visibilityMiles: 10,
    ceilingFt: 99999,
    hasThunderstorm: false,
    hasFreezing: false,
    rawMetar: "",
    riskContribution: 0,
    source: "none",
    sourceVersion: "v3.9-f.8",
    issueTime: null,
    retrievedAt: new Date(),
  };
}

function defaultNas(): NasStatusResult {
  return {
    hasGroundStop: false,
    hasGroundDelay: false,
    avgDelayMinutes: 0,
    programs: [],
  };
}

function defaultCarrierHealth(carrierIata: string): CarrierHealthResult {
  return {
    carrierIata,
    cancellationRate24h: 0,
    avgDelay24h: 0,
    sampleSize: 0,
    healthScore: 3,
    reliable: false,
  };
}

/**
 * The instant of a flight leg. A full timestamp ("2026-12-12 14:30Z",
 * "2026-12-12T09:30-05:00") is used as given. A bare clock time ("14:30") is
 * local time at the airport, as schedules and agencies write it; it is read as
 * UTC only when the airport's time zone is unknown. No time means local noon.
 */
function legInstant(date: string, time: string | null, airportIata: string): Date | null {
  try {
    if (time && (time.includes("T") || time.length > 8)) {
      const d = new Date(time);
      if (!isNaN(d.getTime())) return d;
    }
    const m = time ? /^(\d{1,2}):(\d{2})/.exec(time.trim()) : null;
    const [hh, mm] = m ? [+m[1], +m[2]] : [12, 0];
    const local = localToUtc(airportIata, departureDateOnly(date), hh, mm);
    if (local) return local;
    const d = new Date(`${date}T${String(hh).padStart(2, "0")}:${String(mm).padStart(2, "0")}:00Z`);
    return isNaN(d.getTime()) ? null : d;
  } catch {
    return null;
  }
}

/**
 * Hours from `nowMs` until the flight leaves (negative once it has), read the
 * same way the score reads it; null when the date can't be read.
 */
export function hoursUntilDepartureAt(
  departureDate: string,
  departureTime: string | null,
  originIata: string,
  nowMs: number = Date.now(),
): number | null {
  const d = legInstant(departureDate, departureTime, originIata);
  return d ? (d.getTime() - nowMs) / 3_600_000 : null;
}

function departureDateOnly(date: string): string {
  return (date || "").slice(0, 10);
}

function computeHoursUntilDeparture(
  departureDate: string,
  departureTime: string | null,
  originIata = "",
): number | null {
  const d = legInstant(departureDate, departureTime, originIata);
  return d ? (d.getTime() - Date.now()) / 3_600_000 : null;
}

/**
 * Local departure hour at the origin. A full timestamp is converted to the
 * airport's zone (a UTC "14:30Z" is 9:30 in New York); a bare "14:30" is
 * already local.
 */
function departureLocalHour(time: string | null, originIata: string): number | null {
  if (!time) return null;
  if (time.includes("T") || time.length > 8) {
    const d = new Date(time);
    const h = isNaN(d.getTime()) ? null : localHour(originIata, d);
    if (h !== null) return h;
  }
  const m = time.match(/(\d{1,2}):(\d{2})/);
  if (!m) return null;
  const hour = parseInt(m[1], 10);
  return isNaN(hour) ? null : hour;
}

/** The moment a flight leg happens, or null when no time is known. */
function legMoment(date: string, time: string | null | undefined, airportIata: string): Date | null {
  return time ? legInstant(date, time, airportIata) : null;
}

/**
 * Weather points (0-25) for one airport. The forecast for the flight's time
 * comes first. Without one, the current report counts only close to
 * departure: on September 2026 flights, current-report points did not help
 * 6 hours out and cut the score's hit rate from 45% to 40% a day out.
 */
const SHORT_HORIZON_HOURS = 4;
function weatherPoints(
  taf: ParsedTaf | null,
  at: Date | null,
  current: WeatherSignal,
  hoursUntilDeparture: number | null,
): { points: number; source: WeatherPointsSource } {
  if (taf && at && at.getTime() >= taf.issued.getTime() && taf.validTo && at.getTime() <= taf.validTo.getTime()) {
    return { points: forecastRiskPoints(forecastAt(taf, at)), source: "forecast" };
  }
  if (hoursUntilDeparture !== null && hoursUntilDeparture <= SHORT_HORIZON_HOURS && current.riskContribution != null) {
    return { points: current.riskContribution, source: "current" };
  }
  return { points: 0, source: "none" };
}

/** The forecast at `at`, under the same conditions as weatherPoints, for the trained model. */
function forecastFor(taf: ParsedTaf | null, at: Date | null): AirportForecast | null {
  if (taf && at && at.getTime() >= taf.issued.getTime() && taf.validTo && at.getTime() <= taf.validTo.getTime()) {
    return forecastAt(taf, at);
  }
  return null;
}

function getHorizon(hoursUntilDeparture: number | null): Horizon {
  if (hoursUntilDeparture === null) return "medium";
  if (hoursUntilDeparture <= 4) return "short";
  if (hoursUntilDeparture <= 24) return "medium";
  return "long";
}

const HORIZON_WEIGHTS: Record<Horizon, Record<string, number>> = {
  short: {
    inboundAircraftDelay: 1.0,
    atcGroundStop: 1.0,
    atcGroundDelay: 1.0,
    originWeather: 0.9,
    destinationWeather: 0.8,
    carrierHealth: 1.0,
    historicalOtp: 0.3,
    timeOfDayRisk: 1.0,
    dayOfWeekRisk: 0.5,
    connectionRisk: 0.5,
  },
  medium: {
    inboundAircraftDelay: 0.6,
    atcGroundStop: 0.9,
    atcGroundDelay: 0.9,
    originWeather: 0.7,
    destinationWeather: 0.6,
    carrierHealth: 1.0,
    historicalOtp: 0.6,
    timeOfDayRisk: 0.8,
    dayOfWeekRisk: 0.8,
    connectionRisk: 0.8,
  },
  long: {
    inboundAircraftDelay: 0.0,
    atcGroundStop: 0.3,
    atcGroundDelay: 0.4,
    originWeather: 0.4,
    destinationWeather: 0.3,
    carrierHealth: 1.0,
    historicalOtp: 1.0,
    timeOfDayRisk: 0.6,
    dayOfWeekRisk: 1.0,
    connectionRisk: 1.0,
  },
};

function inboundDelayRaw(delayMinutes: number, cancelled: boolean): number {
  if (cancelled) return 40;
  if (delayMinutes <= 0) return 0;
  if (delayMinutes <= 15) return 8;
  if (delayMinutes <= 30) return 16;
  if (delayMinutes <= 60) return 28;
  return 40;
}

function atcGroundStopRaw(nas: NasStatusResult): number {
  return nas.hasGroundStop ? 20 : 0;
}

function atcGroundDelayRaw(nas: NasStatusResult): number {
  if (!nas.hasGroundDelay) return 0;
  if (nas.avgDelayMinutes >= 60) return 15;
  if (nas.avgDelayMinutes >= 30) return 10;
  if (nas.avgDelayMinutes >= 15) return 7;
  return 5;
}

function originWeatherRaw(points: number): number {
  return Math.min(20, Math.max(0, points || 0));
}

function destinationWeatherRaw(points: number): number {
  return Math.min(15, Math.max(0, Math.round((points || 0) * 0.7)));
}

function timeOfDayRaw(
  departureTime: string | null,
  flightStatusTime: string | null,
  originIata: string,
): number {
  const hour = departureLocalHour(departureTime || flightStatusTime || null, originIata);
  if (hour === null) return 1;
  if (hour < 14) return 0;
  if (hour < 18) return 1;
  if (hour < 20) return 2;
  return 4;
}

function connectionRiskRaw(
  _hoursUntilDeparture: number | null,
  departureTime: string | null,
  originIata: string,
): number {
  const hour = departureLocalHour(departureTime, originIata);
  if (hour === null) return 2;
  if (hour < 10) return 0;
  if (hour < 14) return 1;
  if (hour < 18) return 3;
  return 5;
}

function dayOfWeekRaw(departureDate: string): number {
  // getUTCDay(): 0=Sun,1=Mon,2=Tue,3=Wed,4=Thu,5=Fri,6=Sat
  const dow = new Date(`${departureDate}T12:00:00Z`).getUTCDay();
  const pts: Record<number, number> = { 1: 4, 5: 4, 0: 3, 4: 2, 3: 1, 2: 0, 6: 1 };
  return pts[dow] ?? 0;
}

export async function scoreFlightRisk(flight: MonitoredFlightInput): Promise<RiskScoreResult> {
  const hoursUntilDeparture = computeHoursUntilDeparture(
    flight.departureDate,
    flight.departureTime || null,
    flight.originIata,
  );
  const horizon = getHorizon(hoursUntilDeparture);
  const weights = HORIZON_WEIGHTS[horizon];

  const [
    statusResult,
    originWeather,
    destinationWeather,
    nasOrigin,
    nasDestination,
    carrierHealth,
    originTaf,
    destinationTaf,
  ] = await Promise.all([
    getFlightStatus(
      flight.flightNumber,
      flight.departureDate,
      flight.originIata,
      flight.destinationIata,
    ).catch(() => null),
    getAirportWeather(flight.originIata).catch(() => defaultWeather(flight.originIata)),
    getAirportWeather(flight.destinationIata).catch(() => defaultWeather(flight.destinationIata)),
    getNasStatus(flight.originIata, { forceRefresh: flight.forceRefreshNas }).catch(() => defaultNas()),
    getNasStatus(flight.destinationIata, { forceRefresh: flight.forceRefreshNas }).catch(() => defaultNas()),
    getCarrierHealth(flight.carrierIata).catch(() => defaultCarrierHealth(flight.carrierIata)),
    fetchAirportTaf(flight.originIata).catch(() => null),
    fetchAirportTaf(flight.destinationIata).catch(() => null),
  ]);

  const safeOriginWeather = originWeather || defaultWeather(flight.originIata);
  const safeDestWeather = destinationWeather || defaultWeather(flight.destinationIata);

  const departureAt = legMoment(flight.departureDate, flight.departureTime, flight.originIata);
  const arrivalAt = legMoment(flight.departureDate, flight.arrivalTime, flight.destinationIata) ?? departureAt;
  const originWx = weatherPoints(originTaf, departureAt, safeOriginWeather, hoursUntilDeparture);
  const destinationWx = weatherPoints(destinationTaf, arrivalAt, safeDestWeather, hoursUntilDeparture);

  // A ground stop or GDP at the destination is just as disruptive to this
  // flight as one at the origin, so collapse the two into a single
  // "worst case" view for ATC scoring.
  const nasWorst: NasStatusResult = {
    hasGroundStop: nasOrigin.hasGroundStop || nasDestination.hasGroundStop,
    hasGroundDelay: nasOrigin.hasGroundDelay || nasDestination.hasGroundDelay,
    avgDelayMinutes: Math.max(nasOrigin.avgDelayMinutes, nasDestination.avgDelayMinutes),
    programs: [...nasOrigin.programs, ...nasDestination.programs],
  };

  const cancelled = !!statusResult?.cancelled;
  const inboundMinutes = Math.max(
    statusResult?.inboundDelayMinutes || 0,
    statusResult?.delayMinutes || 0,
  );

  const historicalOtp: HistoricalOtpResult = flight.historicalOtpCache || {
    flightNumber: flight.flightNumber,
    onTimeRate: 0.75,
    avgDelayMinutes: 10,
    sampleSize: 0,
    riskPoints: 5,
    source: "fallback",
  };

  const rawSignals = {
    inboundAircraftDelay: inboundDelayRaw(inboundMinutes, cancelled),
    atcGroundStop: atcGroundStopRaw(nasWorst),
    atcGroundDelay: atcGroundDelayRaw(nasWorst),
    originWeather: originWeatherRaw(originWx.points),
    destinationWeather: destinationWeatherRaw(destinationWx.points),
    carrierHealth: carrierHealth.healthScore,
    historicalOtp: historicalOtp.riskPoints,
    timeOfDayRisk: timeOfDayRaw(
      flight.departureTime || null,
      statusResult?.departureTime || null,
      flight.originIata,
    ),
    dayOfWeekRisk: dayOfWeekRaw(flight.departureDate),
    connectionRisk: connectionRiskRaw(hoursUntilDeparture, flight.departureTime || null, flight.originIata),
  };

  const weightedSignals = {
    inboundAircraftDelay: Math.round(rawSignals.inboundAircraftDelay * weights.inboundAircraftDelay),
    atcGroundStop: Math.round(rawSignals.atcGroundStop * weights.atcGroundStop),
    atcGroundDelay: Math.round(rawSignals.atcGroundDelay * weights.atcGroundDelay),
    originWeather: Math.round(rawSignals.originWeather * weights.originWeather),
    destinationWeather: Math.round(rawSignals.destinationWeather * weights.destinationWeather),
    carrierHealth: Math.round(rawSignals.carrierHealth * weights.carrierHealth),
    historicalOtp: Math.round(rawSignals.historicalOtp * weights.historicalOtp),
    timeOfDayRisk: Math.round(rawSignals.timeOfDayRisk * weights.timeOfDayRisk),
    dayOfWeekRisk: Math.round(rawSignals.dayOfWeekRisk * weights.dayOfWeekRisk),
    connectionRisk: Math.round(rawSignals.connectionRisk * weights.connectionRisk),
  };

  let total = Object.values(weightedSignals).reduce((a, b) => a + b, 0);
  total = Math.min(100, Math.max(0, total));

  const tierThresholds = {
    short: { amber: 25, red: 60 },
    medium: { amber: 22, red: 50 },
    long: { amber: 18, red: 40 },
  }[horizon];

  const baseTier: RiskTier =
    total >= tierThresholds.red
      ? "red"
      : total >= tierThresholds.amber
        ? "amber"
        : "green";

  // The trained model, when it is on and its files load. Its inputs come from
  // what was fetched above plus the live airport boards and plane lookup.
  const trained = await liveTrainedScore({
    flight,
    departureHour: departureLocalHour(flight.departureTime || statusResult?.departureTime || null, flight.originIata),
    scheduledDepartureMs: departureAt ? departureAt.getTime() : null,
    hoursUntilDeparture,
    status: statusResult,
    history: flight.historicalOtpCache || null,
    originWeather: safeOriginWeather,
    destinationWeather: safeDestWeather,
    originForecast: forecastFor(originTaf, departureAt),
    destinationForecast: forecastFor(destinationTaf, arrivalAt),
  }).catch((err) => {
    console.warn(`[riskScorer] trained model failed, using the rule-based score: ${err?.message || err}`);
    return null;
  });

  let score = total;
  let tier = baseTier;
  if (trained) {
    const faaPoints = weightedSignals.atcGroundStop + weightedSignals.atcGroundDelay;
    score = Math.min(100, Math.max(0, Math.round(trained.probability * 100) + faaPoints));
    const cut = tierCutoffs(trained.horizonHours);
    tier = score >= cut.red * 100 ? "red" : score >= cut.amber * 100 ? "amber" : "green";
  }

  const finalTier: RiskTier = cancelled ? "red" : tier;
  const finalScore = cancelled ? Math.max(score, 75) : score;

  console.log(
    `[riskScorer] ${flight.flightNumber} ${flight.departureDate} horizon=${horizon} ` +
      `hours_out=${hoursUntilDeparture?.toFixed(1)} raw_total=${total} ` +
      `tier=${finalTier} cancelled=${cancelled} ` +
      (trained
        ? `trained=${trained.modelVersion}@${trained.horizonHours}h p=${trained.probability.toFixed(3)} live=${JSON.stringify(trained.live)} `
        : "trained=off ") +
      `signals=${JSON.stringify(weightedSignals)}`,
  );

  return {
    score: finalScore,
    tier: finalTier,
    signals: {
      ...weightedSignals,
      historicalRisk: weightedSignals.historicalOtp,
      originWeatherSource: originWx.source,
      destinationWeatherSource: destinationWx.source,
      horizon,
      hoursUntilDeparture,
      historicalOtpSampleSize: historicalOtp.sampleSize,
      historicalOtpSource: historicalOtp.source,
      scoreSource: trained ? "trained" : "rules",
      trainedProbability: trained ? trained.probability : null,
      trainedModelVersion: trained ? trained.modelVersion : null,
      trainedHorizonHours: trained ? trained.horizonHours : null,
      trainedLiveInputs: trained ? trained.live : null,
      trainedInput: trained ? trained.input : null,
      ruleScore: total,
      ruleTier: baseTier,
    },
    flightStatus: statusResult,
    originWeather: safeOriginWeather,
    destinationWeather: safeDestWeather,
    nasOrigin,
    nasDestination,
    carrierHealth,
    cancelled,
  };
}
