import {test} from "node:test";
import assert from "node:assert/strict";
import {buildCycleAuthorityHistoryCandidate} from "../scripts/uv022-cycle-authority-history.mjs";
const c1={manifestSha256:"a".repeat(64),calendarSha256:"b".repeat(64)},c2={manifestSha256:"c".repeat(64),calendarSha256:"d".repeat(64)};
test("S174 authority history candidate requires distinct exact scope and cannot independently enable successor",()=>{
 const sql=buildCycleAuthorityHistoryCandidate(c1,c2).join("\n");
 assert.match(sql,/LOCK TABLE clean.adb_phase6_authorization IN ACCESS EXCLUSIVE MODE NOWAIT/);
 assert.match(sql,/OLD.enabled OR OLD.revoked_at_utc IS NULL/);
 assert.match(sql,/OR NEW.enabled OR NEW.revoked_at_utc IS NOT NULL/);
 assert.match(sql,/to_jsonb\(OLD\)/);
 assert.match(sql,/BEFORE UPDATE OR DELETE OR TRUNCATE/);
 assert.doesNotMatch(sql,/SECURITY DEFINER|GRANT |SET ROLE|CREATE ROLE|COMMIT|UPDATE clean.adb_phase6_authorization SET/);
 for(const x of [c1,{...c2,calendarSha256:c1.calendarSha256},{...c2,manifestSha256:"invalid"},{...c2,extra:true}])assert.throws(()=>buildCycleAuthorityHistoryCandidate(c1,x),/DISTINCT_SCOPE/);
});
