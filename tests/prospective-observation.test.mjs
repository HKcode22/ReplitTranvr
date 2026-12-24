import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,mkdtempSync,lstatSync,rmSync,symlinkSync,writeFileSync,chmodSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {prospectiveObservation,appendProspectiveObservation} from '../server/ml/prospective-observation.mjs';
const input=(departure='2026-12-20T06:00:00Z')=>({
 schema:'travnr-pilot-schedule-capture-v1',sourceKind:'SYNTHETIC_EXAMPLE',
 flight:{operatingCarrier:'ZZ',flightNumber:'9999',origin:'STL',dest:'BOS',scheduledDepartureUtc:departure}});
test('capture windows use actual observation clock and do not manufacture T-minus qualification',()=>{
 const clock=new Date('2026-12-20T00:00:00Z');
 const r=prospectiveObservation(input(),clock);
 assert.deepEqual(r.horizonWindowCandidates,['T_MINUS_6']);
 assert.equal(r.observedAtUtc,clock.toISOString());
 assert.equal(r.qualifiedTMinusForecast,false);
 assert.equal(r.sourceReceiptProven,false);
 assert.equal(r.sourceIssueProven,false);
 assert.equal(r.labelAvailable,false);
 assert.equal(r.modelInferencePerformed,false);
 assert.equal(r.customerReady,false);
});
test('T-24 and T-90 windows are independent candidate windows, not final model labels',()=>{
 const flight=input('2026-12-21T06:00:00Z');
 assert.deepEqual(prospectiveObservation(flight,new Date('2026-12-20T06:00:00Z')).horizonWindowCandidates,['T_MINUS_24']);
 assert.deepEqual(prospectiveObservation(flight,new Date('2026-12-21T04:30:00Z')).horizonWindowCandidates,['T_MINUS_90']);
 assert.deepEqual(prospectiveObservation(flight,new Date('2026-12-21T04:00:00Z')).horizonWindowCandidates,['T_MINUS_2']);
 assert.deepEqual(prospectiveObservation(flight,new Date('2026-12-20T12:00:00Z')).horizonWindowCandidates,[]);
});
test('reject PII, booking locators, false source receipt, bad dates and post-departure capture',()=>{
 const clock=new Date('2026-12-20T00:00:00Z');
 for(const extra of [{passengerName:'Not Allowed'},{pnr:'FAKE'},{sourceIssuedUtc:'2026-12-19T23:00:00Z'},{receivedUtc:'2026-12-19T23:01:00Z'}]){
  assert.throws(()=>prospectiveObservation({...input(),...extra},clock),/unsupported fields/);
 }
 assert.throws(()=>prospectiveObservation({...input(),flight:{...input().flight,tailNumber:'N123XX'}},clock),/unsupported fields/);
 assert.throws(()=>prospectiveObservation(input('2026-12-19T23:00:00Z'),clock),/future/);
 assert.throws(()=>prospectiveObservation(input('2026-13-20T06:00:00Z'),clock),/invalid UTC/);
 assert.throws(()=>prospectiveObservation(input('2027-03-20T06:00:00Z'),clock),/31 days/);
});
test('prospective local journal is append-only, private, and refuses symlink',()=>{
 const dir=mkdtempSync(join(tmpdir(),'pilot-prospective-')),file=join(dir,'private','observations.jsonl');
 try{
  const r=prospectiveObservation(input(),new Date('2026-12-20T00:00:00Z'));
  appendProspectiveObservation(r,{file});appendProspectiveObservation(r,{file});
  const bytes=readFileSync(file,'utf8'),rows=bytes.trim().split('\n').map(JSON.parse);
  assert.equal(rows.length,2);assert.equal(lstatSync(file).mode & 0o777,0o600);
  assert.ok(!bytes.includes('@'));assert.ok(!bytes.includes('pnr'));assert.ok(!bytes.includes('tailNumber'));
  const target=join(dir,'target');writeFileSync(target,'must not overwrite');
  const link=join(dir,'private','symlink');symlinkSync(target,link);
  assert.throws(()=>appendProspectiveObservation(r,{file:link}),/symlink/);
  assert.equal(readFileSync(target,'utf8'),'must not overwrite');
 }finally{rmSync(dir,{recursive:true,force:true})}
});

