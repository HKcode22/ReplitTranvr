# Phase 6B: where AeroDataBox data is stored (owner read-only)
 
The ordinary collection worker writes to the existing Neon PostgreSQL database `neondb`, principally the `clean` schema (not `public`). Provider originals are rights/expiry bounded, and historical binding metadata is not a substitute for retained provider bytes or independently preserved scientific rows.

| Table | Purpose |
| --- | --- |
| clean.fids_query_response | Original FIDS response / raw_payload / raw_expired_at_utc |
| clean.flight_population | Normalized observations; provider_content_expired_at_utc |
| clean.phase5_fids_original_binding_v39 | Historical original acquisition binding and member count |
| clean.flight_snapshots | Scientific PRE snapshots; prediction_state, created_at and prediction_cutoff_utc |
| phase6_private.frozen_native_packet_v39 | Restricted signed packets |
| phase6_private.signed_run_day_index_revision_v39 | Signed day indexes |
| phase6_private.signed_run_day_epoch_claim_v39 | Content-free durable no-replay claims |
| phase7_private.pre_source_link_v39 | Bounded source-to-fragment custody |
| phase7_private.pre_fragment_v39 | Independently retained PRE fragments |
| phase7_private.derived_release_bundle_v39 | Derived release bundles |

Use Neon SQL Editor in the same production branch, with existing owner access; never paste secrets or flight payloads into GitHub. Example aggregate, read-only:

```sql
BEGIN TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY;
SET LOCAL statement_timeout = '25s';
SELECT current_database(), current_user, transaction_timestamp();
SELECT count(*) AS response_rows,
       count(*) FILTER (WHERE raw_payload IS NOT NULL AND raw_expired_at_utc IS NULL) AS retained_raw_responses
FROM clean.fids_query_response;
SELECT count(*) AS normalized_observations,
       count(*) FILTER (WHERE provider_content_expired_at_utc IS NULL) AS not_marked_expired
FROM clean.flight_population;
SELECT horizon, count(*) AS pre_rows,
       count(*) FILTER (WHERE created_at <= prediction_cutoff_utc) AS cutoff_safe_pre
FROM clean.flight_snapshots WHERE prediction_state='PRE_DEPARTURE' GROUP BY horizon ORDER BY horizon;
SELECT count(*) FILTER (WHERE research_expiry_utc > transaction_timestamp()) AS live_fragments
FROM phase7_private.pre_fragment_v39;
SELECT count(*) FILTER (WHERE research_expiry_utc > transaction_timestamp()) AS live_bundles
FROM phase7_private.derived_release_bundle_v39;
ROLLBACK;
```

These are global table counts, not active-study-only or distinct flight counts. For exact active-manifest lineage use the existing owner custody readback (blob 1f19abaad0195b08e10c5f30e3a25b9f27cd84e7). No provider calls, rights changes, replay, backfill or production mutation.
