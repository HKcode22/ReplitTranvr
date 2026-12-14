import test from "node:test";
import assert from "node:assert/strict";
import {createSafeSourceDiagnosticStream,runSafeSourceDiagnosticSubprocess,sourceDiagnosticLine,readSafeSourceDiagnosticLines,sourceHttpDiagnosticLabel,sourceTransportDiagnosticLabel,postDiagnostic,sourceDbDiagnosticLabel,sourceChildFailureDiagnostic,readSafeTimestampedSourceDiagnostics,classifyP6PaidChildReceipt} from "../scripts/v39_phase5b_source_diagnostics_v39.mjs";
test("only fixed complete diagnostic lines are returned, never arbitrary captured data",()=>{
 const ok=sourceDiagnosticLine("RESERVATION_CONFIRMED");
 const no=sourceDiagnosticLine("HTTP_AUTH_REJECTED");
 const out=readSafeSourceDiagnosticLines(Buffer.from("postgres://private-secret\n"+ok+"\n"+ok+"\nP6_SOURCE_DIAG HTTP_OK extra-secret\n"),"prefix "+no+"\n"+no+"\nP6_SOURCE_DIAG ARBITRARY_PRIVATE_CONTENT");
 assert.deepEqual(out,[ok,no]);
 assert.throws(()=>sourceDiagnosticLine("some-secret"),/UNKNOWN_SOURCE_DIAGNOSTIC_LABEL/);
 assert.deepEqual(readSafeSourceDiagnosticLines(null,{}),[]);
});
test("HTTP diagnostic labels distinguish auth, rate, client, server, OK and other without body or URL",()=>{
 for(const [code,ok,label] of [[200,true,"HTTP_OK"],[204,true,"HTTP_NO_CONTENT"],[205,true,"HTTP_RESET_CONTENT"],[401,false,"HTTP_AUTH_REJECTED"],[403,false,"HTTP_AUTH_REJECTED"],[429,false,"HTTP_RATE_LIMIT"],[404,false,"HTTP_OTHER_CLIENT_ERROR"],[503,false,"HTTP_SERVER_ERROR"],[301,false,"HTTP_REDIRECT_BLOCKED"],[302,false,"HTTP_REDIRECT_BLOCKED"],[303,false,"HTTP_REDIRECT_BLOCKED"],[307,false,"HTTP_REDIRECT_BLOCKED"],[308,false,"HTTP_REDIRECT_BLOCKED"],[304,false,"HTTP_OTHER_STATUS"]])
  assert.equal(sourceHttpDiagnosticLabel(code,ok),label);
});

test("native POST error reporting reveals only fixed stages and SQL categories",()=>{
 for(const [code,category] of [["42501","DB_PERMISSION"],["42883","DB_OPERATOR_OR_FUNCTION_MISSING"],["42703","DB_COLUMN_MISSING"],["08006","DB_CONNECTION"],["57014","DB_QUERY_CANCELED"],["23505","OTHER_SQLSTATE"],["private-secret","UNCLASSIFIED"]]){
  const out=postDiagnostic("SOURCE_HINT_SCAN",{code,message:"secret DSN raw payload"});
  assert.deepEqual(out,{status:"P6_POST_DIAG_NO_PROVIDER_CONTENT",stage:"SOURCE_HINT_SCAN",category});
  assert(!JSON.stringify(out).includes("secret"));
 }
 assert.throws(()=>postDiagnostic("private-secret",{}),/UNKNOWN_POST_DIAGNOSTIC_STAGE/);
});

test("F042 conditional POST diagnostics distinguish reviewed refusal categories without raw identifiers or payloads",()=>{
 const known=[["HOLD_P6_CONDITIONAL_POST_PRODUCER_KEY","CONDITIONAL_POST_ADMISSION"],["HOLD_P6_CONDITIONAL_POST_PRODUCER_EXISTING_DISTINCT_POST_DAY_KEYS_ONLY","CONDITIONAL_POST_ADMISSION"],["HOLD_P6_CONDITIONAL_POST_PRODUCER_EXACT_DIRECT_RESTRICTED_READERS","CONDITIONAL_POST_ADMISSION"],["HOLD_P6_CONDITIONAL_POST_PUBLICATION_EXPLICIT_QUERY_SCOPE","CONDITIONAL_POST_ADMISSION"],["HOLD_P6_CONDITIONAL_POST_PUBLICATION_COMPLETE_EXACT_CANDIDATE_SCOPE","CONDITIONAL_POST_SIGNED_SCOPE"],["HOLD_P6_CONDITIONAL_POST_PUBLICATION_COMPLETE_CANDIDATE_PAGE_REQUIRED","CONDITIONAL_POST_SIGNED_SCOPE"],["HOLD_P6_CONDITIONAL_POST_PUBLICATION_PROSPECTIVE_CANDIDATE_CLOCK_OR_TASK_DRIFT","CONDITIONAL_POST_SIGNED_SCOPE"],["HOLD_P6_CONDITIONAL_POST_PUBLICATION_ACTUAL_PRE_AND_PHYSICAL_SOURCE_SCOPE","CONDITIONAL_POST_SIGNED_SCOPE"],["HOLD_P6_CONDITIONAL_POST_PUBLICATION_CURRENT_DAY_CHANGED_BEFORE_REVIEW","CONDITIONAL_POST_SIGNED_SCOPE"],["HOLD_P6_CONDITIONAL_POST_PUBLICATION_EXACT_SIGNED_PRE_ENTRY","CONDITIONAL_POST_SIGNED_SCOPE"],["HOLD_P6_CONDITIONAL_POST_PUBLICATION_SIGNED_PRE_REGISTRY_BYTES","CONDITIONAL_POST_SIGNED_SCOPE"],["HOLD_P6_CONDITIONAL_POST_PUBLICATION_NO_PROSPECTIVE_CONDITIONAL_T6_POST_WINDOW","CONDITIONAL_POST_NO_ELIGIBLE_WINDOW"],["HOLD_P6_CONDITIONAL_POST_PUBLICATION_NO_REAL_ELIGIBLE_PROSPECTIVE_T6_GROUP","CONDITIONAL_POST_NO_ELIGIBLE_WINDOW"],["HOLD_P6_CONDITIONAL_POST_PUBLICATION_ORIGINAL_PRE_WINDOW_STILL_OPEN","CONDITIONAL_POST_NO_ELIGIBLE_WINDOW"],["HOLD_P6_CONDITIONAL_POST_PUBLICATION_PROSPECTIVE_PREARM_OR_CAPACITY","CONDITIONAL_POST_NO_ELIGIBLE_WINDOW"],["HOLD_P6_CONDITIONAL_POST_PUBLICATION_UNCHANGED_LAWFUL_RETENTION","CONDITIONAL_POST_RETENTION"],["HOLD_P6_CONDITIONAL_POST_PUBLICATION_EXISTING_QUERY_POST_PRE_RETENTION","CONDITIONAL_POST_RETENTION"],["HOLD_P6_CONDITIONAL_POST_PUBLICATION_EXPIRED_PRE_METADATA_DRIFT","CONDITIONAL_POST_RETENTION"],["HOLD_P6_CONDITIONAL_POST_PUBLICATION_PROSPECTIVE_NATIVE_RETENTION_POLICY","CONDITIONAL_POST_RETENTION"],["HOLD_P6_CONDITIONAL_POST_PUBLICATION_ACTUAL_RETAINED_PRE_PACKET","CONDITIONAL_POST_PRE_CUSTODY"],["HOLD_P6_CONDITIONAL_POST_PUBLICATION_STANDALONE_T6_SIGNED_PRE_REVIEW_REQUIRED","CONDITIONAL_POST_PRE_CUSTODY"],["HOLD_P6_CONDITIONAL_POST_PUBLICATION_STANDALONE_T6_POLICY_OR_REVIEWER_SCOPE","CONDITIONAL_POST_PRE_CUSTODY"],["HOLD_P6_CONDITIONAL_POST_PUBLICATION_STANDALONE_T6_REVIEW_NOT_IN_SELECTED_SCOPE","CONDITIONAL_POST_PRE_CUSTODY"],["HOLD_P6_CONDITIONAL_POST_PUBLICATION_STANDALONE_PRE_PACKET_PAGE_PROJECTION","CONDITIONAL_POST_PRE_CUSTODY"],["HOLD_P6_CONDITIONAL_POST_PUBLICATION_CANDIDATE_PACKET_READ_CLOCK","CONDITIONAL_POST_CLOCK"],["HOLD_P6_CONDITIONAL_POST_PUBLICATION_EMPTY_CANDIDATE_FINAL_CLOCK_OR_INDEX_DRIFT","CONDITIONAL_POST_CLOCK"],["HOLD_P6_CONDITIONAL_POST_PUBLICATION_EXISTING_QUERY_POST_UNKNOWN_NO_REPLAY","CONDITIONAL_POST_NO_REPLAY"],["HOLD_P6_CONDITIONAL_POST_PUBLICATION_EXISTING_QUERY_POST_UNAVAILABLE_NO_REPLAY","CONDITIONAL_POST_NO_REPLAY"],["HOLD_P6_CONDITIONAL_POST_PUBLICATION_EXISTING_QUERY_POST_ALREADY_INDEXED_NO_REPLAY","CONDITIONAL_POST_NO_REPLAY"],["HOLD_P6_CONDITIONAL_POST_PUBLICATION_EXISTING_PHYSICAL_REQUEST_CONFLICT_NO_REPLAY","CONDITIONAL_POST_NO_REPLAY"],["HOLD_P6_CONDITIONAL_POST_PUBLICATION_PHYSICAL_REQUEST_ALREADY_INDEXED_NO_REPLAY","CONDITIONAL_POST_NO_REPLAY"],["HOLD_P6_CONDITIONAL_POST_PUBLICATION_APPEND_UNKNOWN_NO_REPLAY","CONDITIONAL_POST_NO_REPLAY"],["HOLD_P6_CONDITIONAL_POST_PUBLICATION_INDEPENDENT_FINAL_APPEND_READBACK","CONDITIONAL_POST_FINAL_READBACK"],["HOLD_P6_CONDITIONAL_POST_PRODUCER_ARTIFACT_DIRECTORY","CONDITIONAL_POST_FINAL_READBACK"]];
 for(const [message,category] of known){
  assert.deepEqual(postDiagnostic("CONDITIONAL_POST",new Error(message)),{status:"P6_POST_DIAG_NO_PROVIDER_CONTENT",stage:"CONDITIONAL_POST",category});
  assert.equal(postDiagnostic("CONDITIONAL_POST",new Error(message+" secret")).category,"UNCLASSIFIED");
 }
 assert.equal(postDiagnostic("CONDITIONAL_POST",{code:"42501",message:"private DSN"}).category,"DB_PERMISSION");
 assert.equal(postDiagnostic("CONDITIONAL_POST",new Error("private packet bytes")).category,"UNCLASSIFIED");
 assert.equal(postDiagnostic("PUBLICATION",new Error(known[0][0])).category,"UNCLASSIFIED");
});

