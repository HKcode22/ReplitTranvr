import test from "node:test";
import assert from "node:assert/strict";
import {createHash,createPublicKey,generateKeyPairSync} from "node:crypto";
import {switchCycleOn} from "../server/collection/cycle-switch.mjs";
import {assembleCalendarSignature} from "../scripts/uv022-owner-calendar-sign.mjs";

const {privateKey}=generateKeyPairSync("ed25519");
const keyPem=privateKey.export({type:"pkcs8",format:"pem"});
const signer=createHash("sha256").update(createPublicKey(privateKey).export({type:"spki",format:"der"})).digest("hex");
const input={phase6AuthorizationId:"AUTH-UV022-C02-x",manifestSha256:"a".repeat(64),calendarSha256:"b".repeat(64),
 configSha256:"c".repeat(64),codeSha40:"d".repeat(40),
 calendarDays:[{startUtc:"2027-01-06T00:00:00.000Z"},{startUtc:"2027-02-18T00:00:00.000Z"}]};
const signature=JSON.stringify(assembleCalendarSignature({signerKeyPem:keyPem,calendarDraftSha256:input.calendarSha256,
 manifestSha256:input.manifestSha256,excludedSignerFingerprints:[]}));
// Just enough of a database for the switch: what it asks, and one clock.
const pool=({now,onBefore,days=2})=>{
 const written=[];
 return {written,connect:async()=>({release(){},query:async(sql,params)=>{
  if(sql.includes("pg_try_advisory_xact_lock"))return {rows:[{ok:true}]};
  if(sql.includes("open_budget_days"))return {rows:[{incidents:0,open_budget_days:0,active_batches:0,open_subscriptions:0}]};
  if(sql.includes("clock_timestamp"))return {rows:[{t:new Date(now)}]};
  if(sql.includes("adb_phase6_calendar_day")&&sql.startsWith("SELECT count"))return {rows:[{n:2,mine:days}]};
  if(sql.includes("WHERE key LIKE"))return {rowCount:onBefore?1:0};
  if(sql.startsWith("UPDATE clean.adb_phase6_authorization"))return {rowCount:1};
  if(sql.startsWith("INSERT INTO clean.adb_collection_meta"))written.push(JSON.parse(params[1]));
  return {rows:[],rowCount:0};
 }})};
};
const on=(db,readback=async()=>{})=>switchCycleOn(db,{input,stageSha256:"e".repeat(64),signature,signerFingerprintSha256:signer,
 releaseCodeSha40:"f".repeat(40),readback,checkGuard:async()=>{}});

test("a stopped cycle can be switched on again mid-cycle, and only that",async()=>{
 await assert.rejects(on(pool({now:"2027-01-20T00:00:00Z",onBefore:false})),/TOO_LATE_FOR_DAY_1/);
 const db=pool({now:"2027-01-20T00:00:00Z",onBefore:true});
 assert.equal((await on(db)).status,"CYCLE_SWITCHED_ON");
 assert.equal(db.written[0].resume,true);
 await assert.rejects(on(pool({now:"2027-02-19T00:00:00Z",onBefore:true})),/THE_CYCLE_HAS_NO_WINDOW_LEFT/);
 const first=pool({now:"2026-12-29T00:00:00Z",onBefore:false});
 assert.equal((await on(first)).status,"CYCLE_SWITCHED_ON");
 assert.equal(first.written[0].resume,false);
});

test("resuming after collection does not rerun the nothing-collected comparison, but the calendar must be unchanged",async()=>{
 const collected=async()=>{throw Error("HOLD_EVIDENCE_ALREADY_EXISTS")};
 assert.equal((await on(pool({now:"2027-01-20T00:00:00Z",onBefore:true}),collected)).status,"CYCLE_SWITCHED_ON");
 await assert.rejects(on(pool({now:"2026-12-29T00:00:00Z",onBefore:false}),collected),/EVIDENCE_ALREADY_EXISTS/);
 await assert.rejects(on(pool({now:"2027-01-20T00:00:00Z",onBefore:true,days:1})),/CALENDAR_DAYS_CHANGED_WHILE_OFF/);
});
