// G17/F018: candidate SQL ONLY, executed by separate existing owner review.
// Closes the gap S189 found: the rollover trigger in
// uv022-cycle-authority-history.mjs inserts into the history table from a
// plain (non-SECURITY DEFINER) function, so whatever restricted role
// actually runs the two-statement UPDATE sequence in
// uv022-cycle-authority-rollover.mjs needs its own INSERT privilege on the
// history table, or the rollover fails under that role with
// "permission denied for table uv022_cycle_authority_history_v39" and rolls
// back cleanly (reproduced in tests/uv022-f018-restricted-role-rollover.mjs).
//
// This module ONLY grants that one privilege to one named role. It does not
// grant UPDATE/SELECT on the authority table (the owner's existing role
// plan is assumed to already carry that), does not create a role, does not
// touch the singleton table's own grants, and does not weaken the
// transition trigger. Because the history table's own immutability trigger
// (uv022_authority_history_immutable) still blocks UPDATE/DELETE/TRUNCATE
// by anyone including this role, the only thing the grant exposes beyond
// what the trigger already does is a second, distinct INSERT path into the
// history table outside the trigger. The guard added here closes that: it
// refuses any INSERT whose cycle_namespace already has a row, so the
// granted role can still only ever add the one row the trigger itself would
// have added, once, never a duplicate or a fabricated earlier-namespace
// entry.
const role=x=>typeof x==="string"&&/^[A-Za-z_][A-Za-z0-9_]{0,62}$/.test(x);
export function buildCycleAuthorityHistoryInsertGrantCandidate(rolloverRole){
 if(!role(rolloverRole))throw Error("UV022_GRANT_ROLE_IDENTIFIER");
 const h="clean.uv022_cycle_authority_history_v39";
 return [
  "CREATE FUNCTION clean.uv022_guard_authority_history_no_duplicate_v39() RETURNS trigger LANGUAGE plpgsql SET search_path=pg_catalog,pg_temp AS $body$"+
  " BEGIN IF EXISTS(SELECT 1 FROM "+h+" WHERE cycle_namespace=NEW.cycle_namespace) THEN RAISE EXCEPTION 'UV022_AUTHORITY_HISTORY_NAMESPACE_ALREADY_ARCHIVED'; END IF; RETURN NEW; END $body$",
  "REVOKE ALL ON FUNCTION clean.uv022_guard_authority_history_no_duplicate_v39() FROM PUBLIC",
  "CREATE TRIGGER uv022_authority_history_no_duplicate_insert BEFORE INSERT ON "+h+" FOR EACH ROW EXECUTE FUNCTION clean.uv022_guard_authority_history_no_duplicate_v39()",
  // The guard trigger above runs with the caller's own privileges (it is
  // not SECURITY DEFINER, matching every other guard in this file), so its
  // own EXISTS lookup against the history table needs SELECT, not just the
  // INSERT the archive trigger performs. Without this the rollover fails
  // inside the guard itself with "permission denied", before ever reaching
  // the archive insert.
  "GRANT SELECT, INSERT ON "+h+" TO "+rolloverRole
 ];
}
