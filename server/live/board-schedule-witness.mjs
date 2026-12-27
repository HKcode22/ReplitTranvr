// One retained airport-board original can witness a schedule tuple, NOT all
// fields of a merged leg, independent provider authenticity or actual truth.
import {readVerifiedOriginalReceipt} from './source-receipt-audit.mjs';
import {boardResponseScopeQualified,legsFromBoard,mergeLegs} from './normalize.mjs';
const stamp=s=>typeof s==='string'&&Number.isFinite(Date.parse(s))&&new Date(Date.parse(s)).toISOString()===s?Date.parse(s):NaN;
const tuple=l=>JSON.stringify([l.key,l.flight,l.carrier,l.origin,l.dest,l.schedDep,l.schedArr]);
export function boardScheduleRequest(airport,date,half){
 if(!/^[A-Z]{3}$/.test(airport)||typeof date!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(date)||
    !Number.isFinite(Date.parse(date+'T00:00:00Z'))||new Date(Date.parse(date+'T00:00:00Z')).toISOString().slice(0,10)!==date||
    ![0,1].includes(half))throw Error('Invalid board witness scope');
 const enc=encodeURIComponent,from=half===0?'00:00':'12:00',to=half===0?'11:59':'23:59';
 return '/flights/airports/iata/'+enc(airport)+'/'+enc(date+'T'+from)+'/'+enc(date+'T'+to)+
 '?withLeg=true&direction=Both&withCancelled=true&withCodeshared=false&withCargo=false&withPrivate=false&withLocation=false';
}
export function verifyBoardScheduleWitness(root,record,target,known,cutoff){
 if(!record||!target||target.identityConflict||!Number.isSafeInteger(cutoff)||
    !Number.isSafeInteger(target.schedDep)||!Number.isSafeInteger(target.schedArr)||target.schedArr<=target.schedDep||
    !Number.isSafeInteger(record.pulledAt)||record.pulledAt>cutoff||
    record.responseShapeQualified!==true||record.responseAirportScopeQualified!==true||
    ![target.origin,target.dest].includes(record.airport))return null;
 const link=record.latestOriginalResponse;
 if(!link||link.kind!=='board'||!Number.isFinite(stamp(link.receivedAtUtc))||
    !Number.isFinite(stamp(link.bodyDurableReadbackUtc))||stamp(link.bodyDurableReadbackUtc)>record.pulledAt)return null;
 const {manifest:m,body}=readVerifiedOriginalReceipt(root,link.receiptId,{at:cutoff});
 if(m.kind!=='board'||m.httpStatus!==200||m.requestPath!==boardScheduleRequest(record.airport,record.date,record.half)||
    m.originalSha256!==link.originalSha256||m.receivedAtUtc!==link.receivedAtUtc||
    m.bodyDurableReadbackUtc!==link.bodyDurableReadbackUtc)throw Error('Original board witness receipt scope mismatch');
 const raw=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(body));
 if(!boardResponseScopeQualified(raw,record.airport,known))throw Error('Original board witness response scope mismatch');
 const rows=mergeLegs(legsFromBoard(raw,{airport:record.airport,seenAt:record.pulledAt,known}));
 const matching=rows.filter(l=>l.key===target.key);
 if(matching.length!==1||matching[0].identityConflict||tuple(matching[0])!==tuple(target))return null;
 // Link only the schedule facts observed in this one original. Inherited
 // aircraft, estimates, history, weather and outcomes have separate clocks.
 return {receiptId:link.receiptId,kind:'board',originalSha256:m.originalSha256,
   receivedAtUtc:m.receivedAtUtc,bodyDurableReadbackUtc:m.bodyDurableReadbackUtc,
   boardAirport:record.airport,boardDate:record.date,boardHalf:record.half,
   scheduleTupleReverified:true,allMergedFieldsVerified:false,independentlyAuthenticatedProvider:false};
}