test("SOURCE post-reservation and custody diagnostics retain exact fixed causes, never raw errors",()=>{
 assert.equal(sourceDbDiagnosticLabel({message:"REFUSED_PHASE5_V0079_SCOPED_DB_PHYSICAL_POSTCOMMIT_READBACK_FAILED_NO_DISPATCH"}),"SOURCE_RESERVATION_READBACK_FAILED");
 assert.equal(sourceDbDiagnosticLabel({code:"42501",message:"secret DB username"}),"DB_PERMISSION");
 assert.equal(sourceDbDiagnosticLabel({message:"FIDS_BOUND_NORMALIZATION_INCOMPLETE_ROLLBACK"}),"SOURCE_NORMALIZATION_INCOMPLETE");
 assert.equal(sourceDbDiagnosticLabel({message:"untrusted raw SQL / provider body"}),"UNCLASSIFIED");
 const line=sourceDiagnosticLine("DB_PERMISSION");
 assert.deepEqual(readSafeSourceDiagnosticLines(Buffer.from(line+"\n"),"secret"),[line]);
});

test("fixed body diagnostics survive subprocess filtering without raw provider content",()=>{
 const labels=["HTTP_NO_CONTENT","HTTP_RESET_CONTENT","FIDS_BODY_UNAVAILABLE","FIDS_BODY_EMPTY","FIDS_BODY_TOO_LARGE","FIDS_BODY_READ_FAILED","FIDS_BODY_INVALID_JSON","FIDS_BODY_INVALID_OBJECT","FIDS_DEPARTURES_MISSING","FIDS_ARRIVALS_MISSING","FIDS_BODY_VALID"];
 const lines=labels.map(sourceDiagnosticLine);
 assert.deepEqual(readSafeSourceDiagnosticLines(lines.join("\n")+"\nP6_SOURCE_DIAG FIDS_BODY_INVALID_JSON private",null),lines);
});

test("T024 fixed outer SOURCE stages preserve SQL category without leaking any error content",()=>{
 for(const stage of ["ADMISSION","READER_CONNECT","READER_ROLE","SIGNED_DAY_READ","SIGNED_DAY_VERIFY","SIGNED_ROUTE_BIND","SIGNED_QUERY_READ","SIGNED_QUERY_VERIFY","READER_CLOSE","ROUTE_BINDING","ORIGINAL_ADMISSION","ORIGINAL_SUBPROCESS","EPHEMERAL_CLEANUP"]){
  const d=sourceChildFailureDiagnostic(stage,{code:"42501",message:"private SQL / credentials"});
  assert.deepEqual(d,{status:"P6_SOURCE_CHILD_FAILURE_DIAG_NO_PROVIDER_CONTENT",stage,category:"DB_PERMISSION"});
  assert(!JSON.stringify(d).includes("private SQL"));
 }
 assert.equal(sourceChildFailureDiagnostic("ORIGINAL_SUBPROCESS",{message:"private raw exception"}).category,"UNCLASSIFIED");
 assert.throws(()=>sourceChildFailureDiagnostic("private secret",{}),/UNKNOWN_SOURCE_CHILD_DIAGNOSTIC_STAGE/);
});

import {projectP6SignedCalendarCoverage} from "../scripts/v39_phase5b_signed_calendar_coverage_owner.mjs";
test("T054 frozen 31-day split distinguishes unprepared denominator, source missingness and cross-partition collision",()=>{
 const calendar=Array.from({length:31},(_,i)=>({run_day_index:i+1,evaluation_partition:i<20?"train":i<25?"validation":"test",start_utc:new Date(Date.UTC(2035,10,25+i)).toISOString()}));
 const r={run_day_index:1,horizon:"T-6h",prepared:64,reservations:4,bindings:2,timely_bindings:1,elapsed_unreserved:40,open_unreserved:2,future_unreserved:17,stopped_unreserved:1,
  pre_rows:2,cutoff_safe_pre_rows:1,next_planned_utc:"2035-11-25T05:00:00.000Z",next_hard_latest_utc:"2035-11-25T05:10:00.000Z"};
 const dup={cross_day_ids:2,cross_partition_ids:1,duplicate_day_horizon_ids:0},at="2035-11-25T05:05:00.000Z";
 const out=projectP6SignedCalendarCoverage(calendar,[r],dup,at);
 assert.equal(out.cells.length,93);assert.deepEqual(out.bySplit.map(x=>x.calendarDays),[20,5,6]);
 assert.equal(out.cells[0].prepared,null);assert.equal(out.cells[1].bindings,2);assert.equal(out.leakageDiagnostics.requiresIndependentReview,true);
 assert.equal(out.trainingEligibilityCertified,false);
 assert.equal(out.leakageDiagnostics.status,"IDENTITY_COLLISION_REVIEW_REQUIRED");
 const none=projectP6SignedCalendarCoverage(calendar,[],{cross_day_ids:0,cross_partition_ids:0,duplicate_day_horizon_ids:0},at);
 assert.equal(none.leakageDiagnostics.status,"NO_LINKED_PRE_ROWS_LEAKAGE_NOT_ASSESSABLE");
 assert.equal(none.leakageDiagnostics.fullLeakageAuditComplete,false);
 assert.throws(()=>projectP6SignedCalendarCoverage(calendar,[{...r,elapsed_unreserved:41}],dup,at),/COUNT_OR_CLOCK_CONTRADICTION/);
 assert.throws(()=>projectP6SignedCalendarCoverage(calendar,[r,r],dup,at),/COUNT_OR_CLOCK_CONTRADICTION/);
 assert.throws(()=>projectP6SignedCalendarCoverage(calendar.map(d=>d.run_day_index===21?{...d,evaluation_partition:"train"}:d),[r],dup,at),/FROZEN_CALENDAR_OR_SPLIT_DRIFT/);
});

