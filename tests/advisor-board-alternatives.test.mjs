import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,mkdtempSync,mkdirSync,writeFileSync,rmSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {spawn} from 'node:child_process';
import {runInNewContext} from 'node:vm';
import {boardAlternatives,boardPathsFor,matchingBoardOptionIds,BOARD_SOURCE} from '../server/live/board-alternatives.mjs';
import {advisorRebookingOptions} from '../server/booking/advisor-options.mjs';
import {advisorScheduleBinding,parseAdvisorBoardQuery} from '../server/booking/advisor-schedule-binding.mjs';
import {localDate,localMinutes} from '../server/live/util.mjs';

// Entirely fictional schedules. No provider, GDS or airline is called.
const H=3_600_000,M=60_000,T0=Date.parse('2026-12-22T16:10:00Z');
const leg=(digits,depMs,{marketing='WN',dest='DEN',origin='STL',mins=145,...rest}={})=>({
 key:`${marketing}${digits}|${origin}|2026-12-22`,carrier:marketing,marketing,digits,flight:`${marketing}${digits}`,origin,dest,
 originTz:'America/Chicago',destTz:'America/Denver',schedDep:depMs,schedArr:depMs+mins*M,status:'Expected',
 cancelled:false,cancelUncertain:false,diverted:false,actDep:null,estDep:null,seenAt:T0-5*M,...rest});
const alert={id:'trip:0:WN1234|STL|2026-12-22',flight:'WN1234',marketing:null,origin:'STL',dest:'DEN',schedDep:T0+110*M};

test('saved origin board gives later same-route nonstops, same airline first, in local time',()=>{
 const legs=[
  leg('1234',alert.schedDep),                                   // the alerted flight itself
  leg('1001',T0+20*M),                                          // too soon to rebook (45 min lead)
  leg('1002',T0+60*M,{status:'EnRoute',actDep:T0+58*M}),        // already left
  leg('1003',T0+70*M,{cancelled:true,status:'Canceled'}),
  leg('1004',T0+80*M,{dest:'ATL'}),                             // another route
  leg('1005',T0+90*M,{schedArr:null}),                          // no arrival time
  leg('200',T0+100*M,{marketing:'UA'}),                         // other airline
  leg('1006',T0+3*H,{estDep:T0+3*H+40*M}),
  leg('1007',T0+5*H),
  leg('1008',T0+30*H),                                          // past the 24 h window
 ];
 const out=boardAlternatives(alert,[{pulledAt:T0-5*M,legs}],{now:T0});
 assert.equal(out.source,BOARD_SOURCE);
 assert.equal(out.inventoryVerified,false);assert.equal(out.priceVerified,false);assert.equal(out.bookingActionAuthorized,false);
 assert.deepEqual(out.options.map(o=>o.segments[0].carrier+o.segments[0].flightNumber),['WN1006','WN1007','UA200']);
 assert.deepEqual(out.options.map(o=>o.id),['BOARD-1','BOARD-2','BOARD-3']);
 const s=out.options[0].segments[0],src=legs[7];
 assert.equal(s.date,localDate(src.schedDep,'America/Chicago'));
 assert.equal(s.departureLocal,'13:10');assert.equal(s.arrivalLocal,'14:35');
 assert.equal(out.options[0].priceUsd,null);assert.equal(out.options[0].seatsAvailable,null);
 assert.equal(out.details[0].estimatedDepartureLocal,'13:50');assert.equal(out.details[2].sameAirline,false);
 assert.equal(out.boardReadAt,T0-5*M);
 assert.equal(boardAlternatives(alert,[{pulledAt:T0-5*M,legs}],{now:T0,limit:1}).options.length,1);
});

test('no saved board, a future-dated board or no candidates are reported plainly',()=>{
 assert.equal(boardAlternatives(alert,[],{now:T0}).reason,'NO_SAVED_ORIGIN_BOARD');
 assert.equal(boardAlternatives(alert,[{pulledAt:T0+M,legs:[leg('1006',T0+3*H)]}],{now:T0}).reason,'NO_SAVED_ORIGIN_BOARD');
 assert.equal(boardAlternatives(alert,[{pulledAt:T0,legs:[leg('1004',T0+2*H,{dest:'ATL'})]}],{now:T0}).reason,'NO_LATER_NONSTOP_ON_SAVED_BOARD');
 assert.equal(boardAlternatives(null,[],{now:T0}).reason,'ALERT_INVALID');
 assert.deepEqual(boardPathsFor(alert),['2026-12-21','2026-12-22','2026-12-23'].flatMap(d=>[`boards/${d}/STL-0.json`,`boards/${d}/STL-1.json`]));
 assert.deepEqual(boardPathsFor({...alert,origin:'../x'}),[]);
});

