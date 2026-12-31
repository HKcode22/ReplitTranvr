-- UV022: see what production saved. Every query only reads.
-- Paste ONE query at a time into the SQL runner of the production database.
-- Times are UTC (Pacific is 8 hours behind). The database tests run every query
-- below, so a column or table name that stopped existing fails CI.
-- Cycle 1 and Cycle 2 are told apart by research_expiry_utc: each cycle has its own date, taken here from
-- the NEWEST row in phase7_private.pre_preservation_policy_v39 (query 00 lists every cycle so you can see it).
-- A passing test only proves a query runs; read each title and column name for what it really counts.

-- @00_cycles Every cycle in the database and how many kept records each holds. Check the newest is the one you expect.
SELECT p.valid_from_utc, p.valid_until_utc, p.research_expiry_utc,
  (SELECT count(*) FROM phase7_private.pre_fragment_v39 f WHERE f.research_expiry_utc=p.research_expiry_utc) AS kept_fragments
FROM phase7_private.pre_preservation_policy_v39 p ORDER BY p.valid_from_utc DESC;

-- @01_requests_by_day Board requests per day. planned = on the schedule only (no unit spent). reserved_before_call = the units were reserved and logged BEFORE the call; it does not prove the call went out or was answered. answer_saved = the provider's answer was stored and bound: the only proof of a received answer.
WITH cycle AS (SELECT manifest_sha256 FROM phase7_private.pre_preservation_policy_v39 ORDER BY valid_from_utc DESC LIMIT 1)
SELECT (q.planned_dispatch_utc AT TIME ZONE 'UTC')::date AS request_day, q.horizon,
  count(*) AS planned,
  count(*) FILTER (WHERE EXISTS (SELECT 1 FROM clean.phase5_fids_physical_attempt_v39 a WHERE a.query_digest=q.query_digest)) AS reserved_before_call,
  count(*) FILTER (WHERE EXISTS (SELECT 1 FROM clean.phase5_fids_original_binding_v39 b WHERE b.query_digest=q.query_digest AND b.manifest_sha256=q.manifest_sha256)) AS answer_saved
FROM clean.phase5_fids_allowed_query_v39 q JOIN cycle c ON c.manifest_sha256=q.manifest_sha256
WHERE q.planned_dispatch_utc < clock_timestamp()
GROUP BY 1,2 ORDER BY 1,2;

-- @02_record_states One row per flight and horizon. VERIFIED_ON_TIME is good; MISSED and QUARANTINED are losses.
WITH cycle AS (SELECT manifest_sha256 FROM phase7_private.pre_preservation_policy_v39 ORDER BY valid_from_utc DESC LIMIT 1)
SELECT (t.prediction_cutoff_utc AT TIME ZONE 'UTC')::date AS cutoff_day, t.horizon, t.state, count(*) AS flights
FROM clean.phase5_cd_pre_task_v39 t JOIN cycle c ON c.manifest_sha256=t.manifest_sha256
GROUP BY 1,2,3 ORDER BY 1,2,3;

-- @03_kept_records Kept records of the newest cycle only.
WITH cur AS (SELECT research_expiry_utc FROM phase7_private.pre_preservation_policy_v39 ORDER BY valid_from_utc DESC LIMIT 1)
SELECT r->>'horizon' AS horizon, r->>'split' AS split, count(*) AS records
FROM phase7_private.pre_fragment_v39 f JOIN cur ON cur.research_expiry_utc=f.research_expiry_utc
CROSS JOIN LATERAL jsonb_array_elements(convert_from(f.packet_bytes,'UTF8')::jsonb->'rows') r
GROUP BY 1,2 ORDER BY 1,2;

-- @04_record_inputs Newest cycle: the inputs inside the signed record. records = records carrying the key; with_value = key present and not null.
WITH cur AS (SELECT research_expiry_utc FROM phase7_private.pre_preservation_policy_v39 ORDER BY valid_from_utc DESC LIMIT 1)
SELECT r->>'horizon' AS horizon, e.key AS input, count(*) AS records,
  count(*) FILTER (WHERE jsonb_typeof(e.value)<>'null') AS with_value
FROM phase7_private.pre_fragment_v39 f JOIN cur ON cur.research_expiry_utc=f.research_expiry_utc
CROSS JOIN LATERAL jsonb_array_elements(convert_from(f.packet_bytes,'UTF8')::jsonb->'rows') r
CROSS JOIN LATERAL jsonb_each(r->'featureBuckets') e
GROUP BY 1,2 ORDER BY 1,2;

