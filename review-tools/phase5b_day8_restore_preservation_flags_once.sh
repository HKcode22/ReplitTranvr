#!/usr/bin/env bash
# Restore only the existing nonpaid preservation prerequisites, then reuse the
# tested original bounded admission. Never set paid-route or STOP variables.
set -Eeuo pipefail
set +x
umask 077
R=HKcode22/ReplitTranvr
M=3984639013b4672e0fa4690c8e5b0eb78f91a453
A=23db3944093abf8f5bcb69a74cfb47a3b5cdad20
ENV=phase6-protected-runtime
POST=P6_CONDITIONAL_POST_RECEIPTS_APPROVED
COMMITMENT=P6_CONDITIONAL_POST_POLICY_COMMITMENT_SHA256
ORIGINAL_COMMITMENT=9a2989939b0127da7ce725510d3405872fb56b590676e126cf604ce379e6dfaf
stage=PRECHECK
hold(){ printf 'HOLD_DAY8_FLAG_RESTORE stage=%s reason=%s; inspect before repeating\n' "$stage" "$1" >&2; exit 2; }
trap 'rc=$?; printf "HOLD_DAY8_FLAG_RESTORE stage=%s line=%s exit=%s\n" "$stage" "$LINENO" "$rc" >&2; exit "$rc"' ERR
[[ "$#" == 0 ]] || hold EXACT_SCOPE
for c in gh jq git node base64 date grep tee;do command -v "$c" >/dev/null || hold "MISSING_$c";done
D="$(mktemp -d)"
trap 'rm -rf -- "$D"' EXIT
guard(){
 local now
 now="$(date -u +%s)"
 [[ "$now" -ge 1796077500 && "$now" -lt 1796140200 ]] || hold ORIGINAL_PREWINDOW_CLOSED
 [[ "$(gh api user --jq .login)" == HKcode22 ]] || hold OWNER
 [[ "$(gh api "repos/$R/git/ref/heads/main" --jq .object.sha)" == "$M" ]] || hold MAIN_DRIFT
 [[ "$(gh api "repos/$R/pulls/991" --jq .head.sha)" == "$A" ]] || hold AMENDMENT_DRIFT
 [[ "$(git rev-parse HEAD)" == "$M" && -z "$(git status --porcelain)" ]] || hold WORKSPACE_DRIFT
}
fetch_blob(){
 gh api "repos/$R/git/blobs/$1" --jq .content | base64 --decode > "$2"
 [[ "$(git hash-object "$2")" == "$1" ]] || hold BLOB_DRIFT
}
guard
stage=UNSTARTED_PAID_READBACK
fetch_blob 8456a00fa3ef5e00f182df00d2b1de4debe1e2ac "$D/paid.sh"
bash "$D/paid.sh" --inspect-only | tee "$D/readback"
jq -Rse 'split("\n") | map(fromjson? | select(.schema=="v39.phase5b.day8-hosted-policy-readback.v1")) | length==1 and .[0].status=="POLICY_ABSENT_READBACK_ONLY" and .[0].authorityMigrationCommitted==false and .[0].custodyRows==0 and .[0].settlementRows==0 and .[0].unresolvedStops==0' "$D/readback" >/dev/null || hold PRIOR_POLICY_CUSTODY_OR_STOP
for expected in 'HOSTED_AUTHORITY_REPOSITORY_KEYS=[]' 'HOSTED_AUTHORITY_ENVIRONMENT_KEYS=[]' 'PRIOR_PAID_OR_UNKNOWN_LOCAL_ENTRIES=0' 'DAY8_OWNER_READBACK_COMPLETE_NO_MUTATION';do
 grep -Fxq "$expected" "$D/readback" || hold PRIOR_AUTHORITY_OR_INTENT
