import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {advisorReviewRevision,advisorScheduleBinding,matchesAdvisorReview,matchesAdvisorPostRead,uniqueAdvisorAlert,parseAdvisorReviewBody} from '../server/booking/advisor-schedule-binding.mjs';
const card=(id='a',scoredAt=100,binding='a'.repeat(64))=>({id,scoredAt,level:'act',flight:'EX123',origin:'STL',dest:'ATL',
 schedDep:1000,headline:'Research only',reasons:[],actions:[],frozenHorizons:[],
 rulesCheck:{scheduleBinding:binding,causeNote:'Unknown'}});
test('server review snapshot requires exact schedule and score version',()=>{
 const a=card(),body={alertId:a.id,expectedScheduleBinding:a.rulesCheck.scheduleBinding,expectedScoredAt:a.scoredAt,expectedReviewRevision:advisorReviewRevision(a)};
 assert.equal(matchesAdvisorReview(a,body),true);
 for(const other of [card('b'),card('a',101),card('a',100,'b'.repeat(64)),{...a,rulesCheck:null}])
  assert.equal(matchesAdvisorReview(other,body),false);
 for(const bad of [{}, {...body,expectedScoredAt:'100'}, {...body,expectedScheduleBinding:undefined}])
  assert.equal(matchesAdvisorReview(a,bad),false);
});
test('server refuses a previously displayed alert when its level is no longer reviewable',()=>{
 const a=card(),body={alertId:a.id,expectedScheduleBinding:a.rulesCheck.scheduleBinding,expectedScoredAt:a.scoredAt,expectedReviewRevision:advisorReviewRevision(a)};
 assert.equal(matchesAdvisorReview({...a,level:'watch'},body),false);
 for(const level of ['normal','unscored',null,undefined,'ACT'])
  assert.equal(matchesAdvisorReview({...a,level},body),false);
});
test('post-board read rejects changed alert and same-schedule private booking revision',()=>{
 const trip={id:'a'.repeat(24),flights:[{carrier:'WN',flightNumber:'1234',
  date:'2026-12-29',origin:'STL',dest:'DEN',departureLocal:'10:00',arrivalLocal:'11:50',
  status:'UNVERIFIED',source:'operator-file'}]};
 const binding=advisorScheduleBinding(trip,0);
 assert.match(binding,/^[0-9a-f]{64}$/);
 const card={id:trip.id+':0:WN1234|STL|2026-12-29',tripId:trip.id,
  flightIndex:0,flight:'WN1234',origin:'STL',dest:'DEN',schedDep:Date.parse('2026-12-29T16:00:00Z'),
  scoredAt:123456789,level:'act',rulesCheck:{tripId:trip.id,scheduleBinding:binding,
   check:{affectedFlight:0,disruption:{kind:'predicted_disruption',status:'predicted',cause:'unknown'}}}};
 const body={alertId:card.id,expectedScoredAt:card.scoredAt,expectedScheduleBinding:binding,expectedReviewRevision:advisorReviewRevision(card)};
 const same=structuredClone(trip);
 assert.equal(matchesAdvisorPostRead(card,trip,card,same,body),true);
 // Client metadata only: no change to public operating flight geometry.
 assert.equal(matchesAdvisorPostRead(card,trip,card,{...same,clientRevision:2},body),false);
 assert.equal(matchesAdvisorPostRead(card,trip,card,{...same,flights:[{...same.flights[0],source:'booking-mailbox'}]},body),false);
 for(const changed of [{...card,scoredAt:card.scoredAt+1},{...card,level:'normal'},
  {...card,origin:'ORD'},{...card,rulesCheck:{...card.rulesCheck,
   check:{affectedFlight:0,disruption:{kind:'other'}}}}])
  assert.equal(matchesAdvisorPostRead(card,trip,changed,same,body),false);
 const rich={...card,risk:{cancellation:0.12},headline:'Research only',
  reasons:['source unavailable'],frozenHorizons:[{horizon:'T6',risk:0.12}]};
 const richBody={...body,expectedReviewRevision:advisorReviewRevision(rich)};
 assert.equal(matchesAdvisorPostRead(rich,trip,structuredClone(rich),same,richBody),true);
 for(const revised of [{...rich,risk:{cancellation:0.20}},
  {...rich,headline:'Different research headline'},{...rich,reasons:['different source']},
  {...rich,frozenHorizons:[{horizon:'T6',risk:0.20}]}])
  assert.equal(matchesAdvisorPostRead(rich,trip,revised,same,richBody),false);
 const cyclic={...rich};cyclic.self=cyclic;
 assert.equal(matchesAdvisorPostRead(rich,trip,cyclic,same,richBody),false);
 assert.equal(matchesAdvisorPostRead(card,trip,null,same,body),false);
 assert.equal(matchesAdvisorPostRead(card,trip,card,null,body),false);
 assert.equal(matchesAdvisorPostRead(card,trip,card,same,{...body,expectedScoredAt:0}),false);
});

