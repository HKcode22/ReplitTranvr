/**
 * The same plane's earlier flights today, for the trained disruption model's
 * `aircraftEarlier` input (v0.5 and later models).
 *
 * Looks up the plane by its registration (tail number, e.g. N123AA, which
 * flight status returns as `tailNumber`) on AeroDataBox and finds, the way
 * ml/disruption-model/train_horizon_v3.py (add_chain) does in the BTS data:
 *  - the plane's flights on the scored flight's date (each by its own local
 *    departure date), in departure order;
 *  - walking back from the scored flight, at most 6 flights, and only while
 *    each earlier flight landed where the next one leaves from (a break means
 *    the plane was swapped, which the trainer cannot see coming either);
 *  - the nearest of those that has already left: legsBack and how late it
 *    left (early counts as 0);
 *  - cancelledEarlier: one of those was cancelled and its scheduled time has
 *    passed.
 *
 * It also gives the model's `inbound` input (the flight right before this
 * one: cancelled, landed, left or late, and the scheduled turn), the way
 * train_horizon.py and add_landed read it; see inboundFrom.
 *
 * Returns null when the plane, its day or the scored flight in it can't be
 * found; the model then treats the plane as having no earlier flight known.
 * Cost: one AeroDataBox call per plane and day, cached a few minutes.
 */
import { aerodataboxFetch } from "../aerodataboxLimiter.ts";
import { localDate } from "./airportBoard.ts";
import type { AircraftEarlier, InboundState } from "./trainedRiskModel.ts";

const MINUTE = 60_000;
const MAX_BACK = 6;
const LEFT = new Set(["Departed", "EnRoute", "Approaching", "Arrived", "Diverted"]);
const ARRIVED = new Set(["Arrived"]);
const CANCELLED = new Set(["Canceled", "CanceledUncertain", "Cancelled"]);
const STATUS_NAMES = [
  "Unknown", "Expected", "EnRoute", "CheckIn", "Boarding", "GateClosed", "Departed",
  "Delayed", "Approaching", "Arrived", "Canceled", "Diverted", "CanceledUncertain",
];

export interface PlaneLeg {
  number: string;
  origin: string;
  destination: string;
  scheduledDepartureMs: number;
  /** local date at the origin */
  departureDate: string;
  cancelled: boolean;
  /** when it left, once it has */
  leftAtMs: number | null;
  scheduledArrivalMs: number | null;
  /** when it arrived (gate time first), once it has */
  arrivedAtMs: number | null;
}

export function timeMs(block: any): number | null {
  const raw = typeof block === "string" ? block : block?.utc;
  if (typeof raw !== "string" || !raw.trim()) return null;
  let s = raw.trim().replace(" ", "T");
  if (!/[zZ]|[+-]\d{2}:?\d{2}$/.test(s)) s += "Z";
  const t = Date.parse(s);
  return Number.isFinite(t) ? t : null;
}

export function statusName(raw: unknown): string {
  if (typeof raw === "number") return STATUS_NAMES[raw] ?? "Unknown";
  return typeof raw === "string" && raw.trim() ? raw.trim() : "Unknown";
}

export function normalizeNumber(n: unknown): string {
  return String(n ?? "").replace(/\s+/g, "").toUpperCase().replace(/^([A-Z0-9]{2})0+(\d)/, "$1$2");
}

/** AeroDataBox flights (by registration) as legs, as known at `nowMs`. */
export function parsePlaneDay(raw: any, nowMs: number): PlaneLeg[] {
  const list = Array.isArray(raw) ? raw : Array.isArray(raw?.items) ? raw.items : [];
  const out: PlaneLeg[] = [];
  for (const f of list) {
    const origin = String(f?.departure?.airport?.iata ?? "").toUpperCase();
    const destination = String(f?.arrival?.airport?.iata ?? "").toUpperCase();
    const sched = timeMs(f?.departure?.scheduledTime);
    if (!origin || !destination || sched === null) continue;
    const local = f?.departure?.scheduledTime?.local;
    const departureDate = typeof local === "string" && /^\d{4}-\d{2}-\d{2}/.test(local)
      ? local.slice(0, 10) : localDate(origin, new Date(sched));
    if (!departureDate) continue;
    const status = statusName(f?.status);
    const cancelled = CANCELLED.has(status);
    let leftAtMs: number | null = null;
    if (!cancelled) {
      const revised = timeMs(f?.departure?.revisedTime);
      const runway = timeMs(f?.departure?.runwayTime);
      // gate time first (BTS delays are gate times), takeoff as a fallback;
      // only once the board says it left, or it is off the runway
      if (LEFT.has(status)) leftAtMs = revised ?? runway;
      else if (runway !== null && runway <= nowMs) leftAtMs = runway;
      if (leftAtMs !== null && leftAtMs > nowMs) leftAtMs = null;
    }
    let arrivedAtMs: number | null = null;
    if (!cancelled) {
      const revised = timeMs(f?.arrival?.revisedTime);
      const runway = timeMs(f?.arrival?.runwayTime);
      if (ARRIVED.has(status)) arrivedAtMs = revised ?? runway;
      if (arrivedAtMs !== null && arrivedAtMs > nowMs) arrivedAtMs = null;
    }
    out.push({
      number: normalizeNumber(f?.number), origin, destination, scheduledDepartureMs: sched, departureDate, cancelled, leftAtMs,
      scheduledArrivalMs: timeMs(f?.arrival?.scheduledTime), arrivedAtMs,
    });
  }
  return out;
}

