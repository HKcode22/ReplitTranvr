#!/usr/bin/env bash
# Offline worker-only regression. Never builds or publishes a callback.
set -Eeuo pipefail
set +x
BASE=24df876fc612c0e4fdfb6f69585ed90bcc56f9b8
BASE_982=697501b9443837018414082434cbe798ab835f92
BASE_POST=9426eda5f749e43b1e798b1c308f5c428f696882
BASE_P7=a02e3d6eddc378871f030848235746de160b71e5
BASE_985=f441a5e6cde2a6bf8d3ca4be6b5b3219aa1c04fe
BASE_986=86fac97f769c8fb3f4cc59ba0c0cca0c617b4269
BASE_987=b7ca27f81d85525a0f473b25859748b5b68ab854
WORKER_986_INPUTS=(
 server/lib/disruption/phase5ConditionalBoundSourceReview_v39.ts
 server/lib/disruption/phase5ConditionalPrePermitPreparation_v39.ts
 server/lib/disruption/phase5ConditionalPreQueuePacket_v39.ts
 server/lib/disruption/phase5ConditionalSignedSchedulePair_v39.ts
 server/lib/disruption/phase5V0083FuturePostOriginalDb_v39.ts
 server/lib/disruption/phase6ConditionalPostRequestBinding_v39.ts
 server/lib/disruption/phase6ConditionalPostSignedPublication_v39.ts
 server/lib/disruption/phase6ConditionalSchedulePolicyCompiler_v39.ts
 server/lib/disruption/phase6ConditionalScheduleProtectedRuntime_v39.ts
 server/lib/disruption/phase6ConditionalScheduleReceiptProducer_v39.ts
 server/lib/disruption/phase6ConditionalScheduleReceipts_v39.ts
 server/lib/disruption/phase6LaterT24EvidenceBatchReadOnly_v39.ts
 server/lib/disruption/phase6NativePostSignedPublication_v39.d.mts
 server/lib/disruption/phase6NativePostSignedPublication_v39.mjs
 server/lib/disruption/phase6PostNativePreCandidateReadOnce_v39.d.mts
 server/lib/disruption/phase6PrivateSourcePostPublisherOnce_v39.d.mts
 server/lib/disruption/phase7ConditionalScheduleSettlement_v39.ts
 server/lib/disruption/phase7DurableDerivedBundleCandidate_v39.ts
 server/lib/disruption/phase7ExactSourcePreProofProducer_v39.ts
 server/lib/disruption/phase7LocalPrivatePostHandoff_v39.ts
 server/lib/disruption/phase7PostPreservationBridge_v39.ts
 server/lib/disruption/phase7RetainedPreCoverage_v39.ts
 server/lib/disruption/phase7StoredPostRecoveryAdmission_v39.ts
)
WORKER_985_INPUTS=(server/lib/disruption/phase7PrePolicyCommission_v39.ts server/lib/disruption/phase6AutonomousGithubControllerHeartbeat_v39.mjs server/lib/disruption/phase6LaterT24EvidenceBatchReadOnly_v39.ts server/lib/disruption/phase7PostScopedGroup_v39.ts server/lib/disruption/phase5ProspectiveProviderScheduleRevisionPrimary_v39.ts server/lib/disruption/phase6ActualPostOutcomeObservability_v39.ts)
WORKER_P7_INPUTS=(
 server/lib/disruption/phase5V0083FuturePostOriginalDb_v39.ts
 server/lib/disruption/phase6LaterT24EvidenceBatchReadOnly_v39.ts
 server/lib/disruption/phase6PostNativePreCandidateReadOnce_v39.mjs
 server/lib/disruption/phase7PostScopedGroup_v39.ts
)
WORKER_POST_INPUTS=(
 server/lib/disruption/phase5ConditionalPostOutcomeMatcher_v39.ts
 server/lib/disruption/phase5ConditionalSignedSchedulePair_v39.ts
 server/lib/disruption/phase5ProspectiveProviderScheduleRevisionPrimary_v39.ts
 server/lib/disruption/phase5V0083FuturePostOriginalDb_v39.ts
 server/lib/disruption/phase6PostNativePreCandidateReadOnce_v39.mjs
)
WORKER_982_INPUTS=(
 server/lib/disruption/phase5ConditionalPostOutcomeMatcher_v39.ts
 server/lib/disruption/phase5ConditionalFidsServiceRecovery_v39.ts
 server/lib/disruption/phase5ConditionalBoundSourceReview_v39.ts
 server/lib/disruption/phase6LaterT24EvidenceBatchReadOnly_v39.ts
 server/lib/disruption/phase5ConditionalPrePermitPreparation_v39.ts
 server/lib/disruption/phase6StoredSourceNativeCandidateAudit_v39.mjs
)
PIN=c3c3050e12c4e327f9c82c35c95f856f3c1cbd20
WRAPPER=scripts/v39_phase5_callback_release_v5_reviewed_build_v39.sh
hold(){ echo PHASE5B_WORKER_ONLY_CALLBACK_SCOPE_HOLD >&2; exit 2; }
[[ "$#" == 2 && ( "$1" == "$BASE" || "$1" == "$BASE_982" || "$1" == "$BASE_POST" || "$1" == "$BASE_P7" || "$1" == "$BASE_985" || "$1" == "$BASE_986" || "$1" == "$BASE_987" ) && "$2" =~ ^[a-f0-9]{40}$ && "$(git rev-parse HEAD)" == "$2" ]] || hold
git merge-base --is-ancestor "$1" HEAD || hold
git merge-base --is-ancestor "$BASE" HEAD || hold
git merge-base --is-ancestor "$PIN" HEAD || hold
inputs=(client server shared package.json package-lock.json scripts/build.ts vite.config.ts tsconfig.json postcss.config.js tailwind.config.ts tailwind.config.js components.json drizzle.config.ts)
git diff --quiet "$BASE" HEAD -- .replit scripts/v39_phase5_reviewed_source_build_v39.sh 'scripts/v39_phase5_callback_release_*_reviewed_build_v39.sh' || hold
changed="$(git diff --name-only --no-renames "$BASE" HEAD -- "${inputs[@]}")" || hold
historical_inputs=(server/lib/disruption/phase5AmendmentEGateOutDelayLabel_v39.ts server/lib/disruption/phase5ConditionalPostOutcomeMatcher_v39.ts server/lib/disruption/phase5ConditionalPrePermitPreparation_v39.ts server/lib/disruption/phase5ConditionalSignedSchedulePair_v39.ts server/lib/disruption/phase5V0083FuturePostOriginalDb_v39.ts server/lib/disruption/phase6NativePostSignedPublication_v39.mjs server/lib/disruption/phase6PostNativePreCandidateReadOnce_v39.mjs server/lib/disruption/phase7LocalPrivatePreHandoff_v39.ts)
expected_inputs=("${historical_inputs[@]}")
if [[ "$1" == "$BASE_982" || "$1" == "$BASE_POST" || "$1" == "$BASE_P7" || "$1" == "$BASE_985" || "$1" == "$BASE_986" || "$1" == "$BASE_987" ]];then expected_inputs+=("${WORKER_982_INPUTS[@]}");fi
if [[ "$1" == "$BASE_POST" || "$1" == "$BASE_P7" || "$1" == "$BASE_985" || "$1" == "$BASE_986" || "$1" == "$BASE_987" ]];then expected_inputs+=("${WORKER_POST_INPUTS[@]}");fi
if [[ "$1" == "$BASE_P7" || "$1" == "$BASE_985" || "$1" == "$BASE_986" || "$1" == "$BASE_987" ]];then expected_inputs+=("${WORKER_P7_INPUTS[@]}");fi
if [[ "$1" == "$BASE_985" || "$1" == "$BASE_986" || "$1" == "$BASE_987" ]];then expected_inputs+=("${WORKER_985_INPUTS[@]}");fi
if [[ "$1" == "$BASE_986" || "$1" == "$BASE_987" ]];then expected_inputs+=("${WORKER_986_INPUTS[@]}");fi
expected="$(printf '%s\n' "${expected_inputs[@]}" | LC_ALL=C sort -u)"
[[ "$(printf '%s\n' "$changed" | LC_ALL=C sort)" == "$expected" ]] || hold
if [[ "$1" == "$BASE_982" ]];then
 # I140/T136 + I143/T139: require exactly the six reviewed scientific inputs
 # after #981 and their complete twelve-file union with historical #980 drift.
 # Refuse missing repairs, any additional input (including an old allowed
 # input changed again), or publication-wrapper changes. Legacy BASE keeps
 # its original complete eight-file requirement.
 changed_982="$(git diff --name-only --no-renames "$BASE_982" HEAD -- "${inputs[@]}")" || hold
 expected_982="$(printf '%s\n' "${WORKER_982_INPUTS[@]}" | LC_ALL=C sort)"
 [[ "$(printf '%s\n' "$changed_982" | LC_ALL=C sort)" == "$expected_982" ]] || hold
 git diff --quiet "$BASE_982" HEAD -- .replit scripts/v39_phase5_reviewed_source_build_v39.sh 'scripts/v39_phase5_callback_release_*_reviewed_build_v39.sh' || hold
