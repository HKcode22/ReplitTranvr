/**
 * Flight tracking: scores agency flights at set points before departure and
 * saves every score, with all its details, to risk_score_history.
 *
 * Off unless TRAVNR_TRACKING=on. Replaces the hourly v1 monitor (monitor.ts,
 * off since 2026-07-28) for scoring only: it sends no traveler or agency
 * emails and finds no alternatives. Each flight is scored as it enters each
 * model window, 24, 6, 2, 1 and 0.5 hours before departure (trackSchedule.ts),
 * so a flight costs about five scores instead of one an hour. Saved scores
 * keep signals.trainedInput, which is what export_tracked.ts reads to train
 * the model on travnr's own flights.
 *
 * AeroDataBox use is capped per day (TRAVNR_TRACKING_MAX_UNITS, default
 * 1,000 units); once the server's count for the day reaches it, tracking waits
 * for the next day. Every 6 hours, flights that left in the last three days
 * get their outcome saved the way the v1 resolution job saved it.
 */
import { and, eq, gte, inArray, isNull, lt, lte, or, sql } from "drizzle-orm";
import { db, pool } from "../../db";
import type { PoolClient } from "pg";
import { monitoredFlights, riskScoreHistory, type MonitoredFlight } from "@shared/schema";
import { scoreFlightRisk, hoursUntilDepartureAt, type RiskScoreResult } from "./riskScorer";
import { getHistoricalOtp, type HistoricalOtpResult } from "./historicalOtp";
import { getFlightStatus } from "./flightStatus";
import { aerodataboxUsageToday } from "./aerodataboxLimiter";
import { dueAction, expectedUnits, trackingConfig, type TrackAction } from "./trackSchedule";
import { scheduledLocalTime } from "./trackedTime";

const MINUTE = 60_000;
const RESOLUTION_EVERY_MS = 6 * 60 * MINUTE;

let started = false;
let cycleRunning = false;
let capNotedFor = "";
let startPromise: Promise<boolean> | null = null;
let schedulerLease: PoolClient | null = null;

// Autoscale and the standalone runner can both start this module. A PostgreSQL
// session advisory lock keeps the existing scheduler single-owner without
// creating a table, changing schema, or granting table privileges.
const TRACKER_LOCK_NAMESPACE = 1_415_073_850;
const TRACKER_LOCK_ID = 39;

// The flight number's recent history costs 6 units, so it is read once per
// flight and kept for the flight's later scores (lost on restart).
const historyCache = new Map<number, HistoricalOtpResult | null>();

function isoDay(offsetDays: number, now: Date): string {
  const d = new Date(now.getTime() + offsetDays * 24 * 60 * MINUTE);
  return d.toISOString().slice(0, 10);
}

/** Look a flight up to learn its scheduled departure time; saves no score. */
async function lookupTime(flight: MonitoredFlight): Promise<void> {
  const st = await getFlightStatus(flight.flightNumber, flight.departureDate, flight.originIata, flight.destinationIata).catch(() => null);
  const time = scheduledLocalTime(st?.raw);
  await db
    .update(monitoredFlights)
    .set({
      lastCheckedAt: new Date(),
      ...(time ? { departureTime: time } : {}),
      ...(st?.tailNumber ? { tailNumber: st.tailNumber } : {}),
      ...(st?.equipmentType ? { equipmentType: st.equipmentType } : {}),
    })
    .where(eq(monitoredFlights.id, flight.id));
  console.log(`[tracking] looked up flight_id=${flight.id} ${flight.flightNumber} departure_time=${time ?? "still unknown"}`);
}

/**
 * Score one flight now and save the score with its details. Exported for the
 * score a flight gets when an agency adds it.
 */
