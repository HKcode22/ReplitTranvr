// Advisor-only local private-index bridge. No mail, network, API or booking effects.
// Imported mailbox schedules must remain explicitly UNVERIFIED and unavailable
// unless an operator provides a separate local private-path opt-in.
import {readMailboxTrips} from './mailbox/intake.mjs';
export function resolveAdvisorTrip(id,{operatorTrips,mailboxPath=null,readMailbox=readMailboxTrips}={}){
 if(typeof id!=='string'||!/^[0-9a-f]{24}$/.test(id))return null;
 if(!Array.isArray(operatorTrips))throw Error('Original private operator trip list required');
 const existing=operatorTrips.find(t=>t.id===id);
 if(existing)return existing; // Operator's explicit private booking wins.
 if(!mailboxPath)return null;
 const candidates=readMailbox(mailboxPath); // 0600 file and no-symlink checked on read.
 if(!Array.isArray(candidates))throw Error('Private mailbox schedule source invalid');
 const trip=candidates.find(t=>t.id===id);
 if(!trip)return null;
 if(!Array.isArray(trip.flights)||!trip.flights.length||
    trip.flights.some(f=>f.source!=='booking-mailbox'||
      f.status!=='UNVERIFIED'||f.scheduleVersion!=='EMAIL_AT_IMPORT_NOT_ORIGINAL_T_MINUS'))
   throw Error('Refuse unverified or altered private mailbox schedule input');
 // Accept only the narrow schedule fields returned from readMailboxTrips().
 return {id:trip.id,flights:trip.flights};
}
