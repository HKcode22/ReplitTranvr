import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {loadPublicCsv} from '../server/ml/model.mjs';

// Synthetic schedules are deliberately NOT travel records or research labels.
const header='FlightDate,Reporting_Airline,Origin,Dest,CRSDepTime,Cancelled,DepDel15,Flight_Number_Reporting_Airline,DepDelay,Distance';
const make=(day,carrier,origin,dest,clock,n,cancel,delay15,delay='')=>
 [day,carrier,origin,dest,clock,cancel,delay15,n,delay,500].join(',');
const six=['STL','ORD','ATL','DEN','DFW','LAX'];
const config={hubs:six,maxDistinct:1000000};
// Source-free async tests use a private temporary source file.
test('origin census counts all scheduled originals and quarantines repeated flight identities',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'pilot-origin-'));
 try{
  const f=join(dir,'bts_2025_01.csv');
  writeFileSync(f,[header,
   make('2025-01-03','AA','STL','BOS',800,'101','0','0','0'),
   make('2025-01-03','AA','STL','BOS',800,'101','1','1',''),
   make('2025-01-03','AA','STL','BOS',900,'102','','',''),
   make('2025-01-03','AA','ATL','BOS',1100,'201','0','0','0'),
   make('2025-01-03','AA','SFO','BOS',1200,'203','0','0','0'),
   make('2025-01-03','AA','ORD','BOS',1300,'','','',''),
   make('2025-01-03','AA','STL','BOS',2499,'204','0','0','0'),
   make('2025-02-03','AA','ATL','BOS',1400,'301','0','0','0')
  ].join('\n')+'\n');
  const {rows,audit}=await loadPublicCsv([f],{
   selectionMode:'SCHEDULE_ONLY_ALL_OUTCOMES',sampleFraction:1,maxRows:1,
   originHubCensus:config,sealedOutcomeFrom:'2026-04-01'});
  const census=audit.originHubCensus;
  assert.equal(audit.scheduleIdentityEligible,5);
  assert.equal(audit.outcomeSelectionPerformed,false);
  assert.equal(census.eligibleOriginalHubRows,4);
  assert.equal(census.distinctOriginalHubIdentities,3);
  assert.equal(census.repeatedOriginalHubRows,1);
  assert.deepEqual(census.byHub.STL,
   {eligibleOriginalRows:3,distinctOriginalIdentities:2,repeatedOriginalRows:1});
  assert.deepEqual(census.byHub.ATL,
   {eligibleOriginalRows:1,distinctOriginalIdentities:1,repeatedOriginalRows:0});
  assert.equal(census.byHub.ORD.eligibleOriginalRows,0);
  assert.ok(rows.length<=1,'selected reservoir must stay independent');
  assert.equal(census.sourceAsOfReceiptVerified,false);
  assert.equal(census.allProviderSourcesCovered,false);
  assert.ok(!JSON.stringify(census).includes('2025-01-03|AA|101'),'private flight ID leaked into aggregate receipt');
  await assert.rejects(()=>loadPublicCsv([f],{
   selectionMode:'SCHEDULE_ONLY_ALL_OUTCOMES',sampleFraction:1,maxRows:1,
   originHubCensus:{hubs:six,maxDistinct:2}}),/identity bound exceeded/);
 }finally{rmSync(dir,{recursive:true,force:true});}
});
test('census refuses outcome-selected, duplicate/invalid hubs, unbounded exact sets before disk access',async()=>{
 for(const args of [
  {selectionMode:'COMPOSITE_LABELED',originHubCensus:config},
  {selectionMode:'SCHEDULE_ONLY_ALL_OUTCOMES',originHubCensus:{hubs:['STL','STL'],maxDistinct:100}},
  {selectionMode:'SCHEDULE_ONLY_ALL_OUTCOMES',originHubCensus:{hubs:six,maxDistinct:1000001}},
  {selectionMode:'SCHEDULE_ONLY_ALL_OUTCOMES',originHubCensus:{hubs:['not-an-airport'],maxDistinct:100}}
 ]){
  await assert.rejects(()=>loadPublicCsv(['/unavailable/no-provider-calls.csv'],
   {sampleFraction:1,maxRows:1,...args}),/Invalid bounded schedule-only origin census/);
 }
});