function browser(){
 let roster=[card(),card('b',200,'b'.repeat(64))],pending=[];
 const elements=new Map(),listeners=new Map();
 const get=id=>{if(!elements.has(id))elements.set(id,{value:'',textContent:'',innerHTML:'',hidden:true,disabled:false,
  addEventListener(name,fn){listeners.set(id+':'+name,fn)},querySelectorAll(){return []},scrollIntoView(){}});return elements.get(id)};
 const fetch=async(url,opts)=>{
  if(url==='/api/alerts')return {ok:true,json:async()=>({alerts:roster.map(a=>({reviewRevision:'c'.repeat(64),...a}))})};
  if(url==='/api/status')return {ok:true,json:async()=>({chain:{ok:true,count:0}})};
  return new Promise(resolve=>pending.push({resolve,body:JSON.parse(opts.body)}));
 };
 const source=readFileSync(new URL('../server/live/advisor.js',import.meta.url),'utf8');
 const api=runInNewContext(source.replace('refresh();setInterval(refresh,60000);','')+
  '\n;({load,openCheck,run,clearReview,addOption,applyTicket,loadContext,setTicketSegment})',{document:{getElementById:get},fetch});
 return {api,get,pending,setRoster:v=>{roster=v},input:id=>listeners.get(id+':input')?.()};
}
test('advisor browser clears prior booking draft, submits viewed snapshot and ignores late response',async()=>{
 const b=browser();await b.api.load();b.api.openCheck('a');
 b.get('ticket').value='{"private":"draft-a"}';b.get('client').value='a';b.get('options').value='[]';
 const call=b.api.run();assert.equal(b.pending[0].body.expectedScoredAt,100);
 assert.equal(b.pending[0].body.expectedScheduleBinding,'a'.repeat(64));
 assert.equal(b.pending[0].body.expectedReviewRevision,'c'.repeat(64));
 b.api.openCheck('b');assert.equal(b.get('client').value,'');assert.doesNotMatch(b.get('ticket').value,/draft-a/);
 b.pending[0].resolve({ok:true,json:async()=>({result:{options:[],tasks:[]},engineVersion:'OLD',status:'old'})});
 await call;assert.doesNotMatch(b.get('result').innerHTML,/OLD/);
 b.get('ticket').value='{"draft":"b"}';b.setRoster([card('b',201,'b'.repeat(64))]);await b.api.load();
 assert.equal(b.get('check').hidden,true);assert.equal(b.get('ticket').value,'');
 assert.match(b.get('review-notice').textContent,/changed or expired/);
 b.api.openCheck('b');const fresh=b.api.run();b.pending[1].resolve({ok:false,status:409,json:async()=>({error:'changed'})});
 await fresh;assert.equal(b.get('check').hidden,true);assert.equal(b.get('options').value,'');
});

test('advisor envelope rejects unknown fields and malformed UTF-8',()=>{
 const good={alertId:'a',expectedScoredAt:100,expectedScheduleBinding:'a'.repeat(64),ticket:{},options:[]};
 assert.deepEqual(parseAdvisorReviewBody(Buffer.from(JSON.stringify(good))),good);
 for(const v of [null,[],{}, {alertId:''},{alertId:42},{...good,privateField:'private-input'}])
  assert.equal(parseAdvisorReviewBody(Buffer.from(JSON.stringify(v))),null);
 assert.equal(parseAdvisorReviewBody(Buffer.from('{"alertId":"private-input')),null);
 assert.equal(parseAdvisorReviewBody(Buffer.from([0xc3,0x28])),null);
});
test('duplicate alert identities cannot open or preserve a rules review',async()=>{
 const a=card(),b=card('a',101);
 assert.equal(uniqueAdvisorAlert([a],a.id),a);
 assert.equal(uniqueAdvisorAlert([a,b],a.id),null);
 assert.equal(uniqueAdvisorAlert([a,a],a.id),null);
 assert.equal(uniqueAdvisorAlert([a], 'missing'),null);
 const view=browser();await view.api.load();view.api.openCheck('a');
 view.get('ticket').value='{"private":"draft"}';
 view.setRoster([a,b]);await view.api.load();
 assert.equal(view.get('check').hidden,true);
 assert.equal(view.get('ticket').value,'');
 assert.doesNotMatch(view.get('alerts').innerHTML,/data-check=/);
 view.api.openCheck('a');assert.equal(view.get('check').hidden,true);
});

