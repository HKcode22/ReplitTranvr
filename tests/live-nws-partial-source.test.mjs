import test from 'node:test';
import assert from 'node:assert/strict';
import {nwsFeatures,fetchPoint,NWS_CATEGORIES} from '../server/live/nws.mjs';
import {buildInput} from '../server/live/inputs.mjs';
const T=Date.parse('2026-12-22T16:00:00Z'),X=T+2*3600_000;
const warning={issue:'2026-12-22T10:00:00Z',expire:'2026-12-23T00:00:00Z',phenomena:'WS',significance:'W'};
const outlook={utc_issue:'2026-12-22T12:00:00Z',
 utc_expire:'2026-12-23T12:00:00Z',utc_product_issue:'2026-12-22T06:00:00Z',threshold:'SLGT'};
test('NWS VTEC outage must never turn into a fabricated all-zero warning risk',()=>{
 const n=nwsFeatures({spc1:[outlook],spc2:[],spc3:[],vtec:null},X,T);
 assert.equal(n.spc,3);assert.equal(n.spcKnown,true);
 assert.equal(n.vtecKnown,false);assert.equal(n.known,false);
 for(const c of NWS_CATEGORIES)assert.equal(n[c],null);
});
test('SPC partial/failed days cannot become a confident zero even if VTEC succeeds',()=>{
 const n=nwsFeatures({spc1:null,spc2:[],spc3:[],vtec:[warning]},X,T);
 assert.equal(n.spc,null);assert.equal(n.spcKnown,false);assert.equal(n.winter,3);
 assert.equal(n.vtecKnown,true);assert.equal(n.known,false);
 const none=nwsFeatures(null,X,T);
 assert.equal(none.spc,null);assert.equal(none.winter,null);
});
test('only complete independent empty sources justify zero-value operational alert input',()=>{
 const n=nwsFeatures({spc1:[],spc2:[],spc3:[],vtec:[]},X,T);
 assert.equal(n.known,true);assert.equal(n.spc,0);assert.equal(n.winter,0);
});
test('buildInput preserves known SPC hazard and null VTEC, and separate missing groups',()=>{
 const target={key:'WN1|STL|2026-12-22',carrier:'WN',flight:'WN1',origin:'STL',dest:'DEN',
 originTz:'UTC',destTz:'UTC',schedDep:X,schedArr:X+3600_000,seenAt:T};
 const p={spc1:[outlook],spc2:[],spc3:[],vtec:null};
 const b=buildInput({T,target,nws:{STL:p,DEN:p},log:[],covered:()=>false});
 assert.equal(b.input.extra.z_o_spc,3);
 assert.equal(b.input.extra.z_o_nws_winter,null);
 assert.ok(b.missing.includes('NWS VTEC origin'));
 assert.ok(!b.missing.includes('NWS SPC origin'));
 assert.ok(b.missing.includes('NWS VTEC destination'));
 assert.ok(!b.missing.includes('NWS SPC destination'));
});
test('fetchPoint preserves successful SPC day two if SPC day one and VTEC fail',async()=>{
 // Only valid JSON responses count as positive evidence, and no real request occurs.
 const fetch=async url=>url.includes('day=2')?{ok:true,json:async()=>({outlooks:[outlook]})}:
 {ok:true,json:async()=>({})};
 const p=await fetchPoint({lat:0,lon:0},T,{fetch});
 assert.notEqual(p,null);
 assert.deepEqual(p.spc2,[outlook]);
 assert.equal(p.spc1,null);assert.equal(p.spc3,null);assert.equal(p.vtec,null);
 assert.equal(nwsFeatures(p,X,T).spc,null);
});

test('malformed NWS clocks, intervals and levels cannot silently produce a clear feature',()=>{
 const full={spc1:[outlook],spc2:[],spc3:[],vtec:[warning]};
 for(const bad of [
  {...outlook,utc_expire:'2026-02-30T00:00:00Z'},
  {...outlook,utc_product_issue:'2026-12-22T06:00:00'},
  {...outlook,utc_expire:outlook.utc_issue},
  {...outlook,utc_product_issue:outlook.utc_expire},
  {...outlook,threshold:'UNRECOGNIZED'},null
 ]){
  const p=nwsFeatures({...full,spc2:[bad]},X,T);
  assert.equal(p.spc,null);assert.equal(p.spcKnown,false);assert.equal(p.winter,3);
 }
 for(const bad of [
  {...warning,issue:'2026-12-22T25:00:00Z'},
  {...warning,expire:warning.issue},
  {...warning,significance:'Q'}, {...warning,phenomena:'UNKNOWN'},null
 ]){
  const p=nwsFeatures({...full,vtec:[bad]},X,T);
  assert.equal(p.spc,3);assert.equal(p.vtecKnown,false);
  for(const c of NWS_CATEGORIES)assert.equal(p[c],null);
 }
 const p=nwsFeatures(full,NaN,T);assert.equal(p.known,false);assert.equal(p.spc,null);
});
test('valid explicit UTC variants and unrelated VTEC codes do not invent or erase tracked hazards',()=>{
 const p=nwsFeatures({spc1:[{...outlook,utc_product_issue:'2026-12-22 06:00+00:00'}],
  spc2:[],spc3:[],vtec:[warning,{...warning,phenomena:'XX',significance:'Q'}]},X,T);
 assert.equal(p.known,true);assert.equal(p.spc,3);assert.equal(p.winter,3);
});
test('fetchPoint validates all original rows before expiry filtering and preserves other families',async()=>{
 const fetch=async url=>({ok:true,json:async()=>url.includes('vtec_events_bypoint')?{events:[warning]}:
  {outlooks:url.includes('day=1')?[{...outlook,utc_expire:'not-a-clock'}]:url.includes('day=2')?[outlook]:[]}});
 const p=await fetchPoint({lat:0,lon:0},T,{fetch,receivedAt:()=>T});
 assert.equal(p.spc1,null);assert.deepEqual(p.spc2,[outlook]);assert.deepEqual(p.vtec,[warning]);
 const v=nwsFeatures(p,X,T);assert.equal(v.spc,null);assert.equal(v.winter,3);
});
