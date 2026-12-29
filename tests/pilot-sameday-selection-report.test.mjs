import test from 'node:test';
import assert from 'node:assert/strict';
import { summarizeSelectionLog } from '../scripts/pilot-sameday-selection-report.mjs';
const window=(airport='STL')=>({airport,normalizedBoardRecords:20,observedLeadEligible:10,
 modelSupported:8,modelUnsupported:2,registrationAvailable:3,registrationMissing:5,
 registrationShareAmongSupported:3/8,afterPickerCap:3,excludedByPickerCap:0,
 alreadyEnrolledOrAdded:1,availableForEnrollment:2,selected:1,notSelectedAvailable:1,
 denominator:'OBSERVED_NORMALIZED_BOARD_LEAD_ELIGIBLE_NOT_ALL_SCHEDULED',
 completeScheduleCensus:false,sourceReceiptQualificationVerified:false,feedIngestionVerified:false,
 independentOutcomeVerified:false,customerReady:false});
const line=(ws,stamp='2026-12-29T10:00:00.000Z',extra={})=>stamp+' same-day selection census: '+JSON.stringify({
 schema:'travnr-sameday-selection-census-v1',airportWindows:ws,selected:ws.reduce((n,w)=>n+w.selected,0),
 boardCalls:2,allScheduledCoverageVerified:false,...extra});
test('selection log summary weights counts by observed airport windows, not unique flights',()=>{
 const a=line([window()]),b=line([window('ORD'),window()],'2026-12-29T11:00:00.000Z');
 const r=summarizeSelectionLog(['unrelated private log',a,b,a]);
 assert.equal(r.records,2);assert.equal(r.duplicateLogLines,1);assert.equal(r.examinedAirportWindows,3);
 assert.equal(r.boardCalls,4);assert.equal(r.totals.observedLeadEligible,30);
 assert.equal(r.totals.registrationShareAmongSupported,9/24);
 assert.equal(r.byAirport[1].windows,2);assert.equal(r.customerReady,false);
 assert.equal(r.allScheduledCoverageVerified,false);
 assert.ok(!JSON.stringify(r).includes('unrelated private log'));
});
test('empty observation or no supported rows never implies zero coverage',()=>{
 const r=summarizeSelectionLog([]);
 assert.equal(r.totals.registrationShareAmongSupported,null);assert.equal(r.totals.selectedShareAmongLeadEligible,null);
 assert.deepEqual(r.byAirport,[]);
 const w={...window(),modelSupported:0,modelUnsupported:10,registrationAvailable:0,registrationMissing:0,
 registrationShareAmongSupported:null,afterPickerCap:0,alreadyEnrolledOrAdded:0,availableForEnrollment:0,
 selected:0,notSelectedAvailable:0};
 assert.equal(summarizeSelectionLog([line([w])]).totals.registrationShareAmongSupported,null);
});
test('selection log refuses inconsistent counts, flags, duplicate airport or conflicting timestamp',()=>{
 for(const rows of [[line([{...window(),registrationMissing:4}])],[line([{...window(),customerReady:true}])],
 [line([window(),window()])],[line([window()],undefined,{selected:0})],
 [line([window()]),line([window('ORD')])],['bad same-day selection census: {}']])
  assert.throws(()=>summarizeSelectionLog(rows),/REFUSED/);
});
test('selection summary never copies unrecognized values',()=>{
 const r=summarizeSelectionLog([line([{...window(),privateValue:'N123SECRET'}])]);
 assert.ok(!JSON.stringify(r).includes('N123SECRET'));
});