function planeDayOf(
  legs: PlaneLeg[],
  flight: { flightNumber?: string; originIata: string; departureDate: string; scheduledDepartureMs?: number },
): { day: PlaneLeg[]; i: number } {
  const day = legs.filter((l) => l.departureDate === flight.departureDate)
    .sort((a, b) => a.scheduledDepartureMs - b.scheduledDepartureMs);
  const origin = flight.originIata.trim().toUpperCase();
  const number = flight.flightNumber ? normalizeNumber(flight.flightNumber) : "";
  let i = number ? day.findIndex((l) => l.origin === origin && l.number === number) : -1;
  if (i < 0 && flight.scheduledDepartureMs !== undefined) {
    i = day.findIndex((l) => l.origin === origin && Math.abs(l.scheduledDepartureMs - flight.scheduledDepartureMs!) <= 5 * MINUTE);
  }
  return { day, i };
}

/**
 * `aircraftEarlier` for the scored flight from the plane's legs. The flight
 * is found by number and origin, or else by origin and scheduled departure.
 */
export function aircraftEarlierFrom(
  legs: PlaneLeg[],
  flight: { flightNumber?: string; originIata: string; departureDate: string; scheduledDepartureMs?: number },
  now: Date,
): AircraftEarlier | null {
  const { day, i } = planeDayOf(legs, flight);
  if (i < 0) return null;
  const nowMs = now.getTime();
  const out: AircraftEarlier = { legsBack: 0, delayMinutes: 0, cancelledEarlier: false };
  for (let k = 1; k <= MAX_BACK && i - k >= 0; k++) {
    const leg = day[i - k];
    if (leg.destination !== day[i - k + 1].origin) break; // plane changed
    if (leg.cancelled && leg.scheduledDepartureMs <= nowMs) out.cancelledEarlier = true;
    if (out.legsBack === 0 && !leg.cancelled && leg.leftAtMs !== null && leg.leftAtMs <= nowMs) {
      out.legsBack = k;
      out.delayMinutes = Math.max(0, Math.round((leg.leftAtMs - leg.scheduledDepartureMs) / MINUTE));
    }
  }
  return out;
}

/**
 * The model's `inbound` input: the plane's flight right before this one, the
 * way train_horizon.py (add_dynamic) and train_horizon_v3.py (add_landed) read
 * it. It counts only when it lands where this flight leaves from and is due
 * in before this flight's scheduled departure. Then, at `now`:
 *  - cancelled, once its departure time has passed (before that: none known);
 *  - landed: arrived; delay = how late it arrived;
 *  - departed: left; delay = how late it left;
 *  - not_departed_yet: due to have left and hasn't; delay = minutes since;
 *  - none_known: not due yet.
 * scheduledTurnMinutes = its scheduled arrival to this flight's scheduled
 * departure. Returns null when the scored flight isn't in the plane's day.
 */
export function inboundFrom(
  legs: PlaneLeg[],
  flight: { flightNumber?: string; originIata: string; departureDate: string; scheduledDepartureMs?: number },
  now: Date,
): InboundState | null {
  const { day, i } = planeDayOf(legs, flight);
  if (i < 0) return null;
  const prev = i > 0 ? day[i - 1] : null;
  const self = day[i];
  if (!prev || prev.destination !== self.origin || prev.scheduledArrivalMs === null
      || prev.scheduledArrivalMs > self.scheduledDepartureMs) {
    return { status: "none_known", delayMinutes: 0, scheduledTurnMinutes: null };
  }
  const nowMs = now.getTime();
  const turn = Math.round((self.scheduledDepartureMs - prev.scheduledArrivalMs) / MINUTE);
  const mins = (ms: number) => Math.max(0, Math.round(ms / MINUTE));
  if (prev.cancelled) {
    return prev.scheduledDepartureMs <= nowMs
      ? { status: "cancelled", delayMinutes: 0, scheduledTurnMinutes: turn }
      : { status: "none_known", delayMinutes: 0, scheduledTurnMinutes: turn };
  }
  if (prev.arrivedAtMs !== null && prev.arrivedAtMs <= nowMs) {
    return { status: "landed", delayMinutes: mins(prev.arrivedAtMs - prev.scheduledArrivalMs), scheduledTurnMinutes: turn };
  }
  if (prev.leftAtMs !== null && prev.leftAtMs <= nowMs) {
    return { status: "departed", delayMinutes: mins(prev.leftAtMs - prev.scheduledDepartureMs), scheduledTurnMinutes: turn };
  }
  if (prev.scheduledDepartureMs <= nowMs) {
    return { status: "not_departed_yet", delayMinutes: mins(nowMs - prev.scheduledDepartureMs), scheduledTurnMinutes: turn };
  }
  return { status: "none_known", delayMinutes: 0, scheduledTurnMinutes: turn };
}

