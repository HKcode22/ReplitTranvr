#!/usr/bin/env node
// Local authenticated review of operator-imported, PII-minimized schedules.
// Never bind 0.0.0.0; not a public-web dashboard.
import {createServer} from 'node:http';
import {timingSafeEqual} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {dirname,join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {readTrips,importEmail} from './booking/store.mjs';
import {handleRulesRequest,isBookingMediaType} from './booking/rules-routes.mjs';
const secret=process.env.PILOT_BOOKING_TOKEN||'';
const importSecret=process.env.BOOKING_IMPORT_KEY||'';
if(secret.length<24)throw Error('PILOT_BOOKING_TOKEN must be at least 24 chars');
const port=Number(process.env.PILOT_BOOKING_PORT||8801);
if(!Number.isInteger(port)||port<1024||port>65535)throw Error('Invalid private port');
const root=dirname(fileURLToPath(import.meta.url));
const page=readFileSync(join(root,'booking','dashboard.html'));
const css=readFileSync(join(root,'booking','dashboard.css'));
const script=readFileSync(join(root,'booking','dashboard.js'));
const common={'x-content-type-options':'nosniff','cache-control':'no-store','referrer-policy':'no-referrer',
 'content-security-policy':"default-src 'none'; style-src 'self'; script-src 'self'; connect-src 'self'; img-src 'self' data:; frame-ancestors 'none'; base-uri 'none'; form-action 'none'"};
function reply(res,status,type,body,extra={}){res.writeHead(status,{...common,...extra,'content-type':type});res.end(body)}
function authorized(req){
 const header=String(req.headers.authorization||'');
 if(!header.startsWith('Basic '))return false;
 let decoded='';
 try{decoded=Buffer.from(header.slice(6),'base64').toString('utf8')}catch{return false}
 const [user,...password]=decoded.split(':');
 const a=Buffer.from(password.join(':')),b=Buffer.from(secret);
 return user==='operator'&&a.length===b.length&&timingSafeEqual(a,b);
}
const app=createServer(async(req,res)=>{
 if(!authorized(req)){reply(res,401,'application/json',JSON.stringify({error:'Private dashboard: token required'}),{'www-authenticate':'Basic realm="Travnr private booking review", charset="UTF-8"'});return;}
 if(req.method==='GET'&&req.url==='/'){reply(res,200,'text/html; charset=utf-8',page);return;}
 if(req.method==='GET'&&req.url==='/dashboard.js'){reply(res,200,'text/javascript; charset=utf-8',script);return;}
 if(req.method==='GET'&&req.url==='/booking.css'){reply(res,200,'text/css; charset=utf-8',css);return;}
 if(req.method==='GET'&&req.url==='/api/private-trips'){
  try{reply(res,200,'application/json; charset=utf-8',JSON.stringify({status:'LOCAL_OPERATOR_IMPORT_ONLY',trips:readTrips()}));}
  catch{reply(res,503,'application/json',JSON.stringify({error:'Private booking index unavailable; preserve and inspect locally.'}));}
  return;
 }
 if(req.method==='POST'&&req.url==='/api/private-import'){
  if(importSecret.length<32){reply(res,503,'application/json',JSON.stringify({error:'Import key not configured'}));return;}
  const own='http://127.0.0.1:'+port;
  if(req.headers.origin!==own||req.headers['x-travnr-local']!=='1'){
   reply(res,403,'application/json',JSON.stringify({error:'Local same-origin import required'}));return;
  }
  if(!isBookingMediaType(req.headers['content-type'],'message/rfc822')){
   reply(res,415,'application/json',JSON.stringify({error:'Use message/rfc822'}));return;
  }
  try{
   let size=0;const chunks=[];
   for await(const chunk of req){size+=chunk.length;if(size>524288)throw Error('Email exceeds 512 KiB');chunks.push(chunk);}
   const result=importEmail(Buffer.concat(chunks),{secret:importSecret,source:'operator-supplied-email'});
   reply(res,200,'application/json',JSON.stringify({duplicate:result.duplicate,trip:{id:result.trip.id,flights:result.trip.flights},total:result.total}));
  }catch{reply(res,422,'application/json',JSON.stringify({error:'Import refused or private index unavailable; verify the supported itinerary format and inspect the index locally'}));}
  return;
 }
 if(await handleRulesRequest(req,res,{reply,port,readTrips}))return;
 reply(res,404,'application/json',JSON.stringify({error:'Not found'}));
});
app.listen(port,'127.0.0.1',()=>console.log('Private booking review on http://127.0.0.1:'+port+' (token required; never public preview)'));
