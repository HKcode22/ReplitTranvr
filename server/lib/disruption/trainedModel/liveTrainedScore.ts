/**
 * The trained disruption model, fed live, for riskScorer.ts.
 *
 * Loads the exported models once (tree models by default), picks the one for
 * the time left before departure, and builds its inputs from what the scorer
 * already has (flight, flight status, history, weather, forecasts) plus the
 * live airport boards (airportBoard.ts) and the plane lookup (aircraftDay.ts).
 *
 * Settings (environment):
 *   TRAVNR_TRAINED_MODEL=off   use the rule-based score only
 *   TRAVNR_MODEL_FAMILY=logreg use the logistic models instead of the trees
 *   TRAVNR_MODEL_DIR=path      where the model files are (default:
 *                              server/lib/disruption/trainedModel/models under the working folder)
 *   AERODATABOX_API_KEY        needed for the airport boards and plane lookup;
 *                              without it those inputs stay empty and the
 *                              model scores on the rest
 */
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import type { FlightStatusResult } from "../flightStatus.ts";
import type { HistoricalOtpResult } from "../historicalOtp.ts";
import type { WeatherSignal } from "../weatherSignal.ts";
import { liveBoardInputs, type BoardFetch, type LiveBoardInputs } from "./airportBoard.ts";
import { livePlaneInputs, type PlaneFetch } from "./aircraftDay.ts";
import type { AirportForecast, AirportWeather, TrainedModelInput, TrainedRiskModel } from "./trainedRiskModel.ts";
import { pickModel, predictDisruptionProbability } from "./trainedRiskModel.ts";

const FILES = ["30min", "1h", "2h", "6h", "24h"];

/**
 * Tier cut-offs on the model's probability, by the window of the model used:
 * red when disruption is more likely than not (60%+), amber from 40%. The
 * models are calibrated, so these mean what they say: on September 2026
 * flights 30 minutes to 2 hours out, 83 to 86% of red flights and about half
 * of amber flights were disrupted, and about as many flights were flagged in
 * all as by the rule-based tiers (ml/disruption-model/tier_check.py, README).
 */
export const TIER_CUTOFFS: Record<string, { amber: number; red: number }> = {
  "0.5": { amber: 0.4, red: 0.6 },
  "1": { amber: 0.4, red: 0.6 },
  "2": { amber: 0.4, red: 0.6 },
  "6": { amber: 0.4, red: 0.6 },
  "24": { amber: 0.4, red: 0.6 },
};

export function tierCutoffs(horizonHours: number | undefined): { amber: number; red: number } {
  return TIER_CUTOFFS[String(horizonHours ?? 24)] ?? TIER_CUTOFFS["24"];
}

let loaded: TrainedRiskModel[] | null | undefined;

export function trainedModelEnabled(): boolean {
  return (process.env.TRAVNR_TRAINED_MODEL ?? "").trim().toLowerCase() !== "off";
}

/** The models, loaded on first use; null when they can't be read. */
export function loadTrainedModels(): TrainedRiskModel[] | null {
  if (loaded !== undefined) return loaded;
  const dir = process.env.TRAVNR_MODEL_DIR || join(process.cwd(), "server", "lib", "disruption", "trainedModel", "models");
  const family = (process.env.TRAVNR_MODEL_FAMILY ?? "gbm").trim().toLowerCase() === "logreg" ? "logreg" : "gbm";
  try {
    const paths = FILES.map((h) => (family === "gbm" ? join(dir, `gbm-${h}.json`) : join(dir, "logreg", `${h}.json`)));
    const missing = paths.filter((p) => !existsSync(p));
    if (missing.length) throw new Error(`missing ${missing.join(", ")}`);
    loaded = paths.map((p) => JSON.parse(readFileSync(p, "utf8")) as TrainedRiskModel);
    console.log(`[trainedModel] loaded ${loaded.map((m) => m.version + "@" + m.horizonHours + "h").join(", ")}`);
  } catch (err: any) {
    console.warn(`[trainedModel] models not loaded, using the rule-based score: ${err?.message || err}`);
    loaded = null;
  }
  return loaded;
}

/** For tests: use these models (or null to load from disk again). */
export function setTrainedModels(models: TrainedRiskModel[] | null | undefined): void {
  loaded = models === null ? undefined : models;
}

