# PR #990's broad Day8 release scope. Existing 20 core paths and the
# additional actual applicable workflows are retained. The historical
# endpoint-only duplicate is covered by the mandatory full offline suite
# and its own code triggers, not by an unrelated owner-transport trigger.
# Additional returned workflow paths are not automatic new local gates;
# GitHub-native required checks and exact independent review still apply.
[
  ".github/workflows/phase2g-yssy-p25-published-identity-readonly.yml",
  ".github/workflows/phase2g-yssy-p25-release-no-provider-ci.yml",
  ".github/workflows/phase2g-yssy-p25-release-postgres-ci.yml",
  ".github/workflows/phase3-gate4-owned-handoff-ci.yml",
  ".github/workflows/phase5-actual-source-native-flight-candidates-readonly-manual.yml",
  ".github/workflows/phase5-adsblol-signed-inbound-supplement-no-provider.yml",
  ".github/workflows/phase5-amendment-c-segmented-day-stage6-stage8-offline.yml",
  ".github/workflows/phase5-cd-github-bounded-pre-tick.yml",
  ".github/workflows/phase5-cd-github-one-queued-t24-witness-main-manual.yml",
  ".github/workflows/phase5-github-fids-source-release-guard-offline.yml",
  ".github/workflows/phase5-one-signed-future-post-v0083-main-manual.yml",
  ".github/workflows/phase5-public-frozen-private-flight-packet-leak-guard.yml",
  ".github/workflows/phase5-reviewed-replit-callback-only-build-no-provider.yml",
  ".github/workflows/phase5-source-login-and-manual-owner-disposable-pg16.yml",
  ".github/workflows/phase5-source-upcoming-queue-main-scheduled-readonly.yml",
  ".github/workflows/phase5-stage8-v0079-daily-prepare-proposals-offline.yml",
  ".github/workflows/phase5-stage9-v0079-db-prepare-offline.yml",
  ".github/workflows/phase5-v0080-github-runtime-prearm-real-pg16.yml",
  ".github/workflows/phase5-v0082-atomic-segmented-day-pg16-no-provider.yml",
  ".github/workflows/phase5-v0083-five-rest-category-atomic-pg16-no-provider.yml",
  ".github/workflows/phase5-v0088-real-queue-stage14-disposable-pg16.yml",
  ".github/workflows/phase5-v0089-guard-owner-disposable-pg16.yml",
  ".github/workflows/phase5-v0091-source-bound-registration-disposable-pg16.yml",
  ".github/workflows/phase5b-conditional-post-commission.yml",
  ".github/workflows/phase5b-conditional-t24-witness-pg16.yml",
  ".github/workflows/phase5b-phase7-role-successor.yml",
  ".github/workflows/phase5b-runtime-successor-compatibility.yml",
  ".github/workflows/phase5b-source-diagnostics-offline.yml",
  ".github/workflows/phase6-admission-diagnostics-offline.yml",
  ".github/workflows/phase6-autonomous-gh-controller-heartbeat-no-provider.yml",
  ".github/workflows/phase6-nonpaid-source-day-prepare-publish.yml",
  ".github/workflows/phase6-private-later-enrollment.yml",
  ".github/workflows/phase6-rolling-window-custody-disposable-pg16.yml",
  ".github/workflows/phase6-source-existing-p5-child-admission-offline-no-provider.yml",
  ".github/workflows/phase7-durable-derived-bundle-disposable-pg16.yml",
  ".github/workflows/phase7-inert-storage-disposable-pg16.yml",
  ".github/workflows/v39-phase0-offline.yml"
] as $required |
.workflow_runs as $runs |
(.total_count|type)=="number" and
($runs|type)=="array" and
.total_count==($runs|length) and .total_count<=100 and
all($runs[]; .head_sha==$h and .event=="pull_request" and (.path|type)=="string") and
all($required[]; . as $p |
  [$runs[] | select(.path==$p)] as $exact |
  ($exact|length)==1 and
  ($exact[0] | .status=="completed" and .conclusion=="success" and
   (.run_attempt|type)=="number" and .run_attempt>=1 and .run_attempt==(.run_attempt|floor))
)
