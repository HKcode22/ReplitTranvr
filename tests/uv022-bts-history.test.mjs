import test from "node:test";
import assert from "node:assert/strict";
import {execFileSync} from "node:child_process";
import {mkdtempSync,readFileSync,writeFileSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {aggregate,btsAirport,csvFields,flightRates,rates,snapshot} from "../scripts/uv022-bts-history.mjs";

const HEADER='"FlightDate","Reporting_Airline","Origin","OriginCityName","Dest","DepDel15","Cancelled","Diverted"';
const row=(date,late,{carrier="AA",origin="JFK",dest="LAX",cancelled=0}={})=>
 `${date},"${carrier}","${origin}","New York, NY","${dest}",${cancelled?"":late.toFixed(2)},${cancelled.toFixed(2)},0.00`;
const month=(year,mm,days,perDay,lateEvery,extra={})=>Array.from({length:days},(_,d)=>
 Array.from({length:perDay},(_,i)=>row(`${year}-${mm}-${String(d+1).padStart(2,"0")}`,i%lateEvery===0?1:0,extra))).flat();
const made=async(rows,availableAtUtc)=>snapshot(await aggregate([HEADER,...rows]),{availableAtUtc,fileSha256:"a".repeat(64)});

test("quoted commas stay inside their field",()=>{
 assert.deepEqual(csvFields('a,"New York, NY","say ""hi""",'),["a","New York, NY",'say "hi"',""]);
});

test("rates count late and cancelled flights apart",async()=>{
 const rows=[...month("2026","09",30,4,4),row("2026-09-30",0,{cancelled:1})];
 const got=rates([await made(rows,"2026-12-01T00:00:00Z")],{asOfUtc:"2027-01-02T00:00:00Z",origin:"JFK",dest:"LAX",carrier:"AA"});
 assert.equal(got.bts_origin_late_share_pct_30d,25);
 assert.equal(got.bts_origin_cancelled_share_pct_30d,0.8);
 assert.equal(got.bts_route_late_share_pct_30d,25);
 assert.equal(got.bts_carrier_origin_late_share_pct_30d,25);
 // One month cannot speak for three.
 assert.equal(got.bts_origin_late_share_pct_90d,null);
 assert.equal(got.bts_history_age_days,94);
});

test("a file is never used before it was available, and too few flights give nothing",async()=>{
 const s=await made(month("2026","09",30,4,4),"2026-12-01T00:00:00Z");
 const before=rates([s],{asOfUtc:"2026-11-30T23:59:00Z",origin:"JFK"});
 assert.equal(before.bts_origin_late_share_pct_30d,null);
 assert.equal(before.bts_history_age_days,null);
 const thin=rates([await made([row("2026-09-30",1)],"2026-12-01T00:00:00Z")],{asOfUtc:"2027-01-01T00:00:00Z",origin:"JFK"});
 assert.equal(thin.bts_origin_late_share_pct_30d,null);
 const other=rates([s],{asOfUtc:"2027-01-01T00:00:00Z",origin:"SFO"});
 assert.equal(other.bts_origin_late_share_pct_30d,null);
 assert.equal(other.bts_route_late_share_pct_30d,null);
});

test("a corrected file replaces the day only from when it was available",async()=>{
 const first=await made(month("2026","09",30,4,4),"2026-12-01T00:00:00Z");
 const fixed=await made(month("2026","09",30,4,2),"2026-12-15T00:00:00Z");
 const at=asOfUtc=>rates([fixed,first],{asOfUtc,origin:"JFK"}).bts_origin_late_share_pct_30d;
 assert.equal(at("2026-12-10T00:00:00Z"),25);
 assert.equal(at("2026-12-20T00:00:00Z"),50);
});

test("a wrong file or an impossible availability time is refused",async()=>{
 await assert.rejects(aggregate(["FlightDate,Origin","2026-09-01,JFK"]),/COLUMN_MISSING_REPORTING_AIRLINE/);
 await assert.rejects(aggregate([HEADER]),/NO_FLIGHTS/);
 await assert.rejects(aggregate([HEADER,row("2026-09-01",0).replace("2026-09-01","09/01/2026")]),/ROW_SHAPE/);
 await assert.rejects(made([row("2026-09-30",0)],"2026-09-30T12:00:00Z"),/AVAILABLE_BEFORE_THE_FLIGHTS/);
});

test("the command writes a snapshot once",()=>{
 const dir=mkdtempSync(join(tmpdir(),"bts-")),file=join(dir,"m.csv"),out=join(dir,"s.json");
 writeFileSync(file,[HEADER,...month("2026","09",2,3,3)].join("\r\n")+"\r\n");
 const args=["scripts/uv022-bts-history.mjs","snapshot",file,"2026-12-01T00:00:00Z",out];
 execFileSync(process.execPath,args,{stdio:"pipe"});
 assert.equal(JSON.parse(readFileSync(out,"utf8")).flights,6);
 assert.throws(()=>execFileSync(process.execPath,args,{stdio:"pipe"}));
});

test("our ICAO codes are translated, and an uncertain one is not guessed",async()=>{
 const s=await made(month("2026","09",30,4,4),"2026-12-01T00:00:00Z");
 const at={asOfUtc:"2027-01-01T00:00:00Z"};
 const got=flightRates([s],{...at,origin:"KJFK",destination:"KLAX",airline:"AAL"});
 assert.equal(got.bts_origin_late_share_pct_30d,25);
 assert.equal(got.bts_carrier_origin_late_share_pct_30d,25);
 assert.equal(got.bts_route_late_share_pct_30d,25);
 assert.equal(btsAirport("PANC"),null);
 assert.equal(btsAirport("EGLL"),null);
 const unknown=flightRates([s],{...at,origin:"KJFK",destination:"EGLL",airline:"BAW"});
 assert.equal(unknown.bts_route_late_share_pct_30d,null);
 assert.equal(unknown.bts_carrier_origin_late_share_pct_30d,null);
 assert.equal(unknown.bts_origin_late_share_pct_30d,25);
});
