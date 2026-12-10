-- Phase6B I244/T241: inert project-wide free ADSB.lol request ledger.
-- Metadata only: no aircraft IDs, positions, FIDS payloads, scientific
-- acceptance, new paid scope, provider calls, production role grants or seeds.
-- The independently authenticated study scope/roster, source rights, restricted
-- custody writer and actual source expiry remain separate required ports.
-- Do not install or commission until exact reviewed PG16/role tests pass.
BEGIN;
SET LOCAL lock_timeout='3s';
SET LOCAL statement_timeout='15s';
CREATE TABLE phase6_private.adsb_study_request_v39(
 manifest_sha256 text NOT NULL CHECK(manifest_sha256~'^[a-f0-9]{64}$'),
 review_sha256 text NOT NULL CHECK(review_sha256~'^[a-f0-9]{64}$'),
 area_id text NOT NULL CHECK(area_id~'^[A-Z0-9_-]{1,32}$'),
 slot_start_utc timestamptz NOT NULL,
 charge_day_utc date NOT NULL,
 daily_max integer NOT NULL CHECK(daily_max BETWEEN 1 AND 384),
 receipt_sha256 text NOT NULL UNIQUE CHECK(receipt_sha256~'^[a-f0-9]{64}$'),
 day_attempt_number integer NOT NULL CHECK(day_attempt_number BETWEEN 1 AND 384),
 reserved_at_utc timestamptz NOT NULL,
 result text NOT NULL DEFAULT 'RESERVED'
   CHECK(result IN ('RESERVED','NO_GET','HTTP_RESPONSE','HTTP_BACKOFF','TRANSPORT_UNKNOWN')),
 finished_at_utc timestamptz,
 retry_not_before_utc timestamptz,
 PRIMARY KEY(area_id,slot_start_utc),
 UNIQUE(charge_day_utc,day_attempt_number),
 CHECK(day_attempt_number<=daily_max),
 CHECK(charge_day_utc=(slot_start_utc AT TIME ZONE 'UTC')::date),
 CHECK(slot_start_utc=to_timestamp(floor(extract(epoch FROM slot_start_utc)/900)*900)),
 CHECK(reserved_at_utc>=slot_start_utc AND reserved_at_utc<slot_start_utc+interval '15 minutes'),
 CHECK((result='RESERVED')=(finished_at_utc IS NULL)),
 CHECK(finished_at_utc IS NULL OR finished_at_utc>=reserved_at_utc),
 CHECK((result IN ('HTTP_BACKOFF','TRANSPORT_UNKNOWN'))=(retry_not_before_utc IS NOT NULL)),
 CHECK(retry_not_before_utc IS NULL OR retry_not_before_utc>finished_at_utc)
);
-- A single outstanding attempt and one project-wide irreversible daily
-- accounting domain across areas, review revisions and manifest cycles.
-- A genuinely unknown ledger ACK cannot be treated as a completed request.
CREATE UNIQUE INDEX adsb_study_one_outstanding_v39 ON phase6_private.adsb_study_request_v39 ((1)) WHERE result='RESERVED';
CREATE INDEX adsb_study_backoff_v39 ON phase6_private.adsb_study_request_v39(retry_not_before_utc) WHERE retry_not_before_utc IS NOT NULL;

