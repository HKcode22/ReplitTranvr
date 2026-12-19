# Phase 6B owner database and Phase 7B data guide
**December 9, 2026 Pacific / December 10 UTC.** Owner navigation and reporting companion, not a schema migration, policy approval, new provider scope, or model acceptance. Actual production at the owner 03:57:20.971Z audit: UV001 main 315693d7, relay e22cd1bc, active both. UV002 c08 exact 31a74cd8 11/11 workflow CI passed; production adoption separate. Do not confuse installed schema, repository candidate DDL, and current data.

## 1. Where to start (save these in Notion)
- [Existing database atlas (historical schema, table names, columns, joins)](https://github.com/HKcode22/ReplitTranvr/blob/7c17d960b1188ae5ef48dc0cb3021007d9402016/data-collection/phase5/PHASE5_DATABASE_ATLAS_SQL_TABLES_AND_RELATIONSHIPS_20261108.md)
- [SQL join lab (step-by-step examples)](https://github.com/HKcode22/ReplitTranvr/blob/7c17d960b1188ae5ef48dc0cb3021007d9402016/data-collection/phase5/PHASE5_SQL_JOIN_DATABASE_LAB_FOR_READERS_20261108.md)
- [Phase 5 field guide (implementation file-by-file)](https://github.com/HKcode22/ReplitTranvr/blob/7c17d960b1188ae5ef48dc0cb3021007d9402016/data-collection/phase5/PHASE5_ENGINEERING_FIELD_GUIDE_FILE_BY_FILE_20261107.md)
- [Phase 6B governing direction](../PHASE_6B.md)
- [Phase 7B governing training/model lifecycle](../PHASE_7B.md)
- [Current execution contract](../V3.9_CURRENT_EXECUTION.md)
- [Original scientific plan](../V3.9_F8_FULL_PLAN.md)
- [Exact 16-field parity inventory](FIELD_PARITY_AUDIT_NO_GO.md)
- [Operational field preservation correction](https://github.com/HKcode22/ReplitTranvr/blob/7c17d960b1188ae5ef48dc0cb3021007d9402016/data-collection/phase5/2026-11-19_PHASE6_FIELD_PRESERVATION_AND_ACCOUNT_EVIDENCE_CORRECTION.md)
- [Packet A/B retention boundary](../PACKET_B_DERIVED_RELEASE.md)
- [Draft model release profile](../PACKET_A_SOURCE_CUSTODY_DESIGN.md)
- [Continuous physical T6 target](https://github.com/HKcode22/ReplitTranvr/blob/7c17d960b1188ae5ef48dc0cb3021007d9402016/data-collection/phase5/2026-11-19_PHASE7_CONTINUOUS_T6_TARGET_CLEAN_CURRENT_MAIN_DRAFT.md)
- [Tail-chain and BTS historical work](https://github.com/HKcode22/ReplitTranvr/blob/7c17d960b1188ae5ef48dc0cb3021007d9402016/data-collection/phase5/2026-11-12_BTS_AUG2026_HISTORICAL_MONTH_AND_ASOF_TAIL_CHAIN_REUSE.md)
- [NOAA TAF as-of contract](https://github.com/HKcode22/ReplitTranvr/blob/7c17d960b1188ae5ef48dc0cb3021007d9402016/data-collection/phase5/2026-11-12_NOAA_TAF_FORECAST_CONTRACT_ASOF_FEATURE_CHECKPOINT.md)
- [ADSB opt-in historical feature path](https://github.com/HKcode22/ReplitTranvr/blob/7c17d960b1188ae5ef48dc0cb3021007d9402016/data-collection/phase5/2026-11-12_ADSB_INBOUND_TAIL_REVIEWED_PRE_SIGNED_SUPPLEMENT_FEATURE_PATH.md)
- [Canonical PRE feature code](https://github.com/HKcode22/ReplitTranvr/blob/7c17d960b1188ae5ef48dc0cb3021007d9402016/server/lib/disruption/phase5AmendmentEAsOfFeatureSelectionOffline_v39.ts)
- [Packet B field contract](https://github.com/HKcode22/ReplitTranvr/blob/7c17d960b1188ae5ef48dc0cb3021007d9402016/server/lib/disruption/phase6DerivedTrainingReleaseContract_v39.ts)
- [Packet B field parity checks](https://github.com/HKcode22/ReplitTranvr/blob/7c17d960b1188ae5ef48dc0cb3021007d9402016/server/lib/disruption/phase7CanonicalFieldParity_v39.ts)
- [Reviewed tail-chain code](https://github.com/HKcode22/ReplitTranvr/blob/7c17d960b1188ae5ef48dc0cb3021007d9402016/server/lib/disruption/phase5AmendmentETailChainAsOfCandidate_v39.ts)
- [Phase 7 restricted login implementation](https://github.com/HKcode22/ReplitTranvr/blob/7c17d960b1188ae5ef48dc0cb3021007d9402016/scripts/v39_phase7_preservation_logins_owner_v39.mjs)
- [PRE fragment and link DDL candidate source (do not install)](https://github.com/HKcode22/ReplitTranvr/blob/7c17d960b1188ae5ef48dc0cb3021007d9402016/data-collection/phase5/review-tools/p7_pre_fragment_storage_candidate_NOT_FOR_INSTALL.sql)
- [Derived bundle DDL candidate source (do not install)](https://github.com/HKcode22/ReplitTranvr/blob/7c17d960b1188ae5ef48dc0cb3021007d9402016/data-collection/phase5/review-tools/p7_derived_release_storage_candidate_NOT_FOR_INSTALL.sql)
- [Conditional schedule target migration (do not install)](https://github.com/HKcode22/ReplitTranvr/blob/7c17d960b1188ae5ef48dc0cb3021007d9402016/migrations/staged/V0116__phase7_conditional_schedule_settlement_v39.sql)
- [Rolling daily audit](OWNER_DAILY_READONLY_AUDIT.md)
The November atlas is useful, but its 76-table baseline is historical; the November 11 catalog observed 141 tables at that time. Neither is a current total. The live metadata companion below enumerates accessible non-system schemas, every table/view and all columns, plus research role/membership/grant metadata; it never prints credentials, customer rows or original provider payloads.

## 2. Database browser: step by step
1. In the existing Replit workspace open the database tool/SQL editor (or the existing Neon project console if Replit is not exposing the table browser). Select the existing PostgreSQL database `neondb`; do not create a database or republish. Confirm the same established connection; never paste DATABASE_URL in Notion/chat.
2. Expand `clean` (research operations), `phase6_private` (short-lived signed custody), and `phase7_private` (research fragments, temporary links and releases). `public` is the app/traveler schema, not the Phase 7 training dataset. Do not grant browser roles broad access or change rows to make counts appear.
3. Start with `phase7_private.pre_fragment_v39`, group by split/cohort/horizon and count distinct group_id. Then check `derived_release_bundle_v39` for actual labeled releases. Do not export packet bytes to Notion.
4. Check `clean.phase5_cd_pre_task_v39` by state, horizon, cutoff and updated_at_utc. Then `clean.flight_snapshots` for verified cutoff-safe PRE, and original binding for actual acquired response timestamps. These are operational observations, not durable training rows.
5. Check the calendar, allowed query and attempt/original ledgers for missed windows. Use the existing daily audit and the feature companion below for aggregate output; preserve only permitted reporting aggregates. Never copy raw FIDS, provider IDs, registration, precise event timestamps or private mappings into a long-term journal.

## 3. Main operational and research tables
| Table(s) | Why to inspect | Useful columns/clocks (not exhaustive) |
|---|---|---|
| `clean.adb_phase6_authorization` | Active manifest, calendar and authority; do not edit | enabled, revoked_at_utc; manifest/calendar hashes |
| `clean.adb_phase6_calendar_day` | Signed service dates and study day | run_day_index, scheduled_start_utc |
| `clean.adb_sampling_draw` | Original four-airport draw | run_day_index, slot_id; inspect exact timestamp columns in catalog |
| `clean.adb_sampling_frame` | Airport sampling design | icao, tier; catalog clocks |
| `clean.phase5_fids_cycle_budget_v39 / phase5_fids_day_budget_v39 / phase5_fids_utc_charge_budget_v39` | Existing scoped budget ledgers, not billing | catalog columns; no manual changes |
| `clean.phase5_fids_allowed_query_v39` | Prepared SOURCE opportunities, including missed | run_day_index, horizon, planned_dispatch_utc, hard_latest_dispatch_utc |
| `clean.phase5_fids_physical_attempt_v39` | Irreversible attempt/reservation; not proof of successful HTTP | manifest_sha256, query_digest; inspect clocks |
| `clean.phase5_fids_original_binding_v39` | Original persisted response relationship | bound_at_utc, source_expires_at_utc, normalized_members_count |
| `clean.fids_query_response` | Original FIDS response custody; do not export raw_payload | fids_retrieval_utc, raw_persisted_at_utc, available_at, raw_expired_at_utc |
| `clean.flight_population` | Normalized source member observations; not unique flights | created_at, available_at, provider_content_expired_at_utc, cutoff_utc |
| `clean.phase5_cd_pre_task_v39` | Per-flight/horizon queue and lease status | created_at_utc, updated_at_utc, prediction_cutoff_utc, verified_at_utc, lease_until_utc |
| `clean.flight_snapshots` | Operational PRE feature/provenance JSON and cutoff; not Packet B | created_at, prediction_cutoff_utc, selected_t_milestone_utc, horizon, prediction_state |
| `clean.phase5_t24_postcommit_witness_v39` | Independent T24 witness metadata | post_pre_commit_db_observed_at_utc, t24_cutoff_utc |
| `clean.phase5_other_rest_physical_reservation_v39` | Non-FIDS REST categories including POST reservations | reserved_at_utc, rest_category, approved_api_units |
| `clean.flight_outcomes` | Operational candidate outcomes; not certified training labels | target, label_status, reference_arrival_utc, recovery_deadline_utc |
| `clean.population_research_membership` | Study inclusion/denominator lineage | population_member_id, window_start_utc |
| `clean.population_research_outcome_link` | Outcome links and dispositions | updated_at_utc, target, label_status |
| `clean.historical_feature_store / clean.historical_readiness` | Historical context and readiness; mixed custody, not automatically active training features | feature_name, information_available_at, created_at; history_ready_at |
| `clean.adb_incident_stop` | Genuine unresolved STOP incidents | occurred_at_utc, resolved |
| `clean.retention_tombstone / clean.provider_content_blob_ref` | Retention evidence and source references | expired_at, tombstoned_at_utc; inspect reference clocks |
| `phase6_private.frozen_native_packet_v39` | Temporary signed native packets; do not browse/export payload_bytes | run_day_index, kind, retention_not_after_utc |
| `phase6_private.signed_day_shard_index_revision_v39 / signed_run_day_epoch_claim_v39 / signed_run_day_index_revision_v39` | Private versioned day/shard/epoch custody | catalog clocks; no mutation |
| `phase7_private.pre_preservation_policy_v39` | Actual commissioned bucket allowlist, profile, rights and expiry | feature_bucket_limits, label_bucket_limits, valid_from_utc, valid_until_utc, research_expiry_utc, mapping_hours |
| `phase7_private.pre_fragment_v39` | Durable approved PRE feature fragments; main Phase 7B QA table | cohort_bucket, split, horizon, group_id, research_expiry_utc; no exact creation time column in reviewed DDL |
| `phase7_private.pre_source_link_v39` | Temporary snapshot-to-research-row mapping | expires_at_utc; exact original mapping must expire |
| `phase7_private.derived_release_bundle_v39` | Final approved derived bundles, outcomes/paired associations | created_at_utc, research_expiry_utc, row_count; label aggregate inventory via audit |
All names above come from the existing atlas, audited SQL or reviewed schema code; installed existence and exact columns/grants are confirmed by the live catalog. Historical webhook/ADSB/raw trajectory surfaces are described in the atlas but are not evidence of current route use; ADSB workflow retired under current direction. Do not restart it or any provider lane just to populate a feature. Other table groups and every physical column appear in the catalog output, not an invented static count.

## 4. How data connects
`calendar/day + horizon -> allowed_query -> physical_attempt -> original_binding -> fids_query_response -> flight_population -> PRE task + flight_snapshots -> independent proof / witness -> temporary pre_source_link -> pre_fragment -> qualified POST -> derived_release_bundle`.
This is logical lineage, not an assertion that every edge is a SQL foreign key. Match original manifest/query, population ID, response hash, flight/horizon and actual cutoff as the audited code does; do not join by flight number alone. Two matched research horizons are not two independent flights. Temporary mappings are deleted by policy; never recreate an expired mapping. The durable group_id is a random research grouping, not a source flight ID.

## 5. Original Amendment E dictionary — all 16 canonical PRE names
| Field | Source and purpose | Current caveat |
|---|---|---|
| `origin_icao` | Native/FIDS origin | Operational identity; separate reference lane only if permitted |
| `destination_icao` | Native/FIDS destination | Same; route pairing is operational |
| `operating_carrier` | FIDS operating carrier | Not marketing codeshare; reference lane restricted |
| `scheduled_arrival_utc` | FIDS schedule | Exact timestamp custody; review duration transform |
| `provider_revised_departure_utc` | FIDS pre-cutoff schedule revision | Derived delta only if approved |
| `reported_pre_departure_status` | FIDS status | Do not assume copied status is long-lived Derived Work |
| `origin_metar_visibility_m` | NOAA METAR | As-of station observation and availability |
| `origin_metar_wind_kt` | NOAA METAR | As-of observation and source rights |
| `origin_taf_flight_category` | NOAA TAF | Forecast issued before PRE; validity at relevant time |
| `destination_taf_flight_category` | NOAA TAF | Destination forecast as-of validity |
| `prior_aircraft_turnaround_minutes` | Reviewed as-of tail chain/history | Physical aircraft/leg association and earlier availability |
| `prior_aircraft_adsb_not_ground_reported` | Historical ADSB.lol opt-in | Not a gate-out label; current ADSB workflow retired |
| `prior_aircraft_adsb_position_age_seconds` | Historical ADSB.lol opt-in | Not guaranteed populated; current ADSB workflow retired |
| `prior_route_departure_delay_median_minutes` | Reviewed historic route context | Pre-cutoff aggregate and support |
| `prior_airport_departure_delay_median_minutes` | Reviewed historic airport context | Pre-cutoff aggregate and support |
| `airport_congestion_1h` | Reviewed historic context | Pre-cutoff window; check actual support |
Original source contract = 16 canonical fields, 12 default supplement + 2 native identity + 2 historical opt-in ADSB. It is NOT a promise of 16 non-null fields, or 16 approved durable Packet B predictors. The live commissioned policy's feature_bucket_limits / label_bucket_limits is the exact active bucket dictionary. The companion counts field presence/null/absent/duplicate by actual verified PRE and approved Packet B field, by horizon/cohort/split. A non-null stored field is not independent proof of source rights or as-of provenance; separate lane parity may be required. Tail-chain is a feature derivation, not evidence of a separately populated active tail-chain table; historical store census is global and no raw tail IDs are printed. Optional weather/history/ADSB must not block a valid base PRE or be represented as observed when missing. Never invent values. Original model field parity may require long-term rights or a separate approved representation.

## 6. Packet A vs B: do we keep every date and field?
Packet A holds full operational identity (operating service, route, airports/carrier, source IDs/links), precise scheduled/revised/actual timestamps, source and availability clocks, cutoff, features and evidence while lawful. Original FIDS, normalized source content and links have short source-specific expiry; the present bounded policy includes 24h FIDS custody and separate approved raw lifecycle. Do not extend it. Packet B preserves ONLY reviewed non-reconstructable bucketed features/labels, random releaseRowId and research grouping, horizon, cohort bucket, split, missingness, quality flags, censoring, profile/dictionary/version and approved research expiry. It does NOT retain exact operational flight dates or identities by default; the source mapping is temporary. The research cohort-to-calendar relation can be understood from the signed plan (original cohort_bucket = run_day_index-1); no attempt to reconstruct per-flight dates/identity after mapping expires. Pre fragments lack a permanent exact created_at column by design; use the live snapshot mapping for temporary creation evidence and operational dates, and derived bundle created_at_utc for final release. Research expiry is not creation time. A physical gate-out target is independent of schedule revision; preserve distinct target meanings. Never silently convert missing/censored into on-time, or treat a future fact as PRE.

## 7. Phase 7B training
Original chronological 20/5/6 days train/validation/test, grouped by flight/research group. P7-0 now: feature, missingness, coverage, parity, grouped leakage and schema QA. P7-1 when an eligible labeled dataset exists: freeze dictionary, transforms, target and horizon, split, manifest, dataset fingerprint; train exploratory baselines on train only, tune/calibrate on validation, seal test until the predeclared assessment. Primary continuous physical gate-out delay in minutes uses T6; T24 comparator/T90 paired update as approved; separately reviewed conditional schedule revision abs >=15 minutes is a different label, not physical gate-out. Standalone valid partial PRE should be preserved; actual standalone production commissioning remains outstanding. Repeated groups/horizons need grouped evaluation. Missing samples do not ruin all data but systematic missingness can bias results. Track denominator, horizon/airport/day/split coverage, target/censoring and uncertainty. Future eligible prospective cohorts may add data; no backfill, relabel, test-to-train movement or arbitrary guarantee of sample sufficiency. Do not claim 71 fragments are 71 labeled training rows.

## 8. Restricted roles and writers
Existing owner account is for controlled catalog readback only, not a bot's broad writer. Existing restricted SOURCE reservation/writer, original readback, private frozen reader/publisher, PRE task writer, independent lane/proof/publisher and POST settlement roles are separate; consult installed role catalog/memberships and function/table grants (explicit grants are not full effective ACL verification). Known Phase 7 implementation role names: phase7_pre_reader_prod20261120 (SELECT PRE fragments), phase7_post_scoped_prod20261120 (execute scoped group read), phase7_bundle_writer_prod20261120 (INSERT bundle), phase7_bundle_reader_prod20261120 (SELECT bundle), phase7_expiry_reader_prod20261120 and phase7_expiry_writer_prod20261120 (restricted expiry status/sweep functions). The catalog is live, not proof each login is actively used or each secret/ACL is correct. No password, secret, URL or role modification in this guide.

## 9. Daily and field audit commands
Run the [existing rolling audit](OWNER_DAILY_READONLY_AUDIT.md) first. Its c08 SQL executed successfully in owner output 03:57:20.971Z (all new sections). It covers SOURCE/retention/PRE/witness/group/POST/release counts, not every feature or ACL. Run this companion as needed to add live schema, column and role inventory, the exact active field allowlist, canonical operational feature completeness and approved derived field completeness, historical feature and outcome inventory, and recent creation/update clocks. It is an independent read-only transaction with fixed SQL, no provider requests, writes or raw data export. Source/fragment field presence does not certify approved parity or label readiness. Real SQL execution pending. On HOLD retain fixed stage/code; do not modify schema or force success.
```bash
(
set -Eeuo pipefail
set +x
umask 077
R=HKcode22/ReplitTranvr
D="$(mktemp -d)"
trap 'rm -rf "$D"' EXIT
gh_clean() (
 unset DATABASE_URL DATABASE_RUNTIME_URL V39_DATABASE_RUNTIME_URL
 unset AERODATABOX_API_KEY RAPIDAPI_KEY AERODATABOX_WEBHOOK_SECRET
 command gh "$@"
)
test "$(gh_clean api user --jq .login)" = HKcode22
B=1b6fb423694033e5032f9ec8d8e2c617af92f07c
gh_clean api "repos/$R/git/blobs/$B" --jq .content | base64 --decode > "$D/fields.cjs"
test "$(git hash-object "$D/fields.cjs")" = "$B"
node --check "$D/fields.cjs"
unset AERODATABOX_API_KEY RAPIDAPI_KEY AERODATABOX_WEBHOOK_SECRET
node "$D/fields.cjs"
)
```
## 10. Owner checkpoint 03:57:20Z
321 original bindings, 18,893 original member observations; D14 T24 69 verified, T6 two verified, T90 zero verified with 28 original bindings / 28 elapsed prepared, 36 future. 69 research groups: 67 single horizon, two double, zero triple; all 71 unexpired fragments train. 57 live mappings (55 T24, two T6), 14 retained without live mapping; no reconstruction. 65 total link records (includes nonlive), one policy, zero release bundles and zero outcome reservations. T90 11 missed, 2 quarantined, 10 READY; no exact snapshot in those groups. Original storage 16 payloads present past stored expiry screen; not full retention deadline proof, separate F015 investigation. No full target or training certification. No new F family created by guide or audit.

## December 9 owner correction — retain ADS-B and AIRBORNE ETA
Owner explicitly rejects removing ADS-B/AIRBORNE from the product and scientific scope. The [retired workflow](https://github.com/HKcode22/ReplitTranvr/blob/7c17d960b1188ae5ef48dc0cb3021007d9402016/.github/workflows/phase3-gate05-wsss-bounded-public-adsb-research.yml) was the October 29–31 finite no-DB/no-paid six-GET WSSS experiment with November 1 UTC sunset. Dec6 removed obsolete cron/push wakes; no evidence that a continuous collector was previously production commissioned. Preserve historical evidence; do NOT reactivate expired pilot or change its sunset. See [canonical E](../AMENDMENT_E_CANONICAL.md), [three-source contracts](https://github.com/HKcode22/ReplitTranvr/blob/7c17d960b1188ae5ef48dc0cb3021007d9402016/data-collection/phase5/2026-11-12_THREE_SOURCE_ADSB_PRE_TAIL_AIRBORNE_POST_EVIDENCE_ADMISSION.md), [prefix wiring](https://github.com/HKcode22/ReplitTranvr/blob/7c17d960b1188ae5ef48dc0cb3021007d9402016/data-collection/phase5/2026-11-12_RECONCILED_ADSB_PR612_PRE_POST_AND_UNIQUE_AIRBORNE_PREFIX.md). S005 permits missing supplemental context; it does not remove it. Current provider public API https://www.adsb.lol/docs/open-data/api (Dec4 update) documents 500/day/IP no key, 1000/day free adhoc, ODbL, 429/Retry-After, best effort; do not rotate IPs or assume indefinite access. Reuse existing lawful source, no paid expansion or changed historical archive/contact decision by implication. Need actual permission/ODbL compatibility with AeroDataBox-derived research, bounded prospective capacity, real identity and receipt clocks, separate no-paid runtime/retention/restricted writer and positive tests before live persistence. AIRBORNE forecast is after independently verified movement; ETA target later independently settled against correct arrival milestone, not PRE or physical gate-out label. Optional inbound tail context only before each PRE cutoff; no backfill. Original PRE remains unchanged. Owner 06:26:19Z feature census found 10 approved bucket predictors, 1 label; only state_bin 71/71, arrival_lead_bin 70/71, departure_shift_bin 66/71 present, other 7 all null, gate_delay_bin all null/not_due; historical canonical feature inventory empty. Catalog presence alone does not establish current airborne data. New read-only audit script scripts/v39_phase6_owner_airborne_reservation_audit.cjs blob 9b63a1eb7974cdf21bccf284db6f79f53abf9522 enumerates six airborne tables with count/latest/recent clock and ETA field coverage, and reservation ledger/category capacity without exposing flight identifiers or position values. No claim of live ADS-B, ETA training, provider calls or SQL test until owner readback. C008/C009/S005, F053 where applicable, remain open for source coverage; do not assign duplicate failure IDs before actual cause evidence.


Actual owner 06:35:51Z airborne audit: all six tables zero. See [ADSB study-flight collection recovery](ADSB_STUDY_FLIGHT_COLLECTION_RECOVERY.md) for actual scoped continuation and remaining runtime work. No live source or ETA implied.
