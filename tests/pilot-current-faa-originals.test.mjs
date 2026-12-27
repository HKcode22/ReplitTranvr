import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync,writeFileSync,readFileSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {captureCurrentFaa,verifyCurrentFaa} from '../scripts/capture-current-faa-originals.mjs';
import {inspectAdvisoryDetailOriginal} from '../server/live/faa.mjs';
const url='https://www.fly.faa.gov/adv/adv_list?whichAdvisories=ATCSCC&advisoryCategory=All&date=2026-12-25';
const clock=()=>Date.parse('2026-12-25T23:00:00Z');
const collect=async(_,{fetch})=>{await fetch(url);return {complete:true,pagesFetched:0,failed:0,truncated:false,events:[],plans:[]}};
test('bounded public source originals are written once and independently rehashed',async()=>{
 const root=mkdtempSync(join(tmpdir(),'pilot-faa-'));
 try{
  const dir=join(root,'source');
  const report=await captureCurrentFaa(dir,{clock,collect,transport:async(u,o)=>{assert.equal(u,url);assert.equal(o.redirect,'error');return new Response('original test fixture')}});
  assert.equal(report.retainedOriginals,1);assert.equal(report.actualFlights,0);
  assert.equal(verifyCurrentFaa(dir).parser.complete,true);
  const manifest=join(dir,'manifest.json'),original=readFileSync(manifest,'utf8');
  const swapped=JSON.parse(original);
  swapped.attempts[0].textEncoding='windows-1252-fallback';
  writeFileSync(manifest,JSON.stringify(swapped));
  assert.throws(()=>verifyCurrentFaa(dir),/FAA_RECEIPT_ENCODING_REFUSED/);
  writeFileSync(manifest,original);
  writeFileSync(join(dir,'response-001.html'),'modified');
  assert.throws(()=>verifyCurrentFaa(dir),/FAA_ORIGINAL_/);
 }finally{rmSync(root,{recursive:true,force:true})}
});
test('oversized or inaccessible sources stay unavailable, never complete zero-program coverage',async()=>{
 const root=mkdtempSync(join(tmpdir(),'pilot-faa-'));
 try{
  const report=await captureCurrentFaa(join(root,'source'),{clock,transport:async()=>new Response('x'.repeat(512*1024+1)),
   collect:async(_,{fetch})=>{await assert.rejects(()=>fetch(url),/FAA_BODY_LIMIT/);await assert.rejects(()=>fetch('https://example.com/'),/FAA_SOURCE_SCOPE_REFUSED/);
    return {complete:false,pagesFetched:0,failed:1,truncated:false,events:[],plans:[]}}});
  assert.equal(report.retainedOriginals,0);assert.equal(report.parser.complete,false);
  assert.equal(report.attempts[0].bodySha256,null);
  assert.equal(report.attempts[0].failurePhase,'BODY_STREAM');
  assert.deepEqual(report.failureCounts,{BODY_LIMIT:1});
  assert.deepEqual(verifyCurrentFaa(join(root,'source')).failureCounts,{BODY_LIMIT:1});
 }finally{rmSync(root,{recursive:true,force:true})}
});
test('readback rejects changed failure accounting and a forged complete source claim',async()=>{
 const root=mkdtempSync(join(tmpdir(),'pilot-faa-'));
 try{
  const dir=join(root,'source');
  await captureCurrentFaa(dir,{clock,transport:async()=>new Response('unavailable',{status:503}),
   collect:async(_,{fetch})=>{await assert.rejects(()=>fetch(url));
    return {complete:false,pagesFetched:0,failed:1,truncated:false,events:[],plans:[]}}});
  const path=join(dir,'manifest.json'),original=JSON.parse(readFileSync(path,'utf8'));
  assert.deepEqual(original.failureCounts,{HTTP_OR_BODY_UNAVAILABLE:1});
  assert.equal(original.attempts[0].httpStatus,503);
  assert.equal(original.attempts[0].failurePhase,'HTTP_RESPONSE');
  writeFileSync(path,JSON.stringify({...original,failureCounts:{}}));
  assert.throws(()=>verifyCurrentFaa(dir),/FAA_AGGREGATE_REFUSED/);
  writeFileSync(path,JSON.stringify({...original,parser:{...original.parser,complete:true}}));
  assert.throws(()=>verifyCurrentFaa(dir),/FAA_AGGREGATE_REFUSED/);
 }finally{rmSync(root,{recursive:true,force:true})}
});
test('HTTP 200 body stream failure is preserved as an incomplete receipt',async()=>{
 const root=mkdtempSync(join(tmpdir(),'pilot-faa-'));
 try{
  const dir=join(root,'source');
  const report=await captureCurrentFaa(dir,{clock,
   transport:async()=>({ok:true,status:200,body:{getReader:()=>({read:async()=>{throw new TypeError('stream terminated')},
    releaseLock(){},cancel:async()=>{}})}}),
   collect:async(_,{fetch})=>{await assert.rejects(()=>fetch(url),/stream terminated/);
    return {complete:false,pagesFetched:0,failed:1,truncated:false,events:[],plans:[]}}});
  assert.equal(report.attempts[0].httpStatus,200);
  assert.equal(report.attempts[0].errorCode,'BODY_STREAM');
  assert.equal(report.attempts[0].failurePhase,'BODY_STREAM');
  assert.deepEqual(verifyCurrentFaa(dir).failureCounts,{BODY_STREAM:1});
 }finally{rmSync(root,{recursive:true,force:true})}
});

