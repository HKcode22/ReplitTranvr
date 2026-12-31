-- UV022: see what production saved. Every query only reads.
-- Paste ONE query at a time into the SQL runner of the production database.
-- Times are UTC (Pacific is 8 hours behind). The database tests run every query
-- below, so a column or table name that stopped existing fails CI.

-- @01_requests_by_day Board requests: planned, sent, answered and saved.
WITH cycle AS (SELECT manifest_sha256 FROM phase7_private.pre_preservation_policy_v39 ORDER BY valid_from_utc DESC LIMIT 1)
SELECT (q.planned_dispatch_utc AT TIME ZONE 'UTC')::date AS request_day, q.horizon,
  count(*) AS planned,
  count(*) FILTER (WHERE EXISTS (SELECT 1 FROM clean.phase5_fids_physical_attempt_v39 a WHERE a.query_digest=q.query_digest)) AS sent,
  count(*) FILTER (WHERE EXISTS (SELECT 1 FROM clean.phase5_fids_original_binding_v39 b WHERE b.query_digest=q.query_digest AND b.manifest_sha256=q.manifest_sha256)) AS answer_saved
FROM clean.phase5_fids_allowed_query_v39 q JOIN cycle c ON c.manifest_sha256=q.manifest_sha256
WHERE q.planned_dispatch_utc < clock_timestamp()
GROUP BY 1,2 ORDER BY 1,2;

-- @02_record_states One row per flight and horizon. VERIFIED_ON_TIME is good; MISSED and QUARANTINED are losses.
WITH cycle AS (SELECT manifest_sha256 FROM phase7_private.pre_preservation_policy_v39 ORDER BY valid_from_utc DESC LIMIT 1)
SELECT (t.prediction_cutoff_utc AT TIME ZONE 'UTC')::date AS cutoff_day, t.horizon, t.state, count(*) AS flights
FROM clean.phase5_cd_pre_task_v39 t JOIN cycle c ON c.manifest_sha256=t.manifest_sha256
GROUP BY 1,2,3 ORDER BY 1,2,3;

-- @03_kept_records The records that stay after the provider data is deleted.
SELECT r->>'horizon' AS horizon, r->>'split' AS split, count(*) AS records
FROM phase7_private.pre_fragment_v39 f
CROSS JOIN LATERAL jsonb_array_elements(convert_from(f.packet_bytes,'UTF8')::jsonb->'rows') r
GROUP BY 1,2 ORDER BY 1,2;

-- @04_record_inputs The inputs inside the signed record, and how many records hold each.
SELECT r->>'horizon' AS horizon, e.key AS input, count(*) AS records,
  count(*) FILTER (WHERE jsonb_typeof(e.value)<>'null') AS with_value
FROM phase7_private.pre_fragment_v39 f
CROSS JOIN LATERAL jsonb_array_elements(convert_from(f.packet_bytes,'UTF8')::jsonb->'rows') r
CROSS JOIN LATERAL jsonb_each(r->'featureBuckets') e
GROUP BY 1,2 ORDER BY 1,2;

