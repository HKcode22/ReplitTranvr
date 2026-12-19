import test from 'node:test';
import assert from 'node:assert/strict';
import {richSchedule,classifySourceColumn,RICH_FIELDS} from '../server/ml/rich-features.mjs';
test('rich schedule preserves exact known inputs but never actual outcomes or tail',()=>{
 const r={CRSDepTime:'0615',CRSArrTime:'0925',CRSElapsedTime:'130',Distance:'1031',OriginAirportID:'12345',Flight_Number_Reporting_Airline:'0042'};
 const a=richSchedule(r);
 assert.equal(a.scheduled_departure_minute,375);assert.equal(a.scheduled_arrival_minute,565);assert.equal(a.scheduled_elapsed_minutes,130);
 assert.equal(a.reporting_service_number,'0042');assert.deepEqual(Object.keys(a),RICH_FIELDS);
 assert.deepEqual(a,richSchedule({...r,Tail_Number:'N999ZZ',DepDelay:55,ArrDelay:99,WeatherDelay:80,Cancelled:1,ActualElapsedTime:200}));
 assert.equal(richSchedule({CRSArrTime:'2400',Distance:'-1'}).scheduled_arrival_minute,null);
 assert.equal(richSchedule({Distance:'-1'}).distance_miles,null);
 assert.equal(classifySourceColumn('Tail_Number'),'OUTCOME_OR_HINDSIGHT_ONLY');
 assert.equal(classifySourceColumn('unrecognized_future_field'),'QUARANTINED_NOT_ALLOWLISTED');
});
