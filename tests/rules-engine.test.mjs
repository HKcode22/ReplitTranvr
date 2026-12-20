import test from 'node:test';
import assert from 'node:assert/strict';
import {spawn,execFileSync} from 'node:child_process';
import {once} from 'node:events';
import {mkdtempSync,rmSync,readFileSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {rulesCheck,ENGINE_VERSION,loadBundledRuleSet,validateRuleSet} from '../server/booking/rules-engine.mjs';
import {importEmail,readTrips} from '../server/booking/store.mjs';
import {publicResult} from '../server/booking/rules-routes.mjs';

const example=JSON.parse(readFileSync(new URL('../examples/rules-check-synthetic.json',import.meta.url),'utf8'));

test('rules engine bundle loads with valid, sourced rule data',()=>{
 assert.match(ENGINE_VERSION,/^\d+\.\d+\.\d+$/);
 assert.deepEqual(validateRuleSet(loadBundledRuleSet()),[]);
});

test('synthetic check: verified (expired) Delta waiver covers the same-cabin option; other options are priced, never covered',()=>{
 const out=rulesCheck(example.trip,example.check,example.asOf);
 assert.ok(out.ok);
 assert.equal(out.status,'ADVISOR_ONLY_AGENT_VERIFIES');
 const by=Object.fromEntries(out.result.options.map(o=>[o.optionId,o]));
 assert.equal(by['SAME-AIRLINE'].verdict,'covered_by_waiver');
 assert.equal(by['FIRST-CLASS'].verdict,'allowed_needs_approval');
 assert.equal(by['OTHER-AIRLINE'].verdict,'allowed_with_fee');
});

test('private browser cannot present a historical waiver match as verified coverage',()=>{
 const out=rulesCheck(example.trip,example.check,example.asOf);
 assert.ok(out.ok);
 const shown=publicResult(out.result);
 const match=shown.options.find(o=>o.optionId==='SAME-AIRLINE');
 assert.ok(shown.options.every(o=>o.verdict==='agent_must_verify'));
 assert.ok(shown.options.every(o=>o.pnrNotes.length===0));
 assert.equal(match.verdict,'agent_must_verify');
 assert.equal(match.money.costToCompanyUsd,null);
 assert.equal(match.whoPays,'unknown');
 assert.deepEqual(match.pnrNotes,[]);
 assert.deepEqual(shown.matchedWaiverIds,[]);
 assert.ok(match.rulesApplied.every(rule=>!rule.applies));
 assert.match(match.headline,/unverified for this imported trip/);
 assert.equal(shown.federal.refundRight,'agent_must_verify');
 assert.equal(shown.handoff.route,'unknown');
 assert.equal(shown.tasks.length,1);
});

test('check refuses names, PNRs, ticket numbers and other extra fields',()=>{
 for(const bad of [{...example.check,travelerName:'Pat'},{...example.check,pnr:'ABC123'},{...example.check,ticket:{...example.check.ticket,ticketNumber:'0062100000001'}}]){
  const out=rulesCheck(example.trip,bad,example.asOf);
  assert.equal(out.ok,false);
 }
});

test('offline CLI prints the advisor-only answer and writes nothing',()=>{
 const text=execFileSync(process.execPath,['scripts/rules-check.mjs','examples/rules-check-synthetic.json'],{encoding:'utf8'});
 assert.match(text,/ADVISOR_ONLY_AGENT_VERIFIES/);
 assert.match(text,/SAME-AIRLINE: covered_by_waiver/);
});

test('private rules check needs operator auth and same origin; answers for an imported trip; stores nothing',async()=>{
 const token='O'.repeat(45),key='K'.repeat(64);
 const root=mkdtempSync(join(tmpdir(),'travnr-rules-'));
 const path=join(root,'index.json');
 importEmail(readFileSync(new URL('../examples/itinerary-synthetic.eml',import.meta.url)),{path,secret:key});
 const before=readFileSync(path,'utf8');
 const trip=readTrips(path)[0];
 const port=21000+Math.floor(Math.random()*10000);
 const env={...process.env,PILOT_BOOKING_INDEX:path,PILOT_BOOKING_TOKEN:token,BOOKING_IMPORT_KEY:key,PILOT_BOOKING_PORT:String(port)};
 const child=spawn(process.execPath,['server/booking-server.mjs'],{cwd:process.cwd(),env,stdio:['ignore','pipe','pipe']});
 try{
  await Promise.race([once(child.stdout,'data'),once(child,'exit').then(()=>{throw Error('Private dashboard failed to start')})]);
  const base='http://127.0.0.1:'+port,auth={Authorization:'Basic '+Buffer.from('operator:'+token).toString('base64')};
  assert.equal((await fetch(base+'/rules')).status,401);
  const page=await fetch(base+'/rules',{headers:auth});assert.equal(page.status,200);assert.match(await page.text(),/How Travnr decides/);
  assert.equal((await fetch(base+'/rules-check',{headers:auth})).status,200);
  assert.equal((await fetch(base+'/rules-check.js',{headers:auth})).status,200);
  const check={affectedFlight:0,disruption:{kind:'cancellation',status:'confirmed',cause:'weather'},
   ticket:{validatingCarrier:'AA',ticketStock:'001',issueDate:'2026-12-01',fareBrand:'Main Cabin',cabin:'economy',ticketType:'published',totalPaidUsd:300},
   client:'washu',agency:'travelplex',
   options:[{priceUsd:350,segments:[{carrier:'AA',flightNumber:'2210',date:'2026-12-21',origin:'STL',dest:'BOS',departureLocal:'12:15',arrivalLocal:'16:20'}]}]};
  const h={...auth,'Content-Type':'application/json','X-Travnr-Local':'1',Origin:base};
  const body=JSON.stringify({tripId:trip.id,check});
  assert.equal((await fetch(base+'/api/private-rules-check',{method:'POST',headers:{'Content-Type':'application/json','X-Travnr-Local':'1',Origin:base},body})).status,401);
  assert.equal((await fetch(base+'/api/private-rules-check',{method:'POST',headers:{...h,Origin:'https://evil.example'},body})).status,403);
  assert.equal((await fetch(base+'/api/private-rules-check',{method:'POST',headers:h,body:JSON.stringify({tripId:trip.id,check:{...check,pnr:'ABC123'}})})).status,422);
  assert.equal((await fetch(base+'/api/private-rules-check',{method:'POST',headers:h,body:JSON.stringify({tripId:'f'.repeat(24),check})})).status,404);
  const res=await fetch(base+'/api/private-rules-check',{method:'POST',headers:h,body});
  assert.equal(res.status,200);
  const data=await res.json();
  assert.equal(data.status,'ADVISOR_ONLY_AGENT_VERIFIES');
  assert.equal(data.result.options.length,1);
  assert.equal(data.result.options[0].verdict,'agent_must_verify');
  assert.equal(data.result.options[0].money.costToCompanyUsd,null);
  assert.deepEqual(data.result.options[0].pnrNotes,[]);
  assert.equal(data.result.federal.refundRight,'agent_must_verify');
  assert.ok(!('log' in data.result));
  assert.ok(data.result.handoff);
  assert.equal(readFileSync(path,'utf8'),before,'the booking index is unchanged');
 }finally{child.kill();rmSync(root,{recursive:true,force:true});}
});
