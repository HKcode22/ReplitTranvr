#!/usr/bin/env bash
# I141/T137: owner-authorized routing pause only. Existing admitted work drains
# naturally. Future publication scope is SOURCE day preparation only; the
# separate no-provider native POST publisher remains unchanged. No merge,
# cancellation, provider/DB action, policy edit or resume.
set -Eeuo pipefail
shopt -s inherit_errexit
set +x
umask 077
R=HKcode22/ReplitTranvr
L=HKcode22/TravnrClockRelay
P5B_PROTECTED_ENV=phase6-protected-runtime
MODE="${1:-}"
MAIN="${2:-}"
RELAY="${3:-}"
PREVIOUS_TARGET="${4:-}"
PREVIOUS_RUNTIME="${5:-$PREVIOUS_TARGET}"
PREVIOUS_RELAY="${6:-}"
stage=ADMISSION
attempted=0
written=0
routes_verified=false
hold(){
 trap - ERR
 printf 'HOLD_SCIENTIFIC_PAUSE stage=%s reason=%s variable_writes_attempted=%s variable_writes_confirmed=%s routes_verified=%s; inspect current state; no automatic resume\n' "$stage" "$1" "$attempted" "$written" "$routes_verified" >&2
 exit 2
}
trap 'hold UNEXPECTED_COMMAND_FAILURE' ERR
[[ "$MAIN" =~ ^[a-f0-9]{40}$ && "$RELAY" =~ ^[a-f0-9]{40}$ ]] || hold EXACT_SCOPE
if [[ "$MODE" == VERIFY_PAUSED_RECOVERY_INVARIANTS ]];then
 [[ ( "$#" == 4 || "$#" == 5 || "$#" == 6 ) && "$PREVIOUS_TARGET" =~ ^[a-f0-9]{40}$ && "$PREVIOUS_TARGET" != "$MAIN" ]] || hold EXACT_SCOPE
 # Coordinated recovery of both already-merged repositories is read-only.
 # Explicit prior relay scope is separate from the historical split #989.
 if [[ "$#" == 6 ]];then
  [[ "$PREVIOUS_RUNTIME" == "$PREVIOUS_TARGET" && "$PREVIOUS_RELAY" =~ ^[a-f0-9]{40}$ && "$PREVIOUS_RELAY" != "$RELAY" ]] || hold EXACT_SCOPE
 fi
 # Only the evidenced #989 split predecessor may use this fifth argument.
 if [[ "$#" == 5 ]];then
  [[ "$PREVIOUS_TARGET" == 3fa7ace6ceed8711edf2becb3f4506d1dad684e4 && "$PREVIOUS_RUNTIME" == c2b05b8c7aa0741f37d4de0eb80f8f1d06f20027 && "$PREVIOUS_RUNTIME" != "$MAIN" ]] || hold EXACT_SCOPE
 fi
else
 [[ "$#" == 3 && ( "$MODE" == PAUSE_NEW_PAID_ADMISSIONS_AND_FUTURE_PUBLICATION || "$MODE" == VERIFY_PAUSED_ADMISSIONS_AND_FUTURE_PUBLICATION || "$MODE" == CONSOLIDATE_PAUSED_ROUTE_SHADOWS ) ]] || hold EXACT_SCOPE
