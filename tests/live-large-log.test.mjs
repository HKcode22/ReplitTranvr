// Dec 28: hub pairs hold 150,000+ outcome-log rows over 63 days; building inputs must not spread them into
// a function call (Math.max(...rows) overflowed the call stack on folder -15).
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildInput } from '../server/live/inputs.mjs';

const M = 60_000, H = 3_600_000, T = Date.parse('2026-12-22T16:10:00Z');
const target = { key: 'WN1234|STL|2026-12-22', flight: 'WN1234', carrier: 'WN', origin: 'STL', dest: 'DEN', originTz: 'UTC', destTz: 'UTC',
  schedDep: T + 110 * M, schedArr: T + 5 * H, seenAt: T, distanceMiles: 300 };

test('inputs build from a 300,000-row outcome log without overflowing the stack', () => {
  const log = [];
  for (let i = 0; i < 300_000; i++) {
    const d = target.schedDep - (1 + (i % 60)) * 24 * H - (i % 900) * M;
    log.push({ key: 'L' + i, flight: 'XX' + i, carrier: 'WN', origin: i % 2 ? 'STL' : 'MDW', dest: i % 2 ? 'MDW' : 'STL', originTz: 'UTC', destTz: 'UTC',
      schedDep: d, schedArr: d + 2 * H, actDep: d + 10 * M, actArr: d + 2 * H + 5 * M, seenAt: d + 3 * H, cancelled: false, taxiOutMin: 15 });
  }
  const r = buildInput({ T, target, network: [], covered: () => true, log });
  assert.equal(r.sourceTimes.ownOutcomeLog.fetchedAt, Math.max(...log.slice(0, 1000).map(l => l.seenAt)));
});
