// The combined advisor case on made-up data.
import test from 'node:test';
import assert from 'node:assert/strict';
import { advisorCase, caseEvents, casePage } from '../server/integration/pilot-advisor-case.mjs';
import { crmActivity } from '../server/integration/webhooks.mjs';

const NOW = Date.parse('2027-01-12T14:00:00Z');
const segment = { carrier: 'WN', flightNumber: '1234', date: '2027-01-12', origin: 'STL', dest: 'DEN', departureLocal: '12:00', arrivalLocal: '13:25', originTimeZone: 'America/Chicago', destTimeZone: 'America/Denver', arrivalDate: '2027-01-12' };
const booking = { bookingId: 'SYNTH-1', recordLocator: 'ZZTEST', segments: [segment, { ...segment, flightNumber: '4321', date: '2027-01-15', origin: 'DEN', dest: 'STL', departureLocal: '16:10', arrivalLocal: '19:30', originTimeZone: undefined, destTimeZone: undefined, arrivalDate: undefined }] };
const scores = { results: [{ flight: 'WN 1234 STL-DEN', score: { status: 'SCORED', liveStatusUsed: true, targets: { material_60: { probability: 0.41, reasons: ['Earlier flights are late'] } } } }],
  notScorable: [{ flight: 'WN 4321 DEN-STL', reason: 'booking lacks originTimeZone' }], connections: [] };
const at = h => NOW + h * 3_600_000;
const boards = { STL: [{ pulledAt: NOW - 60_000, legs: [{ key: 'UA5|STL|2027-01-12', flight: 'UA5', marketing: 'UA', digits: '5', origin: 'STL', dest: 'DEN', originTz: 'America/Chicago', destTz: 'America/Denver', schedDep: at(6), schedArr: at(8), status: 'Expected', seenAt: NOW - 60_000 }] }] };

test('joins score, review order and saved-board options', () => {
  const c = advisorCase({ booking, scores, boards, lines: { watch: 0.3, act: 0.5 }, now: NOW });
  assert.equal(c.legs[0].level, 'watch'); assert.equal(c.legs[0].rebooking.options[0].flight, 'UA5');
  assert.equal(c.legs[0].rebooking.priceVerified, false);
  assert.equal(c.legs[1].scored, false); assert.equal(c.legs[1].level, null);
  assert.deepEqual(c.reviewOrder, [1, 0]);   // the leg nobody could score comes first
});
test('without chosen alert lines there is no level and no event', () => {
  const c = advisorCase({ booking, scores, now: NOW });
  assert.equal(c.legs[0].level, null); assert.deepEqual(caseEvents(booking, c, { agencyId: 'travelplex' }), []);
});
test('webhook events carry no score and read as research only', () => {
  const c = advisorCase({ booking, scores, lines: { watch: 0.3, act: 0.4 }, now: NOW });
  const events = caseEvents(booking, c, { agencyId: 'travelplex' });
  assert.equal(events.length, 1); assert.ok(!JSON.stringify(events).includes('0.41'));
  assert.match(crmActivity(events[0]).body, /Research-only/);
});
test('the page escapes input and says it is a preview', () => {
  const page = casePage(advisorCase({ booking, scores: { ...scores, notScorable: [{ flight: 'WN 4321 DEN-STL', reason: '<script>' }] }, now: NOW }));
  assert.ok(!page.includes('<script>')); assert.match(page, /Not a validated live prediction/);
});