export async function trackScore(flight: MonitoredFlight, window: number | null = null): Promise<RiskScoreResult> {
  if (!flight.departureTime) {
    // without a time the score would assume local noon and be filed under the wrong window
    await lookupTime(flight);
    const [fresh] = await db.select().from(monitoredFlights).where(eq(monitoredFlights.id, flight.id)).limit(1);
    if (fresh) flight = fresh;
  }
  if (!historyCache.has(flight.id)) {
    historyCache.set(flight.id, await getHistoricalOtp(flight.flightNumber, flight.departureDate).catch(() => null));
  }
  const risk = await scoreFlightRisk({
    flightNumber: flight.flightNumber,
    carrierIata: flight.carrierIata,
    departureDate: flight.departureDate,
    departureTime: flight.departureTime,
    originIata: flight.originIata,
    destinationIata: flight.destinationIata,
    historicalOtpCache: historyCache.get(flight.id) ?? null,
  });
  const now = new Date();
  const st = risk.flightStatus;
  // Saved only with a known departure time, so each score's hours left are right.
  if (flight.departureTime) await db.insert(riskScoreHistory).values({
    monitoredFlightId: flight.id,
    score: risk.score,
    tier: risk.tier,
    // everything the score was made from, the model's exact input included
    signals: { ...risk.signals, trackWindowHours: window } as any,
    tailNumber: st?.tailNumber ?? null,
    equipmentType: st?.equipmentType ?? null,
  });
  const time = flight.departureTime ? null : scheduledLocalTime(st?.raw);
  await db
    .update(monitoredFlights)
    .set({
      riskScore: risk.score,
      riskTier: risk.tier,
      lastCheckedAt: now,
      ...(time ? { departureTime: time } : {}),
      ...(st?.tailNumber ? { tailNumber: st.tailNumber } : {}),
      ...(st?.equipmentType ? { equipmentType: st.equipmentType } : {}),
      ...(risk.tier === "red" && !flight.redTierFirstAt ? { redTierFirstAt: now } : {}),
      ...(risk.cancelled && !flight.cancelledAt ? { cancelledAt: now } : {}),
    })
    .where(eq(monitoredFlights.id, flight.id));
  console.log(
    `[tracking] saved flight_id=${flight.id} ${flight.flightNumber} window=${window ?? "-"}h score=${risk.score} tier=${risk.tier} source=${risk.signals.scoreSource ?? "rules"}`,
  );
  return risk;
}

export async function runTrackingCycle(): Promise<void> {
  if (cycleRunning) return;
  cycleRunning = true;
  const cfg = trackingConfig();
  let scored = 0;
  let looked = 0;
  try {
    const now = new Date();
    const flights = await db
      .select()
      .from(monitoredFlights)
      .where(
        and(
          eq(monitoredFlights.status, "active"),
          gte(monitoredFlights.departureDate, isoDay(-1, now)),
          lte(monitoredFlights.departureDate, isoDay(2, now)),
        ),
      );
    if (flights.length === 0) return;

    const history = await db
      .select({ id: riskScoreHistory.monitoredFlightId, signals: riskScoreHistory.signals })
      .from(riskScoreHistory)
      .where(inArray(riskScoreHistory.monitoredFlightId, flights.map((f: MonitoredFlight) => f.id)));
    const scoredHours = new Map<number, Array<number | null>>();
    for (const h of history) {
      const v = (h.signals as any)?.hoursUntilDeparture;
      const list = scoredHours.get(h.id) ?? [];
      list.push(typeof v === "number" ? v : null);
      scoredHours.set(h.id, list);
    }

    // nearest departures first, so the short windows win when the day's units run low
    const due: Array<{ flight: MonitoredFlight; action: TrackAction; hoursLeft: number }> = [];
    for (const flight of flights) {
      const hoursLeft = hoursUntilDepartureAt(flight.departureDate, flight.departureTime, flight.originIata, now.getTime());
      const action = dueAction({
        hoursLeft,
        timeKnown: !!flight.departureTime,
        scoredHoursLeft: scoredHours.get(flight.id) ?? [],
        hoursSinceLastCheck: flight.lastCheckedAt ? (now.getTime() - new Date(flight.lastCheckedAt).getTime()) / (60 * MINUTE) : null,
      });
      if (action) due.push({ flight, action, hoursLeft: hoursLeft ?? 99 });
    }
    due.sort((a, b) => a.hoursLeft - b.hoursLeft);

    for (const { flight, action } of due) {
      const used = aerodataboxUsageToday();
      const need = expectedUnits(action, !historyCache.has(flight.id));
      if (used.units + need > cfg.maxUnitsPerDay) {
        if (capNotedFor !== used.day) {
          capNotedFor = used.day;
          console.warn(`[tracking] daily AeroDataBox limit reached (${used.units} of ${cfg.maxUnitsPerDay} units on ${used.day}); waiting for tomorrow`);
        }
        break;
      }
      try {
        if (action.kind === "lookup") {
          await lookupTime(flight);
          looked += 1;
        } else {
          await trackScore(flight, action.window);
          scored += 1;
        }
      } catch (err: any) {
        console.error(`[tracking] flight ${flight.id} failed:`, err?.message || err);
      }
    }
  } catch (err: any) {
    console.error("[tracking] cycle failed:", err?.message || err);
  } finally {
    cycleRunning = false;
    if (scored || looked) {
      const u = aerodataboxUsageToday();
      console.log(`[tracking] cycle end scored=${scored} looked_up=${looked} units_today=${u.units}`);
    }
  }
}

