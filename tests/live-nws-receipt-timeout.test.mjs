// Genuine source HTTP-clock guard, tested with local synthetic transport only.
import test from 'node:test';
import assert from 'node:assert/strict';
import {performance} from 'node:perf_hooks';
import {fetchPoint,nwsFeatures} from '../server/live/nws.mjs';
const T=Date.parse('2026-12-22T16:00:00Z'),X=T+7200000;
const outlook={utc_issue:'2026-12-22T12:00:00Z',utc_expire:'2026-12-23T12:00:00Z',
  utc_product_issue:'2026-12-22T06:00:00Z',threshold:'SLGT'};

test('four blocked IEM responses cannot hang point acquisition or cause false-clear results',async()=>{
 const seen=[];
 const bad=(_url,{signal})=>{seen.push(signal);return new Promise(()=>{});};
 const started=performance.now();
 const p=await fetchPoint({lat:38,lon:-90},T,{fetch:bad,requestDeadlineMs:85,
   receivedAt:()=>T+10000});
 assert.equal(p,null);
 assert.ok(performance.now()-started<1600,'IEM source family hung after total deadline');
 assert.equal(seen.length,4,'A source timeout must not trigger a second indefinite call');
 assert.ok(seen.every(signal=>signal.aborted));
 assert.equal(nwsFeatures(p,X,T).spc,null);
});

test('healthy SPC day survives hung VTEC; HTTP receipt is never backdated to request start',async()=>{
 const seen=[],receivedAt=T+12000;
 const fetch=async(url,{signal})=>{
   seen.push({url,signal});
   if(url.includes('vtec_events_bypoint'))return {status:200,ok:true,json:()=>new Promise(()=>{})};
   return {status:200,ok:true,json:async()=>({outlooks:url.includes('day=2')?[outlook]:[]})};
 };
 const p=await fetchPoint({lat:38,lon:-90},T,{fetch,requestDeadlineMs:85,
   receivedAt:()=>receivedAt});
 assert.equal(seen.length,4);
 assert.equal(p.fetchedAt,receivedAt);
 assert.equal(p.spc1.length,0);assert.equal(p.spc2.length,1);assert.equal(p.spc3.length,0);
 assert.equal(p.vtec,null);
 const before=nwsFeatures(p,X,T);
 assert.equal(before.spcKnown,false);assert.equal(before.spc,null);
 const after=nwsFeatures(p,X,receivedAt);
 assert.equal(after.spcKnown,true);assert.equal(after.spc,3);
 assert.equal(after.vtecKnown,false);assert.equal(after.winter,null);
});

test('complete independent source families retain real hazard decoding after receipt',async()=>{
 const fetch=async url=>({status:200,ok:true,
   json:async()=>url.includes('vtec_events_bypoint')?{events:[]}:
     {outlooks:url.includes('day=1')?[outlook]:[]}});
 const p=await fetchPoint({lat:38,lon:-90},T,{fetch,receivedAt:()=>T+3000,
   requestDeadlineMs:120});
 assert.equal(p.fetchedAt,T+3000);
 assert.equal(nwsFeatures(p,X,T).known,false);
 const v=nwsFeatures(p,X,T+3000);
 assert.equal(v.known,true);assert.equal(v.spc,3);assert.equal(v.winter,0);
});

test('receiver clock reversal, invalid receipt or out-of-range deadline fails closed',async()=>{
 const fetch=async()=>({status:200,ok:true,json:async()=>({events:[],outlooks:[]})});
 for(const receiver of [()=>T-1,()=>NaN])
   await assert.rejects(fetchPoint({lat:38,lon:-90},T,{fetch,receivedAt:receiver}),
     /receiver clock reversed or invalid/);
 for(const bad of [24,30001,NaN,Infinity,-1,'9000'])
   await assert.rejects(fetchPoint({lat:38,lon:-90},T,
     {fetch,requestDeadlineMs:bad}),/Invalid bounded NWS point/);
 for(const broken of [NaN,Infinity])
   assert.equal(nwsFeatures({fetchedAt:broken,spc1:[],spc2:[],spc3:[],vtec:[]},
     X,T).known,false);
});
