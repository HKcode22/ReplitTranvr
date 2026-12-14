/**
 * Live airport boards for the trained disruption model.
 *
 * Reads AeroDataBox's airport board (arrivals and departures in one call) at
 * the origin and destination and counts, the way the trainers counted them in
 * the BTS data, how flights at each airport have done so far on the flight's
 * date:
 *
 *   arrivals    originArrivalsToday / originArrivalsLastHour,
 *               destinationArrivalsToday / destinationArrivalsLastHour (v0.6)
 *   departures  originToday / originLastHour, destinationToday /
 *               destinationLastHour, carrierAtOriginToday (v0.2 and later)
 *
 * Definitions, matching ml/disruption-model/train_horizon*.py:
 *  - "Today" is the scored flight's departure date. A departure belongs to it
 *    when it is scheduled to leave that day (local time); an arrival belongs
 *    to it when its flight was scheduled to leave its own origin that day.
 *  - Counted: flights scheduled (departure or arrival, at this airport) 15+
 *    minutes before now; "last hour" is the 60 minutes ending there.
 *  - Disrupted: a departure that left 15+ minutes late or was cancelled; an
 *    arrival that reached the gate 15+ minutes late, was cancelled or was
 *    diverted. A flight that has not left (or arrived) 15 minutes after its
 *    scheduled time is by then 15+ minutes late, so it counts as disrupted.
 *  - Only flights between airports the models were trained on (US airports in
 *    the BTS data); cargo, private and codeshare duplicates are left out.
 *  - A flight whose outcome the board cannot show (no status, no times) is
 *    left out of both counts.
 *  - Airlines are operating carriers, as BTS records them (a regional flight
 *    sold as American counts under OO, YX, MQ and so on).
 *
 * Cost: one board call per half day per airport (AeroDataBox caps a window at
 * 12 hours), cached for a few minutes, through the shared aerodataboxFetch
 * queue.
 */
import { aerodataboxFetch } from "../aerodataboxLimiter.ts";
import { airportTimeZone, localToUtc } from "./airportTimeZones.ts";
import type { AirportToday, TrainedModelInput } from "./trainedRiskModel.ts";

const MINUTE = 60_000;
const BUFFER_MIN = 15;
const WINDOW_MIN = 60;

/** AeroDataBox status codes (they arrive as numbers or names). */
const STATUS_NAMES = [
  "Unknown", "Expected", "EnRoute", "CheckIn", "Boarding", "GateClosed", "Departed",
  "Delayed", "Approaching", "Arrived", "Canceled", "Diverted", "CanceledUncertain",
];
const CANCELLED = new Set(["Canceled", "CanceledUncertain", "Cancelled"]);
const LEFT = new Set(["Departed", "EnRoute", "Approaching", "Arrived", "Diverted"]);
const NOT_LEFT = new Set(["Expected", "CheckIn", "Boarding", "GateClosed", "Delayed"]);
const NOT_ARRIVED = new Set(["Expected", "CheckIn", "Boarding", "GateClosed", "Delayed", "Departed", "EnRoute", "Approaching"]);

export interface BoardFlight {
  kind: "departure" | "arrival";
  /** operating airline, IATA */
  carrier: string;
  /** the other end of the flight, IATA */
  otherAirport: string;
  /** scheduled time at this airport, epoch ms */
  scheduledMs: number;
  /** local date (YYYY-MM-DD) the flight was scheduled to leave its origin */
  departureDate: string;
  /** null when the board cannot tell */
  disrupted: boolean | null;
}

export interface AirportBoardCounts {
  departuresToday: AirportToday;
  departuresLastHour: AirportToday;
  arrivalsToday: AirportToday;
  arrivalsLastHour: AirportToday;
  /** departures of this airline today, when a carrier is given */
  carrierToday: AirportToday | null;
  /** flights in the windows left out because the board showed no outcome */
  unknown: number;
}

function statusName(raw: unknown): string {
  if (typeof raw === "number") return STATUS_NAMES[raw] ?? "Unknown";
  return typeof raw === "string" && raw.trim() ? raw.trim() : "Unknown";
}

