// Local byte-level replay of a single retained flight response, not a source-rights or prediction grant.
import {readVerifiedOriginalReceipt} from './source-receipt-audit.mjs';
import {parseSingleFlightCapture,assessSingleFlightPayload} from './single-flight-capture.mjs';
import {legFromAdb} from './normalize.mjs';
export function auditSingleFlightOriginal(root,receiptId,args,{at=Date.now()}={}){
 const {manifest:m,body}=readVerifiedOriginalReceipt(root,receiptId,{at});
 const requested=Date.parse(m.requestedAtUtc),durable=Date.parse(m.bodyDurableReadbackUtc);
 const spec=parseSingleFlightCapture(args,requested);
 const expected='/flights/number/'+encodeURIComponent(spec.flight)+'/'+encodeURIComponent(spec.date)+
  '?dateLocalRole=Departure&withAircraftImage=false&withLocation=false';
 if(m.kind!=='flight'||m.requestPath!==expected||m.httpStatus!==200)
  throw Error('Original flight request or HTTP scope does not match');
 let raw;
 try{raw=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(body))}
 catch{throw Error('Original flight body is not valid UTF-8 JSON')}
 if(!raw||typeof raw!=='object'||(Array.isArray(raw)&&raw.length>400))
  throw Error('Original flight payload is not a bounded object or array');
 const link={receiptId,kind:'flight',originalSha256:m.originalSha256,
  receivedAtUtc:m.receivedAtUtc,bodyDurableReadbackUtc:m.bodyDurableReadbackUtc};
 const result=assessSingleFlightPayload(raw,{spec,normalize:legFromAdb,link,at:durable});
 // Do not return raw JSON, registration, flight designator or an unverified outcome.
 return {schema:'travnr-pilot-single-flight-original-readback-v1',
  status:result.status,matchingRows:result.matchingRows,originalResponse:link,
  scheduleDepartureUtc:result.departureUtc??null,scheduleArrivalUtc:result.arrivalUtc??null,
  originalBytesReverified:true,originalRequestScopeMatched:true,
  originalRequestedAtUtc:m.requestedAtUtc,
  assessedAtOriginalDurableClock:m.bodyDurableReadbackUtc,
  historicalScheduleCandidateOnly:true,externalProviderAuthenticated:false,
  commercialRightsVerified:false,qualifiedTMinusPredictions:0,customerReady:false,
  modelScoringPerformed:false,providerCallMade:false};
}
