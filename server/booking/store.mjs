import {readFileSync,writeFileSync,mkdirSync,renameSync,chmodSync,lstatSync} from 'node:fs';
import {dirname,resolve} from 'node:path';
import {randomBytes} from 'node:crypto';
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
 try{
  const stat=lstatSync(path);
  if(!stat.isFile()||(stat.mode&0o077)!==0)
   throw Error('Refusing symlink or non-private booking index');
  const data=JSON.parse(readFileSync(path,'utf8'));
  if(data.schema!=='travnr-private-trip-index-v1'||!Array.isArray(data.trips)||
     data.trips.length>MAX_TRIPS)
   throw Error('Unsupported booking index');
  return data.trips.map(sanitizeTrip);
 }catch(e){if(e.code==='ENOENT')return [];throw e;}
}
export function importEmail(data,{secret,path=storePath(),source='operator-file'}={}){
 const trip=parseBookingEmail(data,{secret,source});
 const trips=readTrips(path);
 const found=trips.find(x=>x.id===trip.id);
 if(found)return {duplicate:true,trip:found,total:trips.length};
 if(trips.length>=MAX_TRIPS)throw Error('Trip index capacity exceeded');
 const stamped={...trip,importedUtc:new Date().toISOString()};
 const updated=[stamped,...trips];
 const dir=dirname(path);mkdirSync(dir,{recursive:true,mode:0o700});
 const tmp=path+'.'+randomBytes(6).toString('hex')+'.part';
 try{
  writeFileSync(tmp,JSON.stringify({schema:'travnr-private-trip-index-v1',trips:updated},null,2)+'\n',{mode:0o600,flag:'wx'});
  chmodSync(tmp,0o600);renameSync(tmp,path);
 }catch(e){throw e}
 return {duplicate:false,trip:stamped,total:updated.length};
}
