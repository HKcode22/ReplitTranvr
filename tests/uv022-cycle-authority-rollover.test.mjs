import {test} from "node:test";
import assert from "node:assert/strict";
import {buildCycleAuthorityRolloverCandidate} from "../scripts/uv022-cycle-authority-rollover.mjs";
const c1={manifestSha256:"a".repeat(64),calendarSha256:"b".repeat(64)},c2={manifestSha256:"c".repeat(64),calendarSha256:"d".repeat(64)};
const good={successorAuthorizationId:"UV022-C2-ROLLOVER-01",revokedAtUtc:"2026-12-27T02:00:00.000Z",authorizedAtUtc:"2026-12-27T02:00:01.000Z"};
test("S187 rollover candidate disables predecessor before transition and never enables the successor",()=>{
 const sql=buildCycleAuthorityRolloverCandidate(c1,c2,good).join("\n");
 assert.match(sql,/LOCK TABLE clean.adb_phase6_authorization IN ACCESS EXCLUSIVE MODE NOWAIT/);
 assert.match(sql,/UPDATE clean.adb_phase6_authorization SET enabled=false, revoked_at_utc='2026-12-27T02:00:00\.000Z' WHERE singleton_key AND cycle_namespace=1 AND manifest_sha256='a{64}' AND calendar_hash='b{64}' AND enabled/);
 assert.match(sql,/UPDATE clean.adb_phase6_authorization SET cycle_namespace=2, manifest_sha256='c{64}', calendar_hash='d{64}', authorization_id='UV022-C2-ROLLOVER-01', authorized_at_utc='2026-12-27T02:00:01\.000Z', revoked_at_utc=NULL, enabled=false WHERE singleton_key AND cycle_namespace=1/);
 assert.doesNotMatch(sql,/enabled=true/);
 assert.doesNotMatch(sql,/SECURITY DEFINER|GRANT |SET ROLE|CREATE ROLE|COMMIT|DROP |TRUNCATE/);
 const disableIndex=sql.indexOf("SET enabled=false, revoked_at_utc"),transitionIndex=sql.indexOf("SET cycle_namespace=2");
 assert.ok(disableIndex>=0&&transitionIndex>disableIndex,"disable step must precede the namespace transition");
});
test("S187 rollover candidate refuses non-distinct scope, bad id, and bad timestamp order",()=>{
 for(const x of [c1,{...c2,calendarSha256:c1.calendarSha256},{...c2,manifestSha256:"invalid"}])
  assert.throws(()=>buildCycleAuthorityRolloverCandidate(c1,x,good),/DISTINCT_SCOPE/);
 for(const id of [undefined,"","short","has a space","semi;colon","x".repeat(100)])
  assert.throws(()=>buildCycleAuthorityRolloverCandidate(c1,c2,{...good,successorAuthorizationId:id}),/SUCCESSOR_AUTHORIZATION_ID/);
 for(const bad of [{...good,revokedAtUtc:"not-a-date"},{...good,authorizedAtUtc:"2026-01-01T00:00:00.000Z"},{...good,revokedAtUtc:good.authorizedAtUtc,authorizedAtUtc:good.revokedAtUtc}])
  assert.throws(()=>buildCycleAuthorityRolloverCandidate(c1,c2,bad),/UV022_ROLLOVER_(TIMESTAMP_ORDER|SUCCESSOR_AUTHORIZATION_ID)/);
});
test("S187 rollover candidate is pure: same inputs produce identical SQL, no DB/network symbols",()=>{
 const a=buildCycleAuthorityRolloverCandidate(c1,c2,good).join("\n"),b=buildCycleAuthorityRolloverCandidate(c1,c2,good).join("\n");
 assert.equal(a,b);
 assert.doesNotMatch(a,/fetch\(|pg\.|Pool\(|connect\(/);
});
