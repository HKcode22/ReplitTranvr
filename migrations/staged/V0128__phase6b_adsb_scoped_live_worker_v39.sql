-- I244/T241/C008: bounded live ADS-B execution capability. Install only
-- after exact disposable PG16 role tests. No login, password, scope seed,
-- existing SOURCE/POST grant, provider request or production activation.
BEGIN;
SET LOCAL lock_timeout='3s';
SET LOCAL statement_timeout='15s';
CREATE ROLE phase6_adsb_writer_v39 NOLOGIN NOINHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS;
CREATE ROLE phase6_adsb_reader_v39 NOLOGIN NOINHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS;
CREATE ROLE phase6_adsb_expiry_v39 NOLOGIN NOINHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS;
CREATE TABLE phase6_private.adsb_live_scope_v39(
 singleton boolean PRIMARY KEY DEFAULT true CHECK(singleton),
 manifest_sha256 text NOT NULL CHECK(manifest_sha256~'^[a-f0-9]{64}$'),
 review_sha256 text NOT NULL CHECK(review_sha256~'^[a-f0-9]{64}$'),
 fids_rights_sha256 text NOT NULL CHECK(fids_rights_sha256~'^[a-f0-9]{64}$'),
 valid_from_utc timestamptz NOT NULL,
 valid_until_utc timestamptz NOT NULL,
 daily_max integer NOT NULL CHECK(daily_max BETWEEN 1 AND 384),
 area_ids text[] NOT NULL CHECK(cardinality(area_ids) BETWEEN 1 AND 4 AND array_position(area_ids,NULL) IS NULL),
 enabled boolean NOT NULL DEFAULT false,
 CHECK(isfinite(valid_from_utc) AND isfinite(valid_until_utc) AND valid_until_utc>valid_from_utc AND valid_until_utc-valid_from_utc<=interval '32 days')
);
CREATE TABLE phase6_private.adsb_live_expiry_receipt_v39(
 singleton boolean PRIMARY KEY DEFAULT true CHECK(singleton),
 observed_at_utc timestamptz NOT NULL,
 deleted_candidates bigint NOT NULL CHECK(deleted_candidates>=0)
);
REVOKE ALL ON phase6_private.adsb_live_scope_v39,phase6_private.adsb_live_expiry_receipt_v39 FROM PUBLIC;
GRANT USAGE ON SCHEMA phase6_private TO phase6_adsb_writer_v39,phase6_adsb_reader_v39,phase6_adsb_expiry_v39;
-- Check the owner-installed digest of the independently signed review.
-- The runtime also verifies the exact bytes, signature, rights and geometry.
CREATE FUNCTION phase6_private.adsb_live_admitted_v39(m text,r text,area text,cap integer,rights text)
 RETURNS boolean LANGUAGE sql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp
AS $fn$
 SELECT EXISTS(SELECT 1 FROM phase6_private.adsb_live_scope_v39 s
 WHERE s.enabled AND s.manifest_sha256=m AND s.review_sha256=r AND area=ANY(s.area_ids)
 AND s.daily_max=cap AND s.fids_rights_sha256=rights
 AND clock_timestamp()>=s.valid_from_utc AND clock_timestamp()<s.valid_until_utc)
 AND (SELECT count(DISTINCT a.manifest_sha256) FROM clean.adb_phase6_authorization a WHERE a.enabled AND a.revoked_at_utc IS NULL)=1
 AND EXISTS(SELECT 1 FROM clean.adb_phase6_authorization a WHERE a.enabled AND a.revoked_at_utc IS NULL AND a.manifest_sha256=m)
 AND NOT EXISTS(SELECT 1 FROM clean.adb_incident_stop x WHERE NOT x.resolved)
 AND EXISTS(SELECT 1 FROM phase6_private.adsb_live_expiry_receipt_v39 x WHERE x.observed_at_utc>clock_timestamp()-interval '20 minutes' AND x.observed_at_utc<=clock_timestamp())
 AND NOT EXISTS(SELECT 1 FROM phase6_private.adsb_conditional_candidate_v39 x WHERE x.expires_at_utc<=clock_timestamp())
$fn$;
CREATE FUNCTION phase6_private.adsb_live_reserve_v39(m text,r text,a text,s timestamptz,d date,n integer)
 RETURNS TABLE(status text,receipt_sha256 text,day_attempt_number integer)
 LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET lock_timeout='2s'