done
load(){
 gh api --paginate --slurp "$1?per_page=100" > "$D/pages"
 jq -e '.[0].total_count as $n | type=="array" and length>0 and ($n|type)=="number" and $n>=0 and $n==($n|floor) and all(.[];.total_count==$n and (.variables|type)=="array") and ([.[].variables[]]|length)==$n and all(.[].variables[];(.name|type)=="string" and (.value|type)=="string") and ([.[].variables[].name]|unique|length)==$n' "$D/pages" >/dev/null || hold VARIABLE_CENSUS_INCOMPLETE
 jq '[.[].variables[]|{key:.name,value:.value}]|from_entries' "$D/pages" > "$2"
}
refresh(){
 load "repos/$R/actions/variables" "$D/repo"
 load "repos/$R/environments/$ENV/variables" "$D/env"
 jq -es '
 .[0] as $r | .[1] as $e |
 all(["P6_PRIVATE_SOURCE_STORED_DISPATCH_ENABLED","P6_PRIVATE_POST_PARENT_ENABLED","P6_NONPAID_SOURCE_SCHEDULE_ENABLED"][]; . as $k | $r[$k]=="false" and ($e[$k]==null or $e[$k]=="false")) and
 all(["P5_AUTO_SOURCE_DISPATCH_ENABLED","P5_POST_AUTO_DISPATCH_ENABLED","P5_T24_AUTO_DISPATCH_ENABLED"][]; . as $k | ($r[$k]==null or $r[$k]=="false") and ($e[$k]==null or $e[$k]=="false")) and
 all(["P6_PHASE5B_DAY8_HOSTED_PREPARE_MAIN_SHA","P6_PHASE5B_DAY8_HOSTED_PILOT_MAIN_SHA","P6_PHASE5B_DAY8_HOSTED_PILOT_REVIEW_SHA256","P6_PHASE5B_DAY8_HOSTED_PILOT_ENABLED","P6_PHASE5B_DAY8_SUCCESSOR_FENCED_OWNER_CLAIM"][]; . as $k | $r[$k]==null and $e[$k]==null)
 ' "$D/repo" "$D/env" >/dev/null || hold PAUSE_OR_HOSTED_AUTHORITY_CHANGED
}
value(){ jq -r --arg k "$2" 'if has($k) then .[$k] else "__ABSENT__" end' "$1"; }
restore(){
 local scope="$1" key="$2" want="$3" file endpoint old method
 file="$D/$scope"
 old="$(value "$file" "$key")"
 [[ "$old" == "$want" ]] && return 0
 if [[ "$scope" == env && "$old" == __ABSENT__ ]];then return 0;fi
 # Unknown values are not printed or overwritten. Only known disabled/default
 # values of the explicitly enumerated nonpaid worker settings are repairable.
 if [[ "$key" == P6_PRIVATE_SOURCE_REVIEW_MODE ]];then
  case "$old" in static|__ABSENT__|"") ;; *) hold "UNEXPECTED_SETTING_$key";; esac
 else
  case "$old" in 0|1|true|false|__ABSENT__|"") ;; *) hold "UNEXPECTED_SETTING_$key";; esac
 fi
 printf 'PRESERVATION_FLAG_DRIFT scope=%s key=%s observed=%s expected=%s\n' "$scope" "$key" "$old" "$want"
 guard;refresh
 [[ "$(value "$file" "$key")" == "$old" ]] || hold "SETTING_CHANGED_$key"
 if [[ "$scope" == repo ]];then endpoint="repos/$R/actions/variables";else endpoint="repos/$R/environments/$ENV/variables";fi
 method=POST
 if [[ "$old" != __ABSENT__ ]];then method=PATCH;endpoint="$endpoint/$key";fi
 gh api --method "$method" "$endpoint" -f "name=$key" -f "value=$want" >/dev/null
 refresh
 [[ "$(value "$file" "$key")" == "$want" ]] || hold "SETTING_READBACK_$key"
 printf 'PRESERVATION_FLAG_RESTORED scope=%s key=%s\n' "$scope" "$key"
}
stage=RESTORE_NONPAID_WORKER_FLAGS
refresh
while read -r key want;do
 restore repo "$key" "$want"
 restore env "$key" "$want"
done <<'FLAGS'
P6_PRIVATE_SOURCE_PARENT_RO_ENABLED true
P6_PRIVATE_SOURCE_REVIEW_MODE stored
P6_PRIVATE_LATER_ENROLL_ENABLED 1
P6_PRIVATE_LATER_ENROLL_SCHEDULE_ENABLED 1
P6_PRIVATE_T24_ENROLL_ENABLED 1
P6_PRIVATE_T24_ENROLL_SCHEDULE_ENABLED 1
P6_PRIVATE_CURRENT_PRE_SCHEDULE_ENABLED 1
P5_CD_GH_PRE_SCHEDULE_ENABLED 1
P6_PRIVATE_T24_EXECUTION_ENABLED 1
P5_CD_GH_T24_SCHEDULE_ENABLED 1
P6_T24_CUSTODY_ENABLED 1
FLAGS
stage=CONDITIONAL_POST_APPROVAL
refresh
post="$(value "$D/repo" "$POST")"
shadow="$(value "$D/env" "$POST")"
if [[ "$post" != 1 || ( "$shadow" != __ABSENT__ && "$shadow" != 1 ) ]];then
 printf 'CONDITIONAL_POST_APPROVAL_MISMATCH repo=%s env=%s\n' "$(case "$post" in 0|1|__ABSENT__) echo "$post";; *) echo OTHER;;esac)" "$(case "$shadow" in 0|1|__ABSENT__) echo "$shadow";; *) echo OTHER;;esac)"
 [[ "$shadow" == __ABSENT__ ]] || hold CONDITIONAL_APPROVAL_ENVIRONMENT_SHADOW
 [[ "$post" == 0 || "$post" == __ABSENT__ ]] || hold CONDITIONAL_APPROVAL_UNEXPECTED
 [[ "$(value "$D/repo" "$COMMITMENT")" == "$ORIGINAL_COMMITMENT" && "$(value "$D/env" "$COMMITMENT")" == __ABSENT__ ]] || hold ORIGINAL_CONDITIONAL_COMMITMENT_NOT_VERIFIED
 guard
 # Existing exact owner helper independently proves current restricted actors,
 # original commitment, validity and actual protected artifact before writes.
 # The deterministic private journal prevents replay on uncertain dispatch.
 helper=scripts/v39_phase5b_conditional_post_commission_owner.mjs
 [[ "$(git hash-object "$helper")" == 5fa7aa3473a816e92c7cfd8d5473c1b3eb967037 ]] || hold CONDITIONAL_HELPER_DRIFT
 custody="$(cd "$HOME" && pwd -P)/.phase5b-day8-conditional-flag-repair-$M"
 node "$helper" "$M" "$custody"
 refresh
 [[ "$(value "$D/repo" "$POST")" == 1 && "$(value "$D/repo" "$COMMITMENT")" == "$ORIGINAL_COMMITMENT" ]] || hold CONDITIONAL_APPROVAL_READBACK
fi
stage=EXISTING_BOUNDED_PAID_COMMISSION
guard;refresh
printf 'PRESERVATION_PREREQUISITES_RESTORED_NO_DIRECT_PAID_CALL\n'
bash "$D/paid.sh"