test('accepted rebooking options appear only on the exact current alert and are cleared when the score changes',async()=>{
 const b=browser();await b.api.load();b.api.openCheck('a');
 const call=b.api.run();
 b.pending[0].resolve({ok:true,json:async()=>({
  reviewSnapshot:{alertId:'a',scoredAt:100,scheduleBinding:'a'.repeat(64),reviewRevision:'c'.repeat(64)},inventoryVerified:false,bookingActionAuthorized:false,
  engineVersion:'rules',status:'ADVISOR_ONLY_AGENT_VERIFIES',result:{options:[],tasks:[]},
  rebookingOptions:[{optionId:'OPTION-TEST',segments:[{carrier:'AA',flightNumber:'100',origin:'STL',dest:'ORD',date:'2026-12-28',departureLocal:'07:00',arrivalLocal:'08:00'}],
   headline:'<script>unsafe</script>',checks:['Check GDS'],inventoryVerified:false,bookable:false,actionAuthorized:false}]
 })});
 await call;
 assert.match(b.get('alerts').innerHTML,/OPTION-TEST/);
 assert.match(b.get('alerts').innerHTML,/Neither fare nor seats verified/);
 assert.doesNotMatch(b.get('alerts').innerHTML,/<script>unsafe/);
 b.setRoster([card('a',101),card('b',200,'b'.repeat(64))]);await b.api.load();
 assert.doesNotMatch(b.get('alerts').innerHTML,/OPTION-TEST/);
});

test('quick entry accepts actual valid flight and never invents quote or seats',async()=>{
 const b=browser();await b.api.load();b.api.openCheck('a');
 const vals={carrier:'aa',flight:'123',date:'2026-12-28',origin:'stl',dest:'ord',dep:'07:00',arr:'08:05',price:'',seats:''};
 for(const [k,v] of Object.entries(vals))b.get('opt-'+k).value=v;
 b.api.addOption();
 const added=JSON.parse(b.get('options').value).filter(o=>o.segments?.[0]?.flightNumber==='123');
 assert.equal(added.length,1);
 assert.equal(added[0].priceUsd,null);assert.equal(added[0].seatsAvailable,null);
 assert.deepEqual(added[0].segments,[{carrier:'AA',flightNumber:'123',date:'2026-12-28',origin:'STL',dest:'ORD',departureLocal:'07:00',arrivalLocal:'08:05'}]);
 const saved=b.get('options').value;
 for(const [k,v] of Object.entries({...vals,date:'2026-02-30'}))b.get('opt-'+k).value=v;
 b.api.addOption();assert.equal(b.get('options').value,saved);assert.match(b.get('option-message').textContent,/valid complete flight/);
});

test('structured ticket entry requires explicit cabin and does not invent ticket type or price',async()=>{
 const b=browser();await b.api.load();b.api.openCheck('a');
 const vals={carrier:'aa',stock:'001',date:'2026-12-01',cabin:'',type:'unknown',merchant:'unknown',brand:'',price:''};
 for(const [k,v] of Object.entries(vals))b.get('ticket-'+k).value=v;
 b.api.applyTicket();assert.match(b.get('ticket-message').textContent,/recorded cabin/);
 b.get('ticket-cabin').value='business';b.api.applyTicket();
 const t=JSON.parse(b.get('ticket').value);
 assert.equal(t.validatingCarrier,'AA');assert.equal(t.cabin,'business');assert.equal(t.ticketType,'unknown');assert.equal(t.totalPaidUsd,null);
 b.get('ticket-stock').value='001123456789';b.api.applyTicket();assert.match(b.get('ticket-message').textContent,/Never enter/);
});
test('context only applies to current alert and explicit additional segment selection',async()=>{
 const b=browser();await b.api.load();b.api.openCheck('a');
 const p=b.api.loadContext();assert.equal(b.pending[0].body.alertId,'a');
 const segment={carrier:'AA',flightNumber:'123',origin:'STL',dest:'ORD',date:'2026-12-28',departureLocal:'07:00',arrivalLocal:'08:00'};
 b.pending[0].resolve({ok:true,json:async()=>({reviewSnapshot:{alertId:'a',scoredAt:100,scheduleBinding:'a'.repeat(64),reviewRevision:'c'.repeat(64)},
  affectedFlight:0,segments:[{...segment,index:0},{...segment,index:1,origin:'ORD',dest:'LAX'}],ticketMembershipVerified:false,bookingActionAuthorized:false})});
 await p;b.api.setTicketSegment(1,true);
 const check=b.api.run();assert.deepEqual(b.pending[1].body.sameTicketFlights,[0,1]);
 b.api.openCheck('b');
 b.pending[1].resolve({ok:false,status:409,json:async()=>({})});await check;
 const other=b.api.run();assert.equal(b.pending[2].body.sameTicketFlights,undefined);
 b.pending[2].resolve({ok:false,status:422,json:async()=>({error:'test'})});await other;
});


