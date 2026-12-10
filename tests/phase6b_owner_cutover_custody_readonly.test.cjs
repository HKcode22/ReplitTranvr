"use strict";
const test=require("node:test"),assert=require("node:assert/strict");
const {summarizeCustody,TASK_SQL}=require("../scripts/v39_phase6b_owner_cutover_custody_readonly.cjs");
const row=(state,disposition,tasks=1,ref=0,verified=0,isolated=0,horizon="T-24h",live=0)=>({horizon,state,disposition,tasks,tasks_with_snapshot_ref:ref,linked_cutoff_safe_verified:verified,quarantined_expired_isolated:isolated,quarantined_live_source_isolated:live});
const cases=[
 ["empty census",[],0,true],
 ["verified", [row("VERIFIED_ON_TIME","VERIFIED_LINKED",3,3,3)],0,true],
 ["missed",[row("MISSED","MISSED_NO_REF",2)],0,true],
 ["isolated quarantine",[row("QUARANTINED","QUARANTINED_EXPIRED_ISOLATED",2,0,0,2)],0,true],
 ["new main isolated live source quarantine",[row("QUARANTINED","QUARANTINED_LIVE_SOURCE_ISOLATED",6,0,0,0,"T-90m",6)],0,true],
 ["mixed isolated quarantine",[row("QUARANTINED","QUARANTINED_LIVE_SOURCE_ISOLATED",2,0,0,0,"T-90m",2),row("QUARANTINED","QUARANTINED_EXPIRED_ISOLATED",1,0,0,1,"T-90m")],0,true],
 ["STOP",[],1,false],
 ["future ready",[row("READY","READY_UNSTARTED_FUTURE",2)],0,false],
 ["expired ready",[row("READY","READY_EXPIRED_REAPER_ELIGIBLE")],0,false],
 ["claimed",[row("CLAIMED","CLAIMED_LEASE_ACTIVE")],0,false],
 ["unknown",[row("WRITE_STARTED_UNKNOWN","UNKNOWN_LEASE_EXPIRED")],0,false],
 ["live quarantine",[row("QUARANTINED","QUARANTINED_SOURCE_STILL_LIVE")],0,false],
 ["quarantine with snapshot",[row("QUARANTINED","QUARANTINED_SNAPSHOT_EXISTS")],0,false],
 ["mixed quarantine",[row("QUARANTINED","QUARANTINED_EXPIRED_ISOLATED",1,0,0,1),row("QUARANTINED","QUARANTINED_SOURCE_STILL_LIVE")],0,false],
 ["missing verified link",[row("VERIFIED_ON_TIME","VERIFIED_LINK_MISSING_OR_UNSAFE",1,1,0)],0,false],
 ["missed with ref",[row("MISSED","MISSED_WITH_REF",1,1)],0,false],
 ["mixed good across horizons",[row("MISSED","MISSED_NO_REF"),row("VERIFIED_ON_TIME","VERIFIED_LINKED",2,2,2,0,"T-6h"),row("QUARANTINED","QUARANTINED_EXPIRED_ISOLATED",1,0,0,1,"T-90m")],0,true]
];
for(const [name,rows,stops,expected] of cases)test(name,()=>{const v=summarizeCustody(rows,stops);assert.equal(v.existingPausedTaskPredicatePass,expected);assert.equal(v.productionWrites,0);assert.equal(v.providerCalls,0);});
test("invalid or duplicate aggregate cannot pass",()=>{const good=row("MISSED","MISSED_NO_REF");for(const rows of [[good,good],[{...good,tasks:0}],[{...good,quarantined_expired_isolated:2}],[{...good,quarantined_live_source_isolated:2}],[{...good,horizon:"other"}],[{...good,disposition:"other"}]])assert.throws(()=>summarizeCustody(rows,0));});
test("SQL preserves exact existing quarantine proof and uses DB clock",()=>{assert.match(TASK_SQL,/source_expires_at_utc<=at/);assert.match(TASK_SQL,/first_write_started_at_utc<=lease_until_utc/);assert.match(TASK_SQL,/AND NOT has_candidate/);assert.match(TASK_SQL,/transaction_timestamp\(\)/);assert.doesNotMatch(TASK_SQL,/\b(?:UPDATE|DELETE|INSERT|TRUNCATE|ALTER)\b/i);});
