import {describe,it,expect} from "vitest";
import {readFileSync} from "node:fs";
import {projectG3ReadOnlyCounts,projectG3ScienceFunnel,readG3ScienceFunnel,projectG3ReadOnlyFailure} from "../scripts/v39_phase6_gate3_owner_readonly_live_census_v39.mjs";
const at=new Date("2026-11-22T09:45:00.000Z");
describe("Gate3 owner-only live read-only no-provider private census",()=>{
 it("aggregates bounded metadata, never source values, flight identities or raw packets",()=>{
  expect(projectG3ReadOnlyCounts([
   {kind:"SOURCE_QUERY_PACKET",count:6,due:1,within_one_hour:2,earliest_deadline:new Date("2026-11-22T09:30:00.000Z")},
   {kind:"PHASE7_SIGNED_REVIEW",count:3,due:0,within_one_hour:1,earliest_deadline:new Date("2026-11-22T10:20:00.000Z")}
  ],at)).toEqual({privatePacketRows:9,duePackets:1,nearDeadlinePackets:3,groups:[
   {kind:"SOURCE_QUERY_PACKET",count:6,due:1,withinOneHour:2,earliestSignedDeadlineUtc:"2026-11-22T09:30:00.000Z"},
   {kind:"PHASE7_SIGNED_REVIEW",count:3,due:0,withinOneHour:1,earliestSignedDeadlineUtc:"2026-11-22T10:20:00.000Z"}
  ]});
 });
 it("cannot accept unknown or forged census groups or overflow",()=>{
  const good={kind:"SOURCE_QUERY_PACKET",count:2,due:1,within_one_hour:1,earliest_deadline:null};
  for(const bad of [
   {kind:"SOURCE QUERY",count:2,due:1,within_one_hour:1,earliest_deadline:null},
   {...good,due:3},{...good,within_one_hour:2},{...good,count:0},
   {...good,earliest_deadline:"invalid"},{...good,count:3.5}
  ])expect(()=>projectG3ReadOnlyCounts([bad],at)).toThrow();
  expect(()=>projectG3ReadOnlyCounts([good,good],at)).toThrow();
  expect(()=>projectG3ReadOnlyCounts(Array.from({length:25},(_,i)=>({...good,kind:"K"+String(i).padStart(2,"0")})),at)).toThrow();
 });
 it("production census source contains no data modifications or provider client",()=>{
  const raw=readFileSync("scripts/v39_phase6_gate3_owner_readonly_live_census_v39.mjs","utf8");
  expect(raw).toContain("BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY");
  expect(raw).toContain("ROLLBACK");
  expect(raw).not.toMatch(/\b(?:INSERT INTO|UPDATE clean[.]|DELETE FROM|TRUNCATE TABLE|CREATE TABLE|DROP TABLE)\b/);
  expect(raw).not.toMatch(/fetch\s*\(|axios\s*\(|AERODATABOX_API_KEY/);
 });
});

describe("F026/F003 owner science funnel only aggregate exact binding and task counts",()=>{
 const source={run_day_index:17,horizon:"T-6h",slot_id:"HUB",registered:16,prearmed:2,reserved:2,bound:1,geometry_mismatches:0,unknown_timezones:0,subminute_frames:0,
  elapsed_unreserved:4,upcoming_unarmed_90m:3,planned_first:"2026-12-13T09:45:00.000Z",planned_last:"2026-12-13T13:30:00.000Z",next_unreserved:"2026-12-13T10:30:00.000Z"};
 const task={run_day_index:17,horizon:"T-6h",slot_id:"HUB",tasks:5,verified:1,missed:1,quarantined:3,unfinished:0,
  bound_queries_with_tasks:1,bound_queries_with_verified_exact_snapshot:1,
  verified_exact_snapshot:1,quarantined_unique_snapshot:1,quarantined_no_snapshot:1,quarantined_ambiguous_snapshot:1};
 it("projects independent denominators and no source identity",()=>{
  const r=projectG3ScienceFunnel([{...source,private:"never-return-me"}],[{...task,private:"never-return-me"}],16,18);
  expect(r.source[0]).toMatchObject({registered:16,bound:1,elapsedUnreserved:4,upcomingUnarmed90m:3,
   boundQueriesWithPreTasks:1,boundQueriesWithoutPreTasks:0,boundQueriesWithVerifiedExactSnapshot:1});
  const missing=projectG3ScienceFunnel([{...source,bound:2}],[task],16,18);
  expect(missing.source[0]).toMatchObject({bound:2,boundQueriesWithPreTasks:1,boundQueriesWithoutPreTasks:1});
  expect(projectG3ScienceFunnel([source],[],16,18).source[0]).toMatchObject({boundQueriesWithPreTasks:0,boundQueriesWithoutPreTasks:1,boundQueriesWithVerifiedExactSnapshot:0});
  expect(r.tasks[0]).toMatchObject({tasks:5,verifiedExactSnapshot:1,quarantinedUniqueSnapshot:1,quarantinedNoSnapshot:1,quarantinedAmbiguousSnapshot:1});
  expect(r.source[0]).toMatchObject({signedLocalGeometryMismatches:0,unknownPostgresTimezone:0,subminuteLocalProjection:0});
  expect(projectG3ScienceFunnel([{...source,subminute_frames:3}],[task],16,18).source[0]).toMatchObject({signedLocalGeometryMismatches:0,subminuteLocalProjection:3});
  expect(projectG3ScienceFunnel([{...source,geometry_mismatches:2,unknown_timezones:1}],[task],16,18).source[0]).toMatchObject({signedLocalGeometryMismatches:2,unknownPostgresTimezone:1});
  expect(r.localGeometryOnlyNotProviderCoverageProof).toBe(true);
  expect(r.cutoffSafeCreatedAtNotIndependentCommitEvidence).toBe(true);
  expect(r.quarantineReconciliationAuthorized).toBe(false);
  expect(JSON.stringify(r)).not.toContain("never-return-me");
 });
 it("refuses bad group, range, overlapping or inconsistent counts",()=>{
  for(const bad of [{...source,bound:3},{...source,geometry_mismatches:17},{...source,subminute_frames:17},{...source,unknown_timezones:1},{...source,elapsed_unreserved:15},{...source,upcoming_unarmed_90m:11},{...source,next_unreserved:"2026-12-13T15:00:00.000Z"},{...source,slot_id:"unknown"}])
   expect(()=>projectG3ScienceFunnel([bad],[task],16,18)).toThrow();
  for(const bad of [{...task,verified_exact_snapshot:2},{...task,quarantined_no_snapshot:2},{...task,unfinished:1},{...task,slot_id:"MID_A"},{...task,bound_queries_with_tasks:2},{...task,bound_queries_with_verified_exact_snapshot:0},{...task,bound_queries_with_verified_exact_snapshot:2}])
   expect(()=>projectG3ScienceFunnel([source],[bad],16,18)).toThrow();
  expect(()=>projectG3ScienceFunnel([source,source],[task],16,18)).toThrow();
  expect(()=>projectG3ScienceFunnel([source],[task],1,31)).toThrow();
 });
 it("reads only parameterized metadata aggregates in bounded scope",async()=>{
  const calls:{sql:string;args:unknown[]}[]=[];
  const c={query:async(sql:string,args:unknown[])=>{calls.push({sql,args});return {rows:calls.length===1?[source]:[task]};}};
  const m="a".repeat(64),now="2026-12-13T08:00:00.000Z";
  const out=await readG3ScienceFunnel(c,m,16,18,now);
  expect(out.source).toHaveLength(1);expect(out.tasks).toHaveLength(1);
  expect(calls.map(c=>c.args)).toEqual([[m,16,18,now],[m,16,18]]);
  expect(calls[0].sql).toContain("AT TIME ZONE tz.name");
  expect(calls[0].sql).toContain("pg_timezone_names");
  expect(calls[1].sql).toContain("count(DISTINCT query_digest)::int bound_queries_with_tasks");
  expect(calls[1].sql).toContain("f.created_at<t.prediction_cutoff_utc");
  expect(calls[1].sql).toContain("f.fids_response_hash=t.source_response_sha256");
  expect(calls[1].sql).toContain("f.population_query_id=b.population_query_id::text");
  expect(calls[1].sql).not.toContain("payload_bytes");
  expect(calls.every(x=>x.sql.trimStart().startsWith("WITH q AS"))).toBe(true);
 });
 it("reports fixed failing stage and SQLSTATE but never credentials or exception text",async()=>{
  const secret="never-output-sensitive-connection";
  const e=Object.assign(Error(secret),{code:"42883"});
  expect(projectG3ReadOnlyFailure("TASK_FUNNEL",e)).toEqual({status:"HOLD_P6_GATE3_READONLY",stage:"TASK_FUNNEL",code:"42883",providerCalls:0,databaseWrites:0});
  expect(JSON.stringify(projectG3ReadOnlyFailure(secret,{code:secret}))).not.toContain(secret);
  const stages:string[]=[];
  const c={query:async()=>{if(stages.at(-1)==="TASK_FUNNEL")throw e;return {rows:[source]};}};
  await expect(readG3ScienceFunnel(c,"a".repeat(64),16,18,"2026-12-13T08:00:00.000Z",x=>stages.push(x))).rejects.toBe(e);
  expect(stages).toEqual(["SOURCE_FUNNEL","TASK_FUNNEL"]);
 });
});