test('context survives draft input changes but invalidates an overlapping rules result',async()=>{
 const b=browser();await b.api.load();b.api.openCheck('a');
 const p=b.api.loadContext();b.get('client').value='corporate';b.input('client');
 const check=b.api.run();assert.equal(b.pending[1].body.sameTicketFlights,undefined);
 const seg={index:0,carrier:'AA',flightNumber:'123',origin:'STL',dest:'ORD',date:'2026-12-28',departureLocal:'07:00',arrivalLocal:'08:00'};
 b.pending[0].resolve({ok:true,status:200,json:async()=>({reviewSnapshot:{alertId:'a',scoredAt:100,scheduleBinding:'a'.repeat(64),reviewRevision:'c'.repeat(64)},affectedFlight:0,segments:[seg],ticketMembershipVerified:false,bookingActionAuthorized:false})});
 await p;assert.match(b.get('scope-message').textContent,/Schedule only/);assert.equal(b.get('load-context').disabled,false);assert.equal(b.get('client').value,'corporate');
 b.pending[1].resolve({ok:true,status:200,json:async()=>({reviewSnapshot:{alertId:'a',scoredAt:100,scheduleBinding:'a'.repeat(64),reviewRevision:'c'.repeat(64)},engineVersion:'STALE',result:{tasks:[]},rebookingOptions:[],inventoryVerified:false,bookingActionAuthorized:false})});
 await check;assert.doesNotMatch(b.get('result').innerHTML,/STALE/);
 const fresh=b.api.run();assert.deepEqual(b.pending[2].body.sameTicketFlights,[0]);b.pending[2].resolve({ok:false,status:422,json:async()=>({})});await fresh;
});
test('context request reporting stale itinerary closes review; switched booking is not cleared by late response',async()=>{
 const b=browser();await b.api.load();b.api.openCheck('a');
 const p=b.api.loadContext();b.pending[0].resolve({ok:false,status:409,json:async()=>({error:'changed'})});await p;
 assert.equal(b.get('check').hidden,true);assert.equal(b.get('load-context').disabled,false);assert.match(b.get('review-notice').textContent,/changed/);
 b.api.openCheck('a');const old=b.api.loadContext();b.api.openCheck('b');
 b.pending[1].resolve({ok:false,status:404,json:async()=>({})});await old;
 assert.equal(b.get('check').hidden,false);assert.equal(b.get('load-context').disabled,false);
});

test('same-time evidence correction clears private draft, scope and pending rules response on refresh',async()=>{
 const b=browser();await b.api.load();b.api.openCheck('a');
 b.get('ticket').value='{"private":"old draft"}';b.get('client').value='old client';
 const pending=b.api.run();
 b.setRoster([{...card(),headline:'Corrected evidence',reasons:['Revised source'],risk:{cancellation:0.2}},card('b',200,'b'.repeat(64))]);
 await b.api.load();
 assert.equal(b.get('check').hidden,true);assert.equal(b.get('ticket').value,'');
 assert.equal(b.get('client').value,'');assert.equal(b.get('options').value,'');
 assert.match(b.get('review-notice').textContent,/changed or expired/);
 b.pending[0].resolve({ok:true,json:async()=>({reviewSnapshot:{alertId:'a',scoredAt:100,scheduleBinding:'a'.repeat(64),reviewRevision:'c'.repeat(64)},engineVersion:'OLD_EVIDENCE',result:{tasks:[]},rebookingOptions:[],inventoryVerified:false,bookingActionAuthorized:false})});
 await pending;
 assert.doesNotMatch(b.get('result').innerHTML,/OLD_EVIDENCE/);
 b.api.openCheck('a');assert.equal(b.get('check').hidden,false);
});

