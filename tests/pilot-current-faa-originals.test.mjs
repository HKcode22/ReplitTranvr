import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {captureCurrentFaa,verifyCurrentFaa} from '../scripts/capture-current-faa-originals.mjs';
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
 }finally{rmSync(root,{recursive:true,force:true})}
});