-- @05_extra_inputs Newest cycle: extra inputs stored beside each record. records = rows holding the key; with_value = a real number (not null).
WITH cur AS (SELECT research_expiry_utc FROM phase7_private.pre_preservation_policy_v39 ORDER BY valid_from_utc DESC LIMIT 1)
SELECT x.horizon, e.key AS input, count(*) AS records,
  count(*) FILTER (WHERE jsonb_typeof(e.value)='number') AS with_value,
  min(CASE WHEN jsonb_typeof(e.value)='number' THEN (e.value#>>'{}')::numeric END) AS smallest,
  max(CASE WHEN jsonb_typeof(e.value)='number' THEN (e.value#>>'{}')::numeric END) AS largest
FROM uv022_research.extended_feature x JOIN cur ON cur.research_expiry_utc=x.research_expiry_utc
CROSS JOIN LATERAL jsonb_each(x.features) e
GROUP BY 1,2 ORDER BY 1,2;

-- @06_values_out_of_range Newest cycle. Should return NO rows. problem = out_of_range (number outside its allowed range),
-- wrong_type (not a number or null), or unregistered (a key the definition does not list).
WITH cur AS (SELECT research_expiry_utc FROM phase7_private.pre_preservation_policy_v39 ORDER BY valid_from_utc DESC LIMIT 1)
SELECT e.key AS input, CASE WHEN d IS NULL THEN 'unregistered'
  WHEN jsonb_typeof(e.value) NOT IN ('number','null') THEN 'wrong_type'
  ELSE 'out_of_range' END AS problem, count(*) AS bad_values
FROM uv022_research.extended_feature x JOIN cur ON cur.research_expiry_utc=x.research_expiry_utc
JOIN uv022_research.feature_registry g ON g.sha256=x.registry_sha256
CROSS JOIN LATERAL jsonb_each(x.features) e
LEFT JOIN LATERAL (SELECT dd FROM jsonb_array_elements(g.definition->'features') dd WHERE dd->>'name'=e.key LIMIT 1) m(d) ON true
WHERE d IS NULL OR (jsonb_typeof(e.value) NOT IN ('number','null'))
  OR (jsonb_typeof(e.value)='number' AND ((e.value#>>'{}')::numeric < (d->>'min')::numeric OR (e.value#>>'{}')::numeric > (d->>'max')::numeric))
GROUP BY 1,2 ORDER BY 1,2;

-- @06b_missing_keys Newest cycle. Should return NO rows: a record whose extra inputs lack a key its definition lists.
WITH cur AS (SELECT research_expiry_utc FROM phase7_private.pre_preservation_policy_v39 ORDER BY valid_from_utc DESC LIMIT 1)
SELECT d->>'name' AS input, count(*) AS records_missing_it
FROM uv022_research.extended_feature x JOIN cur ON cur.research_expiry_utc=x.research_expiry_utc
JOIN uv022_research.feature_registry g ON g.sha256=x.registry_sha256
CROSS JOIN LATERAL jsonb_array_elements(g.definition->'features') d
WHERE NOT (x.features ? (d->>'name'))
GROUP BY 1 ORDER BY 1;

-- @07_records_missing_extras Newest cycle: kept records that have no row of extra inputs. Should stay near zero.
WITH cur AS (SELECT research_expiry_utc FROM phase7_private.pre_preservation_policy_v39 ORDER BY valid_from_utc DESC LIMIT 1)
SELECT count(*) AS records,
  count(*) FILTER (WHERE NOT EXISTS (SELECT 1 FROM uv022_research.extended_feature x
    WHERE x.release_row_id::text=r->>'releaseRowId')) AS without_extras
FROM phase7_private.pre_fragment_v39 f JOIN cur ON cur.research_expiry_utc=f.research_expiry_utc
CROSS JOIN LATERAL jsonb_array_elements(convert_from(f.packet_bytes,'UTF8')::jsonb->'rows') r;

-- @08_labels Labelled 6-hour records. 1 = departure time moved 15 minutes or more. Held-out test rows are left out.
WITH cur AS (SELECT research_expiry_utc FROM phase7_private.pre_preservation_policy_v39 ORDER BY valid_from_utc DESC LIMIT 1),
bundles AS (SELECT convert_from(b.payload_bytes,'UTF8')::jsonb AS body FROM phase7_private.derived_release_bundle_v39 b JOIN cur ON cur.research_expiry_utc=b.research_expiry_utc),
rows AS (SELECT r->>'releaseRowId' AS id, r->>'split' AS split FROM bundles CROSS JOIN LATERAL jsonb_array_elements(body->'packet'->'rows') r),
labels AS (SELECT t->>'releaseRowId' AS id, t->>'value' AS value FROM bundles CROSS JOIN LATERAL jsonb_array_elements(body->'conditional'->'rows') t)
SELECT rows.split, labels.value AS label, count(*) AS records
FROM labels JOIN rows USING (id) WHERE rows.split<>'test'
GROUP BY 1,2 ORDER BY 1,2;

-- @09_why_no_label Newest cycle: the reason noted for each group of records that was or was not labelled.
WITH cur AS (SELECT research_expiry_utc FROM phase7_private.pre_preservation_policy_v39 ORDER BY valid_from_utc DESC LIMIT 1)
SELECT status, count(*) AS groups FROM uv022_research.label_status l JOIN cur ON cur.research_expiry_utc=l.research_expiry_utc GROUP BY 1 ORDER BY 1;

-- @10_airport_history (all cycles together, history is shared) Counts per airport from each departure board. The history inputs are worked out from these.
SELECT airport_icao, count(*) AS windows, sum(departures) AS departures, sum(revised) AS revised,
  sum(late) AS late, sum(cancelled) AS cancelled
FROM uv022_research.board_summary GROUP BY 1 ORDER BY 1;

-- @11_airline_and_route_history (all cycles together) The same counts for each airline and destination.
SELECT group_kind, count(DISTINCT group_code) AS codes, count(*) AS rows, sum(departures) AS departures
FROM uv022_research.board_group_summary GROUP BY 1 ORDER BY 1;

-- @12_coverage Flights seen on the boards, enrolled, and kept, per airport. Written by the daily coverage job.
SELECT as_of_date, airport_icao, seen, enrolled, kept FROM uv022_research.coverage_summary
WHERE group_kind='AIRPORT' AND research_expiry_utc=(SELECT research_expiry_utc FROM phase7_private.pre_preservation_policy_v39 ORDER BY valid_from_utc DESC LIMIT 1) ORDER BY 1,2;

-- @13_source_links Newest cycle. links_expired = the end date on the link to provider data has passed. This does NOT prove the
-- data was deleted; query 14 checks that. A kept record outliving its link is expected.
WITH cur AS (SELECT research_expiry_utc FROM phase7_private.pre_preservation_policy_v39 ORDER BY valid_from_utc DESC LIMIT 1)
SELECT count(*) AS kept_records,
  count(*) FILTER (WHERE NOT EXISTS (SELECT 1 FROM phase7_private.pre_source_link_v39 l
    WHERE l.row_id=f.row_id AND l.expires_at_utc>clock_timestamp())) AS links_expired
FROM phase7_private.pre_fragment_v39 f JOIN cur ON cur.research_expiry_utc=f.research_expiry_utc;

-- @14_provider_data_still_held Provider answers and flight rows still stored in the database right now (all cycles). These must fall to 0
-- once the purchased data is older than 23 hours. A number that stays high a day after the last purchase means deletion is late.
SELECT (SELECT count(*) FROM clean.fids_query_response) AS provider_answers_held,
  (SELECT count(*) FROM clean.flight_population) AS flight_rows_held,
  (SELECT count(*) FROM phase7_private.pre_source_link_v39 WHERE expires_at_utc < clock_timestamp()-interval '1 hour') AS links_over_an_hour_past_end;

-- @15_retention_dates Until when records may be made, and when the kept records are deleted.
SELECT valid_from_utc, valid_until_utc, research_expiry_utc, contract_version
FROM phase7_private.pre_preservation_policy_v39 ORDER BY valid_from_utc DESC LIMIT 1;

-- @16_one_record One kept record of the newest cycle in full, with its extra inputs. No airport, airline, flight number or time is in it.
WITH cur AS (SELECT research_expiry_utc FROM phase7_private.pre_preservation_policy_v39 ORDER BY valid_from_utc DESC LIMIT 1)
SELECT r AS signed_record, x.features AS extra_inputs
FROM phase7_private.pre_fragment_v39 f JOIN cur ON cur.research_expiry_utc=f.research_expiry_utc
CROSS JOIN LATERAL jsonb_array_elements(convert_from(f.packet_bytes,'UTF8')::jsonb->'rows') r
LEFT JOIN uv022_research.extended_feature x ON x.release_row_id::text=r->>'releaseRowId'
LIMIT 1;
