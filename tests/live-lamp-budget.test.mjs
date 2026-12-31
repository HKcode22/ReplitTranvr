// Dec 31: LAMP fetches share one time budget per cycle and back off after a failure.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { boundedLampRuns } from '../server/live/feed.mjs';
import { lampRunFor } from '../server/live/lamp.mjs';

const T = Date.parse('2026-12-22T12:10:00Z');
const runtime = lampRunFor(T);
const iemTime = ms => new Date(ms).toISOString().slice(0, 16).replace('T', ' ');
const row = { runtime_utc: iemTime(runtime), ftime_utc: iemTime(runtime + 3 * 3600e3), cig: 50, vis: 6, wsp: 10 };
const ok = { ok: true, json: async () => ({ data: [row] }) };

test('a hung server costs at most the budget, and the airport is not asked again for 15 min', async () => {
  let calls = 0;
  const hang = (url, { signal }) => { calls++; return new Promise((_, rej) => signal.addEventListener('abort', () => rej(Error('aborted')))); };
  const failedAt = new Map(); const t0 = Date.now();
  const out = await boundedLampRuns(['ORD', 'ATL'], T, { fetch: hang, budgetMs: 300, failedAt });
  assert.ok(Date.now() - t0 < 2000);
  assert.deepEqual(out, {});
  assert.equal(failedAt.size, 2);
  const again = await boundedLampRuns(['ORD', 'ATL'], T, { fetch: hang, budgetMs: 300, failedAt });
  assert.deepEqual(again, {}); assert.equal(calls, 2);
});

test('a working server fills every airport in parallel', async () => {
  let live = 0, peak = 0;
  const f = async () => { live++; peak = Math.max(peak, live); await new Promise(r => setTimeout(r, 20)); live--; return ok; };
  const apts = ['ATL', 'ORD', 'DFW', 'DEN', 'LAX', 'JFK', 'SEA', 'MIA'];
  const out = await boundedLampRuns(apts, T, { fetch: f, receivedAt: () => T - 60_000 });
  assert.deepEqual(Object.keys(out).sort(), [...apts].sort());
  assert.ok(peak > 1 && peak <= 4);
});

test('the feed fetches LAMP through the bounded path', () => {
  const src = readFileSync(new URL('../server/live/feed.mjs', import.meta.url), 'utf8');
  assert.match(src, /lampRuns = await boundedLampRuns\(LAMP_AIRPORTS, T/);
});