test("T080 paid child evidence requires exact job/step and complete actual diagnostic, not HTTP/ACK/CI color",()=>{
 const run={id:123,head_sha:"a".repeat(40),event:"workflow_dispatch",head_branch:"main",run_attempt:1,status:"completed",conclusion:"failure"};
 const paid="Authenticate real private PG16 signed index and query, then ORIGINAL one-physical-GET child",actor="Admission for real actor preflight ONLY (no paid capability)";
 const job={name:"exact-private-source-existing-one-get-child",run_id:123,head_sha:run.head_sha,run_attempt:1,status:"completed",conclusion:"failure",
  steps:[{name:actor,conclusion:"skipped"},{name:paid,conclusion:"success",started_at:"2026-11-25T06:39:58Z",completed_at:"2026-11-25T07:00:02Z"}]};
 const log=(...d)=>d.map(x=>"2026-11-25T07:00:02.9278707Z P6_SOURCE_DIAG "+x).join("\n");
 const complete=log("PREARM_COMMITTED","RESERVATION_CONFIRMED","HTTP_OK","ORIGINAL_PERSIST_CONFIRMED","OUTCOME_TIMELY");
 const result=classifyP6PaidChildReceipt(run,[job],complete);
 assert.equal(result.status,"TIMELY_ORIGINAL_REPORTED_BY_CHILD");assert.equal(result.providerBillingVerified,false);assert.equal(result.actualPreCommitVerified,false);
 assert.equal(classifyP6PaidChildReceipt(run,[job],log("PREARM_COMMITTED","RESERVATION_CONFIRMED","HTTP_OK","OUTCOME_UNOBSERVED")).status,"HTTP_OK_NO_ORIGINAL_PROOF");
 assert.equal(classifyP6PaidChildReceipt(run,[job],log("PREARM_COMMITTED","RESERVATION_CONFIRMED","HTTP_RATE_LIMIT","OUTCOME_UNOBSERVED")).status,"RATE_LIMIT_NO_ORIGINAL_PROOF");
 assert.equal(classifyP6PaidChildReceipt(run,[job],log("PREARM_COMMITTED","RESERVATION_CONFIRMED","HTTP_REDIRECT_BLOCKED","OUTCOME_UNOBSERVED")).status,"HTTP_REDIRECT_BLOCKED_NO_ORIGINAL_PROOF");
 assert.equal(classifyP6PaidChildReceipt(run,[job],complete+"\n"+log("OUTCOME_LATE")).status,"CONTRADICTORY_DIAGNOSTICS_REVIEW");
 assert.equal(classifyP6PaidChildReceipt(run,[job],complete.replace("OUTCOME_TIMELY","OUTCOME_LATE")).status,"LATE_ORIGINAL_REPORTED_BY_CHILD");
 assert.equal(classifyP6PaidChildReceipt(run,[job],null).status,"PAID_STEP_LOG_UNAVAILABLE_OR_NO_DIAGNOSTIC");
 assert.equal(classifyP6PaidChildReceipt(run,[{...job,steps:[{name:actor,conclusion:"success"},{name:paid,conclusion:"skipped"}]}],complete).status,"NONPAID_ACTOR_PREFLIGHT_NO_COLLECTION");
 assert.equal(classifyP6PaidChildReceipt({...run,run_attempt:2},[job],complete).status,"RUN_IDENTITY_UNVERIFIED");
 assert.equal(classifyP6PaidChildReceipt(run,[{...job,head_sha:"b".repeat(40)}],complete).status,"JOB_IDENTITY_UNVERIFIED");
 assert.deepEqual(readSafeTimestampedSourceDiagnostics('2026-11-25T07:00:02Z echo "P6_SOURCE_DIAG HTTP_OK"\n'+log("HTTP_OK extra-private")+'\n'+log("HTTP_OK")),["HTTP_OK"]);
 assert.doesNotMatch(JSON.stringify(result),/private|postgres:\/\//);
});

test("UV021 W063/S018: classify definitive no-observation responses independently from internal failure",()=>{
 const run={id:123,head_sha:"a".repeat(40),event:"workflow_dispatch",head_branch:"main",run_attempt:1,status:"completed",conclusion:"failure"};
 const paid={name:"Authenticate real private PG16 signed index and query, then ORIGINAL one-physical-GET child",conclusion:"failure",started_at:"2026-12-12T11:44:00Z",completed_at:"2026-12-12T11:46:00Z"};
 const job={name:"exact-private-source-existing-one-get-child",run_id:123,head_sha:run.head_sha,run_attempt:1,status:"completed",conclusion:"failure",steps:[{name:"Admission for real actor preflight ONLY (no paid capability)",conclusion:"skipped"},paid]};
 const classify=labels=>classifyP6PaidChildReceipt(run,[job],labels.map(x=>"2026-12-12T11:45:00.000Z "+sourceDiagnosticLine(x)).join("\n"));
 const child=(labels,status=3)=>({status,stdout:labels.map(sourceDiagnosticLine).join("\n"),stderr:""});
 const base=["INNER_ADMITTED","DUE_QUEUE_BOUND","PREARM_COMMITTED","SIGNED_SLOT_REACHED","RESERVATION_STARTED","RESERVATION_CONFIRMED","HTTP_STARTED"];
 const server=[...base,"HTTP_SERVER_ERROR","OUTCOME_UNOBSERVED"];
 const empty=[...base,"HTTP_NO_CONTENT","FIDS_BODY_UNAVAILABLE","OUTCOME_UNOBSERVED"];
 for(const [labels,kind] of [[server,"SERVER_ERROR"],[empty,"NO_CONTENT"]]){
  const r=classify(labels);
  assert.equal(r.status,"HTTP_"+kind+"_UNOBSERVED_NO_ORIGINAL_PROOF");
  assert.equal(r.causalEvidence.stage,"PROVIDER_RESPONSE");
  assert.equal(r.causalEvidence.rootCauseEstablished,false);
  assert.equal(r.causalEvidence.replayAuthorized,false);
  assert.equal(r.actualPreCommitVerified,false);
  assert.equal(sourceOriginalChildFailureCode(child(labels)),"ORIGINAL_HTTP_"+kind+"_UNOBSERVED_NO_REPLAY");
  for(const conflicting of ["DB_CONNECTION","DB_PERMISSION","INNER_FAILED","SOURCE_ORIGINAL_BINDING_READBACK_FAILED","SOURCE_LOCAL_GEOMETRY_HOLD","ORIGINAL_PERSIST_STARTED"]){
   const x=[...labels,conflicting];
   assert.equal(classify(x).status,"CONTRADICTORY_DIAGNOSTICS_REVIEW");
   assert.equal(sourceOriginalChildFailureCode(child(x)),"ORIGINAL_ONE_GET_CHILD_FAILED_AMBIGUOUS_NO_REPLAY");
   assert.equal(sourceOriginalChildNoContent(child(x,0)),false);
  }
 }
 assert.equal(sourceOriginalChildNoContent(child(empty,0)),true);
 assert.equal(sourceOriginalChildNoContent(child(server,0)),false);
 assert.equal(classify(server.filter(x=>x!=="SIGNED_SLOT_REACHED")).status,"HTTP_SERVER_ERROR_NO_ORIGINAL_PROOF");
 for(const label of ["HTTP_AUTH_REJECTED","HTTP_OTHER_CLIENT_ERROR","HTTP_OTHER_STATUS"])
  assert.equal(classify([...base,label,"OUTCOME_UNOBSERVED"]).status,label+"_NO_ORIGINAL_PROOF");
 assert.equal(classify([...base,"HTTP_RATE_LIMIT","OUTCOME_UNOBSERVED"]).status,"RATE_LIMIT_NO_ORIGINAL_PROOF");
 assert.equal(sourceOriginalExitCode({status:"SOURCE_UNOBSERVED_OR_UNPERSISTED",physicalAttemptsReserved:1,providerOriginalBound:false,actualPreCertified:false},503),3);
});

test("T081 real GitHub masked step name and second-precision interval retain timely SOURCE while independently labeling failed PRE",()=>{
 const run={id:45562205543,head_sha:"b4c6c283e506747c3d662aa61c969f57b26cd4d4",event:"workflow_dispatch",head_branch:"main",run_attempt:1,status:"completed",conclusion:"failure"};
 const paid={name:"Authenticate real private PG***6 signed index and query, then ORIGINAL one-physical-GET child",conclusion:"success",number:11,started_at:"2026-11-25T06:39:58Z",completed_at:"2026-11-25T07:00:02Z"};
 const actor={name:"Admission for real actor preflight ONLY (no paid capability)",conclusion:"skipped",number:4};
 const pre={name:"Review and publish later PRE using existing private registry (NONPAID, separately approved)",conclusion:"failure",number:12};
 const job={name:"exact-private-source-existing-one-get-child",run_id:run.id,head_sha:run.head_sha,run_attempt:1,status:"completed",conclusion:"failure",steps:[actor,paid,pre]};
 // Actual historical SOURCE markers and timestamps; follow-on failure is a
 // synthetic combination, not an assertion that this historical PRE failed.
 const log=[
 "2026-11-25T06:39:57.999Z P6_SOURCE_DIAG HTTP_RATE_LIMIT",
 "2026-11-25T07:00:02.9278707Z P6_SOURCE_DIAG PREARM_COMMITTED",
 "2026-11-25T07:00:02.9283201Z P6_SOURCE_DIAG RESERVATION_CONFIRMED",
 "2026-11-25T07:00:02.9284739Z P6_SOURCE_DIAG HTTP_OK",
 "2026-11-25T07:00:02.9286870Z P6_SOURCE_DIAG ORIGINAL_PERSIST_CONFIRMED",
 "2026-11-25T07:00:02.9287789Z P6_SOURCE_DIAG OUTCOME_TIMELY",
 "2026-11-25T07:00:03.000Z P6_SOURCE_DIAG OUTCOME_LATE"
 ].join("\n");
 const result=classifyP6PaidChildReceipt(run,[job],log);
 assert.equal(result.status,"TIMELY_ORIGINAL_REPORTED_BY_CHILD");
 assert.equal(result.followOnPre,"STEP_FAILED_OR_INTERRUPTED");
 assert.equal(result.actualPreCommitVerified,false);
 assert.ok(!result.diagnostics.includes("HTTP_RATE_LIMIT")&&!result.diagnostics.includes("OUTCOME_LATE"));
 assert.equal(classifyP6PaidChildReceipt(run,[{...job,steps:[actor,{...paid,name:paid.name.replace("PG***6","PG***")},pre]}],log).status,"STEP_SCOPE_UNVERIFIED");
 assert.equal(classifyP6PaidChildReceipt(run,[{...job,steps:[actor,{...paid,started_at:null},pre]}],log).status,"PAID_STEP_CLOCK_UNVERIFIED");
 assert.equal(classifyP6PaidChildReceipt(run,[{...job,steps:[actor,paid,{...pre,conclusion:"success"}]}],log).followOnPre,"STEP_SUCCEEDED_NOT_COMMIT_PROOF");
 assert.equal(classifyP6PaidChildReceipt(run,[{...job,steps:[actor,paid,pre,pre]}],log).status,"STEP_SCOPE_UNVERIFIED");
});


import {selectP6PaidChildAuditRuns,sourceOriginalChildFailureCode,sourceOriginalExitCode,sourceOriginalChildNoContent} from "../scripts/v39_phase5b_source_diagnostics_v39.mjs";
import {projectP6SourceSlotCoverage} from "../scripts/v39_phase5b_signed_calendar_coverage_owner.mjs";
test("T091 full prearm cannot hide terminal SOURCE failures from the bounded audit",()=>{
 const rows=Array.from({length:100},(_,i)=>({id:2000-i,status:i<24?"in_progress":"completed",created_at:new Date(Date.UTC(2026,10,27,4,20)-i*10000).toISOString()}));
 const x=selectP6PaidChildAuditRuns({total_count:120,workflow_runs:rows});
 assert.equal(x.activeMetadataRows,24);assert.equal(x.terminalMetadataRows,76);assert.equal(x.terminalSelected,64);assert.equal(x.terminalOmitted,12);
 assert.equal(x.selected.length,88);assert.equal(x.selected[24].id,1976);assert.equal(x.allMatchingMetadataInspected,false);
 assert.throws(()=>selectP6PaidChildAuditRuns({total_count:120,workflow_runs:rows.slice(1)}),/AUDIT_METADATA_UNVERIFIED/);
 assert.throws(()=>selectP6PaidChildAuditRuns({total_count:100,workflow_runs:[rows[0],...rows.slice(0,99)]}),/AUDIT_METADATA_UNVERIFIED/);
});
test("T091 exact observed no-content remains unobserved and no replay; generic and contradictory results are not relabeled",()=>{
 const labels=["PREARM_COMMITTED","RESERVATION_CONFIRMED","HTTP_STARTED","HTTP_NO_CONTENT","FIDS_BODY_UNAVAILABLE","OUTCOME_UNOBSERVED"];
 const raw=labels.map(sourceDiagnosticLine).join("\n");
 const child={status:1,stdout:Buffer.from(raw),stderr:Buffer.from("private suppressed")};
 assert.equal(sourceOriginalChildFailureCode(child),"ORIGINAL_HTTP_NO_CONTENT_UNOBSERVED_NO_REPLAY");
 assert.equal(sourceChildFailureDiagnostic("ORIGINAL_SUBPROCESS",{message:"HOLD_P6_REAL_PRIVATE_SOURCE_CHILD_"+sourceOriginalChildFailureCode(child)}).category,"SOURCE_HTTP_NO_CONTENT_UNOBSERVED");
 assert.equal(sourceOriginalChildFailureCode({...child,stdout:raw.replace("HTTP_NO_CONTENT","HTTP_RESET_CONTENT")}),"ORIGINAL_HTTP_RESET_CONTENT_UNOBSERVED_NO_REPLAY");
 for(const x of [{...child,signal:"SIGTERM"},{...child,status:null},{...child,status:0},{...child,stdout:raw.replace("HTTP_STARTED","INNER_ADMITTED")},{...child,stdout:raw+"\nP6_SOURCE_DIAG ORIGINAL_PERSIST_STARTED"},{...child,stdout:raw+"\nP6_SOURCE_DIAG HTTP_OK"}])
  assert.equal(sourceOriginalChildFailureCode(x),"ORIGINAL_ONE_GET_CHILD_FAILED_AMBIGUOUS_NO_REPLAY");
 const run={id:45916017872,head_sha:"c2bb8e18dfcf64ea815745da59ede62f53e448bb",event:"workflow_dispatch",head_branch:"main",run_attempt:1,status:"completed",conclusion:"failure"};
 const job={name:"exact-private-source-existing-one-get-child",run_id:run.id,head_sha:run.head_sha,run_attempt:1,status:"completed",conclusion:"failure",steps:[
  {name:"Admission for real actor preflight ONLY (no paid capability)",conclusion:"skipped"},
  {name:"Authenticate real private PG***6 signed index and query, then ORIGINAL one-physical-GET child",conclusion:"failure",started_at:"2026-11-27T00:19:40Z",completed_at:"2026-11-27T01:45:39Z"}]};
 const log=labels.map(x=>"2026-11-27T01:45:39.4611591Z P6_SOURCE_DIAG "+x).join("\n");
 const result=classifyP6PaidChildReceipt(run,[job],log);
 assert.equal(result.status,"HTTP_NO_CONTENT_UNOBSERVED_NO_ORIGINAL_PROOF");assert.equal(result.actualPreCommitVerified,false);assert.equal(result.providerBillingVerified,false);
 assert.equal(classifyP6PaidChildReceipt(run,[job],log.replace("HTTP_NO_CONTENT","HTTP_RESET_CONTENT")).status,"HTTP_RESET_CONTENT_UNOBSERVED_NO_ORIGINAL_PROOF");
 assert.equal(classifyP6PaidChildReceipt(run,[job],log.replace("OUTCOME_UNOBSERVED","OUTCOME_TIMELY")).status,"CONTRADICTORY_DIAGNOSTICS_REVIEW");
});
test("T092 slot denominator retains missing reservations and reconciles all 93 horizon cells",()=>{
 const cells=Array.from({length:31},(_,i)=>["T-24h","T-6h","T-90m"].map(horizon=>({day:i+1,horizon,prepared:null}))).flat();
 const base={prepared:8,reservations:4,bindings:2,timely_bindings:2,elapsed_unreserved:1,open_unreserved:0,future_unreserved:3,stopped_unreserved:0};
 cells[7]={day:3,horizon:"T-6h",...base};
 const row={run_day_index:3,horizon:"T-6h",slot_id:"HUB",airport_icao:"WSSS",...base,reserved_units:8,normalized_member_observations:100};
 assert.equal(projectP6SourceSlotCoverage([row],cells)[0].reserved_without_binding,2);
 for(const rows of [[{...row,reserved_units:7}],[{...row,bindings:1}],[{...row,slot_id:"UNKNOWN"}],[row,row],[{...row,normalized_member_observations:20001}],[]])
  assert.throws(()=>projectP6SourceSlotCoverage(rows,cells),/SLOT_/);
});

import {selectP6RunReceiptScope,projectP6RunReceiptRows} from "../scripts/v39_phase5b_signed_calendar_coverage_owner.mjs";
test("T093 exact run-level custody corroboration detects missing, duplicate and contradictory ledger evidence",()=>{
 const positive="TIMELY_ORIGINAL_REPORTED_BY_CHILD",negative="HTTP_NO_CONTENT_UNOBSERVED_NO_ORIGINAL_PROOF";
 const scope=selectP6RunReceiptScope([{runId:1,status:positive},{runId:2,status:negative},{runId:3,status:"RUN_NOT_TERMINAL"}]);
 const base={run_day_index:3,horizon:"T-6h",reserved:true};
 const a={...base,run_id:"1",slot_id:"HUB",airport_icao:"YSSY",bound:true,timely:true};
 const b={...base,run_id:"2",slot_id:"MID_A",airport_icao:"KBUF",bound:false,timely:false};
 const out=projectP6RunReceiptRows(scope,[a,b]);
 assert.equal(out.selectedRuns,2);assert.equal(out.excludedReceiptCount,1);
 assert.deepEqual(out.rows.map(x=>[x.airport_icao,x.bound,x.timely_bindings]),[["YSSY",1,1],["KBUF",0,0]]);
 assert.equal(out.httpStatusIndependentlyVerified,false);assert.equal(out.actualPreCommitVerified,false);
 for(const rows of [[a],[a,a],[a,{...b,reserved:false}],[a,{...b,bound:true}],[{...a,timely:false},b],[a,{...b,run_id:"3"}]])assert.throws(()=>projectP6RunReceiptRows(scope,rows),/RUN_RECEIPT_/);
 assert.throws(()=>selectP6RunReceiptScope([{runId:1,status:positive},{runId:1,status:negative}]),/RUN_RECEIPT_IDENTITY/);
 assert.throws(()=>selectP6RunReceiptScope([{runId:3,status:"RUN_NOT_TERMINAL"}]),/RUN_RECEIPT_SCOPE/);
});

test("T111 exact response status diagnostics cannot conflate 206 or unexpected 2xx with 200",()=>{
 assert.equal(sourceHttpDiagnosticLabel(206,true),"HTTP_PARTIAL_CONTENT");
 for(const status of [201,202,203,207,208,226])assert.equal(sourceHttpDiagnosticLabel(status,true),"HTTP_UNEXPECTED_SUCCESS");
 assert.equal(sourceHttpDiagnosticLabel(200,true),"HTTP_OK");
 assert.equal(sourceHttpDiagnosticLabel(204,true),"HTTP_NO_CONTENT");
 assert.equal(sourceHttpDiagnosticLabel(205,true),"HTTP_RESET_CONTENT");
});
test("T112 fixed transport failure categories never echo arbitrary error details",()=>{
 for(const [error,label] of [
  [{name:"TimeoutError"},"HTTP_TRANSPORT_TIMEOUT"],[{cause:{code:"UND_ERR_CONNECT_TIMEOUT"}},"HTTP_TRANSPORT_TIMEOUT"],
  [{cause:{code:"ENOTFOUND"}},"HTTP_TRANSPORT_DNS"],[{cause:{code:"EAI_AGAIN"}},"HTTP_TRANSPORT_DNS"],
  [{cause:{code:"ERR_TLS_CERT_ALTNAME_INVALID"}},"HTTP_TRANSPORT_TLS"],[{code:"ECONNRESET"},"HTTP_TRANSPORT_SOCKET"],
  [{cause:{code:"SECRET_URL_OR_ARBITRARY_PROVIDER_TEXT"},message:"private"},"HTTP_TRANSPORT_FAILED"]
 ]){
  assert.equal(sourceTransportDiagnosticLabel(error),label);
  assert.deepEqual(readSafeSourceDiagnosticLines(sourceDiagnosticLine(label),null),["P6_SOURCE_DIAG "+label]);
 }
 const run={id:45916017872,head_sha:"c2bb8e18dfcf64ea815745da59ede62f53e448bb",event:"workflow_dispatch",head_branch:"main",run_attempt:1,status:"completed",conclusion:"failure"};
 const job={name:"exact-private-source-existing-one-get-child",run_id:run.id,head_sha:run.head_sha,run_attempt:1,status:"completed",conclusion:"failure",steps:[
  {name:"Admission for real actor preflight ONLY (no paid capability)",conclusion:"skipped"},
  {name:"Authenticate real private PG16 signed index and query, then ORIGINAL one-physical-GET child",conclusion:"failure",started_at:"2026-11-27T00:19:40Z",completed_at:"2026-11-27T01:45:39Z"}]};
 for(const label of ["HTTP_PARTIAL_CONTENT","HTTP_UNEXPECTED_SUCCESS","HTTP_TRANSPORT_TIMEOUT","HTTP_TRANSPORT_DNS","HTTP_TRANSPORT_TLS","HTTP_TRANSPORT_SOCKET","HTTP_TRANSPORT_FAILED"]){
  const log=["RESERVATION_CONFIRMED","HTTP_STARTED",label,"OUTCOME_UNOBSERVED"].map(x=>"2026-11-27T01:45:39.4611591Z P6_SOURCE_DIAG "+x).join("\n");
  const out=classifyP6PaidChildReceipt(run,[job],log);assert.equal(out.status,label+"_NO_ORIGINAL_PROOF");assert.equal(out.providerBillingVerified,false);assert.equal(out.actualPreCommitVerified,false);
 }
});


test("S011 streamed prearm marker is complete, fixed, deduplicated by subprocess, and never recovered from a truncated raw line",()=>{
 const out=[],feed=createSafeSourceDiagnosticStream(line=>out.push(line));
 feed(Buffer.from("private-secret\nP6_SOURCE_DIAG PRE"));
 assert.deepEqual(out,[]);
 feed(Buffer.from("ARM_COMMITTED\r\nP6_SOURCE_DIAG SIGNED_SLOT_REACHED extra-secret\n"));
 feed(Buffer.from("x".repeat(400)+"P6_SOURCE_DIAG HTTP_OK"));
 feed(Buffer.from("\nP6_SOURCE_DIAG SIGNED_SLOT_REACHED\nP6_SOURCE_DIAG HTTP_STARTED"));
 assert.deepEqual(out,["P6_SOURCE_DIAG PREARM_COMMITTED","P6_SOURCE_DIAG SIGNED_SLOT_REACHED"]);
});
test("S011 real disposable subprocess emits prearm during clock wait, retains only fixed lines and preserves failure classification",async()=>{
 const emitted=[];let done=false,release;
 const first=new Promise(resolve=>{release=resolve;});
 const child=runSafeSourceDiagnosticSubprocess(process.execPath,["-e",
  'process.stdout.write("private-secret\\nP6_SOURCE_DIAG PRE");setTimeout(()=>{console.log("ARM_COMMITTED");},10);setTimeout(()=>{console.error("P6_SOURCE_DIAG PREARM_COMMITTED");for(const x of ["SIGNED_SLOT_REACHED","RESERVATION_CONFIRMED","HTTP_STARTED","HTTP_NO_CONTENT","FIDS_BODY_UNAVAILABLE","OUTCOME_UNOBSERVED"])console.log("P6_SOURCE_DIAG "+x);process.exitCode=3;},350);'
 ],{env:{},timeoutMs:10000,onLine:line=>{emitted.push(line);if(line==="P6_SOURCE_DIAG PREARM_COMMITTED")release();}}).then(x=>{done=true;return x;});
 // A separate timer bounds this observation if a broken implementation
 // never emits the marker. Await the child as well on failure.
 let timer;try{
  await Promise.race([first,new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error("MISSING_LIVE_PREARM")),5000);})]);
  assert.equal(done,false);assert.deepEqual(emitted,["P6_SOURCE_DIAG PREARM_COMMITTED"]);
 }finally{clearTimeout(timer);}
 const result=await child;
 assert.equal(result.status,3);assert.equal(result.error,null);assert.equal(result.signal,null);
 assert.deepEqual(emitted,["PREARM_COMMITTED","SIGNED_SLOT_REACHED","RESERVATION_CONFIRMED","HTTP_STARTED","HTTP_NO_CONTENT","FIDS_BODY_UNAVAILABLE","OUTCOME_UNOBSERVED"].map(sourceDiagnosticLine));
 assert(!JSON.stringify(result).includes("private-secret"));
 assert.equal(sourceOriginalChildFailureCode(result),"ORIGINAL_HTTP_NO_CONTENT_UNOBSERVED_NO_REPLAY");
});
test("S011 subprocess byte overflow and timeout never become a successful or no-content receipt",async()=>{
 for(const [program,options] of [
  ['console.log("x".repeat(10000));setTimeout(()=>{},1000)',{maxBytes:512,timeoutMs:5000}],
  ['setTimeout(()=>{},10000)',{timeoutMs:100}]
 ]){
  const result=await runSafeSourceDiagnosticSubprocess(process.execPath,["-e",program],{env:{},...options});
  assert(result.error||result.signal||result.status!==0);
  assert.equal(sourceOriginalChildFailureCode(result),"ORIGINAL_ONE_GET_CHILD_FAILED_AMBIGUOUS_NO_REPLAY");
 }
});

