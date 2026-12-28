// Dec 28: regional flights named only by the selling airline take the operator their own past
// legs show; a 24 h target past the airport forecast's end reads the forecast as training did
// (switchable; off keeps the earlier rule).
import test from 'node:test';
import assert from 'node:assert/strict';
import { operatorFromHistory } from '../server/live/inputs.mjs';
import { tafAt } from '../server/live/weather.mjs';
import { settings } from '../server/live/feed.mjs';

const H = 3_600_000, DAY = 24 * H;
const T = Date.parse('2026-12-28T21:00:00Z');
const target = { carrier: 'UA', marketing: 'UA', digits: '6164', flight: 'UA6164', origin: 'ORD', dest: 'GRR',
  originTz: 'America/Chicago', schedDep: Date.parse('2026-12-29T21:00:00Z') };
const past = (days, carrier = 'OO', extra = {}) => ({ carrier, marketing: 'UA', digits: '6164', flight: `${carrier}6164`,
  origin: 'ORD', dest: 'GRR', schedDep: target.schedDep - days * DAY, seenAt: T - H, ...extra });

test('operator comes from at least three past legs that all agree', () => {
  assert.deepEqual(operatorFromHistory(target, [past(1), past(2), past(3)], T), { carrier: 'OO', legs: 3 });
  assert.equal(operatorFromHistory(target, [past(1), past(2)], T), null); // too few
  assert.equal(operatorFromHistory(target, [past(1), past(2), past(3, 'YX')], T), null); // disagree
  assert.equal(operatorFromHistory(target, [past(1, 'UA'), past(2, 'UA'), past(3, 'UA')], T), null); // mainline
});

test('operator check ignores other routes, other numbers, later receipts and old legs', () => {
  const legs = [past(1, 'OO', { dest: 'MKE' }), past(2, 'OO', { digits: '6165' }), past(3, 'OO', { seenAt: T + H }),
    past(40), past(5, 'OO', { identityConflict: true })];
  assert.equal(operatorFromHistory(target, legs, T), null);
});

test('a target that already names its operator is left alone', () => {
  assert.equal(operatorFromHistory({ ...target, carrier: 'OO', flight: 'OO6164' }, [past(1), past(2), past(3)], T), null);
});

const issue = T - 3 * H;
const taf = [{ issueTime: new Date(issue).toISOString(), fcsts: [
  { timeFrom: issue / 1000, timeTo: (issue + 10 * H) / 1000, fcstChange: null, visib: '6+', clouds: [] },
  { timeFrom: (issue + 10 * H) / 1000, timeTo: (issue + 24 * H) / 1000, fcstChange: 'FM', visib: '2', clouds: [] },
  { timeFrom: (issue + 20 * H) / 1000, timeTo: (issue + 24 * H) / 1000, fcstChange: 'TEMPO', visib: '1/2', wxString: 'TSRA', clouds: [] },
] }];

test('past the forecast end: unknown by default, last prevailing group with trainingTail', () => {
  const X = issue + 26 * H;
  assert.equal(tafAt(taf, T, X).known, false);
  const r = tafAt(taf, T, X, { trainingTail: true });
  assert.equal(r.known, true);
  assert.equal(r.cat, 'IFR');
  assert.equal(r.tts, 0); // a TEMPO overlay needs the target inside its window, as in training
  assert.equal(r.tifr, 0);
  assert.equal(r.pastForecastEnd, true);
});

test('inside the forecast, trainingTail changes nothing', () => {
  const X = issue + 21 * H;
  assert.deepEqual(tafAt(taf, T, X, { trainingTail: true }), tafAt(taf, T, X));
  assert.equal(tafAt(taf, T, X).tts, 1);
});

test('the setting is on unless LIVE_TAF_TRAINING_TAIL=0', () => {
  assert.equal(settings({}).tafTrainingTail, true);
  assert.equal(settings({ LIVE_TAF_TRAINING_TAIL: '0' }).tafTrainingTail, false);
});