-- @05_extra_inputs The extra inputs stored beside each record, with their smallest and largest value.
SELECT x.horizon, e.key AS input, count(*) AS records,
  count(*) FILTER (WHERE jsonb_typeof(e.value)='number') AS with_value,
  min(CASE WHEN jsonb_typeof(e.value)='number' THEN (e.value#>>'{}')::numeric END) AS smallest,
  max(CASE WHEN jsonb_typeof(e.value)='number' THEN (e.value#>>'{}')::numeric END) AS largest
FROM uv022_research.extended_feature x CROSS JOIN LATERAL jsonb_each(x.features) e
GROUP BY 1,2 ORDER BY 1,2;

-- @06_values_out_of_range Should return NO rows: a stored value outside the range its definition allows.
SELECT e.key AS input, count(*) AS bad_values
FROM uv022_research.extended_feature x
JOIN uv022_research.feature_registry g ON g.sha256=x.registry_sha256
CROSS JOIN LATERAL jsonb_each(x.features) e
JOIN LATERAL jsonb_array_elements(g.definition->'features') d ON d->>'name'=e.key
WHERE CASE WHEN jsonb_typeof(e.value)='number'
  THEN (e.value#>>'{}')::numeric < (d->>'min')::numeric OR (e.value#>>'{}')::numeric > (d->>'max')::numeric
  ELSE jsonb_typeof(e.value)<>'null' END
GROUP BY 1 ORDER BY 1;

-- @07_records_missing_extras Kept records that have no row of extra inputs. Should stay near zero.
SELECT count(*) AS records,
  count(*) FILTER (WHERE NOT EXISTS (SELECT 1 FROM uv022_research.extended_feature x
    WHERE x.release_row_id::text=r->>'releaseRowId')) AS without_extras
FROM phase7_private.pre_fragment_v39 f
CROSS JOIN LATERAL jsonb_array_elements(convert_from(f.packet_bytes,'UTF8')::jsonb->'rows') r;

-- @08_labels Labelled 6-hour records. 1 = departure time moved 15 minutes or more. Held-out test rows are left out.
WITH bundles AS (SELECT convert_from(payload_bytes,'UTF8')::jsonb AS body FROM phase7_private.derived_release_bundle_v39),
rows AS (SELECT r->>'releaseRowId' AS id, r->>'split' AS split FROM bundles CROSS JOIN LATERAL jsonb_array_elements(body->'packet'->'rows') r),
labels AS (SELECT t->>'releaseRowId' AS id, t->>'value' AS value FROM bundles CROSS JOIN LATERAL jsonb_array_elements(body->'conditional'->'rows') t)
SELECT rows.split, labels.value AS label, count(*) AS records
FROM labels JOIN rows USING (id) WHERE rows.split<>'test'
GROUP BY 1,2 ORDER BY 1,2;

-- @09_why_no_label The reason noted for each group of records that was or was not labelled.
SELECT status, count(*) AS groups FROM uv022_research.label_status GROUP BY 1 ORDER BY 1;

-- @10_airport_history Counts per airport from each departure board. The history inputs are worked out from these.
SELECT airport_icao, count(*) AS windows, sum(departures) AS departures, sum(revised) AS revised,
  sum(late) AS late, sum(cancelled) AS cancelled
FROM uv022_research.board_summary GROUP BY 1 ORDER BY 1;

-- @11_airline_and_route_history The same counts for each airline and destination.
SELECT group_kind, count(DISTINCT group_code) AS codes, count(*) AS rows, sum(departures) AS departures
FROM uv022_research.board_group_summary GROUP BY 1 ORDER BY 1;

-- @12_coverage Flights seen on the boards, enrolled, and kept, per airport. Written by the daily coverage job.
SELECT as_of_date, airport_icao, seen, enrolled, kept FROM uv022_research.coverage_summary
WHERE group_kind='AIRPORT' ORDER BY 1,2;

-- @13_records_outliving_their_source Records whose provider source is already gone. This is what must grow and never shrink.
SELECT count(*) AS records,
  count(*) FILTER (WHERE NOT EXISTS (SELECT 1 FROM phase7_private.pre_source_link_v39 l
    WHERE l.row_id=f.row_id AND l.expires_at_utc>clock_timestamp())) AS source_already_gone
FROM phase7_private.pre_fragment_v39 f;

-- @14_source_deletion_late Should be 0: links to provider data more than an hour past their deletion time.
SELECT count(*) AS late FROM phase7_private.pre_source_link_v39 WHERE expires_at_utc < clock_timestamp()-interval '1 hour';

-- @15_retention_dates Until when records may be made, and when the kept records are deleted.
SELECT valid_from_utc, valid_until_utc, research_expiry_utc, contract_version
FROM phase7_private.pre_preservation_policy_v39 ORDER BY valid_from_utc DESC LIMIT 1;

-- @16_one_record One kept record in full, with its extra inputs. No airport, airline, flight number or time is in it.
SELECT r AS signed_record, x.features AS extra_inputs
FROM phase7_private.pre_fragment_v39 f
CROSS JOIN LATERAL jsonb_array_elements(convert_from(f.packet_bytes,'UTF8')::jsonb->'rows') r
LEFT JOIN uv022_research.extended_feature x ON x.release_row_id::text=r->>'releaseRowId'
LIMIT 1;
