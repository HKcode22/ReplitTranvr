// X5: explicitly fictional touchless booking contract. No native Concur
// connector, no HTTP route, store write, partner data, or booking authorization.
import {checkBookingInput} from './bookings.mjs';
const SCHEMA='TRAVNR_SYNTHETIC_CONCUR_STYLE_V1';
const REFUSED='SYNTHETIC_TOUCHLESS_INTAKE_REFUSED';
const refuse=()=>{throw Error(REFUSED)};
const exact=(v,keys)=>v!==null&&typeof v==='object'&&!Array.isArray(v)&&
 Object.getPrototypeOf(v)===Object.prototype&&Object.keys(v).sort().join('|')===[...keys].sort().join('|');
const SEGS=['carrier','flightNumber','date','origin','dest','departureLocal','arrivalLocal',
 'originTimeZone','destTimeZone','arrivalDate','operatingCarrier','operatingFlightNumber','scheduleVersion'];
export function inspectSyntheticTouchlessBooking(input){
 if(!exact(input,['schema','fixtureId','bookingChannel','revision','status','segments'])||
    input.schema!==SCHEMA||typeof input.fixtureId!=='string'||!/^SYNTHETIC-[0-9]{3}$/.test(input.fixtureId)||
    !['UNATTENDED','ADVISOR_ASSISTED','UNKNOWN'].includes(input.bookingChannel)||
    !Number.isSafeInteger(input.revision)||input.revision<1||
    !['confirmed','cancelled'].includes(input.status)||!Array.isArray(input.segments)||
    input.segments.length>12)refuse();
 if(input.status==='confirmed'&&input.segments.length===0)refuse();
 if(input.status==='cancelled'&&input.segments.length!==0)refuse();
 for(const s of input.segments){
  if(!s||typeof s!=='object'||Array.isArray(s)||Object.getPrototypeOf(s)!==Object.prototype||
     Object.keys(s).some(k=>!SEGS.includes(k))||
     Object.values(s).some(v=>v!==null&&(typeof v!=='string'||v.length>64)))refuse();
 }
 let b;try{b=checkBookingInput({bookingId:input.fixtureId,source:'concur',status:input.status,
  revision:input.revision,segments:input.segments});}catch{refuse();}
 // No claim about whether a real traveler had an advisor. No locator, name,
 // contact, client ID, free text, receipt or customer identity is copied.
 const needsReview=b.status==='confirmed';
 const reviewReason=!needsReview?'SYNTHETIC_CANCELLED_NO_REVIEW':
  input.bookingChannel==='UNATTENDED'?'SYNTHETIC_UNATTENDED_REQUIRES_ADVISOR':
  input.bookingChannel==='UNKNOWN'?'SYNTHETIC_UNKNOWN_CHANNEL_REQUIRES_ADVISOR':
  'SYNTHETIC_ADVISOR_ASSISTED_REQUIRES_REVIEW';
 return {schema:'TRAVNR_SYNTHETIC_TOUCHLESS_DIAGNOSTIC_V1',syntheticOnly:true,
  fixtureId:input.fixtureId,revision:b.revision,status:b.status,segmentCount:b.segments.length,
  bookingChannel:input.bookingChannel,needsHumanReview:needsReview,reviewReason,
  operatingSegments:b.segments.map(s=>({carrier:s.operatingCarrier??s.carrier,
   flightNumber:s.operatingFlightNumber??s.flightNumber,date:s.date,origin:s.origin,dest:s.dest,
   departureUtc:s.departureUtc,arrivalUtc:s.arrivalUtc,arrivalDateKnown:s.arrivalDateKnown,codeshare:s.codeshare})),
  actualConcurFormatVerified:false,partnerAuthorized:false,bookingActionAuthorized:false,
  notificationAllowed:false,customerReady:false};
}