// Dec1 r3: no-content must finish green without claiming data or replaying.
test("S009 documented 204 is a terminal operational success, not an observed population",()=>{
 const absent={status:"SOURCE_UNOBSERVED_OR_UNPERSISTED",physicalAttemptsReserved:1,providerOriginalBound:false,actualPreCertified:false};
 assert.equal(sourceOriginalExitCode(absent,204),0);
 for(const status of [0,200,205,206,400,401,403,404,429,500,503])
  assert.equal(sourceOriginalExitCode(absent,status),3);
 for(const out of [{...absent,physicalAttemptsReserved:0},{...absent,providerOriginalBound:true},{...absent,actualPreCertified:true},{...absent,status:"BOUND_SOURCE_LATE_NOT_PRE"}])
  assert.equal(sourceOriginalExitCode(out,204),3);
 assert.equal(sourceOriginalExitCode({status:"SOURCE_ORIGINAL_BOUND_TIMELY_NOT_FLIGHT_PRE"},200),0);
 const stdout=["PREARM_COMMITTED","RESERVATION_CONFIRMED","HTTP_STARTED","HTTP_NO_CONTENT","FIDS_BODY_UNAVAILABLE","OUTCOME_UNOBSERVED"].map(sourceDiagnosticLine).join("\n");
 const child={status:0,stdout,stderr:""};
 assert.equal(sourceOriginalChildNoContent(child),true);
 for(const invalid of [{...child,status:3},{...child,signal:"SIGTERM"},{...child,error:true},{...child,stdout:stdout.replace("HTTP_NO_CONTENT","HTTP_OK")},{...child,stdout:stdout.replace("PREARM_COMMITTED","INNER_ADMITTED")},{...child,stdout:stdout+"\n"+sourceDiagnosticLine("ORIGINAL_PERSIST_STARTED")},{...child,stdout:stdout+"\n"+sourceDiagnosticLine("INNER_FAILED")}])
  assert.equal(sourceOriginalChildNoContent(invalid),false);
});
test("S009 successful no-content subprocess is not reclassified as failure",async()=>{
 const labels=["PREARM_COMMITTED","RESERVATION_CONFIRMED","HTTP_STARTED","HTTP_NO_CONTENT","FIDS_BODY_UNAVAILABLE","OUTCOME_UNOBSERVED"];
 const result=await runSafeSourceDiagnosticSubprocess(process.execPath,["-e",JSON.stringify(labels)+'.forEach(x=>console.log("P6_SOURCE_DIAG "+x))'],{env:{},timeoutMs:10000});
 assert.equal(result.status,0);assert.equal(sourceOriginalChildNoContent(result),true);
});

