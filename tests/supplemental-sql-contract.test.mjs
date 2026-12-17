// Early, offline structure audit for the disposable PG16 source custody
// contract. Genuine privilege/transaction semantics are exercised separately
// by tests/pg16-supplemental.sh and tests/pg16-supplemental.mjs.
import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync,statSync} from "node:fs";
const sql=readFileSync(new URL("../migrations/disposable/uv022_supplemental.sql",
 import.meta.url),"utf8");
test("C009/F026/F048: supplemental SQL remains disposable-only with valid delimiter pairs",()=>{
 assert.match(sql,/current_database\(\)<>'uv022_offline'/);
 assert.match(sql,/current_setting\('server_version_num'\)/);
 assert.doesNotMatch(sql,/\bAS \$(?!\$)/);
 const delimiters=sql.match(/\$\$/g)||[];
 assert.equal(delimiters.length%2,0);
 assert.equal(delimiters.length,16);
 assert.doesNotMatch(sql,/\bCREATE ROLE\b/i);
 assert.doesNotMatch(sql,/\bGRANT\s+(?:ALL|SUPERUSER)\b/i);
 assert.match(sql,/ALTER FUNCTION uv022_test\.claim_supplemental_original\(text\) OWNER TO uv022_fixture_owner/);
 assert.match(sql,/REVOKE ALL ON uv022_test\.supplemental_plan,uv022_test\.supplemental_attempt,uv022_test\.supplemental_original FROM PUBLIC/);
});
test("C+D/S019/F015: one-use claims and no-raw paths register existing retirement before HTTP",()=>{
 const start=sql.indexOf("CREATE FUNCTION uv022_test.claim_supplemental_original");
 const end=sql.indexOf("CREATE FUNCTION uv022_test.store_supplemental_original");
 assert.ok(start>0&&end>start);
 const claim=sql.slice(start,end);
 assert.match(claim,/INSERT INTO uv022_test\.supplemental_attempt/);
 assert.match(claim,/INSERT INTO uv022_test\.temporary_original/);
 assert.match(claim,/IF EXISTS\(SELECT 1 FROM uv022_test\.supplemental_attempt/);
 assert.ok(claim.indexOf("INSERT INTO uv022_test.temporary_original")<
  claim.indexOf("RETURN jsonb_build_object('status','ADMITTED_ONE_GET'"));
 const store=sql.slice(end,sql.indexOf("CREATE FUNCTION uv022_test.read_supplemental_original"));
 assert.doesNotMatch(store,/INSERT INTO uv022_test\.temporary_original/);
 assert.match(store,/NOT EXISTS\(SELECT 1 FROM uv022_test\.temporary_original/);
 assert.match(store,/sha256\(p_body\)/);
 const planPurge=sql.slice(sql.indexOf("CREATE FUNCTION uv022_test.purge_supplemental_plan_after_expiry"));
 assert.match(planPurge,/AFTER DELETE ON uv022_test\.temporary_original/);
 assert.match(planPurge,/DELETE FROM uv022_test\.supplemental_plan/);
 assert.match(planPurge,/ALTER TABLE uv022_test\.supplemental_attempt OWNER TO uv022_fixture_owner/);
});
test("F026/F029: custody reader uses independent fresh DB clock and excludes expired source",()=>{
 const read=sql.slice(sql.indexOf("CREATE FUNCTION uv022_test.read_supplemental_original"),
  sql.indexOf("CREATE FUNCTION uv022_test.purge_supplemental_plan_after_expiry"));
 assert.match(read,/clock_timestamp\(\),o\.response_bytes/);
 assert.match(read,/o\.fetched_at,\s*clock_timestamp\(\),o\.response_bytes/);
 assert.match(read,/t\.hard_deadline_at>clock_timestamp\(\)/);
 assert.match(read,/NOT t\.mutation_uncertain/);
 assert.doesNotMatch(read,/o\.committed_at,o\.response_bytes/);
 assert.match(sql,/ORDER BY p\.ends_at,p\.request_sha256 LIMIT 1/);
 assert.match(sql,/CREATE FUNCTION uv022_test\.retire_unclaimed_supplemental_plans/);
 assert.match(sql,/CREATE FUNCTION uv022_test\.read_unclaimed_supplemental_expiry_status/);
 assert.match(sql,/GRANT EXECUTE ON FUNCTION uv022_test\.read_unclaimed_supplemental_expiry_status\(text\) TO uv022_fixture_reader/);
 assert.match(sql,/p\.claimed_at IS NULL/);
 assert.match(sql,/GRANT EXECUTE ON FUNCTION uv022_test\.retire_unclaimed_supplemental_plans\(text,integer\) TO uv022_fixture_retention/);
});

test("C009: original disposable PostgreSQL 16 shell entrypoint retains executable permission",()=>{
 const m=statSync(new URL("./pg16.sh",import.meta.url)).mode;
 assert.notEqual(m&0o111,0,"PG16 runner executable bit lost during a GitHub tree update");
});

test("S008/S040/F048: SOURCE claim and exact original write use study-before-plan locks, matching due-only retention",()=>{
 const claim=sql.slice(sql.indexOf("CREATE FUNCTION uv022_test.claim_supplemental_original"),
  sql.indexOf("CREATE FUNCTION uv022_test.store_supplemental_original"));
 const store=sql.slice(sql.indexOf("CREATE FUNCTION uv022_test.store_supplemental_original"),
  sql.indexOf("CREATE FUNCTION uv022_test.read_supplemental_original"));
 for(const fn of [claim,store]){
  const study=fn.indexOf("WHERE id=scoped_study FOR SHARE");
  const plan=fn.indexOf("WHERE request_sha256=p_sha AND study_id=scoped_study FOR UPDATE");
  assert.ok(study>=0&&plan>study,"Lock study before scoped plan, never the reverse");
  assert.match(fn,/SELECT study_id INTO scoped_study FROM uv022_test\.supplemental_plan/);
  assert.doesNotMatch(fn,/WHERE request_sha256=p_sha FOR UPDATE/);
 }
 const retire=sql.slice(sql.indexOf("CREATE FUNCTION uv022_test.retire_unclaimed_supplemental_plans"),
  sql.indexOf("CREATE FUNCTION uv022_test.read_unclaimed_supplemental_expiry_status"));
 assert.ok(retire.indexOf("WHERE s.id=p_study FOR SHARE")<retire.indexOf("FOR UPDATE OF p SKIP LOCKED"));
});
