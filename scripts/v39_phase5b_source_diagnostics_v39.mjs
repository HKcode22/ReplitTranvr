import {spawn} from "node:child_process";

// Fixed operational metadata only. Never return provider contents, URLs, SQL,
// arbitrary error strings, credentials, or raw subprocess output.
const LABELS=new Set(["SOURCE_LOCAL_GEOMETRY_HOLD","SOURCE_LOCAL_GEOMETRY_VERIFIED","SOURCE_LOCAL_GEOMETRY_SUBMINUTE","PACING_BASE_SLOT","PACING_ROTATED_SLOT","FIDS_BODY_UNAVAILABLE","FIDS_BODY_EMPTY","FIDS_BODY_TOO_LARGE","FIDS_BODY_READ_FAILED","FIDS_BODY_INVALID_JSON","FIDS_BODY_INVALID_OBJECT","FIDS_DEPARTURES_MISSING","FIDS_ARRIVALS_MISSING","FIDS_BODY_VALID","INNER_ADMITTED","DUE_QUEUE_BOUND","PREARM_COMMITTED","SOURCE_SLOT_HARD_LATEST_ELAPSED","SIGNED_SLOT_REACHED","RESERVATION_STARTED","RESERVATION_CONFIRMED","HTTP_STARTED","HTTP_OK","HTTP_PARTIAL_CONTENT","HTTP_UNEXPECTED_SUCCESS","HTTP_NO_CONTENT","HTTP_RESET_CONTENT","HTTP_REDIRECT_BLOCKED","HTTP_AUTH_REJECTED","HTTP_RATE_LIMIT","HTTP_OTHER_CLIENT_ERROR","HTTP_SERVER_ERROR","HTTP_OTHER_STATUS","HTTP_TRANSPORT_FAILED","HTTP_TRANSPORT_TIMEOUT","HTTP_TRANSPORT_DNS","HTTP_TRANSPORT_TLS","HTTP_TRANSPORT_SOCKET","ORIGINAL_PERSIST_STARTED","ORIGINAL_PERSIST_CONFIRMED","OUTCOME_TIMELY","OUTCOME_LATE","OUTCOME_UNOBSERVED","INNER_FAILED","DB_PERMISSION","DB_OPERATOR_OR_FUNCTION_MISSING","DB_COLUMN_MISSING","DB_RELATION_MISSING","DB_OBJECT_MISSING","SOURCE_PERSISTENCE_NOT_READY","DB_INVALID_REPRESENTATION","DB_QUERY_CANCELED","DB_LOCK_UNAVAILABLE","DB_SERIALIZATION","DB_DEADLOCK","DB_AUTHENTICATION","DB_CONNECTION","OTHER_SQLSTATE","UNCLASSIFIED","SOURCE_RESERVATION_READBACK_FAILED","SOURCE_ORIGINAL_BINDING_READBACK_FAILED","SOURCE_FROZEN_QUERY_CHANGED","SOURCE_NORMALIZATION_INCOMPLETE","SOURCE_DB_RESERVATION_IDENTITY_HOLD","SOURCE_DB_RESERVATION_STATE_HOLD","SOURCE_DB_RESERVATION_CLOCK_HOLD","SOURCE_DB_RESERVATION_BUDGET_HOLD","SOURCE_DB_RESERVATION_PARTITION_HOLD","SOURCE_DB_RESERVATION_RETENTION_HOLD","SOURCE_DB_RESERVATION_PRIMARY_FIDS_HARD_DUE_OR_INVALID","SOURCE_DB_RESERVATION_DELETION_STOP_UNRESOLVED","SOURCE_DB_RESERVATION_AUTH_HOLD","SOURCE_DB_RESERVATION_STOP_LOCK_BUSY","SOURCE_DB_RESERVATION_UNCLASSIFIED_SQLSTATE"]);
const PREFIX="P6_SOURCE_DIAG ";
export function sourceDiagnosticLine(label){
 if(!LABELS.has(label))throw Error("UNKNOWN_SOURCE_DIAGNOSTIC_LABEL");
 return PREFIX+label;
}
export function readSafeSourceDiagnosticLines(stdout,stderr){
 const found=new Set();
 for(const raw of [stdout,stderr]){
  if(!Buffer.isBuffer(raw)&&typeof raw!=="string")continue;
  if(raw.length>10*1024*1024)continue;
  for(const line of raw.toString().split(/\r?\n/)){
   if(line.startsWith(PREFIX)&&LABELS.has(line.slice(PREFIX.length)))found.add(line);
  }
 }
 return [...found];
}
/** Stream only complete fixed diagnostic lines; a long discarded raw
 * line cannot be reinterpreted as a fresh marker at a chunk boundary.
 * No raw output is retained, and stdout/stderr use independent parsers. */
export function createSafeSourceDiagnosticStream(onLine){
 if(typeof onLine!=="function")throw Error("INVALID_SOURCE_DIAGNOSTIC_SINK");
 const limit=128;
 let carry=Buffer.alloc(0),discard=false;
 return chunk=>{
  if(!Buffer.isBuffer(chunk))throw Error("INVALID_SOURCE_DIAGNOSTIC_CHUNK");
  let start=0;
  while(start<chunk.length){
   const end=chunk.indexOf(10,start),stop=end<0?chunk.length:end;
   const part=chunk.subarray(start,stop);
   if(!discard){
    if(carry.length+part.length>limit){carry=Buffer.alloc(0);discard=true;}
    else carry=Buffer.concat([carry,part]);
   }
   if(end<0)break;
   if(!discard){
    let line=carry.toString("utf8");
    if(line.endsWith("\r"))line=line.slice(0,-1);
    if(line.startsWith(PREFIX)&&LABELS.has(line.slice(PREFIX.length)))onLine(line);
   }
   carry=Buffer.alloc(0);discard=false;start=end+1;
  }
 };
}
/** Preserve the original fixed executable, 145-minute subprocess timeout,
 * and 10 MiB per-stream bound. Publish the existing allowlisted PREARM
 * marker while the job is waiting on the signed DB clock, not after exit.
 * Only sanitized complete markers are returned for failure classification.
 * No replay or success inference on a process/transport/stream error. */
export function runSafeSourceDiagnosticSubprocess(command,args,{env,timeoutMs=145*60000,maxBytes=10*1024*1024,onLine=()=>{}}={}){
 if(typeof command!=="string"||!Array.isArray(args)||!Number.isSafeInteger(timeoutMs)||timeoutMs<=0||
  !Number.isSafeInteger(maxBytes)||maxBytes<=0||maxBytes>10*1024*1024||typeof onLine!=="function")
  throw Error("INVALID_SOURCE_DIAGNOSTIC_SUBPROCESS_SCOPE");
 return new Promise(resolve=>{
  const seen=new Set();let error=null;
  const result=(status,signal)=>({status,signal,error,stdout:[...seen].join("\n"),stderr:""});
  let child;
  try{child=spawn(command,args,{shell:false,stdio:["ignore","pipe","pipe"],env,timeout:timeoutMs,killSignal:"SIGTERM"});}
  catch{error=true;resolve(result(null,null));return;}
  const hold=()=>{error=true;try{child.kill("SIGTERM");}catch{}};
  const emit=line=>{if(seen.has(line))return;seen.add(line);onLine(line);};
  for(const stream of [child.stdout,child.stderr]){
   let bytes=0;const read=createSafeSourceDiagnosticStream(emit);
   stream.on("data",chunk=>{
    if(error)return;
    bytes+=chunk.length;
    if(bytes>maxBytes){hold();return;}
    try{read(chunk);}catch{hold();}
   });
   stream.on("error",hold);
  }
  child.on("error",()=>{error=true;});
  child.once("close",(status,signal)=>resolve(result(status,signal)));
 });
}

