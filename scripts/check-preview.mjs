#!/usr/bin/env node
// Local preview end-to-end status: transport + registered-model response + synthetic UI.
// Checks the *running* Node process, not the Replit Run button/production deployment.
import assert from 'node:assert/strict';
const base=new URL(process.argv[2]||'http://127.0.0.1:8800');
if(!['http:'].includes(base.protocol)||!['127.0.0.1','localhost','[::1]'].includes(base.hostname)||
 base.username||base.password||base.search||base.hash||base.pathname!=='/' )
 throw Error('Preview checker accepts a local HTTP origin only');
const call=async(path,opt)=>{
 const a=new AbortController();const timer=setTimeout(()=>a.abort(),5000);
 try{
  const res=await fetch(new URL(path,base),{...opt,signal:a.signal});
  if(!res.ok)throw Error(path+' returned HTTP '+res.status);
  return res;
 }finally{clearTimeout(timer);}
};
try{
 const health=await (await call('/healthz')).json();
 assert.equal(health.service,'travnr-independent-pilot');
 assert.equal(health.mode,'RESEARCH_ONLY_NO_LIVE_ALERTS');
 assert.equal(health.customerReady,false);
 const model=await (await call('/api/model-info')).json();
 assert.equal(model.customerReady,false);
 assert.equal(model.liveStatus,false);
 assert.equal(model.requiresToken,false,'This is not the anonymous public demo');
 const page=await (await call('/')).text();
 assert.ok(page.includes('HISTORICAL')||page.includes('historical'));
 assert.ok(page.includes('Agency dashboard concept'));
 assert.ok(page.includes('Actual ML experiments'));
 const research=await (await call('/research')).text();
 assert.ok(research.includes('What actually trained?'));
 assert.ok(research.includes('0.163130'));
 assert.ok(research.includes('not</strong> the newer CatBoost'));
 assert.ok(research.includes('No customer-grade forecasts'));
 const preview=await (await call('/agency-preview')).text();
 assert.ok(preview.includes('SYNTHETIC ONLY'));
 for(const p of ['/demo.js','/demo.css','/agency-preview.css'])await call(p);
 const flight={FlightDate:'2026-12-21',Reporting_Airline:'AA',Origin:'STL',Dest:'BOS',CRSDepTime:'0615',Distance:'1031'};
 const result=await (await call('/score',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(flight)})).json();
 assert.equal(result.explanation.liveForecast,false);
 assert.equal(result.advisorReviewSuggested,false);
 console.log(JSON.stringify({status:'PILOT_PREVIEW_PASS',origin:base.origin,serverMode:health.mode,
  modelVerified:model.verified,modelRunId:model.runId??null,scoring:'HISTORICAL_ONLY',
  agencyPreview:'SYNTHETIC_ONLY',liveProvider:false},null,2));
}catch(e){
 console.error('PILOT_PREVIEW_FAIL: '+e.message);
 console.error('Check the actual listener at '+base.origin+'. Run npm run preview:diagnose; if 8800 is vacant run npm run sunday:selftest, or launch npm run demo:public in a dedicated Shell to keep the website open.');
 process.exitCode=1;
}
