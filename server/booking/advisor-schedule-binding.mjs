// Bind an advisor handoff to the whole ordered, anonymous schedule snapshot.
// This detects stale itinerary revisions; it is NOT source authentication,
// a customer authorization, a ticket identity, or an airline-issued version.
import {createHash} from 'node:crypto';
const ID=/^[0-9a-f]{24}$/;
const DATE=/^\d{4}-\d{2}-\d{2}$/;
const CLOCK=/^(?:[01]\d|2[0-3]):[0-5]\d$/;
const AIRPORT=/^[A-Z]{3}$/;
const CARRIER=/^[A-Z0-9]{2,3}$/;
const DIGITS=/^[0-9]{1,4}$/;
const FIELDS=['carrier','flightNumber','date','origin','dest','departureLocal','arrivalLocal',
 'arrivalDateKnown','scheduleVersion','status','source'];
function validDate(v){
 if(typeof v!=='string'||!DATE.test(v))return false;
 const ms=Date.parse(v+'T00:00:00Z');
 return Number.isFinite(ms)&&new Date(ms).toISOString().slice(0,10)===v;
}
function safeFlight(f){
 if(!f||typeof f!=='object'||Array.isArray(f)||
  !['carrier','flightNumber','date','origin','dest','departureLocal','arrivalLocal'].every(k=>typeof f[k]==='string')||
  !CARRIER.test(f.carrier)||!DIGITS.test(f.flightNumber)||Number(f.flightNumber)===0||
  !validDate(f.date)||!AIRPORT.test(f.origin)||!AIRPORT.test(f.dest)||f.origin===f.dest||
  !CLOCK.test(f.departureLocal)||!CLOCK.test(f.arrivalLocal))return false;
 return (f.arrivalDateKnown===undefined||f.arrivalDateKnown===false)&&
  (f.scheduleVersion===undefined||f.scheduleVersion==='EMAIL_AT_IMPORT_NOT_ORIGINAL_T_MINUS')&&
  (f.status===undefined||f.status==='UNVERIFIED')&&
  (f.source===undefined||(typeof f.source==='string'&&/^[a-z][a-z0-9-]{0,31}$/.test(f.source)));
}
export function advisorScheduleBinding(trip,index){
 if(!trip||typeof trip.id!=='string'||!ID.test(trip.id)||!Array.isArray(trip.flights)||
  trip.flights.length<1||trip.flights.length>12||!Number.isSafeInteger(index)||index<0||
  index>=trip.flights.length||!Array.from(trip.flights).every(safeFlight))return null;
 const ordered=trip.flights.map(f=>FIELDS.map(k=>f[k]??null));
 return createHash('sha256').update(JSON.stringify(['travnr-advisor-schedule-v1',trip.id,index,ordered])).digest('hex');
}
export function matchesAdvisorSchedule(alert,trip){
 const r=alert?.rulesCheck;
 if(!r||r.tripId!==trip?.id||alert.tripId!==trip?.id||
  r.check?.affectedFlight!==alert.flightIndex||typeof r.scheduleBinding!=='string'||
  !/^[a-f0-9]{64}$/.test(r.scheduleBinding))return false;
 const expected=advisorScheduleBinding(trip,r.check.affectedFlight);
 return expected!==null&&r.scheduleBinding===expected;
}

// Server-issued digest of the complete sanitized display card. Not a secret,
// signature, source proof, private itinerary revision or booking authorization.
// Ignore any stored/client-supplied revision field and recompute from the card.
export function advisorReviewRevision(alert){
 if(!alert||typeof alert!=='object'||Array.isArray(alert))return null;
 try{
  const {reviewRevision:ignored,...view}=alert;
  return createHash('sha256').update(JSON.stringify(['travnr-advisor-display-v1',view])).digest('hex');
 }catch{return null;}
}
export function advisorReviewSnapshot(alert){
 return {alertId:alert.id,scoredAt:alert.scoredAt,scheduleBinding:alert.rulesCheck.scheduleBinding,
  reviewRevision:advisorReviewRevision(alert)};
}
// Optimistic concurrency, not authentication: the advisor must explicitly
// submit the exact alert snapshot displayed when opening the form.
export function matchesAdvisorReview(alert,body){
 const binding=alert?.rulesCheck?.scheduleBinding;
 return ['act','watch'].includes(alert?.level)&&
  typeof binding==='string'&&/^[a-f0-9]{64}$/.test(binding)&&
  typeof alert.id==='string'&&alert.id.length>0&&
  Number.isSafeInteger(alert.scoredAt)&&
  body?.alertId===alert.id&&body?.expectedScheduleBinding===binding&&
  body?.expectedScoredAt===alert.scoredAt&&
  typeof body?.expectedReviewRevision==='string'&&/^[a-f0-9]{64}$/.test(body.expectedReviewRevision)&&
  body.expectedReviewRevision===advisorReviewRevision(alert);
}