AS $fn$
DECLARE rights text;
BEGIN
 PERFORM pg_advisory_xact_lock(613926,1);
 SELECT t.fids_rights_sha256 INTO rights FROM phase6_private.adsb_live_scope_v39 t WHERE t.singleton;
 IF phase6_private.adsb_live_admitted_v39(m,r,a,n,rights) IS DISTINCT FROM true THEN
  RETURN QUERY SELECT 'HOLD_LIVE_SCOPE_OR_EXPIRY'::text,NULL::text,NULL::integer;RETURN;
 END IF;
 RETURN QUERY SELECT * FROM phase6_private.adsb_study_reserve_v39(m,r,a,s,d,n);
END $fn$;
CREATE FUNCTION phase6_private.adsb_live_verify_reservation_v39(m text,r text,a text,s timestamptz,d date,n integer,receipt text)
 RETURNS boolean LANGUAGE sql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp
AS $fn$
 SELECT phase6_private.adsb_live_admitted_v39(m,r,a,n,(SELECT t.fids_rights_sha256 FROM phase6_private.adsb_live_scope_v39 t WHERE t.singleton))
 AND phase6_private.adsb_study_verify_reservation_v39(m,r,a,s,d,n,receipt)
$fn$;
-- Finish a prior reservation even after STOP or review expiry. No replay.
CREATE FUNCTION phase6_private.adsb_live_finish_v39(m text,r text,a text,s timestamptz,d date,n integer,receipt text,result text,retry timestamptz)
 RETURNS boolean LANGUAGE sql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET lock_timeout='2s'
AS $fn$ SELECT phase6_private.adsb_study_finish_v39(m,r,a,s,d,n,receipt,result,retry) $fn$;
CREATE FUNCTION phase6_private.adsb_live_verify_finished_v39(m text,r text,a text,s timestamptz,d date,n integer,receipt text,result text,retry timestamptz)
 RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,pg_temp
AS $fn$ SELECT phase6_private.adsb_study_verify_finished_v39(m,r,a,s,d,n,receipt,result,retry) $fn$;
CREATE FUNCTION phase6_private.adsb_live_commit_v39(m text,r text,a text,s timestamptz,d date,n integer,request text,rights text,rows jsonb)
 RETURNS TABLE(receipt_sha256 text,candidate_count integer)
 LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET lock_timeout='2s'
AS $fn$
BEGIN
 PERFORM pg_advisory_xact_lock(613926,1);
 IF phase6_private.adsb_live_admitted_v39(m,r,a,n,rights) IS DISTINCT FROM true THEN RETURN;END IF;
 -- Enforce the 30-minute margin to the original's hard expiry in the
 -- actual DB, not just the trusted caller. No raw body/aircraft identifier
 -- persisted; V0127 still validates every original/member and expiry.
 IF jsonb_typeof(rows) IS DISTINCT FROM 'array' THEN RETURN;END IF;
 IF EXISTS(SELECT 1 FROM jsonb_to_recordset(rows) x(population_query_id uuid,original_response_sha256 text,expires_at_utc timestamptz)
  WHERE NOT EXISTS(SELECT 1 FROM clean.phase5_fids_original_binding_v39 b
   WHERE b.manifest_sha256=m AND b.rights_review_sha256=rights AND b.population_query_id=x.population_query_id
   AND b.response_hash=x.original_response_sha256 AND x.expires_at_utc<=b.source_expires_at_utc-interval '30 minutes'))
 THEN RETURN;END IF;
 RETURN QUERY SELECT * FROM phase6_private.adsb_candidate_commit_v39(m,r,a,s,d,n,request,rights,rows);
END $fn$;
CREATE FUNCTION phase6_private.adsb_live_verify_commit_v39(m text,r text,a text,s timestamptz,d date,n integer,receipt text,expected integer)
 RETURNS boolean LANGUAGE sql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp
AS $fn$ SELECT phase6_private.adsb_candidate_verify_v39(m,r,a,s,d,n,receipt,expected) $fn$;
-- Independent due-only expiry is never conditioned on live collection GO.
CREATE FUNCTION phase6_private.adsb_live_expire_v39()
 RETURNS bigint LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET lock_timeout='2s'