test('only options still on the board are labelled as board options in the reviewed result',()=>{
 const board=boardAlternatives(alert,[{pulledAt:T0,legs:[leg('1006',T0+3*H)]}],{now:T0});
 const typed={id:'OPTION-1',segments:[{carrier:'AA',flightNumber:'100',date:'2026-12-22',origin:'STL',dest:'DEN',departureLocal:'15:00',arrivalLocal:'16:20'}]};
 const relabelled={...typed,id:'BOARD-9'};
 const ids=matchingBoardOptionIds([board.options[0],typed,relabelled],board);
 assert.deepEqual([...ids],['BOARD-1']);
 const res={options:['BOARD-1','OPTION-1','BOARD-9'].map(optionId=>({optionId,headline:'Verify',policyFlags:[],agentChecks:[]}))};
 const shown=advisorRebookingOptions(res,[board.options[0],typed,relabelled],{boardOptionIds:ids});
 assert.deepEqual(shown.map(o=>o.source),['DEPARTURES_BOARD_SCHEDULE_NOT_VERIFIED','ADVISOR_ENTERED_GDS_NOT_VERIFIED','ADVISOR_ENTERED_GDS_NOT_VERIFIED']);
 assert.ok(shown.every(o=>o.bookable===false&&o.inventoryVerified===false));
});

test('board source attribution requires exact current unedited board id and fields, not just matching schedule',()=>{
 const original=boardAlternatives(alert,[{pulledAt:T0,legs:[leg('1006',T0+3*H)]}],{now:T0});
 const value=original.options[0];
 const copy=structuredClone(value);
 const manual={...copy,id:'OPTION-7'};
 const idSpoof={...copy,id:'BOARD-9'};
 const priceSpoof={...copy,priceUsd:155};
 const seatsSpoof={...copy,seatsAvailable:2};
 const cabinSpoof={...copy,segments:[{...copy.segments[0],cabin:'economy'}]};
 const foreignField={...copy,source:'GDS_VERIFIED'};
 const editedSchedule={...copy,segments:[{...copy.segments[0],arrivalLocal:'19:55'}]};
 assert.deepEqual([...matchingBoardOptionIds([copy],original)],['BOARD-1']);
 // Colliding requested board IDs are ambiguous and therefore all refused.
 assert.deepEqual([...matchingBoardOptionIds([copy,manual,idSpoof,priceSpoof,seatsSpoof,
   cabinSpoof,foreignField,editedSchedule],original)],[]);
 for(const item of [manual,idSpoof,priceSpoof,seatsSpoof,cabinSpoof,foreignField,editedSchedule])
   assert.deepEqual([...matchingBoardOptionIds([item],original)],[]);
 // Neither duplicate requests nor contradictory current records prove one
 // unambiguous source option. Even if the schedules happen to be identical.
 assert.deepEqual([...matchingBoardOptionIds([copy,copy],original)],[]);
 assert.deepEqual([...matchingBoardOptionIds([copy],{
  options:[copy,{...copy,segments:[{...copy.segments[0],arrivalLocal:'19:55'}]}]
 })],[]);
 assert.deepEqual([...matchingBoardOptionIds([copy],{options:[copy,copy]})],[]);
 const result={options:[{optionId:'OPTION-7',headline:'Verify',policyFlags:[],
   agentChecks:['Check the agency GDS']}]};
 const label=advisorRebookingOptions(result,[manual],{
   boardOptionIds:matchingBoardOptionIds([manual],original)})[0];
 assert.equal(label.source,'ADVISOR_ENTERED_GDS_NOT_VERIFIED');
 assert.equal(label.bookable,false);
 assert.equal(label.inventoryVerified,false);
});

function browser(responses={}){
 const card={id:'a',scoredAt:100,level:'act',flight:'WN1234',origin:'STL',dest:'DEN',schedDep:1000,headline:'Research only',
  reasons:[],actions:[],frozenHorizons:[],rulesCheck:{scheduleBinding:'a'.repeat(64),causeNote:'Unknown'}};
 const elements=new Map(),calls=[],listeners=new Map();
 const get=id=>{if(!elements.has(id))elements.set(id,{value:'',textContent:'',innerHTML:'',hidden:true,disabled:false,
  addEventListener(name,fn){listeners.set(id+':'+name,fn)},querySelectorAll(){return []},scrollIntoView(){}});return elements.get(id)};
 const fetch=async(url,opts)=>{
  calls.push({url,opts});
  if(url==='/api/alerts')return {ok:true,json:async()=>({alerts:(responses.alerts??[card]).map(a=>({reviewRevision:'c'.repeat(64),...a}))})};
  if(url==='/api/status')return {ok:true,json:async()=>({chain:{ok:true,count:0}})};
  if(url.startsWith('/api/board-alternatives')){
   const q=new URLSearchParams(url.split('?')[1]),r=await responses.board;
   return {...r,json:async()=>({alertId:q.get('alertId'),scoredAt:Number(q.get('scoredAt')),scheduleBinding:q.get('scheduleBinding'),reviewRevision:q.get('reviewRevision'),...await r.json()})};
  }
  throw Error('unexpected '+url);
 };
 const source=readFileSync(new URL('../server/live/advisor.js',import.meta.url),'utf8');
 const api=runInNewContext(source.replace('refresh();setInterval(refresh,60000);','')+
  '\n;({load,openCheck,addOption,fillFromBoard})',{document:{getElementById:get},fetch,URLSearchParams});
 return {api,get,calls,input:id=>listeners.get(id+':input')?.()};
}

