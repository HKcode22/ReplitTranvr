// Read-only retrospective GitHub job DIAGNOSTIC labels, never SOURCE proof.
// Existing main job logs can be green after HTTP 204 or after a persisted
// original. This observer preserves that distinction without provider access,
// scientific authority, scheduler, database, secrets, or physical flight IDs.
import {readFileSync} from "node:fs";
import {pathToFileURL} from "node:url";

const start=["INNER_ADMITTED","SOURCE_LOCAL_GEOMETRY_VERIFIED","DUE_QUEUE_BOUND","PREARM_COMMITTED",
 "SIGNED_SLOT_REACHED","RESERVATION_STARTED","RESERVATION_CONFIRMED","HTTP_STARTED"];
const body=["HTTP_OK","FIDS_BODY_VALID","ORIGINAL_PERSIST_STARTED","ORIGINAL_PERSIST_CONFIRMED","OUTCOME_TIMELY"];
const noBody=["HTTP_NO_CONTENT","FIDS_BODY_UNAVAILABLE","OUTCOME_UNOBSERVED"];
const accepted=new Set([...start,...body,...noBody,"PACING_BASE_SLOT","PACING_ROTATED_SLOT"]);
const terminal="P6_SIGNED_PRIVATE_SOURCE_ORIGINAL_P5_CHILD_RETURNED_NOT_PROVIDER_RECEIPT_NO_PRE_POST_CLAIM";
const limit=1024*1024;
const result=(status,fields={})=>Object.freeze({
 status,...fields,
 durableOriginalIndependentlyReadBack:false,
 physicalGateOutVerified:false,preVerified:false,postVerified:false,
 derivedPacketAccepted:false,eligiblePhase7Dataset:false,
 providerCallsByObserver:0,databaseReadsByObserver:0,databaseWritesByObserver:0,
 paidGo:false,replayPermitted:false
});
const ordered=(all,sequence)=>all.length===sequence.length&&
 all.every((event,i)=>event===sequence[i]);
const prefix=/^(?:[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9:.]+Z )?P6_SOURCE_DIAG ([A-Z][A-Z0-9_]{0,80})$/;
export function classifyRedactedSourceChildLog(log){
 if(typeof log!=="string"||log.length>limit)
  return result("SOURCE_LOG_DIAGNOSTIC_UNVERIFIED_NO_REPLAY");
 let events=[],finished=0,invalid=false;
 for(const line of log.split(/\r?\n/)){
  // Unrecognized source steps are a partial or altered log, not a success.
  // Other runner logging, body text and step environment never leave here.
  if(line.includes("P6_SOURCE_DIAG")){
   const match=line.match(prefix);
   if(!match||!accepted.has(match[1])){invalid=true;continue}
   if(!match[1].startsWith("PACING_"))events.push(match[1]);
  }
  if(line.includes(terminal)){
   // Runner lines may reproduce the marker in an echo or command definition.
   // Only the exact terminal line (with optional GitHub timestamp) is counted.
   if(line===terminal||/^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9:.]+Z P6_SIGNED_PRIVATE_SOURCE_ORIGINAL_P5_CHILD_RETURNED_NOT_PROVIDER_RECEIPT_NO_PRE_POST_CLAIM$/.test(line))finished++;
  }
 }
 const base={diagnosticStepCount:events.length,terminalMarkerObserved:finished===1};
 if(invalid||finished!==1)return result("SOURCE_LOG_DIAGNOSTIC_UNVERIFIED_NO_REPLAY",base);
 if(ordered(events,[...start,...body]))
  return result("SOURCE_ORIGINAL_PERSISTENCE_LOG_OBSERVED_NOT_READBACK",{
   ...base,httpResponseClassification:"HTTP_200_BODY_VALID",
   originalPersistenceLogObserved:true
  });
 if(ordered(events,[...start,...noBody]))
  return result("SOURCE_HTTP_NO_CONTENT_LOG_OBSERVED_NOT_CUSTODY",{
   ...base,httpResponseClassification:"HTTP_204_NO_BODY",
   originalPersistenceLogObserved:false
  });
 return result("SOURCE_LOG_DIAGNOSTIC_UNVERIFIED_NO_REPLAY",base);
}
export function summarizeRedactedSourceJobs(logs){
 if(!Array.isArray(logs)||logs.length>128)return result("SOURCE_LOG_BATCH_UNVERIFIED_NO_REPLAY");
 const counts={persistedDiagnosticOnly:0,noContentDiagnosticOnly:0,unverifiedOrOther:0};
 for(let i=0;i<logs.length;i++){
  if(!Object.hasOwn(logs,String(i)))return result("SOURCE_LOG_BATCH_UNVERIFIED_NO_REPLAY");
  const state=classifyRedactedSourceChildLog(logs[i]).status;
  if(state==="SOURCE_ORIGINAL_PERSISTENCE_LOG_OBSERVED_NOT_READBACK")counts.persistedDiagnosticOnly++;
  else if(state==="SOURCE_HTTP_NO_CONTENT_LOG_OBSERVED_NOT_CUSTODY")counts.noContentDiagnosticOnly++;
  else counts.unverifiedOrOther++;
 }
 return result("SOURCE_DIAGNOSTIC_BATCH_COUNTS_NOT_SCIENTIFIC_YIELD",{
  sampledJobCount:logs.length,...counts,
  sourceSignedScopeIndependentlyVerified:false,
  originalCustodyIndependentlyReadBack:false
 });
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
 // Optional one-log review on a trusted operator shell, no filename, secrets,
 // GitHub API, token, provider or database connection. The source log is read
 // only from stdin, kept in memory, and never copied into an artifact.
 try{
  if(process.argv.length!==3||process.argv[2]!=="--stdin")throw Error("USAGE");
  const log=readFileSync(0,{encoding:"utf8"});
  console.log(JSON.stringify(classifyRedactedSourceChildLog(log)));
 }catch{
  console.error("UV022_SOURCE_DIAGNOSTIC_REFUSED");
  process.exitCode=2;
 }
}
