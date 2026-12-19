#!/usr/bin/env node
// Local authenticated review of operator-imported, PII-minimized schedules.
// Never bind 0.0.0.0; not a public-web dashboard.
import {createServer} from 'node:http';
import {timingSafeEqual} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {dirname,join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {readTrips} from './booking/store.mjs';
const secret=process.env.PILOT_BOOKING_TOKEN||'';
if(secret.length<24)throw Error('PILOT_BOOKING_TOKEN must be at least 24 chars');
const port=Number(process.env.PILOT_BOOKING_PORT||8801);
if(!Number.isInteger(port)||port<1024||port>65535)throw Error('Invalid private port');
const root=dirname(fileURLToPath(import.meta.url));
const page=readFileSync(join(root,'booking','dashboard.html'));
const css=readFileSync(join(root,'booking','dashboard.css'));
const common={'x-content-type-options':'nosniff','cache-control':'no-store','referrer-policy':'no-referrer',
 'content-security-policy':"default-src 'none'; style-src 'self'; script-src 'self'; connect-src 'self'; img-src 'self' data:; frame-ancestors 'none'; base-uri 'none'; form-action 'none'"};
function reply(res,status,type,body,extra={}){res.writeHead(status,{...common,...extra,'content-type':type});res.end(body)}
function authorized(req){const v=String(req.headers.authorization||'').replace(/^Bearer /,'');const a=Buffer.from(v),b=Buffer.from(secret);return a.length===b.length&&timingSafeEqual(a,b)}
const app=createServer((req,res)=>{
 if(!authorized(req)){reply(res,401,'application/json',JSON.stringify({error:'Private dashboard: token required'}),{'www-authenticate':'Bearer realm="Travnr private booking review"'});return;}
 if(req.method==='GET'&&req.url==='/'){reply(res,200,'text/html; charset=utf-8',page);return;}
 if(req.method==='GET'&&req.url==='/booking.css'){reply(res,200,'text/css; charset=utf-8',css);return;}
 if(req.method==='GET'&&req.url==='/api/private-trips'){reply(res,200,'application/json; charset=utf-8',JSON.stringify({status:'LOCAL_OPERATOR_IMPORT_ONLY',trips:readTrips()}));return;}
 reply(res,404,'application/json',JSON.stringify({error:'Not found'}));
});
app.listen(port,'127.0.0.1',()=>console.log('Private booking review on http://127.0.0.1:'+port+' (token required; never public preview)'));