test('Add alternative accepts a valid typed flight (regression: escaped digit patterns rejected every flight)',async()=>{
 const b=browser();await b.api.load();b.api.openCheck('a');
 for(const [k,v] of Object.entries({carrier:'aa',flight:'100',date:'2026-12-28',origin:'stl',dest:'ord',dep:'07:00',arr:'08:15',price:'155',seats:'2'}))b.get('opt-'+k).value=v;
 b.api.addOption();
 assert.match(b.get('option-message').textContent,/Alternative added/);
 const opts=JSON.parse(b.get('options').value);
 assert.equal(opts.length,1);
 assert.deepEqual(JSON.parse(JSON.stringify(opts[0].segments[0])),{carrier:'AA',flightNumber:'100',date:'2026-12-28',origin:'STL',dest:'ORD',departureLocal:'07:00',arrivalLocal:'08:15'});
 b.get('opt-flight').value='12a';b.get('opt-carrier').value='AA';b.get('opt-date').value='2026-12-28';b.get('opt-origin').value='STL';b.get('opt-dest').value='ORD';b.get('opt-dep').value='07:00';b.get('opt-arr').value='08:15';
 b.api.addOption();assert.match(b.get('option-message').textContent,/Enter a valid/);
});

test('Fill from departures board adds schedule-only options with the alert snapshot and keeps typed ones',async()=>{
 const option={id:'BOARD-1',priceUsd:null,seatsAvailable:null,segments:[{carrier:'WN',flightNumber:'1006',date:'2026-12-22',origin:'STL',dest:'DEN',departureLocal:'13:10',arrivalLocal:'14:35'}]};
 const b=browser({board:{ok:true,status:200,json:async()=>({options:[option],details:[{id:'BOARD-1',flight:'WN1006',boardStatus:'Expected',estimatedDepartureLocal:'13:50'}],
  boardReadAt:1000,inventoryVerified:false,bookingActionAuthorized:false})}});
 await b.api.load();b.api.openCheck('a');
 b.get('options').value=JSON.stringify([{id:'OPTION-1',segments:[{carrier:'AA',flightNumber:'100',date:'2026-12-22',origin:'STL',dest:'DEN',departureLocal:'15:00',arrivalLocal:'16:20'}]}]);
 await b.api.fillFromBoard();
 const call=b.calls.find(c=>c.url.startsWith('/api/board-alternatives'));
 assert.match(call.url,/alertId=a&scoredAt=100&scheduleBinding=a{64}/);assert.equal(call.opts.headers['X-Travnr-Local'],'1');
 assert.deepEqual(JSON.parse(b.get('options').value).map(o=>o.id),['OPTION-1','BOARD-1']);
 assert.match(b.get('option-message').textContent,/Added 1 later nonstop .*Schedule only: no fares or seats.*WN1006: board shows Expected, estimated 13:50/);
 await b.api.fillFromBoard();
 assert.deepEqual(JSON.parse(b.get('options').value).map(o=>o.id),['OPTION-1','BOARD-1'],'a second fill replaces, not duplicates');
});

