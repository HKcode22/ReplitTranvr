#!/usr/bin/env bash
# Recovery transport for already-tested PR 991. No change to the admission policy.
# Only continue if actual policy, original custody, remote authority and local
# paid intents are absent. Never replay a partially attempted commission.
set -Eeuo pipefail
set +x
umask 077
R=HKcode22/ReplitTranvr
H=5cb08049526732c3ba93f2ab9a2db347858cbfa9
M=3984639013b4672e0fa4690c8e5b0eb78f91a453
A=23db3944093abf8f5bcb69a74cfb47a3b5cdad20
N=991
stage=PRECHECK
hold(){ printf 'HOLD_DAY8_PAID_RECOVERY stage=%s reason=%s; no automatic replay\n' "$stage" "$1" >&2; exit 2; }
trap 'rc=$?; printf "HOLD_DAY8_PAID_RECOVERY stage=%s line=%s exit=%s; inspect before any retry\n" "$stage" "$LINENO" "$rc" >&2; exit "$rc"' ERR
step(){ stage="$1"; printf 'DAY8_PAID_RECOVERY stage=%s\n' "$stage"; }
[[ "$#" == 0 || ( "$#" == 1 && "$1" == --inspect-only ) ]] || hold EXACT_SCOPE
inspect_only=0
if [[ "$#" == 1 ]];then inspect_only=1;fi
printf 'DAY8_PAID_RECOVERY_BEGIN exactAmendment=%s\n' "$A"
for c in gh jq node git base64 date tee tail;do command -v "$c" >/dev/null || hold "MISSING_$c";done
[[ "$(gh api user --jq .login)" == HKcode22 ]] || hold OWNER_IDENTITY
step EXACT_WORKSPACE
[[ "$(git rev-parse HEAD)" == "$M" ]] || hold WORKSPACE_HEAD_DRIFT
[[ -z "$(git status --porcelain)" ]] || hold LOCAL_CHANGES_PRESERVED
[[ -f package.json && -d node_modules ]] || hold EXISTING_WORKSPACE
[[ "$(gh api "repos/$R/git/ref/heads/main" --jq .object.sha)" == "$M" ]] || hold MAIN_DRIFT
[[ "$(gh api "repos/$R/pulls/$N" --jq .head.sha)" == "$A" ]] || hold AMENDMENT_DRIFT
# No gh run watch: read exact final result without its CLI exit-status ambiguity.
step CI_READBACK
for run in 46625355689 46625355698;do
 gh api "repos/$R/actions/runs/$run" | jq -e --arg h "$A" '.head_sha==$h and .event=="pull_request" and .status=="completed" and .conclusion=="success"' >/dev/null || hold APPLICABLE_CI_NOT_SUCCESS
