import test from 'node:test';
import assert from 'node:assert/strict';
import {nextPilotCycleTick} from '../server/live/cycle-schedule.mjs';
const T=1800000000000,I=900000;
test('processing time does not add to fixed cadence',()=>{
  assert.deepEqual(nextPilotCycleTick(T,T+5*60000,I),{nextAt:T+I,delayMs:600000,skippedTicks:0});
  assert.deepEqual(nextPilotCycleTick(T,T+I,I),{nextAt:T+I,delayMs:0,skippedTicks:0});
});
test('overrun skips elapsed slots without catch-up paid bursts',()=>{
  assert.deepEqual(nextPilotCycleTick(T,T+I+1,I),{nextAt:T+2*I,delayMs:I-1,skippedTicks:1});
  assert.deepEqual(nextPilotCycleTick(T,T+4*I+1,I),{nextAt:T+5*I,delayMs:I-1,skippedTicks:4});
});
test('reversed clock, invalid cadence, and overflow refuse',()=>{
  for(const args of [[T,T-1,I],[T,T,0],[T,T,899999],[T,T,86400001],[T,T,NaN],[Number.MAX_SAFE_INTEGER,Number.MAX_SAFE_INTEGER,I]])
    assert.throws(()=>nextPilotCycleTick(...args),/PILOT_CYCLE_CLOCK_OR_INTERVAL_REFUSED/);
});