// As monitor.ts: statuses that settle a past flight, and ones that show it left.
const RESOLVED_STATUSES = new Set(["Arrived", "Cancelled", "Delayed", "Diverted"]);
const IN_PROGRESS_STATUSES = new Set(["EnRoute", "Departed"]);
const RESOLVE_DAYS_BACK = 3;

/**
 * Saves how recently departed flights ended (resolved_status and the
 * departure delay, as monitor.ts did). Only the last three days, so old
 * flights from before tracking stopped aren't looked up again, and under the
 * same daily limit as scoring.
 */
export async function runTrackedResolution(): Promise<void> {
  const cfg = trackingConfig();
  const now = new Date();
  const today = isoDay(0, now);
  const targets = await db
    .select()
    .from(monitoredFlights)
    .where(
      and(
        lt(monitoredFlights.departureDate, today),
        gte(monitoredFlights.departureDate, isoDay(-RESOLVE_DAYS_BACK, now)),
        or(isNull(monitoredFlights.resolvedStatus), inArray(monitoredFlights.resolvedStatus, ["Unknown", "Scheduled"])),
      ),
    )
    .limit(200);
  let resolved = 0;
  for (const flight of targets) {
    if (aerodataboxUsageToday().units + 3 > cfg.maxUnitsPerDay) break;
    const st = await getFlightStatus(flight.flightNumber, flight.departureDate, flight.originIata, flight.destinationIata).catch(() => null);
    const status = st?.status ?? "Unknown";
    if (RESOLVED_STATUSES.has(status) || IN_PROGRESS_STATUSES.has(status)) {
      await db
        .update(monitoredFlights)
        .set({ resolvedStatus: status, resolvedDelayMinutes: st?.delayMinutes ?? null, resolvedAt: new Date() })
        .where(eq(monitoredFlights.id, flight.id));
      resolved += 1;
    } else if (flight.departureDate <= isoDay(-2, now)) {
      await db
        .update(monitoredFlights)
        .set({ resolvedStatus: "status_unresolvable", resolvedAt: new Date() })
        .where(eq(monitoredFlights.id, flight.id));
    }
  }
  if (targets.length) console.log(`[tracking] outcomes saved=${resolved} of ${targets.length}`);
}

/**
 * What tracking reads and writes with the server's database login. The
 * least-privilege runtime login (DATABASE_RUNTIME_URL) was set up without
 * these, so they have to be granted once by the database owner.
 */
export const TRACKING_TABLE_ACCESS: Array<[string, string]> = [
  ["public.risk_score_history", "SELECT"],
  ["public.risk_score_history", "INSERT"],
  ["public.monitored_flights", "SELECT"],
  ["public.monitored_flights", "INSERT"],
  ["public.monitored_flights", "UPDATE"],
  ["public.flight_travelers", "INSERT"],
];
export const TRACKING_SEQUENCE_ACCESS = [
  "public.risk_score_history_id_seq",
  "public.monitored_flights_id_seq",
  "public.flight_travelers_id_seq",
];

