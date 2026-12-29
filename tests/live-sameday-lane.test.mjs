// Dec 29: same-day 2 h lane: pick flights leaving 2 h 20 min - 3 h 20 min ahead; drop departed flights from
// the watch list so the next day and the lane fit.
import test from 'node:test';
import assert from 'node:assert/strict';
import { pickDepartures, pruneDeparted, mergeWatchlist, watchlistTrip, sameDayPickTime } from '../server/live/sample.mjs';

const H = 3_600_000, M = 60_000;
const now = Date.parse('2026-12-29T15:00:00Z');
const leg = (n, depMin) => ({ key: `AA${n}|ORD|x`, flight: `AA${n}`, marketing: 'AA', carrier: 'AA', digits: String(n), origin: 'ORD', dest: 'DFW',
  originTz: 'America/Chicago', destTz: 'America/Chicago', schedDep: now + depMin * M, schedArr: now + (depMin + 150) * M,
  actDep: null, cancelled: false, cancelUncertain: false, identityConflict: false, seenAt: now - H });

test('the lane window keeps only flights leaving 140-200 min ahead', () => {
  const legs = [leg(1, 60), leg(2, 139), leg(3, 141), leg(4, 199), leg(5, 201), leg(6, 26 * 60)];
  const got = pickDepartures(legs, { airport: 'ORD', date: '2026-12-29', count: 100, now, minLeadMinutes: 140, maxLeadMinutes: 200 });
  assert.deepEqual(got.map(l => l.flight), ['AA3', 'AA4']);
  // the daily pick is unchanged by default
  const daily = pickDepartures([leg(7, 25 * 60)], { airport: 'ORD', date: '2026-12-30', count: 10, now });
  assert.equal(daily.length, 1);
});

test('departed flights leave the watch list after 3 h; future and unknown-zone flights stay', () => {
  const trip = (n, date, hhmm, origin = 'ORD') => { const t = watchlistTrip(leg(n, 0)); t.flights[0] = { ...t.flights[0], date, departureLocal: hhmm, origin }; return t; };
  const old = { trips: [trip(1, '2026-12-29', '05:00'), trip(2, '2026-12-29', '07:30'), trip(3, '2026-12-29', '08:30'), trip(4, '2026-12-30', '06:00'), trip(5, '2026-12-28', '05:00', 'ZZZ')] };
  // now = 09:00 CT: 05:00 left 4 h ago (dropped), 07:30 left 1.5 h ago (kept), 08:30 kept
  const { kept, dropped } = pruneDeparted(old, now, i => i === 'ORD' ? 'America/Chicago' : null);
  assert.equal(dropped, 1);
  assert.deepEqual(kept.trips.map(t => t.flights[0].departureLocal), ['07:30', '08:30', '06:00', '05:00']);
});

test('the watch list holds up to 400 flights when asked', () => {
  const added = Array.from({ length: 300 }, (_, i) => watchlistTrip(leg(1000 + i, 300)));
  assert.equal(mergeWatchlist(null, added, { keepAfter: now, max: 400 }).trips.length, 300);
  assert.throws(() => mergeWatchlist(null, added, { keepAfter: now }), /capacity/);
  assert.throws(() => mergeWatchlist(null, added, { keepAfter: now, max: 401 }), /invalid enrollment/);
});

test('a board pulled after the lane hour starts still yields picks', () => {
  // Dec 29 -22: the lane pulled boards after it read the clock, so every fresh row looked like a future row
  const start = now;
  const fresh = [leg(8, 170), leg(9, 180)].map(l => ({ ...l, seenAt: start + 4_000, reg: 'N1' }));
  const late = pickDepartures(fresh, { airport: 'ORD', date: '2026-12-29', count: 10, now: start, minLeadMinutes: 140, maxLeadMinutes: 200 });
  assert.equal(late.length, 0);
  const at = sameDayPickTime(start, fresh);
  assert.equal(at, start + 4_000);
  const got = pickDepartures(fresh, { airport: 'ORD', date: '2026-12-29', count: 10, now: at, minLeadMinutes: 140, maxLeadMinutes: 200 });
  assert.deepEqual(got.map(l => l.flight), ['AA8', 'AA9']);
  assert.equal(sameDayPickTime(start, [leg(1, 170)]), start);
});
