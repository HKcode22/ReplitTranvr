import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { outcomeLagDays } from '../server/live/inputs.mjs';
import { finalPullAfter } from '../server/live/national.mjs';

// Dec 30: 20 of the 89 Dec 30 flights have their 6 h point between local midnight and 10:00 UTC, before
// Dec 29's national record is final (02:00 Pacific). The availability rule uses the day before there.
const target = { originTz: 'America/New_York', schedDep: Date.parse('2026-12-30T12:40:00Z') };
const finalAt = d => finalPullAfter(d, 'America/Los_Angeles', 120);

test('off: same local date means yesterday (as before)', () => {
  assert.equal(outcomeLagDays(target, Date.parse('2026-12-30T06:40:00Z')), 1);
  assert.equal(outcomeLagDays(target, Date.parse('2026-12-30T04:40:00Z')), 2);
});

test('on: before yesterday is final everywhere, the day before', () => {
  assert.equal(finalAt('2026-12-29'), Date.parse('2026-12-30T10:00:00Z'));
  assert.equal(outcomeLagDays(target, Date.parse('2026-12-30T06:40:00Z'), finalAt), 2);
  assert.equal(outcomeLagDays(target, Date.parse('2026-12-30T09:59:00Z'), finalAt), 2);
});

test('on: once final, yesterday; before local midnight unchanged', () => {
  assert.equal(outcomeLagDays(target, Date.parse('2026-12-30T10:00:00Z'), finalAt), 1);
  assert.equal(outcomeLagDays(target, Date.parse('2026-12-30T04:40:00Z'), finalAt), 2);
});

test('feed passes the rule only behind LIVE_LAG_RULE=availability', () => {
  const src = readFileSync(new URL('../server/live/feed.mjs', import.meta.url), 'utf8');
  assert.match(src, /lagRule: env\.LIVE_LAG_RULE === 'availability' \? 'availability' : 'localdate'/);
  assert.match(src, /lagFinalAt: cfg\.lagRule === 'availability' \?/);
  const inp = readFileSync(new URL('../server/live/inputs.mjs', import.meta.url), 'utf8');
  assert.match(inp, /if \(!yLegs\?\.length \|\| lagDays\(target, T\) !== 1\) return none;/); // plane's evening before keeps its own rule
});
