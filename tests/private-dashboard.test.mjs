import test from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {mkdtempSync,rmSync,readFileSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {importEmail} from '../server/booking/store.mjs';
const token='O'.repeat(45),key='K'.repeat(64);
test('private dashboard cannot be accessed without local Basic auth; loads only sanitized index',async()=>{
 const root=mkdtempSync(join(tmpdir(),'travnr-dashboard-'));
 const path=join(root,'index.json');
 importEmail(readFileSync(new URL('../examples/itinerary-synthetic.eml',import.meta.url)),{path,secret:key});
 const port=21000+Math.floor(Math.random()*10000);
 const env={...process.env,PILOT_BOOKING_INDEX:path,PILOT_BOOKING_TOKEN:token,BOOKING_IMPORT_KEY:key,PILOT_BOOKING_PORT:String(port)};
 const child=spawn(process.execPath,['server/booking-server.mjs'],{cwd:process.cwd(),env,stdio:['ignore','pipe','pipe']});
 try{
  await Promise.race([once(child.stdout,'data'),once(child,'exit').then(()=>{throw Error('Private dashboard failed to start')})]);
  const base='http://127.0.0.1:'+port,headers={Authorization:'Basic '+Buffer.from('operator:'+token).toString('base64')};
  assert.equal((await fetch(base+'/api/private-trips')).status,401);
  assert.equal((await fetch(base+'/api/private-trips',{headers:{Authorization:'Bearer '+token}})).status,401);
  const res=await fetch(base+'/api/private-trips',{headers});
  assert.equal(res.status,200);
  const raw=await res.text();assert.ok(!raw.includes('discarded@example.invalid'));assert.ok(!raw.includes('DEMO-TEST'));assert.ok(raw.includes('STL'));
  const html=await (await fetch(base+'/',{headers})).text();
  assert.ok(html.includes('/dashboard.js'));
  assert.equal((await fetch(base+'/dashboard.js',{headers})).status,200);
  const h={...headers,'Content-Type':'message/rfc822','X-Travnr-Local':'1',Origin:base};
  assert.equal((await fetch(base+'/api/private-import',{method:'POST',headers:{...h,Origin:'https://evil.example'},body:'bad'})).status,403);
  const upload=await fetch(base+'/api/private-import',{method:'POST',headers:h,body:readFileSync(new URL('../examples/itinerary-synthetic.eml',import.meta.url))});
  assert.equal(upload.status,200);
  assert.equal((await upload.json()).duplicate,true);
 }finally{child.kill();rmSync(root,{recursive:true,force:true});}
});
