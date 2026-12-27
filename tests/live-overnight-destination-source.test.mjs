import test from 'node:test';
import assert from 'node:assert/strict';
import {buildInput,logFeatures,scheduleBoardCovered} from '../server/live/inputs.mjs';
const M=60_000,T=Date.parse('2026-12-22T21:00:00Z');
const target={key:'WN999|STL|2026-12-22',flight:'WN999',carrier:'WN',
  origin:'STL',dest:'DEN',originTz:'UTC',destTz:'UTC',
  schedDep:Date.parse('2026-12-22T23:00:00Z'),
  schedArr:Date.parse('2026-12-23T02:00:00Z'),seenAt:T};
const prevDayArrival={key:'WN555|LAS|2026-12-22',flight:'WN555',
  carrier:'WN',origin:'LAS',dest:'DEN',originTz:'UTC',destTz:'UTC',
  schedDep:Date.parse('2026-12-22T18:30:00Z'),
  schedArr:Date.parse('2026-12-22T20:00:00Z'),
  actDep:Date.parse('2026-12-22T18:40:00Z'),
  actArr:Date.parse('2026-12-22T20:10:00Z'),
  status:'Arrived',seenAt:T-15*M,cancelled:false};
test('overnight forecast cannot use prior-service-day destination arrivals',()=>{
 const z=buildInput({T,target,network:[prevDayArrival],log:[],covered:()=>true});
 assert.equal(z.input.counts.d_arr_today.n,0);
 assert.equal(z.input.counts.d_arr_hour.n,0);
 assert.equal(z.input.counts.d_today.n,0);
});
test('next-day destination arrival board coverage is independently required',()=>{
 const covered=(apt,date)=>apt==='STL'||(apt==='DEN'&&date==='2026-12-22');
 const z=buildInput({T,target,network:[prevDayArrival],log:[],covered});
 assert.ok(z.missing.includes('destination board'));
 assert.equal(z.input.counts.d_arr_today.n,null);
 assert.equal(z.input.extra.x_dest_arr_bank,null);
 const good=buildInput({T,target,network:[prevDayArrival],log:[],
   covered:(apt,date)=>covered(apt,date)||apt==='DEN'&&date==='2026-12-23'});
 assert.ok(!good.missing.includes('destination board'));
 assert.equal(good.input.counts.d_arr_today.n,0);
});

test('unpulled origin source does not become an observed zero traffic bank',()=>{
 const z=buildInput({T,target,network:[],log:[],covered:apt=>apt==='DEN'});
 assert.ok(z.missing.includes('origin board'));
 for(const k of ['o_today','o_hour','oc_today','o_arr_today','o_arr_hour'])
  assert.deepEqual(z.input.counts[k],{n:null,bad:null});
 for(const k of ['x_origin_bank','x_origin_daily_deps','x_o_canc_today',
  'x_oc_canc_today','h_origin_hour_deps','h_carrier_origin_hour_deps','h_route_day_deps'])
  assert.equal(z.input.extra[k],null,k);
 assert.equal(z.input.counts.d_today.n,0);
});
test('overnight destination departure and arrival source coverage are independent',()=>{
 const z=buildInput({T,target,network:[],log:[],
  covered:(apt,date)=>apt==='STL'||(apt==='DEN'&&date==='2026-12-23')});
 assert.ok(z.missing.includes('destination departure board'));
 assert.ok(!z.missing.includes('destination board'));
 assert.deepEqual(z.input.counts.d_today,{n:null,bad:null});
 assert.deepEqual(z.input.counts.d_hour,{n:null,bad:null});
 assert.equal(z.input.extra.x_d_canc_today,null);
 assert.equal(z.input.counts.d_arr_today.n,0);
 assert.equal(z.input.extra.x_dest_arr_bank,0);
});
test('unknown upstream aircraft cannot look like zero prior departures',()=>{
 const z=buildInput({T,target,network:[],log:[],covered:()=>true});
 assert.ok(z.missing.includes('inbound upstream source'));
 assert.deepEqual(z.input.counts.x_up_today,{n:null,bad:null});
 assert.deepEqual(z.input.counts.x_up_hour,{n:null,bad:null});
});