test('advisor server serves board options read-only and labels them in the rules check',async(t)=>{
 const root=mkdtempSync(join(tmpdir(),'advisor-board-'));
 t.after(()=>rmSync(root,{recursive:true,force:true}));
 const now=Date.now(),dep=now+3*H,tz='America/Chicago',date=localDate(dep,tz),hm=ms=>{const m=localMinutes(ms,tz);return String(Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0')};
 const flight={carrier:'WN',flightNumber:'1234',date,origin:'STL',dest:'DEN',departureLocal:hm(dep),arrivalLocal:hm(dep+145*M),
  arrivalDateKnown:false,scheduleVersion:'EMAIL_AT_IMPORT_NOT_ORIGINAL_T_MINUS',status:'UNVERIFIED',source:'operator-file'};
 const trip={id:'a'.repeat(24),flightCount:1,format:'TRAVNR_CANONICAL_EMAIL_V1',status:'UNVERIFIED_SCHEDULE_ONLY',parseSource:'operator-file',flights:[flight]};
 const index=join(root,'booking-index.json');
 writeFileSync(index,JSON.stringify({schema:'travnr-private-trip-index-v1',trips:[trip]}),{mode:0o600});
 const live=join(root,'live');mkdirSync(join(live,'alerts'),{recursive:true});
 const binding=advisorScheduleBinding(trip,0),id=`${trip.id}:0:WN1234|STL|${date}`;
 const card={id,tripId:trip.id,flightIndex:0,flight:'WN1234',marketing:null,origin:'STL',dest:'DEN',schedDep:dep,level:'act',lowData:false,
  headline:'Historical research model scores only—not validated live flight probabilities: test.',horizonHours:2,scoredAt:now-10*M,frozenHorizons:[],
  reasons:[],missingInputs:[],rulesCheck:{tripId:trip.id,scheduleBinding:binding,check:{affectedFlight:0,disruption:{kind:'predicted_disruption',status:'predicted',cause:'unknown'}}}};
 writeFileSync(join(live,'alerts/current.json'),JSON.stringify({[id]:card}));
 // A fresh board wrapper may contain a flight copied from a much older
 // fetch. That row is NOT current merely because the wrapper was refreshed.
 const legs=[leg('1234',dep,{key:`WN1234|STL|${date}`}),
  leg('1006',dep+2*H,{key:`WN1006|STL|${date}`,seenAt:now-5*M}),
  leg('1007',dep+3*H,{key:`WN1007|STL|${date}`,seenAt:now-3*H})];
 for(const d of new Set([new Date(dep).toISOString().slice(0,10)])){mkdirSync(join(live,'boards',d),{recursive:true});
  writeFileSync(join(live,'boards',d,'STL-0.json'),JSON.stringify({airport:'STL',date:d,half:0,pulledAt:now-5*M,legs}));}
 const port=20000+Math.floor(Math.random()*20000),token='t'.repeat(30);
 const child=spawn(process.execPath,[new URL('../server/advisor-server.mjs',import.meta.url).pathname],
  {env:{...process.env,ADVISOR_TOKEN:token,ADVISOR_PORT:String(port),LIVE_DATA_DIR:live,PILOT_BOOKING_INDEX:index,LIVE_STORE:''},stdio:['ignore','pipe','pipe']});
 t.after(()=>child.kill());
 await new Promise((ok,bad)=>{child.stdout.on('data',ok);child.on('exit',c=>bad(Error('server exited '+c)));});
 const auth={authorization:'Basic '+Buffer.from('advisor:'+token).toString('base64')};
 const base=`http://127.0.0.1:${port}`;
 const shown=(await (await fetch(base+'/api/alerts',{headers:auth})).json()).alerts.find(a=>a.id===id);
 assert.match(shown.reviewRevision,/^[a-f0-9]{64}$/);
 const q=new URLSearchParams({alertId:id,scoredAt:String(card.scoredAt),scheduleBinding:binding,reviewRevision:shown.reviewRevision});
 assert.equal((await fetch(`${base}/api/board-alternatives?${q}`,{headers:auth})).status,403);
 const duplicate=new URLSearchParams(q);duplicate.append('scoredAt',String(card.scoredAt));
 const coercible=new URLSearchParams(q);coercible.set('scoredAt','0x'+card.scoredAt.toString(16));
 for(const bad of [duplicate,coercible]){
  assert.equal((await fetch(`${base}/api/board-alternatives?${bad}`,{headers:{...auth,'x-travnr-local':'1'}})).status,400);
 }
 const stale=new URLSearchParams({alertId:id,scoredAt:String(card.scoredAt-1),scheduleBinding:binding,reviewRevision:shown.reviewRevision});
 assert.equal((await fetch(`${base}/api/board-alternatives?${stale}`,{headers:{...auth,'x-travnr-local':'1'}})).status,409);
 const r=await fetch(`${base}/api/board-alternatives?${q}`,{headers:{...auth,'x-travnr-local':'1'}});
 assert.equal(r.status,200);const j=await r.json();
 assert.deepEqual(j.options.map(o=>o.segments[0].flightNumber),['1006']);assert.equal(j.inventoryVerified,false);
 const typed={id:'OPTION-1',priceUsd:300,segments:[{carrier:'AA',flightNumber:'100',date,origin:'STL',dest:'DEN',departureLocal:hm(dep+H),arrivalLocal:hm(dep+H+150*M)}]};
 const check=await fetch(`${base}/api/rules-check`,{method:'POST',headers:{...auth,'x-travnr-local':'1','content-type':'application/json'},body:JSON.stringify({
  alertId:id,expectedScheduleBinding:binding,expectedScoredAt:card.scoredAt,expectedReviewRevision:shown.reviewRevision,client:null,
  ticket:{validatingCarrier:'WN',ticketStock:'526',issueDate:'2026-12-01',fareBrand:'Wanna Get Away',cabin:'economy',ticketType:'published',totalPaidUsd:220,merchantOfRecord:'airline'},
  options:[j.options[0],typed]})});
 const body=await check.json();
 assert.equal(check.status,200,JSON.stringify(body));
 assert.deepEqual(body.rebookingOptions.map(o=>[o.optionId,o.source]),[['BOARD-1','DEPARTURES_BOARD_SCHEDULE_NOT_VERIFIED'],['OPTION-1','ADVISOR_ENTERED_GDS_NOT_VERIFIED']]);
 assert.equal(body.bookingActionAuthorized,false);
});

test('a refused rules check tells the advisor which field to fix without echoing typed keys',async()=>{
 const {advisorCheckHints}=await import('../server/booking/advisor-check-errors.mjs');
 const hints=advisorCheckHints(['ticket.Jo Smith XYZ123 is not accepted (no names, PNRs, ticket numbers or other extra fields)',
  'ticket.validatingCarrier must be a 2-character airline code','ticket.fareBrand is not a fare field',
  'options[0].segments[0].departureLocal must be HH:MM','Unexpected Jo Smith',42]);
 assert.deepEqual(hints,['A field that is not on the form was refused. Remove names, record locators, ticket numbers and any other extra fields.',
  'ticket.validatingCarrier must be a 2-character airline code','ticket.fareBrand is not a fare field','options[0].segments[0].departureLocal must be HH:MM']);
 assert.ok(!hints.join(' ').includes('Jo Smith'));
 assert.deepEqual(advisorCheckHints(null),[]);
});


test('contradictory equal-time board copies never select an arbitrary alternative',()=>{
 const valid=leg('1006',T0+3*H),cancelled={...valid,cancelled:true,status:'Canceled'},other=leg('1007',T0+5*H);
 const board=legs=>({pulledAt:T0-5*M,legs});
 for(const pair of [[board([valid,other]),board([cancelled])],[board([cancelled]),board([valid,other])]]){
  assert.deepEqual(boardAlternatives(alert,pair,{now:T0}).options.map(x=>x.segments[0].flightNumber),['1007']);
 }
 assert.deepEqual(boardAlternatives(alert,[board([valid,valid])],{now:T0}).options.map(x=>x.segments[0].flightNumber),['1006']);
 assert.deepEqual(boardAlternatives(alert,[board([valid,cancelled]),{pulledAt:T0,legs:[{...valid,seenAt:T0-M}]}],{now:T0}).options.map(x=>x.segments[0].flightNumber),['1006']);
 assert.equal(boardAlternatives(alert,[board([valid]),{pulledAt:T0,legs:[cancelled]}],{now:T0}).options.length,0);
});
test('equal source-observation clocks with contradictory status are quarantined across wrapper refreshes',()=>{
 const valid=leg('1006',T0+3*H,{seenAt:T0-8*M});
 const cancelled={...valid,cancelled:true,status:'Canceled'};
 const earlier={pulledAt:T0-6*M,legs:[valid]};
 const later={pulledAt:T0-2*M,legs:[cancelled]};
 for(const copies of [[earlier,later],[later,earlier]]){
  const out=boardAlternatives(alert,copies,{now:T0});
  assert.deepEqual(out.options,[],'new wrapper must not resolve a same-source-clock contradiction');
  assert.equal(out.reason,'NO_LATER_NONSTOP_ON_SAVED_BOARD');
 }
 const same=boardAlternatives(alert,[earlier,{pulledAt:T0-2*M,legs:[valid]}],{now:T0});
 assert.deepEqual(same.options.map(o=>o.segments[0].flightNumber),['1006']);
 assert.equal(same.details[0].legObservedAt,T0-8*M);
 assert.equal(same.details[0].boardReadAt,T0-2*M);
 const trulyNewer={...valid,seenAt:T0-M};
 const recovered=boardAlternatives(alert,[earlier,later,{pulledAt:T0,legs:[trulyNewer]}],{now:T0});
 assert.deepEqual(recovered.options.map(o=>o.segments[0].flightNumber),['1006']);
 assert.equal(recovered.details[0].legObservedAt,T0-M);
 assert.equal(recovered.bookingActionAuthorized,false);
});

test('invalid saved board time zone and out-of-range clock do not disrupt valid options',()=>{
 const valid=leg('1007',T0+5*H),bad=leg('1006',T0+3*H,{destTz:'INVALID/TIMEZONE'}),huge=leg('1008',T0+4*H,{schedArr:1e30});
 const out=boardAlternatives(alert,[{pulledAt:T0,legs:[bad,huge,valid]}],{now:T0,limit:1});
 assert.deepEqual(out.options.map(x=>x.segments[0].flightNumber),['1007']);
 assert.deepEqual(boardPathsFor({...alert,schedDep:1e30}),[]);
 assert.equal(boardAlternatives({...alert,schedDep:1e30},[],{now:T0}).reason,'ALERT_INVALID');
});


test('board fill preserves edits made during the request, deduplicates and shows per-option source times',async()=>{
 let resolve;
 const response=new Promise(r=>{resolve=r});
 const b=browser({board:response});await b.api.load();b.api.openCheck('a');
 const option={id:'BOARD-1',priceUsd:null,seatsAvailable:null,segments:[{carrier:'WN',flightNumber:'1006',date:'2026-12-22',origin:'STL',dest:'DEN',departureLocal:'13:10',arrivalLocal:'14:35'}]};
 const pending=b.api.fillFromBoard();
 const edited={id:'OPTION-NEW',segments:[{...option.segments[0],carrier:'AA',flightNumber:'300'}]};
 b.get('options').value=JSON.stringify([edited]);
 resolve({ok:true,status:200,json:async()=>({options:[option,{...option,id:'BOARD-2'}],details:[{id:'BOARD-1',flight:'WN1006',boardStatus:'Expected',boardReadAt:1000}],boardReadAt:2000,inventoryVerified:false,bookingActionAuthorized:false})});
 await pending;
 assert.deepEqual(JSON.parse(b.get('options').value).map(x=>x.id),['OPTION-NEW','BOARD-1']);
 assert.match(b.get('option-message').textContent,/Per-option source times: WN1006: saved/);
});
test('board fill refuses invalid JSON edited during request rather than overwriting the draft',async()=>{
 let resolve;const response=new Promise(r=>{resolve=r});const b=browser({board:response});await b.api.load();b.api.openCheck('a');
 const pending=b.api.fillFromBoard();b.get('options').value='not yet finished';
 resolve({ok:true,status:200,json:async()=>({options:[],details:[],inventoryVerified:false,bookingActionAuthorized:false})});await pending;
 assert.equal(b.get('options').value,'not yet finished');assert.match(b.get('option-message').textContent,/Repair the JSON/);
});


test('real input invalidation during board read preserves current draft and releases board button',async()=>{
 let resolve;const response=new Promise(r=>{resolve=r});const b=browser({board:response});await b.api.load();b.api.openCheck('a');
 const option={id:'BOARD-1',segments:[{carrier:'WN',flightNumber:'1006',date:'2026-12-22',origin:'STL',dest:'DEN',departureLocal:'13:10',arrivalLocal:'14:35'}]};
 const pending=b.api.fillFromBoard();b.get('options').value=JSON.stringify([{...option,id:'OPTION-EDIT',segments:[{...option.segments[0],flightNumber:'2000'}]}]);b.input('options');
 resolve({ok:true,status:200,json:async()=>({options:[option],details:[],inventoryVerified:false,bookingActionAuthorized:false})});await pending;
 assert.deepEqual(JSON.parse(b.get('options').value).map(o=>o.id),['OPTION-EDIT','BOARD-1']);assert.equal(b.get('fill-board').disabled,false);
});
test('board response body arriving after booking switch cannot modify new booking draft',async()=>{
 let finish,started;const reached=new Promise(r=>{started=r});const json=new Promise(r=>{finish=r});
 const second={id:'b',scoredAt:200,level:'act',flight:'AA200',origin:'ORD',dest:'ATL',schedDep:2000,headline:'Research only',reasons:[],actions:[],frozenHorizons:[],rulesCheck:{scheduleBinding:'b'.repeat(64),causeNote:'Unknown'}};
 const options={board:{ok:true,status:200,json:()=>{started();return json;}}};const b=browser(options);await b.api.load();b.api.openCheck('a');
 const pending=b.api.fillFromBoard();await reached;
 options.alerts=[second];await b.api.load();b.api.openCheck('b');b.get('options').value='[]';
 finish({options:[{id:'BOARD-1',segments:[{carrier:'WN',flightNumber:'1006',date:'2026-12-22'}]}],details:[],inventoryVerified:false,bookingActionAuthorized:false});await pending;
 assert.equal(b.get('options').value,'[]');assert.equal(b.get('fill-board').disabled,false);
});


test('terminal or uncertain status overrides contradictory flags; future-within-board rows are refused',()=>{
 const valid=leg('1006',T0+3*H);
 const bad=['Canceled','Cancelled','canceled_uncertain','cancelled-uncertain','CanceledUnconfirmed','Arrived','En Route','Diverted'].map((status,i)=>leg(String(2000+i),T0+2*H,{status}));
 const badClock=leg('3000',T0+2*H,{seenAt:T0-2*M});
 const good=boardAlternatives(alert,[{pulledAt:T0-3*M,legs:[...bad,badClock,valid]}],{now:T0});
 assert.deepEqual(good.options.map(o=>o.segments[0].flightNumber),['1006']);
 assert.equal(good.bookingActionAuthorized,false);
});

test('a newer saved board wrapper cannot relabel an old merged flight observation as current',()=>{
 const recent=leg('1007',T0+5*H,{seenAt:T0-5*M});
 const old=leg('1006',T0+3*H,{seenAt:T0-3*H});
 const missing=leg('1009',T0+4*H,{seenAt:null});
 const future=leg('1010',T0+6*H,{seenAt:T0+M});
 const wrapped={pulledAt:T0-2*M,legs:[old,missing,future,recent]};
 const out=boardAlternatives(alert,[wrapped],{now:T0});
 assert.deepEqual(out.options.map(o=>o.segments[0].flightNumber),['1007']);
 assert.equal(out.details[0].boardReadAt,T0-2*M);
 assert.equal(out.details[0].legObservedAt,T0-5*M);
 assert.equal(out.maxSourceAgeMinutes,120);
 assert.equal(out.bookingActionAuthorized,false);
 assert.deepEqual([...matchingBoardOptionIds([out.options[0]],out)],['BOARD-1']);
 assert.deepEqual([...matchingBoardOptionIds([{...out.options[0],id:'BOARD-NEW'}],out)],[]);
 const staleOnly=boardAlternatives(alert,[{...wrapped,legs:[old,missing,future]}],{now:T0});
 assert.deepEqual(staleOnly.options,[]);
 assert.equal(staleOnly.reason,'NO_RECENT_SOURCE_LEGS');
 assert.equal(boardAlternatives(alert,[{pulledAt:T0-3*H,legs:[recent]}],{now:T0}).reason,'NO_RECENT_ORIGIN_BOARD');
 assert.equal(boardAlternatives(alert,[{pulledAt:T0+M,legs:[recent]}],{now:T0}).reason,'NO_SAVED_ORIGIN_BOARD');
 assert.deepEqual(boardAlternatives(alert,[{pulledAt:T0-3*H,legs:[recent]}],{now:T0}).details,[]);
});

test('later wrapper cannot replace newer real source state with an older carried-forward observation',()=>{
 const fresh=leg('1006',T0+3*H,{seenAt:T0-10*M});
 const oldCancelled={...fresh,seenAt:T0-80*M,cancelled:true,status:'Canceled'};
 const first={pulledAt:T0-8*M,legs:[fresh]},second={pulledAt:T0-M,legs:[oldCancelled]};
 for(const pair of [[first,second],[second,first]]){
  const out=boardAlternatives(alert,pair,{now:T0});
  assert.deepEqual(out.options.map(o=>o.segments[0].flightNumber),['1006']);
  assert.equal(out.details[0].legObservedAt,T0-10*M);
  assert.equal(out.details[0].boardReadAt,T0-8*M);
  assert.equal(out.bookingActionAuthorized,false);
 }
 const newerCancelled={...oldCancelled,seenAt:T0-5*M};
 const oldExpected={...fresh,seenAt:T0-65*M};
 const out=boardAlternatives(alert,[
  {pulledAt:T0-4*M,legs:[newerCancelled]},
  {pulledAt:T0-M,legs:[oldExpected]}
 ],{now:T0});
 assert.deepEqual(out.options,[]);
 assert.equal(out.reason,'NO_LATER_NONSTOP_ON_SAVED_BOARD');
});

test('recent newer real leg source can recover an expired cached observation, not vice versa',()=>{
 const old=leg('1006',T0+3*H,{seenAt:T0-3*H});
 const now=leg('1006',T0+3*H,{seenAt:T0-2*M});
 const oldWrapper={pulledAt:T0-4*M,legs:[old]};
 const newWrapper={pulledAt:T0-2*M,legs:[now]};
 const newest=boardAlternatives(alert,[newWrapper,oldWrapper],{now:T0});
 assert.deepEqual(newest.options.map(o=>o.segments[0].flightNumber),['1006']);
 assert.equal(newest.details[0].legObservedAt,T0-2*M);
 assert.equal(boardAlternatives(alert,[oldWrapper],{now:T0}).reason,'NO_RECENT_SOURCE_LEGS');
});

test('advisor reports stale board observations explicitly instead of suggesting a nonstop',async()=>{
 const b=browser({board:{ok:true,status:200,json:async()=>({options:[],details:[],
  boardReadAt:null,reason:'NO_RECENT_SOURCE_LEGS',inventoryVerified:false,bookingActionAuthorized:false})}});
 await b.api.load();b.api.openCheck('a');await b.api.fillFromBoard();
 assert.deepEqual(JSON.parse(b.get('options').value),[]);
 assert.match(b.get('option-message').textContent,/observations are too old or not source-timestamped/);
 assert.match(b.get('option-message').textContent,/search the GDS/i);
});

test('saved board fill preserves different schedule versions with the same flight number and day',async()=>{
 const fresh={id:'BOARD-1',priceUsd:null,seatsAvailable:null,segments:[{
  carrier:'WN',flightNumber:'1006',date:'2026-12-22',origin:'STL',dest:'DEN',
  departureLocal:'13:10',arrivalLocal:'14:35'}]};
 const previousTime={id:'OPTION-1',segments:[{...fresh.segments[0],
  departureLocal:'12:50',arrivalLocal:'14:15'}]};
 const differentRoute={id:'OPTION-2',segments:[{...fresh.segments[0],
  dest:'ORD',departureLocal:'13:10',arrivalLocal:'14:50'}]};
 const b=browser({board:{ok:true,status:200,json:async()=>({options:[fresh],details:[],
  boardReadAt:1000,inventoryVerified:false,bookingActionAuthorized:false})}});
 await b.api.load();b.api.openCheck('a');
 b.get('options').value=JSON.stringify([previousTime,differentRoute]);
 await b.api.fillFromBoard();
 const saved=JSON.parse(b.get('options').value);
 assert.deepEqual(saved.map(o=>o.id),['OPTION-1','OPTION-2','BOARD-1']);
 assert.deepEqual(saved[0].segments[0],previousTime.segments[0]);
 assert.deepEqual(saved[1].segments[0],differentRoute.segments[0]);
 assert.deepEqual(saved[2].segments[0],fresh.segments[0]);
 assert.equal(saved[2].priceUsd,null);
 assert.equal(saved[2].seatsAvailable,null);
 assert.match(b.get('option-message').textContent,/Schedule only: no fares or seats/);
 await b.api.fillFromBoard();
 assert.deepEqual(JSON.parse(b.get('options').value).map(o=>o.id),
  ['OPTION-1','OPTION-2','BOARD-1'],'repeat fill must not duplicate full schedule');
});

test('malformed duplicate current board IDs are quarantined regardless of order',()=>{
 const board=boardAlternatives(alert,[{pulledAt:T0,legs:[leg('1006',T0+3*H),leg('1007',T0+4*H)]}],{now:T0});
 const [a,b]=board.options;
 for(const malformed of [{id:a.id},{...a,priceUsd:1},{...a,segments:null},{...a,source:'GDS_VERIFIED'}]){
  for(const options of [[a,malformed,b],[malformed,a,b]])
   assert.deepEqual([...matchingBoardOptionIds([a,b],{options})],[b.id]);
  assert.deepEqual([...matchingBoardOptionIds([a,malformed,b],board)],[b.id]);
 }
});
test('board query rejects omitted, duplicate, foreign and coercible snapshot values',()=>{
 const valid={alertId:'a',scheduleBinding:'a'.repeat(64),scoredAt:'123456789',reviewRevision:'c'.repeat(64)};
 assert.deepEqual(parseAdvisorBoardQuery(new URLSearchParams(valid)),{alertId:'a',expectedScheduleBinding:'a'.repeat(64),expectedScoredAt:123456789,expectedReviewRevision:'c'.repeat(64)});
 for(const v of ['','0',' 123','123 ','+123','01','1e3','0x10','1.0','-1','9007199254740992']){
  assert.equal(parseAdvisorBoardQuery(new URLSearchParams({...valid,scoredAt:v})),null);
 }
 for(const k of Object.keys(valid)){
  const omitted=new URLSearchParams(valid);omitted.delete(k);
  assert.equal(parseAdvisorBoardQuery(omitted),null);
  const duplicate=new URLSearchParams(valid);duplicate.append(k,valid[k]);
  assert.equal(parseAdvisorBoardQuery(duplicate),null);
 }
 assert.equal(parseAdvisorBoardQuery(new URLSearchParams({...valid,unknown:'1'})),null);
 assert.equal(parseAdvisorBoardQuery(new URLSearchParams({...valid,scheduleBinding:'bad'})),null);
});

test('board response with mismatched or omitted display revision cannot alter the draft',async()=>{
 const option={id:'BOARD-1',priceUsd:null,seatsAvailable:null,segments:[{carrier:'WN',flightNumber:'1006',date:'2026-12-22',origin:'STL',dest:'DEN',departureLocal:'13:10',arrivalLocal:'14:35'}]};
 for(const reviewRevision of ['f'.repeat(64),undefined]){
  const b=browser({board:{ok:true,status:200,json:async()=>({reviewRevision,options:[option],details:[],inventoryVerified:false,bookingActionAuthorized:false})}});
  await b.api.load();b.api.openCheck('a');
  const draft=JSON.stringify([{...option,id:'OPTION-PRIVATE'}]);
  b.get('options').value=draft;
  await b.api.fillFromBoard();
  assert.equal(b.get('options').value,draft);
  assert.equal(b.get('fill-board').disabled,false);
  assert.match(b.get('option-message').textContent,/Departures board unavailable/);
 }
});

test('saved board refuses a known revised departure outside the practical lead or suggestion window',()=>{
 const rows=[
  leg('2001',T0+3*H,{estDep:T0+44*M}),
  leg('2002',T0+3*H,{estDep:T0-M}),
  leg('2003',T0+3*H,{estDep:alert.schedDep+24*H+M}),
  leg('2004',T0+3*H,{estDep:1e30}),
  leg('2005',T0+3*H,{estDep:'unverified'}),
  leg('2006',T0+4*H,{estDep:T0+45*M}),
  leg('2007',T0+5*H,{estDep:null}),
  leg('2008',T0+20*M,{estDep:T0+4*H})
 ];
 const out=boardAlternatives(alert,[{pulledAt:T0,legs:rows}],{now:T0});
 assert.deepEqual(out.options.map(o=>o.segments[0].flightNumber),['2006','2007']);
 assert.equal(out.options[0].segments[0].departureLocal,hhForTest(rows[5].schedDep));
 assert.equal(out.inventoryVerified,false);assert.equal(out.bookingActionAuthorized,false);
});
function hhForTest(ms){const m=localMinutes(ms,'America/Chicago');return String(Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0');}
test('same-time board ranking and option cutoff are invariant to wrapper and leg ordering',()=>{
 const a=leg('1006',T0+3*H),b=leg('1007',T0+3*H),c=leg('1008',T0+3*H);
 const build=legs=>boardAlternatives(alert,legs.map(l=>({pulledAt:T0,legs:[l]})),{now:T0,limit:2});
 const first=build([a,b,c]);
 assert.deepEqual(first.options.map(o=>o.segments[0].flightNumber),['1006','1007']);
 for(const order of [[c,b,a],[b,c,a],[a,c,b]])assert.deepEqual(build(order),first);
});