export function sourceHttpDiagnosticLabel(status,ok){
 if(status===204&&ok===true)return "HTTP_NO_CONTENT";
 if(status===205&&ok===true)return "HTTP_RESET_CONTENT";
 if(ok===false&&[301,302,303,307,308].includes(status))return "HTTP_REDIRECT_BLOCKED";
 if(status===206&&ok===true)return "HTTP_PARTIAL_CONTENT";
 if(ok===true)return status===200?"HTTP_OK":"HTTP_UNEXPECTED_SUCCESS";
 if(status===401||status===403)return "HTTP_AUTH_REJECTED";
 if(status===429)return "HTTP_RATE_LIMIT";
 if(Number.isInteger(status)&&status>=400&&status<500)return "HTTP_OTHER_CLIENT_ERROR";
 if(Number.isInteger(status)&&status>=500&&status<600)return "HTTP_SERVER_ERROR";
 return "HTTP_OTHER_STATUS";
}

// Fixed allowlisted network categories only. Do not serialize errors,
// arbitrary cause codes, URLs, certificate details or provider data.
export function sourceTransportDiagnosticLabel(error){
 const code=typeof error?.cause?.code==="string"?error.cause.code:typeof error?.code==="string"?error.code:"";
 if(error?.name==="AbortError"||error?.name==="TimeoutError"||["ETIMEDOUT","UND_ERR_CONNECT_TIMEOUT","UND_ERR_HEADERS_TIMEOUT","UND_ERR_BODY_TIMEOUT"].includes(code))return "HTTP_TRANSPORT_TIMEOUT";
 if(["ENOTFOUND","EAI_AGAIN","EAI_FAIL"].includes(code))return "HTTP_TRANSPORT_DNS";
 if(["CERT_HAS_EXPIRED","DEPTH_ZERO_SELF_SIGNED_CERT","SELF_SIGNED_CERT_IN_CHAIN","UNABLE_TO_VERIFY_LEAF_SIGNATURE","UNABLE_TO_GET_ISSUER_CERT_LOCALLY","ERR_TLS_CERT_ALTNAME_INVALID"].includes(code))return "HTTP_TRANSPORT_TLS";
 if(["ECONNRESET","ECONNREFUSED","EPIPE","UND_ERR_SOCKET","ENETUNREACH","EHOSTUNREACH"].includes(code))return "HTTP_TRANSPORT_SOCKET";
 return "HTTP_TRANSPORT_FAILED";
}
const POST_STAGES=new Set(["ADMISSION","READER_CONNECT","CLOCK_AND_DAY_SELECTION","SOURCE_HINT_SCAN","PUBLISHER_CONNECT","PUBLICATION","COMPLETE","CONDITIONAL_POST"]);
const SQLSTATE_CLASS=Object.freeze({"42501":"DB_PERMISSION","42883":"DB_OPERATOR_OR_FUNCTION_MISSING","42703":"DB_COLUMN_MISSING","42704":"DB_OBJECT_MISSING","42P01":"DB_RELATION_MISSING","22P02":"DB_INVALID_REPRESENTATION","57014":"DB_QUERY_CANCELED","55P03":"DB_LOCK_UNAVAILABLE","40001":"DB_SERIALIZATION","40P01":"DB_DEADLOCK","28P01":"DB_AUTHENTICATION"});
// F042/W068/H068/W069/H069: exact internal categories, never raw messages.
const CONDITIONAL_POST_HOLDS=Object.freeze({
 "HOLD_P6_CONDITIONAL_POST_PRODUCER_KEY":"CONDITIONAL_POST_ADMISSION",
 "HOLD_P6_CONDITIONAL_POST_PRODUCER_EXISTING_DISTINCT_POST_DAY_KEYS_ONLY":"CONDITIONAL_POST_ADMISSION",
 "HOLD_P6_CONDITIONAL_POST_PRODUCER_EXACT_DIRECT_RESTRICTED_READERS":"CONDITIONAL_POST_ADMISSION",
 "HOLD_P6_CONDITIONAL_POST_PUBLICATION_EXPLICIT_QUERY_SCOPE":"CONDITIONAL_POST_ADMISSION",
 "HOLD_P6_CONDITIONAL_POST_PUBLICATION_COMPLETE_EXACT_CANDIDATE_SCOPE":"CONDITIONAL_POST_SIGNED_SCOPE",
 "HOLD_P6_CONDITIONAL_POST_PUBLICATION_COMPLETE_CANDIDATE_PAGE_REQUIRED":"CONDITIONAL_POST_SIGNED_SCOPE",
 "HOLD_P6_CONDITIONAL_POST_PUBLICATION_PROSPECTIVE_CANDIDATE_CLOCK_OR_TASK_DRIFT":"CONDITIONAL_POST_SIGNED_SCOPE",
 "HOLD_P6_CONDITIONAL_POST_PUBLICATION_ACTUAL_PRE_AND_PHYSICAL_SOURCE_SCOPE":"CONDITIONAL_POST_SIGNED_SCOPE",
 "HOLD_P6_CONDITIONAL_POST_PUBLICATION_CURRENT_DAY_CHANGED_BEFORE_REVIEW":"CONDITIONAL_POST_SIGNED_SCOPE",
 "HOLD_P6_CONDITIONAL_POST_PUBLICATION_EXACT_SIGNED_PRE_ENTRY":"CONDITIONAL_POST_SIGNED_SCOPE",
 "HOLD_P6_CONDITIONAL_POST_PUBLICATION_SIGNED_PRE_REGISTRY_BYTES":"CONDITIONAL_POST_SIGNED_SCOPE",
 "HOLD_P6_CONDITIONAL_POST_PUBLICATION_NO_PROSPECTIVE_CONDITIONAL_T6_POST_WINDOW":"CONDITIONAL_POST_NO_ELIGIBLE_WINDOW",
 "HOLD_P6_CONDITIONAL_POST_PUBLICATION_NO_REAL_ELIGIBLE_PROSPECTIVE_T6_GROUP":"CONDITIONAL_POST_NO_ELIGIBLE_WINDOW",
 "HOLD_P6_CONDITIONAL_POST_PUBLICATION_ORIGINAL_PRE_WINDOW_STILL_OPEN":"CONDITIONAL_POST_NO_ELIGIBLE_WINDOW",
 "HOLD_P6_CONDITIONAL_POST_PUBLICATION_PROSPECTIVE_PREARM_OR_CAPACITY":"CONDITIONAL_POST_NO_ELIGIBLE_WINDOW",
 "HOLD_P6_CONDITIONAL_POST_PUBLICATION_UNCHANGED_LAWFUL_RETENTION":"CONDITIONAL_POST_RETENTION",
 "HOLD_P6_CONDITIONAL_POST_PUBLICATION_EXISTING_QUERY_POST_PRE_RETENTION":"CONDITIONAL_POST_RETENTION",
 "HOLD_P6_CONDITIONAL_POST_PUBLICATION_EXPIRED_PRE_METADATA_DRIFT":"CONDITIONAL_POST_RETENTION",
 "HOLD_P6_CONDITIONAL_POST_PUBLICATION_PROSPECTIVE_NATIVE_RETENTION_POLICY":"CONDITIONAL_POST_RETENTION",
 "HOLD_P6_CONDITIONAL_POST_PUBLICATION_ACTUAL_RETAINED_PRE_PACKET":"CONDITIONAL_POST_PRE_CUSTODY",
 "HOLD_P6_CONDITIONAL_POST_PUBLICATION_STANDALONE_T6_SIGNED_PRE_REVIEW_REQUIRED":"CONDITIONAL_POST_PRE_CUSTODY",
 "HOLD_P6_CONDITIONAL_POST_PUBLICATION_STANDALONE_T6_POLICY_OR_REVIEWER_SCOPE":"CONDITIONAL_POST_PRE_CUSTODY",
 "HOLD_P6_CONDITIONAL_POST_PUBLICATION_STANDALONE_T6_REVIEW_NOT_IN_SELECTED_SCOPE":"CONDITIONAL_POST_PRE_CUSTODY",
 "HOLD_P6_CONDITIONAL_POST_PUBLICATION_STANDALONE_PRE_PACKET_PAGE_PROJECTION":"CONDITIONAL_POST_PRE_CUSTODY",
 "HOLD_P6_CONDITIONAL_POST_PUBLICATION_CANDIDATE_PACKET_READ_CLOCK":"CONDITIONAL_POST_CLOCK",
 "HOLD_P6_CONDITIONAL_POST_PUBLICATION_EMPTY_CANDIDATE_FINAL_CLOCK_OR_INDEX_DRIFT":"CONDITIONAL_POST_CLOCK",
 "HOLD_P6_CONDITIONAL_POST_PUBLICATION_EXISTING_QUERY_POST_UNKNOWN_NO_REPLAY":"CONDITIONAL_POST_NO_REPLAY",
 "HOLD_P6_CONDITIONAL_POST_PUBLICATION_EXISTING_QUERY_POST_UNAVAILABLE_NO_REPLAY":"CONDITIONAL_POST_NO_REPLAY",
 "HOLD_P6_CONDITIONAL_POST_PUBLICATION_EXISTING_QUERY_POST_ALREADY_INDEXED_NO_REPLAY":"CONDITIONAL_POST_NO_REPLAY",
 "HOLD_P6_CONDITIONAL_POST_PUBLICATION_EXISTING_PHYSICAL_REQUEST_CONFLICT_NO_REPLAY":"CONDITIONAL_POST_NO_REPLAY",
 "HOLD_P6_CONDITIONAL_POST_PUBLICATION_PHYSICAL_REQUEST_ALREADY_INDEXED_NO_REPLAY":"CONDITIONAL_POST_NO_REPLAY",
 "HOLD_P6_CONDITIONAL_POST_PUBLICATION_APPEND_UNKNOWN_NO_REPLAY":"CONDITIONAL_POST_NO_REPLAY",
 "HOLD_P6_CONDITIONAL_POST_PUBLICATION_INDEPENDENT_FINAL_APPEND_READBACK":"CONDITIONAL_POST_FINAL_READBACK",
 "HOLD_P6_CONDITIONAL_POST_PRODUCER_ARTIFACT_DIRECTORY":"CONDITIONAL_POST_FINAL_READBACK"
});
export function postDiagnostic(stage,error){
 if(!POST_STAGES.has(stage))throw Error("UNKNOWN_POST_DIAGNOSTIC_STAGE");
 const code=typeof error?.code==="string"?error.code:"";
 const message=typeof error?.message==="string"?error.message:"";
 const category=stage==="CONDITIONAL_POST"&&!code&&Object.hasOwn(CONDITIONAL_POST_HOLDS,message)?CONDITIONAL_POST_HOLDS[message]:
  Object.hasOwn(SQLSTATE_CLASS,code)?SQLSTATE_CLASS[code]:
  /^08[0-9A-Z]{3}$/.test(code)?"DB_CONNECTION":
  /^[0-9A-Z]{5}$/.test(code)?"OTHER_SQLSTATE":"UNCLASSIFIED";
 return Object.freeze({status:"P6_POST_DIAG_NO_PROVIDER_CONTENT",stage,category});
}

