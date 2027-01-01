import {resolve} from 'node:path';
import {readBoundedAuditFile,parseAuditJson} from '../../scripts/read-bounded-audit-file.mjs';
import {withBookingIndexWrite,replaceBookingIndex} from './booking-index-transaction.mjs';
import {parseBookingEmail} from './parse-email.mjs';
const MAX_TRIPS=200;
const IATA=/^[A-Z]{3}$/,CLOCK=/^(?:[01][0-9]|2[0-3]):[0-5][0-9]$/;
const OPERATOR_SOURCE=/^[a-z][a-z0-9-]{0,31}$/;
function validDate(value){
 if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(value))return false;
 const x=new Date(value+'T00:00:00Z');
 return Number.isFinite(x.getTime())&&x.toISOString().slice(0,10)===value;
}
// Strict read boundary: discard extra legacy keys AND verify allowed values.
// Merely retaining an allowed key is not safe if it contains a passenger email.
function sanitizeTrip(t){
 if(!t||typeof t!=='object'||Array.isArray(t)||!Array.isArray(t.flights)||
    t.flights.length<1||t.flights.length>12||
    typeof t.id!=='string'||!/^[0-9a-f]{24}$/.test(t.id)||
    t.flightCount!==t.flights.length||
    !['TRAVNR_CANONICAL_EMAIL_V1','VIEWTRIP_TEXT_STYLE_UNVERIFIED'].includes(t.format)||
    t.status!=='UNVERIFIED_SCHEDULE_ONLY'||
    typeof t.parseSource!=='string'||!OPERATOR_SOURCE.test(t.parseSource)||
    (t.importedUtc!==undefined&&
      (typeof t.importedUtc!=='string'||!/^\d{4}-\d{2}-\d{2}T/.test(t.importedUtc)||
       !Number.isFinite(Date.parse(t.importedUtc))||
       new Date(t.importedUtc).toISOString()!==t.importedUtc)))
  throw Error('Malformed or privacy-unsafe private booking index');
 const keepFlight=f=>{
  if(!f||typeof f!=='object'||Array.isArray(f)||
     typeof f.carrier!=='string'||!/^[A-Z0-9]{2,3}$/.test(f.carrier)||
     typeof f.flightNumber!=='string'||!/^[0-9]{1,4}$/.test(f.flightNumber)||
      Number(f.flightNumber)===0||
     !validDate(f.date)||!IATA.test(f.origin)||!IATA.test(f.dest)||f.origin===f.dest||
     typeof f.departureLocal!=='string'||!CLOCK.test(f.departureLocal)||
     typeof f.arrivalLocal!=='string'||!CLOCK.test(f.arrivalLocal)||
     f.arrivalDateKnown!==false||
     f.scheduleVersion!=='EMAIL_AT_IMPORT_NOT_ORIGINAL_T_MINUS'||
     f.status!=='UNVERIFIED'||typeof f.source!=='string'||!OPERATOR_SOURCE.test(f.source))
   throw Error('Malformed or privacy-unsafe private flight metadata');
  return Object.fromEntries(['carrier','flightNumber','date','origin','dest','departureLocal','arrivalLocal',
    'arrivalDateKnown','scheduleVersion','status','source'].filter(k=>Object.hasOwn(f,k)).map(k=>[k,f[k]]));
 };
 return Object.fromEntries(['id','flightCount','format','status','parseSource','importedUtc']
   .filter(k=>Object.hasOwn(t,k)).map(k=>[k,t[k]]).concat([['flights',t.flights.map(keepFlight)]]));
}

export function storePath(){return resolve(process.env.PILOT_BOOKING_INDEX||'pilot-private/booking-index.json');}
export function readTrips(path=storePath()){
 let bytes;
 try{bytes=readBoundedAuditFile(path,4*1024*1024,{privateOnly:true})}
 catch(e){if(e.code==='ENOENT')return [];throw Error('Refusing symlink or non-private booking index or invalid bounded input')}
 const data=parseAuditJson(bytes);
 if(data?.schema!=='travnr-private-trip-index-v1'||!Array.isArray(data.trips)||
    data.trips.length>MAX_TRIPS)throw Error('Unsupported booking index');
 const trips=data.trips.map(sanitizeTrip);
 if(new Set(trips.map(t=>t.id)).size!==trips.length)throw Error('Duplicate private booking index identity');
 return trips;
}
export function importEmail(data,{secret,path=storePath(),source='operator-file'}={}){
 const trip=parseBookingEmail(data,{secret,source});
 return withBookingIndexWrite(path,()=>{
  const trips=readTrips(path);
  const found=trips.find(x=>x.id===trip.id);
  if(found){
   // Preserve the legacy stable ID. It deliberately excludes arrival time;
   // a changed schedule must not be acknowledged as an unchanged duplicate.
   const schedule=t=>JSON.stringify(t.flights.map(f=>[f.carrier,f.flightNumber,f.date,f.origin,f.dest,f.departureLocal,f.arrivalLocal,f.arrivalDateKnown]));
   if(schedule(found)!==schedule(trip))throw Error('BOOKING_SCHEDULE_CONFLICT: verify revised itinerary privately before replacing');
   return {duplicate:true,trip:found,total:trips.length};
  }
  if(trips.length>=MAX_TRIPS)throw Error('Trip index capacity exceeded');
  const stamped=sanitizeTrip({...trip,importedUtc:new Date().toISOString()});
  const updated=[stamped,...trips];
  replaceBookingIndex(path,JSON.stringify({schema:'travnr-private-trip-index-v1',trips:updated},null,2)+'\n');
  return {duplicate:false,trip:stamped,total:updated.length};
 });
}