test('missing or invalid scheduled arrival cannot invent a destination forecast time or arrival board coverage',()=>{
 const H=60*M;
 const metar={icaoId:'KDEN',obsTime:T/1000,visib:'10+',clouds:[]};
 const taf={icaoId:'KDEN',issueTime:new Date(T-H).toISOString(),
   fcsts:[{timeFrom:(T-H)/1000,timeTo:(T+12*H)/1000,
     fcstChange:'FM',visib:'10+',clouds:[]}]};
 const point={fetchedAt:T,spc1:[],spc2:[],spc3:[],vtec:[]};
 const event={apt:'DEN',fam:'GDP',kind:'on',sig:T-H,start:T,end:T+12*H,avg:35,staff:0};
 const ctx={T,network:[prevDayArrival],log:[],covered:()=>true,
   weather:{KDEN:{metars:[metar],tafs:[taf]},KSTL:{metars:[{...metar,icaoId:'KSTL'}],tafs:[{...taf,icaoId:'KSTL'}]}},
   nws:{DEN:point,STL:point},faa:{events:[event],plans:[],complete:true,fetchedAt:T}};
 for(const schedArr of [null,undefined,NaN,Infinity,'not-a-date',target.schedDep,target.schedDep-1]){
   const z=buildInput({...ctx,target:{...target,schedArr}});
   assert.ok(z.missing.includes('destination scheduled arrival'));
   assert.deepEqual(z.input.counts.d_arr_today,{n:null,bad:null});
   assert.equal(z.input.extra.x_dest_arr_bank,null);
   assert.equal(z.input.extra.z_dst_arrhour_vs_typ,null);
   assert.equal(z.input.extra.z_pad,null);
   assert.ok(z.missing.includes('z_dst_arrhour_vs_typ'));
   assert.equal(z.input.weather.wxfd.cat,'UNKNOWN');
   assert.equal(z.input.weather.wxfd.ts,null);
   assert.equal(z.input.weather.wxd.cat,'VFR');
   assert.equal(z.input.weather.wxfo.cat,'VFR');
   assert.equal(z.input.extra.z_d_spc,null);
   assert.equal(z.input.extra.z_o_spc,0);
   assert.equal(z.input.extra.z_d_gdp,null);
   assert.equal(z.input.extra.z_d_gdp_avg,null);
   assert.equal(z.input.extra.z_d_gs,0);
   assert.equal(z.input.extra.z_d_prog24,1);
 }
 const good=buildInput({...ctx,target});
 assert.equal(good.input.weather.wxfd.cat,'VFR');
 assert.equal(good.input.extra.z_d_gdp,1);
 assert.equal(good.input.extra.z_d_gdp_avg,35);
 assert.equal(good.input.extra.z_d_spc,0);
 assert.equal(good.input.counts.d_arr_today.n,0);
});

test('direct historical feature helper handles invalid target arrival and anchors overnight comparisons to actual arrival day',()=>{
 const dates=[];
 const rows=[0,7,14,21,28].map((days,i)=>({
   ...target,key:'arrival-'+i,schedDep:target.schedDep-days*86400000,
   schedArr:target.schedArr-days*86400000,seenAt:T-1
 }));
 rows.push({...rows[0],key:'invalid',schedArr:NaN});
 const coverage=(apt,date)=>{if(apt==='DEN')dates.push(date);return true;};
 const ok=logFeatures(target,T,{log:rows,covered:coverage});
 assert.equal(ok.z.z_dst_arrhour_vs_typ,1);
 assert.ok(dates.includes('2026-12-23'));
 assert.ok(dates.includes('2026-12-16'));
 for(const schedArr of [undefined,NaN,Infinity,target.schedDep-1]){
   const z=logFeatures({...target,schedArr},T,{log:rows,covered:()=>true});
   assert.equal(z.z.z_dst_arrhour_vs_typ,null);
   assert.equal(z.z.z_pad,null);
   assert.ok(z.missing.includes('z_dst_arrhour_vs_typ'));
 }
});

test('future timetable receipt is required independently of outcome coverage',()=>{
 const next='2026-12-23', today='2026-12-22';
 const pulls=new Map([
   ['STL|'+today+'|0',{pulledAt:T-10*M}],
   ['STL|'+today+'|1',{pulledAt:T-10*M}],
   ['DEN|'+today+'|1',{pulledAt:T-10*M}]
 ]);
 const window=[target.schedArr-30*M,target.schedArr+30*M];
 const covered=(apt,date,window)=>scheduleBoardCovered(pulls,apt,date,'UTC',T,window);
 const ctx={T,target,network:[prevDayArrival],log:[],covered:()=>true,scheduleCovered:covered};
 assert.equal(covered('DEN',next,window),false);
 const missing=buildInput(ctx);
 assert.equal(missing.input.counts.d_arr_today.n,0); // no movements due
 assert.equal(missing.input.extra.x_dest_arr_bank,null);
 assert.ok(missing.missing.includes('destination schedule bank'));
 pulls.set('DEN|'+next+'|0',{pulledAt:T+M});
 assert.equal(covered('DEN',next,window),false);
 pulls.set('DEN|'+next+'|0',{pulledAt:T});
 assert.equal(covered('DEN',next,window),true);
 assert.equal(covered('DEN',next),false);
 const actual={...target,key:'arr-bank',seenAt:T,schedArr:target.schedArr+10*M};
 const good=buildInput({...ctx,network:[prevDayArrival,actual]});
 assert.equal(good.input.extra.x_dest_arr_bank,Math.log1p(1));
 assert.equal(good.input.extra.x_origin_daily_deps,Math.log1p(1));
});
test('schedule bank crossing local noon needs both half receipts while one-hour bank does not',()=>{
 const date='2026-12-22', noon=Date.parse(date+'T12:00:00Z');
 const pulls=new Map([['STL|'+date+'|1',{pulledAt:T}]]);
 assert.equal(scheduleBoardCovered(pulls,'STL',date,'UTC',T,[noon,noon+60*M-1]),true);
 assert.equal(scheduleBoardCovered(pulls,'STL',date,'UTC',T,[noon-30*M,noon+30*M]),false);
 pulls.set('STL|'+date+'|0',{pulledAt:T});
 assert.equal(scheduleBoardCovered(pulls,'STL',date,'UTC',T,[noon-30*M,noon+30*M]),true);
 assert.equal(scheduleBoardCovered(pulls,'STL',date,'UTC',T),true);
});
