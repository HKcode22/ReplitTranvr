import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync,writeFileSync,readFileSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {fileURLToPath} from 'node:url';
import {fsStore,writeJson} from '../server/live/store.mjs';
import {buildAlert} from '../server/live/alerts.mjs';

test('actual private advisor HTTP: exact itinerary context, ticket selection, rules output, and stale/unauthorized refusal',{timeout:20000},async()=>{
 const dir=mkdtempSync(join(tmpdir(),'travnr-advisor-http-'));
 const token='synthetic-test-token-not-a-secret-12345',dataDir=join(dir,'live'),index=join(dir,'index.json');
 const now=Date.now(),date=new Date(now+86400000).toISOString().slice(0,10);
 const meta={arrivalDateKnown:false,scheduleVersion:'EMAIL_AT_IMPORT_NOT_ORIGINAL_T_MINUS',status:'UNVERIFIED',source:'operator-file'};
 const trip={id:'a'.repeat(24),flightCount:2,format:'TRAVNR_CANONICAL_EMAIL_V1',status:'UNVERIFIED_SCHEDULE_ONLY',parseSource:'operator-file',
  flights:[{carrier:'AA',flightNumber:'100',date,origin:'STL',dest:'ORD',departureLocal:'07:00',arrivalLocal:'08:00',...meta},
  {carrier:'AA',flightNumber:'200',date,origin:'ORD',dest:'LAX',departureLocal:'10:00',arrivalLocal:'12:00',...meta}]};
 const original=JSON.stringify({schema:'travnr-private-trip-index-v1',trips:[trip]});
 writeFileSync(index,original,{mode:0o600});
 const alert=buildAlert({trip,flightIndex:0,leg:{key:'fictional',flight:'AA100',carrier:'AA',marketing:'AA',digits:'100',origin:'STL',dest:'ORD',
  schedDep:Date.parse(date+'T13:00:00Z'),status:'Scheduled'},
  score:{dot:.8,material:.6,cancel:.3,horizonHours:2,abstain:false},input:{origin:'STL',dest:'ORD',extra:{}},missing:[],scoredAt:now,frozen:[]});
 const store=fsStore(dataDir);await writeJson(store,'alerts/current.json',{[alert.id]:alert});
 const child=spawn(process.execPath,[fileURLToPath(new URL('../server/advisor-server.mjs',import.meta.url))],{
  env:{PATH:process.env.PATH??'',ADVISOR_TOKEN:token,ADVISOR_HOST:'127.0.0.1',ADVISOR_PORT:'0',LIVE_DATA_DIR:dataDir,LIVE_STORE:'fs',PILOT_BOOKING_INDEX:index},
  stdio:['ignore','pipe','pipe']});
 let output='',stderr='';
 child.stderr.on('data',b=>{stderr+=b.toString()});
 try{
  const port=await new Promise((resolve,reject)=>{
   const timer=setTimeout(()=>reject(Error('Advisor loopback startup timeout: '+stderr.slice(0,300))),8000);
   const done=(err,v)=>{clearTimeout(timer);err?reject(err):resolve(v)};
   child.once('error',err=>done(err));child.once('exit',c=>done(Error('Advisor exited '+c+': '+stderr.slice(0,300))));
   child.stdout.on('data',b=>{output+=b.toString();const m=output.match(/http:\/\/127\.0\.0\.1:(\d+)/);if(m)done(null,Number(m[1]))});
  });
  const root='http://127.0.0.1:'+port;
  const auth='Basic '+Buffer.from('advisor:'+token).toString('base64');
  const shown=(await (await fetch(root+'/api/alerts',{headers:{authorization:auth}})).json()).alerts.find(a=>a.id===alert.id);
  assert.match(shown.reviewRevision,/^[a-f0-9]{64}$/);
  const snapshot={alertId:alert.id,expectedScoredAt:alert.scoredAt,expectedScheduleBinding:alert.rulesCheck.scheduleBinding,expectedReviewRevision:shown.reviewRevision};
  const post=(url,body,headers={})=>fetch(root+url,{method:'POST',headers:{authorization:auth,'content-type':'application/json','x-travnr-local':'1',...headers},body:JSON.stringify(body)});
  assert.equal((await fetch(root+'/api/alerts')).status,401);
  assert.equal((await post('/api/review-context',snapshot,{authorization:'Basic invalid'})).status,401);
  assert.equal((await post('/api/review-context',{...snapshot,expectedScoredAt:now-1})).status,409);
  assert.equal((await post('/api/review-context',{...snapshot,ticket:{}})).status,400);
  const rawPost=(url,body)=>fetch(root+url,{method:'POST',headers:{authorization:auth,'content-type':'application/json','x-travnr-local':'1'},body});
  const duplicateSnapshot=JSON.stringify(snapshot).replace(/^\{/,'{"alertId":"private-marker",');
  const duplicateResponse=await rawPost('/api/review-context',duplicateSnapshot);
  assert.equal(duplicateResponse.status,400);
  assert.doesNotMatch(await duplicateResponse.text(),/private-marker/);
  const ctx=await post('/api/review-context',snapshot);assert.equal(ctx.status,200);
  const j=await ctx.json();assert.equal(j.ticketMembershipVerified,false);assert.equal(j.bookingActionAuthorized,false);
  assert.deepEqual(j.segments.map(x=>x.index),[0,1]);assert.equal(j.segments[1].origin,'ORD');
  assert.ok(!JSON.stringify(j).includes('parseSource'));
  const body={...snapshot,ticket:{validatingCarrier:'AA',issueDate:date,cabin:'economy',ticketType:'unknown',merchantOfRecord:'unknown'},options:[]};
  assert.equal((await post('/api/rules-check',{...body,sameTicketFlights:[1]})).status,422);
  assert.equal((await post('/api/rules-check',{...body,sameTicketFlights:[0,0]})).status,422);
  const duplicateTicket=JSON.stringify(body).replace('"cabin":"economy"','"cabin":"private-marker","\\u0063abin":"economy"');
  const refused=await rawPost('/api/rules-check',duplicateTicket);
  assert.equal(refused.status,400);
  assert.doesNotMatch(await refused.text(),/private-marker/);
  assert.equal(readFileSync(index,'utf8'),original);
  const checked=await post('/api/rules-check',{...body,sameTicketFlights:[0,1]});
  const result=await checked.json();assert.equal(checked.status,200,JSON.stringify(result));
  assert.deepEqual(result.sameTicketFlights,[0,1]);assert.equal(result.ticketMembershipVerified,false);assert.equal(result.bookingActionAuthorized,false);
  assert.equal(result.inventoryVerified,false);assert.equal(readFileSync(index,'utf8'),original);
  assert.equal(result.reviewSnapshot.reviewRevision,shown.reviewRevision);
  const noRevision={...snapshot};delete noRevision.expectedReviewRevision;
  assert.equal((await post('/api/review-context',noRevision)).status,409);
  // Correct the displayed evidence with identical ID, score time and schedule.
  await writeJson(store,'alerts/current.json',{[alert.id]:{...alert,reviewRevision:shown.reviewRevision,
   frozenHorizons:[{horizon:'T6',risk:0.5}]}});
  const revised=(await (await fetch(root+'/api/alerts',{headers:{authorization:auth}})).json()).alerts.find(a=>a.id===alert.id);
  assert.notEqual(revised.reviewRevision,shown.reviewRevision);
  assert.equal(revised.scoredAt,shown.scoredAt);
  assert.equal(revised.rulesCheck.scheduleBinding,shown.rulesCheck.scheduleBinding);
  assert.equal((await post('/api/review-context',snapshot)).status,409);
  assert.equal((await post('/api/rules-check',body)).status,409);
  const q=new URLSearchParams({alertId:alert.id,scoredAt:String(alert.scoredAt),scheduleBinding:alert.rulesCheck.scheduleBinding,reviewRevision:shown.reviewRevision});
  assert.equal((await fetch(root+'/api/board-alternatives?'+q,{headers:{authorization:auth,'x-travnr-local':'1'}})).status,409);
  assert.equal((await post('/api/review-context',{...snapshot,expectedReviewRevision:revised.reviewRevision})).status,200);
  await writeJson(store,'alerts/current.json',{[alert.id]:{...alert,scoredAt:now-4*3600000}});
  assert.equal((await post('/api/review-context',snapshot)).status,404);
 }finally{
  if(child.exitCode===null){const exit=once(child,'exit');child.kill();await exit;}
  rmSync(dir,{recursive:true,force:true});
 }
});