done
step EXACT_HELPER_TRANSPORT
scratch="$(mktemp -d)"
trap 'rm -rf -- "$scratch"' EXIT
D="$(cd "$scratch" && pwd -P)"
fetch_blob(){
 local sha="$1" name="$2"
 gh api "repos/$R/git/blobs/$sha" --jq .content | base64 --decode > "$D/$name"
 [[ "$(git hash-object "$D/$name")" == "$sha" ]] || hold "BLOB_DRIFT_$name"
}
fetch_blob ad3dae22ffd3345d2d4966268e8962427887070b stack.mjs
fetch_blob 3ee5830338e6e121befdb6d324e9c61311dc28ea pins.sh
fetch_blob 4a29c7bb9ae3286d86fb7101ddbbf3a7b32b54a0 pause.sh
fetch_blob 7a399471a8322cccb2482d79464869eee084bb7b prewindow-fence.mjs
fetch_blob 9e4e121c9aa718e1869d1cf6cee4245e749220cd completion.mjs
fetch_blob 5fa7aa3473a816e92c7cfd8d5473c1b3eb967037 conditional-owner.mjs
node --check "$D/stack.mjs"
step LIVE_POLICY_READBACK
node "$D/stack.mjs" INSPECT_OWNER_APPROVED_DAY8_POLICY_READONLY "$H" "$M" "$A" "$N" | tee "$D/policy.json"
jq -e '.schema=="v39.phase5b.day8-hosted-policy-readback.v1" and .providerCalls==0 and .policyRowsWritten==0 and .phase6PaidGo==false and .releaseAuthority=="OWNER_APPROVED_BOUNDED_PAID" and .independentApproval==false' "$D/policy.json" >/dev/null || hold POLICY_RECEIPT_MISSING
step LIVE_REMOTE_AUTHORITY_READBACK
remote_clear(){
 local endpoint="$1"
 gh api --paginate --slurp "$endpoint?per_page=100" > "$D/inventory.json"
 # Validate a complete unique census; print ONLY the names of the five keys.
 jq -e '
  type=="array" and length>0 and length<=100 and
  (.[0].total_count as $n |
   ($n|type)=="number" and $n>=0 and $n<=100 and $n==($n|floor) and
   all(.[]; .total_count==$n and (.variables|type)=="array") and
   ([.[].variables[]]|length)==$n and
   all(.[].variables[]; (.name|type)=="string" and (.value|type)=="string") and
   ([.[].variables[].name]|unique|length)==$n)
 ' "$D/inventory.json" >/dev/null || hold VARIABLE_CENSUS_INCOMPLETE
 jq -c '[.[].variables[].name | select(.=="P6_PHASE5B_DAY8_HOSTED_PREPARE_MAIN_SHA" or .=="P6_PHASE5B_DAY8_HOSTED_PILOT_MAIN_SHA" or .=="P6_PHASE5B_DAY8_HOSTED_PILOT_REVIEW_SHA256" or .=="P6_PHASE5B_DAY8_HOSTED_PILOT_ENABLED" or .=="P6_PHASE5B_DAY8_SUCCESSOR_FENCED_OWNER_CLAIM")]' "$D/inventory.json"
}
repoKeys="$(remote_clear "repos/$R/actions/variables")"
envKeys="$(remote_clear "repos/$R/environments/phase6-protected-runtime/variables")"
printf 'HOSTED_AUTHORITY_REPOSITORY_KEYS=%s\nHOSTED_AUTHORITY_ENVIRONMENT_KEYS=%s\n' "$repoKeys" "$envKeys"
step LOCAL_PAID_INTENT_READBACK
C="$PWD/.private/phase5b-day8-migration-stack"
local_clear(){
 local f n=0
 [[ ! -L "$PWD/.private" && ! -L "$C" ]] || hold LOCAL_CUSTODY_SYMLINK
 if [[ -e "$C" ]];then
  [[ -d "$C" ]] || hold LOCAL_CUSTODY_TYPE
  shopt -s nullglob dotglob
  for f in "$C"/*;do
   # Previous completed V0117-V0120 installation intent is not paid authority.
   if [[ "$f" == "$C/intent-$M.json" && -f "$f" && ! -L "$f" ]];then continue;fi
   n=$((n+1))
  done
 fi
 printf '%s\n' "$n"
}
intents="$(local_clear)"
printf 'PRIOR_PAID_OR_UNKNOWN_LOCAL_ENTRIES=%s\n' "$intents"
if [[ "$inspect_only" == 1 ]];then
 printf 'DAY8_OWNER_READBACK_COMPLETE_NO_MUTATION\n'
 exit 0
fi
# An actual typed-but-empty upgraded catalog or a local attempted policy intent
# is NOT a fresh launch. Both require separate recovery, not replay.
jq -e '.status=="POLICY_ABSENT_READBACK_ONLY" and .exactPolicy==false and .authorityMigrationCommitted==false and .custodyRows==0 and .settlementRows==0 and .unresolvedStops==0' "$D/policy.json" >/dev/null || hold PRIOR_POLICY_CUSTODY_OR_STOP
[[ "$repoKeys" == '[]' && "$envKeys" == '[]' && "$intents" == 0 ]] || hold PRIOR_AUTHORITY_OR_INTENT_NO_REPLAY
step ORIGINAL_PREWINDOW
now="$(date -u +%s)"
[[ "$now" -ge 1796077500 && "$now" -lt 1796140200 ]] || hold ORIGINAL_PREWINDOW_CLOSED
[[ "$(git rev-parse HEAD)" == "$M" && -z "$(git status --porcelain)" ]] || hold WORKSPACE_DRIFT
[[ "$(local_clear)" == 0 ]] || hold PRIOR_INTENT_NO_REPLAY
[[ "$(gh api "repos/$R/git/ref/heads/main" --jq .object.sha)" == "$M" ]] || hold MAIN_DRIFT
step COMMISSION_AND_ARM
# Actual tested program independently rechecks every authority, catalog, time,
# STOP, original custody, receiver, budget and claim condition before mutation.
node "$D/stack.mjs" COMMISSION_AND_ARM_OWNER_APPROVED_DAY8_ONCE "$H" "$M" "$A" "$N" | tee "$D/result.log"
tail -n 1 "$D/result.log" | jq -e --arg h "$M" '.status=="BOUNDED_HOSTED_DAY8_COMMISSIONED_NOT_COLLECTION_PROOF" and .head==$h and .releaseAuthority=="OWNER_APPROVED_BOUNDED_PAID" and .independentApproval==false and .claimVerified==true and .ordinaryPhase6Paused==true and .providerCalls==0 and .phase6PaidGo==false' >/dev/null || hold FINAL_RECEIPT_MISSING_NO_REPLAY
printf 'DAY8_OWNER_PAID_COMMISSION_AND_ARM_CONFIRMED_NOT_SCIENTIFIC_ACCEPTANCE\n'
