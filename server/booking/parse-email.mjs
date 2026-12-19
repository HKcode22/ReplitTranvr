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

function viewtripTime(s){
 const m=/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i.exec(s.trim());if(!m)return null;
 let h=Number(m[1]),min=Number(m[2]);if(h<1||h>12||min>59)return null;
 h=h%12+(m[3].toUpperCase()==='PM'?12:0);return String(h).padStart(2,'0')+':'+m[2];
}
function parseViewTripText(lines,source){
 // This is an intentionally narrow public documentation-style *plain text*
 // profile, not approval for all real ViewTrip formats or HTML.
 const months='JAN FEB MAR APR MAY JUN JUL AUG SEP OCT NOV DEC'.split(' ');
 const heading=/^(MON|TUE|WED|THU|FRI|SAT|SUN),?\s+(JAN|FEB|MAR|APR|MAY|JUN|JUL|AUG|SEP|OCT|NOV|DEC)\s+(\d{1,2}),?\s+(\d{4})\s+-\s+[^()]{1,70}\(([A-Z]{3})\)\s+to\s+[^()]{1,70}\(([A-Z]{3})\)\s+-\s+Confirmed\b/i;
 const airline=/^.{2,60}\(([A-Z0-9]{2,3})\)\s+(\d{1,4})\*?$/i;
 const sections=[];
 for(let i=0;i<lines.length;i++)if(heading.test(lines[i]))sections.push(i);
 if(!sections.length)return [];
 const flights=[];
 for(let n=0;n<sections.length;n++){
  const from=sections[n],to=sections[n+1]??lines.length;
  if(to-from>60)throw Error('ViewTrip section too large or ambiguous');
  const h=heading.exec(lines[from]);
  const date=h[4]+'-'+String(months.indexOf(h[2].toUpperCase())+1).padStart(2,'0')+'-'+h[3].padStart(2,'0');
  if(!localDate(date))throw Error('ViewTrip invalid service date');
  const weekday=new Date(date+'T00:00:00Z').toLocaleDateString('en-US',{weekday:'short',timeZone:'UTC'}).toUpperCase();
  if(weekday!==h[1].toUpperCase())throw Error('ViewTrip weekday/date mismatch');
  let flight=null,dep=null,arr=null;
  for(let i=from+1;i<to;i++){
   if(!flight){const a=airline.exec(lines[i]);if(a)flight={carrier:a[1].toUpperCase(),flightNumber:a[2]};}
   for(const [label,assign] of [['DEPART',v=>dep=v],['ARRIVE',v=>arr=v]]){
    const pref=new RegExp('^'+label+':?\\s*(.*),{secret,source='unverified-manual-import'}={}){
 if(typeof secret!=='string'||secret.length<32)throw Error('BOOKING_IMPORT_KEY must be at least 32 characters');
 const {text,headers}=plainText(eml);
 // Transport/authentication headers are never trusted or stored. Validate only bounds.
 if(headers.length>20_000)throw Error('Oversized email headers');
 const lines=text.split(/\r?\n/).map(x=>x.trim()).filter(Boolean);
 let flights=[];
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
 const explicitCanonical=flights.length>0;
 if(!flights.length)flights=parseViewTripText(lines,source);
 if(!flights.length||flights.length>12)throw Error('No supported air segments (or too many segments)');
 const canonical=flights.map(({carrier,flightNumber,date,origin,dest,departureLocal})=>[carrier,flightNumber,date,origin,dest,departureLocal].join('/')).join('||');
 const id=createHmac('sha256',secret).update(canonical).digest('hex').slice(0,24);
 return {id,flights,flightCount:flights.length,format:explicitCanonical?'TRAVNR_CANONICAL_EMAIL_V1':'VIEWTRIP_TEXT_STYLE_UNVERIFIED',
  status:'UNVERIFIED_SCHEDULE_ONLY',parseSource:source,
  importedBodyHash:createHash('sha256').update(Buffer.isBuffer(eml)?eml:Buffer.from(eml)).digest('hex')};
}
,'i').exec(lines[i]);
    if(!pref)continue;
    const next=pref[1].trim()||lines[i+1]||'';
    const value=/^(\d{1,2}:\d{2}\s*(?:AM|PM))\s*[—–-]\s*([A-Z]{3})$/i.exec(next);
    if(!value)throw Error('ViewTrip ambiguous '+label.toLowerCase());
    const t=viewtripTime(value[1]);if(!t)throw Error('ViewTrip invalid clock');
    assign({time:t,airport:value[2].toUpperCase()});
   }
  }
  if(!flight||!dep||!arr||dep.airport!==h[5].toUpperCase()||arr.airport!==h[6].toUpperCase())
   throw Error('ViewTrip incomplete flight or airport mismatch');
  flights.push({...flight,date,origin:dep.airport,dest:arr.airport,departureLocal:dep.time,arrivalLocal:arr.time,
    arrivalDateKnown:false,scheduleVersion:'EMAIL_AT_IMPORT_NOT_ORIGINAL_T_MINUS',status:'UNVERIFIED',source});
 }
 return flights;
}

export function parseBookingEmail(eml,{secret,source='unverified-manual-import'}={}){
 if(typeof secret!=='string'||secret.length<32)throw Error('BOOKING_IMPORT_KEY must be at least 32 characters');
 const {text,headers}=plainText(eml);
 // Transport/authentication headers are never trusted or stored. Validate only bounds.
 if(headers.length>20_000)throw Error('Oversized email headers');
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
