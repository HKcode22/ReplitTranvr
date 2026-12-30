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
import {upsertBooking,writeWatchlist} from '../server/integration/bookings.mjs';

test('API-origin private advisor HTTP: exact operating itinerary, rules output, stale and cancelled refusal',{timeout:20000},async()=>{
 const dir=mkdtempSync(join(tmpdir(),'travnr-advisor-http-'));
 const token='synthetic-test-token-not-a-secret-12345',dataDir=join(dir,'live'),index=join(dir,'index.json');
 const now=Date.now(),date=new Date(now+86400000).toISOString().slice(0,10);
 const bookingsPath=join(dir,'agency.json'),watchlistPath=join(dir,'watch.json');
 const up=(input,at=now)=>upsertBooking(bookingsPath,{agencyId:'travelplex',idKey:'k'.repeat(40),input,now:new Date(at)});
 const input={bookingId:'SYNTH-API',recordLocator:'ZZTEST',clientId:'crm-synth',source:'travelport',revision:1,
  segments:[{carrier:'DL',flightNumber:'900',operatingCarrier:'AA',operatingFlightNumber:'100',date,origin:'STL',dest:'ORD',departureLocal:'07:00',arrivalLocal:'08:00'},
  {carrier:'AA',flightNumber:'200',date,origin:'ORD',dest:'LAX',departureLocal:'10:00',arrivalLocal:'12:00'}]};
 up(input);writeWatchlist(watchlistPath,{bookingsPath,today:new Date(now)});
 const trip=JSON.parse(readFileSync(watchlistPath,'utf8')).trips[0];
 const original=readFileSync(bookingsPath,'utf8');
 const alert=buildAlert({trip,flightIndex:0,leg:{key:'fictional',flight:'AA100',carrier:'AA',marketing:'AA',digits:'100',origin:'STL',dest:'ORD',
  schedDep:Date.parse(date+'T13:00:00Z'),status:'Scheduled'},
  score:{dot:.8,material:.6,cancel:.3,horizonHours:2,abstain:false},input:{origin:'STL',dest:'ORD',extra:{}},missing:[],scoredAt:now,frozen:[]});
 const store=fsStore(dataDir);await writeJson(store,'alerts/current.json',{[alert.id]:alert});
 const child=spawn(process.execPath,[fileURLToPath(new URL('../server/advisor-server.mjs',import.meta.url))],{
  env:{PATH:process.env.PATH??'',ADVISOR_TOKEN:token,ADVISOR_HOST:'127.0.0.1',ADVISOR_PORT:'0',LIVE_DATA_DIR:dataDir,LIVE_STORE:'fs',PILOT_BOOKING_INDEX:index,PILOT_ADVISOR_AGENCY_BOOKINGS:bookingsPath,PILOT_ADVISOR_AGENCY_WATCHLIST:watchlistPath},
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
  const ctx=await post('/api/review-context',snapshot);assert.equal(ctx.status,200);
  const j=await ctx.json();assert.equal(j.ticketMembershipVerified,false);assert.equal(j.bookingActionAuthorized,false);
  assert.deepEqual(j.segments.map(x=>x.index),[0,1]);assert.equal(j.segments[1].origin,'ORD');
  assert.ok(!JSON.stringify(j).includes('parseSource'));
  const body={...snapshot,ticket:{validatingCarrier:'AA',issueDate:date,cabin:'economy',ticketType:'unknown',merchantOfRecord:'unknown'},options:[]};
  assert.equal((await post('/api/rules-check',{...body,sameTicketFlights:[1]})).status,422);
  assert.equal((await post('/api/rules-check',{...body,sameTicketFlights:[0,0]})).status,422);
  const checked=await post('/api/rules-check',{...body,sameTicketFlights:[0,1]});
  const result=await checked.json();assert.equal(checked.status,200,JSON.stringify(result));
  assert.deepEqual(result.sameTicketFlights,[0,1]);assert.equal(result.ticketMembershipVerified,false);assert.equal(result.bookingActionAuthorized,false);
  assert.equal(result.inventoryVerified,false);assert.equal(readFileSync(bookingsPath,'utf8'),original);
  assert.ok(!JSON.stringify(j).includes('ZZTEST'));assert.ok(!JSON.stringify(j).includes('crm-synth'));
  // Critical: a marketing/client agency revision does not change the watched
  // operating flight projection. Old schedule bindings alone would accept it.
  // A higher agency ordering watermark must invalidate the old alert even
  // with no business-field change and exactly the same source watchlist.
  up({...input,revision:2},now+1000);
  writeWatchlist(watchlistPath,{bookingsPath,today:new Date(now)});
  assert.deepEqual(JSON.parse(readFileSync(watchlistPath,'utf8')).trips,[trip]);
  assert.equal((await post('/api/review-context',snapshot)).status,404);
  // A later changed client/marketing revision keeps the operating watchlist
  // identical too: do not mistake this for a still-current GDS ticket.
  up({...input,revision:3,clientId:'crm-synth-reissued'},now+2000);
  writeWatchlist(watchlistPath,{bookingsPath,today:new Date(now)});
  assert.deepEqual(JSON.parse(readFileSync(watchlistPath,'utf8')).trips,[trip]);
  assert.equal((await post('/api/review-context',snapshot)).status,404);
  assert.equal((await post('/api/rules-check',body)).status,404);
  const q=new URLSearchParams({alertId:alert.id,scoredAt:String(alert.scoredAt),scheduleBinding:alert.rulesCheck.scheduleBinding,reviewRevision:shown.reviewRevision});
  assert.equal((await fetch(root+'/api/board-alternatives?'+q,{headers:{authorization:auth,'x-travnr-local':'1'}})).status,409);
  up({...input,revision:4,segments:[{...input.segments[0],operatingFlightNumber:'101'},input.segments[1]]},now+3000);
  assert.equal((await post('/api/review-context',snapshot)).status,404);
  writeWatchlist(watchlistPath,{bookingsPath,today:new Date(now)});
  // Once agency updatedUtc is newer than the score, the revision guard
  // refuses earlier (404) than the now-mismatched schedule binding (409).
  // Both statuses clear a stale browser review; never accept the old card.
  assert.equal((await post('/api/review-context',snapshot)).status,404);
  up({bookingId:input.bookingId,status:'cancelled',revision:5},now+4000);
  assert.equal((await post('/api/review-context',snapshot)).status,404);
 }finally{
  if(child.exitCode===null){const exit=once(child,'exit');child.kill();await exit;}
  rmSync(dir,{recursive:true,force:true});
 }
});