// I243/T240: exact reviewed PostgreSQL P0001 guard categories only.
const SOURCE_RESERVATION_GUARD=Object.freeze({
 "P5_PHYSICAL_REST_PRIMARY_FIDS_HARD_DUE_OR_INVALID":"SOURCE_DB_RESERVATION_PRIMARY_FIDS_HARD_DUE_OR_INVALID",
 "P5_PHYSICAL_REST_DELETION_STOP_UNRESOLVED":"SOURCE_DB_RESERVATION_DELETION_STOP_UNRESOLVED",
 "P5_PHYSICAL_REST_LIVE_AUTH_NOT_ENABLED_OR_MISMATCHED":"SOURCE_DB_RESERVATION_AUTH_HOLD",
 "P5_PHYSICAL_REST_GUARD_WRONG_TRIGGER":"SOURCE_DB_RESERVATION_AUTH_HOLD",
 "P5_PHYSICAL_REST_DELETION_STOP_LOCK_BUSY":"SOURCE_DB_RESERVATION_STOP_LOCK_BUSY",
 "P5_GET_RESERVATION_INPUT_HOLD": "SOURCE_DB_RESERVATION_IDENTITY_HOLD",
 "P5_DAILY_RELEASE_OR_CALENDAR_HASH_MISMATCH": "SOURCE_DB_RESERVATION_IDENTITY_HOLD",
 "P5_GET_RESERVATION_DIGEST_MISMATCH": "SOURCE_DB_RESERVATION_IDENTITY_HOLD",
 "P5_EARLY_FOUR_SLOT_SELECTION_MISSING_OR_CHANGED": "SOURCE_DB_RESERVATION_IDENTITY_HOLD",
 "P5_V0080_REAL_GITHUB_PREARM_REQUIRED": "SOURCE_DB_RESERVATION_IDENTITY_HOLD",
 "P5_PHYSICAL_QUERY_NOT_ACTIVE_OR_ALREADY_RESERVED": "SOURCE_DB_RESERVATION_STATE_HOLD",
 "P5_QUERY_NOT_FROZEN": "SOURCE_DB_RESERVATION_STATE_HOLD",
 "P5_ACTUAL_UTC_CHARGE_DAY_MISMATCH_HOLD": "SOURCE_DB_RESERVATION_CLOCK_HOLD",
 "P5_UTC_MIDNIGHT_PAID_DISPATCH_BLACKOUT": "SOURCE_DB_RESERVATION_CLOCK_HOLD",
 "P5_FIDS_GET_NOT_IN_PROSPECTIVE_WINDOW": "SOURCE_DB_RESERVATION_CLOCK_HOLD",
 "P5_CYCLE_BUDGET_NOT_FROZEN": "SOURCE_DB_RESERVATION_BUDGET_HOLD",
 "P5_UTC_CHARGE_DAY_NOT_FROZEN": "SOURCE_DB_RESERVATION_BUDGET_HOLD",
 "P5_CYCLE_API_UNITS_EXHAUSTED": "SOURCE_DB_RESERVATION_BUDGET_HOLD",
 "P5_DAY_API_UNITS_EXHAUSTED": "SOURCE_DB_RESERVATION_BUDGET_HOLD",
 "P5_UTC_CHARGE_DAY_API_UNITS_EXHAUSTED": "SOURCE_DB_RESERVATION_BUDGET_HOLD",
 "P5_V0082_MISSING_PHYSICAL_UTC_BUDGET": "SOURCE_DB_RESERVATION_BUDGET_HOLD",
 "P5_V0082_INCOMPLETE_SEVEN_CATEGORY_UTC_BUDGET": "SOURCE_DB_RESERVATION_BUDGET_HOLD",
 "P5_V0082_SEVEN_CATEGORY_CYCLE_CAP_HOLD": "SOURCE_DB_RESERVATION_BUDGET_HOLD",
 "P5_V0082_PROJECT_CYCLE_REST_CAP_HOLD": "SOURCE_DB_RESERVATION_BUDGET_HOLD",
 "P5_V0082_CATEGORY_ALREADY_EXHAUSTED": "SOURCE_DB_RESERVATION_BUDGET_HOLD",
 "P5_V0082_EXACT_SOURCE_PARTITION_NOT_SIGNED": "SOURCE_DB_RESERVATION_PARTITION_HOLD",
 "P5_V0082_PARENT_CALENDAR_UNVERIFIED": "SOURCE_DB_RESERVATION_PARTITION_HOLD",
 "P5_V0082_PARENT_EXPOSURE_DURATION_MISMATCH": "SOURCE_DB_RESERVATION_PARTITION_HOLD",
 "P5_V0082_PARTITION_OUTSIDE_EXPOSURE": "SOURCE_DB_RESERVATION_PARTITION_HOLD",
 "P5_V0082_EXACT_EXPOSED_SOURCE_RANGE_OR_CATEGORY_MISMATCH": "SOURCE_DB_RESERVATION_PARTITION_HOLD",
 "P5_V0082_UTC_SOURCE_QUERY_GRID_UNDERFUNDED_OR_UNREVIEWED": "SOURCE_DB_RESERVATION_PARTITION_HOLD",
 "P5_V0093_SIGNED_SOURCE_QUERY_MISSING_PARTITION_OR_OVER_COST_CAP": "SOURCE_DB_RESERVATION_PARTITION_HOLD"
});
const RESERVATION_HOLD_LABELS=new Set(["SOURCE_DB_RESERVATION_IDENTITY_HOLD","SOURCE_DB_RESERVATION_STATE_HOLD","SOURCE_DB_RESERVATION_CLOCK_HOLD","SOURCE_DB_RESERVATION_BUDGET_HOLD","SOURCE_DB_RESERVATION_PARTITION_HOLD","SOURCE_DB_RESERVATION_RETENTION_HOLD","SOURCE_DB_RESERVATION_PRIMARY_FIDS_HARD_DUE_OR_INVALID","SOURCE_DB_RESERVATION_DELETION_STOP_UNRESOLVED","SOURCE_DB_RESERVATION_AUTH_HOLD","SOURCE_DB_RESERVATION_STOP_LOCK_BUSY"]);
export function sourceDbDiagnosticLabel(error){
 const m=String(error?.message??"");
 if(error?.code==="P0001"&&Object.hasOwn(SOURCE_RESERVATION_GUARD,m))return SOURCE_RESERVATION_GUARD[m];
 const known={
 HOLD_P6_REAL_PRIVATE_SOURCE_CHILD_SOURCE_DB_RESERVATION_IDENTITY_HOLD_NO_REPLAY:"SOURCE_DB_RESERVATION_IDENTITY_HOLD",
 HOLD_P6_REAL_PRIVATE_SOURCE_CHILD_SOURCE_DB_RESERVATION_STATE_HOLD_NO_REPLAY:"SOURCE_DB_RESERVATION_STATE_HOLD",
 HOLD_P6_REAL_PRIVATE_SOURCE_CHILD_SOURCE_DB_RESERVATION_CLOCK_HOLD_NO_REPLAY:"SOURCE_DB_RESERVATION_CLOCK_HOLD",
 HOLD_P6_REAL_PRIVATE_SOURCE_CHILD_SOURCE_DB_RESERVATION_BUDGET_HOLD_NO_REPLAY:"SOURCE_DB_RESERVATION_BUDGET_HOLD",
 HOLD_P6_REAL_PRIVATE_SOURCE_CHILD_SOURCE_DB_RESERVATION_PARTITION_HOLD_NO_REPLAY:"SOURCE_DB_RESERVATION_PARTITION_HOLD",
 HOLD_P6_REAL_PRIVATE_SOURCE_CHILD_SOURCE_DB_RESERVATION_RETENTION_HOLD_NO_REPLAY:"SOURCE_DB_RESERVATION_RETENTION_HOLD", // historical UV019 evidence, not a specific SQL cause
 HOLD_P6_REAL_PRIVATE_SOURCE_CHILD_SOURCE_DB_RESERVATION_PRIMARY_FIDS_HARD_DUE_OR_INVALID_NO_REPLAY:"SOURCE_DB_RESERVATION_PRIMARY_FIDS_HARD_DUE_OR_INVALID",
 HOLD_P6_REAL_PRIVATE_SOURCE_CHILD_SOURCE_DB_RESERVATION_DELETION_STOP_UNRESOLVED_NO_REPLAY:"SOURCE_DB_RESERVATION_DELETION_STOP_UNRESOLVED",
 HOLD_P6_REAL_PRIVATE_SOURCE_CHILD_SOURCE_DB_RESERVATION_AUTH_HOLD_NO_REPLAY:"SOURCE_DB_RESERVATION_AUTH_HOLD",
 HOLD_P6_REAL_PRIVATE_SOURCE_CHILD_SOURCE_DB_RESERVATION_STOP_LOCK_BUSY_NO_REPLAY:"SOURCE_DB_RESERVATION_STOP_LOCK_BUSY",
 HOLD_P6_REAL_PRIVATE_SOURCE_CHILD_SOURCE_DB_RESERVATION_UNCLASSIFIED_SQLSTATE_NO_REPLAY:"SOURCE_DB_RESERVATION_UNCLASSIFIED_SQLSTATE",
 HOLD_P6_REAL_PRIVATE_SOURCE_CHILD_SOURCE_LOCAL_GEOMETRY_HOLD_NO_REPLAY:"SOURCE_LOCAL_GEOMETRY_HOLD",
 HOLD_P6_REAL_PRIVATE_SOURCE_CHILD_SOURCE_SLOT_HARD_LATEST_ELAPSED_NO_REPLAY:"SOURCE_SLOT_HARD_LATEST_ELAPSED",
 HOLD_P6_REAL_PRIVATE_SOURCE_CHILD_ORIGINAL_HTTP_NO_CONTENT_UNOBSERVED_NO_REPLAY:"SOURCE_HTTP_NO_CONTENT_UNOBSERVED",
 HOLD_P6_REAL_PRIVATE_SOURCE_CHILD_ORIGINAL_HTTP_RESET_CONTENT_UNOBSERVED_NO_REPLAY:"SOURCE_HTTP_RESET_CONTENT_UNOBSERVED",
 HOLD_P6_REAL_PRIVATE_SOURCE_CHILD_ORIGINAL_HTTP_SERVER_ERROR_UNOBSERVED_NO_REPLAY:"SOURCE_HTTP_SERVER_ERROR_UNOBSERVED",
 REFUSED_PHASE5_V0079_SCOPED_DB_SOURCE_PERSISTENCE_PRIVILEGES_NOT_READY_NO_RESERVATION:"SOURCE_PERSISTENCE_NOT_READY",
 REFUSED_PHASE5_V0079_SCOPED_DB_PHYSICAL_POSTCOMMIT_READBACK_FAILED_NO_DISPATCH:"SOURCE_RESERVATION_READBACK_FAILED",
 REFUSED_PHASE5_V0079_SCOPED_DB_POSTCOMMIT_SOURCE_BINDING_UNAVAILABLE:"SOURCE_ORIGINAL_BINDING_READBACK_FAILED",
 REFUSED_PHASE5_V0079_SCOPED_DB_POSTCOMMIT_ORIGINAL_DIGEST_MISMATCH:"SOURCE_ORIGINAL_BINDING_READBACK_FAILED",
 REFUSED_PHASE5_V0079_SCOPED_DB_FROZEN_QUERY_OR_SELECTION_CHANGED:"SOURCE_FROZEN_QUERY_CHANGED",
 FIDS_BOUND_NORMALIZATION_INCOMPLETE_ROLLBACK:"SOURCE_NORMALIZATION_INCOMPLETE",
 FIDS_BOUND_LEGACY_CONFLICT_FALLBACK_INCOMPLETE_ROLLBACK:"SOURCE_NORMALIZATION_INCOMPLETE"
 };
 return Object.hasOwn(known,m)?known[m]:postDiagnostic("SOURCE_HINT_SCAN",error).category;
}

