// Private rebooking rules check for the local booking review (server/booking-server.mjs).
// Same protections as the email import: operator Basic auth (checked by the caller), same-origin
// plus X-Travnr-Local header, JSON only, 64 KiB limit. The request carries ticket facts and
// options typed by the operator for one check; nothing is stored and no names, PNRs or ticket
// numbers are accepted. Output is advisor-only: the agent verifies every answer.
import {readFileSync} from 'node:fs';
import {dirname,join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {rulesCheck,ENGINE_VERSION} from './rules-engine.mjs';
import {advisorCheckHints} from './advisor-check-errors.mjs';

const root=dirname(fileURLToPath(import.meta.url));
const files={
 '/rules':['text/html; charset=utf-8','rules.html'],
 '/rules-check':['text/html; charset=utf-8','rules-check.html'],
 '/rules-check.js':['text/javascript; charset=utf-8','rules-check.js'],
 '/rules.css':['text/css; charset=utf-8','rules.css'],
};
export const isBookingMediaType=(value,expected)=>typeof value==='string'&&value.split(';')[0].trim().toLowerCase()===expected;
const cache={};
function file(name){return cache[name]??=readFileSync(join(root,name));}

/** The private pilot has no authenticated live waiver or airline-action feed. */
export function publicResult(r){
 const {log:_log,...rest}=r;
 return {
  ...rest,
  federal:{refundRight:'agent_must_verify',reason:'Verify the actual airline action and applicable refund rule with authorized sources.',refundOwedBy:null,details:[],sources:[]},
  handoff:{route:'unknown',reason:'TravelPlex office hours and after-hours routing have not been confirmed by the partner.'},
  hotels:[],warnings:rest.warnings.map(w=>'Illustrative input warning: '+w),
  tasks:[{id:'VERIFY',area:'policy',priority:'now',text:'Verify the airline action, current waiver bulletin, ticket and client policy, live fare and inventory in authorized systems before advising or changing a booking.'}],
  matchedWaiverIds:[],
  options:rest.options.map(o=>({
   ...o,
   verdict:'agent_must_verify',
   headline:'Illustrative rule check only. The airline action, waiver, fare, seat and client-policy applicability are unverified for this imported trip.',
   whoPays:'unknown',confidence:'unverified',approver:null,waiverId:null,waiverCodes:[],codeField:null,pnrNotes:[],
   money:{costToCompanyUsd:null,isEstimate:true,oldTicketValue:{form:'unknown'}},
   rulesApplied:[],policyFlags:o.policyFlags.map(flag=>({...flag,message:'Illustrative flag: '+flag.message})),
   agentChecks:['Verify current airline and client rules, exact ticket terms, fare and inventory in authorized systems.'],
  })),
 };
}

/** Returns true when it handled the request. reply(res,status,type,body) is booking-server's. */
export async function handleRulesRequest(req,res,{reply,port,readTrips}){
 const url=String(req.url||'');
 if(req.method==='GET'&&files[url]){const [type,name]=files[url];reply(res,200,type,file(name));return true;}
 if(!(req.method==='POST'&&url==='/api/private-rules-check'))return false;
 const own='http://127.0.0.1:'+port;
 if(req.headers.origin!==own||req.headers['x-travnr-local']!=='1'){reply(res,403,'application/json',JSON.stringify({error:'Local same-origin request required'}));return true;}
 if(!isBookingMediaType(req.headers['content-type'],'application/json')){reply(res,415,'application/json',JSON.stringify({error:'Use application/json'}));return true;}
 try{
  let size=0;const chunks=[];
  for await(const chunk of req){size+=chunk.length;if(size>65536)throw Error('Request exceeds 64 KiB');chunks.push(chunk);}
  const body=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(Buffer.concat(chunks)));
  if(!body||typeof body!=='object'||Array.isArray(body)||Object.keys(body).some(k=>k!=='tripId'&&k!=='check'))throw Error('Send { tripId, check } only');
  if(typeof body.tripId!=='string'||!/^[0-9a-f]{24}$/.test(body.tripId))throw Error('Unknown trip');
  const matches=readTrips().filter(t=>t?.id===body.tripId);
  if(matches.length>1){reply(res,409,'application/json',JSON.stringify({error:'Private trip identity is ambiguous; refresh the booking index'}));return true;}
  const trip=matches[0];
  if(!trip){reply(res,404,'application/json',JSON.stringify({error:'Trip not found'}));return true;}
  const out=rulesCheck(trip,body.check);
  if(!out.ok){reply(res,422,'application/json',JSON.stringify({error:'Check refused',details:[...advisorCheckHints(out.errors),'Verify permitted ticket, option and client fields. Do not enter traveler identifiers.']}));return true;}
  reply(res,200,'application/json; charset=utf-8',JSON.stringify({status:out.status,engineVersion:ENGINE_VERSION,result:publicResult(out.result)}));
 }catch{reply(res,422,'application/json',JSON.stringify({error:'Invalid or unavailable private rules-check request; verify the permitted inputs'}));}
 return true;
}
