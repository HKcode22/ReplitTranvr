/**
 * Live airport forecast (TAF) reader for the trained disruption models.
 *
 * Fills TrainedModelInput.originForecast / destinationForecast the way the
 * models were trained: the latest forecast issued before the scoring moment,
 * read at the scheduled departure time (origin) or scheduled arrival time
 * (destination).
 *
 *   const taf = await fetchAirportTaf("ORD");                 // one fetch per airport, cached 10 minutes
 *   const originForecast = taf ? forecastAt(taf, departureUtc) : null;
 *
 * Decoding matches training: prevailing conditions come from the opening group
 * or the latest FM group at that time; a TEMPO or PROB group covering that time
 * adds two flags (thunderstorms, IFR or worse). Category, thunderstorm,
 * freezing and wind rules are the same as weatherSignal.ts uses for the
 * current report. Checked against a year of past forecasts by
 * ml/disruption-model/check_forecast.ts.
 */
import type { AirportForecast } from "./trainedRiskModel.ts";
import { airportIcao } from "./airportIcao.ts";

export interface TafGroup {
  /** "base": opening group, FM or BECMG; "temporary": TEMPO or PROB */
  kind: "base" | "temporary";
  start: Date;
  end: Date | null;
  visibilityMiles: number | null;
  ceilingFt: number | null;
  windSpeedKt: number | null;
  gustSpeedKt: number | null;
  /** weather codes as written, e.g. "-TSRA", "BR" */
  weather: string[];
}

export interface ParsedTaf {
  station: string;
  issued: Date;
  /** end of the forecast period, when the TAF states it */
  validTo: Date | null;
  groups: TafGroup[];
  raw: string;
}

type Category = AirportForecast["flightCategory"];

/** Same rule as weatherSignal.ts categoryFromMetar. */
export function flightCategory(vis: number | null, ceil: number | null): Category {
  if (vis === null && ceil === null) return "UNKNOWN";
  const v = vis ?? Infinity;
  const c = ceil ?? Infinity;
  if (v < 1 || c < 500) return "LIFR";
  if (v < 3 || c < 1000) return "IFR";
  if (v < 5 || c < 3000) return "MVFR";
  return "VFR";
}

const RE_TS = /\bTS\b|TSRA|TSGR/;
const RE_FZ = /\bFZ\b|FZRA|FZDZ|FZFG|\bSN\b|\bPL\b/;
const RE_WIND = /^(VRB|\d{3})(\d{2,3})(?:G(\d{2,3}))?(KT|MPS)$/;
const RE_CLOUD = /^(FEW|SCT|BKN|OVC|VV)(\d{3})(?:CB|TCU)?$/;
const RE_VIS_SM = /^(P|M)?(\d+)?(?:(\d+)\/(\d+))?SM$/;
const RE_WX =
  /^(?:\+|-)?(?:VC)?(?:MI|PR|BC|DR|BL|SH|TS|FZ)?(?:DZ|RA|SN|SG|IC|PL|GR|GS|UP|BR|FG|FU|VA|DU|SA|HZ|PY|PO|SQ|FC|SS|DS)*$/;

/**
 * A day/hour/minute stamp from a TAF, placed in the month that puts it
 * closest to the reference time. Hour 24 means midnight at the end of that day.
 */
function stamp(day: number, hour: number, minute: number, ref: Date): Date {
  let best: Date | null = null;
  for (const dm of [-1, 0, 1]) {
    const d = new Date(Date.UTC(ref.getUTCFullYear(), ref.getUTCMonth() + dm, day, hour, minute));
    if (d.getUTCDate() !== day && !(hour === 24 && minute === 0)) continue; // e.g. the 31st in a 30-day month
    if (!best || Math.abs(d.getTime() - ref.getTime()) < Math.abs(best.getTime() - ref.getTime())) best = d;
  }
  return best ?? new Date(NaN);
}

function span(tok: string, ref: Date): [Date, Date] | null {
  const m = /^(\d{2})(\d{2})\/(\d{2})(\d{2})$/.exec(tok);
  if (!m) return null;
  return [stamp(+m[1], +m[2], 0, ref), stamp(+m[3], +m[4], 0, ref)];
}

function emptyGroup(kind: TafGroup["kind"], start: Date, end: Date | null): TafGroup {
  return { kind, start, end, visibilityMiles: null, ceilingFt: null, windSpeedKt: null, gustSpeedKt: null, weather: [] };
}