// Fail closed after async saved-board I/O: the private itinerary may change
// without a new public flight schedule (client / agency revision).
export function matchesAdvisorPostRead(openAlert,openTrip,newAlert,newTrip,request){
 if(!matchesAdvisorReview(openAlert,request)||!matchesAdvisorReview(newAlert,request)||
    !matchesAdvisorSchedule(openAlert,openTrip)||!matchesAdvisorSchedule(newAlert,newTrip))return false;
 // Whole persisted JSON snapshot: same-timestamp evidence corrections
 // must invalidate the old review. Property order changes conservatively refresh.
 try{
  return JSON.stringify(openAlert)===JSON.stringify(newAlert)&&
    JSON.stringify(openTrip)===JSON.stringify(newTrip);
 }catch{return false;}
}

 // An ambiguous alert ID must never resolve to the first record.
export function uniqueAdvisorAlert(alerts,id){
 if(!Array.isArray(alerts)||typeof id!=='string'||id.length===0||id.length>256)return null;
 let match=null;
 for(const alert of alerts){
  if(alert?.id!==id)continue;
  if(match!==null)return null;
  match=alert;
 }
 return match;
}
// GET uses the same snapshot as POST. Refuse duplicate, unknown, omitted or
// coercible query values; an ambiguous request must not select a board.
export function parseAdvisorBoardQuery(q){
 const names=['alertId','scheduleBinding','scoredAt','reviewRevision'];
 if(!q||typeof q.getAll!=='function'||typeof q.keys!=='function'||
    [...q.keys()].some(k=>!names.includes(k))||names.some(k=>q.getAll(k).length!==1))return null;
 const alertId=q.get('alertId'),expectedScheduleBinding=q.get('scheduleBinding'),clock=q.get('scoredAt'),expectedReviewRevision=q.get('reviewRevision');
 if(typeof alertId!=='string'||!alertId.length||alertId.length>256||
    typeof expectedScheduleBinding!=='string'||! /^[a-f0-9]{64}$/.test(expectedScheduleBinding)||
    typeof expectedReviewRevision!=='string'||! /^[a-f0-9]{64}$/.test(expectedReviewRevision)||
    typeof clock!=='string'||! /^(0|[1-9][0-9]{0,15})$/.test(clock))return null;
 const expectedScoredAt=Number(clock);
 if(!Number.isSafeInteger(expectedScoredAt)||expectedScoredAt<=0)return null;
 return {alertId,expectedScheduleBinding,expectedScoredAt,expectedReviewRevision};
}

const REVIEW_FIELDS=new Set(['alertId','expectedScheduleBinding','expectedScoredAt','expectedReviewRevision','ticket','client','agency','options','sameTicketFlights']);
// JSON.parse silently keeps the last duplicate object member. After syntax
// validation, scan structural tokens and decoded keys at every object depth.
// Quoted strings (including escaped quotes/braces) are consumed as one token.
// Scope keys to their object; bound nesting for this shallow request contract.
function uniqueReviewJsonMembers(text){
 const tokens=/"(?:\\[\s\S]|[^"\\])*"|[{}\[\]]/g;
 const stack=[];
 for(const token of text.matchAll(tokens)){
  const value=token[0];
  if(value==='{'||value==='['){
   stack.push(value==='{'?new Set():null);
   if(stack.length>32)return false;
  }else if(value==='}'||value===']'){
   stack.pop();
  }else if(stack.at(-1) instanceof Set){
   let end=token.index+value.length;
   while(end<text.length&&/[ \t\r\n]/.test(text[end]))end++;
   if(text[end]!==':')continue;
   const key=JSON.parse(value),keys=stack.at(-1);
   if(keys.has(key))return false;
   keys.add(key);
  }
 }
 return stack.length===0;
}
export function parseAdvisorReviewBody(bytes){
 try{
  if(!ArrayBuffer.isView(bytes)||bytes.byteLength>65536)return null;
  const text=new TextDecoder('utf-8',{fatal:true}).decode(bytes);
  const body=JSON.parse(text);
  if(!uniqueReviewJsonMembers(text))return null;
  if(!body||typeof body!=='object'||Array.isArray(body)||
   Object.keys(body).some(k=>!REVIEW_FIELDS.has(k))||
   typeof body.alertId!=='string'||body.alertId.length===0||body.alertId.length>256)return null;
  return body;
 }catch{return null;}
}

/** Exact current anonymous itinerary, not proof of ticket membership. */
export function advisorReviewContext(alert,trip){
 if(!matchesAdvisorSchedule(alert,trip))return null;
 return {reviewSnapshot:advisorReviewSnapshot(alert),
  affectedFlight:alert.rulesCheck.check.affectedFlight,
  segments:trip.flights.map((f,index)=>({index,carrier:f.carrier,flightNumber:f.flightNumber,date:f.date,
   origin:f.origin,dest:f.dest,departureLocal:f.departureLocal,arrivalLocal:f.arrivalLocal})),
  ticketMembershipVerified:false,scheduleSourceVerified:false,bookingActionAuthorized:false};
}
export function advisorTicketScope(context,selected){
 if(!context||!Array.isArray(context.segments)||!Number.isInteger(context.affectedFlight))return null;
 if(selected===undefined)return [context.affectedFlight];
 if(!Array.isArray(selected)||selected.length<1||selected.length>context.segments.length||
    selected.some(i=>!Number.isInteger(i)||!context.segments.some(s=>s.index===i))||
    new Set(selected).size!==selected.length||!selected.includes(context.affectedFlight))return null;
 return [...selected].sort((a,b)=>a-b);
}
