# Permanent owner daily read-only audit

Owner requested a reusable shell command December 9, 2026. Run from the existing Replit workspace with authenticated `gh`, local `pg` dependency and existing DATABASE_URL. No Replit publication, app changes, provider request, database write, route change, secret write or new gate. Resolve current app and relay main dynamically, use reviewed immutable read-only blobs (hash verified), never execute arbitrary latest-main code. ACTIVE_BOTH is explicit expected normal posture; mismatch is reported, never repaired by this command. Database audit starts a read-only repeatable-read PostgreSQL transaction, verifies expected database/owner/TLS, uses bounded statement timeouts, prints only aggregate metadata. Preserve authentic dates; no raw payloads/credentials. The new rolling-five-day extension reports every calendar cohort/horizon including unprepared scopes, due SOURCE by Pacific dispatch date over the union of the last 120 hours and five local dates, exhaustive original storage buckets, task custody including unknown-write/snapshot screens, unexpired research groups and horizons by split/cohort, expired temporary mappings and stored release targets separated by physical/conditional/censoring. No unprepared denominator, expired mapping, label or model acceptance is invented. The extended census requires one currently enabled nonrevoked manifest, uses existing schema and original 31-day signed scope for baseline sections, and may fail on a future schema/cycle transition. Do not force it or reuse it to assert cross-cycle/independent certification. The expanded schedule groups every prepared block for the active manifest and lists all next 48h windows (including already reserved) with California times; preparation is not actual admission. Historical metadata counts and overlapping recent windows are not unique flights or billing. Exact live Packet B screen follows existing strict live-source metadata checks; not independent acceptance, not an assertion of no other valid conditional/expired-derived data. POST marker inventory is not an actual qualified label or full settlement audit. Global fragments are not automatically active-study linked; no reconstruction of expired mappings. The previous extended SQL completed successfully in the owner 2026-12-10 03:08:26Z census. New five-day SQL awaits actual owner execution. First fallback is the exact previous extended census, then the original known-good census. If it fails, retain the stage/code and seek targeted repair, never change schema or run a provider to make an audit green.

```bash
(
set -Eeuo pipefail
set +x
umask 077
R=HKcode22/ReplitTranvr
L=HKcode22/TravnrClockRelay
D="$(mktemp -d)"
trap 'rm -rf "$D"' EXIT
gh_clean() (
  unset DATABASE_URL DATABASE_RUNTIME_URL V39_DATABASE_RUNTIME_URL
  unset AERODATABOX_API_KEY RAPIDAPI_KEY AERODATABOX_WEBHOOK_SECRET
  command gh "$@"
)
test "$(gh_clean api user --jq .login)" = HKcode22
M="$(gh_clean api "repos/$R/git/ref/heads/main" --jq .object.sha)"
RM="$(gh_clean api "repos/$L/git/ref/heads/main" --jq .object.sha)"
blob() {
  gh_clean api "repos/$R/git/blobs/$1" --jq .content | base64 --decode > "$2"
  test "$(git hash-object "$2")" = "$1"
}
blob ac306bd0e3fd8c78ffa904c46efcb7039173ce0d "$D/pins.sh"
blob cc6d6c6a20efebeb904d61433a8fba8c3406f788 "$D/audit.cjs"
blob 837a9ba00723d3145362a48ec16d0d7c02de1cb3 "$D/previous.cjs"
blob 2f71ecde66472205f2894b140fead5ba847c6fb7 "$D/fallback.cjs"
bash -n "$D/pins.sh"
node --check "$D/audit.cjs"
node --check "$D/previous.cjs"
node --check "$D/fallback.cjs"
echo "=== EXACT CURRENT PRODUCTION PINS ==="
if (
  unset DATABASE_URL DATABASE_RUNTIME_URL V39_DATABASE_RUNTIME_URL
  unset AERODATABOX_API_KEY RAPIDAPI_KEY AERODATABOX_WEBHOOK_SECRET
  bash "$D/pins.sh" "$M" "$RM" ACTIVE_BOTH
); then
  echo ACTIVE_PRODUCTION_READBACK_VERIFIED
else
  echo ACTIVE_PRODUCTION_READBACK_NEEDS_ATTENTION
fi
echo "=== CURRENT STUDY DATA AND SCHEDULE ==="
unset AERODATABOX_API_KEY RAPIDAPI_KEY AERODATABOX_WEBHOOK_SECRET
if ! node "$D/audit.cjs"; then
  echo EXTENDED_AUDIT_HOLD_USING_PREVIOUS_READONLY_CENSUS
  if ! node "$D/previous.cjs"; then
    echo PRIOR_EXTENDED_AUDIT_HOLD_USING_BASELINE
    node "$D/fallback.cjs"
  fi
fi
)
```

Run as needed; no manual daily action is required to execute collection. Preserve aggregate audit output and UTC checkpoint in your journal, not database URLs or private payloads. For actual CI refer to #1067 / current SHA and the [release register](../TIERS/REPAIR_RELEASE_REGISTER.md). If the study/rights/schema changes, update the audited blob deliberately with tests rather than following an unreviewed mutable script.


## Live schema, role and feature-level coverage
The owner c08 production readback at 2026-12-10T03:57:20.971Z completed all added SQL sections. For all accessible live table/column metadata, actual role/membership/grants, canonical 16 operational PRE features, active Packet B field dictionary, per-field coverage, historical/label inventory and timestamps, use the [owner database and Phase 7B data guide](OWNER_DATABASE_AND_PHASE7B_DATA_GUIDE.md) and its independently read-only companion. It does not replace the rolling audit or infer independent scientific parity. New companion SQL not yet production executed.


## Release-window attribution (UV021)
Optional `P6_OWNER_RELEASE_OBSERVATION_START_UTC` accepts an explicit canonical UTC timestamp at or before the audit transaction clock. The extra read-only report separates wholly historical, boundary-crossing, elapsed post-boundary, open post-boundary and future prepared windows. Only elapsed post-boundary opportunities contribute to its elapsed-unreserved count. The owner must reconcile the actual executable and authorization interval using workflow receipts; this time boundary is not proof of execution, signed admission, billing, or scientific outcome eligibility. Without a supplied boundary the existing audit behaves as before. Do not treat a PRE fragment as a completed outcome bundle or attribute global historical bundle/fragment totals to a newly installed release. For the UV020 merge baseline (2026-12-14T03:55:20.000Z), the 05:00:05.452Z owner census had 2,368 historical prepared windows and 256 future prepared opportunities, none due after the boundary; the next planned SOURCE block begins December 14 at 05:45 PST. This is schedule exposure only. No scientific improvement or failure is established until matching actual run/code, admission, acquisition, PRE and matured outcome evidence are available.


### UV020 comparison after December 14 actual collection
Use the exact reviewed release-window audit companion and original baseline 2026-12-14T03:55:20.000Z. Audit file at b4508fa06cfb8264910e29651666a1d238fba63b has Git blob 780e94988d5de70eea80347a4fd83b49ee3ab2ed and supports P6_OWNER_RELEASE_OBSERVATION_START_UTC. Hash-verify before executing with the existing read-only owner connection and provider keys unset. Use the existing exact-main paid-child audit to distinguish 204/5xx/auth/rate limit/internal admission and persistence; bounded log sample is not an exhaustive scientific denominator. Compare by horizon and actual eligibility, distinguish future/unmatured POST from failure. Do not infer same-run science from a green job or cumulative historical totals.
