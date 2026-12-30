import test from 'node:test';
import assert from 'node:assert/strict';
import { inputProvenance } from '../server/live/provenance.mjs';
import { buildInput } from '../server/live/inputs.mjs';

const T = Date.parse('2026-12-22T16:00:00Z');
const iso = n => new Date(n).toISOString();

test('E12 source fetch never fabricates original issuance/observation UTC', () => {
  const p=inputProvenance({
    flightHistory: {fetchedAt:T},
    faaAdvisories: {fetchedAt:T-30_000,latestSignedAt:null},
    weatherOrigin: {observedAt:T-3_600_000,forecastIssuedAt:T-2*3_600_000},
    targetFlight: {fetchedAt:T,dataTime:null},
    nwsOrigin: {fetchedAt:T-10_000}
  });
  assert.equal(p.flightHistory.fetchedAt,iso(T));
  assert.equal(p.flightHistory.dataTime,null);
  assert.equal(p.faaAdvisories.fetchedAt,iso(T-30_000));
  assert.equal(p.faaAdvisories.dataTime,null);
  assert.equal(p.weatherOrigin.fetchedAt,null,'observation is not receipt');
  assert.equal(p.weatherOrigin.dataTime,iso(T-3_600_000));
  assert.equal(p.weatherOrigin.forecastIssuedAt,iso(T-2*3_600_000));
  assert.equal(p.targetFlight.dataTime,null);
  assert.equal(p.nwsOrigin.fetchedAt,iso(T-10_000));
  assert.equal(p.nwsOrigin.dataTime,null);
});

test('E12 actual independent clocks remain distinguishable when all available',()=>{
  const p=inputProvenance({
    faaAdvisories:{fetchedAt:T,latestSignedAt:T-100_000},
    weatherDest:{fetchedAt:T,observedAt:T-3_600_000,forecastIssuedAt:T-2*3_600_000},
    aircraftModelCode:{fetchedAt:T,dataTime:T-2*86_400_000}
  },[{airport:'STL',date:'2026-12-22',half:0,pulledAt:T}]);
  assert.equal(p.faaAdvisories.dataTime,iso(T-100_000));
  assert.equal(p.faaAdvisories.fetchedAt,iso(T));
  assert.equal(p.weatherDest.fetchedAt,iso(T));
  assert.equal(p.weatherDest.dataTime,iso(T-3_600_000));
  assert.equal(p.aircraftModelCode.dataTime,iso(T-2*86_400_000));
  assert.equal(p.airportBoards.pulls[0].fetchedAt,iso(T));
});

test('E12 impossible, fractional and non-numeric timestamps yield unknown, not exceptions',()=>{
  const p=inputProvenance({
    targetFlight:{fetchedAt:8_640_000_000_000_001,dataTime:NaN},
    flightHistory:{fetchedAt:T+0.5,dataTime:'2026-12-22T16:00:00Z'},
    weatherOrigin:{observedAt:-1,forecastIssuedAt:Infinity}
  });
  assert.equal(p.targetFlight.fetchedAt,null);
  assert.equal(p.targetFlight.dataTime,null);
  assert.equal(p.flightHistory.fetchedAt,null);
  assert.equal(p.flightHistory.dataTime,null);
  assert.equal(p.weatherOrigin.dataTime,null);
  assert.equal(p.weatherOrigin.forecastIssuedAt,undefined);
});

test('E12 actual booking-target buildInput receipt does not invent airline schedule issuance',()=>{
  const target={key:'WN1|SEA|2026-12-22',carrier:'WN',flight:'WN1',
    origin:'SEA',dest:'SFO',schedDep:T+2*3_600_000,schedArr:T+3*3_600_000,seenAt:T};
  const built=buildInput({T,target,covered:()=>false,log:[]});
  assert.equal(built.sourceTimes.targetFlight.fetchedAt,T);
  assert.equal(built.sourceTimes.targetFlight.dataTime,null);
  const p=inputProvenance(built.sourceTimes);
  assert.equal(p.targetFlight.fetchedAt,iso(T));
  assert.equal(p.targetFlight.dataTime,null);
});
