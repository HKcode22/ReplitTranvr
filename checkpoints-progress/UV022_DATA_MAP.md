# UV022 data map: where everything is, and how to check it

Start here. Detail: checkpoints 334 (built and proven), 335 (stage by stage), 336 (every input and table), in
`2026-12-31/`. Queries: `UV022_OWNER_DATA_CHECK.sql`.

## The chain for one saved record

| Step | Table | Join to the next step |
|---|---|---|
| Paid request | `clean.phase5_fids_physical_attempt_v39` | `reservation_sha256` |
| Response accepted | `clean.phase5_fids_original_binding_v39` | `population_query_id`, `response_hash` |
| AeroDataBox response (temporary) | `clean.fids_query_response` | `raw_payload.originalDecodedEntityBodyEvidence` holds the bytes |
| Flights in it (temporary) | `clean.flight_population` | `canonical_flight_instance_id` = flight instance |
| Scheduled work | `clean.phase5_cd_pre_task_v39` | `flight_instance_id`, `horizon` |
| Reading at the cutoff (temporary) | `clean.flight_snapshots` | `id` = `snapshot_id` |
| Link (temporary, deleted with the source) | `phase7_private.pre_source_link_v39` | `row_id` |
| **Saved record** | `phase7_private.pre_fragment_v39` | `releaseRowId` inside `packet_bytes` |
| **Extra inputs** | `uv022_research.extended_feature` | `release_row_id` |
| Labelled record | `phase7_private.derived_release_bundle_v39` | empty until outcomes arrive |

History counts: `uv022_research.board_summary`, `board_group_summary`. Input definitions:
`uv022_research.feature_registry`. After the source is deleted the saved record stays and can no longer be
traced to a flight; that is intended.

## Check it yourself (read only, counts only)

`node scripts/uv022-owner-data-audit.mjs`, with `DATABASE_URL` set. It traces each record of this cycle to its
stored response, confirms the bytes match the acquisition receipt, rebuilds the board and airport inputs from
them (with the collector's own functions, plus four worked out separately), lists every input's fill and range,
and counts records from before this cycle. Weather, FAA and history inputs are not rebuilt: their sources are
not the stored response. The six signed buckets are not rebuilt either. Run it while the source still exists.

## Read by the owner, January 1, 2027, about 4 AM Pacific

346 saved records in all: 30 expected from this cycle (29 verified, 1 write unconfirmed), so about 316 from
earlier cycles. **Earlier versions did preserve records.** 0 labelled bundles. This cycle: 51 tasks, all with an
accepted response still stored; 29 verified. Extra inputs on 29 records: 52 to 68 of 170 filled, average 62.