test('equivalent refresh preserves a draft, but same-time source correction removes reviewed alternatives',async()=>{
 const b=browser();await b.api.load();b.api.openCheck('a');
 b.get('client').value='draft';
 b.setRoster([card(),card('b',200,'b'.repeat(64))]);await b.api.load();
 assert.equal(b.get('check').hidden,false);assert.equal(b.get('client').value,'draft');
 const run=b.api.run();
 b.pending[0].resolve({ok:true,json:async()=>({reviewSnapshot:{alertId:'a',scoredAt:100,scheduleBinding:'a'.repeat(64),reviewRevision:'c'.repeat(64)},inventoryVerified:false,bookingActionAuthorized:false,
  engineVersion:'rules',status:'ADVISOR_ONLY_AGENT_VERIFIES',result:{options:[],tasks:[]},
  rebookingOptions:[{optionId:'REVIEW-OLD',segments:[],headline:'Old review',checks:[],inventoryVerified:false,bookable:false,actionAuthorized:false}]})});
 await run;assert.match(b.get('alerts').innerHTML,/REVIEW-OLD/);
 b.setRoster([{...card(),frozenHorizons:[{horizon:'T6',risk:0.3}]},card('b',200,'b'.repeat(64))]);await b.api.load();
 assert.equal(b.get('check').hidden,true);assert.doesNotMatch(b.get('alerts').innerHTML,/REVIEW-OLD/);
});

test('same-time refresh rejects late itinerary context response and clears selected scope',async()=>{
 const b=browser();await b.api.load();b.api.openCheck('a');
 const pending=b.api.loadContext();
 b.setRoster([{...card(),rulesCheck:{...card().rulesCheck,causeNote:'Corrected cause'}},card('b',200,'b'.repeat(64))]);
 await b.api.load();
 b.pending[0].resolve({ok:true,json:async()=>({reviewSnapshot:{alertId:'a',scoredAt:100,scheduleBinding:'a'.repeat(64),reviewRevision:'c'.repeat(64)},affectedFlight:0,
 segments:[{index:0,carrier:'AA',flightNumber:'123',origin:'STL',dest:'ORD',date:'2026-12-28',departureLocal:'07:00'}],ticketMembershipVerified:false,bookingActionAuthorized:false})});
 await pending;
 assert.equal(b.get('check').hidden,true);assert.equal(b.get('ticket-segments').innerHTML,'');
 assert.equal(b.get('load-context').disabled,false);
});

test('review revision rejects same-time corrections and ignores a forged embedded token',()=>{
 const a=card(),rev=advisorReviewRevision(a),body={alertId:a.id,expectedScheduleBinding:a.rulesCheck.scheduleBinding,expectedScoredAt:a.scoredAt,expectedReviewRevision:rev};
 assert.equal(advisorReviewRevision({...a,reviewRevision:'f'.repeat(64)}),rev);
 assert.equal(matchesAdvisorReview(a,body),true);
 assert.equal(matchesAdvisorReview(a,{...body,expectedReviewRevision:undefined}),false);
 assert.equal(matchesAdvisorReview({...a,reviewRevision:rev,frozenHorizons:[{risk:.4}]},body),false);
});

test('advisor JSON refuses duplicate decoded keys at any depth without confusing quoted text or sibling objects',()=>{
 const parse=s=>parseAdvisorReviewBody(Buffer.from(s));
 const good='{"alertId":"a","ticket":{"cabin":"economy","note":"quote: \\"{x}\\""},"options":[{"id":"a"},{"id":"b"}]}';
 assert.equal(parse(good).ticket.note,'quote: "{x}"');
 assert.equal(parse(good).options.length,2);
 for(const bad of [
  '{"alertId":"a","alertId":"b"}',
  '{"alertId":"a","\\u0061lertId":"b"}',
  '{"alertId":"a","ticket":{"cabin":"economy","\\u0063abin":"business"}}',
  '{"alertId":"a","options":[{"id":"x","id":"y"}]}',
  '{"alertId":"a","ticket":{"x":{"__proto__":1,"__proto__":2}}}',
  '{"alertId":"a","ticket":'+ '['.repeat(33)+'0'+']'.repeat(33)+'}',
  '{"alertId":"'+ 'a'.repeat(65536)+'"}'
 ])assert.equal(parse(bad),null);
});