test('legacy non-UTF8 FAA HTML is retained byte-exactly with explicit non-authoritative fallback',async()=>{
 const root=mkdtempSync(join(tmpdir(),'pilot-faa-'));
 try{
  const dir=join(root,'source');
  const raw=Buffer.from([0x3c,0x70,0x3e,0x93,0x41,0x94,0x3c,0x2f,0x70,0x3e]);
  let decoded='';
  const report=await captureCurrentFaa(dir,{clock,
   transport:async()=>new Response(raw,{headers:{'content-type':'text/html'}}),
   collect:async(_,{fetch})=>{
    const r=await fetch(url);
    decoded=await r.text();
    return {complete:true,pagesFetched:1,failed:0,truncated:false,events:[],plans:[]};
   }});
  assert.equal(decoded,'<p>“A”</p>');
  assert.equal(report.retainedOriginals,1);
  assert.equal(report.attempts[0].textEncoding,'windows-1252-fallback');
  assert.deepEqual(readFileSync(join(dir,'response-001.html')),raw);
  assert.equal(verifyCurrentFaa(dir).attempts[0].bodySha256,report.attempts[0].bodySha256);
  const path=join(dir,'manifest.json');
  const forged=JSON.parse(readFileSync(path,'utf8'));
  forged.attempts[0].textEncoding='utf-16';
  writeFileSync(path,JSON.stringify(forged));
  assert.throws(()=>verifyCurrentFaa(dir),/FAA_RECEIPT_REFUSED/);
  forged.attempts[0].textEncoding='utf-8';
  writeFileSync(path,JSON.stringify(forged));
  assert.throws(()=>verifyCurrentFaa(dir),/FAA_RECEIPT_ENCODING_REFUSED/);
 }finally{rmSync(root,{recursive:true,force:true})}
});

test('detail classification distinguishes valid identity, header gap and wrong advisory identity',()=>{
 const html='<pre>ADVZY 1 KATL 12/25/2026 GROUND STOP\nSIGNATURE:\n26/12/25 23:00</pre>';
 assert.equal(inspectAdvisoryDetailOriginal(html,'2026-12-25',1),'IDENTITY_MATCH');
 assert.equal(inspectAdvisoryDetailOriginal(html.replace('26/12/25','25/12/25'),'2026-12-25',1),'SIGNATURE_OR_DATE_UNQUALIFIED');
 assert.equal(inspectAdvisoryDetailOriginal(html,'2026-12-24',1),'DAY_MISMATCH');
 assert.equal(inspectAdvisoryDetailOriginal(html,'2026-12-25',2),'NUMBER_MISMATCH');
 assert.equal(inspectAdvisoryDetailOriginal('<html>No advisory</html>','2026-12-25',1),'HEADER_UNQUALIFIED');
 assert.equal(inspectAdvisoryDetailOriginal('<pre>ADVZY 1 KATL 12/25/2026 GROUND STOP</pre>','2026-12-25',1),'SIGNATURE_OR_DATE_UNQUALIFIED');
 assert.throws(()=>inspectAdvisoryDetailOriginal(html,'not-a-day',1),/FAA_DETAIL_DIAGNOSTIC_SCOPE/);
});
test('FAA retained detail gap summary is derived from original bytes and refuses count tampering',async()=>{
 const root=mkdtempSync(join(tmpdir(),'pilot-faa-detail-'));
 try{
  const dir=join(root,'source'),detail='https://www.fly.faa.gov/adv/adv_otherdis?adv_date=12252026&advn=1';
  const report=await captureCurrentFaa(dir,{clock,
   transport:async()=>new Response('<html>unqualified detail</html>'),
   collect:async(_,{fetch})=>{
    await fetch(detail);
    return {complete:false,pagesFetched:1,failed:1,truncated:false,events:[],plans:[]};
   }});
  assert.deepEqual(report.parser.detailIdentityCounts,{HEADER_UNQUALIFIED:1});
  assert.deepEqual(verifyCurrentFaa(dir).parser.detailIdentityCounts,{HEADER_UNQUALIFIED:1});
  const path=join(dir,'manifest.json'),forged=JSON.parse(readFileSync(path,'utf8'));
  forged.parser.detailIdentityCounts={IDENTITY_MATCH:1};
  writeFileSync(path,JSON.stringify(forged));
  assert.throws(()=>verifyCurrentFaa(dir),/FAA_AGGREGATE_REFUSED/);
  forged.parser.detailIdentityCounts={HEADER_UNQUALIFIED:1};
  forged.parser.failed=0;forged.parser.complete=true;
  writeFileSync(path,JSON.stringify(forged));
  assert.throws(()=>verifyCurrentFaa(dir),/FAA_AGGREGATE_REFUSED/);
 }finally{rmSync(root,{recursive:true,force:true})}
});