AS $fn$
DECLARE deleted bigint;now_at timestamptz;
BEGIN
 PERFORM pg_advisory_xact_lock(613926,1);
 deleted:=phase6_private.adsb_candidate_expire_due_v39();
 now_at:=clock_timestamp();
 INSERT INTO phase6_private.adsb_live_expiry_receipt_v39(singleton,observed_at_utc,deleted_candidates)
 VALUES(true,now_at,deleted)
 ON CONFLICT(singleton) DO UPDATE SET observed_at_utc=EXCLUDED.observed_at_utc,deleted_candidates=EXCLUDED.deleted_candidates;
 RETURN deleted;
END $fn$;
CREATE FUNCTION phase6_private.adsb_live_status_v39()
 RETURNS jsonb LANGUAGE sql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp
AS $fn$
 SELECT jsonb_build_object('observedAtUtc',clock_timestamp(),
  'lastExpiryUtc',(SELECT observed_at_utc FROM phase6_private.adsb_live_expiry_receipt_v39 WHERE singleton),
  'lastDeletedCandidates',(SELECT deleted_candidates FROM phase6_private.adsb_live_expiry_receipt_v39 WHERE singleton),
  'dueCandidates',(SELECT count(*) FROM phase6_private.adsb_conditional_candidate_v39 WHERE expires_at_utc<=clock_timestamp()),
  'liveCandidates',(SELECT count(*) FROM phase6_private.adsb_conditional_candidate_v39 WHERE expires_at_utc>clock_timestamp()),
  'reservedToday',(SELECT count(*) FROM phase6_private.adsb_study_request_v39 WHERE charge_day_utc=(clock_timestamp() AT TIME ZONE 'UTC')::date),
  'unknownOutstanding',(SELECT count(*) FROM phase6_private.adsb_study_request_v39 WHERE result='RESERVED'),
  'backoffActive',EXISTS(SELECT 1 FROM phase6_private.adsb_study_request_v39 WHERE retry_not_before_utc>clock_timestamp()))
$fn$;
REVOKE ALL ON FUNCTION phase6_private.adsb_live_admitted_v39(text,text,text,integer,text) FROM PUBLIC;
REVOKE ALL ON FUNCTION phase6_private.adsb_live_reserve_v39(text,text,text,timestamptz,date,integer) FROM PUBLIC;
REVOKE ALL ON FUNCTION phase6_private.adsb_live_verify_reservation_v39(text,text,text,timestamptz,date,integer,text) FROM PUBLIC;
REVOKE ALL ON FUNCTION phase6_private.adsb_live_finish_v39(text,text,text,timestamptz,date,integer,text,text,timestamptz) FROM PUBLIC;
REVOKE ALL ON FUNCTION phase6_private.adsb_live_verify_finished_v39(text,text,text,timestamptz,date,integer,text,text,timestamptz) FROM PUBLIC;
REVOKE ALL ON FUNCTION phase6_private.adsb_live_commit_v39(text,text,text,timestamptz,date,integer,text,text,jsonb) FROM PUBLIC;
REVOKE ALL ON FUNCTION phase6_private.adsb_live_verify_commit_v39(text,text,text,timestamptz,date,integer,text,integer) FROM PUBLIC;
REVOKE ALL ON FUNCTION phase6_private.adsb_live_expire_v39() FROM PUBLIC;
REVOKE ALL ON FUNCTION phase6_private.adsb_live_status_v39() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION phase6_private.adsb_live_reserve_v39(text,text,text,timestamptz,date,integer),
 phase6_private.adsb_live_finish_v39(text,text,text,timestamptz,date,integer,text,text,timestamptz),
 phase6_private.adsb_live_commit_v39(text,text,text,timestamptz,date,integer,text,text,jsonb) TO phase6_adsb_writer_v39;
GRANT EXECUTE ON FUNCTION phase6_private.adsb_live_admitted_v39(text,text,text,integer,text),
 phase6_private.adsb_live_verify_reservation_v39(text,text,text,timestamptz,date,integer,text),
 phase6_private.adsb_live_verify_finished_v39(text,text,text,timestamptz,date,integer,text,text,timestamptz),
 phase6_private.adsb_live_verify_commit_v39(text,text,text,timestamptz,date,integer,text,integer),
 phase6_private.adsb_live_status_v39() TO phase6_adsb_reader_v39;
GRANT EXECUTE ON FUNCTION phase6_private.adsb_live_expire_v39() TO phase6_adsb_expiry_v39;
COMMIT;
