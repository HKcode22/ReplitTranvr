// Dec 29: estimated runway times on legs that have not flown yet no longer refuse the plane's whole day.
import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeRotationResponse } from '../server/live/normalize.mjs';

const T = Date.parse('2026-12-29T05:15:00Z');
const apt = (iata, timeZone) => ({ iata, timeZone, countryCode: 'US' });
const utc = ms => ({ utc: new Date(ms).toISOString().slice(0, 16).replace('T', ' ') + 'Z' });
const M = 60_000;
const leg = (number, status, dep, arr, depRwy, arrRwy) => ({ number, airline: { iata: 'UA', icao: 'UAL' }, aircraft: { reg: 'N10001' }, status,
  departure: { airport: apt('DEN', 'America/Denver'), scheduledTime: utc(dep), ...(depRwy ? { runwayTime: utc(depRwy) } : {}) },
  arrival: { airport: apt('ORD', 'America/Chicago'), scheduledTime: utc(arr), ...(arrRwy ? { runwayTime: utc(arrRwy) } : {}) } });

const flown = leg('UA100', 'Arrived', T - 600 * M, T - 420 * M, T - 590 * M, T - 425 * M);
const enRoute = leg('UA200', 'EnRoute', T - 270 * M, T - 10 * M, T - 265 * M, T + 4 * M);
const next = leg('UA300', 'Expected', T + 115 * M, T + 335 * M, T + 120 * M, T + 330 * M);

test('a not-yet-flown leg keeps its runway time as an estimate and the plane day is kept', () => {
  const rows = normalizeRotationResponse([flown, enRoute, next], { seenAt: T });
  assert.equal(rows.length, 3);
  const [a, b, c] = rows;
  assert.ok(Number.isFinite(a.actDep) && Number.isFinite(a.actArr));
  assert.ok(Number.isFinite(b.actDep), 'en-route leg keeps its takeoff');
  assert.equal(b.actArr, null); assert.equal(b.estArr, T + 4 * M);
  assert.equal(c.actDep, null); assert.equal(c.actArr, null); assert.equal(c.taxiOutMin, null);
  assert.equal(c.estDep, T + 120 * M);
});

test('a just-landed leg whose gate time is still ahead keeps the plane day, arrival left unknown', () => {
  const landed = leg('UA600', 'Arrived', T - 280 * M, T - 5 * M, T - 275 * M, T - 2 * M);
  landed.arrival.revisedTime = utc(T + 1 * M);
  const rows = normalizeRotationResponse([flown, landed], { seenAt: T });
  assert.equal(rows.length, 2);
  assert.equal(rows[1].actArr, null);
  assert.ok(Number.isFinite(rows[1].actDep));
});

test("Hamza's rule stays one setting away, and a status that claims a future movement is still refused", () => {
  assert.equal(normalizeRotationResponse([flown, enRoute, next], { seenAt: T, futureRunway: 'reject' }), null);
  const claimsDeparted = leg('UA400', 'Departed', T + 60 * M, T + 200 * M, T + 65 * M, null);
  assert.equal(normalizeRotationResponse([flown, claimsDeparted], { seenAt: T }), null);
  const claimsArrived = leg('UA500', 'Arrived', T - 200 * M, T - 5 * M, T - 195 * M, T + 10 * M);
  assert.equal(normalizeRotationResponse([claimsArrived], { seenAt: T }), null);
});

import { memoryStore } from '../server/live/store.mjs';
import { createFeed } from '../server/live/feed.mjs';
import { fakeAdb, fakeFetch, FAKE_NOW, FAKE_WATCHLIST } from '../server/live/fake-sources.mjs';

test('a held plane answer is counted, not thrown, so the 2 h cycle reports no code error', async () => {
  const { adb } = fakeAdb();
  // a plane day whose rows name another registration is held (not qualified)
  const flightsByReg = adb.flightsByReg;
  adb.flightsByReg = async (reg, date) => (await flightsByReg(reg, date)).map(r => ({ ...r, aircraft: { ...(r.aircraft ?? {}), reg: 'N99999' } }));
  const out = await createFeed({ adb, store: memoryStore(), fetch: fakeFetch(), now: () => FAKE_NOW, readTrips: () => FAKE_WATCHLIST.trips, env: {} }).runCycle();
  assert.ok(!out.errors.some(e => /report is not defined/.test(e)), JSON.stringify(out.errors));
  assert.ok(out.rotationPayloadHolds >= 1, JSON.stringify(out));
});
