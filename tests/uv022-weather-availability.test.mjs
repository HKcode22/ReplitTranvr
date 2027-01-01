import test from 'node:test';
import assert from 'node:assert/strict';
import {destinationWeatherAvailable as available,destinationWeatherCompletion as completion,DESTINATION_WEATHER_FRESH_MS as fresh} from '../server/collection/weather-availability.mjs';
const anchor=Date.parse('2027-01-01T07:00:00Z');
for(const [name,report,expected] of [
 ['available before cutoff',{at:anchor-1000},true],['exact cutoff',{at:anchor},true],['after cutoff',{at:anchor+1},false],['stale',{at:anchor-fresh-1},false],['freshness boundary',{at:anchor-fresh},true],['missing',null,false],['invalid',{at:NaN},false],['string',{at:String(anchor)},false]])test(name,()=>assert.equal(available(report,anchor),expected));
test('request started before cutoff but completed after cutoff',()=>{const at=completion(anchor-1000,anchor+1000);assert.equal(at,anchor+1000);assert.equal(available({at},anchor),false)});
test('clock reversal and invalid completion rejected',()=>{assert.equal(completion(anchor,anchor-1),null);assert.equal(completion(anchor,NaN),null);assert.equal(completion(NaN,anchor),null)});
test('nonfinite cutoff refused',()=>assert.equal(available({at:anchor},NaN),false));
