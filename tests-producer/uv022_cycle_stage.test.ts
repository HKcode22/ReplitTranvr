/** Offline: the committed Cycle 2 package must produce a stageable calendar,
 * and the runner must refuse anything that is not exactly what was approved. */
import {readFileSync} from "node:fs";
import {resolve} from "node:path";
import {describe,it,expect} from "vitest";
import {completeCycleStageInput} from "../server/collection/cycle-stage-input.mjs";
import {admitDatabaseUrl,admitStageEnvironment,buildStage,checkStage,runCycleStage,packageCodeShaFor,readLoginExpiries} from "../scripts/uv022-cycle-stage.mjs";

const root=resolve(__dirname,"..");
const settingsPath="config/phase6b/cycle-02/stage-settings.json";
const code="0".repeat(40);

describe("UV022 cycle staging",()=>{
 const stage=buildStage({root,settingsPath,codeSha40:code});

 it("builds the signed Cycle 2 package into a calendar both stage compilers accept",()=>{
  const {packet}=checkStage(stage);
  expect(stage.input.manifestSha256).toBe(stage.settings.signedManifestSha256);
  expect(packet.knownPairedAirportDays).toBe(10);
  expect(packet.unknownOrdinaryAirportDays).toBe(21);
  expect(packet.budget.cycleRestCeilingUnits).toBeLessThanOrEqual(50000);
  expect(new Set(stage.input.calendarDays.map((d:any)=>d.frozenDrawSeed)).size).toBe(31);
  // The first day comes from the calendar the settings name, so a moved cycle moves this.
  const first=JSON.parse(readFileSync(resolve(root,stage.settings.geometry),"utf8")).days[0].conservativeStartUtc;
  expect(stage.input.calendarDays[0].budgetDayId).toBe("p5-f8-"+first.slice(0,10).replaceAll("-","")+"-01");
 });

 it("is deterministic: the same committed files give the same two digests",()=>{
  const again=buildStage({root,settingsPath,codeSha40:code});
  expect([again.stageSha256,again.costSha256]).toEqual([stage.stageSha256,stage.costSha256]);
 });

 it("refuses a different manifest or different pair-airport bytes",()=>{
  const settings=stage.settings;
  const geometry=JSON.parse(readFileSync(resolve(root,settings.geometry),"utf8"));
  const pairSelectionBytes=readFileSync(resolve(root,settings.pairSelection));
  const base={...stage.input};
  const args={base,geometry,pairSelectionBytes,crossoverSeed:"a".repeat(64),settings,codeSha40:code};
  expect(()=>completeCycleStageInput({...args,settings:{...settings,signedManifestSha256:"b".repeat(64)}})).toThrow("NOT_THE_SIGNED_MANIFEST");
  expect(()=>completeCycleStageInput({...args,settings:{...settings,signedCalendarSha256:"b".repeat(64)}})).toThrow("NOT_THE_SIGNED_CALENDAR");
  expect(()=>completeCycleStageInput({...args,pairSelectionBytes:Buffer.concat([pairSelectionBytes,Buffer.from("\n")])})).toThrow("PAIR_SELECTION_NOT_THE_SIGNED_BASIS");
 });

 it("keeps the calendar, manifest and cost digests when only the code changes",async()=>{
  const later=buildStage({root,settingsPath,codeSha40:"b".repeat(40)});
  expect(later.stageSha256).not.toBe(stage.stageSha256);
  expect([later.costSha256,later.input.manifestSha256,later.input.calendarSha256])
   .toEqual([stage.costSha256,stage.input.manifestSha256,stage.input.calendarSha256]);
  // Until a calendar is staged the running commit is used; afterwards the staged one.
  for(const mode of ["preview","calendar"])expect(await packageCodeShaFor(mode,"b".repeat(40),async()=>code)).toBe("b".repeat(40));
  for(const mode of ["cost","readback","check-enable","enable"])expect(await packageCodeShaFor(mode,"b".repeat(40),async()=>code)).toBe(code);
  const nothing=async()=>{throw Error("UV022_CYCLE_STAGE_NOTHING_IS_STAGED")};
  expect(await packageCodeShaFor("check-enable","b".repeat(40),nothing)).toBe("b".repeat(40));
  await expect(packageCodeShaFor("enable","b".repeat(40),nothing)).rejects.toThrow("NOTHING_IS_STAGED");
 });

 it("refuses a switch-on with no signature before any database is opened",async()=>{
  const released={UV022_STAGE_MODE:"enable",UV022_STAGE_CODE_SHA:code,UV022_RELEASE_CODE_SHA:code};
  await expect(runCycleStage(released,{root,settingsPath,codeSha40:code})).rejects.toThrow("SIGNATURE_MISSING");
 });

 it("commits only the released code and the approved digest, with no provider key",async()=>{
  expect(()=>admitStageEnvironment({},"calendar")).toThrow("CODE_IS_NOT_THE_APPROVED_RELEASE");
  expect(()=>admitStageEnvironment({AERODATABOX_API_KEY:"x"},"preview")).toThrow("PROVIDER_KEY_PRESENT");
  const released={UV022_STAGE_MODE:"calendar",UV022_STAGE_CODE_SHA:code,UV022_RELEASE_CODE_SHA:code};
  await expect(runCycleStage(released,{root,settingsPath,codeSha40:code})).rejects.toThrow("STAGE_DIGEST_NOT_APPROVED");
  await expect(runCycleStage({...released,UV022_STAGE_MODE:"cost",UV022_APPROVED_STAGE_SHA256:stage.stageSha256},
   {root,settingsPath,codeSha40:code})).rejects.toThrow("COST_DIGEST_NOT_APPROVED");
 });

 it("accepts only the right TLS login for each step",()=>{
  const role="phase5_b0062_prelaunch_stage_prod20261113";
  const url="postgresql://"+role+":p@ep-x.neon.tech/neondb?sslmode=require";
  expect(admitDatabaseUrl(url,role)).toBe(url);
  expect(()=>admitDatabaseUrl(url,"another_login")).toThrow("WRONG_LOGIN_FOR_THIS_STEP");
  expect(()=>admitDatabaseUrl(url,null)).toThrow("READBACK_NEEDS_A_DIFFERENT_LOGIN");
  expect(()=>admitDatabaseUrl(url.replace("sslmode=require","sslmode=disable"),role)).toThrow("DATABASE_URL_NOT_TLS_NEONDB");
  expect(()=>admitDatabaseUrl(undefined,role)).toThrow("DATABASE_URL_MISSING");
 });
});

describe("login end dates",()=>{
  it("lists them from a read-only query and nothing else",async()=>{
    const seen:string[]=[];
    const pool={query:async(sql:string)=>{seen.push(sql);return {rows:[{rolname:"a_login",rolvaliduntil:new Date("2027-01-31T00:00:00.000Z")}]};}};
    expect(await readLoginExpiries(pool as never)).toEqual([{role:"a_login",expiresUtc:"2027-01-31T00:00:00.000Z"}]);
    expect(seen[0]).toMatch(/^SELECT rolname,rolvaliduntil FROM pg_roles /);
  });
});
