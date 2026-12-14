import { aerodataboxFetch } from "./aerodataboxLimiter";
import { statusName, timeMs } from "./trainedModel/aircraftDay";
import { taxiOutMinutes } from "./trainedModel/taxiOut";

export interface HistoricalOtpResult {
  flightNumber: string;
  onTimeRate: number;
  avgDelayMinutes: number;
  sampleSize: number;
  riskPoints: number;
  source: "aerodatabox" | "fallback";
}

interface CacheEntry {
  result: HistoricalOtpResult;
  fetchedAt: number;
}

const CACHE_TTL_MS = 6 * 60 * 60 * 1000;
const FETCH_TIMEOUT_MS = 8_000;
const cache = new Map<string, CacheEntry>();

function fallbackResult(flightNumber: string): HistoricalOtpResult {
  return {
    flightNumber,
    onTimeRate: 0.75,
    avgDelayMinutes: 10,
    sampleSize: 0,
    riskPoints: 5,
    source: "fallback",
  };
}

function riskPointsFor(onTimeRate: number, sampleSize: number): number {
  if (sampleSize < 3) return 5;
  if (onTimeRate >= 0.85) return 2;
  if (onTimeRate >= 0.7) return 6;
  if (onTimeRate >= 0.55) return 10;
  return 15;
}

const CANCELLED = new Set(["Canceled", "CanceledUncertain", "Cancelled"]);
const DAY_MS = 24 * 60 * 60 * 1000;
/** Days of history the model was trained on (the 14 days before the flight). */
export const HISTORY_DAYS = 14;
/** Longest range one AeroDataBox call takes on this plan; drops to 7 after a 400. */
let maxRangeDays = HISTORY_DAYS;

function isoDay(ms: number): string {
  return new Date(ms).toISOString().slice(0, 10);
}

/**
 * The days to ask about: the 14 days before the flight, as in training. For a
 * flight more than a day away the newest of those days hasn't happened yet,
 * so the window ends yesterday instead and still covers 14 days.
 */
export function historyRange(departureDate: string, nowMs: number = Date.now()): { from: string; to: string } {
  const dep = Date.parse(`${departureDate}T00:00:00Z`);
  const base = Number.isFinite(dep) ? dep : Date.parse(`${isoDay(nowMs)}T00:00:00Z`);
  const yesterday = Date.parse(`${isoDay(nowMs)}T00:00:00Z`) - DAY_MS;
  const toMs = Math.min(base - DAY_MS, yesterday);
  return { from: isoDay(toMs - (HISTORY_DAYS - 1) * DAY_MS), to: isoDay(toMs) };
}

/** Splits a range into pieces of at most `days` days each, oldest first. */
export function splitRange(from: string, to: string, days: number): Array<{ from: string; to: string }> {
  const out: Array<{ from: string; to: string }> = [];
  let start = Date.parse(`${from}T00:00:00Z`);
  const end = Date.parse(`${to}T00:00:00Z`);
  while (start <= end) {
    const pieceEnd = Math.min(start + (days - 1) * DAY_MS, end);
    out.push({ from: isoDay(start), to: isoDay(pieceEnd) });
    start = pieceEnd + DAY_MS;
  }
  return out;
}

export interface HistorySummary {
  total: number;
  onTime: number;
  avgDelayMinutes: number;
  /** flights with no outcome yet (not departed, or no times) */
  skipped: number;
  /** flights timed from the gate (revised time) */
  gateTimed: number;
  /** flights timed from takeoff, less the airport's usual taxi-out */
  runwayTimed: number;
}

/**
 * Counts the way training does: each flight that was cancelled, or that left,
 * counts once; on time means not cancelled and left under 15 minutes late.
 * Departure delay is measured at the gate, as in training: the revised
 * (actual gate) time minus scheduled. When only the takeoff (runway) time is
 * known, the origin's usual taxi-out is taken off it first; without that, a
 * flight that left the gate on time at JFK would count as about 24 minutes late.
 */