/** "2026-12-12 14:05Z", "2026-12-12T14:05:00Z" or { utc } -> epoch ms. */
function timeMs(block: any): number | null {
  const raw = typeof block === "string" ? block : block?.utc;
  if (typeof raw !== "string" || !raw.trim()) return null;
  let s = raw.trim().replace(" ", "T");
  if (!/[zZ]|[+-]\d{2}:?\d{2}$/.test(s)) s += "Z";
  const t = Date.parse(s);
  return Number.isFinite(t) ? t : null;
}

/** Local date of an instant at an airport, or "" when the zone is unknown. */
export function localDate(iata: string, at: Date): string {
  const zone = airportTimeZone(iata);
  if (!zone || !Number.isFinite(at.getTime())) return "";
  return new Intl.DateTimeFormat("en-CA", { timeZone: zone, year: "numeric", month: "2-digit", day: "2-digit" }).format(at);
}

/**
 * The time a departure left (or an arrival reached the gate), when known.
 * Before the move AeroDataBox's revised time is an estimate, so it counts only
 * once the status says the move happened or the revised time has passed; the
 * runway time (takeoff or landing) is a fallback.
 */
function movedAt(side: any, moved: boolean, nowMs: number): number | null {
  const revised = timeMs(side?.revisedTime);
  const runway = timeMs(side?.runwayTime);
  if (moved) return revised ?? runway;
  if (revised !== null && revised <= nowMs) return revised;
  return runway;
}

function outcome(kind: "departure" | "arrival", status: string, side: any, scheduledMs: number, nowMs: number): boolean | null {
  if (CANCELLED.has(status)) return true;
  if (kind === "arrival" && status === "Diverted") return true;
  const moved = kind === "departure" ? LEFT.has(status) : status === "Arrived";
  const at = movedAt(side, moved, nowMs);
  if (at !== null) return at - scheduledMs >= BUFFER_MIN * MINUTE;
  if (moved) return null;
  const waiting = kind === "departure" ? NOT_LEFT.has(status) : NOT_ARRIVED.has(status);
  // still waiting at least 15 minutes after the scheduled time: 15+ late
  if (waiting && nowMs - scheduledMs >= BUFFER_MIN * MINUTE) return true;
  return null;
}

/**
 * Board entries (AeroDataBox airport FIDS, withLeg=true) as BoardFlight rows.
 * `nowMs` is when the board was read: it decides which outcomes were known.
 */
export function parseBoard(raw: any, airportIata: string, nowMs: number): BoardFlight[] {
  const here = airportIata.trim().toUpperCase();
  const out: BoardFlight[] = [];
  for (const kind of ["departure", "arrival"] as const) {
    const list = raw?.[kind === "departure" ? "departures" : "arrivals"];
    if (!Array.isArray(list)) continue;
    for (const f of list) {
      if (!f || f.isCargo === true) continue;
      const cs = f.codeshareStatus;
      if (cs !== undefined && cs !== null && cs !== "IsOperator" && cs !== 1 && cs !== "Unknown" && cs !== 0) continue;
      const own = kind === "departure" ? f.departure : f.arrival;
      const other = kind === "departure" ? f.arrival : f.departure;
      const otherAirport = String(other?.airport?.iata ?? f.movement?.airport?.iata ?? "").toUpperCase();
      if (!airportTimeZone(otherAirport)) continue; // only airports in the training data
      const scheduledMs = timeMs((own ?? f.movement)?.scheduledTime);
      if (scheduledMs === null) continue;
      let departureDate = "";
      if (kind === "departure") departureDate = localDate(here, new Date(scheduledMs));
      else {
        const local = other?.scheduledTime?.local;
        if (typeof local === "string" && /^\d{4}-\d{2}-\d{2}/.test(local)) departureDate = local.slice(0, 10);
        else {
          const depMs = timeMs(other?.scheduledTime);
          if (depMs !== null) departureDate = localDate(otherAirport, new Date(depMs));
        }
      }
      if (!departureDate) continue;
      const carrier = String(f.airline?.iata ?? "").toUpperCase() ||
        String(f.number ?? "").trim().toUpperCase().slice(0, 2);
      out.push({
        kind, carrier, otherAirport, scheduledMs, departureDate,
        disrupted: outcome(kind, statusName(f.status), own ?? f.movement, scheduledMs, nowMs),
      });
    }
  }
  return out;
}