import {readP6SignedCalendarCoverage} from "../scripts/v39_phase5b_signed_calendar_coverage_owner.mjs";
function calendarSessionFixture({beginLost=false,rollbackLost=false,setupLost=false}={}){
 const calls=[],calendar=Array.from({length:31},(_,i)=>({run_day_index:i+1,evaluation_partition:i<20?"train":i<25?"validation":"test",start_utc:new Date(Date.UTC(2026,10,24+i))}));
 return {calls,client:{async query(sql){
  calls.push(sql);
  if(sql.startsWith("BEGIN")){if(beginLost)throw Error("lost begin acknowledgement");return {rows:[]};}
  if(sql==="ROLLBACK"){if(rollbackLost)throw Error("lost rollback acknowledgement");return {rows:[]};}
  if(sql.startsWith("SET LOCAL")){if(setupLost)throw Error("setup failed");return {rows:[]};}
  if(sql.includes("current_database()"))return {rows:[{db:true,owner:true,login:true,primary:true,ro:true,at:new Date("2026-12-03T19:00:00.000Z")}]};
  if(sql.includes("FROM clean.adb_phase6_authorization"))return {rows:[{manifest_sha256:"a".repeat(64),calendar_hash:"b".repeat(64)}]};
  if(sql.includes("FROM clean.adb_phase6_calendar_day"))return {rows:calendar};
  if(sql.includes("cross_day_ids"))return {rows:[{cross_day_ids:0,cross_partition_ids:0,duplicate_day_horizon_ids:0}]};
  if(sql.includes("clean.phase5_fids_allowed_query_v39"))return {rows:[]};
  throw Error("unexpected fixture query");
 }}};
}
test("T092/F048 coverage receipt requires acknowledged rollback and batches unchanged timeouts",async()=>{
 const f=calendarSessionFixture(),r=await readP6SignedCalendarCoverage(f.client);
 assert.equal(r.cells.length,93);assert.equal(f.calls.at(-1),"ROLLBACK");
 assert.deepEqual(f.calls.filter(s=>s.startsWith("SET LOCAL")),["SET LOCAL statement_timeout='25000ms'; SET LOCAL lock_timeout='2000ms'"]);
 const lost=calendarSessionFixture({rollbackLost:true});
 await assert.rejects(readP6SignedCalendarCoverage(lost.client),/ROLLBACK_ACK_UNKNOWN/);
 assert.equal(lost.calls.filter(s=>s==="ROLLBACK").length,1);
});
for(const fault of ["beginLost","setupLost"])test("T092/F048 "+fault+" attempts one rollback before evidence",async()=>{
 const f=calendarSessionFixture({[fault]:true});await assert.rejects(readP6SignedCalendarCoverage(f.client));
 assert.equal(f.calls.filter(s=>s==="ROLLBACK").length,1);assert.equal(f.calls.some(s=>s.startsWith("SELECT")),false);
});


test("T238 actual UV001 reserved HTTP server error is classified without replay or original inference",()=>{
 const labels=["INNER_ADMITTED","DUE_QUEUE_BOUND","PREARM_COMMITTED","PACING_ROTATED_SLOT","SIGNED_SLOT_REACHED","RESERVATION_STARTED","RESERVATION_CONFIRMED","HTTP_STARTED","HTTP_SERVER_ERROR","OUTCOME_UNOBSERVED"];
 const raw=labels.map(sourceDiagnosticLine).join("\n");
 const child={status:3,stdout:Buffer.from(raw),stderr:Buffer.from("private suppressed")};
 const code=sourceOriginalChildFailureCode(child);
 assert.equal(code,"ORIGINAL_HTTP_SERVER_ERROR_UNOBSERVED_NO_REPLAY");
 assert.deepEqual(sourceChildFailureDiagnostic("ORIGINAL_SUBPROCESS",{message:"HOLD_P6_REAL_PRIVATE_SOURCE_CHILD_"+code}),{
  status:"P6_SOURCE_CHILD_FAILURE_DIAG_NO_PROVIDER_CONTENT",stage:"ORIGINAL_SUBPROCESS",category:"SOURCE_HTTP_SERVER_ERROR_UNOBSERVED"
 });
 for(const x of [{...child,signal:"SIGTERM"},{...child,error:true},{...child,status:0},{...child,status:null},
  ...["PREARM_COMMITTED","SIGNED_SLOT_REACHED","RESERVATION_STARTED","RESERVATION_CONFIRMED","HTTP_STARTED","OUTCOME_UNOBSERVED"].map(label=>({...child,stdout:labels.filter(x=>x!==label).map(sourceDiagnosticLine).join("\n")})),
  ...["HTTP_OK","HTTP_RATE_LIMIT","OUTCOME_TIMELY","OUTCOME_LATE","ORIGINAL_PERSIST_STARTED","ORIGINAL_PERSIST_CONFIRMED","FIDS_BODY_VALID"].map(label=>({...child,stdout:raw+"\n"+sourceDiagnosticLine(label)}))])
   assert.equal(sourceOriginalChildFailureCode(x),"ORIGINAL_ONE_GET_CHILD_FAILED_AMBIGUOUS_NO_REPLAY");
 assert.equal(sourceOriginalExitCode({status:"SOURCE_UNOBSERVED_OR_UNPERSISTED",physicalAttemptsReserved:1,providerOriginalBound:false,actualPreCertified:false},500),3);
 assert.equal(sourceOriginalChildNoContent(child),false);
});