/** Lists the rights the database login is missing ("table SELECT"), or [] when all are there. */
export async function missingTrackingAccess(): Promise<string[]> {
  const missing: string[] = [];
  for (const [table, right] of TRACKING_TABLE_ACCESS) {
    const r: any = await db.execute(sql`select has_table_privilege(${table}, ${right}) as ok`);
    if (!(r?.rows ?? r)?.[0]?.ok) missing.push(`${table} ${right}`);
  }
  for (const seq of TRACKING_SEQUENCE_ACCESS) {
    const r: any = await db.execute(sql`select has_sequence_privilege(${seq}, 'USAGE') as ok`);
    if (!(r?.rows ?? r)?.[0]?.ok) missing.push(`${seq} USAGE`);
  }
  return missing;
}

async function acquireTrackerLease(): Promise<PoolClient | null> {
  const client = await pool.connect();
  try {
    const result = await client.query(
      "SELECT pg_try_advisory_lock($1::int, $2::int) AS acquired",
      [TRACKER_LOCK_NAMESPACE, TRACKER_LOCK_ID],
    );
    if (result.rows[0]?.acquired === true) return client;
    client.release();
    return null;
  } catch (err) {
    client.release();
    throw err;
  }
}

async function releaseTrackerLease(client: PoolClient): Promise<void> {
  try {
    await client.query(
      "SELECT pg_advisory_unlock($1::int, $2::int)",
      [TRACKER_LOCK_NAMESPACE, TRACKER_LOCK_ID],
    );
  } finally {
    client.release();
  }
}

/** Runs one existing scoring/resolution cycle only while holding the singleton lease. */
export async function runTrackingOnce(): Promise<boolean> {
  if (!trackingEnabled()) return false;
  const lease = await acquireTrackerLease();
  if (!lease) return false;
  try {
    const missing = await missingTrackingAccess();
    if (missing.length) {
      throw new Error(`tracking database access missing: ${missing.join(", ")}`);
    }
    await runTrackingCycle();
    await runTrackedResolution();
    return true;
  } finally {
    await releaseTrackerLease(lease);
  }
}

/** Starts the existing scheduler only when enabled and holding its DB lease. */
export function startFlightTracking(): Promise<boolean> {
  const cfg = trackingConfig();
  if (!trackingEnabled() || started) return Promise.resolve(started);
  if (startPromise) return startPromise;

  startPromise = (async () => {
    const lease = await acquireTrackerLease();
    if (!lease) {
      console.log("[tracking] scheduler already owned by another process");
      return false;
    }
    try {
      const missing = await missingTrackingAccess();
      if (missing.length) {
        await releaseTrackerLease(lease);
        console.error(`[tracking] not started: database access missing ${missing.join(", ")}`);
        return false;
      }
      schedulerLease = lease;
      started = true;
      startTrackingTimers(cfg);
      return true;
    } catch (err) {
      await releaseTrackerLease(lease).catch(() => {});
      throw err;
    }
  })().catch((err: any) => {
    started = false;
    if (schedulerLease) {
      const lease = schedulerLease;
      schedulerLease = null;
      void releaseTrackerLease(lease).catch(() => {});
    }
    console.error("[tracking] not started:", err?.message || err);
    return false;
  }).finally(() => {
    startPromise = null;
  });
  return startPromise;
}

function startTrackingTimers(cfg: ReturnType<typeof trackingConfig>): void {
  console.log(`[tracking] on: checking every ${cfg.checkEveryMinutes} min, limit ${cfg.maxUnitsPerDay} AeroDataBox units a day, no emails`);
  const tick = () => runTrackingCycle().catch((err) => console.error("[tracking] unhandled:", err?.message || err));
  setTimeout(tick, 30_000);
  setInterval(tick, cfg.checkEveryMinutes * MINUTE);
  const resolve = () => runTrackedResolution().catch((err) => console.error("[tracking] resolution failed:", err?.message || err));
  setTimeout(resolve, 2 * MINUTE);
  setInterval(resolve, RESOLUTION_EVERY_MS);
}

export function trackingEnabled(): boolean {
  if (!trackingConfig().enabled) return false;
  // The published deployment stays inert until the owner has separately
  // reviewed and approved paid tracker activation. This protects against a
  // pre-existing TRAVNR_TRACKING value unexpectedly starting calls on publish.
  if (
    process.env.V39_WORKSPACE_RUNTIME_OWNER_MODE === "replit-published-deployment" &&
    process.env.TRAVNR_TRACKING_PUBLISHED_APPROVED !== "1"
  ) {
    return false;
  }
  return true;
}
