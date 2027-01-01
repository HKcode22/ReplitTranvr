import test from 'node:test';
import assert from 'node:assert/strict';
import { parseDotLines, thresholdsFor, levelOf, THRESHOLDS } from '../server/live/alerts.mjs';
import { verdict } from '../scripts/live-explain.mjs';

test('dot lines are off unless set, and parse horizon:watch/act', () => {
  assert.equal(parseDotLines(''), null);
  assert.equal(parseDotLines(undefined), null);
  assert.deepEqual(parseDotLines('24:0.35/0.5,6:.5/.7'), { 24: { watch: 0.35, act: 0.5 }, 6: { watch: 0.5, act: 0.7 } });
  assert.throws(() => parseDotLines('24:0.6/0.4'));
  assert.throws(() => parseDotLines('12:0.3/0.5'));
  assert.throws(() => parseDotLines('24:abc'));
});

test('per-horizon lines change only the dot head at that horizon', () => {
  const lines = parseDotLines('24:0.35/0.5');
  assert.equal(thresholdsFor(2, lines), THRESHOLDS);
  assert.equal(thresholdsFor(24, null), THRESHOLDS);
  const t = thresholdsFor(24, lines);
  assert.equal(t.watch.dot, 0.35); assert.equal(t.act.dot, 0.5);
  assert.equal(t.watch.material, THRESHOLDS.watch.material); assert.equal(t.act.cancel, THRESHOLDS.act.cancel);
  const s = { dot: 0.4, material: 0.05, cancel: 0.01 };
  assert.equal(levelOf(s), 'normal');
  assert.equal(levelOf(s, t), 'watch');
  assert.equal(levelOf({ ...s, dot: 0.55 }, t), 'act');
});

test('thresholdsFor reads LIVE_ALERT_DOT_LINES by default', () => {
  const prev = process.env.LIVE_ALERT_DOT_LINES;
  try {
    delete process.env.LIVE_ALERT_DOT_LINES;
    assert.equal(thresholdsFor(24), THRESHOLDS);
    process.env.LIVE_ALERT_DOT_LINES = '24:0.35/0.5';
    assert.equal(thresholdsFor(24).watch.dot, 0.35);
  } finally { if (prev === undefined) delete process.env.LIVE_ALERT_DOT_LINES; else process.env.LIVE_ALERT_DOT_LINES = prev; }
});

test('live-explain reads 60+ min late from arrival when material is unknown', () => {
  const o = { dot: 1, cancel: 0, material: null, depDelayMin: 30, arrDelayMin: 221 };
  assert.deepEqual(verdict('normal', o), { kind: 'missed', event: '60+ min late at arrival' });
  assert.equal(verdict('watch', o).kind, 'flagged (watch)');
  assert.equal(verdict('normal', { ...o, arrDelayMin: 40 }).kind, 'minor delay, not flagged');
  assert.equal(verdict('act', { dot: 1, cancel: 1, material: 1 }).event, 'cancelled');
});