fi
[[ "$(gh api user --jq .login 2>/dev/null)" == HKcode22 ]] || hold OWNER_UNVERIFIED
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT
keys=(P6_PRIVATE_SOURCE_STORED_DISPATCH_ENABLED P6_PRIVATE_POST_PARENT_ENABLED P6_NONPAID_SOURCE_SCHEDULE_ENABLED)
relay_envs=(travnr-target-forward travnr-cron-audit travnr-cron-management travnr-cron-lease-renewal)
mains(){
 local target actual_relay
 target="$(gh api "repos/$R/git/ref/heads/main" --jq .object.sha 2>/dev/null)" || hold TARGET_MAIN_UNVERIFIED
 actual_relay="$(gh api "repos/$L/git/ref/heads/main" --jq .object.sha 2>/dev/null)" || hold RELAY_MAIN_UNVERIFIED
 [[ "$target" == "$MAIN" && "$actual_relay" == "$RELAY" ]] || hold EXACT_MAIN_DRIFT
}
# Only the new two-repository recovery scope may accept previous relay bytes.
# Verify ancestry using complete commit identities, never a mutable ref.
verify_recovery_ancestor(){
 local repo="$1" previous="$2" current="$3" comparison
 comparison="$(gh api "repos/$repo/compare/$previous...$current" 2>/dev/null)" || hold RECOVERY_ANCESTRY_UNVERIFIED
 jq -e --arg p "$previous" '
  .status=="ahead" and .behind_by==0 and
  (.ahead_by|type)=="number" and .ahead_by>0 and .ahead_by==(.ahead_by|floor) and
  .base_commit.sha==$p and .merge_base_commit.sha==$p
 ' <<<"$comparison" >/dev/null 2>&1 || hold RECOVERY_ANCESTRY_UNVERIFIED
}
load_vars(){
 local repo="$1" scope="$2" dest="$3" endpoint
 if [[ "$scope" == repo ]];then endpoint="repos/$repo/actions/variables";else endpoint="repos/$repo/environments/$scope/variables";fi
 gh api --paginate --slurp "$endpoint?per_page=100" > "$TMP/pages" 2>/dev/null || hold VARIABLE_METADATA_UNVERIFIED
 # Validate the complete authenticated pagination, including duplicates. An
 # unavailable or malformed environment response is never an absent shadow.
 jq -ce '
   if type=="array" and length>0 and all(.[];
     (.variables|type)=="array" and (.total_count|type)=="number" and
     .total_count>=0 and .total_count==(.total_count|floor)) then
     . as $p | [.[].variables[]] as $v |
     if all($p[];.total_count==$p[0].total_count) and
       ($v|length)==$p[0].total_count and
       all($v[];(.name|type)=="string" and (.value|type)=="string") and
       ([$v[].name]|unique|length)==($v|length)
     then $v|map({name,value}) else error("variable metadata") end
   else error("variable pages") end' "$TMP/pages" > "$dest" 2>/dev/null || hold VARIABLE_METADATA_MALFORMED
}
present(){
 local n
 n="$(jq -er --arg k "$2" '[.[]|select(.name==$k)]|length' "$1" 2>/dev/null)" || hold VARIABLE_PRESENCE_UNVERIFIED
 [[ "$n" == 0 || "$n" == 1 ]] || hold VARIABLE_PRESENCE_UNVERIFIED
 [[ "$n" == 1 ]]
}
value(){ jq -er --arg k "$2" '[.[]|select(.name==$k)|.value]|if length==1 then .[0] else error("missing or duplicate") end' "$1" 2>/dev/null; }
required(){ [[ "$(value "$1" "$2")" == "$3" ]] || hold REQUIRED_VARIABLE_DRIFT; }
override(){ if present "$1" "$2";then [[ "$(value "$1" "$2")" == "$3" ]] || hold ENVIRONMENT_OVERRIDE_DRIFT;fi; }
# Partial recovery may only converge these target-code bindings from the
# explicitly named previous main. No other pin/approval/route is relaxed.
target_binding(){
 local x previous="$PREVIOUS_TARGET";x="$(value "$1" "$2")"
 if [[ "$2" == P6_PHASE5B_RUNTIME_EXECUTABLE_SHA ]];then previous="$PREVIOUS_RUNTIME";fi
 [[ "$x" == "$MAIN" || ( "$MODE" == VERIFY_PAUSED_RECOVERY_INVARIANTS && "$x" == "$previous" ) ]] || hold TARGET_BINDING_DRIFT
}
target_binding_override(){ if present "$1" "$2";then target_binding "$1" "$2";fi; }
load_all(){
 load_vars "$R" repo "$TMP/target"
 load_vars "$R" "$P5B_PROTECTED_ENV" "$TMP/target-env"
 load_vars "$L" repo "$TMP/relay"
 local e;for e in "${relay_envs[@]}";do load_vars "$L" "$e" "$TMP/$e";done
}
invariants(){
 local k f e x
 for k in P6_PHASE5B_RUNTIME_EXECUTABLE_SHA P5_PRIMARY_FIDS_EXPIRY_APPROVED_MAIN_SHA P7_EXPIRY_APPROVED_MAIN_SHA;do
  target_binding "$TMP/target" "$k";target_binding_override "$TMP/target-env" "$k"
 done
 for k in P6_FULL_RETENTION_BACKSTOP_ENABLED P5_PRIMARY_FIDS_BACKSTOP_ENABLED P5_PRIMARY_FIDS_EXPIRY_ENABLED P7_EXPIRY_ENABLED;do
  required "$TMP/target" "$k" true;override "$TMP/target-env" "$k" true
 done
 while read -r k x;do required "$TMP/target" "$k" "$x";override "$TMP/target-env" "$k" "$x";done <<'PINS'
P5_PRIMARY_FIDS_EXPIRY_APPROVAL APPLY_REVIEWED_PRIMARY_FIDS_EXPIRY_ONLY_NO_PROVIDER
P6_PRIVATE_EPOCH_EXPIRY_MODE APPLY_DUE_ONLY
P6_PRIVATE_EPOCH_EXPIRY_APPROVAL APPLY_REVIEWED_PRIVATE_EPOCH_EXPIRY_ONLY_NO_PROVIDER
P7_EXPIRY_APPROVAL APPLY_P7_DUE_ONLY_NO_PROVIDER
P6_ROLLING_CONTROLLER_ENABLED 1
P6_ROLLING_DIRECT_RECOVERY_ENABLED 0
PINS
 if [[ -n "$PREVIOUS_RELAY" ]];then
  x="$(value "$TMP/relay" P6_RELAY_APPROVED_EXECUTABLE_SHA)" || hold RELAY_EXECUTABLE_BINDING_DRIFT
  [[ "$x" == "$RELAY" || "$x" == "$PREVIOUS_RELAY" ]] || hold RELAY_EXECUTABLE_BINDING_DRIFT
 else
  required "$TMP/relay" P6_RELAY_APPROVED_EXECUTABLE_SHA "$RELAY"
 fi
 target_binding "$TMP/relay" TRAVNR_APPROVED_TARGET_MAIN_SHA
 required "$TMP/relay" TRAVNR_RELAY_ROLLING_ROUTE INDEPENDENT_WAKE
 for k in TRAVNR_RELAY_PRIMARY_ENABLED TRAVNR_RELAY_ROLLING_ENABLED;do
  required "$TMP/relay" "$k" 1
  for e in "${relay_envs[@]}";do override "$TMP/$e" "$k" 1;done
 done
 for e in "${relay_envs[@]}";do target_binding_override "$TMP/$e" TRAVNR_APPROVED_TARGET_MAIN_SHA;done
 if [[ -n "$PREVIOUS_RELAY" ]];then
  for e in "${relay_envs[@]}";do
   if present "$TMP/$e" P6_RELAY_APPROVED_EXECUTABLE_SHA;then
    x="$(value "$TMP/$e" P6_RELAY_APPROVED_EXECUTABLE_SHA)" || hold RELAY_EXECUTABLE_BINDING_DRIFT
    [[ "$x" == "$RELAY" || "$x" == "$PREVIOUS_RELAY" ]] || hold RELAY_EXECUTABLE_BINDING_DRIFT
   fi
  done
 else
  for e in travnr-target-forward travnr-cron-audit;do override "$TMP/$e" P6_RELAY_APPROVED_EXECUTABLE_SHA "$RELAY";done
 fi
 override "$TMP/travnr-target-forward" TRAVNR_RELAY_ROLLING_ROUTE INDEPENDENT_WAKE
 for f in "$TMP/target" "$TMP/target-env";do
  for k in P5_AUTO_SOURCE_DISPATCH_ENABLED P5_POST_AUTO_DISPATCH_ENABLED;do
   if present "$f" "$k";then [[ "$(value "$f" "$k")" == false ]] || hold LEGACY_PAID_ROUTE_ACTIVE;fi
  done
 done
 for k in "${keys[@]}";do
  x="$(value "$TMP/target" "$k")";[[ "$x" == true || "$x" == false ]] || hold UNEXPECTED_ROUTE_VALUE
  if present "$TMP/target-env" "$k";then
   x="$(value "$TMP/target-env" "$k")";[[ "$x" == true || "$x" == false ]] || hold UNEXPECTED_ENV_ROUTE_VALUE
  fi
 done
}
paused(){
 local key
 for key in "${keys[@]}";do required "$TMP/target" "$key" false;override "$TMP/target-env" "$key" false;done
}
active_workflows=(
 ".github/workflows/phase5-source-upcoming-queue-main-scheduled-readonly.yml"
 ".github/workflows/phase6-rolling-controller-bounded-session.yml"
 ".github/workflows/phase6-nonpaid-source-day-prepare-publish.yml"
 ".github/workflows/phase5-one-signed-day-source-child-dispatch.yml"
 ".github/workflows/phase5-one-signed-future-post-v0083-main-manual.yml"
)
active_page_reason(){
 local file="$1" scope="${2:-}" observed_only="${3:-0}"
 jq -sre --arg scope "$scope" --arg observed "$observed_only" '
    if length!=1 then "JSON_DOCUMENT_COUNT" else .[0] |
    if type!="object" then "RESPONSE_OBJECT"
    elif (.total_count|type)!="number" then "COUNT_TYPE"
    elif .total_count<0 or .total_count>100 or .total_count!=(.total_count|floor) then "COUNT_BOUND"
    elif (.workflow_runs|type)!="array" then "RUNS_ARRAY"
    elif $observed=="1" and (.workflow_runs|length)>=.total_count then "INCOMPLETE_PAGE"
    elif $observed!="1" and (.workflow_runs|length)!=.total_count then "INCOMPLETE_PAGE"
    elif any(.workflow_runs[];type!="object") then "RUN_OBJECT"
    elif any(.workflow_runs[];(.id|type)!="number") then "RUN_ID"
    elif any(.workflow_runs[];.id<=0 or .id>9007199254740991 or .id!=(.id|floor)) then "RUN_ID"
    elif ([.workflow_runs[].id]|unique|length)!=(.workflow_runs|length) then "DUPLICATE_RUN_ID"
    elif any(.workflow_runs[];(.status|type)!="string") then "RUN_STATUS"
    elif any(.workflow_runs[];.status as $s | ["queued","in_progress","waiting","requested","pending","completed"]|index($s)==null) then "RUN_STATUS"
    elif any(.workflow_runs[];.head_branch!="main") then "RUN_BRANCH"
    elif any(.workflow_runs[];(.path|type)!="string" or .path=="") then "RUN_PATH"
    elif any(.workflow_runs[];(.created_at|type)!="string" or .created_at=="") then "RUN_CREATED_AT"
    elif $scope!="" and any(.workflow_runs[];(.path|split("@")[0])!=$scope) then "RUN_WORKFLOW_SCOPE"
    else "VALID" end end' "$file" 2>/dev/null
}
active_append(){
 local state="$1" transitions
 transitions="$(jq -r --arg status "$state" '[.workflow_runs[]|select(.status!=$status)]|length' "$TMP/runs")"
 if [[ "$transitions" != 0 ]];then
  printf 'ACTIVE_SNAPSHOT_TRANSITION status=%s count=%s relevant_rows_retained_conservatively=true\n' "$state" "$transitions" >&2
 fi
 jq -c --arg status "$state" '[.workflow_runs[]|{id,path,status,createdAtUtc:.created_at,listedByStatus:$status}]' "$TMP/runs" >> "$TMP/active-lines"
}
# An incomplete repository-wide index may be caused by unrelated CI, both
# before an exact paused cutover and during postmerge recovery. Reuse the
# same complete-page and identity predicate for the five admission workflows;
# never infer absent work from missing or incomplete scoped responses.
active_recovery_scoped(){
 local state="$1" path reason
 for path in "${active_workflows[@]}";do
  if ! gh api "repos/$R/actions/workflows/${path##*/}/runs?branch=main&status=$state&per_page=100" > "$TMP/runs" 2>/dev/null;then
   hold ACTIVE_METADATA_UNVERIFIED
  fi
  reason="$(active_page_reason "$TMP/runs" "$path")" || reason=INVALID_JSON
  if [[ "$reason" != VALID ]];then
   printf 'ACTIVE_SCOPED_SNAPSHOT_RECHECK status=%s reason=%s\n' "$state" "$reason" >&2
   return 1
  fi
  active_append "$state" || hold ACTIVE_METADATA_MALFORMED
 done
}
active_snapshot(){
 local dest="$1" state attempt bad reason workflows
 workflows="$(printf '%s\n' "${active_workflows[@]}" | jq -Rsc 'split("\n")|map(select(length>0))')"
 # GitHub status pages are non-atomic: a moving run can invalidate a page.
 # Retry only a fresh complete read-only snapshot, never a mutation, and
 # never turn an invalid/incomplete page into evidence of quiescence.
 for attempt in 1 2 3;do
  bad=""
  : > "$TMP/active-lines"
  for state in queued in_progress waiting requested pending;do
  if ! gh api "repos/$R/actions/runs?branch=main&status=$state&per_page=100" > "$TMP/runs" 2>/dev/null;then
   printf 'ACTIVE_SNAPSHOT_FAILURE status=%s reason=API_READ_FAILED\n' "$state" >&2
   hold ACTIVE_METADATA_UNVERIFIED
  fi
  # I159/T156: a run can advance after selection by an active-status index.
  # Validate completeness and identity independently from that moving status.
  # Emit only fixed structural reason tokens, never raw API data or stderr.
  reason="$(active_page_reason "$TMP/runs")" || reason=INVALID_JSON
  # A bounded incomplete repository index can persist because unrelated
  # Actions metadata changes. After a fresh read-only retry, the normal
  # pause may use the existing five-workflow census, but ONLY after every
  # returned row is independently structurally validated. Retain observed
  # rows, even if the scoped query no longer lists them. Never interpret a
  # partial page itself as complete or extend the mutation's route scope.
  if [[ "$MODE" == PAUSE_NEW_PAID_ADMISSIONS_AND_FUTURE_PUBLICATION &&
        "$attempt" -ge 2 && "$reason" == INCOMPLETE_PAGE ]];then
   reason="$(active_page_reason "$TMP/runs" "" 1)" || reason=INVALID_JSON
   if [[ "$reason" != VALID ]];then bad="$state";break;fi
   active_append "$state" || hold ACTIVE_METADATA_MALFORMED
   printf 'ACTIVE_PAUSE_SCOPED_CENSUS status=%s reason=INCOMPLETE_PAGE observed_rows_retained=true\n' "$state" >&2
   if active_recovery_scoped "$state";then continue;fi
   bad="$state";reason=SCOPED_METADATA_INCOMPLETE;break
  fi
  # Preserve the existing verification/recovery census. Other mutation
  # modes and oversized or otherwise malformed pages are not relaxed.
  if { [[ "$MODE" == VERIFY_PAUSED_RECOVERY_INVARIANTS ]] ||
       [[ "$MODE" == VERIFY_PAUSED_ADMISSIONS_AND_FUTURE_PUBLICATION && "$attempt" -ge 2 ]]; } &&
    { [[ "$reason" == INCOMPLETE_PAGE ]] || { [[ "$reason" == COUNT_BOUND ]] && jq -e '.total_count|type=="number" and .>100 and .==floor' "$TMP/runs" >/dev/null 2>&1; }; };then
   if [[ "$MODE" == VERIFY_PAUSED_RECOVERY_INVARIANTS ]];then
    printf 'ACTIVE_RECOVERY_SCOPED_CENSUS status=%s reason=%s\n' "$state" "$reason" >&2
   else
    printf 'ACTIVE_PAUSED_SCOPED_CENSUS status=%s reason=%s\n' "$state" "$reason" >&2
   fi
   if active_recovery_scoped "$state";then continue;fi
   bad="$state";reason=SCOPED_METADATA_INCOMPLETE;break
  fi
  if [[ "$reason" != VALID ]];then bad="$state";break;fi
  active_append "$state"
  done
  if [[ -z "$bad" ]];then
   # The same run may appear in consecutive status pages while moving. Its
   # identity must agree. Retain matching rows even if their current status
   # is completed; an active-filter observation cannot certify quiescence.
   if jq -se --argjson workflows "$workflows" '
    add | group_by(.id) |
    if all(.[];([.[]|{path,createdAtUtc}]|unique|length)==1) then map(last) |
      map(select((.path|split("@")[0]) as $p |
       $workflows|index($p)!=null))
    else error("run identity drift") end' "$TMP/active-lines" > "$dest" 2>/dev/null;then return 0;fi
   bad=all;reason=RUN_IDENTITY_DRIFT
  fi
  printf 'ACTIVE_SNAPSHOT_RECHECK status=%s attempt=%s reason=%s (read-only snapshot retry)\n' "$bad" "$attempt" "$reason" >&2
 done
 hold ACTIVE_METADATA_MALFORMED
}
pause_observation(){
 # Existing stdout receipt remains exactly compatible. Only allowlisted
 # route/scope and actual readback; no raw config, credentials or actor claim.
 local at
 at="$(date -u +%Y-%m-%dT%H:%M:%SZ 2>/dev/null)" || at=UNKNOWN
 printf 'P6_ROUTE_PAUSE_DIAG mode=%s variable=%s scope=%s state=%s observedAtUtc=%s targetMain=%s relayMain=%s automaticResume=false\n' "$MODE" "$1" "$2" "$3" "$at" "$MAIN" "$RELAY" >&2 || true
}
pause_scope(){
 local key="$1" scope="$2" file="$3" x
 stage="PAUSE_${key}_${scope}"
 # Repo variables can be captured at workflow queue time; protected
 # environment variables provide a later job-start read. Actual Dec8
 # queued SOURCE parent used stale true after the repo pause. Restore only
 # the three existing route names as false mirrors if absent. This is
 # maintenance containment, not a revocation of a running job's snapshot.
 if present "$file" "$key";then
  x="$(value "$file" "$key")"
  [[ "$x" == true || "$x" == false ]] || hold UNEXPECTED_ROUTE_VALUE
  if [[ "$x" == false ]];then pause_observation "$key" "$scope" ALREADY_FALSE_NOT_CHANGE_ACTOR_PROOF;return;fi
 elif [[ "$scope" == repo ]];then
  hold REQUIRED_VARIABLE_DRIFT
 fi
 # Fresh scoped metadata and exact main fence before any possible write.
 load_vars "$R" "$scope" "$file"
 if present "$file" "$key";then
  x="$(value "$file" "$key")"
  [[ "$x" == true || "$x" == false ]] || hold UNEXPECTED_ROUTE_VALUE
  if [[ "$x" == false ]];then pause_observation "$key" "$scope" ALREADY_FALSE_NOT_CHANGE_ACTOR_PROOF;return;fi
 else
  [[ "$scope" != repo ]] || hold REQUIRED_VARIABLE_DRIFT
  # A new protected mirror may only be false, following the verified
  # repository disable. No new route, no secret and no auto-resume.
  required "$TMP/target" "$key" false
 fi
 mains
 attempted=$((attempted+1))
 if [[ "$scope" == repo ]];then
  gh variable set "$key" -R "$R" --body false >/dev/null 2>&1 || hold VARIABLE_WRITE_OUTCOME_UNKNOWN
 else
  gh variable set "$key" -R "$R" --env "$scope" --body false >/dev/null 2>&1 || hold VARIABLE_WRITE_OUTCOME_UNKNOWN
 fi
 load_vars "$R" "$scope" "$file"
 required "$file" "$key" false
 written=$((written+1))
 pause_observation "$key" "$scope" CONFIRMED_FALSE_AFTER_WRITE
}
late_paused(){
 local key
 for key in "${keys[@]}";do required "$TMP/target-env" "$key" false;done
}
# S023: explicit owner-only retirement of matching, inactive environment
# shadows. Repository route flags remain the single configuration source
# for these routes; independent paid arm, admission, STOP and retention
# remain untouched. This explicit historical cleanup never runs as part
# of ordinary pause or resume; the next maintenance pause restores the
# required false mirrors because queued repository snapshots can be stale.
shadow_scope(){
 paused
 local f
 for f in "$TMP/target" "$TMP/target-env";do
  if present "$f" P6_PHASE5B_DAY8_HOSTED_PILOT_ENABLED;then
   [[ "$(value "$f" P6_PHASE5B_DAY8_HOSTED_PILOT_ENABLED)" == 0 ]] || hold HOSTED_PILOT_NOT_PAUSED
  fi
  if present "$f" P5_T24_AUTO_DISPATCH_ENABLED;then
   [[ "$(value "$f" P5_T24_AUTO_DISPATCH_ENABLED)" == false ]] || hold LEGACY_PAID_ROUTE_ACTIVE
  fi
 done
}
shadows_absent(){
 shadow_scope
 local key
 for key in "${keys[@]}";do
  if present "$TMP/target-env" "$key";then hold ROUTE_SHADOW_STILL_PRESENT;fi
 done
}
retire_shadow(){
 local key="$1"
 stage="CONSOLIDATE_SHADOW_${key}"
 mains
 load_vars "$R" repo "$TMP/target"
 load_vars "$R" "$P5B_PROTECTED_ENV" "$TMP/target-env"
 invariants;shadow_scope
 if ! present "$TMP/target-env" "$key";then return;fi
 # Only a matching false environment value can be removed; the
 # repository false value remains required before and after deletion.
 attempted=$((attempted+1))
 gh variable delete "$key" -R "$R" --env "$P5B_PROTECTED_ENV" >/dev/null 2>&1 || hold VARIABLE_DELETE_OUTCOME_UNKNOWN
 load_vars "$R" repo "$TMP/target"
 load_vars "$R" "$P5B_PROTECTED_ENV" "$TMP/target-env"
 invariants;shadow_scope
 if present "$TMP/target-env" "$key";then hold ROUTE_SHADOW_STILL_PRESENT;fi
 written=$((written+1))
}
stage=READ_ONLY_PRECHECK
mains
if [[ -n "$PREVIOUS_RELAY" ]];then
 verify_recovery_ancestor "$R" "$PREVIOUS_TARGET" "$MAIN"
 verify_recovery_ancestor "$L" "$PREVIOUS_RELAY" "$RELAY"
