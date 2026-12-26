#!/usr/bin/env bash
# Read-only aggregate: how often would each delay definition be positive?
# Reads only unexpired originals (kept 24h). Prints counts, never flight data.
# No provider call. No write. Safe to run more than once.
set -euo pipefail
: "${DATABASE_URL:?DATABASE_URL is not set}"
psql "$DATABASE_URL" -X -x -q -f - <<'SQL'
\set ON_ERROR_STOP on
BEGIN TRANSACTION READ ONLY;
WITH originals AS (
  SELECT source_airport_icao AS origin, raw_persisted_at_utc AS seen, raw_payload->'departures' AS departures
  FROM clean.fids_query_response
  WHERE raw_expired_at_utc IS NULL AND raw_payload IS NOT NULL
    AND clock_timestamp() < raw_persisted_at_utc + interval '23 hours'
    AND jsonb_typeof(raw_payload->'departures') = 'array'
), obs AS (
  SELECT o.origin, o.seen, d->>'number' AS number,
         d#>>'{arrival,airport,icao}' AS destination,
         CASE WHEN d#>>'{departure,scheduledTime,utc}' ~ '^\d{4}-\d\d-\d\d[ T]\d\d:\d\d' THEN (d#>>'{departure,scheduledTime,utc}')::timestamptz END AS scheduled,
         CASE WHEN d#>>'{departure,revisedTime,utc}' ~ '^\d{4}-\d\d-\d\d[ T]\d\d:\d\d' THEN (d#>>'{departure,revisedTime,utc}')::timestamptz END AS revised,
         d->>'status' AS status
  FROM originals o CROSS JOIN LATERAL jsonb_array_elements(o.departures) AS d
  WHERE coalesce(d->>'codeshareStatus','') <> 'IsCodeshared'
), flight AS (
  SELECT count(*) AS observations,
         max(scheduled) - min(scheduled) AS schedule_spread,
         (array_agg(revised - scheduled ORDER BY seen DESC) FILTER (WHERE revised IS NOT NULL))[1] AS last_revised_delay,
         (array_agg(status ORDER BY seen DESC))[1] AS last_status,
         max(seen) >= max(scheduled) + interval '2 hours' AS seen_after_departure_window
  FROM obs WHERE number IS NOT NULL AND scheduled IS NOT NULL
  GROUP BY origin, number, destination, (scheduled AT TIME ZONE 'UTC')::date
)
SELECT count(*) AS flights,
  count(*) FILTER (WHERE observations >= 2) AS seen_twice_or_more,
  count(*) FILTER (WHERE observations >= 2 AND schedule_spread >= interval '15 minutes') AS scheduled_time_moved_15m,
  count(*) FILTER (WHERE last_revised_delay IS NOT NULL) AS has_revised_time,
  count(*) FILTER (WHERE abs(extract(epoch FROM last_revised_delay)) >= 900) AS revised_differs_15m,
  count(*) FILTER (WHERE seen_after_departure_window) AS observed_after_t_plus_2h,
  count(*) FILTER (WHERE seen_after_departure_window AND abs(extract(epoch FROM last_revised_delay)) >= 900) AS after_t_plus_2h_revised_15m,
  count(*) FILTER (WHERE last_status ILIKE 'cancel%') AS cancelled
FROM flight;
ROLLBACK;
SQL
