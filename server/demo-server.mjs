#!/usr/bin/env node
// Experimental human-in-the-loop preview. Never expose without a secret token.
import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname,join } from 'node:path';
import { timingSafeEqual } from 'node:crypto';
import { assessFlight } from './ml/assessment.mjs';
const argv=process.argv.slice(2);
let modelPath=null,host='127.0.0.1',port=8787;
for(let i=0;i<argv.length;i++) {
 if(argv[i]==='--model')modelPath=argv[++i];
 else if(argv[i]==='--host')host=argv[++i];
 else if(argv[i]==='--port')port=Number(argv[++i]);
 else throw new Error('Usage: node server/demo-server.mjs --model pilot-artifacts/model.json [--host 127.0.0.1] [--port 8787]');
}
if(!modelPath||!Number.isInteger(port)||port<0||port>65535)throw new Error('Missing model or bad port');
const secret=process.env.PILOT_DEMO_TOKEN || '';
if(host!=='127.0.0.1' && host!=='localhost' && host!=='::1' && secret.length<24)
  throw new Error('Non-local demo requires PILOT_DEMO_TOKEN of at least 24 characters');
const model=JSON.parse(readFileSync(modelPath,'utf8'));
const page=readFileSync(join(dirname(fileURLToPath(import.meta.url)),'ui','demo.html'),'utf8');
function authorized(req){
 if(!secret)return true;
 const provided=String(req.headers.authorization||'').replace(/^Bearer /,'');
 const a=Buffer.from(provided),b=Buffer.from(secret);
 return a.length===b.length&&timingSafeEqual(a,b);
}
const server=createServer(async(req,res)=>{
 try{
   if(req.method==='GET' && req.url==='/'){
     res.writeHead(200,{'content-type':'text/html; charset=utf-8','cache-control':'no-store','x-content-type-options':'nosniff'});
     res.end(page);return;
   }
   if(req.method!=='POST'||req.url!=='/score'){res.writeHead(404);res.end('Not found');return;}
   if(!authorized(req)){res.writeHead(401);res.end('Unauthorized');return;}
   let body='';for await(const part of req){body+=part;if(body.length>4096)throw new Error('Input too large');}
   const raw=JSON.parse(body);
   // Strict allowlist: never accept names, PNRs, emails, payment fields or booking data.
   const allowed=['FlightDate','Reporting_Airline','Origin','Dest','CRSDepTime','Distance','proposedCarrier'];
   if(Object.keys(raw).some(k=>!allowed.includes(k)))throw new Error('Only anonymous schedule fields are accepted');
   const report=assessFlight(model,raw);
   res.writeHead(200,{'content-type':'application/json; charset=utf-8','cache-control':'no-store'});
   res.end(JSON.stringify(report));
 }catch(e){
   res.writeHead(400,{'content-type':'application/json','cache-control':'no-store'});
   res.end(JSON.stringify({error:String(e.message||e)}));
 }
});
server.on('error',error=>{
  if(error?.code==='EADDRINUSE'){
    console.error('Port '+port+' already has a listener. This is not a model failure.');
    console.error('Use --port 8799 (or another free local port); do not terminate unknown processes.');
  } else {
    console.error('Pilot local server could not start:',error?.message||error);
  }
  process.exitCode=1;
});
server.listen(port,host,()=>console.log('Pilot advisor preview listening on http://'+host+':'+server.address().port));