fi
if [[ "$1" == "$BASE_POST" ]];then
 changed_post="$(git diff --name-only --no-renames "$BASE_POST" HEAD -- "${inputs[@]}")" || hold
 expected_post="$(printf '%s\n' "${WORKER_POST_INPUTS[@]}" | LC_ALL=C sort)"
 [[ "$(printf '%s\n' "$changed_post" | LC_ALL=C sort)" == "$expected_post" ]] || hold
 git diff --quiet "$BASE_POST" HEAD -- .replit scripts/v39_phase5_reviewed_source_build_v39.sh 'scripts/v39_phase5_callback_release_*_reviewed_build_v39.sh' || hold
fi
if [[ "$1" == "$BASE_P7" ]];then
 changed_p7="$(git diff --name-only --no-renames "$BASE_P7" HEAD -- "${inputs[@]}")" || hold
 expected_p7="$(printf '%s\n' "${WORKER_P7_INPUTS[@]}" | LC_ALL=C sort)"
 [[ "$(printf '%s\n' "$changed_p7" | LC_ALL=C sort)" == "$expected_p7" ]] || hold
 git diff --quiet "$BASE_P7" HEAD -- .replit scripts/v39_phase5_reviewed_source_build_v39.sh 'scripts/v39_phase5_callback_release_*_reviewed_build_v39.sh' || hold
