import {describe,it,expect} from "vitest";
import {createHash} from "node:crypto";
import type {Pool} from "pg";
import {resolveP6DailyAirportTimezoneCatalog as resolve,produceP6DelegatedDailySourceReview} from "../server/lib/disruption/phase6DelegatedDailySourceReviewProducer_v39";
const hubs=[{icao:"WSSS",ianaTimezone:"Asia/Singapore"},{icao:"OMAA",ianaTimezone:"Asia/Dubai"},{icao:"YSSY",ianaTimezone:"Australia/Sydney"},{icao:"SKBO",ianaTimezone:"America/Bogota"}];
describe("reviewed compact airport timezone mapping",()=>{
 it("preserves the exact legacy mapping",()=>{
  const groups=hubs.map(f=>({ianaTimezone:f.ianaTimezone,icaos:[f.icao]}));
  expect([...resolve({airportTimezoneGroups:groups})]).toEqual([...resolve({airportFrames:hubs})]);
 });
 it("fits a synthetic full-size catalog within the existing policy byte limit",()=>{
  const icaos=Array.from({length:1018},(_,i)=>"Z"+String.fromCharCode(65+Math.floor(i/676),65+Math.floor(i/26)%26,65+i%26));
  const compact={airportTimezoneGroups:[{ianaTimezone:"UTC",icaos}]};
  const legacy={airportFrames:icaos.map(icao=>({icao,ianaTimezone:"UTC"}))};
  expect(resolve(compact).size).toBe(1018);
  expect([...resolve(compact)]).toEqual([...resolve(legacy)]);
  expect(Buffer.byteLength(JSON.stringify(compact))).toBeLessThan(8000);
  expect(Buffer.byteLength(JSON.stringify(legacy))).toBeGreaterThan(35000);
 });
 it("rejects dual, absent, duplicate and invalid timezone catalogs",()=>{
  const g={ianaTimezone:"UTC",icaos:["AAAA","BBBB","CCCC","DDDD"]};
  expect(()=>resolve({})).toThrow();
  expect(()=>resolve({airportFrames:hubs,airportTimezoneGroups:[g]})).toThrow();
  expect(()=>resolve({airportTimezoneGroups:[g,{ianaTimezone:"Asia/Dubai",icaos:["AAAA"]}]})).toThrow();
  expect(()=>resolve({airportTimezoneGroups:[{...g,ianaTimezone:"not/a-zone"}]})).toThrow();
  expect(()=>resolve({airportTimezoneGroups:[g,{ianaTimezone:"UTC",icaos:["EEEE"]}]})).toThrow();
 });
});

describe("S037 delegated daily producer restricted snapshot cleanup",()=>{
 const sha=(b:Buffer)=>createHash("sha256").update(b).digest("hex");
 const day=2,code="f".repeat(40),clock="2030-01-01T00:00:00.000Z";
 const plan=Buffer.from(JSON.stringify({schema:"v39.phase6.reviewed-future-day-source-plan.v1",
  runDayIndex:day,expectedServiceStartUtc:"2030-01-02T00:00:00.000Z",expectedDrawType:"NEW_TEMPLATE",
  pairedIcaos:null,reviewedOrdinaryDayEnvelope:{},reviewedSegmentedSource:{},reviewedRefreshTiming:{},
  templates:Array.from({length:12},()=>({runDayIndex:day}))}));
 const policy=Buffer.from(JSON.stringify({schema:"v39.phase6.delegated-daily-source-review-policy.v1",
  delegatedDailyPacketProductionApproved:true,approvedCodeSha:code,
  ...Object.fromEntries(["manifestSha256","calendarSha256","configSha256","frameSha256","releaseSha256",
   "rightsSha256","providerContractSha256","reviewedCategoryBudgetSha256","reviewed31DaySourceRequestGridSha256"].map(k=>[k,"a".repeat(64)])),
  expectedPrepareRole:"phase5_fids_prepare_prod_20261107",maxQueriesPerDay:192,
  dailyRestCeiling:1900,cycleRestCeiling:50000,minimumProtectedFloor:1000,
  providerApiVersion:"v1",fidsProtocolVersion:"v1",airportFrames:hubs,
  validFromUtc:"2029-12-31T00:00:00.000Z",validUntilUtc:"2030-02-01T00:00:00.000Z",
  dayPlanSha256s:Array.from({length:31},(_,i)=>({runDayIndex:i+1,
   sha256:i+1===day?sha(plan):sha(Buffer.from("fixture-day-"+(i+1)))}))}));
 const pins={independent31DayDelegationPolicyApproved:true as const,
  noProviderCredentialsInReviewer:true as const,existingPaidDispatchApproved:false as const,
  expectedReviewedMainSha:code,expectedRunDayIndex:day,expectedPolicySha256:sha(policy)};
 for(const scenario of [
  {faults:["begin"],expected:"CI_BEGIN",discard:false,steps:["begin","rollback"]},
  {faults:["timeout"],expected:"CI_TIMEOUT",discard:false,steps:["begin","timeout","rollback"]},
  {faults:[],expected:"RESTRICTED_REVIEWER_OR_POLICY_CLOCK",discard:false,steps:["begin","timeout","identity","rollback"]},
  {faults:["rollback"],expected:"REVIEWER_ROLLBACK_UNVERIFIED",discard:true,steps:["begin","timeout","identity","rollback"]},
  {faults:["begin","rollback"],expected:"REVIEWER_ROLLBACK_UNVERIFIED",discard:true,steps:["begin","rollback"]}
 ]){
  it("does not reuse or continue an uncertain snapshot: "+(scenario.faults.join("+")||"invalid identity"),async()=>{
   const statements:string[]=[],releases:boolean[]=[];let checkouts=0;
   const pool={connect:async()=>{
    checkouts++;
    if(checkouts!==1)throw Error("UNEXPECTED_SECOND_CHECKOUT");
    return {query:async(sql:string)=>{
     const step=sql.startsWith("BEGIN")?"begin":sql.startsWith("SET LOCAL")?"timeout":
      sql.startsWith("SELECT current_database()")?"identity":sql==="ROLLBACK"?"rollback":"unexpected";
     statements.push(step);
     if(step==="unexpected")throw Error("UNEXPECTED_QUERY");
     if(step==="timeout")expect(sql).toBe("SET LOCAL statement_timeout='12000ms'; SET LOCAL lock_timeout='2000ms'");
     if(scenario.faults.includes(step))throw Error("CI_"+step.toUpperCase());
     return {rowCount:1,rows:step==="identity"?[{db:"neondb",actor:"wrong-role",ver:160000,ro:"on",replica:false,at:clock,paid:false}]:[]};
    },release:(discard?:boolean)=>releases.push(discard===true)};
   }} as unknown as Pick<Pool,"connect">;
   await expect(produceP6DelegatedDailySourceReview({readPool:pool,policyBytes:policy,dayPlanBytes:plan,pins}))
    .rejects.toThrow(scenario.expected);
   expect(checkouts).toBe(1);expect(statements).toEqual(scenario.steps);
   expect(releases).toEqual([scenario.discard]);
  });
 }
});