// ---------------------------------------------------------------- fetching

export type PlaneFetch = (url: string, init: RequestInit) => Promise<Response>;

export interface PlaneOptions {
  apiKey?: string;
  /** replaces aerodataboxFetch (tests) */
  fetchImpl?: PlaneFetch;
}

const cache = new Map<string, { at: number; legs: Promise<PlaneLeg[] | null> }>();
const TTL_MS = 10 * MINUTE;

export function planeUrl(registration: string, date: string): string {
  return `https://aerodatabox.p.rapidapi.com/flights/reg/${encodeURIComponent(registration)}/${date}` +
    "?withAircraftImage=false&withLocation=false";
}

/** The plane's flights around `date` (local), or null when the call failed. */
export async function readPlaneDay(registration: string, date: string, now: Date = new Date(), opts: PlaneOptions = {}): Promise<PlaneLeg[] | null> {
  const reg = registration.trim().toUpperCase();
  if (!reg || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;
  const key = `${reg}|${date}`;
  const hit = opts.fetchImpl ? undefined : cache.get(key);
  if (hit && now.getTime() - hit.at < TTL_MS && now.getTime() >= hit.at) return hit.legs;
  const doFetch: PlaneFetch = opts.fetchImpl ?? ((u, i) => aerodataboxFetch(u, i));
  const legs = (async () => {
    try {
      const resp = await doFetch(planeUrl(reg, date), {
        headers: { "x-rapidapi-key": opts.apiKey ?? "", "x-rapidapi-host": "aerodatabox.p.rapidapi.com" },
      });
      if (resp.status === 204) return [];
      if (!resp.ok) {
        console.warn(`[aircraftDay] HTTP ${resp.status} for ${reg} ${date}`);
        return null;
      }
      return parsePlaneDay(await resp.json(), now.getTime());
    } catch (err: any) {
      console.warn(`[aircraftDay] ${reg} ${date} failed:`, err?.message || err);
      return null;
    }
  })();
  if (!opts.fetchImpl) cache.set(key, { at: now.getTime(), legs });
  const got = await legs;
  if (got === null) cache.delete(key);
  return got;
}

/**
 * `aircraftEarlier` for one flight, or null when it can't be worked out.
 * `tailNumber` is the plane's registration (flight status `tailNumber`),
 * `departureDate` the flight's local departure date. Needs
 * AERODATABOX_API_KEY unless opts.apiKey is set.
 */
export async function liveAircraftEarlier(
  flight: { tailNumber?: string | null; flightNumber?: string; originIata: string; departureDate: string; scheduledDepartureMs?: number },
  now: Date = new Date(),
  opts: PlaneOptions = {},
): Promise<AircraftEarlier | null> {
  if (!flight.tailNumber) return null;
  const o: PlaneOptions = { ...opts, apiKey: opts.apiKey ?? process.env.AERODATABOX_API_KEY };
  if (!o.apiKey && !o.fetchImpl) {
    console.warn("[aircraftDay] AERODATABOX_API_KEY not set; skipping the plane's earlier flights");
    return null;
  }
  const legs = await readPlaneDay(flight.tailNumber, flight.departureDate, now, o);
  return legs ? aircraftEarlierFrom(legs, flight, now) : null;
}

/**
 * Both plane inputs from one lookup: `aircraftEarlier` and `inbound`. Each is
 * null when it can't be worked out (no registration, no key, the call failed
 * or the flight isn't in the plane's day).
 */
export async function livePlaneInputs(
  flight: { tailNumber?: string | null; flightNumber?: string; originIata: string; departureDate: string; scheduledDepartureMs?: number },
  now: Date = new Date(),
  opts: PlaneOptions = {},
): Promise<{ aircraftEarlier: AircraftEarlier | null; inbound: InboundState | null }> {
  const none = { aircraftEarlier: null, inbound: null };
  if (!flight.tailNumber) return none;
  const o: PlaneOptions = { ...opts, apiKey: opts.apiKey ?? process.env.AERODATABOX_API_KEY };
  if (!o.apiKey && !o.fetchImpl) return none;
  const legs = await readPlaneDay(flight.tailNumber, flight.departureDate, now, o);
  if (!legs) return none;
  return { aircraftEarlier: aircraftEarlierFrom(legs, flight, now), inbound: inboundFrom(legs, flight, now) };
}