fi
if [[ "$1" == "$BASE_985" ]];then
 changed_985="$(git diff --name-only --no-renames "$BASE_985" HEAD -- "${inputs[@]}")" || hold
 expected_985="$(printf '%s\n' "${WORKER_985_INPUTS[@]}" | LC_ALL=C sort)"
 [[ "$(printf '%s\n' "$changed_985" | LC_ALL=C sort)" == "$expected_985" ]] || hold
 git diff --quiet "$BASE_985" HEAD -- .replit scripts/v39_phase5_reviewed_source_build_v39.sh 'scripts/v39_phase5_callback_release_*_reviewed_build_v39.sh' || hold
fi
if [[ "$1" == "$BASE_986" || "$1" == "$BASE_987" ]];then
 changed_986="$(git diff --name-only --no-renames "$BASE_986" HEAD -- "${inputs[@]}")" || hold
 expected_986="$(printf '%s\n' "${WORKER_986_INPUTS[@]}" | LC_ALL=C sort)"
 [[ "$(printf '%s\n' "$changed_986" | LC_ALL=C sort)" == "$expected_986" ]] || hold
 git diff --quiet "$BASE_986" HEAD -- .replit scripts/v39_phase5_reviewed_source_build_v39.sh 'scripts/v39_phase5_callback_release_*_reviewed_build_v39.sh' || hold
fi
# Owner-helper-only successor: exact deployed #986 runtime must not change.
if [[ "$1" == "$BASE_987" ]];then
 git diff --quiet "$BASE_987" HEAD -- "${inputs[@]}" .replit scripts/v39_phase5_reviewed_source_build_v39.sh 'scripts/v39_phase5_callback_release_*_reviewed_build_v39.sh' || hold
fi
git diff --quiet HEAD -- "${inputs[@]}" .replit "$WRAPPER" || hold
git diff --cached --quiet -- "${inputs[@]}" .replit "$WRAPPER" || hold
[[ -z "$(git ls-files --others --exclude-standard -- "${inputs[@]}" .replit "$WRAPPER")" ]] || hold
if git diff --quiet "$PIN" HEAD -- "${inputs[@]}";then hold;else [[ "$?" == 1 ]] || hold;fi
[[ -z "${V39_BUILD_GIT_HEAD:-}" ]] || hold
set +e
receipt="$(bash "$WRAPPER" --verify-only 2>&1)"
rc=$?
set -e
[[ "$rc" == 2 && "$receipt" == PHASE5_CALLBACK_REVIEWED_SOURCE_BUILD_HOLD ]] || hold
printf '%s\n' PHASE5B_WORKER_ONLY_CALLBACK_PUBLICATION_REFUSED_AS_REQUIRED