fi
load_all;invariants
if [[ "$MODE" == CONSOLIDATE_PAUSED_ROUTE_SHADOWS || -n "$PREVIOUS_RELAY" ]];then
 shadow_scope
elif [[ "$MODE" != PAUSE_NEW_PAID_ADMISSIONS_AND_FUTURE_PUBLICATION ]];then
 paused
fi
active_snapshot "$TMP/before"
mains
if [[ "$MODE" == PAUSE_NEW_PAID_ADMISSIONS_AND_FUTURE_PUBLICATION ]];then
 for key in "${keys[@]}";do
  pause_scope "$key" repo "$TMP/target"
  pause_scope "$key" "$P5B_PROTECTED_ENV" "$TMP/target-env"
 done
elif [[ "$MODE" == CONSOLIDATE_PAUSED_ROUTE_SHADOWS ]];then
 for key in "${keys[@]}";do retire_shadow "$key";done
fi
stage=PAUSE_READBACK
mains;load_all;invariants
if [[ "$MODE" == CONSOLIDATE_PAUSED_ROUTE_SHADOWS ]];then
 shadows_absent
elif [[ -n "$PREVIOUS_RELAY" ]];then
 shadow_scope
else
 paused
 if [[ "$MODE" == PAUSE_NEW_PAID_ADMISSIONS_AND_FUTURE_PUBLICATION ]];then late_paused;fi