test("T240 exact reservation guard categories and observed OTHER_SQLSTATE chain remain no-replay",()=>{
 const groups={"SOURCE_DB_RESERVATION_IDENTITY_HOLD":["P5_GET_RESERVATION_INPUT_HOLD","P5_DAILY_RELEASE_OR_CALENDAR_HASH_MISMATCH","P5_GET_RESERVATION_DIGEST_MISMATCH","P5_EARLY_FOUR_SLOT_SELECTION_MISSING_OR_CHANGED","P5_V0080_REAL_GITHUB_PREARM_REQUIRED"],"SOURCE_DB_RESERVATION_STATE_HOLD":["P5_PHYSICAL_QUERY_NOT_ACTIVE_OR_ALREADY_RESERVED","P5_QUERY_NOT_FROZEN"],"SOURCE_DB_RESERVATION_CLOCK_HOLD":["P5_ACTUAL_UTC_CHARGE_DAY_MISMATCH_HOLD","P5_UTC_MIDNIGHT_PAID_DISPATCH_BLACKOUT","P5_FIDS_GET_NOT_IN_PROSPECTIVE_WINDOW"],"SOURCE_DB_RESERVATION_BUDGET_HOLD":["P5_CYCLE_BUDGET_NOT_FROZEN","P5_UTC_CHARGE_DAY_NOT_FROZEN","P5_CYCLE_API_UNITS_EXHAUSTED","P5_DAY_API_UNITS_EXHAUSTED","P5_UTC_CHARGE_DAY_API_UNITS_EXHAUSTED","P5_V0082_MISSING_PHYSICAL_UTC_BUDGET","P5_V0082_INCOMPLETE_SEVEN_CATEGORY_UTC_BUDGET","P5_V0082_SEVEN_CATEGORY_CYCLE_CAP_HOLD","P5_V0082_PROJECT_CYCLE_REST_CAP_HOLD","P5_V0082_CATEGORY_ALREADY_EXHAUSTED"],"SOURCE_DB_RESERVATION_PARTITION_HOLD":["P5_V0082_EXACT_SOURCE_PARTITION_NOT_SIGNED","P5_V0082_PARENT_CALENDAR_UNVERIFIED","P5_V0082_PARENT_EXPOSURE_DURATION_MISMATCH","P5_V0082_PARTITION_OUTSIDE_EXPOSURE","P5_V0082_EXACT_EXPOSED_SOURCE_RANGE_OR_CATEGORY_MISMATCH","P5_V0082_UTC_SOURCE_QUERY_GRID_UNDERFUNDED_OR_UNREVIEWED","P5_V0093_SIGNED_SOURCE_QUERY_MISSING_PARTITION_OR_OVER_COST_CAP"]};
 const prefix=["INNER_ADMITTED","DUE_QUEUE_BOUND","PREARM_COMMITTED","SIGNED_SLOT_REACHED","RESERVATION_STARTED","INNER_FAILED"];
 const child=ls=>({status:2,stdout:ls.map(sourceDiagnosticLine).join("\n"),stderr:"private details"});
 for(const [category,msgs] of Object.entries(groups)){
  for(const message of msgs){
   assert.equal(sourceDbDiagnosticLabel({code:"P0001",message}),category);
   assert.equal(sourceDbDiagnosticLabel({code:"P0001",message:message+" PRIVATE"}),"OTHER_SQLSTATE");
   assert.equal(sourceDbDiagnosticLabel({code:"42501",message}),"DB_PERMISSION");
  }
  const failure=sourceOriginalChildFailureCode(child([...prefix,category]));
  assert.equal(failure,category+"_NO_REPLAY");
  assert.equal(sourceChildFailureDiagnostic("ORIGINAL_SUBPROCESS",{message:"HOLD_P6_REAL_PRIVATE_SOURCE_CHILD_"+failure}).category,category);
 }
 assert.equal(sourceOriginalChildFailureCode(child([...prefix,"OTHER_SQLSTATE"])),"SOURCE_DB_RESERVATION_UNCLASSIFIED_SQLSTATE_NO_REPLAY");
 for(const extra of ["HTTP_STARTED","RESERVATION_CONFIRMED","OUTCOME_UNOBSERVED","ORIGINAL_PERSIST_STARTED","HTTP_SERVER_ERROR","FIDS_BODY_VALID",Object.keys(groups)[0]]){
  assert.equal(sourceOriginalChildFailureCode(child([...prefix,"OTHER_SQLSTATE",extra])),"ORIGINAL_ONE_GET_CHILD_FAILED_AMBIGUOUS_NO_REPLAY");
 }
 for(const omitted of prefix)assert.equal(sourceOriginalChildFailureCode(child([...prefix.filter(x=>x!==omitted),"OTHER_SQLSTATE"])),"ORIGINAL_ONE_GET_CHILD_FAILED_AMBIGUOUS_NO_REPLAY");
 for(const fault of [{status:0},{signal:"SIGTERM"},{error:true}])assert.equal(sourceOriginalChildFailureCode({...child([...prefix,"OTHER_SQLSTATE"]),...fault}),"ORIGINAL_ONE_GET_CHILD_FAILED_AMBIGUOUS_NO_REPLAY");
});


test("T240 V0104 authority, hard-retention and STOP-lock refusals remain exact no-replay",()=>{
 const groups={"SOURCE_DB_RESERVATION_PRIMARY_FIDS_HARD_DUE_OR_INVALID":["P5_PHYSICAL_REST_PRIMARY_FIDS_HARD_DUE_OR_INVALID"],"SOURCE_DB_RESERVATION_DELETION_STOP_UNRESOLVED":["P5_PHYSICAL_REST_DELETION_STOP_UNRESOLVED"],"SOURCE_DB_RESERVATION_AUTH_HOLD":["P5_PHYSICAL_REST_LIVE_AUTH_NOT_ENABLED_OR_MISMATCHED","P5_PHYSICAL_REST_GUARD_WRONG_TRIGGER"],"SOURCE_DB_RESERVATION_STOP_LOCK_BUSY":["P5_PHYSICAL_REST_DELETION_STOP_LOCK_BUSY"]};
 const labels=["INNER_ADMITTED","DUE_QUEUE_BOUND","PREARM_COMMITTED","SIGNED_SLOT_REACHED","RESERVATION_STARTED","INNER_FAILED"];
 for(const [category,errors] of Object.entries(groups)){
  for(const message of errors){
   assert.equal(sourceDbDiagnosticLabel({code:"P0001",message}),category);
   assert.equal(sourceDbDiagnosticLabel({code:"P0001",message:message+" private"}),"OTHER_SQLSTATE");
   assert.equal(sourceDbDiagnosticLabel({code:"42501",message}),"DB_PERMISSION");
  }
  const raw=[...labels,category].map(sourceDiagnosticLine).join("\n");
  const child={status:2,stdout:raw,stderr:"private"};
  assert.equal(sourceOriginalChildFailureCode(child),category+"_NO_REPLAY");
  assert.equal(sourceChildFailureDiagnostic("ORIGINAL_SUBPROCESS",{message:"HOLD_P6_REAL_PRIVATE_SOURCE_CHILD_"+category+"_NO_REPLAY"}).category,category);
  assert.equal(sourceOriginalChildFailureCode({...child,stdout:raw+"\n"+sourceDiagnosticLine("HTTP_STARTED")}),"ORIGINAL_ONE_GET_CHILD_FAILED_AMBIGUOUS_NO_REPLAY");
 }
});


test("F003/F010/F017 W063/H063 T097/T101/T240: SOURCE causal boundary fault matrix, not external blame or replay",()=>{
 const run={id:123,head_sha:"a".repeat(40),event:"workflow_dispatch",head_branch:"main",run_attempt:1,status:"completed",conclusion:"failure"};
 const paid={name:"Authenticate real private PG16 signed index and query, then ORIGINAL one-physical-GET child",conclusion:"failure",started_at:"2026-12-12T11:44:00Z",completed_at:"2026-12-12T11:46:00Z"};
 const actor={name:"Admission for real actor preflight ONLY (no paid capability)",conclusion:"skipped"};
 const pre={name:"Review and publish later PRE using existing private registry (NONPAID, separately approved)",conclusion:"failure"};
 const job={name:"exact-private-source-existing-one-get-child",run_id:123,head_sha:run.head_sha,run_attempt:1,status:"completed",conclusion:"failure",steps:[actor,paid,pre]};
 const log=(...labels)=>labels.map(x=>"2026-12-12T11:45:37.4451007Z P6_SOURCE_DIAG "+x).join("\n");
 const observed=(labels,stage,reason,evidence)=>{
  const x=classifyP6PaidChildReceipt(run,[job],log(...labels));
  assert.deepEqual(x.causalEvidence,{stage,reason,evidence,rootCauseEstablished:false,replayAuthorized:false});
  assert.equal(x.independentDbReadbackVerified,false);assert.equal(x.actualPreCommitVerified,false);
 };
 const reserve=["PREARM_COMMITTED","RESERVATION_STARTED","RESERVATION_CONFIRMED","HTTP_STARTED"];
 observed(["INNER_ADMITTED","SOURCE_LOCAL_GEOMETRY_HOLD"],"SOURCE_LOCAL_FRAME","SIGNED_LOCAL_GEOMETRY_REFUSED","OBSERVED_INTERNAL_REFUSAL");
 observed(["INNER_ADMITTED","SOURCE_LOCAL_GEOMETRY_HOLD","SOURCE_LOCAL_GEOMETRY_VERIFIED"],"UNKNOWN","CONTRADICTORY_GEOMETRY_MARKERS","UNRESOLVED");
 for(const hold of ["IDENTITY","STATE","CLOCK","BUDGET","PARTITION","RETENTION","AUTH","STOP_LOCK_BUSY"]){
  const category="SOURCE_DB_RESERVATION_"+(hold==="STOP_LOCK_BUSY"?hold:hold+"_HOLD");
  observed(["PREARM_COMMITTED","RESERVATION_STARTED",category],"SOURCE_RESERVATION",category,"OBSERVED_INTERNAL_REFUSAL");
 }
 observed([...reserve,"HTTP_NO_CONTENT","FIDS_BODY_UNAVAILABLE","OUTCOME_UNOBSERVED"],"PROVIDER_RESPONSE","HTTP_NO_CONTENT_UNOBSERVED_NO_ORIGINAL_PROOF","OBSERVED_RESPONSE_CAUSE_UNRESOLVED");
 for(const reason of ["HTTP_TRANSPORT_TIMEOUT","HTTP_TRANSPORT_DNS","HTTP_TRANSPORT_TLS","HTTP_TRANSPORT_SOCKET"])
  observed([...reserve,reason],"HTTP_TRANSPORT",reason+"_NO_ORIGINAL_PROOF","OBSERVED_TRANSPORT_CATEGORY_CAUSE_UNRESOLVED");
 for(const reason of ["FIDS_BODY_INVALID_JSON","FIDS_BODY_EMPTY","FIDS_BODY_TOO_LARGE","FIDS_DEPARTURES_MISSING","FIDS_ARRIVALS_MISSING"])
  observed([...reserve,"HTTP_OK",reason],"SOURCE_RESPONSE_DECODE",reason,"OBSERVED_BODY_DIAGNOSTIC");
 for(const reason of ["SOURCE_NORMALIZATION_INCOMPLETE","SOURCE_ORIGINAL_BINDING_READBACK_FAILED","SOURCE_FROZEN_QUERY_CHANGED","SOURCE_PERSISTENCE_NOT_READY"])
  observed([...reserve,"HTTP_OK","FIDS_BODY_VALID","ORIGINAL_PERSIST_STARTED",reason],"SOURCE_PERSISTENCE",reason,"OBSERVED_INTERNAL_REFUSAL");
 observed([...reserve,"HTTP_OK"],"SOURCE_PERSISTENCE","HTTP_OK_BINDING_NOT_PROVED","UNRESOLVED");
 observed([...reserve,"HTTP_OK","ORIGINAL_PERSIST_CONFIRMED","OUTCOME_TIMELY"],"PRE_FOLLOWON","ORIGINAL_REPORTED_PRE_STEP_FAILED","OBSERVED_STEP_NOT_ROOT_CAUSE");
 observed([...reserve,"HTTP_OK","HTTP_NO_CONTENT"],"UNKNOWN","CONTRADICTORY_MARKERS","UNRESOLVED");
 const marker="private_payload_or_token",missing=classifyP6PaidChildReceipt(run,[job],log(marker));
 assert.equal(missing.causalEvidence.evidence,"UNRESOLVED");assert(!JSON.stringify(missing).includes(marker));
 const child=labels=>({status:1,stdout:labels.map(sourceDiagnosticLine).join("\n"),stderr:""});
 const geometry=["INNER_ADMITTED","SOURCE_LOCAL_GEOMETRY_HOLD","INNER_FAILED"];
 assert.equal(sourceOriginalChildFailureCode(child(geometry)),"SOURCE_LOCAL_GEOMETRY_HOLD_NO_REPLAY");
 assert.equal(sourceChildFailureDiagnostic("ORIGINAL_SUBPROCESS",{message:"HOLD_P6_REAL_PRIVATE_SOURCE_CHILD_SOURCE_LOCAL_GEOMETRY_HOLD_NO_REPLAY"}).category,"SOURCE_LOCAL_GEOMETRY_HOLD");
 for(const extra of ["SOURCE_LOCAL_GEOMETRY_VERIFIED","PREARM_COMMITTED","RESERVATION_STARTED","HTTP_STARTED","HTTP_OK","OUTCOME_UNOBSERVED","ORIGINAL_PERSIST_STARTED"])
  assert.equal(sourceOriginalChildFailureCode(child([...geometry,extra])),"ORIGINAL_ONE_GET_CHILD_FAILED_AMBIGUOUS_NO_REPLAY");
});