// Outer transport diagnostics: fixed stage and SQL category only. Never echo
// arbitrary exceptions, private packet paths, digests, or response bodies.
const SOURCE_CHILD_STAGES=new Set(["ADMISSION","READER_CONNECT","READER_ROLE","SIGNED_DAY_READ","SIGNED_DAY_VERIFY","SIGNED_ROUTE_BIND","SIGNED_QUERY_READ","SIGNED_QUERY_VERIFY","READER_CLOSE","ROUTE_BINDING","ORIGINAL_ADMISSION","ORIGINAL_SUBPROCESS","EPHEMERAL_CLEANUP"]);
export function sourceChildFailureDiagnostic(stage,error){
 if(!SOURCE_CHILD_STAGES.has(stage))throw Error("UNKNOWN_SOURCE_CHILD_DIAGNOSTIC_STAGE");
 return Object.freeze({status:"P6_SOURCE_CHILD_FAILURE_DIAG_NO_PROVIDER_CONTENT",stage,category:sourceDbDiagnosticLabel(error)});
}

/** GitHub job logs add timestamps. Only complete allowlisted lines,
 * never echoed shell commands, raw output, or arbitrary strings. */
export function readSafeTimestampedSourceDiagnostics(log){
 if(typeof log!=="string"||log.length>10*1024*1024)return [];
 const lines=[];
 for(const line of log.split(/\r?\n/)){
  const m=/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,9})?Z P6_SOURCE_DIAG ([A-Z0-9_]+)$/.exec(line);
  if(m&&LABELS.has(m[1]))lines.push(PREFIX+m[1]);
 }
 return readSafeSourceDiagnosticLines(lines.join("\n"),null).map(x=>x.slice(PREFIX.length));
}
const EXACT_PAID_STEP="Authenticate real private PG16 signed index and query, then ORIGINAL one-physical-GET child";
// Exact alternate spelling was observed in actual GitHub job metadata
// 45562205543: GitHub's secret masking can redact a substring of PG16.
const MASKED_PAID_STEP="Authenticate real private PG***6 signed index and query, then ORIGINAL one-physical-GET child";
export const isP6PaidSourceStep=x=>x?.name===EXACT_PAID_STEP||x?.name===MASKED_PAID_STEP;
const ACTOR_ONLY_STEP="Admission for real actor preflight ONLY (no paid capability)";
const PRE_FOLLOWON_STEP="Review and publish later PRE using existing private registry (NONPAID, separately approved)";
const JOB_FAILURES=new Set(["failure","cancelled","timed_out"]);
// The existing PRE follow-on reports registry publication, not Stage14
// execution. Read only fixed aggregate fields in its exact step window.
// GitHub sometimes masks a numeric token (e.g. ***9). Replace the entire
// masked scalar with null, never infer the concealed number. Quoted strings
// remain untouched; unknown report schemas are not interpreted.
const PRE_REPORT_STATUSES=new Set([
 "ACTUAL_SOURCE_TO_LATER_REVIEW_RUNTIME_NO_PAID_GO",
 "ACTUAL_SOURCE_TO_CONDITIONAL_LATER_REGISTRY_NO_PAID_GO",
 "ACTUAL_SOURCE_TO_NATIVE_T24_REGISTRY_NO_PAID_GO",
 "ACTUAL_SOURCE_TO_CONDITIONAL_T24_REGISTRY_NO_PAID_GO",
 "ACTUAL_SOURCE_TO_NATIVE_T***4_REGISTRY_NO_PAID_GO",
 "ACTUAL_SOURCE_TO_CONDITIONAL_T***4_REGISTRY_NO_PAID_GO"
]);
function prePublication(status,nativeShards=null,conditionalShards=null,insertedPrivateRows=null){
 return Object.freeze({status,nativeShards,conditionalShards,insertedPrivateRows,actualPreCommitVerified:false});
}
export function readP6PreFollowOnPublication(log,step){
 if(step?.conclusion==="skipped")return prePublication("PRE_STEP_SKIPPED");
 if(JOB_FAILURES.has(step?.conclusion))return prePublication("PRE_STEP_FAILED_OR_INTERRUPTED_NO_COMMIT_PROOF");
 const unknown=()=>prePublication("PRE_REPORT_UNAVAILABLE_OR_AMBIGUOUS");
 const win=stepLogWindow(step);
 if(step?.conclusion!=="success"||!win||typeof log!=="string"||log.length>10*1024*1024)return unknown();
 const records=[];
 for(const line of log.split(/\r?\n/)){
  const m=/^(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,9})?Z) (\{"status":"([^"]+)".*\})$/.exec(line);
  if(!m||!PRE_REPORT_STATUSES.has(m[3]))continue;
  const at=Date.parse(m[1]);if(!Number.isFinite(at)||at<win.start||at>=win.endExclusive)continue;
  if(m[2].length>512*1024||records.length!==0)return unknown();
  const raw=m[2];
  // Reject ambiguous duplicate count keys, including nested occurrences.
  for(const k of ["committedShardCount","conditionalCommittedShardCount","insertedPrivateRows"])
   if((raw.match(new RegExp('"'+k+'"\\s*:',"g"))??[]).length>1)return unknown();
  try{
   const clean=raw.replace(/"(?:[^"\\]|\\.)*"|-?[0-9*]+(?:\.[0-9*]+)?(?:[eE][+-]?[0-9*]+)?/g,
    token=>token.startsWith('"')||!token.includes("***")?token:"null");
   const row=JSON.parse(clean);
   if(!row||row.status!==m[3]||row.providerCalls!==0||row.phase6PaidGo!==false)return unknown();
   records.push(row);
  }catch{return unknown();}
 }
 if(records.length!==1)return unknown();
 const row=records[0],keys=["committedShardCount","conditionalCommittedShardCount","insertedPrivateRows"];
 const counts=keys.map(k=>row[k]===undefined||row[k]===null?null:row[k]);
 if(counts.some(x=>x!==null&&(!Number.isSafeInteger(x)||x<0)))return unknown();
 const [native,conditional,rows]=counts;
 if(native===0&&conditional===0&&rows>0)return unknown();
 if(native>0||conditional>0)return prePublication("PRE_REGISTRY_SHARDS_REPORTED_POSITIVE_NOT_PRE_COMMIT",...counts);
 if(native===0&&conditional===0)return prePublication("PRE_REGISTRY_SHARDS_REPORTED_ZERO",...counts);
 return prePublication("PRE_REGISTRY_COUNTS_UNVERIFIED",...counts);
}