export interface LiveTrainedInputsArgs {
  flight: { flightNumber: string; carrierIata: string; originIata: string; destinationIata: string; departureDate: string };
  departureHour: number | null;
  scheduledDepartureMs: number | null;
  hoursUntilDeparture: number | null;
  status: FlightStatusResult | null;
  history: HistoricalOtpResult | null;
  originWeather: WeatherSignal | null;
  destinationWeather: WeatherSignal | null;
  originForecast: AirportForecast | null;
  destinationForecast: AirportForecast | null;
  now?: Date;
  /** replaces the AeroDataBox calls (tests) */
  fetchImpl?: BoardFetch & PlaneFetch;
}

export interface LiveTrainedScore {
  probability: number;
  modelVersion: string;
  horizonHours: number;
  /** which live parts were filled in */
  live: { airportBoards: boolean; planeLookup: boolean; previousFlight: string };
  input: TrainedModelInput;
}

function asWeather(w: WeatherSignal | null): AirportWeather | null {
  if (!w || w.source === "none" || w.weatherMissing) return null;
  return {
    flightCategory: w.flightCategory ?? "UNKNOWN",
    hasThunderstorm: w.hasThunderstorm, hasFreezing: w.hasFreezing,
    windSpeedKt: w.windSpeedKt, gustSpeedKt: w.gustSpeedKt,
  };
}

/** The live airport boards and plane lookup matter only on the day itself. */
const LIVE_WITHIN_HOURS = 24;

/** The model's probability for one flight, or null when the model is off or unavailable. */
export async function liveTrainedScore(a: LiveTrainedInputsArgs): Promise<LiveTrainedScore | null> {
  if (!trainedModelEnabled()) return null;
  const models = loadTrainedModels();
  if (!models) return null;
  const model = pickModel(models, a.hoursUntilDeparture);
  if (!model) return null;
  const now = a.now ?? new Date();
  const f = a.flight;
  const sameDay = a.hoursUntilDeparture === null || a.hoursUntilDeparture <= LIVE_WITHIN_HOURS;
  const opts = a.fetchImpl ? { fetchImpl: a.fetchImpl } : {};

  const [board, plane] = sameDay
    ? await Promise.all([
        liveBoardInputs({ originIata: f.originIata, destinationIata: f.destinationIata, carrierIata: f.carrierIata, departureDate: f.departureDate }, now, opts)
          .catch(() => null as LiveBoardInputs | null),
        livePlaneInputs({
          tailNumber: a.status?.tailNumber ?? null, flightNumber: f.flightNumber, originIata: f.originIata,
          departureDate: f.departureDate, scheduledDepartureMs: a.scheduledDepartureMs ?? undefined,
        }, now, opts).catch(() => ({ aircraftEarlier: null, inbound: null })),
      ])
    : [null, { aircraftEarlier: null, inbound: null }];

  // last 14 days of this flight number, as historicalOtp.ts counts them
  const h = a.history && a.history.source !== "fallback" ? a.history : null;
  const recentFlights = h ? Math.max(0, h.sampleSize) : 0;
  const recentDisrupted = h ? Math.round(recentFlights * (1 - h.onTimeRate)) : 0;
  const { unknown: _unknown, ...boardInputs } = board ?? ({ unknown: null } as any);

  const input: TrainedModelInput = {
    carrierIata: f.carrierIata,
    flightNumber: f.flightNumber,
    originIata: f.originIata,
    destinationIata: f.destinationIata,
    departureDate: f.departureDate.slice(0, 10),
    departureHour: a.departureHour ?? 12,
    distanceMiles: null,
    recentFlights,
    recentDisrupted,
    inbound: plane.inbound,
    aircraftEarlier: plane.aircraftEarlier,
    ...boardInputs,
    originWeather: asWeather(a.originWeather),
    destinationWeather: asWeather(a.destinationWeather),
    originForecast: a.originForecast,
    destinationForecast: a.destinationForecast,
  };
  const probability = predictDisruptionProbability(model, input);
  return {
    probability,
    modelVersion: model.version,
    horizonHours: model.horizonHours ?? 24,
    live: {
      airportBoards: !!(board && (board.originToday || board.destinationToday)),
      planeLookup: !!(plane.inbound || plane.aircraftEarlier),
      previousFlight: plane.inbound?.status ?? "unknown",
    },
    input,
  };
}