test("W063/H063 W067/H067 T240: actual UV019 SOURCE retention refusal has a distinct terminal status and never implies provider failure",()=>{
 const run={id:49091355467,head_sha:"2b0bfc93f010cb2ce7165c924be7af9688204b4d",event:"workflow_dispatch",head_branch:"main",run_attempt:1,status:"completed",conclusion:"failure"};
 const paid={name:"Authenticate real private PG16 signed index and query, then ORIGINAL one-physical-GET child",conclusion:"failure",started_at:"2026-12-13T09:13:27Z",completed_at:"2026-12-13T10:30:38Z"};
 const actor={name:"Admission for real actor preflight ONLY (no paid capability)",conclusion:"skipped"};
 const pre={name:"Review and publish later PRE using existing private registry (NONPAID, separately approved)",conclusion:"skipped"};
 const job={name:"exact-private-source-existing-one-get-child",run_id:run.id,head_sha:run.head_sha,run_attempt:1,status:"completed",conclusion:"failure",steps:[actor,paid,pre]};
 const markers=["INNER_ADMITTED","DUE_QUEUE_BOUND","PREARM_COMMITTED","PACING_ROTATED_SLOT","SIGNED_SLOT_REACHED","RESERVATION_STARTED","SOURCE_DB_RESERVATION_RETENTION_HOLD","INNER_FAILED"];
 const receipt=labels=>classifyP6PaidChildReceipt(run,[job],labels.map((label,i)=>"2026-12-13T10:30:37."+String(100+i).padStart(3,"0")+"Z P6_SOURCE_DIAG "+label).join("\n"));
 const r=receipt(markers);
 assert.equal(r.status,"SOURCE_DB_RESERVATION_RETENTION_HOLD_NO_ORIGINAL_PROOF");
 assert.equal(r.followOnPre,"STEP_SKIPPED");
 assert.deepEqual(r.causalEvidence,{stage:"SOURCE_RESERVATION",reason:"SOURCE_DB_RESERVATION_RETENTION_HOLD",evidence:"OBSERVED_INTERNAL_REFUSAL",rootCauseEstablished:false,replayAuthorized:false});
 assert.equal(r.providerBillingVerified,false);assert.equal(r.actualPreCommitVerified,false);
 for(const extra of ["RESERVATION_CONFIRMED","HTTP_STARTED","HTTP_NO_CONTENT","HTTP_TRANSPORT_TIMEOUT","FIDS_BODY_VALID","ORIGINAL_PERSIST_STARTED","OUTCOME_UNOBSERVED","SOURCE_DB_RESERVATION_AUTH_HOLD"]){
  const x=receipt([...markers,extra]);assert.equal(x.status,"CONTRADICTORY_DIAGNOSTICS_REVIEW");assert.equal(x.causalEvidence.evidence,"UNRESOLVED");assert.equal(x.causalEvidence.replayAuthorized,false);
 }
 assert.equal(receipt(markers.filter(x=>x!=="RESERVATION_STARTED")).status,"ADMISSION_OR_TRANSPORT_UNVERIFIED_NO_ORIGINAL_PROOF");
});


test("W067/H067 F015/T240: separate V0104 retention guard causes and never hide either behind a downstream HTTP result",()=>{
 const prefix=["INNER_ADMITTED","DUE_QUEUE_BOUND","PREARM_COMMITTED","SIGNED_SLOT_REACHED","RESERVATION_STARTED"];
 const child=(labels,status=3)=>({status,stdout:labels.map(sourceDiagnosticLine).join("\n"),stderr:"private"});
 for(const label of ["SOURCE_DB_RESERVATION_RETENTION_HOLD","SOURCE_DB_RESERVATION_PRIMARY_FIDS_HARD_DUE_OR_INVALID","SOURCE_DB_RESERVATION_DELETION_STOP_UNRESOLVED"]){
  assert.equal(sourceOriginalChildFailureCode(child([...prefix,label,"INNER_FAILED"])),label+"_NO_REPLAY");
  assert.equal(sourceChildFailureDiagnostic("ORIGINAL_SUBPROCESS",{message:"HOLD_P6_REAL_PRIVATE_SOURCE_CHILD_"+label+"_NO_REPLAY"}).category,label);
  for(const http of ["HTTP_NO_CONTENT","HTTP_RESET_CONTENT","HTTP_SERVER_ERROR"]){
   const contradictory=[...prefix,label,"RESERVATION_CONFIRMED","HTTP_STARTED",http,...(http==="HTTP_SERVER_ERROR"?[]:["FIDS_BODY_UNAVAILABLE"]),"OUTCOME_UNOBSERVED"];
   assert.equal(sourceOriginalChildFailureCode(child(contradictory)),"ORIGINAL_ONE_GET_CHILD_FAILED_AMBIGUOUS_NO_REPLAY");
   assert.equal(sourceOriginalChildNoContent(child(contradictory,0)),false);
  }
 }
});


import {readP6PreFollowOnPublication} from "../scripts/v39_phase5b_source_diagnostics_v39.mjs";
test("W064/H064 W065/H065 T240: green follow-on with zero shards is distinguishable from positive or masked counts",()=>{
 const step={conclusion:"success",started_at:"2026-12-12T05:45:26Z",completed_at:"2026-12-12T05:45:46Z"};
 // Reduced aggregate schema from actual 48930043989; no private values.
 const raw='{"status":"ACTUAL_SOURCE_TO_CONDITIONAL_LATER_REGISTRY_NO_PAID_GO","runDayIndex":***6,"horizon":"T-6h","committedShardCount":0,"insertedPrivateRows":0,"providerCalls":0,"phase6PaidGo":false,"nativeReadback":{"conditionalMatchedMembershipCount":***9,"conditionalPublicationStatus":"NO_STILL_LIVE_REVIEWED_CONDITIONAL_LATER","masked":"T***4"},"conditionalReviewedCount":0,"conditionalCommittedShardCount":0,"conditionalHeldCount":***9}';
 const line=(v=raw,at="2026-12-12T05:45:46.7089695Z")=>at+" "+v;
 const read=(v=raw)=>readP6PreFollowOnPublication(line(v),step);
 assert.deepEqual(read(),{status:"PRE_REGISTRY_SHARDS_REPORTED_ZERO",nativeShards:0,conditionalShards:0,insertedPrivateRows:0,actualPreCommitVerified:false});
 assert.deepEqual(read(raw.replace('"conditionalCommittedShardCount":0','"conditionalCommittedShardCount":2').replace('"insertedPrivateRows":0','"insertedPrivateRows":4')),{status:"PRE_REGISTRY_SHARDS_REPORTED_POSITIVE_NOT_PRE_COMMIT",nativeShards:0,conditionalShards:2,insertedPrivateRows:4,actualPreCommitVerified:false});
 assert.deepEqual(read(raw.replace('"conditionalCommittedShardCount":0','"conditionalCommittedShardCount":***')),{status:"PRE_REGISTRY_COUNTS_UNVERIFIED",nativeShards:0,conditionalShards:null,insertedPrivateRows:0,actualPreCommitVerified:false});
 for(const v of [raw.replace('"conditionalCommittedShardCount":0','"conditionalCommittedShardCount":-1'),raw.replace('"insertedPrivateRows":0','"insertedPrivateRows":3'),raw.replace('"providerCalls":0','"providerCalls":***'),raw.replace('"phase6PaidGo":false','"phase6PaidGo":true'),raw.replace('"committedShardCount":0','"committedShardCount":1,"committedShardCount":0'),raw.replace('ACTUAL_SOURCE_TO_CONDITIONAL_LATER_REGISTRY_NO_PAID_GO','UNKNOWN_STATUS')])
  assert.equal(read(v).status,"PRE_REPORT_UNAVAILABLE_OR_AMBIGUOUS");
 assert.equal(readP6PreFollowOnPublication(line()+"\n"+line(),step).status,"PRE_REPORT_UNAVAILABLE_OR_AMBIGUOUS");
 assert.equal(readP6PreFollowOnPublication(line(raw,"2026-12-12T05:45:25.999Z"),step).status,"PRE_REPORT_UNAVAILABLE_OR_AMBIGUOUS");
 assert.equal(readP6PreFollowOnPublication(line(),{...step,conclusion:"failure"}).status,"PRE_STEP_FAILED_OR_INTERRUPTED_NO_COMMIT_PROOF");
 assert.equal(readP6PreFollowOnPublication(line(),{...step,conclusion:"skipped"}).status,"PRE_STEP_SKIPPED");
 assert.equal(readP6PreFollowOnPublication(line(),{...step,started_at:null}).status,"PRE_REPORT_UNAVAILABLE_OR_AMBIGUOUS");
 assert(!JSON.stringify(read()).includes("T***4"));
});