test('direct writer refuses unverified, forged or PII-bearing envelopes without creating journal',()=>{
 const dir=mkdtempSync(join(tmpdir(),'pilot-write-guard-'));
 const file=join(dir,'private','events.jsonl');
 try{
  const good=prospectiveObservation(input(),new Date('2026-12-20T00:00:00Z'));
  const bad=[
   {...good,flight:{...good.flight,passengerName:'PRIVATE'}},
   {...good,sourceReceiptProven:true},
   {...good,horizonWindowCandidates:['T_MINUS_24']},
   {...good,observedAtUtc:'2026-12-19T00:00:00.000Z'},
   {...good,bookingCode:'SECRET'}
  ];
  for(const item of bad){
   assert.throws(()=>appendProspectiveObservation(item,{file}));
   assert.throws(()=>readFileSync(file,'utf8'),{code:'ENOENT'});
  }
  appendProspectiveObservation(good,{file});
  const stored=JSON.parse(readFileSync(file,'utf8').trim());
  assert.deepEqual(stored,good);
 }finally{rmSync(dir,{recursive:true,force:true})}
});

test('wrong envelope schema and a preexisting permissive journal fail closed',()=>{
 const dir=mkdtempSync(join(tmpdir(),'pilot-journal-modes-')),file=join(dir,'log.jsonl');
 try{
  const good=prospectiveObservation(input(),new Date('2026-12-20T00:00:00Z'));
  assert.throws(()=>appendProspectiveObservation({...good,schema:'old-or-forged'}, {file}),/schema/);
  assert.throws(()=>readFileSync(file,'utf8'),{code:'ENOENT'});
  writeFileSync(file,'existing\n',{mode:0o600});
  chmodSync(file,0o644);
  assert.throws(()=>appendProspectiveObservation(good,{file}),/non-private/);
  assert.equal(readFileSync(file,'utf8'),'existing\n');
  chmodSync(file,0o600);
  appendProspectiveObservation(good,{file});
  assert.equal(readFileSync(file,'utf8').trim().split('\n').length,2);
 }finally{rmSync(dir,{recursive:true,force:true})}
});

test('two-hour as-captured window obeys 120m +/-15m and never asserts a source-issued forecast',()=>{
 const flight=input('2026-12-20T06:00:00Z');
 const at=minutes=>new Date(Date.parse('2026-12-20T06:00:00Z')-minutes*60000);
 // At EXACTLY 105 minutes, the closed +/-15m windows touch: both
 // 120m and 90m are merely candidate labels, not interchangeable forecasts.
 for(const minutes of [105,120,135]){
  const r=prospectiveObservation(flight,at(minutes));
  assert.deepEqual(r.horizonWindowCandidates,
   minutes===105?['T_MINUS_2','T_MINUS_90']:['T_MINUS_2']);
  assert.equal(r.qualifiedTMinusForecast,false);
  assert.equal(r.sourceIssueProven,false);
  assert.equal(r.sourceReceiptProven,false);
 }
 // At 104.9 minutes T-minus-2 is outside its 105-minute lower
 // bound, but the independent T-minus-90 window still includes it.
 assert.deepEqual(prospectiveObservation(flight,at(104.9)).horizonWindowCandidates,
  ['T_MINUS_90']);
 assert.deepEqual(prospectiveObservation(flight,at(135.1)).horizonWindowCandidates,[]);
});


test('manual schedule identity requires scalar strings, not coerced arrays or numeric values',()=>{
 const clock=new Date('2026-12-20T00:00:00Z');
 for(const extra of [{operatingCarrier:['AA']},{flightNumber:123},{flightNumber:['123']},
  {origin:['STL']},{dest:['BOS']},{flightNumber:'0000'}])
  assert.throws(()=>prospectiveObservation({...input(),flight:{...input().flight,...extra}},clock),/Invalid anonymous/);
 assert.equal(prospectiveObservation({...input(),flight:{...input().flight,flightNumber:'0123'}},clock).flight.flightNumber,'0123');
});
