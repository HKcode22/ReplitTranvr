// Advisor-only local private-index bridge. No mail, network, API or booking effects.
// Imported mailbox schedules must remain explicitly UNVERIFIED and unavailable
// unless an operator provides a separate local private-path opt-in.
import {readMailboxTrips} from './mailbox/intake.mjs';
import {bookingByTripId, bookingMonitoring, watchedFlight} from '../integration/bookings.mjs';
// Do not let array ordering silently choose between conflicting itinerary
// revisions with the same opaque booking identity. Explicit operator precedence
// over a mailbox remains intentional; ambiguity inside either source refuses.
function uniqueTrip(trips,id){
 let found=null;
 for(const t of trips){
  if(t?.id!==id)continue;
  if(found!==null)throw Error('Ambiguous private advisor trip identity');
  found=t;
 }
 return found;
}
export function resolveAdvisorTrip(id,{operatorTrips,mailboxPath=null,agencyBookingsPath=null,agencyWatchlistPath=null,scoredAt=null,now=()=>new Date(),readMailbox=readMailboxTrips}={}){
 if(typeof id!=='string'||!/^[0-9a-f]{24}$/.test(id))return null;
 if(!Array.isArray(operatorTrips))throw Error('Original private operator trip list required');
 const existing=uniqueTrip(operatorTrips,id);
 // API-origin itinerary is dormant unless both explicit private paths exist.
 // A collision must not cause a cancelled API booking to fall through to an
 // unrelated mailbox/operator itinerary. All flight fields match the feed's
 // anonymous legacy projection; no ticket or schedule authority is added.
 if(Boolean(agencyBookingsPath)!==Boolean(agencyWatchlistPath))throw Error('Both private agency paths required');
 const agency=agencyBookingsPath?bookingByTripId(agencyBookingsPath,id):null;
 if(agency){
  if(existing||(mailboxPath&&uniqueTrip(readMailbox(mailboxPath),id)))throw Error('Ambiguous private advisor trip identity across sources');
  if(agency.status!=='confirmed')return null;
  // The live watchlist stores only the operating-flight projection. An agency
  // revision to marketing/codeshare/ticket-reference/client fields can leave
  // every watched flight byte-identical. A rules review made before that
  // revision MUST be rejected until the flight is rescored, even if its
  // scheduleBinding happens to match the unchanged projection. This is local
  // optimistic concurrency, not source/ticket authenticity.
  if(scoredAt!==null){
   const revised=Date.parse(agency.updatedUtc);
   if(!Number.isSafeInteger(scoredAt)||scoredAt<0||
      !Number.isSafeInteger(revised)||revised>scoredAt)return null;
  }
  const state=bookingMonitoring(agency,{bookingsPath:agencyBookingsPath,watchlistPath:agencyWatchlistPath,mailboxTripsPath:mailboxPath,today:now()});
  if(!state.projected)return null;
  return {id:agency.tripId,flights:agency.segments.map(watchedFlight)};
 }
 if(existing)return existing; // Operator's explicit private booking wins.
 if(!mailboxPath)return null;
 const candidates=readMailbox(mailboxPath); // 0600 file and no-symlink checked on read.
 if(!Array.isArray(candidates))throw Error('Private mailbox schedule source invalid');
 const trip=uniqueTrip(candidates,id);
 if(!trip)return null;
 if(!Array.isArray(trip.flights)||!trip.flights.length||
    trip.flights.some(f=>f.source!=='booking-mailbox'||
      f.status!=='UNVERIFIED'||f.scheduleVersion!=='EMAIL_AT_IMPORT_NOT_ORIGINAL_T_MINUS'))
   throw Error('Refuse unverified or altered private mailbox schedule input');
 // Accept only the narrow schedule fields returned from readMailboxTrips().
 return {id:trip.id,flights:trip.flights};
}
