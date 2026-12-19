// Email-import research adapter, deliberately strict.
// DOES NOT parse general Travelport email templates without a verified real fixture.
// No names, PNRs, emails, message IDs, body text or passenger details are returned.
import {createHash,createHmac} from 'node:crypto';
const MAX=512*1024;
function lineDecode(x){return x.replace(/=\r?\n/g,'').replace(/=([0-9a-fA-F]{2})/g,(_,b)=>String.fromCharCode(parseInt(b,16)));}
function unfold(s){return s.replace(/\r?\n[ \t]+/g,' ');}
function splitHeader(raw){
 const match=/\r?\n\r?\n/.exec(raw);
 if(!match)throw Error('Missing MIME header boundary');
 return [raw.slice(0,match.index),raw.slice(match.index+match[0].length)];
}
function decodePart(headers,body){
 const h=headers.toLowerCase();
 if(/content-transfer-encoding:\s*base64/i.test(h))return Buffer.from(body.replace(/\s/g,''),'base64').toString('utf8');
 if(/content-transfer-encoding:\s*quoted-printable/i.test(h))return lineDecode(body);
 return body;
}
function plainText(eml){
 if(!Buffer.isBuffer(eml)&&typeof eml!=='string')throw Error('Email must be bytes');
 const data=Buffer.isBuffer(eml)?eml:Buffer.from(eml);
 if(data.length>MAX)throw Error('Email exceeds 512 KiB');
 const raw=data.toString('utf8');
 if(raw.includes('\uFFFD'))throw Error('Invalid UTF-8');
 const [head,body]=splitHeader(raw);
 const type=unfold(head).match(/^content-type:\s*([^\r\n]+)/im)?.[1]||'text/plain';
 const boundary=type.match(/boundary="?([a-zA-Z0-9'()+_,.\/:=?-]{1,70})"?/i)?.[1];
 if(boundary&&type.toLowerCase().includes('multipart/')){
  const textparts=[];
  for(const part of body.split('--'+boundary).slice(1)){
   if(part.startsWith('--'))break;
   try{
    const [phead,pbody]=splitHeader(part.replace(/^\r?\n/,''));
    if(/content-disposition:\s*attachment/i.test(phead))continue;
    if(/^content-type:\s*text\/plain\b/im.test(phead))textparts.push(decodePart(phead,pbody));
   }catch{}
  }
  if(textparts.length!==1)throw Error('Expected exactly one text/plain MIME part');
  return {text:textparts[0],headers:head};
 }
 if(/text\/html|multipart\//i.test(type))throw Error('HTML-only or unsupported email; need approved format mapping');
 return {text:decodePart(head,body),headers:head};
}
function localDate(date){
 if(!/^\d{4}-\d{2}-\d{2}$/.test(date))return false;
 const d=new Date(date+'T00:00:00.000Z');return Number.isFinite(d.getTime())&&d.toISOString().slice(0,10)===date;
}
function clock(s){return /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(s)}
export function parseBookingEmail(eml,{secret,source='unverified-manual-import'}={}){
 if(typeof secret!=='string'||secret.length<32)throw Error('BOOKING_IMPORT_KEY must be at least 32 characters');
 const {text,headers}=plainText(eml);
 if(!/^[a-z0-9 .,_+@<>\-()\/:\r\n\t]+$/i.test(headers.replace(/(?:^|\r?\n)(?:subject|from|to|date|message-id|mime-version|content-type|content-transfer-encoding):[^\r\n]*/gi,'')))
  throw Error('Unsupported MIME headers'); // Do not use From as sender authentication.
 const lines=text.split(/\r?\n/).map(x=>x.trim()).filter(Boolean);
 const flights=[];
 const rx=/^FLIGHT:\s*([A-Z0-9]{2,3})\s*([0-9]{1,4})\s*\|\s*(\d{4}-\d{2}-\d{2})\s*\|\s*([A-Z]{3})\s+(\d{2}:\d{2})\s*->\s*([A-Z]{3})\s+(\d{2}:\d{2})$/i;
 for(const line of lines){
  // Only an explicit supported flight line is considered. Other body text,
  // including names, booking references, contact details, seat numbers, is discarded.
  if(!/^FLIGHT:/i.test(line))continue;
  const m=line.match(rx);
  if(!m)throw Error('Unrecognized FLIGHT line — needs template mapping');
  const [_,carrier,number,date,origin,depart,dest,arrive]=m;
  if(!localDate(date)||origin.toUpperCase()===dest.toUpperCase()||!clock(depart)||!clock(arrive))throw Error('Invalid itinerary schedule');
  flights.push({carrier:carrier.toUpperCase(),flightNumber:number,date,origin:origin.toUpperCase(),
    dest:dest.toUpperCase(),departureLocal:depart,arrivalLocal:arrive,
    arrivalDateKnown:false,scheduleVersion:'EMAIL_AT_IMPORT_NOT_ORIGINAL_T_MINUS',
    status:'UNVERIFIED',source});
 }
 if(!flights.length||flights.length>12)throw Error('No supported air segments (or too many segments)');
 const canonical=flights.map(({carrier,flightNumber,date,origin,dest,departureLocal})=>[carrier,flightNumber,date,origin,dest,departureLocal].join('/')).join('||');
 const id=createHmac('sha256',secret).update(canonical).digest('hex').slice(0,24);
 return {id,flights,flightCount:flights.length,format:'TRAVNR_CANONICAL_EMAIL_V1',
  status:'UNVERIFIED_SCHEDULE_ONLY',parseSource:source,
  importedBodyHash:createHash('sha256').update(Buffer.isBuffer(eml)?eml:Buffer.from(eml)).digest('hex')};
}
