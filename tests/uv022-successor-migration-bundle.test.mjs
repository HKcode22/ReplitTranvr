import test from "node:test";
import assert from "node:assert/strict";
import {compileDisabledSuccessorMigration,verifyDisabledSuccessorMigration} from "../scripts/uv022-successor-migration-bundle.mjs";
const predecessor={manifestSha256:"a".repeat(64),calendarSha256:"b".repeat(64)},successor={manifestSha256:"c".repeat(64),calendarSha256:"d".repeat(64)};
const rollover={predecessorServiceEndUtc:"2026-12-27T04:00:00.000Z",successorAuthorizationId:"UV022-C2-ROLLOVER-01",revokedAtUtc:"2026-12-27T02:00:00.000Z",authorizedAtUtc:"2026-12-27T02:00:01.000Z",predecessor:{authorizationId:"UV022-C1-ORIGINAL",configSha256:"e".repeat(64),codeSha40:"1".repeat(40)},successor:{config_hash:"f".repeat(64),code_sha:"2".repeat(40),schema_version:"v39",phase6_start_date:"2027-01-02",predecessor_evidence_ids:["fixture-only"],alert_cap_per_parent_day:1900,unsettled_burst_margin_credits:10,protected_alert_floor:1000,start_admission_tolerance_seconds:60,phase6_alert_spend_ceiling:50000,daily_soft_stop_margin_credits:30,production_reconcile_tolerance_credits:0,safety_watchdog_poll_ms:1000,settlement_initial_wait_seconds:1,settlement_poll_interval_seconds:2,settlement_stable_read_count:3,settlement_timeout_seconds:10}};
test("G11/G16 combine exact existing DDL under one disabled owner transaction",()=>{
 const args={predecessor,successor,rollover},x=compileDisabledSuccessorMigration(args);
 assert.equal(x.groups.length,5);assert.equal(x.paidGo,false);assert.equal(x.commissioned,false);
 assert.equal(Object.getOwnPropertyDescriptor(x,"privateSql").enumerable,false);
 assert.match(x.privateSql,/^BEGIN;\n/);assert.match(x.privateSql,/COMMIT;\n$/);
 assert(x.privateSql.indexOf("UV022_ROLLOVER_EXISTING_NON_SUPERUSER_OWNER_REQUIRED")<x.privateSql.indexOf("ALTER TABLE"));
 assert(x.privateSql.indexOf("CREATE TABLE clean.uv022_cycle_authority_history_v39")<x.privateSql.indexOf("SET cycle_namespace=2"));
 assert.doesNotMatch(x.privateSql,/SET enabled=true|CREATE ROLE|SET ROLE/);
 assert.equal(verifyDisabledSuccessorMigration(args,x.scopeSha256,x.sqlSha256).sqlSha256,x.sqlSha256);
 assert.throws(()=>verifyDisabledSuccessorMigration({...args,rollover:{...rollover,successor:{...rollover.successor,phase6_alert_spend_ceiling:49999}}},x.scopeSha256,x.sqlSha256),/REVIEW_BYTES_DRIFT/);
 assert.throws(()=>compileDisabledSuccessorMigration({...args,successor:predecessor}));
 assert.throws(()=>verifyDisabledSuccessorMigration(args,"0".repeat(64),x.sqlSha256),/REVIEW_BYTES_DRIFT/);
});