function stepLogWindow(step){
 const clock=x=>typeof x==="string"&&/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?Z$/.test(x)?Date.parse(x):NaN;
 const start=clock(step.started_at),end=clock(step.completed_at);
 // GitHub step metadata has second precision; log events have fractions.
 if(!Number.isFinite(start)||!Number.isFinite(end)||end<start)return null;
 return {start,endExclusive:end+1000};
}
function paidStepDiagnostics(log,step){
 const win=stepLogWindow(step);
 if(!win||typeof log!=="string"||log.length>10*1024*1024)return [];
 const lines=log.split(/\r?\n/).filter(line=>{
  const ts=line.slice(0,line.indexOf(" ")),time=Date.parse(ts);
  return Number.isFinite(time)&&time>=win.start&&time<win.endExclusive;
 });
 return readSafeTimestampedSourceDiagnostics(lines.join("\n"));
}
const JOB_NAME="exact-private-source-existing-one-get-child";
const HTTP_LABELS=new Set([...LABELS].filter(x=>x.startsWith("HTTP_")&&x!=="HTTP_STARTED"));

// A known response is not evidence of a provider-caused terminal gap
// when a conflicting internal failure or persistence marker also exists.
// Use one exact, bounded predicate for the child and owner audit.
const responseGapConflict=x=>RESERVATION_HOLD_LABELS.has(x)||x.startsWith("DB_")||
 ["INNER_FAILED","OTHER_SQLSTATE","UNCLASSIFIED","SOURCE_LOCAL_GEOMETRY_HOLD",
 "SOURCE_SLOT_HARD_LATEST_ELAPSED","SOURCE_PERSISTENCE_NOT_READY","SOURCE_RESERVATION_READBACK_FAILED",
 "SOURCE_ORIGINAL_BINDING_READBACK_FAILED","SOURCE_FROZEN_QUERY_CHANGED","SOURCE_NORMALIZATION_INCOMPLETE",
 "OUTCOME_TIMELY","OUTCOME_LATE","ORIGINAL_PERSIST_STARTED","ORIGINAL_PERSIST_CONFIRMED"].includes(x);
