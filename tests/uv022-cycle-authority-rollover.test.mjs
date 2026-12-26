import {test} from "node:test";
import assert from "node:assert/strict";
import {buildCycleAuthorityRolloverCandidate} from "../scripts/uv022-cycle-authority-rollover.mjs";
const c1={manifestSha256:"a".repeat(64),calendarSha256:"b".repeat(64)},c2={manifestSha256:"c".repeat(64),calendarSha256:"d".repeat(64)};
const good={predecessorServiceEndUtc:"2026-12-27T04:00:00.000Z",successorAuthorizationId:"UV022-C2-ROLLOVER-01",revokedAtUtc:"2026-12-27T02:00:00.000Z",authorizedAtUtc:"2026-12-27T02:00:01.000Z",
 predecessor:{authorizationId:"UV022-C1-ORIGINAL",configSha256:"e".repeat(64),codeSha40:"1".repeat(40)},
 successor:{config_hash:"f".repeat(64),code_sha:"2".repeat(40),schema_version:"v39",phase6_start_date:"2027-01-02",predecessor_evidence_ids:["fixture-only"],alert_cap_per_parent_day:1900,unsettled_burst_margin_credits:10,protected_alert_floor:1000,start_admission_tolerance_seconds:60,phase6_alert_spend_ceiling:50000,daily_soft_stop_margin_credits:30,production_reconcile_tolerance_credits:0,safety_watchdog_poll_ms:1000,settlement_initial_wait_seconds:1,settlement_poll_interval_seconds:2,settlement_stable_read_count:3,settlement_timeout_seconds:10}};
test("S190 rollover explicitly replaces every successor authority field and refuses superuser/impersonation",()=>{
 const sql=buildCycleAuthorityRolloverCandidate(c1,c2,good).join("\n");
 assert.match(sql,/current_user<>session_user/);assert.match(sql,/NOT r.rolsuper/);
 assert.match(sql,/LOCK TABLE clean.adb_phase6_authorization IN ACCESS EXCLUSIVE MODE NOWAIT/);
 assert.match(sql,/SET enabled=false, revoked_at_utc=/);
 assert.match(sql,/SET cycle_namespace=2/);
 for(const k of Object.keys(good.successor)){assert(sql.includes(k+"="),k);assert(sql.includes(k+" IS NOT DISTINCT FROM "),k)}
 assert.doesNotMatch(sql,/enabled=true|SECURITY DEFINER|GRANT |SET ROLE|CREATE ROLE|COMMIT|DROP |TRUNCATE/);
 assert(sql.indexOf("SET enabled=false, revoked_at_utc")<sql.indexOf("SET cycle_namespace=2"));
 assert.equal(sql,buildCycleAuthorityRolloverCandidate(c1,c2,good).join("\n"));
});
test("S190 rollover refuses incomplete, inherited, unsafe or injected authority fields",()=>{
 for(const x of [c1,{...c2,calendarSha256:c1.calendarSha256},{...c2,manifestSha256:"invalid"}])assert.throws(()=>buildCycleAuthorityRolloverCandidate(c1,x,good),/DISTINCT_SCOPE/);
 for(const id of [undefined,"","short","has a space","semi;colon","x".repeat(100)])assert.throws(()=>buildCycleAuthorityRolloverCandidate(c1,c2,{...good,successorAuthorizationId:id}),/SUCCESSOR_AUTHORIZATION_ID/);
 for(const bad of [{...good,revokedAtUtc:"not-a-date"},{...good,authorizedAtUtc:"2026-01-01T00:00:00.000Z"}])assert.throws(()=>buildCycleAuthorityRolloverCandidate(c1,c2,bad),/TIMESTAMP_ORDER/);
 for(const k of Object.keys(good.successor)){const x=structuredClone(good);delete x.successor[k];assert.throws(()=>buildCycleAuthorityRolloverCandidate(c1,c2,x),/EXACT_SUCCESSOR_FIELDS/,k)}
 for(const patch of [{alert_cap_per_parent_day:1800},{alert_cap_per_parent_day:1901},{phase6_start_date:"2026-12-27"},{predecessor_evidence_ids:["bad'"]},{phase6_alert_spend_ceiling:60000},{daily_soft_stop_margin_credits:0},{settlement_timeout_seconds:1},{schema_version:"other"}])assert.throws(()=>buildCycleAuthorityRolloverCandidate(c1,c2,{...good,successor:{...good.successor,...patch}}),/EXACT_SUCCESSOR_FIELDS/);
 assert.throws(()=>buildCycleAuthorityRolloverCandidate(c1,c2,{...good,predecessor:{...good.predecessor,authorizationId:good.successorAuthorizationId}}),/PREDECESSOR_IDENTITY/);
});
test("S282: switching before the predecessor ended is refused by the database unless the owner abandoned it",()=>{
 const sql=buildCycleAuthorityRolloverCandidate(c1,c2,good).join("\n");
 assert.match(sql,/UV022_ROLLOVER_PREDECESSOR_SERVICE_NOT_ENDED/);
 assert(sql.indexOf("PREDECESSOR_SERVICE_NOT_ENDED")<sql.indexOf("SET enabled=false"));
 const left=buildCycleAuthorityRolloverCandidate(c1,c2,{...good,ownerAbandonmentDeclaredAtUtc:"2026-12-26T00:00:00.000Z"}).join("\n");
 assert.doesNotMatch(left,/PREDECESSOR_SERVICE_NOT_ENDED/);
 assert.throws(()=>buildCycleAuthorityRolloverCandidate(c1,c2,{...good,predecessorServiceEndUtc:"2027-01-03T00:00:00.000Z"}),/SUCCESSOR_OVERLAPS_PREDECESSOR/);
 assert.throws(()=>buildCycleAuthorityRolloverCandidate(c1,c2,{...good,predecessorServiceEndUtc:undefined}),/SUCCESSOR_OVERLAPS_PREDECESSOR/);
 assert.throws(()=>buildCycleAuthorityRolloverCandidate(c1,c2,{...good,ownerAbandonmentDeclaredAtUtc:"2027-01-01T00:00:00.000Z"}),/ABANDONMENT_DECLARATION/);
});
