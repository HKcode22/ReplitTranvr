#!/usr/bin/env bash
# Verify the narrowly scoped #987 source-identity candidate. Never publishes.
set -Eeuo pipefail
set +x

BASE=b7ca27f81d85525a0f473b25859748b5b68ab854
SUCCESSOR_BASE=3fa7ace6ceed8711edf2becb3f4506d1dad684e4
POST_VALIDATION_BASE=d01dfe5e28e45a0bc44467d438007b9eff112759
POST_VALIDATION_INPUTS=(server/lib/disruption/phase6AutonomousGithubControllerHeartbeat_v39.mjs server/lib/disruption/phase7DurableDerivedBundleCandidate_v39.ts server/lib/disruption/phase7CommittedPostRecovery_v39.ts server/lib/disruption/phase5SourceUpcomingDueQueueReadonly_v39.ts server/lib/disruption/phase7CanonicalFieldParity_v39.ts server/lib/disruption/phase6RollingRestSettlementReadback_v39.mjs)
# The exact third input is the F029 timestamp-map hardening; the candidate
# still builds at its full SHA and cannot publish the Replit callback binary.
EXPECTED=(scripts/build.ts scripts/v39_build_source_identity_v39.ts server/lib/disruption/timestampTaxonomy_v3.ts)
INPUTS=(client server shared package.json package-lock.json scripts/build.ts scripts/v39_build_source_identity_v39.ts vite.config.ts tsconfig.json postcss.config.js tailwind.config.ts tailwind.config.js components.json drizzle.config.ts)
hold(){ echo 'PHASE5B_BUILD_IDENTITY_CANDIDATE_HOLD' >&2; exit 2; }

# V6 separates a source-equivalent publication candidate from an ordinary
# offline source successor. A same-repository exact-head build must not need
# another historical PR/base allowlist entry, and must NEVER publish.
if [[ "${1:-}" == --offline-v6-successor ]];then
 [[ "$#" == 4 && "$2" =~ ^[a-f0-9]{40}$ && "$3" =~ ^[a-f0-9]{40}$ && "$4" =~ ^[a-f0-9]{40}$ ]] || hold
 base="$2"; head="$3"; pin="$4"
 [[ "$(git rev-parse HEAD)" == "$head" && -z "${V39_BUILD_GIT_HEAD:-}" ]] || hold
 git merge-base --is-ancestor "$base" HEAD || hold
 git merge-base --is-ancestor "$pin" HEAD || hold
 git cat-file -e "$pin^{commit}" || hold
 V6_INPUTS=(client server shared scripts package.json package-lock.json vite.config.ts tsconfig.json postcss.config.js tailwind.config.ts tailwind.config.js components.json drizzle.config.ts)
 PUBLICATION_INPUTS=(.replit scripts/v39_phase5_reviewed_source_build_v39.sh 'scripts/v39_phase5_callback_release_*_reviewed_build_v39.sh')
 [[ "$(grep -Fxc "build = [\"bash\", \"scripts/v39_phase5_callback_release_v6_reviewed_build_v39.sh\", \"$pin\"]" .replit)" == 1 ]] || hold
 git diff --quiet "$base" HEAD -- "${PUBLICATION_INPUTS[@]}" || hold
 CLEAN_INPUTS=("${V6_INPUTS[@]}" "${PUBLICATION_INPUTS[@]}")
 git diff --quiet HEAD -- "${CLEAN_INPUTS[@]}" || hold
 git diff --cached --quiet HEAD -- "${CLEAN_INPUTS[@]}" || hold
 untracked="$(git ls-files --others --directory --no-empty-directory -- "${CLEAN_INPUTS[@]}")" || hold
 [[ -z "$untracked" ]] || hold
 # Only real source drift qualifies; an unreadable comparison is not drift.
 if git diff --quiet "$pin" HEAD -- "${V6_INPUTS[@]}";then hold;else [[ "$?" == 1 ]] || hold;fi
 echo 'PHASE5B_BUILD_IDENTITY_CANDIDATE_VERIFIED_NO_PUBLICATION'
 exit 0
fi

[[ "$#" == 2 && ( "$1" == "$BASE" || "$1" == "$SUCCESSOR_BASE" || "$1" == "$POST_VALIDATION_BASE" ) && "$2" =~ ^[a-f0-9]{40}$ ]] || hold
[[ "$(git rev-parse HEAD)" == "$2" ]] || hold
git merge-base --is-ancestor "$BASE" HEAD || hold
if [[ "$1" == "$SUCCESSOR_BASE" ]];then
 git merge-base --is-ancestor "$SUCCESSOR_BASE" HEAD || hold
 # No new build-input or reviewed-wrapper drift is allowed on #989.
 git diff --quiet "$SUCCESSOR_BASE" HEAD -- "${INPUTS[@]}" .replit scripts/v39_phase5_reviewed_source_build_v39.sh 'scripts/v39_phase5_callback_release_*_reviewed_build_v39.sh' || hold
fi
# Exact heartbeat, durable-bundle, committed-POST, SOURCE queue and parity inputs only.
# Full server build, never callback publication.
if [[ "$1" == "$POST_VALIDATION_BASE" ]];then
 git merge-base --is-ancestor "$POST_VALIDATION_BASE" HEAD || hold
 changed_post="$(git diff --name-only --no-renames "$POST_VALIDATION_BASE" HEAD -- "${INPUTS[@]}")" || hold
 expected_post="$(printf '%s\n' "${POST_VALIDATION_INPUTS[@]}" | LC_ALL=C sort)"
 [[ "$(printf '%s\n' "$changed_post" | LC_ALL=C sort)" == "$expected_post" ]] || hold
 # The new input census excludes the publication wrappers by design.
 # Independently compare their bytes against the exact immediate base.
 git diff --quiet "$POST_VALIDATION_BASE" HEAD -- .replit scripts/v39_phase5_reviewed_source_build_v39.sh 'scripts/v39_phase5_callback_release_*_reviewed_build_v39.sh' || hold
 EXPECTED+=("${POST_VALIDATION_INPUTS[@]}")
fi

changed="$(git diff --name-only --no-renames "$BASE" HEAD -- "${INPUTS[@]}")" || hold
expected="$(printf '%s\n' "${EXPECTED[@]}" | LC_ALL=C sort)"
[[ "$(printf '%s\n' "$changed" | LC_ALL=C sort)" == "$expected" ]] || hold

# Preserve the existing published callback builder and Replit configuration.
git diff --quiet "$BASE" HEAD -- .replit scripts/v39_phase5_reviewed_source_build_v39.sh 'scripts/v39_phase5_callback_release_*_reviewed_build_v39.sh' || hold
CLEAN_INPUTS=("${INPUTS[@]}" .replit scripts/v39_phase5_reviewed_source_build_v39.sh 'scripts/v39_phase5_callback_release_*_reviewed_build_v39.sh')
# Compare the actual checkout as well as the committed publication bytes.
# A failed untracked census is not an empty census.
git diff --quiet HEAD -- "${CLEAN_INPUTS[@]}" || hold
git diff --cached --quiet HEAD -- "${CLEAN_INPUTS[@]}" || hold
untracked="$(git ls-files --others --directory --no-empty-directory -- "${CLEAN_INPUTS[@]}")" || hold
[[ -z "$untracked" ]] || hold
[[ -z "${V39_BUILD_GIT_HEAD:-}" ]] || hold

echo 'PHASE5B_BUILD_IDENTITY_CANDIDATE_VERIFIED_NO_PUBLICATION'
