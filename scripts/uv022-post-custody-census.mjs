// Candidate read-only function for the original immutable V0083 ledger.
// No production installation or grant. A reservation is NOT a verified original.
export const detachedPostCustodyCensusSignature="clean.read_uv022_detached_post_custody_census_v39(text,text,text,text,text,timestamptz,timestamptz)";
export function buildDetachedPostCustodyCensusCandidate(){
 return [
 `CREATE FUNCTION clean.read_uv022_detached_post_custody_census_v39(
 p_manifest text,p_request text,p_rights text,p_price text,p_budget text,p_start timestamptz,p_end timestamptz)
 RETURNS TABLE(original_run_id text,context_sha256 text,reservation_sha256 text,reserved_at_utc timestamptz)
 LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $census$
 DECLARE c clean.phase5_other_rest_reviewed_call_v39%ROWTYPE;
 DECLARE r clean.phase5_other_rest_physical_reservation_v39%ROWTYPE;
 BEGIN
  IF session_user<>'phase5_p5_source_login_20261108' OR current_setting('transaction_read_only')<>'on'
   OR p_manifest IS NULL OR p_manifest !~ '^[0-9a-f]{64}$'
   OR p_request IS NULL OR p_request !~ '^[0-9a-f]{64}$'
   OR p_rights IS NULL OR p_rights !~ '^[0-9a-f]{64}$'
   OR p_price IS NULL OR p_price !~ '^[0-9a-f]{64}$'
   OR p_budget IS NULL OR p_budget !~ '^[0-9a-f]{64}$'
   OR p_start IS NULL OR p_end IS NULL OR p_start>=p_end
  THEN RAISE EXCEPTION 'UV022_POST_CENSUS_SCOPE'; END IF;
  SELECT * INTO c FROM clean.phase5_other_rest_reviewed_call_v39 WHERE request_sha256=p_request;
  IF NOT FOUND THEN RETURN; END IF;
  IF c.manifest_sha256<>p_manifest OR c.rest_category<>'OUTCOME_REST_UNIT_BUDGET'
   OR c.source_query_digest IS NOT NULL OR c.api_units_per_get<>2
   OR c.rights_review_sha256<>p_rights OR c.provider_price_sha256<>p_price
   OR c.reviewed_category_budget_sha256<>p_budget
   OR c.earliest_dispatch_utc<>p_start OR c.hard_latest_dispatch_utc<>p_end
  THEN RAISE EXCEPTION 'UV022_POST_CENSUS_REVIEW_DRIFT'; END IF;
  SELECT * INTO r FROM clean.phase5_other_rest_physical_reservation_v39 v WHERE v.request_sha256=p_request;
  IF FOUND THEN
   IF r.manifest_sha256<>p_manifest OR r.rest_category<>c.rest_category OR r.github_run_id<>c.github_run_id
    OR r.rights_review_sha256<>p_rights OR r.provider_price_sha256<>p_price OR r.approved_api_units<>2
    OR r.charged_utc_date<>c.planned_charge_day_utc OR r.reserved_at_utc<p_start OR r.reserved_at_utc>=p_end
   THEN RAISE EXCEPTION 'UV022_POST_CENSUS_RESERVATION_DRIFT'; END IF;
  END IF;
  RETURN QUERY SELECT c.github_run_id,c.reviewed_request_context_sha256,r.reservation_sha256,r.reserved_at_utc;
 END $census$`,
 "REVOKE ALL ON FUNCTION "+detachedPostCustodyCensusSignature+" FROM PUBLIC"
 ];
}