test('real FAA MMDDYYYY URL maps to a verified detail identity, not a fabricated date mismatch',async()=>{
 const root=mkdtempSync(join(tmpdir(),'pilot-faa-date-'));
 try{
  const dir=join(root,'source');
  const detail='https://www.fly.faa.gov/adv/adv_otherdis?adv_date=12252026&advn=1';
  const html='<pre>ADVZY 1 KATL 12/25/2026 GROUND STOP\nSIGNATURE:\n26/12/25 23:00</pre>';
  const report=await captureCurrentFaa(dir,{clock,
   transport:async()=>new Response(html),
   collect:async(_,{fetch})=>{
    await fetch(detail);
    return {complete:true,pagesFetched:1,failed:0,truncated:false,events:[],plans:[]};
   }});
  assert.deepEqual(report.parser.detailIdentityCounts,{IDENTITY_MATCH:1});
  assert.equal(report.parser.complete,true);
  assert.deepEqual(verifyCurrentFaa(dir).parser.detailIdentityCounts,{IDENTITY_MATCH:1});
 }finally{rmSync(root,{recursive:true,force:true})}
});

test('bounded two-day FAA collection admits signed operations plan but never fetches routing-only RMD',async()=>{
 const root=mkdtempSync(join(tmpdir(),'pilot-faa-e2e-'));
 try{
  const at=()=>Date.parse('2026-12-26T06:00:00Z'),origin='https://www.fly.faa.gov';
  const href=(d,n)=>'/adv/adv_otherdis?adv_date='+d+'&advn='+n;
  const row=(d,n,title)=>'<tr><td><a href="'+href(d,n).replace('&','&amp;')+'">'+n+'</a></td><td>'+title+'</td></tr>';
  const list=(day,rows)=>'<h1>ATCSCC ADVISORIES FOR '+day+'</h1><table>'+rows+'</table>';
  const blobs=new Map([
   [origin+'/adv/adv_list?whichAdvisories=ATCSCC&advisoryCategory=All&date=2026-12-26',
    list('2026-12-26',row('12262026',6,'ROUTE RMD /FL')+row('12262026',25,'OPERATIONS PLAN'))],
   [origin+'/adv/adv_list?whichAdvisories=ATCSCC&advisoryCategory=All&date=2026-12-25',
    list('2026-12-25',row('12252026',2,'MCO GROUND STOP'))],
   [origin+href('12262026',25),
    '<pre>ATCSCC ADVZY 025 DCC 12/26/2026 OPERATIONS PLAN\nTERMINAL PLANNED:\nAFTER 1500 -ASE/EGE GROUND STOP/DELAY PROGRAM POSSIBLE\nEN ROUTE CONSTRAINTS:\n26/12/26 01:13  DCCOPS.lxstn35</pre>'],
   [origin+href('12252026',2),
    '<pre>ATCSCC ADVZY 002 MCO/ZJX 12/25/2026 CDM GROUND STOP\nGROUND STOP PERIOD: 25/1600Z - 25/1700Z\nSIGNATURE:\n26/12/25 14:01</pre>']
  ]);
  const requested=[];
  const result=await captureCurrentFaa(join(root,'source'),{clock:at,transport:async url=>{
   requested.push(url);
   if(!blobs.has(url))throw Error('UNEXPECTED_PUBLIC_SOURCE_TEST_REQUEST');
   return new Response(blobs.get(url));
  }});
  assert.equal(requested.length,4);
  assert.equal(requested.some(url=>url.includes('adv_date=12262026&advn=6')),false);
  assert.equal(result.parser.complete,true);
  assert.equal(result.parser.failed,0);
  assert.equal(result.parser.planRows,2);
  assert.equal(result.parser.eventRows,1);
  assert.equal(result.parser.pagesFetched,2);
  assert.deepEqual(result.parser.detailIdentityCounts,{IDENTITY_MATCH:2});
  assert.equal(verifyCurrentFaa(join(root,'source')).parser.complete,true);
 }finally{rmSync(root,{recursive:true,force:true})}
});