export function summarizeHistory(entries: any[]): HistorySummary {
  let total = 0;
  let onTime = 0;
  let delaySum = 0;
  let delayCount = 0;
  let skipped = 0;
  let gateTimed = 0;
  let runwayTimed = 0;
  const seen = new Set<string>();
  for (const entry of entries) {
    if (!entry || typeof entry !== "object") { skipped += 1; continue; }
    const dep = entry.departure || {};
    const sched = timeMs(dep.scheduledTime);
    const key = `${sched ?? ""}|${dep.airport?.iata ?? ""}`;
    if (sched !== null && seen.has(key)) continue;
    if (sched !== null) seen.add(key);
    const status = statusName(entry.status);
    if (CANCELLED.has(status) || entry.isCancelled === true) {
      total += 1;
      continue;
    }
    const gate = timeMs(dep.revisedTime);
    const runway = timeMs(dep.runwayTime);
    let actual: number | null = null;
    if (gate !== null) { actual = gate; gateTimed += 1; }
    else if (runway !== null) { actual = runway - taxiOutMinutes(dep.airport?.iata) * 60_000; runwayTimed += 1; }
    if (sched === null || actual === null) { skipped += 1; continue; }
    const delay = (actual - sched) / 60_000;
    total += 1;
    if (delay < 15) onTime += 1;
    if (delay > 0) { delaySum += delay; delayCount += 1; }
  }
  return {
    total,
    onTime,
    avgDelayMinutes: delayCount > 0 ? Math.round(delaySum / delayCount) : 0,
    skipped,
    gateTimed,
    runwayTimed,
  };
}

function entriesOf(payload: unknown): any[] {
  if (Array.isArray(payload)) return payload;
  if (payload && typeof payload === "object") {
    const obj = payload as Record<string, unknown>;
    if (Array.isArray(obj.flights)) return obj.flights as any[];
    if (Array.isArray(obj.data)) return obj.data as any[];
    if (Array.isArray(obj.items)) return obj.items as any[];
  }
  return [];
}

type RangeFetch = { ok: true; entries: any[] } | { ok: false; status: number };

async function fetchRange(normalized: string, from: string, to: string, apiKey: string): Promise<RangeFetch> {
  // AeroDataBox "flight history over a date range" (Tier 3). The plan sets the
  // longest range (7 to 30 days), and the end date must be after the start.
  const url = `https://aerodatabox.p.rapidapi.com/flights/number/${encodeURIComponent(normalized)}/${from}/${to}`;
  console.log(`[historicalOtp] ${normalized} fetching ${from} to ${to}`);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    const resp = await aerodataboxFetch(url, {
      headers: { "x-rapidapi-key": apiKey, "x-rapidapi-host": "aerodatabox.p.rapidapi.com" },
      signal: controller.signal,
    });
    const rawText = await resp.text().catch(() => "");
    console.log(`[historicalOtp] ${normalized} HTTP ${resp.status} bytes=${Buffer.byteLength(rawText, "utf8")}`);
    if (resp.status === 204) return { ok: true, entries: [] };
    if (!resp.ok) return { ok: false, status: resp.status };
    let payload: unknown = null;
    try { if (rawText) payload = JSON.parse(rawText); } catch { return { ok: false, status: -1 }; }
    return { ok: true, entries: entriesOf(payload) };
  } finally {
    clearTimeout(timer);
  }
}

/** For tests: forget the plan limit learned from a 400. */
export function resetHistoryRangeLimit(): void {
  maxRangeDays = HISTORY_DAYS;
  cache.clear();
}