/** Counts for one airport on `departureDate` (the scored flight's date) at `now`. */
export function countBoard(rows: BoardFlight[], departureDate: string, now: Date, carrierIata?: string): AirportBoardCounts {
  const hi = now.getTime() - BUFFER_MIN * MINUTE;
  const lo = hi - WINDOW_MIN * MINUTE;
  const z = (): AirportToday => ({ scheduled: 0, disrupted: 0 });
  const c: AirportBoardCounts = {
    departuresToday: z(), departuresLastHour: z(), arrivalsToday: z(), arrivalsLastHour: z(),
    carrierToday: carrierIata ? z() : null, unknown: 0,
  };
  const carrier = (carrierIata ?? "").trim().toUpperCase();
  const add = (t: AirportToday, bad: boolean) => { t.scheduled++; if (bad) t.disrupted++; };
  for (const r of rows) {
    if (r.departureDate !== departureDate || r.scheduledMs > hi) continue;
    if (r.disrupted === null) { c.unknown++; continue; }
    const hour = r.scheduledMs > lo;
    if (r.kind === "departure") {
      add(c.departuresToday, r.disrupted);
      if (hour) add(c.departuresLastHour, r.disrupted);
      if (c.carrierToday && r.carrier === carrier) add(c.carrierToday, r.disrupted);
    } else {
      add(c.arrivalsToday, r.disrupted);
      if (hour) add(c.arrivalsLastHour, r.disrupted);
    }
  }
  return c;
}

// ---------------------------------------------------------------- fetching

export type BoardFetch = (url: string, init: RequestInit) => Promise<Response>;

export interface BoardOptions {
  apiKey?: string;
  /** replaces aerodataboxFetch (tests) */
  fetchImpl?: BoardFetch;
}

const BASE = "https://aerodatabox.p.rapidapi.com/flights/airports/iata";
const HALVES: Array<[string, string]> = [["00:00", "11:59"], ["12:00", "23:59"]];
const cache = new Map<string, { at: number; rows: Promise<BoardFlight[] | null> }>();

/** How long a half-day board stays fresh: short while its flights are still moving. */
function ttlMs(halfEndMs: number, nowMs: number): number {
  return nowMs - halfEndMs > 3 * 60 * MINUTE ? 60 * MINUTE : 10 * MINUTE;
}

export function boardUrl(iata: string, date: string, from: string, to: string): string {
  return `${BASE}/${encodeURIComponent(iata)}/${date}T${from}/${date}T${to}` +
    "?direction=Both&withLeg=true&withCancelled=true&withCodeshared=false&withCargo=false&withPrivate=false&withLocation=false";
}

async function fetchHalf(iata: string, date: string, half: number, now: Date, opts: BoardOptions): Promise<BoardFlight[] | null> {
  const [from, to] = HALVES[half];
  const doFetch: BoardFetch = opts.fetchImpl ?? ((u, i) => aerodataboxFetch(u, i));
  try {
    const resp = await doFetch(boardUrl(iata, date, from, to), {
      headers: { "x-rapidapi-key": opts.apiKey ?? "", "x-rapidapi-host": "aerodatabox.p.rapidapi.com" },
    });
    if (resp.status === 204) return [];
    if (!resp.ok) {
      console.warn(`[airportBoard] HTTP ${resp.status} for ${iata} ${date} ${from}-${to}`);
      return null;
    }
    return parseBoard(await resp.json(), iata, now.getTime());
  } catch (err: any) {
    console.warn(`[airportBoard] ${iata} ${date} ${from}-${to} failed:`, err?.message || err);
    return null;
  }
}

/**
 * The board rows of `iata` for `date` (local), as far as now - 15 minutes
 * needs them, or null when the airport isn't covered or a call failed.
 */