CREATE FUNCTION phase6_private.adsb_study_reserve_v39(
 p_manifest text,p_review text,p_area text,p_slot timestamptz,p_day date,p_max integer
) RETURNS TABLE(status text,receipt_sha256 text,day_attempt_number integer)
LANGUAGE plpgsql SECURITY INVOKER SET search_path=pg_catalog,pg_temp SET lock_timeout='2s'
AS $fn$
DECLARE v_now timestamptz; v_n integer; v_receipt text;
BEGIN
 -- Shared transaction lock must cover the global quota and provider backoff.
 PERFORM pg_catalog.pg_advisory_xact_lock(613926,1);
 v_now:=clock_timestamp();
 IF p_manifest IS NULL OR p_manifest!~'^[a-f0-9]{64}$'
 OR p_review IS NULL OR p_review!~'^[a-f0-9]{64}$'
 OR p_area IS NULL OR p_area!~'^[A-Z0-9_-]{1,32}$'
 OR p_max IS NULL OR p_max NOT BETWEEN 1 AND 384
 OR p_slot IS DISTINCT FROM to_timestamp(floor(extract(epoch FROM v_now)/900)*900)
 OR p_day IS DISTINCT FROM (v_now AT TIME ZONE 'UTC')::date
 THEN RETURN QUERY SELECT 'HOLD_CLOCK_OR_KEY'::text,NULL::text,NULL::integer;RETURN;END IF;
 -- This is a necessary live-manifest/STOP check, NOT an independent source
 -- rights or scope signature. The reviewed caller must verify those first.
 IF (SELECT count(DISTINCT a.manifest_sha256) FROM clean.adb_phase6_authorization a WHERE a.enabled AND a.revoked_at_utc IS NULL)<>1
 OR NOT EXISTS(SELECT 1 FROM clean.adb_phase6_authorization a WHERE a.enabled AND a.revoked_at_utc IS NULL AND a.manifest_sha256=p_manifest)
 OR EXISTS(SELECT 1 FROM clean.adb_incident_stop s WHERE NOT s.resolved)
 THEN RETURN QUERY SELECT 'HOLD_ACTIVE_MANIFEST_OR_STOP'::text,NULL::text,NULL::integer;RETURN;END IF;
 IF EXISTS(SELECT 1 FROM phase6_private.adsb_study_request_v39 x WHERE x.area_id=p_area AND x.slot_start_utc=p_slot)
 THEN RETURN QUERY SELECT 'HOLD_ALREADY_RESERVED_NO_REPLAY'::text,NULL::text,NULL::integer;RETURN;END IF;
 IF EXISTS(SELECT 1 FROM phase6_private.adsb_study_request_v39 x WHERE x.result='RESERVED')
 THEN RETURN QUERY SELECT 'HOLD_OUTSTANDING_ACK_NO_REPLAY'::text,NULL::text,NULL::integer;RETURN;END IF;
 IF EXISTS(SELECT 1 FROM phase6_private.adsb_study_request_v39 x WHERE x.retry_not_before_utc>v_now)
 THEN RETURN QUERY SELECT 'HOLD_SHARED_PROVIDER_BACKOFF'::text,NULL::text,NULL::integer;RETURN;END IF;
 SELECT coalesce(max(x.day_attempt_number),0)+1 INTO v_n FROM phase6_private.adsb_study_request_v39 x WHERE x.charge_day_utc=p_day;
 IF v_n>p_max OR v_n>384 THEN RETURN QUERY SELECT 'HOLD_PROJECT_DAILY_LIMIT'::text,NULL::text,NULL::integer;RETURN;END IF;
 v_receipt:=encode(sha256(convert_to(gen_random_uuid()::text||':'||p_manifest||':'||p_review||':'||p_area||':'||p_slot::text,'UTF8')),'hex');
 INSERT INTO phase6_private.adsb_study_request_v39(manifest_sha256,review_sha256,area_id,slot_start_utc,charge_day_utc,daily_max,receipt_sha256,day_attempt_number,reserved_at_utc)
 VALUES(p_manifest,p_review,p_area,p_slot,p_day,p_max,v_receipt,v_n,v_now);
 RETURN QUERY SELECT 'NEW_RESERVED'::text,v_receipt,v_n;
END $fn$;

CREATE FUNCTION phase6_private.adsb_study_verify_reservation_v39(
 p_manifest text,p_review text,p_area text,p_slot timestamptz,p_day date,p_max integer,p_receipt text
) RETURNS boolean LANGUAGE sql VOLATILE SECURITY INVOKER SET search_path=pg_catalog,pg_temp
AS $fn$
 WITH c AS MATERIALIZED (SELECT clock_timestamp() at)
 SELECT EXISTS(SELECT 1 FROM phase6_private.adsb_study_request_v39 x,c
  WHERE x.manifest_sha256=p_manifest AND x.review_sha256=p_review AND x.area_id=p_area
   AND x.slot_start_utc=p_slot AND x.charge_day_utc=p_day AND x.daily_max=p_max
   AND x.receipt_sha256=p_receipt AND x.result='RESERVED'
   AND c.at>=x.reserved_at_utc AND c.at<x.slot_start_utc+interval '15 minutes'
   AND NOT EXISTS(SELECT 1 FROM phase6_private.adsb_study_request_v39 b WHERE b.retry_not_before_utc>c.at))
 AND (SELECT count(DISTINCT a.manifest_sha256) FROM clean.adb_phase6_authorization a WHERE a.enabled AND a.revoked_at_utc IS NULL)=1
 AND EXISTS(SELECT 1 FROM clean.adb_phase6_authorization a WHERE a.enabled AND a.revoked_at_utc IS NULL AND a.manifest_sha256=p_manifest)
 AND NOT EXISTS(SELECT 1 FROM clean.adb_incident_stop s WHERE NOT s.resolved)