function terminalProviderGap(labels){
 const d=new Set(labels),http=[...d].filter(x=>HTTP_LABELS.has(x));
 const body=[...d].filter(x=>x.startsWith("FIDS_BODY_")||x==="FIDS_DEPARTURES_MISSING"||x==="FIDS_ARRIVALS_MISSING");
 if([...d].some(responseGapConflict)||http.length!==1||
    !["RESERVATION_CONFIRMED","HTTP_STARTED","OUTCOME_UNOBSERVED"].every(x=>d.has(x)))return null;
 if(["HTTP_NO_CONTENT","HTTP_RESET_CONTENT"].includes(http[0])&&body.length===1&&body[0]==="FIDS_BODY_UNAVAILABLE")
  return http[0].slice(5);
 // Actual UV001 48443069299: a complete 5xx reservation/response chain.
 // Never convert it into successful acquisition, a retry, or a refund.
 if(http[0]==="HTTP_SERVER_ERROR"&&["PREARM_COMMITTED","SIGNED_SLOT_REACHED","RESERVATION_STARTED"].every(x=>d.has(x))&&
    (body.length===0||body.length===1&&body[0]==="FIDS_BODY_UNAVAILABLE"))return "SERVER_ERROR";
 return null;
}
/** A documented 204 is operational success, never a synthetic original.
 * Admission, reservation, custody and every other failure remain visible. */
export function sourceOriginalExitCode(outcome,httpStatus){
 if(outcome?.status==="SOURCE_ORIGINAL_BOUND_TIMELY_NOT_FLIGHT_PRE")return 0;
 return httpStatus===204&&outcome?.status==="SOURCE_UNOBSERVED_OR_UNPERSISTED"&&
  outcome.physicalAttemptsReserved===1&&outcome.providerOriginalBound===false&&
  outcome.actualPreCertified===false?0:3;
}
export function sourceOriginalChildNoContent(child){
 if(child?.error||child?.signal||child?.status!==0)return false;
 const labels=readSafeSourceDiagnosticLines(child.stdout,child.stderr).map(x=>x.slice(PREFIX.length));
 return labels.includes("PREARM_COMMITTED")&&terminalProviderGap(labels)==="NO_CONTENT";
}
// A prearm that reached the exact original hard-latest boundary never
// enters physical reservation. Only a consistent fixed chain can name it.
function sourceSlotElapsedEvidence(labels){
 if(!labels.includes("SOURCE_SLOT_HARD_LATEST_ELAPSED"))return null;
 return ["INNER_ADMITTED","DUE_QUEUE_BOUND","PREARM_COMMITTED","INNER_FAILED"].every(x=>labels.includes(x))&&
  !labels.some(x=>["SOURCE_LOCAL_GEOMETRY_HOLD","SIGNED_SLOT_REACHED","RESERVATION_STARTED","RESERVATION_CONFIRMED","HTTP_STARTED"].includes(x)||
    RESERVATION_HOLD_LABELS.has(x)||HTTP_LABELS.has(x)||x.startsWith("FIDS_")||x.startsWith("ORIGINAL_PERSIST_")||x.startsWith("OUTCOME_"))?
  "CONSISTENT":"CONTRADICTORY";
}
export function sourceOriginalChildFailureCode(child){
 if(child?.error||child?.signal||!Number.isSafeInteger(child?.status)||child.status<=0)return "ORIGINAL_ONE_GET_CHILD_FAILED_AMBIGUOUS_NO_REPLAY";
 const labels=readSafeSourceDiagnosticLines(child.stdout,child.stderr).map(x=>x.slice(PREFIX.length));
 const elapsed=sourceSlotElapsedEvidence(labels);
 if(elapsed!==null)return elapsed==="CONSISTENT"?"SOURCE_SLOT_HARD_LATEST_ELAPSED_NO_REPLAY":"ORIGINAL_ONE_GET_CHILD_FAILED_AMBIGUOUS_NO_REPLAY";
 const holds=labels.filter(x=>RESERVATION_HOLD_LABELS.has(x));
 if(holds.length>1||holds.length&&labels.some(x=>x==="RESERVATION_CONFIRMED"||x==="HTTP_STARTED"||HTTP_LABELS.has(x)||x.startsWith("FIDS_BODY_")||x.startsWith("FIDS_DEPARTURES_")||x.startsWith("FIDS_ARRIVALS_")||x.startsWith("ORIGINAL_PERSIST_")||x.startsWith("OUTCOME_")||x==="SOURCE_LOCAL_GEOMETRY_HOLD"))return "ORIGINAL_ONE_GET_CHILD_FAILED_AMBIGUOUS_NO_REPLAY";
 const outcome=terminalProviderGap(labels);
 if(outcome)return "ORIGINAL_HTTP_"+outcome+"_UNOBSERVED_NO_REPLAY";
 if(labels.includes("INNER_ADMITTED")&&labels.includes("SOURCE_LOCAL_GEOMETRY_HOLD")&&
    !labels.some(x=>["SOURCE_LOCAL_GEOMETRY_VERIFIED","DUE_QUEUE_BOUND","PREARM_COMMITTED","SIGNED_SLOT_REACHED","RESERVATION_STARTED","RESERVATION_CONFIRMED","HTTP_STARTED"].includes(x)||HTTP_LABELS.has(x)||x.startsWith("FIDS_BODY_")||x.startsWith("FIDS_DEPARTURES_")||x.startsWith("FIDS_ARRIVALS_")||x.startsWith("ORIGINAL_PERSIST_")||x.startsWith("OUTCOME_")))
  return "SOURCE_LOCAL_GEOMETRY_HOLD_NO_REPLAY";
 // Do not infer rollback, charge, or new retry authority from failed
 // reservation telemetry. Require an internally consistent pre-HTTP chain.
 const reservationLabels=labels.filter(x=>RESERVATION_HOLD_LABELS.has(x)||x==="OTHER_SQLSTATE");
 if(reservationLabels.length===1&&["INNER_ADMITTED","DUE_QUEUE_BOUND","PREARM_COMMITTED","SIGNED_SLOT_REACHED","RESERVATION_STARTED","INNER_FAILED"].every(x=>labels.includes(x))&&
    !labels.some(x=>x==="RESERVATION_CONFIRMED"||x==="HTTP_STARTED"||HTTP_LABELS.has(x)||x.startsWith("FIDS_BODY_")||x.startsWith("FIDS_ARRIVALS_")||x.startsWith("FIDS_DEPARTURES_")||x.startsWith("OUTCOME_")||x.startsWith("ORIGINAL_PERSIST_")))
  return (reservationLabels[0]==="OTHER_SQLSTATE"?"SOURCE_DB_RESERVATION_UNCLASSIFIED_SQLSTATE":reservationLabels[0])+"_NO_REPLAY";
 return "ORIGINAL_ONE_GET_CHILD_FAILED_AMBIGUOUS_NO_REPLAY";
}

