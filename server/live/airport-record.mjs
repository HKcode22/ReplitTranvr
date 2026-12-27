// One reader for AeroDataBox's airport answer (/airports/iata/{code}), shared by the feed and the experiment sampler.
//
// Dec 27 2026: the airport endpoint returns the country as an object, `country: {code, name}`
// (AirportContract: icao, iata, shortName, fullName, municipalityName, location, elevation,
// country, continent, timeZone, urls; no `countryCode`). Board rows use a `countryCode` string.
// The earlier readers looked only for `countryCode`, so every airport looked unverified and every
// leg failed the US-domestic check. Cache entries written by that reader stay on disk untouched
// under cache/airports/<IATA>.json (the 6-day purge removes them); corrected entries use a new
// file name so a stale unverified entry is never read as current.

export const airportCachePath = iata => `cache/airports/${iata}.v2.json`;

/** Two-letter country code from either answer shape, or null. */
export function providerAirportCountry(r) {
  const raw = typeof r?.countryCode === 'string' ? r.countryCode
    : typeof r?.country?.code === 'string' ? r.country.code
    : typeof r?.country === 'string' ? r.country : null;
  const c = raw === null ? null : raw.trim().toUpperCase();
  return /^[A-Z]{2}$/.test(c ?? '') ? c : null;
}

/** Provider airport answer -> the cache record the feed and the sampler read. Throws on an identity conflict. */
export function airportRecord(r, iata) {
  if (!r) throw Error(`Unknown airport ${iata}`);
  if (r.iata != null && (typeof r.iata !== 'string' || r.iata.trim().toUpperCase() !== iata))
    throw Error(`Airport response identity conflicts with requested ${iata}`);
  const country = providerAirportCountry(r);
  return { iata, icao: r.icao ?? null, tz: r.timeZone,
    country, countryVerified: country !== null,
    loc: r.location ? { lat: r.location.lat, lon: r.location.lon } : null };
}

const legacyCachePath = iata => `cache/airports/${iata}.json`;
const asRead = a => ({ ...a, country: a.countryVerified === true ? a.country : null });

/**
 * The feed's and the sampler's airport lookup. Order:
 * 1. cache/airports/<IATA>.v2.json (written by this reader).
 * 2. The old cache file, kept as it was: a verified entry is reused; an entry with no
 *    countryVerified flag (the old inferred-US default) stays UNKNOWN and is never re-fetched.
 * 3. Otherwise, including an old entry marked countryVerified:false by the countryCode-only
 *    reader, ask the provider once (1 unit) and write the .v2 file. The old file is not touched.
 */
export async function readOrFetchAirport(store, adb, iata, { readJson, writeJson, onFetch, refreshUnverified = false } = {}) {
  const current = await readJson(store, airportCachePath(iata));
  // refreshUnverified (sampler only, for its own sample airports): an unverified entry is asked again.
  if (current && !(refreshUnverified && current.countryVerified !== true)) return asRead(current);
  const legacy = current ? null : await readJson(store, legacyCachePath(iata));
  // An unflagged old entry (the inferred-US era) stays unknown for the feed and is never
  // re-fetched there. refreshUnverified lets the sampler ask once for its own sample airports;
  // the answer goes to the .v2 file and the old file keeps its bytes.
  if (legacy && legacy.countryVerified !== false && !(refreshUnverified && legacy.countryVerified !== true)) return asRead(legacy);
  const raw = await adb.airport(iata);
  onFetch?.(iata, raw);
  const a = airportRecord(raw, iata);
  await writeJson(store, airportCachePath(iata), a);
  return asRead(a);
}
