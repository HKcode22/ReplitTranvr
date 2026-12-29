// Dec 29: V3 inbound inputs that training leaves empty (build_inbound.py) are not gaps. Before, every
// flight with an inbound leg was incomplete at 2 h and 6 h, since z_in_depdelay or z_in_overdue is
// always empty, and z_in_o_dly_avg is empty whenever no delay program covers the time.
import test from 'node:test';
import assert from 'node:assert/strict';
import { v3InboundGaps } from '../server/live/inputs.mjs';

const faa = { z_in_o_gs: 0, z_in_o_gdp: 0, z_in_o_dly: 0, z_in_o_dly_avg: null, z_in_o_prog24: 0, z_in_o_plan: 0 };
const nws = { z_in_o_spc: 0, z_in_o_nws_svr: 0, z_in_o_nws_winter: 0, z_in_o_nws_trop: 0 };
const left = { z_in_turn: 614, z_in_left: 1, z_in_depdelay: 13, z_in_overdue: null, z_in_late_vs_turn: -601 };
const waiting = { z_in_turn: 50, z_in_left: 0, z_in_depdelay: null, z_in_overdue: 12, z_in_late_vs_turn: -38 };
const none = { z_in_turn: null, z_in_left: null, z_in_depdelay: null, z_in_overdue: null, z_in_late_vs_turn: null };
const unknownFaa = Object.fromEntries(Object.keys(faa).map(k => [k, null]));
const unknownNws = Object.fromEntries(Object.keys(nws).map(k => [k, null]));

test('an inbound that left or is waiting, with known origin sources, has no gaps', () => {
  assert.deepEqual(v3InboundGaps(left, faa, true, nws), []);
  assert.deepEqual(v3InboundGaps(waiting, faa, true, nws), []);
});

test('no inbound leg: training leaves every inbound input empty', () => {
  assert.deepEqual(v3InboundGaps(none, unknownFaa, false, unknownNws), []);
});

test('an inbound with unknown state or unknown origin sources is still a gap', () => {
  assert.deepEqual(v3InboundGaps({ ...left, z_in_left: null, z_in_depdelay: null, z_in_late_vs_turn: null }, faa, true, nws), ['V3 inbound state partially unknown']);
  assert.deepEqual(v3InboundGaps({ ...left, z_in_depdelay: null }, faa, true, nws), ['V3 inbound state partially unknown']);
  assert.deepEqual(v3InboundGaps(left, unknownFaa, false, unknownNws),
    ['V3 predecessor-origin FAA unknown', 'V3 predecessor-origin FAA plan posting times', 'V3 predecessor-origin NWS unknown']);
});

test('trainingNaN false restores the original check', () => {
  assert.deepEqual(v3InboundGaps(left, faa, true, nws, { trainingNaN: false }),
    ['V3 inbound state partially unknown', 'V3 predecessor-origin FAA unknown']);
});
