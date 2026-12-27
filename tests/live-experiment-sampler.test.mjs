// Dec 27 sampler fix: real AeroDataBox boards leave the queried airport out of each row.
// Offline and SYNTHETIC: no key, no network.
import test from 'node:test';
import assert from 'node:assert/strict';
import { legsFromBoard } from '../server/live/normalize.mjs';
import { pickDepartures, cachedAirport, unknownDestinations, boardCensus, nextSampleAfterEmpty } from '../server/live/sample.mjs';
import { memoryStore, readJson, writeJson } from '../server/live/store.mjs';
import { airportRecord, providerAirportCountry } from '../server/live/airport-record.mjs';

const NOW = Date.parse('2026-12-27T04:22:00Z');           // 10:22 PM Chicago, Dec 26
const io = { readJson, writeJson };
const STL = { iata: 'STL', icao: 'KSTL', name: 'St Louis', timeZone: 'America/Chicago', countryCode: 'US', location: { lat: 38.7487, lon: -90.37 } };
const dest = (iata, country = 'US') => ({ iata, icao: 'K' + iata, name: iata, timeZone: 'America/Denver', ...(country ? { countryCode: country } : {}) });
const z = ms => new Date(ms).toISOString().slice(0, 16).replace('T', ' ') + 'Z';

// Board rows shaped like the provider's withLeg=true answer: the departure side carries no airport.
function board({ destCountry = 'US' } = {}) {
  const departures = [];
  for (let h = 0; h < 16; h++) {
    const dep = Date.parse('2026-12-28T12:00:00Z') + h * 3_600_000;
    departures.push({ number: `WN ${1100 + h}`, status: 'Expected', codeshareStatus: 'IsOperator', isCargo: false,
      airline: { name: 'Southwest', iata: 'WN', icao: 'SWA' },
      departure: { scheduledTime: { utc: z(dep) }, quality: ['Basic'] },
      arrival: { airport: dest(h % 2 ? 'DEN' : 'MDW', destCountry), scheduledTime: { utc: z(dep + 2 * 3_600_000) }, quality: ['Basic'] } });
  }
  return { departures, arrivals: [] };
}

function fakeAdb() {
  const calls = [];
  return { calls, async airport(iata) { calls.push(iata); return iata === 'STL' ? STL : dest(iata); } };
}

test('without the queried airport every leg is dropped; with the cached airport the picker fills', async () => {
  const b = board();
  assert.equal(legsFromBoard(b, { airport: 'STL', seenAt: NOW }).length, 0);   // the Dec 26 deployment's "0 of 0 legs"
  const store = memoryStore(), adb = fakeAdb();
  const known = { STL: await cachedAirport(store, adb, 'STL', io) };
  const legs = legsFromBoard(b, { airport: 'STL', seenAt: NOW, known });
  assert.equal(legs.length, 16);
  const picks = pickDepartures(legs, { airport: 'STL', date: '2026-12-28', count: 10, now: NOW });
  assert.equal(picks.length, 10);
  assert.equal(new Set(picks.map(l => l.flight)).size, 10);
});

test('airport lookups are cached in the feed\'s format and cost one call per airport', async () => {
  const store = memoryStore(), adb = fakeAdb();
  const a = await cachedAirport(store, adb, 'STL', io);
  await cachedAirport(store, adb, 'STL', io);
  assert.deepEqual(adb.calls, ['STL']);
  assert.deepEqual(a, { iata: 'STL', icao: 'KSTL', tz: 'America/Chicago', country: 'US', countryVerified: true, loc: { lat: 38.7487, lon: -90.37 } });
  assert.deepEqual(await readJson(store, 'cache/airports/STL.v2.json'), a);
  await assert.rejects(cachedAirport(store, { airport: async () => ({ ...STL, iata: 'ORD' }) }, 'MDW', io), /identity conflicts/);
});

test('destinations without a country are found busiest first, then fill in', async () => {
  const b = board({ destCountry: null });
  const known = { STL: await cachedAirport(memoryStore(), fakeAdb(), 'STL', io) };
  assert.equal(legsFromBoard(b, { airport: 'STL', seenAt: NOW, known }).length, 0);
  assert.deepEqual(unknownDestinations(b, known), ['DEN', 'MDW']);
  const store = memoryStore(), adb = fakeAdb();
  for (const iata of unknownDestinations(b, known)) known[iata] = await cachedAirport(store, adb, iata, io);
  assert.equal(legsFromBoard(b, { airport: 'STL', seenAt: NOW, known }).length, 16);
  assert.deepEqual(unknownDestinations(board(), {}), []);
  assert.deepEqual(boardCensus(b), { departures: 16, arrivals: 0, withSchedule: 16, destWithCountry: 0 });
});

test('an empty pick retries in 30 minutes, at most 6 times a UTC day', () => {
  let r = null;
  const at = [];
  for (let i = 0; i < 6; i++) { r = nextSampleAfterEmpty(r, NOW + i * 1_800_000); at.push(r.nextAt); }
  assert.equal(at[0], NOW + 1_800_000);
  assert.equal(r.tries, 6);
  assert.equal(r.nextAt, Date.parse('2026-12-28T00:00:00Z'));          // sixth empty try waits for the next UTC day
  assert.equal(nextSampleAfterEmpty(r, Date.parse('2026-12-28T01:00:00Z')).tries, 1);
});

// The airport endpoint's real shape (AirportContract): country is an object, no countryCode.
const ORD_REAL = { icao: 'KORD', iata: 'ORD', shortName: "O'Hare", fullName: "Chicago O'Hare", municipalityName: 'Chicago',
  location: { lat: 41.9786, lon: -87.9048 }, elevation: { feet: 672 }, country: { code: 'US', name: 'United States' },
  continent: { code: 'NA', name: 'North America' }, timeZone: 'America/Chicago', urls: {} };

test('the airport answer\'s country object counts as a verified US airport', () => {
  assert.equal(providerAirportCountry(ORD_REAL), 'US');
  assert.equal(providerAirportCountry({ countryCode: 'us' }), 'US');
  assert.equal(providerAirportCountry({ country: { name: 'United States' } }), null);
  assert.deepEqual(airportRecord(ORD_REAL, 'ORD'), { iata: 'ORD', icao: 'KORD', tz: 'America/Chicago', country: 'US', countryVerified: true, loc: { lat: 41.9786, lon: -87.9048 } });
  assert.throws(() => airportRecord(ORD_REAL, 'MDW'), /identity conflicts/);
});

test('a stale unverified entry from the old reader is left alone and not read', async () => {
  const store = memoryStore();
  await writeJson(store, 'cache/airports/ORD.json', { iata: 'ORD', icao: 'KORD', tz: 'America/Chicago', country: null, countryVerified: false, loc: null });
  const adb = { calls: 0, async airport() { this.calls++; return ORD_REAL; } };
  const a = await cachedAirport(store, adb, 'ORD', io);
  assert.equal(adb.calls, 1);
  assert.equal(a.country, 'US');
  assert.equal((await readJson(store, 'cache/airports/ORD.json')).countryVerified, false);   // old bytes kept
  const b = board();
  for (const f of b.departures) { f.arrival.airport.iata = 'DEN'; }
  const legs = legsFromBoard(b, { airport: 'ORD', seenAt: NOW, known: { ORD: a } });
  assert.equal(legs.length, 16);
});
