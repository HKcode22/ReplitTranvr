import test from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {once} from 'node:events';
import {diagnosePort} from '../scripts/diagnose-preview.mjs';
test('read-only preview port diagnosis distinguishes stale 404, current pilot, unrelated and vacant port',async()=>{
 for(const [code,payload,expected] of [
  [404,'Not found','HTTP_LISTENER_WITHOUT_CURRENT_HEALTH_ROUTE'],
  [200,JSON.stringify({service:'travnr-independent-pilot',mode:'RESEARCH_ONLY_NO_LIVE_ALERTS',modelVerified:true}),'CURRENT_PILOT_HEALTH_ENDPOINT'],
  [200,JSON.stringify({service:'different-service'}),'OTHER_OR_UNHEALTHY_HTTP_LISTENER']
 ]){
  let requests=0;
  const srv=createServer((req,res)=>{requests++;assert.equal(req.url,'/healthz');res.writeHead(code);res.end(payload)});
  await new Promise(resolve=>srv.listen(0,'127.0.0.1',resolve));
  try{
   const p=srv.address().port,found=await diagnosePort(p);
   assert.equal(found.status,expected);
   assert.equal(requests,1);
   if(expected==='CURRENT_PILOT_HEALTH_ENDPOINT')assert.equal(found.modelVerified,true);
  }finally{srv.close();await once(srv,'close');}
 }
});
test('port diagnosis rejects remote, privileged and invalid ports',async()=>{
 for(const port of [0,80,65536,-1,8799.5,'https://outside.example'])
  await assert.rejects(()=>diagnosePort(port),/Local port required/);
});
