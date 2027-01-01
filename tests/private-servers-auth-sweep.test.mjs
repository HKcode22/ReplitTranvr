import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {spawn} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import http from 'node:http';

const TOKEN='synthetic-sweep-token-not-a-secret-123456';
async function start(script,env,user){
 const child=spawn(process.execPath,[fileURLToPath(new URL('../server/'+script,import.meta.url))],{env:{PATH:process.env.PATH??'',...env},stdio:['ignore','pipe','pipe']});
 let out='',err='';child.stderr.on('data',b=>{err+=b});
 const port=await new Promise((res,rej)=>{
  const t=setTimeout(()=>rej(Error('startup timeout '+err.slice(0,200))),8000);
  child.once('exit',c=>{clearTimeout(t);rej(Error('exited '+c+' '+err.slice(0,200)))});
  child.stdout.on('data',b=>{out+=b;const m=out.match(/http:\/\/127\.0\.0\.1:(\d+)/);if(m){clearTimeout(t);res(Number(m[1]))}});
 });
 return {child,port,user};
}
// Raw request so paths such as /../ and odd methods are sent exactly as written.
const raw=(port,method,path,headers={},body)=>new Promise((res,rej)=>{
 const r=http.request({host:'127.0.0.1',port,method,path,headers},x=>{let b='';x.on('data',c=>b+=c);x.on('end',()=>res({status:x.statusCode,headers:x.headers,body:b}))});
 r.on('error',rej);if(body)r.write(body);r.end();
});
const basic=(u,p)=>'Basic '+Buffer.from(u+':'+p).toString('base64');
const ROUTES=[['GET','/'],['GET','/api/alerts'],['GET','/api/status'],['GET','/api/board-alternatives?alertId=x'],['POST','/api/rules-check'],['POST','/api/review-context'],
 ['GET','/api/private-trips'],['POST','/api/private-import'],['POST','/api/rules'],['GET','/advisor.js'],['GET','/dashboard.js'],['GET','/nonexistent'],['GET','/../../etc/passwd'],['GET','/%2e%2e/%2e%2e/etc/passwd'],['PUT','/api/alerts'],['DELETE','/api/alerts'],['OPTIONS','/api/alerts'],['TRACE','/']];
const BAD=[{},{authorization:'Basic'},{authorization:'Bearer '+TOKEN},{authorization:basic('advisor','wrong-'+TOKEN)},{authorization:basic('operator',TOKEN.slice(0,-1))},
 {authorization:basic('',TOKEN)},{authorization:'Basic !!!not-base64!!!'},{authorization:basic('advisor',TOKEN+'x')}];

for(const [name,script,user,envFor] of [
 ['advisor','advisor-server.mjs','advisor',d=>({ADVISOR_TOKEN:TOKEN,ADVISOR_HOST:'127.0.0.1',ADVISOR_PORT:'0',LIVE_DATA_DIR:join(d,'live'),LIVE_STORE:'fs',PILOT_BOOKING_INDEX:join(d,'index.json')})],
 ['booking','booking-server.mjs','operator',d=>({PILOT_BOOKING_TOKEN:TOKEN,PILOT_BOOKING_PORT:String(20000+Math.floor(Math.random()*20000)),BOOKING_IMPORT_KEY:'k'.repeat(40),PILOT_BOOKING_INDEX:join(d,'index.json')})]]){
 test(`${name} private server refuses every route, method and malformed credential without credentials (no data, no stack, hardened headers)`,{timeout:30000},async()=>{
  const dir=mkdtempSync(join(tmpdir(),'travnr-sweep-'));writeFileSync(join(dir,'index.json'),JSON.stringify({schema:'travnr-private-trip-index-v1',trips:[]}),{mode:0o600});
  const env=envFor(dir);const s=await start(script,env,user);
  try{
   for(const [m,p] of ROUTES)for(const h of BAD){
    const r=await raw(s.port,m,p,h);
    assert.equal(r.status,401,`${m} ${p} with ${JSON.stringify(h).slice(0,60)} must be 401, got ${r.status}`);
    assert.equal(r.body.includes('trips')||r.body.includes('alerts')||/at .*\.mjs/.test(r.body),false,'no data or stack in 401');
    assert.match(String(r.headers['www-authenticate']||''),/^Basic realm=/);
    assert.equal(r.headers['x-content-type-options'],'nosniff');assert.equal(r.headers['cache-control'],'no-store');
    assert.match(String(r.headers['content-security-policy']||''),/default-src 'none'/);
   }
   // Correct credentials never reveal filesystem content for traversal paths.
   const ok=basic(user,TOKEN);
   for(const p of ['/../../etc/passwd','/%2e%2e/%2e%2e/etc/passwd','/..%2f..%2fetc%2fpasswd']){
    const r=await raw(s.port,'GET',p,{authorization:ok});
    assert.equal(r.body.includes('root:'),false,'traversal must not read files');
    assert.notEqual(r.status,500);
   }
   // Oversized authenticated POST without the same-page marker is refused before any processing.
   const big=await raw(s.port,'POST','/api/rules-check',{authorization:ok,'content-type':'application/json'},'x'.repeat(200000)).catch(e=>({status:0,error:e}));
   assert.ok([0,400,403,404,413,415].includes(big.status),'oversized unmarked POST must be refused, got '+big.status);
  }finally{s.child.kill()}
 });
}
