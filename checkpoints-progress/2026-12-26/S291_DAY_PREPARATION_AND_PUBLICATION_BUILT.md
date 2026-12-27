# S291 (2026-12-26): day preparation and publication built

## Added
- `server/collection/cycle-package.mjs`: pure builder of the daily policy, signing policy, trust and
  pins for any staged cycle.
- `scripts/uv022-cycle-package.mjs`: reads the staged cycle and writes those values. Stores nothing.
- `scripts/uv022-day-publication.mjs`: prepares and publishes one due day.
- Relay wake lane `SOURCE_DAY` (off: `UV022_SOURCE_DAY_INTENT_DISABLED=1`) and two jobs in the manual
  workflow.
- 31 Cycle 2 day plans in `config/phase6b/cycle-02/`, byte-equal to what the package builds (tested).
- CI job `pg16-day-publication`. Release scripts now require five jobs, not four.
- Tests: package and day selection against the real Cycle 2 package.

## Changed
- Calendar signer fingerprint in the Cycle 2 settings: the owner's new key.
- Cycle 2 settings gained a `publication` block (provider versions, limits, lead times).

Nothing was removed.

## Checked
Offline: 1,464 Node tests and 290 producer tests pass locally (30 database tests need CI).

## Not done
- No production run. The package is not yet stored.
- Packet B preservation is not configured for Cycle 2 (S-1). Without it raw data expires and nothing
  derived is kept.
- T24 witness, recovery, alerts, full mock-provider rehearsal.
