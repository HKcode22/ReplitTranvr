import test from 'node:test';
import assert from 'node:assert/strict';
import {originalDesignatorStatus} from '../server/live/original-designator.mjs';
const map={AAL:'AA',ENY:'MQ',DAL:'DL'};
const row={number:'AA123',airline:{iata:'AA',icao:'AAL'}};
const check=(r,operator='AA')=>originalDesignatorStatus(r,'AA','123',operator,map);
test('plain and zero-padded same-carrier original designators',()=>{
 for(const number of ['AA123','AA 0123','0123'])assert.equal(check({...row,number}),'SAME_CARRIER_DESIGNATOR_CANDIDATE_ONLY');
});
test('suffix, different number and malformed numbers never collapse into candidate',()=>{
 for(const number of ['AA123A','123A','AA124','AA123/2','AA12345','00123','0000'])assert.equal(check({...row,number}),'UNSUPPORTED_OR_SUFFIXED_DESIGNATOR');
});
test('regional codeshare or conflicting marketing carrier remains unresolved',()=>{
 assert.equal(check({...row,callSign:'ENY999'},'MQ'),'OPERATING_NUMBER_UNRESOLVED');
 assert.equal(check({...row,airline:{iata:'DL',icao:'AAL'}}),'MARKETING_CARRIER_NOT_CORROBORATED');
});
test('unknown or contradictory carrier source is not affirmative identity',()=>{
 for(const r of [{...row,airline:{iata:'AA'}},{...row,callSign:'DAL123'},{...row,callSign:'ZZZ123'},{...row,airline:{iata:'AA',icao:'UNKNOWN'}}])assert.equal(check(r),'OPERATING_CARRIER_UNCORROBORATED');
});
