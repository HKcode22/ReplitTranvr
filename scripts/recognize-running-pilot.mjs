#!/usr/bin/env node
// Fast loopback-only process recognition, never starts/stops anything.
const p=process.argv[2],port=Number(p);
if(process.argv.length!==3||!Number.isInteger(port)||port<1024||port>65535)process.exit(2);
const base='http://127.0.0.1:'+port;
try{
 const [health,info]=await Promise.all([
  fetch(base+'/healthz',{signal:AbortSignal.timeout(1200)}),
  fetch(base+'/api/model-info',{signal:AbortSignal.timeout(1200)})
 ]);
 if(!health.ok||!info.ok)process.exit(1);
 const h=await health.json(),m=await info.json();
 if(h.service==='travnr-independent-pilot'&&h.modelVerified===true&&
    h.mode==='RESEARCH_ONLY_NO_LIVE_ALERTS'&&
    m.verified===true&&m.runId===50011607358&&
    m.customerReady===false&&m.liveStatus===false)
  process.exit(0);
 process.exit(1);
}catch{process.exit(1)}
