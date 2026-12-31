# Checkpoint 327 (2026-12-31 UTC): 24-hour records switched on for Cycle 2

By the owner's instruction to have them before 2027-01-02.

## Changed
- `t24Records.enabled` on; `T-24h` no longer paused; the witness step adopted.
- The release-safety rule no longer counts 24-hour requests: no 24-hour record waits for an outcome.
- About 8,200 of 60,000 monthly units in the first full month.

## Found
The witness table's own check reads `flight_population`, `phase5_fids_allowed_query_v39` and
`phase5_fids_physical_attempt_v39` as the witness login. The login's reviewed rights list four tables and
none of these three. In a run with only the reviewed rights, the record was saved and the witness refused
(run 52878723542). Whether production already grants them is not yet checked.

## Still open
1. Owner: check and, if missing, grant those three read rights (by 2026-12-31 15:45 Pacific).
2. Owner: apply V0132 (by 2027-01-01 10:00 Pacific).
3. Store the new cycle package and confirm the enrollment and record jobs report 24-hour configured.
