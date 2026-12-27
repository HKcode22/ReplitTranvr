import test from 'node:test';
import assert from 'node:assert/strict';
import {advisorRebookingOptions} from '../server/booking/advisor-options.mjs';
const segment={carrier:'AA',flightNumber:'100',date:'2026-12-28',origin:'STL',dest:'ORD',departureLocal:'07:00',arrivalLocal:'08:00'};
test('actual rules result joins exact advisor-entered options, never claims live inventory',()=>{
 const res={options:[{optionId:'O1',headline:'Verify',policyFlags:[],agentChecks:['Verify GDS']},{optionId:'foreign',headline:'bad',policyFlags:[],agentChecks:[]}]};
 const out=advisorRebookingOptions(res,[{segments:[segment],priceUsd:155,seatsAvailable:2}]);
 assert.equal(out.length,1);assert.deepEqual(out[0].segments,[segment]);assert.equal(out[0].enteredPriceUsd,155);
 assert.equal(out[0].inventoryVerified,false);assert.equal(out[0].actionAuthorized,false);assert.equal(out[0].bookable,false);
 assert.deepEqual(advisorRebookingOptions(res,[{id:'O1',segments:[segment]},{id:'O1',segments:[segment]}]),[]);
});