test("D17 W063/H063 W064/H064 W065/H065 T240: actual no-content and green zero-registry receipts remain distinct",()=>{
 const head="2b0bfc93f010cb2ce7165c924be7af9688204b4d";
 const prefix=["INNER_ADMITTED","DUE_QUEUE_BOUND","PREARM_COMMITTED","SIGNED_SLOT_REACHED","RESERVATION_STARTED","RESERVATION_CONFIRMED","HTTP_STARTED"];
 const cases=[
  [49097255621,151027011797,"2026-12-13T11:45:41.437Z",false],
  [49097253824,151027007095,"2026-12-13T11:45:58.582Z",false],
  [49097252327,151027002132,"2026-12-13T11:45:02.141Z",true],
  [49097250692,151026997345,"2026-12-13T11:45:21.288Z",true]
 ];
 for(const [id,jobId,at,bound] of cases){
  const run={id,head_sha:head,event:"workflow_dispatch",head_branch:"main",run_attempt:1,status:"completed",conclusion:"success"};
  // Reduced marker fixtures; synthetic step envelopes are not historical metadata.
  const paid={name:"Authenticate real private PG16 signed index and query, then ORIGINAL one-physical-GET child",conclusion:"success",started_at:"2026-12-13T10:30:59Z",completed_at:"2026-12-13T11:45:59Z"};
  const actor={name:"Admission for real actor preflight ONLY (no paid capability)",conclusion:"skipped"};
  const pre={name:"Review and publish later PRE using existing private registry (NONPAID, separately approved)",conclusion:bound?"success":"skipped",started_at:"2026-12-13T11:46:00Z",completed_at:"2026-12-13T11:46:01Z"};
  const job={id:jobId,name:"exact-private-source-existing-one-get-child",run_id:id,head_sha:head,run_attempt:1,status:"completed",conclusion:"success",steps:[actor,paid,pre]};
  const markers=[...prefix,...(bound?["HTTP_OK","FIDS_BODY_VALID","ORIGINAL_PERSIST_STARTED","ORIGINAL_PERSIST_CONFIRMED","OUTCOME_TIMELY"]:["HTTP_NO_CONTENT","FIDS_BODY_UNAVAILABLE","OUTCOME_UNOBSERVED"])];
  const summary='{"status":"ACTUAL_SOURCE_TO_CONDITIONAL_LATER_REGISTRY_NO_PAID_GO","committedShardCount":0,"insertedPrivateRows":0,"providerCalls":0,"phase6PaidGo":false,"conditionalReviewedCount":0,"conditionalCommittedShardCount":0,"conditionalHeldCount":***}';
  const log=markers.map(m=>at+" P6_SOURCE_DIAG "+m).join("\n")+(bound?"\n2026-12-13T11:46:00.100Z "+summary:"");
  const out=classifyP6PaidChildReceipt(run,[job],log);
  assert.equal(out.status,bound?"TIMELY_ORIGINAL_REPORTED_BY_CHILD":"HTTP_NO_CONTENT_UNOBSERVED_NO_ORIGINAL_PROOF");
  assert.equal(out.causalEvidence.stage,bound?"PRE_FOLLOWON":"PROVIDER_RESPONSE");
  assert.equal(out.causalEvidence.reason,bound?"ORIGINAL_REPORTED_ZERO_PRE_REGISTRY_SHARDS":"HTTP_NO_CONTENT_UNOBSERVED_NO_ORIGINAL_PROOF");
  assert.equal(out.followOnPublication.status,bound?"PRE_REGISTRY_SHARDS_REPORTED_ZERO":"PRE_STEP_SKIPPED");
  assert.equal(out.causalEvidence.rootCauseEstablished,false);
  assert.equal(out.causalEvidence.replayAuthorized,false);
  assert.equal(out.providerBillingVerified,false);
  assert.equal(out.actualPreCommitVerified,false);
 }
});

test("W063/H063 W076/H076 exact hard-latest prearm wait failure is distinct from reservation or HTTP",()=>{
 const labels=["INNER_ADMITTED","DUE_QUEUE_BOUND","PREARM_COMMITTED","PACING_ROTATED_SLOT","SOURCE_SLOT_HARD_LATEST_ELAPSED","INNER_FAILED"];
 const log=a=>a.map(x=>"2026-12-13T12:01:00.010Z "+sourceDiagnosticLine(x)).join("\n");
 const child=a=>({status:2,signal:null,error:null,stdout:a.map(sourceDiagnosticLine).join("\n"),stderr:""});
 const run={id:12345,head_sha:"a".repeat(40),event:"workflow_dispatch",head_branch:"main",run_attempt:1,status:"completed",conclusion:"failure"};
 const paid={name:"Authenticate real private PG16 signed index and query, then ORIGINAL one-physical-GET child",conclusion:"failure",started_at:"2026-12-13T11:00:00Z",completed_at:"2026-12-13T12:01:01Z"};
 const job={name:"exact-private-source-existing-one-get-child",run_id:run.id,head_sha:run.head_sha,run_attempt:1,status:"completed",conclusion:"failure",steps:[{name:"Admission for real actor preflight ONLY (no paid capability)",conclusion:"skipped"},paid]};
 const result=classifyP6PaidChildReceipt(run,[job],log(labels));
 assert.equal(result.status,"SOURCE_SLOT_HARD_LATEST_ELAPSED_NO_ORIGINAL_PROOF");
 assert.equal(result.causalEvidence.stage,"SOURCE_PREARM_WAIT");
 assert.equal(result.causalEvidence.replayAuthorized,false);
 assert.equal(sourceOriginalChildFailureCode(child(labels)),"SOURCE_SLOT_HARD_LATEST_ELAPSED_NO_REPLAY");
 assert.equal(result.providerBillingVerified,false);
 for(const bad of ["SIGNED_SLOT_REACHED","RESERVATION_STARTED","RESERVATION_CONFIRMED","HTTP_STARTED","HTTP_NO_CONTENT","OUTCOME_UNOBSERVED"]){
  assert.equal(classifyP6PaidChildReceipt(run,[job],log([...labels,bad])).status,"CONTRADICTORY_DIAGNOSTICS_REVIEW");
  assert.equal(sourceOriginalChildFailureCode(child([...labels,bad])),"ORIGINAL_ONE_GET_CHILD_FAILED_AMBIGUOUS_NO_REPLAY");
 }
 assert.equal(classifyP6PaidChildReceipt(run,[job],log(labels.filter(x=>x!=="PREARM_COMMITTED"))).status,"CONTRADICTORY_DIAGNOSTICS_REVIEW");
 assert.equal(classifyP6PaidChildReceipt(run,[{...job,steps:[job.steps[0],{...paid,conclusion:"success"}]}],log(labels)).status,"CONTRADICTORY_DIAGNOSTICS_REVIEW");
});


test("UV020 actual Dec14 05:45 Pacific SOURCE child: completed prearm and signed slot, V0104 hard-due guard refused before HTTP",()=>{
 const run={id:49300774647,head_sha:"7c17d960b1188ae5ef48dc0cb3021007d9402016",event:"workflow_dispatch",head_branch:"main",run_attempt:1,status:"completed",conclusion:"failure"};
 const job={name:"exact-private-source-existing-one-get-child",run_id:run.id,head_sha:run.head_sha,run_attempt:1,status:"completed",conclusion:"failure",steps:[
  {name:"Admission for real actor preflight ONLY (no paid capability)",conclusion:"skipped"},
  {name:"Authenticate real private PG***6 signed index and query, then ORIGINAL one-physical-GET child",conclusion:"failure",started_at:"2026-12-14T13:48:09Z",completed_at:"2026-12-14T15:00:37Z"},
  {name:"Review and publish later PRE using existing private registry (NONPAID, separately approved)",conclusion:"skipped"}]};
 const raw="2026-12-14T13:48:12.6389325Z P6_SOURCE_DIAG INNER_ADMITTED\n2026-12-14T13:48:12.6519885Z P6_SOURCE_DIAG SOURCE_LOCAL_GEOMETRY_VERIFIED\n2026-12-14T13:48:13.3494539Z P6_SOURCE_DIAG DUE_QUEUE_BOUND\n2026-12-14T13:48:14.2628871Z P6_SOURCE_DIAG PREARM_COMMITTED\n2026-12-14T13:48:14.2630840Z P6_SOURCE_DIAG PACING_ROTATED_SLOT\n2026-12-14T15:00:36.4724462Z P6_SOURCE_DIAG SIGNED_SLOT_REACHED\n2026-12-14T15:00:37.3785642Z P6_SOURCE_DIAG RESERVATION_STARTED\n2026-12-14T15:00:37.8958753Z P6_SOURCE_DIAG SOURCE_DB_RESERVATION_PRIMARY_FIDS_HARD_DUE_OR_INVALID\n2026-12-14T15:00:37.8960213Z P6_SOURCE_DIAG INNER_FAILED";
 const out=classifyP6PaidChildReceipt(run,[job],raw);
 assert.equal(out.status,"SOURCE_DB_RESERVATION_PRIMARY_FIDS_HARD_DUE_OR_INVALID_NO_ORIGINAL_PROOF");
 assert.equal(out.causalEvidence.evidence,"OBSERVED_INTERNAL_REFUSAL");
 assert.equal(out.causalEvidence.replayAuthorized,false);
 assert.equal(out.providerBillingVerified,false);
 assert.equal(out.followOnPre,"STEP_SKIPPED");
 for(const m of ["HTTP_STARTED","HTTP_NO_CONTENT","RESERVATION_CONFIRMED","ORIGINAL_PERSIST_STARTED"]){
  assert.equal(classifyP6PaidChildReceipt(run,[job],raw+"\n2026-12-14T15:00:37.897Z P6_SOURCE_DIAG "+m).status,"CONTRADICTORY_DIAGNOSTICS_REVIEW");
 }
});
