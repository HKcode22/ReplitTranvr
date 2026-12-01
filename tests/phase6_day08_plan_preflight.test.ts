import {describe,it,expect} from "vitest";
import {readFileSync} from "node:fs";
import {DAY8_PLAN_PATH,inspectDay8Plan} from "../scripts/v39_phase6_day08_plan_preflight.mjs";

const reviewed=readFileSync(DAY8_PLAN_PATH);

describe("Day8 frozen plan preflight",()=>{
 it("is byte-bound and reports schedule only, never scientific or paid success",()=>{
  const result=inspectDay8Plan(reviewed);
  expect(result.status).toBe("EXACT_DAY8_SCHEDULE_PREFLIGHT_ONLY_NO_SOURCE_NO_PAID_GO");
  expect(result.runDayIndex).toBe(8);
  expect(result.expectedDrawType).toBe("PAIR_REPLAY");
  expect(result.templateCount).toBe(192);
  expect(result.horizons.map(x=>x.firstDispatchUtc)).toEqual([
   "2026-12-02T03:45:00.000Z","2026-12-02T21:45:00.000Z","2026-12-03T02:15:00.000Z"]);
  expect(result.horizons.map(x=>x.firstCutoffUtc)).toEqual([
   "2026-12-02T04:00:00.000Z","2026-12-02T22:00:00.000Z","2026-12-03T02:30:00.000Z"]);
  expect(result.horizons.map(x=>x.originalFirstPartitionLastPossibleCutoffUtc)).toEqual(["2026-12-02T06:00:00.000Z","2026-12-03T00:00:00.000Z","2026-12-03T04:30:00.000Z"]);
  expect(result.horizons.map(x=>[x.prearmOpensUtc,x.prearmClosesUtc])).toEqual([
   ["2026-12-02T02:15:00.000Z","2026-12-02T03:30:00.000Z"],
   ["2026-12-02T20:15:00.000Z","2026-12-02T21:30:00.000Z"],
   ["2026-12-03T00:45:00.000Z","2026-12-03T02:00:00.000Z"]]);
  for(const row of result.horizons){
   expect(row.maximumFirstWindowChildDispatches).toBe(4);
   expect(row.maximumFirstWindowApiUnits).toBe(8);
   expect(row.firstQueryKeys).toHaveLength(4);
   expect(new Set(row.firstQueryKeys).size).toBe(4);
  }
  expect(result.horizons.map(x=>x.firstPhysicalChargeDayUtc)).toEqual(["2026-12-02","2026-12-02","2026-12-03"]);
  expect(result.horizons.every(x=>x.firstWindowRestCategory==="FIDS_BASE_UNITS")).toBe(true);
  expect(result.maximumCombinedApiUnits).toBe(32);
  expect(result.signedDrawVerified).toBe(false);
  expect(result.identityEligibilityVerified).toBe(false);
  expect(result.packetBRowsVerified).toBe(0);
  expect(result.phase6PaidGo).toBe(false);
 });

 for(const [label,mutate] of [
  ["a changed cutoff",text=>text.replace("2026-12-02T04:00:00.000Z","2026-12-02T04:15:00.000Z")],
  ["a different run day",text=>text.replace('"runDayIndex":8','"runDayIndex":5')],
  ["a changed first slot",text=>text.replace("p6.d8.HUB.T-24h.s1.p1.r1","p6.d8.OTHER.T-24h.s1.p1.r1")]
 ] as const)it(`rejects ${label} before reporting a scope`,()=>{
  expect(()=>inspectDay8Plan(Buffer.from(mutate(reviewed.toString("utf8"))))).toThrow("HOLD_DAY8_PREFLIGHT_EXACT_REVIEWED_PLAN_BYTES");
 });

 it("rejects truncated planning bytes",()=>{
  expect(()=>inspectDay8Plan(Buffer.from("{}"))).toThrow("HOLD_DAY8_PREFLIGHT_EXACT_REVIEWED_PLAN_BYTES");
 });
});
