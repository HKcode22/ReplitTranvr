import {test} from "node:test";
import assert from "node:assert/strict";
import audit from "../scripts/v39_phase6_owner_daily_science_audit.cjs";
const {readReleaseWindowExposure}=audit;
const manifest="a".repeat(64),start="2026-12-14T03:55:20.000Z",observed="2026-12-14T05:00:05.452Z";
const row=(exposure,window_state,prepared,reserved,bound,extra={})=>({exposure,window_state,run_day_index:18,horizon:"T-6h",
 prepared,reserved,bound,unreserved:prepared-reserved,reserved_without_original:reserved-bound,binding_without_reservation:0,...extra});
test("historical missing reservations and future queries do not demonstrate a new release failure",async()=>{
 let n=0;
 const db={query:async(sql,args)=>{n++;assert.deepEqual(args,[manifest,start]);assert.match(sql,/hard_latest_dispatch_utc<\$2::timestamptz/);assert.match(sql,/planned_dispatch_utc>=\$2::timestamptz/);assert.match(sql,/transaction_timestamp\(\)/);assert.doesNotMatch(sql,/\b(INSERT|UPDATE|DELETE|ALTER|DROP)\b/i);
 return {rows:[row("BEFORE_BOUNDARY","ELAPSED",2368,940,593),row("ON_OR_AFTER_BOUNDARY","FUTURE",256,0,0)]}}};
 const a=await readReleaseWindowExposure(db,manifest,observed,start);
 assert.equal(n,1);assert.equal(a.exposureStatus,"NO_POST_BOUNDARY_PREPARED_WINDOW_DUE");
 assert.deepEqual(a.counts,{beforeBoundary:2368,crossingBoundary:0,afterBoundaryElapsed:0,afterBoundaryOpen:0,afterBoundaryFuture:256,afterBoundaryElapsedUnreserved:0,afterBoundaryElapsedBound:0});
 assert.equal(a.ownerBoundaryNotVerifiedExecutableProvenance,true);assert.equal(a.preparedNotSignedAdmission,true);assert.equal(a.providerCalls,0);
});
test("crossing windows excluded from new release denominator; open is not elapsed",async()=>{
 const db={query:async()=>({rows:[row("CROSSES_BOUNDARY","ELAPSED",4,0,0),row("ON_OR_AFTER_BOUNDARY","ELAPSED",16,12,9),row("ON_OR_AFTER_BOUNDARY","OPEN",4,0,0),row("ON_OR_AFTER_BOUNDARY","FUTURE",12,0,0)]})};
 const a=await readReleaseWindowExposure(db,manifest,observed,start);
 assert.equal(a.exposureStatus,"POST_BOUNDARY_PREPARED_WINDOWS_DUE");assert.equal(a.counts.crossingBoundary,4);
 assert.equal(a.counts.afterBoundaryElapsed,16);assert.equal(a.counts.afterBoundaryElapsedUnreserved,4);
 assert.equal(a.counts.afterBoundaryOpen,4);assert.equal(a.counts.afterBoundaryFuture,12);
});
test("invalid, noncanonical, or future boundary refuses without a DB query",async()=>{
 const db={query:async()=>{throw Error("UNEXPECTED_DB_QUERY")}};
 for(const value of ["","2026-12-14","2026-12-14T03:55:20Z","2026-12-14T05:00:05.453Z","2026-02-30T00:00:00.000Z"])
  await assert.rejects(readReleaseWindowExposure(db,manifest,observed,value),/OWNER_RELEASE_OBSERVATION_BOUNDARY/);
});
test("inconsistent funnel counts fail instead of silently producing a rate",async()=>{
 const db={query:async()=>({rows:[row("ON_OR_AFTER_BOUNDARY","ELAPSED",4,3,2,{unreserved:2})]})};
 await assert.rejects(readReleaseWindowExposure(db,manifest,observed,start),/OWNER_RELEASE_EXPOSURE_COUNTS/);
});
