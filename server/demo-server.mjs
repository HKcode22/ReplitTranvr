#!/usr/bin/env node
// Stateless anonymous research demonstration: no customer records or external services.
import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname,join } from 'node:path';
import { timingSafeEqual } from 'node:crypto';
import { assessFlight } from './ml/assessment.mjs';
import { loadDemoModel } from './demo/metadata.mjs';
import { CASES,rankReviewCases } from './demo/decision-lab.mjs';
import { loadMatchedResearchScorecard,renderMatchedResearchScorecard } from './demo/matched-research-scorecard.mjs';
const root=dirname(fileURLToPath(import.meta.url));
const argv=process.argv.slice(2);
let modelPath=null,host='127.0.0.1',port=8787,publicDemo=false;
for(let i=0;i<argv.length;i++){
 if(argv[i]==='--model')modelPath=argv[++i];
 else if(argv[i]==='--host')host=argv[++i];
 else if(argv[i]==='--port')port=Number(argv[++i]);
 else if(argv[i]==='--public-demo')publicDemo=true;
 else throw Error('Usage: --model FILE [--host HOST] [--port PORT] [--public-demo]');
}
if(!modelPath||!Number.isInteger(port)||port<0||port>65535)throw Error('Missing model or bad port');
const secret=publicDemo?'':process.env.PILOT_DEMO_TOKEN||'';
if(!['127.0.0.1','localhost','::1'].includes(host)&&!publicDemo&&secret.length<24)
 throw Error('Use --public-demo for the anonymous public research demo, or configure a private preview token.');
const {model,info}=loadDemoModel(modelPath,join(root,'..','models','REGISTRY.json'));
const staticFiles=new Map([['/', ['demo.html','text/html; charset=utf-8']],['/demo.css',['demo.css','text/css; charset=utf-8']],['/demo.js',['demo.js','text/javascript; charset=utf-8']]].map(([url,[file,type]])=>[url,{type,body:readFileSync(join(root,'ui',file))}]));
staticFiles.set('/agency-preview',{type:'text/html; charset=utf-8',body:readFileSync(join(root,'booking','agency-preview.html'))});
const matchedResearch=loadMatchedResearchScorecard();
const researchTemplate=readFileSync(join(root,'ui','research.html'),'utf8');
if(researchTemplate.split('<!-- MATCHED_RESEARCH_SCORECARD -->').length!==2)throw Error('Research page template contract');
staticFiles.set('/research',{type:'text/html; charset=utf-8',body:researchTemplate.replace('<!-- MATCHED_RESEARCH_SCORECARD -->',()=>renderMatchedResearchScorecard(matchedResearch))});
staticFiles.set('/agency-preview.css',{type:'text/css; charset=utf-8',body:readFileSync(join(root,'booking','dashboard.css'))});
const headers={'cache-control':'no-store','x-content-type-options':'nosniff','referrer-policy':'no-referrer',
 'content-security-policy':"default-src 'none'; script-src 'self'; style-src 'self'; connect-src 'self'; img-src 'self' data:; base-uri 'none'; form-action 'self'; frame-ancestors 'self' https://replit.com https://*.replit.com https://*.replit.dev"};
function json(res,code,data){res.writeHead(code,{...headers,'content-type':'application/json; charset=utf-8'});res.end(JSON.stringify(data));}
function authorized(req){
 if(!secret)return true;
 const a=Buffer.from(String(req.headers.authorization||'').replace(/^Bearer /,'')),b=Buffer.from(secret);
 return a.length===b.length&&timingSafeEqual(a,b);
}
const allowed=new Set(['FlightDate','Reporting_Airline','Origin','Dest','CRSDepTime','Distance','proposedCarrier']);
function validate(raw){
 if(!raw||typeof raw!=='object'||Array.isArray(raw)||Object.keys(raw).some(k=>!allowed.has(k)))
  throw Error('Only anonymous schedule fields are accepted');
 for(const [k,v] of Object.entries(raw)){
  if(!['string','number'].includes(typeof v)||String(v).length>32)throw Error('Invalid schedule value');
 }
 const s=k=>String(raw[k]??'').trim().toUpperCase();
 if(!/^[A-Z0-9]{2,3}$/.test(s('Reporting_Airline'))||! /^[A-Z]{3}$/.test(s('Origin'))||
  !/^[A-Z]{3}$/.test(s('Dest'))||s('Origin')===s('Dest')||
  !/^\d{3,4}$/.test(s('CRSDepTime'))||! /^\d{4}-\d{2}-\d{2}$/.test(s('FlightDate'))||
  !/^\d+(?:\.\d+)?$/.test(s('Distance'))||Number(s('Distance'))<=0||Number(s('Distance'))>15000||
  (s('proposedCarrier')&&!/^[A-Z0-9]{2,3}$/.test(s('proposedCarrier'))))throw Error('Enter valid anonymous flight schedule fields');
 return raw;
}
let windowStart=Date.now(),requests=0;
const server=createServer(async(req,res)=>{
 try{
  if(req.method==='GET'&&staticFiles.has(req.url)){
   const x=staticFiles.get(req.url);res.writeHead(200,{...headers,'content-type':x.type});res.end(x.body);return;
  }
  if(req.method==='GET'&&req.url==='/healthz'){json(res,200,{service:'travnr-independent-pilot',mode:'RESEARCH_ONLY_NO_LIVE_ALERTS',modelVerified:info.verified,anonymousDemo:publicDemo,customerReady:false,providerRequests:false});return;}
  if(req.method==='GET'&&req.url==='/api/decision-lab'){json(res,200,rankReviewCases(CASES,2));return;}
  if(req.method==='GET'&&req.url==='/api/research/matched-scorecard'){json(res,200,matchedResearch);return;}
  if(req.method==='GET'&&req.url==='/api/model-info'){
   json(res,200,{...info,requiresToken:!!secret});return;
  }
  if(req.method!=='POST'||req.url!=='/score'){json(res,404,{error:'Not found'});return;}
  if(!authorized(req)){json(res,401,{error:'Unauthorized'});return;}
  if(Date.now()-windowStart>=60000){windowStart=Date.now();requests=0;}
  if(++requests>600){json(res,429,{error:'Demo busy; retry shortly'});return;}
  if(!String(req.headers['content-type']||'').startsWith('application/json')){json(res,415,{error:'JSON required'});return;}
  if(Number(req.headers['content-length']||0)>4096){json(res,413,{error:'Input too large'});return;}
  let body='';for await(const part of req){body+=part;if(Buffer.byteLength(body)>4096)throw Error('Input too large');}
  const result=assessFlight(model,validate(JSON.parse(body)));
  json(res,200,result);
 }catch(e){if(!res.headersSent)json(res,400,{error:e instanceof SyntaxError?'Invalid JSON':String(e.message||e)});}
});
server.requestTimeout=10000;server.headersTimeout=10000;server.keepAliveTimeout=3000;
server.on('error',error=>{
 console.error(error.code==='EADDRINUSE'?
  'Port '+port+' is already occupied by a process this pilot will NOT stop. Run npm run preview:diagnose, then choose an available port such as npm run demo:public -- 8800. Open that port in Replit Preview.':
  'Demo startup failed: '+error.message);
 process.exitCode=1;
});
server.listen(port,host,()=>console.log('Pilot advisor preview listening on http://'+host+':'+server.address().port+' ('+(publicDemo?'anonymous research demo':'local/private research demo')+')'));