/** A full prearm can occupy twenty of the most recent run rows. Keep the
 * metadata window bounded but inspect terminal results independently of
 * active rows so recurring failures do not disappear from the report. */
export function selectP6PaidChildAuditRuns(page,limit=64){
 if(!Number.isSafeInteger(limit)||limit<1||limit>64||!Number.isSafeInteger(page?.total_count)||page.total_count<0||
    !Array.isArray(page.workflow_runs)||page.workflow_runs.length!==Math.min(page.total_count,100))throw Error("AUDIT_METADATA_UNVERIFIED");
 const rows=page.workflow_runs,seen=new Set();
 for(const x of rows){
  if(!Number.isSafeInteger(x?.id)||x.id<=0||seen.has(x.id)||!["completed","queued","in_progress","waiting","requested","pending"].includes(x.status)||
     typeof x.created_at!=="string"||!Number.isFinite(Date.parse(x.created_at)))throw Error("AUDIT_METADATA_UNVERIFIED");
  seen.add(x.id);
 }
 const active=rows.filter(x=>x.status!=="completed"),terminal=rows.filter(x=>x.status==="completed").sort((a,b)=>Date.parse(b.created_at)-Date.parse(a.created_at)||b.id-a.id);
 const selected=terminal.slice(0,limit);
 return {selected:[...active,...selected],metadataRows:rows.length,activeMetadataRows:active.length,terminalMetadataRows:terminal.length,
  terminalSelected:selected.length,terminalOmitted:terminal.length-selected.length,allMatchingMetadataInspected:page.total_count===rows.length};
}

/** Fixed causal boundary from the existing receipt only. An HTTP status
 * does not prove why the provider returned it. No retry or commit authority. */
function sourceCausalEvidence(status,d,followOnPre,followOnPublication){
 const has=x=>d.includes(x);
 const result=(stage,reason,evidence)=>Object.freeze({stage,reason,evidence,rootCauseEstablished:false,replayAuthorized:false});
 if(status==="CONTRADICTORY_DIAGNOSTICS_REVIEW")return result("UNKNOWN","CONTRADICTORY_MARKERS","UNRESOLVED");
 if(status==="SOURCE_SLOT_HARD_LATEST_ELAPSED_NO_ORIGINAL_PROOF")return result("SOURCE_PREARM_WAIT","SOURCE_SLOT_HARD_LATEST_ELAPSED","OBSERVED_INTERNAL_REFUSAL");
 if(has("SOURCE_LOCAL_GEOMETRY_HOLD")&&d.some(x=>["SOURCE_LOCAL_GEOMETRY_VERIFIED","DUE_QUEUE_BOUND","PREARM_COMMITTED","RESERVATION_STARTED","RESERVATION_CONFIRMED","HTTP_STARTED"].includes(x)||HTTP_LABELS.has(x)||x.startsWith("ORIGINAL_PERSIST_")||x.startsWith("OUTCOME_")))
  return result("UNKNOWN","CONTRADICTORY_GEOMETRY_MARKERS","UNRESOLVED");
 if(["TIMELY_ORIGINAL_REPORTED_BY_CHILD","LATE_ORIGINAL_REPORTED_BY_CHILD","ORIGINAL_PERSIST_REPORTED_TIMING_UNVERIFIED"].includes(status)){
  if(followOnPre==="STEP_FAILED_OR_INTERRUPTED")return result("PRE_FOLLOWON","ORIGINAL_REPORTED_PRE_STEP_FAILED","OBSERVED_STEP_NOT_ROOT_CAUSE");
  if(followOnPre==="STEP_SUCCEEDED_NOT_COMMIT_PROOF"&&followOnPublication?.status==="PRE_REGISTRY_SHARDS_REPORTED_ZERO")
   return result("PRE_FOLLOWON","ORIGINAL_REPORTED_ZERO_PRE_REGISTRY_SHARDS","OBSERVED_REGISTRY_REPORT_NOT_PRE_COMMIT");
  return result("SOURCE_PERSISTENCE",status,"OBSERVED_MARKERS_NOT_INDEPENDENT_COMMIT");
 }
 if(["NONPAID_ACTOR_PREFLIGHT_NO_COLLECTION","PAID_STEP_SKIPPED_NO_COLLECTION_PROOF"].includes(status))
  return result("CHILD_ADMISSION",status,"OBSERVED_STEP_NOT_ROOT_CAUSE");
 if(!d.length)return result("UNKNOWN",status,"UNRESOLVED");
 if(has("INNER_ADMITTED")&&has("SOURCE_LOCAL_GEOMETRY_HOLD"))
  return result("SOURCE_LOCAL_FRAME","SIGNED_LOCAL_GEOMETRY_REFUSED","OBSERVED_INTERNAL_REFUSAL");
 const holds=d.filter(x=>RESERVATION_HOLD_LABELS.has(x));
 if(holds.length===1&&has("RESERVATION_STARTED")&&!has("RESERVATION_CONFIRMED")&&!has("HTTP_STARTED")&&!d.some(x=>HTTP_LABELS.has(x)))
  return result("SOURCE_RESERVATION",holds[0],"OBSERVED_INTERNAL_REFUSAL");
 if(status.startsWith("HTTP_TRANSPORT_"))return result("HTTP_TRANSPORT",status,"OBSERVED_TRANSPORT_CATEGORY_CAUSE_UNRESOLVED");
 if(has("HTTP_OK")){
  const body=d.filter(x=>x.startsWith("FIDS_BODY_")||x.startsWith("FIDS_DEPARTURES_")||x.startsWith("FIDS_ARRIVALS_"));
  if(body.length===1&&body[0]!=="FIDS_BODY_VALID"&&!has("ORIGINAL_PERSIST_STARTED"))
   return result("SOURCE_RESPONSE_DECODE",body[0],"OBSERVED_BODY_DIAGNOSTIC");
  if(body.length>1)return result("UNKNOWN","CONTRADICTORY_BODY_MARKERS","UNRESOLVED");
  const persist=d.filter(x=>["SOURCE_NORMALIZATION_INCOMPLETE","SOURCE_ORIGINAL_BINDING_READBACK_FAILED","SOURCE_FROZEN_QUERY_CHANGED","SOURCE_PERSISTENCE_NOT_READY"].includes(x));
  if(persist.length===1)return result("SOURCE_PERSISTENCE",persist[0],"OBSERVED_INTERNAL_REFUSAL");
  return result("SOURCE_PERSISTENCE","HTTP_OK_BINDING_NOT_PROVED","UNRESOLVED");
 }
 if(d.some(x=>HTTP_LABELS.has(x)))return result("PROVIDER_RESPONSE",status,"OBSERVED_RESPONSE_CAUSE_UNRESOLVED");
 if(has("RESERVATION_CONFIRMED"))return result("AFTER_RESERVATION","NO_ORIGINAL_PROOF","UNRESOLVED");
 return result("UNKNOWN",status,"UNRESOLVED");
}
/** One exact private child, not parent ACK, billing or PRE. An overall red
 * job may still have committed a timely original before follow-on failure. */
