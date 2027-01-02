// Audit finding M-A: a mistyped alert-line setting used to stop every alert.
import test from 'node:test';
import assert from 'node:assert/strict';
import { thresholdsFor, parseDotLines, THRESHOLDS } from '../server/live/alerts.mjs';

test('a mistyped setting falls back to the shared lines; a valid one still applies', t => {
  const before = process.env.LIVE_ALERT_DOT_LINES;
  t.after(() => { if (before === undefined) delete process.env.LIVE_ALERT_DOT_LINES; else process.env.LIVE_ALERT_DOT_LINES = before; });
  const warnings = [], real = console.error; console.error = m => warnings.push(m); t.after(() => { console.error = real; });
  process.env.LIVE_ALERT_DOT_LINES = '24:0.5/0.35';
  assert.deepEqual(thresholdsFor(24), THRESHOLDS);
  assert.deepEqual(thresholdsFor(24), THRESHOLDS);
  assert.equal(warnings.length, 1);
  assert.throws(() => parseDotLines('24:0.5/0.35'));   // an explicit check still reports it
  process.env.LIVE_ALERT_DOT_LINES = '24:0.35/0.5';
  assert.equal(thresholdsFor(24).watch.dot, 0.35);
});