export async function getHistoricalOtp(
  flightNumber: string,
  departureDate: string,
): Promise<HistoricalOtpResult> {
  const normalized = (flightNumber || "").replace(/\s+/g, "").toUpperCase();
  if (!normalized) {
    console.warn(`[historicalOtp] empty flight number — fallback fired sampleSize=0 onTimeRate=0.750`);
    return fallbackResult(flightNumber);
  }

  const now = Date.now();
  const cacheKey = `${normalized}|${historyRange(departureDate, now).from}`;
  const cached = cache.get(cacheKey);
  if (cached && now - cached.fetchedAt < CACHE_TTL_MS) {
    const { source, sampleSize, onTimeRate } = cached.result;
    console.log(
      `[historicalOtp] ${normalized} cache hit — source=${source} sampleSize=${sampleSize} onTimeRate=${onTimeRate.toFixed(3)}`,
    );
    return cached.result;
  }

  const apiKey = process.env.AERODATABOX_API_KEY;
  if (!apiKey) {
    console.warn(
      `[historicalOtp] ${normalized} no API key — fallback fired sampleSize=0 onTimeRate=0.750`,
    );
    const result = fallbackResult(normalized);
    cache.set(cacheKey, { result, fetchedAt: now });
    return result;
  }

  // AeroDataBox wants the IATA flight number, no spaces (e.g. "AA100").
  const { from, to } = historyRange(departureDate, now);
  try {
    let pieces = splitRange(from, to, maxRangeDays);
    let entries: any[] = [];
    for (let i = 0; i < pieces.length; i += 1) {
      const got = await fetchRange(normalized, pieces[i].from, pieces[i].to, apiKey);
      if (!got.ok && got.status === 400 && maxRangeDays > 7) {
        // The plan caps the range below 14 days: ask again in 7-day pieces.
        console.warn(`[historicalOtp] ${normalized} range of ${maxRangeDays} days refused; using 7-day pieces`);
        maxRangeDays = 7;
        pieces = splitRange(from, to, maxRangeDays);
        entries = [];
        i = -1;
        continue;
      }
      if (!got.ok) {
        console.warn(
          `[historicalOtp] ${normalized} HTTP ${got.status} error — fallback fired sampleSize=0 onTimeRate=0.750`,
        );
        const result = fallbackResult(normalized);
        cache.set(cacheKey, { result, fetchedAt: now });
        return result;
      }
      entries = entries.concat(got.entries);
    }

    const summary = summarizeHistory(entries);
    if (process.env.HISTORICAL_OTP_DEBUG === "1") {
      // One line per flight: the times AeroDataBox gave, to check the on-time count by eye.
      for (const e of entries) {
        const d = e?.departure ?? {};
        console.log(
          `[historicalOtp] ${normalized} ${d.airport?.iata ?? "?"} status=${statusName(e?.status)}` +
            ` scheduled=${d.scheduledTime?.utc ?? "-"} revised=${d.revisedTime?.utc ?? "-"} runway=${d.runwayTime?.utc ?? "-"}`,
        );
      }
    }
    console.log(
      `[historicalOtp] ${normalized} ${from} to ${to}: entries=${entries.length} with_outcome=${summary.total} no_outcome=${summary.skipped}` +
        ` gate_times=${summary.gateTimed} takeoff_times=${summary.runwayTimed}` +
        ` origins=${[...new Set(entries.map((e: any) => e?.departure?.airport?.iata ?? "?"))].join(",")}`,
    );

    if (summary.total === 0) {
      console.warn(
        `[historicalOtp] ${normalized} no finished flights in range — fallback fired sampleSize=0 onTimeRate=0.750` +
          ` (check: IATA vs ICAO carrier code, AeroDataBox coverage)`,
      );
      const result = fallbackResult(normalized);
      cache.set(cacheKey, { result, fetchedAt: now });
      return result;
    }

    const sampleSize = summary.total;
    const onTimeRate = summary.onTime / sampleSize;
    const riskPoints = riskPointsFor(onTimeRate, sampleSize);
    const result: HistoricalOtpResult = {
      flightNumber: normalized,
      onTimeRate,
      avgDelayMinutes: summary.avgDelayMinutes,
      sampleSize,
      riskPoints,
      source: "aerodatabox",
    };

    console.log(
      `[historicalOtp] ${normalized} real API response — sampleSize=${sampleSize} onTimeRate=${onTimeRate.toFixed(3)} avgDelay=${summary.avgDelayMinutes} riskPoints=${riskPoints}`,
    );

    cache.set(cacheKey, { result, fetchedAt: now });
    return result;
  } catch (err: any) {
    console.warn(
      `[historicalOtp] ${normalized} fetch error — fallback fired sampleSize=0 onTimeRate=0.750 error=${err?.message ?? err}`,
    );
    const result = fallbackResult(normalized);
    cache.set(cacheKey, { result, fetchedAt: now });
    return result;
  }
}