$fn$;

CREATE FUNCTION phase6_private.adsb_study_finish_v39(
 p_manifest text,p_review text,p_area text,p_slot timestamptz,p_day date,p_max integer,p_receipt text,p_result text,p_retry timestamptz
) RETURNS boolean LANGUAGE plpgsql SECURITY INVOKER SET search_path=pg_catalog,pg_temp SET lock_timeout='2s'
AS $fn$
DECLARE v_now timestamptz; v_n integer;
BEGIN
 -- Finishing only records an already reserved outcome. A STOP must not
 -- prevent safe recording of the outcome or the provider backoff itself.
 PERFORM pg_catalog.pg_advisory_xact_lock(613926,1);
 v_now:=clock_timestamp();
 IF p_result IS NULL OR p_result NOT IN ('NO_GET','HTTP_RESPONSE','HTTP_BACKOFF','TRANSPORT_UNKNOWN')
 OR (p_result IN ('HTTP_BACKOFF','TRANSPORT_UNKNOWN')) IS DISTINCT FROM (p_retry IS NOT NULL)
 OR (p_retry IS NOT NULL AND (NOT isfinite(p_retry) OR p_retry<=v_now))
 THEN RETURN false;END IF;
 UPDATE phase6_private.adsb_study_request_v39 x SET result=p_result,finished_at_utc=v_now,retry_not_before_utc=p_retry
 WHERE x.manifest_sha256=p_manifest AND x.review_sha256=p_review AND x.area_id=p_area
 AND x.slot_start_utc=p_slot AND x.charge_day_utc=p_day AND x.daily_max=p_max
 AND x.receipt_sha256=p_receipt AND x.result='RESERVED';
 GET DIAGNOSTICS v_n=ROW_COUNT;
 RETURN v_n=1;
END $fn$;

CREATE FUNCTION phase6_private.adsb_study_verify_finished_v39(
 p_manifest text,p_review text,p_area text,p_slot timestamptz,p_day date,p_max integer,p_receipt text,p_result text,p_retry timestamptz
) RETURNS boolean LANGUAGE sql STABLE SECURITY INVOKER SET search_path=pg_catalog,pg_temp
AS $fn$
 SELECT EXISTS(SELECT 1 FROM phase6_private.adsb_study_request_v39 x
 WHERE x.manifest_sha256=p_manifest AND x.review_sha256=p_review AND x.area_id=p_area
 AND x.slot_start_utc=p_slot AND x.charge_day_utc=p_day AND x.daily_max=p_max
 AND x.receipt_sha256=p_receipt AND x.result=p_result AND x.result<>'RESERVED'
 AND x.finished_at_utc IS NOT NULL AND x.retry_not_before_utc IS NOT DISTINCT FROM p_retry)
$fn$;

-- No production privileges installed here. Future reviewed role adoption
-- must supply narrowly scoped function owners/execute and independent reads;
-- never automate these operations with the owner DSN or a paid worker.
REVOKE ALL ON phase6_private.adsb_study_request_v39 FROM PUBLIC;
REVOKE ALL ON FUNCTION phase6_private.adsb_study_reserve_v39(text,text,text,timestamptz,date,integer) FROM PUBLIC;
REVOKE ALL ON FUNCTION phase6_private.adsb_study_verify_reservation_v39(text,text,text,timestamptz,date,integer,text) FROM PUBLIC;
REVOKE ALL ON FUNCTION phase6_private.adsb_study_finish_v39(text,text,text,timestamptz,date,integer,text,text,timestamptz) FROM PUBLIC;
REVOKE ALL ON FUNCTION phase6_private.adsb_study_verify_finished_v39(text,text,text,timestamptz,date,integer,text,text,timestamptz) FROM PUBLIC;
COMMIT;
