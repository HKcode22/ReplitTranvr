import test from 'node:test';
import assert from 'node:assert/strict';
import {parseAdvisory,faaFeatures,fetchAdvisories} from '../server/live/faa.mjs';
import {buildInput} from '../server/live/inputs.mjs';
const H=3_600_000,T=Date.parse('2026-12-22T16:00:00Z'),dep=T+2*H;
const base={origin:'SEA',dest:'SFO',T,dep,arr:dep+H};
const header='ATCSCC ADVZY 002 SEA/ZSE 12/22/2026 CDM GROUND STOP';
const signature=['SIGNATURE:','26/12/22 14:00'];
test('missing FAA period bounds never fabricated from signature or three-hour defaults',()=>{
 const original=parseAdvisory([header,...signature]).events;
 assert.equal(original.length,1);
 assert.equal(original[0].start,null);assert.equal(original[0].end,null);
 const z=faaFeatures({events:original,plans:[]},base);
 assert.equal(z.z_o_gs,null);
 assert.equal(z.z_o_gs_age,2);
 assert.equal(z.z_o_gs_avg,null);
});
test('valid explicit FAA interval and issued explicit cancellation preserve positive and negative facts',()=>{
 const original=parseAdvisory([header,'GROUND STOP PERIOD: 22/1700Z - 22/2000Z',...signature]).events;
 const z=faaFeatures({events:original,plans:[]},base);
 assert.equal(z.z_o_gs,1);
 const cnx=parseAdvisory([header+' CNX','GS CNX PERIOD: 22/1500Z - 22/1900Z',
 'SIGNATURE:','26/12/22 15:00']).events;
 const newer=faaFeatures({events:[...original,...cnx],plans:[]},base);
 assert.equal(newer.z_o_gs,0);
});
test('contradictory same-signature FAA updates are missing, not random list-order truth',()=>{
 const e=parseAdvisory([header,'GROUND STOP PERIOD: 22/1700Z - 22/2000Z',...signature]).events[0];
 const f={...e,kind:'cnx'};
 for(const events of [[e,f],[f,e]])assert.equal(faaFeatures({events,plans:[]},base).z_o_gs,null);
});
test('failed FAA requests mark ALL absent program and plan inputs unknown rather than hazard zero',()=>{
 const complete=faaFeatures({events:[],plans:[]},base);
 const partial=faaFeatures({events:[],plans:[],failed:1,complete:false},base);
 assert.equal(complete.z_o_gs,0);
 assert.equal(partial.z_o_gs,null);
 assert.equal(partial.z_o_prog24,null);
 assert.equal(partial.z_nas_prog3h,null);
 assert.equal(partial.z_o_plan,null);
 const target={key:'WN1|SEA|2026-12-22',carrier:'WN',flight:'WN1',origin:'SEA',
 dest:'SFO',schedDep:dep,schedArr:dep+H,originTz:'UTC',destTz:'UTC',seenAt:T};
 const built=buildInput({T,target,faa:{events:[],plans:[],failed:1,complete:false},
 covered:()=>false,log:[]});
 assert.equal(built.input.extra.z_o_gs,null);
 assert.ok(built.missing.includes('FAA advisories'));
});
test('a detail-page budget truncation does not become a complete FAA feed',async()=>{
 const fetch=async url=>({ok:true,text:async()=>url.includes('adv_list')?datedList(new URL(url).searchParams.get('date')):'<html></html>'});
 const r=await fetchAdvisories(T,{fetch,maxPages:0});
 assert.equal(r.truncated,true);
 assert.equal(r.complete,false);
 assert.equal(faaFeatures(r,base).z_o_gs,null);
});

function datedList(day){
 const key=day.slice(5,7)+day.slice(8,10)+day.slice(0,4);
 return '<h1>ATCSCC ADVISORIES FOR '+day+'</h1><tr><td><a href="/adv/adv_otherdis?adv_date='+key+'&amp;advn=2">2</a></td><td>SEA GROUND STOP</td></tr>';
}
test('FAA original identity rejects impossible civil clocks, conflicting signatures and wrong signature date',()=>{
 for(const sig of ['26/02/30 14:00','26/12/22 25:00','26/12/22 14:60','26/12/21 14:00'])
  assert.equal(parseAdvisory([header,'SIGNATURE:',sig]).events.length,0);
 assert.equal(parseAdvisory([header,...signature,'SIGNATURE:','26/12/22 14:01']).events.length,0);
 assert.equal(parseAdvisory([header.replace('12/22/2026','02/30/2026'),...signature]).events.length,0);
 for(const token of ['22/2500Z','22/1760Z','22/2400Z']){
  const e=parseAdvisory([header,'GROUND STOP PERIOD: '+token+' - 22/2000Z',...signature]).events[0];
  assert.equal(e.start,null);assert.equal(faaFeatures({events:[e],plans:[]},base).z_o_gs,null);
 }
});
test('HTTP success wrong-date, incomplete index, wrong advisory number and malformed cached detail are unknown FAA coverage',async()=>{
 const response=html=>({ok:true,text:async()=>html});
 const cases=[
  {fetch:async()=>response('<html>maintenance</html>')},
  {fetch:async url=>response(url.includes('adv_list')?datedList('2026-12-21'):'<html>error</html>')},
  {fetch:async url=>response(url.includes('adv_list')?datedList(new URL(url).searchParams.get('date')).replace('>2</a>','>3</a>'):'<html>error</html>')},
  {fetch:async url=>response(url.includes('adv_list')?datedList(new URL(url).searchParams.get('date')):[header.replace('002','003'),...signature].map(x=>'<p>'+x+'</p>').join(''))},
  {fetch:async url=>response(datedList(new URL(url).searchParams.get('date'))),cache:{get:async()=>['bad'],set:async()=>{throw Error('must not cache')}}}
 ];
 for(const options of cases){
  const r=await fetchAdvisories(T,{...options,receivedAt:()=>T});
  assert.equal(r.complete,false);assert.ok(r.failed>0);
  assert.equal(faaFeatures(r,base).z_o_gs,null);
 }
});