fi
routes_verified=true
paused_at="$(date -u +%Y-%m-%dT%H:%M:%SZ)"
stage=POST_PAUSE_ACTIVE_SNAPSHOT
snapshot_started="$(date -u +%Y-%m-%dT%H:%M:%SZ)"
active_snapshot "$TMP/after"
snapshot_completed="$(date -u +%Y-%m-%dT%H:%M:%SZ)"
stage=FINAL_READBACK
routes_verified=false
mains;load_all;invariants
if [[ "$MODE" == CONSOLIDATE_PAUSED_ROUTE_SHADOWS ]];then
 shadows_absent
elif [[ -n "$PREVIOUS_RELAY" ]];then
 shadow_scope
else
 paused
 if [[ "$MODE" == PAUSE_NEW_PAID_ADMISSIONS_AND_FUTURE_PUBLICATION ]];then late_paused;fi
fi
routes_verified=true
jq -n --arg mode "$MODE" --arg main "$MAIN" --arg relay "$RELAY" --arg at "$paused_at" --arg observed "$(date -u +%Y-%m-%dT%H:%M:%SZ)" \
 --arg previous "$PREVIOUS_TARGET" --arg previousRuntime "$PREVIOUS_RUNTIME" --arg previousRelay "$PREVIOUS_RELAY" \
 --arg snapshotStarted "$snapshot_started" --arg snapshotCompleted "$snapshot_completed" \
 --argjson attempted "$attempted" --argjson written "$written" --slurpfile before "$TMP/before" --slurpfile after "$TMP/after" '
 {schema:"v39.phase5b.scientific-pause-receipt.v1",
  status:(if $mode=="VERIFY_PAUSED_RECOVERY_INVARIANTS" then "PAUSED_RECOVERY_INVARIANTS_VERIFIED_READONLY"
    elif $mode=="VERIFY_PAUSED_ADMISSIONS_AND_FUTURE_PUBLICATION" then "PAUSED_ADMISSIONS_AND_FUTURE_SOURCE_PUBLICATION_VERIFIED_READONLY"
    elif $mode=="CONSOLIDATE_PAUSED_ROUTE_SHADOWS" then "PAUSED_ROUTE_SHADOWS_RETIRED_REPOSITORY_FALSE"
    else "NEW_PAID_ADMISSIONS_AND_FUTURE_SOURCE_PUBLICATION_PAUSED" end),
  mode:$mode,targetMainSha:$main,relayMainSha:$relay,pauseObservedAtUtc:$at,observedAtUtc:$observed,
  allowedPreviousTargetMainSha:(if $previous=="" then null else $previous end),
  allowedPreviousRuntimeMainSha:(if $previousRuntime=="" then null else $previousRuntime end),
  runtimePinConvergenceCertified:($mode!="VERIFY_PAUSED_RECOVERY_INVARIANTS"),deploymentEvidence:false,
  pausedVariables:["P6_PRIVATE_SOURCE_STORED_DISPATCH_ENABLED","P6_PRIVATE_POST_PARENT_ENABLED","P6_NONPAID_SOURCE_SCHEDULE_ENABLED"],
  existingProtectedOverridesVerified:true,retentionAndRuntimePinsPreserved:true,
  publicationPauseScope:"FUTURE_SOURCE_DAY_PREPARATION_ONLY",nativePostPublisher:"UNCHANGED_BY_THIS_HELPER",
  githubVariableWritesAttempted:$attempted,githubVariableWritesConfirmed:$written,
  activeBefore:$before[0],activeAfter:$after[0],drainState:(if ($after[0]|length)>0 then "DRAINING" else "QUIESCENT" end),
  activeSnapshotScope:"SOURCE_POST_ADMISSION_AND_FUTURE_SOURCE_PREPARATION",cutoverReadinessCertified:false,
  activeSnapshotConsistency:"SEQUENTIAL_NONATOMIC_STATUS_READS",activeSnapshotStartedAtUtc:$snapshotStarted,activeSnapshotCompletedAtUtc:$snapshotCompleted,
  snapshotOnly:true,drainCompletionGuaranteed:false,alreadyAdmittedWorkMayStillExecute:true,
  protectedJobStartPauseMirrorsVerified:($mode=="PAUSE_NEW_PAID_ADMISSIONS_AND_FUTURE_PUBLICATION"),
  futureSignedWindowsMayBeMissed:true,automaticResume:false,githubDispatches:0,
  cancelledRuns:0,providerCalls:0,databaseWrites:0,policyBytesChanged:false,phase6PaidGo:false}
  + (if $previousRelay!="" then {allowedPreviousRelayMainSha:$previousRelay} else {} end)
  + (if $mode=="CONSOLIDATE_PAUSED_ROUTE_SHADOWS" then
    {repositoryRouteAuthority:true,protectedRouteShadowsAbsent:true,paidArmChanged:false,protectedRouteShadowDeletes:$written}
    else {} end)'
