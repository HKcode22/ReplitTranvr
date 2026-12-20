// Private rebooking rules check for the local booking review (server/booking-server.mjs).
// Same protections as the email import: operator Basic auth (checked by the caller), same-origin
// plus X-Travnr-Local header, JSON only, 64 KiB limit. The request carries ticket facts and
// options typed by the operator for one check; nothing is stored and no names, PNRs or ticket
// numbers are accepted. Output is advisor-only: the agent verifies every answer.
import {readFileSync} from 'node:fs';
import {dirname,join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {rulesCheck,ENGINE_VERSION} from './rules-engine.mjs';

const root=dirname(fileURLToPath(import.meta.url));
const files={
 '/rules':['text/html; charset=utf-8','rules.html'],
 '/rules-check':['text/html; charset=utf-8','rules-check.html'],
 '/rules-check.js':['text/javascript; charset=utf-8','rules-check.js'],
 '/rules.css':['text/css; charset=utf-8','rules.css'],
};
const cache={};
function file(name){return cache[name]??=readFileSync(join(root,name));}

/** Strip the engine's internal log from the browser answer. */
export function publicResult(r){
 const {log:_log,...rest}=r;
 return rest;
}

/** Returns true when it handled the request. reply(res,status,type,body) is booking-server's. */
export async function handleRulesRequest(req,res,{reply,port,readTrips}){
 const url=String(req.url||'');
 if(req.method==='GET'&&files[url]){const [type,name]=files[url];reply(res,200,type,file(name));return true;}
 if(!(req.method==='POST'&&url==='/api/private-rules-check'))return false;
 const own='http://127.0.0.1:'+port;
 if(req.headers.origin!==own||req.headers['x-travnr-local']!=='1'){reply(res,403,'application/json',JSON.stringify({error:'Local same-origin request required'}));return true;}
 if(!String(req.headers['content-type']||'').startsWith('application/json')){reply(res,415,'application/json',JSON.stringify({error:'Use application/json'}));return true;}
 try{
  let size=0;const chunks=[];
  for await(const chunk of req){size+=chunk.length;if(size>65536)throw Error('Request exceeds 64 KiB');chunks.push(chunk);}
  const body=JSON.parse(Buffer.concat(chunks).toString('utf8'));
  if(!body||typeof body!=='object'||Array.isArray(body)||Object.keys(body).some(k=>k!=='tripId'&&k!=='check'))throw Error('Send { tripId, check } only');
  if(typeof body.tripId!=='string'||!/^[0-9a-f]{24}$/.test(body.tripId))throw Error('Unknown trip');
  const trip=readTrips().find(t=>t.id===body.tripId);
  if(!trip){reply(res,404,'application/json',JSON.stringify({error:'Trip not found'}));return true;}
  const out=rulesCheck(trip,body.check);
  if(!out.ok){reply(res,422,'application/json',JSON.stringify({error:'Check refused',details:out.errors.slice(0,20)}));return true;}
  reply(res,200,'application/json; charset=utf-8',JSON.stringify({status:out.status,engineVersion:ENGINE_VERSION,result:publicResult(out.result)}));
 }catch(e){reply(res,422,'application/json',JSON.stringify({error:String(e.message).slice(0,160)}));}
 return true;
}