export function classifyP6PaidChildReceipt(run,jobs,log){
 let followOnPre="NOT_ASSESSED",followOnPublication=prePublication("PRE_STEP_NOT_ASSESSED");
 const out=(status,diagnostics=[])=>Object.freeze({runId:Number.isSafeInteger(run?.id)&&run.id>0?run.id:null,status,
  diagnostics,followOnPre,followOnPublication,causalEvidence:sourceCausalEvidence(status,diagnostics,followOnPre,followOnPublication),
  providerBillingVerified:false,independentDbReadbackVerified:false,actualPreCommitVerified:false,trainingEligibilityCertified:false});
 if(!Number.isSafeInteger(run?.id)||run.id<=0||!/^[a-f0-9]{40}$/.test(run.head_sha??"")||run.event!=="workflow_dispatch"||run.head_branch!=="main"||
  run.run_attempt!==1||!Array.isArray(jobs))return out("RUN_IDENTITY_UNVERIFIED");
 if(run.status!=="completed")return out("RUN_NOT_TERMINAL");
 const found=jobs.filter(j=>j.name===JOB_NAME);
 if(found.length!==1||jobs.some(j=>j.name!==JOB_NAME&&j.conclusion!=="skipped"))return out("JOB_SCOPE_UNVERIFIED");
 const j=found[0];
 if(j.run_id!==run.id||j.head_sha!==run.head_sha||j.run_attempt!==1||j.status!=="completed"||!Array.isArray(j.steps))return out("JOB_IDENTITY_UNVERIFIED");
 const paid=j.steps.filter(isP6PaidSourceStep),actor=j.steps.filter(x=>x.name===ACTOR_ONLY_STEP),pre=j.steps.filter(x=>x.name===PRE_FOLLOWON_STEP);
 if(pre.length>1)return out("STEP_SCOPE_UNVERIFIED");
 if(paid.length!==1||actor.length!==1)return out("STEP_SCOPE_UNVERIFIED");
 if(paid[0].conclusion==="skipped"&&actor[0].conclusion==="success")return out("NONPAID_ACTOR_PREFLIGHT_NO_COLLECTION");
 if(paid[0].conclusion==="skipped")return out("PAID_STEP_SKIPPED_NO_COLLECTION_PROOF");
 if(!["success","failure","cancelled","timed_out"].includes(paid[0].conclusion)||actor[0].conclusion!=="skipped")return out("STEP_SCOPE_UNVERIFIED");
 if(!stepLogWindow(paid[0]))return out("PAID_STEP_CLOCK_UNVERIFIED");
 if(pre.length===1){
  if(pre[0].conclusion==="success")followOnPre="STEP_SUCCEEDED_NOT_COMMIT_PROOF";
  else if(JOB_FAILURES.has(pre[0].conclusion))followOnPre="STEP_FAILED_OR_INTERRUPTED";
  else if(pre[0].conclusion==="skipped")followOnPre="STEP_SKIPPED";
  followOnPublication=readP6PreFollowOnPublication(log,pre[0]);
 }
 const d=paidStepDiagnostics(log,paid[0]),has=x=>d.includes(x),http=d.filter(x=>HTTP_LABELS.has(x)),outcomes=d.filter(x=>["OUTCOME_TIMELY","OUTCOME_LATE","OUTCOME_UNOBSERVED"].includes(x));
 if(!d.length)return out("PAID_STEP_LOG_UNAVAILABLE_OR_NO_DIAGNOSTIC");
 const elapsed=sourceSlotElapsedEvidence(d);
 if(elapsed!==null)return out(elapsed==="CONSISTENT"&&paid[0].conclusion==="failure"?
  "SOURCE_SLOT_HARD_LATEST_ELAPSED_NO_ORIGINAL_PROOF":"CONTRADICTORY_DIAGNOSTICS_REVIEW",d);
 const reservationHolds=d.filter(x=>RESERVATION_HOLD_LABELS.has(x));
 const downstream=has("RESERVATION_CONFIRMED")||has("HTTP_STARTED")||http.length>0||
  d.some(x=>x.startsWith("ORIGINAL_PERSIST_")||x.startsWith("OUTCOME_")||x.startsWith("FIDS_BODY_")||x.startsWith("FIDS_DEPARTURES_")||x.startsWith("FIDS_ARRIVALS_"));
 if(reservationHolds.length>1||reservationHolds.length===1&&downstream)
  return out("CONTRADICTORY_DIAGNOSTICS_REVIEW",d);
 if(http.length>1||outcomes.length>1||
  has("ORIGINAL_PERSIST_CONFIRMED")&&(!has("HTTP_OK")||!has("RESERVATION_CONFIRMED")||has("OUTCOME_UNOBSERVED"))||
  (has("OUTCOME_TIMELY")||has("OUTCOME_LATE"))&&!has("ORIGINAL_PERSIST_CONFIRMED"))return out("CONTRADICTORY_DIAGNOSTICS_REVIEW",d);
 if(has("PREARM_COMMITTED")&&has("RESERVATION_CONFIRMED")&&has("HTTP_OK")&&has("ORIGINAL_PERSIST_CONFIRMED")){
  if(has("OUTCOME_TIMELY"))return out("TIMELY_ORIGINAL_REPORTED_BY_CHILD",d);
  if(has("OUTCOME_LATE"))return out("LATE_ORIGINAL_REPORTED_BY_CHILD",d);
  return out("ORIGINAL_PERSIST_REPORTED_TIMING_UNVERIFIED",d);
 }
 const terminalGap=terminalProviderGap(d);
 if(terminalGap)return out("HTTP_"+terminalGap+"_UNOBSERVED_NO_ORIGINAL_PROOF",d);
 // A response marker combined with an internal error cannot establish
 // an exclusively provider-side failure. Preserve ambiguity explicitly.
 if(http.length===1&&["HTTP_NO_CONTENT","HTTP_RESET_CONTENT","HTTP_SERVER_ERROR"].includes(http[0])&&d.some(responseGapConflict))
  return out("CONTRADICTORY_DIAGNOSTICS_REVIEW",d);
 if(has("HTTP_REDIRECT_BLOCKED"))return out("HTTP_REDIRECT_BLOCKED_NO_ORIGINAL_PROOF",d);
 if(has("HTTP_PARTIAL_CONTENT"))return out("HTTP_PARTIAL_CONTENT_NO_ORIGINAL_PROOF",d);
 if(has("HTTP_UNEXPECTED_SUCCESS"))return out("HTTP_UNEXPECTED_SUCCESS_NO_ORIGINAL_PROOF",d);
 const transport=http.find(x=>x.startsWith("HTTP_TRANSPORT_"));
 if(transport)return out(transport+"_NO_ORIGINAL_PROOF",d);
 if(has("HTTP_RATE_LIMIT"))return out("RATE_LIMIT_NO_ORIGINAL_PROOF",d);
 if(has("HTTP_OK"))return out("HTTP_OK_NO_ORIGINAL_PROOF",d);
 // Preserve exact fixed response classes instead of collapsing auth,
 // server, client and unexpected-status cases into one generic bucket.
 if(http.length===1)return out(http[0]+"_NO_ORIGINAL_PROOF",d);
 if(has("RESERVATION_CONFIRMED"))return out("RESERVATION_NO_ORIGINAL_PROOF",d);
 if(reservationHolds.length===1&&has("RESERVATION_STARTED"))
  return out(reservationHolds[0]+"_NO_ORIGINAL_PROOF",d);
 return out("ADMISSION_OR_TRANSPORT_UNVERIFIED_NO_ORIGINAL_PROOF",d);
}