/**
 * Parse a raw TAF ("TAF [AMD|COR] KORD 112320Z 1200/1306 ... FM120400 ... TEMPO 1206/1210 ...").
 * `now` places the issue day in the right month. Returns null when the text is not a TAF.
 */
export function parseTaf(raw: string, now: Date = new Date()): ParsedTaf | null {
  const toks = raw.replace(/=/g, " ").trim().split(/\s+/);
  let i = 0;
  while (i < toks.length && /^(TAF|AMD|COR)$/.test(toks[i])) i++;
  const station = toks[i++] ?? "";
  if (!/^[A-Z0-9]{4}$/.test(station)) return null;
  const im = /^(\d{2})(\d{2})(\d{2})Z$/.exec(toks[i] ?? "");
  if (!im) return null;
  i++;
  const issued = stamp(+im[1], +im[2], +im[3], now);
  const validity = span(toks[i] ?? "", issued);
  if (validity) i++;

  const groups: TafGroup[] = [emptyGroup("base", issued, null)];
  let g = groups[0];
  for (; i < toks.length; i++) {
    const t = toks[i];
    if (t === "RMK") break;
    let m: RegExpExecArray | null;
    if ((m = /^FM(\d{2})(\d{2})(\d{2})$/.exec(t))) {
      g = emptyGroup("base", stamp(+m[1], +m[2], +m[3], issued), null);
      groups.push(g);
      continue;
    }
    if (t === "TEMPO" || /^PROB\d{2}$/.test(t) || t === "BECMG") {
      if (/^PROB/.test(t) && toks[i + 1] === "TEMPO") i++;
      const s = span(toks[i + 1] ?? "", issued);
      if (!s) continue;
      i++;
      // BECMG: conditions settle in over the period and then prevail, like FM
      g = t === "BECMG" ? emptyGroup("base", s[0], null) : emptyGroup("temporary", s[0], s[1]);
      groups.push(g);
      continue;
    }
    if ((m = RE_WIND.exec(t))) {
      const k = m[4] === "MPS" ? 1.944 : 1;
      g.windSpeedKt = Math.round(+m[2] * k);
      g.gustSpeedKt = m[3] ? Math.round(+m[3] * k) : 0;
      continue;
    }
    if (/^WS\d{3}\//.test(t)) continue; // wind shear aloft is not surface wind
    if (/^\d$/.test(t) && /^\d+\/\d+SM$/.test(toks[i + 1] ?? "")) {
      // "1 1/2SM"
      const [n, d] = toks[i + 1].replace("SM", "").split("/").map(Number);
      g.visibilityMiles = +t + n / d;
      i++;
      continue;
    }
    if ((m = RE_VIS_SM.exec(t)) && (m[2] !== undefined || m[3] !== undefined)) {
      let v = (m[2] ? +m[2] : 0) + (m[3] ? +m[3] / +m[4] : 0);
      if (m[1] === "P") v += 0.01; // P6SM: more than 6 miles
      g.visibilityMiles = v;
      continue;
    }
    if (/^\d{4}$/.test(t) && !span(t, issued)) {
      // metres, used outside the US
      g.visibilityMiles = +t >= 9999 ? 6.01 : +t / 1609.344;
      continue;
    }
    if ((m = RE_CLOUD.exec(t))) {
      const base = +m[2] * 100;
      if (m[1] === "BKN" || m[1] === "OVC") g.ceilingFt = g.ceilingFt === null ? base : Math.min(g.ceilingFt, base);
      continue;
    }
    if (t === "NSW" || t === "SKC" || t === "CLR" || t === "NSC" || t === "CAVOK") {
      if (t === "CAVOK") g.visibilityMiles = 6.01;
      continue;
    }
    if (t.length >= 2 && RE_WX.test(t) && /[A-Z]/.test(t)) {
      g.weather.push(t);
      continue;
    }
    // anything else (wind shear, TX/TN temperatures, QNH) does not feed the model
  }
  return { station, issued, validTo: validity?.[1] ?? null, groups, raw };
}

/** The forecast at one moment, in the form the models take. */
export function forecastAt(taf: ParsedTaf, at: Date): AirportForecast {
  const t = at.getTime();
  let base: TafGroup | null = null;
  let temp: TafGroup | null = null;
  for (const g of taf.groups) {
    if (g.start.getTime() > t) continue;
    if (g.kind === "base") {
      if (!base || g.start.getTime() >= base.start.getTime()) base = g;
    } else if (!temp || g.start.getTime() >= temp.start.getTime()) {
      temp = g;
    }
  }
  const wx = (g: TafGroup | null) => (g ? g.weather.join(" ").toUpperCase() : "");
  const covered = temp !== null && temp.end !== null && t < temp.end.getTime();
  const tempCat = covered ? flightCategory(temp!.visibilityMiles, temp!.ceilingFt) : "UNKNOWN";
  return {
    flightCategory: base ? flightCategory(base.visibilityMiles, base.ceilingFt) : "UNKNOWN",
    hasThunderstorm: base ? RE_TS.test(wx(base)) : null,
    hasFreezing: base ? RE_FZ.test(wx(base)) : null,
    windSpeedKt: base?.windSpeedKt ?? null,
    gustSpeedKt: base?.gustSpeedKt ?? null,
    temporaryThunderstorm: covered && RE_TS.test(wx(temp)),
    temporaryIfr: tempCat === "IFR" || tempCat === "LIFR",
  };
}

const CATEGORY_POINTS: Record<Category, number> = { LIFR: 25, IFR: 18, MVFR: 10, VFR: 2, UNKNOWN: 0 };

/**
 * Weather points for the rule-based riskScorer from a forecast, on the same
 * 0-25 scale as weatherSignal.ts gives the current report. A TEMPO/PROB group
 * at that time counts too: IFR or worse lifts the category to at least IFR,
 * thunderstorms add the thunderstorm points. Tested on September 2026
 * (ml/disruption-model README): better than current-report points at every
 * window, and it avoids their drop a day out.
 */
export function forecastRiskPoints(f: AirportForecast): number {
  let cat = f.flightCategory;
  if (f.temporaryIfr && (cat === "VFR" || cat === "MVFR")) cat = "IFR";
  const ts = !!f.hasThunderstorm || !!f.temporaryThunderstorm;
  const windy = (f.gustSpeedKt ?? 0) >= 25 || (f.windSpeedKt ?? 0) >= 30;
  return Math.min(25, CATEGORY_POINTS[cat] + (ts ? 10 : 0) + (f.hasFreezing ? 5 : 0) + (windy ? 3 : 0));
}

/** Training only used a forecast issued in the 12 hours before the scoring moment. */
export const MAX_FORECAST_AGE_HOURS = 12;

const cache = new Map<string, { at: number; taf: ParsedTaf | null }>();
const CACHE_MS = 10 * 60_000;

/**
 * The latest forecast for a US airport (IATA code) from aviationweather.gov,
 * or null when there is none, it is too old, or it was issued after `cutoffUtc`.
 */
export async function fetchAirportTaf(
  iata: string,
  opts: { cutoffUtc?: Date; fetchImpl?: typeof fetch } = {},
): Promise<ParsedTaf | null> {
  const icao = airportIcao(iata);
  if (!icao) return null;
  const now = Date.now();
  const cutoff = opts.cutoffUtc?.getTime() ?? now;
  let hit = cache.get(icao);
  if (!hit || now - hit.at > CACHE_MS) {
    let taf: ParsedTaf | null = null;
    try {
      const resp = await (opts.fetchImpl ?? fetch)(
        `https://aviationweather.gov/api/data/taf?ids=${encodeURIComponent(icao)}&format=raw`,
        { headers: { Accept: "text/plain", "User-Agent": "Travnr-Disruption-Monitor/1.0" } },
      );
      if (resp.ok) {
        const text = (await resp.text()).trim();
        // one TAF per station; keep only the first if the service returns more
        const first = text.split(/\n(?=TAF\b)/)[0] ?? "";
        taf = first ? parseTaf(first, new Date(now)) : null;
      }
    } catch {
      taf = null;
    }
    hit = { at: now, taf };
    cache.set(icao, hit);
  }
  const taf = hit.taf;
  if (!taf || !Number.isFinite(taf.issued.getTime())) return null;
  const issued = taf.issued.getTime();
  if (issued > cutoff || cutoff - issued > MAX_FORECAST_AGE_HOURS * 3_600_000) return null;
  return taf;
}