export async function readAirportBoard(iata: string, date: string, now: Date = new Date(), opts: BoardOptions = {}): Promise<BoardFlight[] | null> {
  const code = (iata || "").trim().toUpperCase();
  if (!airportTimeZone(code)) return null;
  const hi = now.getTime() - BUFFER_MIN * MINUTE;
  const rows: BoardFlight[] = [];
  for (let half = 0; half < 2; half++) {
    const [h, m] = HALVES[half][0].split(":").map(Number);
    const startMs = localToUtc(code, date, h, m)?.getTime();
    if (startMs === undefined || startMs > hi) break; // nothing scheduled that early yet
    const [eh, em] = HALVES[half][1].split(":").map(Number);
    const endMs = localToUtc(code, date, eh, em)?.getTime() ?? startMs;
    const key = `${code}|${date}|${half}`;
    const hit = cache.get(key);
    let entry = hit && now.getTime() - hit.at < ttlMs(endMs, now.getTime()) && now.getTime() >= hit.at ? hit : undefined;
    if (!entry || opts.fetchImpl) {
      entry = { at: now.getTime(), rows: fetchHalf(code, date, half, now, opts) };
      if (!opts.fetchImpl) cache.set(key, entry);
    }
    const got = await entry.rows;
    if (got === null) { cache.delete(key); return null; }
    rows.push(...got);
  }
  return rows;
}

export interface LiveBoardInputs extends Pick<TrainedModelInput,
  "originToday" | "originLastHour" | "destinationToday" | "destinationLastHour" | "carrierAtOriginToday" |
  "originArrivalsToday" | "originArrivalsLastHour" | "destinationArrivalsToday" | "destinationArrivalsLastHour"> {
  /** flights left out at each airport because the board showed no outcome */
  unknown: { origin: number | null; destination: number | null };
}

/**
 * Airport inputs for one flight. `departureDate` is the flight's own local
 * departure date (YYYY-MM-DD), `carrierIata` its operating airline. Inputs
 * stay null where a board couldn't be read; the model then treats them as
 * having no flights yet. Needs AERODATABOX_API_KEY unless opts.apiKey is set.
 */
export async function liveBoardInputs(
  flight: { originIata: string; destinationIata: string; carrierIata?: string; departureDate: string },
  now: Date = new Date(),
  opts: BoardOptions = {},
): Promise<LiveBoardInputs> {
  const o: BoardOptions = { ...opts, apiKey: opts.apiKey ?? process.env.AERODATABOX_API_KEY };
  const empty: LiveBoardInputs = {
    originToday: null, originLastHour: null, destinationToday: null, destinationLastHour: null,
    carrierAtOriginToday: null, originArrivalsToday: null, originArrivalsLastHour: null,
    destinationArrivalsToday: null, destinationArrivalsLastHour: null,
    unknown: { origin: null, destination: null },
  };
  if (!o.apiKey && !o.fetchImpl) {
    console.warn("[airportBoard] AERODATABOX_API_KEY not set; skipping airport boards");
    return empty;
  }
  const [orig, dest] = await Promise.all([
    readAirportBoard(flight.originIata, flight.departureDate, now, o),
    readAirportBoard(flight.destinationIata, flight.departureDate, now, o),
  ]);
  const out = { ...empty, unknown: { origin: null as number | null, destination: null as number | null } };
  if (orig) {
    const c = countBoard(orig, flight.departureDate, now, flight.carrierIata);
    out.originToday = c.departuresToday;
    out.originLastHour = c.departuresLastHour;
    out.carrierAtOriginToday = c.carrierToday;
    out.originArrivalsToday = c.arrivalsToday;
    out.originArrivalsLastHour = c.arrivalsLastHour;
    out.unknown.origin = c.unknown;
  }
  if (dest) {
    const c = countBoard(dest, flight.departureDate, now);
    out.destinationToday = c.departuresToday;
    out.destinationLastHour = c.departuresLastHour;
    out.destinationArrivalsToday = c.arrivalsToday;
    out.destinationArrivalsLastHour = c.arrivalsLastHour;
    out.unknown.destination = c.unknown;
  }
  return out;
}
