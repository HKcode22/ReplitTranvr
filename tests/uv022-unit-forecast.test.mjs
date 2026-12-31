import test from "node:test";
import assert from "node:assert/strict";
import {unitForecast,readPlans} from "../scripts/uv022-unit-forecast.mjs";

const template=(at,horizon="T-6h")=>({horizon,scheduledRequestUtc:at,budgetDayUtc:at.slice(0,10),apiUnitsPerAttempt:2,maxAttempts:1});

test("units are counted into the billing month each request falls in, without paused horizons",()=>{
 const plans=[{templates:[template("2027-02-03T10:00:00.000Z"),template("2027-02-04T10:00:00.000Z"),template("2027-02-04T10:00:00.000Z","T-24h")]}];
 const out=unitForecast({plans,paused:["T-24h"],outcomePerDay:10,quota:100,firstResetUtc:"2027-01-04T02:00:00.000Z"});
 assert.deepEqual(out.map(p=>[p.collection,p.outcomes,p.leftForOthers]),[[2,0,98],[2,20,78]]);
 assert.throws(()=>unitForecast({plans,quota:0,firstResetUtc:"2027-01-04T02:00:00.000Z"}),/UV022_FORECAST_INPUT/);
});

test("the signed cycle fits the monthly quota",()=>{
 const out=unitForecast({plans:readPlans("config/phase6b/cycle-02"),paused:["T-24h"],quota:60000,firstResetUtc:"2027-01-04T02:21:00.000Z"});
 assert.ok(out.length>=1&&out.every(p=>p.needed>0&&p.leftForOthers>0),JSON.stringify(out));
});

test("pilot's worst case on a shared key is shown beside what this cycle needs",()=>{
 const plans=[{templates:[template("2027-01-10T10:00:00.000Z")]}];
 const [p]=unitForecast({plans,outcomePerDay:0,quota:60000,firstResetUtc:"2027-02-04T02:00:00.000Z"});
 assert.deepEqual([p.otherWorstCase,p.spareInWorstCase],[31*1200,60000-2-31*1200]);
});
