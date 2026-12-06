#!/usr/bin/env bash
# Reusable owner-only exact-current-main retention commissioning.
# Run immediately after each coordinated pin cutover, before monitoring.
# No policy rewrite, provider calls, paid dispatch, or replay.
set -Eeuo pipefail
set +x
umask 077
SCRIPT_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
R=HKcode22/ReplitTranvr
L=HKcode22/TravnrClockRelay
WF=phase5-primary-fids-expiry-no-provider.yml
H="${2:-}"
RECOVERY_SCOPE="${3:-}"
hold(){ echo "HOLD_FULL_RETENTION_BASELINE_$1" >&2; exit 2; }
[[ "${1:-}" == ENSURE_EXACT_CURRENT_MAIN_FULL_RETENTION_BASELINE && "$H" =~ ^[a-f0-9]{40}$ ]] || hold SCOPE
[[ "$#" == 2 || ( "$#" == 3 && "$RECOVERY_SCOPE" == PAUSED_CODE_CUTOVER_ALLOW_ACKNOWLEDGED_LATE_CLEANUP ) ]] || hold SCOPE
[[ "$(gh api user --jq .login)" == HKcode22 ]] || hold OWNER
v(){ gh variable get "$2" -R "$1"; }
check(){
 [[ "$(gh api "repos/$R/git/ref/heads/main" --jq .object.sha)" == "$H" &&
 "$(v "$R" P5_PRIMARY_FIDS_EXPIRY_APPROVED_MAIN_SHA)" == "$H" &&
 "$(v "$R" P7_EXPIRY_APPROVED_MAIN_SHA)" == "$H" &&
 "$(v "$L" TRAVNR_APPROVED_TARGET_MAIN_SHA)" == "$H" &&
 "$(v "$R" P5_PRIMARY_FIDS_BACKSTOP_ENABLED)" == true &&
 "$(v "$R" P6_FULL_RETENTION_BACKSTOP_ENABLED)" == true &&
 "$(v "$R" P7_EXPIRY_ENABLED)" == true &&
 "$(v "$R" P5_PRIMARY_FIDS_EXPIRY_ENABLED)" == true &&
 "$(v "$R" P5_PRIMARY_FIDS_EXPIRY_APPROVAL)" == APPLY_REVIEWED_PRIMARY_FIDS_EXPIRY_ONLY_NO_PROVIDER &&
 "$(v "$R" P6_PRIVATE_EPOCH_EXPIRY_MODE)" == APPLY_DUE_ONLY &&
 "$(v "$R" P6_PRIVATE_EPOCH_EXPIRY_APPROVAL)" == APPLY_REVIEWED_PRIVATE_EPOCH_EXPIRY_ONLY_NO_PROVIDER &&
 "$(v "$R" P7_EXPIRY_APPROVAL)" == APPLY_P7_DUE_ONLY_NO_PROVIDER ]] || hold PIN_OR_EXISTING_APPROVAL_DRIFT
}
check
runs(){ gh run list -R "$R" --workflow "$WF" --branch main --limit 40 --json databaseId,headSha,displayTitle,status,conclusion,createdAt; }
q="$(runs)"
rid="$(jq -r --arg h "$H" '[.[]|select(.headSha==$h and .displayTitle=="P5 FULL RETENTION BACKSTOP CHILD")][0].databaseId // empty' <<<"$q")"
prior=""
dispatched_here=0
if [[ -n "$rid" ]] && jq -e --argjson id "$rid" 'any(.[];.databaseId==$id and .status=="completed" and .conclusion=="failure")' <<<"$q" >/dev/null;then
 # Never replay the failed run. Only the exact known late-private-deletion
 # shape with acknowledged commits and independent zero-due readback may
 # admit one subsequent due-only sweep. Unknown commits/errors still HOLD.
 node "$SCRIPT_DIR/v39_phase5b_retention_incident_readonly.mjs" "$H" "$rid" || hold FAILED_INCIDENT_UNRECONCILED_NO_REPLAY
 prior="$rid"
 check
 q="$(runs)"
 [[ "$(jq -r --arg h "$H" '[.[]|select(.headSha==$h and .displayTitle=="P5 FULL RETENTION BACKSTOP CHILD")][0].databaseId // empty' <<<"$q")" == "$prior" ]] || hold RETENTION_HISTORY_CHANGED
 jq -e 'all(.[];.status=="completed")' <<<"$q" >/dev/null || hold RETENTION_ALREADY_ACTIVE
 rid=""
fi
if [[ -z "$rid" ]];then
 # No current-main full APPLY exists. If a native APPLY is active, avoid overlap.
 jq -e 'all(.[]; .status=="completed")' <<<"$q" >/dev/null || hold RETENTION_ALREADY_ACTIVE
 check
 # Record intent before every dispatch. A lost ACK must never cause a
 # second request merely because the first has not appeared in run history.
 prior_key="${prior:-NONE}"
 journal="$HOME/.travnr-phase5b-retention-recovery-$H-$prior_key.json"
 node --input-type=module - "$journal" "$H" "$prior_key" <<'NODE' || hold PRIOR_RECOVERY_DISPATCH_REQUIRES_READONLY_RECONCILIATION
