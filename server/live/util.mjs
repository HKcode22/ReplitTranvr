// Small shared helpers for the live flight feed: time zones, AeroDataBox time strings, hashing.
// No dependencies beyond Node 20+ (Intl time zone data is built in).
import { createHash } from 'node:crypto';

export const MIN = 60_000;
export const HOUR = 3_600_000;
export const DAY = 86_400_000;

/** Parses an AeroDataBox time ("2026-12-21 14:05Z" or "2026-12-21 08:05-06:00") to epoch ms, or null. */
function explicitAdbInstant(s) {
  if (typeof s !== 'string') return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})(?::(\d{2})(?:\.\d{1,3})?)?(?:Z|[+-]\d{2}:?\d{2})$/i.exec(s.trim());
  if (!m) return null;
  const [,ys,mos,ds,hs,mis,ss] = m;
  const [y,mo,d,h,mi,sec] = [ys,mos,ds,hs,mis,ss??'0'].map(Number);
  if (y < 1900 || mo < 1 || mo > 12 || d < 1 ||
      d > new Date(Date.UTC(y,mo,0)).getUTCDate() || h > 23 || mi > 59 || sec > 59) return null;
  const ms = Date.parse(s.trim().replace(' ','T'));
  return Number.isFinite(ms) ? ms : null;
}
export function parseAdbTime(t) {
  if (typeof t === 'string') return explicitAdbInstant(t);
  if (!t || typeof t !== 'object' || Array.isArray(t)) return null;
  const local = explicitAdbInstant(t.local);
  if (t.utc == null) return local;
  const utc = explicitAdbInstant(t.utc);
  // Local wall clocks without offsets are display-only. If both explicit
  // representations supply incompatible instants, neither is qualified.
  return utc === null || (local !== null && local !== utc) ? null : utc;
}

const fmtCache = new Map();
function fmt(tz) {
  if (!fmtCache.has(tz)) fmtCache.set(tz, new Intl.DateTimeFormat('en-US', {
    timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit',
  }));
  return fmtCache.get(tz);
}

/** Wall-clock parts of an instant in a time zone. */
export function localParts(ms, tz) {
  const p = Object.fromEntries(fmt(tz).formatToParts(new Date(ms)).filter(x => x.type !== 'literal').map(x => [x.type, Number(x.value)]));
  return { year: p.year, month: p.month, day: p.day, hour: p.hour % 24, minute: p.minute, second: p.second };
}

/** Local calendar date (YYYY-MM-DD) of an instant in a time zone. */
export function localDate(ms, tz) {
  const p = localParts(ms, tz);
  return `${p.year}-${String(p.month).padStart(2, '0')}-${String(p.day).padStart(2, '0')}`;
}

/** Minutes after local midnight of an instant in a time zone. */
export function localMinutes(ms, tz) {
  const p = localParts(ms, tz);
  return p.hour * 60 + p.minute;
}

/** Instant of a local wall-clock time (date "YYYY-MM-DD", minutes after midnight) in a time zone. */
export function zonedToUtc(date, minutes, tz) {
  const [y, m, d] = date.split('-').map(Number);
  const guess = Date.UTC(y, m - 1, d, 0, 0) + minutes * MIN;
  let t = guess;
  for (let i = 0; i < 3; i++) {
    const p = localParts(t, tz);
    const asUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute);
    const diff = asUtc - guess;
    if (diff === 0) break;
    t -= diff;
  }
  return t;
}

/** "HH:MM" -> minutes after midnight. */
export const clockToMinutes = s => { const [h, m] = String(s).split(':').map(Number); return h * 60 + m; };

export function addDays(date, n) {
  const d = new Date(date + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** Canonical JSON (sorted keys) so a hash does not depend on key order. */
export function canonical(v) {
  if (v === null || typeof v !== 'object') return JSON.stringify(v ?? null);
  if (Array.isArray(v)) return '[' + v.map(canonical).join(',') + ']';
  return '{' + Object.keys(v).sort().filter(k => v[k] !== undefined).map(k => JSON.stringify(k) + ':' + canonical(v[k])).join(',') + '}';
}

export const sha256 = s => createHash('sha256').update(s).digest('hex');

/** Great-circle miles between two {lat, lon} points. */
export function miles(a, b) {
  if (!a || !b || ![a.lat, a.lon, b.lat, b.lon].every(Number.isFinite)) return null;
  const r = x => x * Math.PI / 180, R = 3958.8;
  const h = Math.sin(r(b.lat - a.lat) / 2) ** 2 + Math.cos(r(a.lat)) * Math.cos(r(b.lat)) * Math.sin(r(b.lon - a.lon) / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

export const logit = p => { const q = Math.min(Math.max(p, 1e-4), 1 - 1e-4); return Math.log(q / (1 - q)); };
