import {readFileSync,writeFileSync,mkdirSync,renameSync,chmodSync} from 'node:fs';
import {dirname,resolve} from 'node:path';
import {randomBytes} from 'node:crypto';
import {parseBookingEmail} from './parse-email.mjs';
const MAX_TRIPS=200;
export function storePath(){return resolve(process.env.PILOT_BOOKING_INDEX||'pilot-private/booking-index.json');}
export function readTrips(path=storePath()){
 try{
  const data=JSON.parse(readFileSync(path,'utf8'));
  if(data.schema!=='travnr-private-trip-index-v1'||!Array.isArray(data.trips))throw Error('Unsupported booking index');
  return data.trips;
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
