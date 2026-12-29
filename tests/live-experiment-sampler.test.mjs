// Dec 27 sampler fix: real AeroDataBox boards leave the queried airport out of each row.
// Offline and SYNTHETIC: no key, no network.
import test from 'node:test';
import assert from 'node:assert/strict';
import { legsFromBoard } from '../server/live/normalize.mjs';
import { pickDepartures, sameDaySelection, watchlistTrip, cachedAirport, unknownDestinations, boardCensus, nextSampleAfterEmpty, dropReasons, shapeKeys } from '../server/live/sample.mjs';
import { memoryStore, readJson, writeJson } from '../server/live/store.mjs';
import { airportRecord, providerAirportCountry } from '../server/live/airport-record.mjs';
import { namesUnderPrefix } from '../server/live/experiment.mjs';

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

test('drop reasons name why each row is not read', async () => {
  const b = board();
  const good = { STL: await cachedAirport(memoryStore(), fakeAdb(), 'STL', io) };
  assert.deepEqual(dropReasons(b, { airport: 'STL', known: good }).reasons, { read: 16 });
  const unverified = { STL: { iata: 'STL', icao: 'KSTL', tz: 'America/Chicago', country: null, countryVerified: false, loc: null } };
  const r = dropReasons(b, { airport: 'STL', known: unverified });
  assert.deepEqual(r.reasons, { 'not US-domestic': 16 });
  assert.deepEqual(r.originCountries, { null: 16 });
  assert.deepEqual(r.origin, { country: null, countryVerified: false, tz: 'America/Chicago' });
  assert.equal(r.firstRow.departureAirport, 'undefined');
  assert.match(r.firstRow.arrivalAirport, /countryCode:string/);
  const bad = board(); bad.departures[0].departure.scheduledTime = { utc: 'soon' }; bad.departures[1].number = 'not a flight';
  assert.deepEqual(dropReasons(bad, { airport: 'STL', known: good }).reasons, { 'departure time unreadable': 1, 'flight number unreadable': 1, read: 14 });
  assert.equal(shapeKeys({ b: 1, a: { x: 1 } }), 'a:object,b:number');
});

test('the sampler asks again for its own airport when the saved record is unverified', async () => {
  const store = memoryStore();
  await writeJson(store, 'cache/airports/ORD.v2.json', { iata: 'ORD', icao: 'KORD', tz: 'America/Chicago', country: null, countryVerified: false, loc: null });
  const seen = [];
  const adb = { async airport() { return ORD_REAL; } };
  assert.equal((await cachedAirport(store, adb, 'ORD', io)).country, null);          // feed path: no re-ask
  const a = await cachedAirport(store, adb, 'ORD', { ...io, refreshUnverified: true, onFetch: (i, r) => seen.push([i, shapeKeys(r?.country)]) });
  assert.equal(a.country, 'US');
  assert.deepEqual(seen, [['ORD', 'code:string,name:string']]);
});

test('an old unflagged entry stays unknown for the feed but the sampler asks once', async () => {
  const store = memoryStore();
  await writeJson(store, 'cache/airports/ORD.json', { iata: 'ORD', icao: 'KORD', tz: 'America/Chicago', country: 'US', loc: null });
  let calls = 0;
  const adb = { async airport() { calls++; return ORD_REAL; } };
  assert.equal((await cachedAirport(store, adb, 'ORD', io)).country, null);
  assert.equal(calls, 0);
  assert.equal((await cachedAirport(store, adb, 'ORD', { ...io, refreshUnverified: true })).country, 'US');
  assert.equal(calls, 1);
  assert.equal((await readJson(store, 'cache/airports/ORD.json')).countryVerified, undefined);   // old bytes kept
  assert.equal((await cachedAirport(store, adb, 'ORD', io)).country, 'US');                         // feed now reads .v2
});

// Shape seen on the live ORD board (Dec 27): no departure airport, lowercase destination country codes.
test('lowercase destination country codes from the live board read as US domestic, end to end', async () => {
  const b = board();
  for (const f of b.departures) f.arrival.airport = { countryCode: 'us', iata: f.arrival.airport.iata, icao: f.arrival.airport.icao,
    location: { lat: 39.8617, lon: -104.6731 }, name: f.arrival.airport.name, timeZone: 'America/Denver' };
  b.departures[0].arrival.airport.countryCode = 'jp';
  const known = { STL: await cachedAirport(memoryStore(), fakeAdb(), 'STL', io) };
  const legs = legsFromBoard(b, { airport: 'STL', seenAt: NOW, known });
  assert.equal(legs.length, 15);
  assert.ok(legs.every(l => l.originCountry === 'US' && l.destCountry === 'US'));
  const r = dropReasons(b, { airport: 'STL', known });
  assert.deepEqual(r.reasons, { read: 15, 'not US-domestic': 1 });
  assert.deepEqual(r.destCountries, { JP: 1 });
  assert.equal(pickDepartures(legs, { airport: 'STL', date: '2026-12-28', count: 10, now: NOW }).length, 10);
});

test('a fresh backup prefix never lists another run\'s objects', () => {
  const all = [{ name: 'travnr-live-experiment-3/experiment/state.json' }, { name: 'travnr-live-experiment-4/ledger/units-2026-12-27.json' }, 'travnr-live-experiment/scores/x.jsonl'];
  assert.deepEqual(namesUnderPrefix(all, 'travnr-live-experiment-4/'), ['ledger/units-2026-12-27.json']);
  assert.deepEqual(namesUnderPrefix(all, 'travnr-live-experiment-5/'), []);
});


test('same-day selection census distinguishes support and registration, preserves original pick and no false denominator',async()=>{
 const known={STL:await cachedAirport(memoryStore(),fakeAdb(),'STL',io)};
 const legs=legsFromBoard(board(),{airport:'STL',seenAt:NOW,known}).map((l,i)=>({...l,reg:i%2===0?'N123AB':null}));
 const opts={airport:'STL',dates:['2026-12-28'],now:NOW,minLeadMinutes:0,maxLeadMinutes:10000,
   supported:l=>l.dest==='MDW'||l.flight==='WN1101'};
 const prior=pickDepartures(legs,{airport:opts.airport,date:opts.dates[0],now:opts.now,count:1000,
  minLeadMinutes:0,maxLeadMinutes:10000,supported:l=>Boolean(l.reg)&&opts.supported(l)}).map(watchlistTrip);
 const enrolled=new Set([prior[0].id]);
 const {pick,census:c}=sameDaySelection(legs,{...opts,enrolled});
 assert.deepEqual(pick,prior[1]);
 assert.equal(c.observedLeadEligible,16);assert.equal(c.modelSupported,9);
 assert.equal(c.registrationAvailable,8);assert.equal(c.registrationMissing,1);
 assert.equal(c.alreadyEnrolledOrAdded,1);assert.equal(c.selected,1);
 assert.equal(c.availableForEnrollment,7);assert.equal(c.notSelectedAvailable,6);
 assert.equal(c.completeScheduleCensus,false);assert.equal(c.feedIngestionVerified,false);
 assert.ok(!JSON.stringify(c).includes('N123AB'));assert.ok(!JSON.stringify(c).includes(prior[0].id));
 const empty=sameDaySelection(legs,{...opts,supported:()=>false});
 assert.equal(empty.pick,null);assert.equal(empty.census.registrationShareAmongSupported,null);
 const future=sameDaySelection(legs.map(l=>({...l,seenAt:NOW+1})),opts);
 assert.equal(future.census.observedLeadEligible,0);assert.equal(future.pick,null);
});