import {openSync,writeFileSync,fsyncSync,closeSync} from 'node:fs';
import {dirname} from 'node:path';
try{
 const [path,head,priorRunId]=process.argv.slice(2);
 const fd=openSync(path,'wx',0o600);
 try{writeFileSync(fd,JSON.stringify({head,priorRunId:priorRunId==='NONE'?null:Number(priorRunId),dispatchAttempted:true,automaticRetry:false})+'\n');fsyncSync(fd);}finally{closeSync(fd);}
 const dir=openSync(dirname(path),'r');try{fsyncSync(dir);}finally{closeSync(dir);}
}catch{process.exitCode=2;}
NODE
 before_ids="$(jq '[.[].databaseId]' <<<"$q")"
 dispatch_started="$(date -u +%s)"
 gh workflow run "$WF" -R "$R" --ref main -f confirm=APPLY_REVIEWED_FULL_RETENTION_BACKSTOP_NO_PROVIDER -f approved_main_sha="$H"
 dispatched_here=1
 for i in $(seq 1 30);do
  q="$(runs)"
  candidates="$(jq -c --arg h "$H" --argjson before "$before_ids" '[.[]|select(.headSha==$h and .displayTitle=="P5 FULL RETENTION BACKSTOP CHILD")|select(.databaseId as $id|$before|index($id)==null)]' <<<"$q")"
  [[ "$(jq length <<<"$candidates")" -le 1 ]] || hold AMBIGUOUS_NEW_RETENTION_NO_REPLAY
  rid="$(jq -r '.[0].databaseId // empty' <<<"$candidates")"
  [[ -z "$rid" ]] || break
  sleep 5
 done
fi
[[ -n "$rid" ]] || hold NO_ACK
# Observe only the authoritative exact run lifecycle. gh run watch also
# retrieves annotations, and an annotation-service outage must not
# interrupt an otherwise successful retention run. GET only; never rerun.
deadline=$((SECONDS+360))
while :;do
 run="$(timeout 15 gh api "repos/$R/actions/runs/$rid")" || hold RUN_METADATA_UNVERIFIED_NO_REPLAY
 state="$(jq -er --arg h "$H" --argjson id "$rid" --arg path ".github/workflows/$WF" '
  select(.id==$id and .head_sha==$h and .head_branch=="main" and
   .path==$path and .event=="workflow_dispatch" and
   .display_title=="P5 FULL RETENTION BACKSTOP CHILD" and .run_attempt==1)
  | if .status=="completed" and (.conclusion|type)=="string" then .conclusion
    elif (.status as $s | ["queued","in_progress","waiting","requested","pending"]|index($s)!=null) and .conclusion==null then "PENDING"
    else error("run lifecycle") end
 ' <<<"$run")" || hold EXACT_RUN_METADATA_NO_REPLAY
 case "$state" in
  success) break;;
  PENDING)
   (( SECONDS < deadline )) || hold FAILED_OR_PENDING_NO_REPLAY
   sleep 5;;
  failure)
   # Only this separately scoped PAUSED code cutover may use a new,
   # fully acknowledged cleanup receipt while preserving its deadline incident.
   [[ "$RECOVERY_SCOPE" == PAUSED_CODE_CUTOVER_ALLOW_ACKNOWLEDGED_LATE_CLEANUP && "$dispatched_here" == 1 ]] || hold FAILED_OR_PENDING_NO_REPLAY
   node "$SCRIPT_DIR/v39_phase5b_retention_incident_readonly.mjs" "$H" "$rid" "$dispatch_started" || hold FAILED_OR_PENDING_NO_REPLAY
   check
   echo "CURRENT_MAIN_FULL_RETENTION_CLEANUP_VERIFIED_DEADLINE_INCIDENT_PRESERVED main=$H run=$rid phase6PaidGo=false"
   exit 0;;
  *) hold FAILED_OR_PENDING_NO_REPLAY;;
 esac
done
check
j="$(gh api "repos/$R/actions/runs/$rid/jobs?filter=latest&per_page=100")"
jq -e --arg h "$H" --argjson id "$rid" '
 .total_count==2 and (.jobs|length)==2 and
 ([.jobs[].name]|sort)==["phase7-expiry","primary-fids-expiry"] and
 all(.jobs[];.head_sha==$h and .run_id==$id and .run_attempt==1 and .conclusion=="success" and .status=="completed")
' <<<"$j" >/dev/null || hold EXACT_DUAL_JOB_EVIDENCE
echo "CURRENT_MAIN_FULL_RETENTION_BASELINE_VERIFIED main=$H run=$rid"
