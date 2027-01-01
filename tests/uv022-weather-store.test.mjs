import assert from "node:assert/strict";
import {mkdtempSync,mkdirSync,writeFileSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {execFileSync} from "node:child_process";
import test from "node:test";
import {collectWeather,createStoredWeatherReader} from "../server/collection/weather-store.mjs";
import {publishWeather,branchSnapshot} from "../scripts/uv022-weather.mjs";

const at=Date.parse("2030-03-01T10:00:00.000Z"),obs=at/1000-900;
const metar=[{icaoId:"AAAA",metarType:"METAR",obsTime:obs,visib:6,wspd:12}];
const taf=[{icaoId:"AAAA",issueTime:"2030-03-01T09:00:00Z",validTimeFrom:at/1000-3600,validTimeTo:at/1000+86400,
 fcsts:[{timeFrom:at/1000-3600,timeTo:at/1000+86400,fcstChange:null,visib:"6+",clouds:[{cover:"SCT",base:4000}]}]}];
const requestImpl=async url=>({status:200,arrayBuffer:async()=>Buffer.from(JSON.stringify(url.includes("/metar")?metar:taf))});
const claim={flightInstanceId:"flight-0001",selectedNativeTUtc:"2030-03-01T16:00:00.000Z",manifestSha256:"a".repeat(64),
 rightsSha256:"b".repeat(64),horizon:"T-6h",cutoffUtc:"2030-03-01T10:00:00.000Z"};
const fieldNames=["origin_metar_visibility_m","origin_metar_wind_kt","origin_taf_flight_category"];
const ask=reader=>reader({claim,permit:{airportIcao:"AAAA"},fieldNames,signal:new AbortController().signal});

test("reports saved on the data branch become record fields, only once saved",async()=>{
 const root=mkdtempSync(join(tmpdir(),"uv022-weather-"));
 try{
  const remote=join(root,"remote.git"),dir=join(root,"collected"),clone=join(root,"clone");
  execFileSync("git",["init","--quiet","--bare",remote]);execFileSync("git",["init","--quiet",clone]);
  const got=await collectWeather(["AAAA","AAAA","bad"],{requestImpl,now:()=>at-600000});
  assert.equal(got.failed,0);assert.equal(got.files.size,2);
  mkdirSync(dir);
  for(const [file,bytes] of got.files)writeFileSync(join(dir,file),bytes);
  writeFileSync(join(dir,"index.json"),JSON.stringify(got.index));
  assert.equal(publishWeather({dir,base:root,url:remote}).created,true);
  assert.equal(publishWeather({dir,base:root,url:remote}).created,false);
  const load=branchSnapshot({cwd:clone,remote});
  const committed=Date.parse((await load()).committedAtUtc);
  const reader=createStoredWeatherReader({load,reviewSha256:"c".repeat(64),now:()=>Math.max(committed+1000,at-300000)});
  // The commit is stamped with today's clock, far before the 2030 reports.
  const rows=await ask(reader);
  assert.deepEqual(rows.map(r=>r.field).sort(),[...fieldNames].sort());
  assert.equal(rows.find(r=>r.field==="origin_metar_wind_kt").value,12);
  assert.equal(rows.find(r=>r.field==="origin_taf_flight_category").value,"VFR");
 }finally{rmSync(root,{recursive:true,force:true})}
});

test("a report saved after the record's issue time is not used",async()=>{
 const got=await collectWeather(["AAAA"],{requestImpl,now:()=>at-600000});
 const load=async()=>({index:got.index,committedAtUtc:new Date(at+1000).toISOString(),readFile:async f=>got.files.get(f)});
 assert.equal((await ask(createStoredWeatherReader({load,reviewSha256:"c".repeat(64),now:()=>at-60000}))).length,0);
 const none=async()=>null;
 assert.equal((await ask(createStoredWeatherReader({load:none,reviewSha256:"c".repeat(64)}))).length,0);
});

test("a snapshot is taken at most every 25 minutes",async()=>{
 const {snapshotIsRecent,SNAPSHOT_EVERY_MS}=await import("../scripts/uv022-weather.mjs");
 const now=Date.parse("2027-01-02T10:00:00.000Z"),at=ms=>({committedAtUtc:new Date(now-ms).toISOString()});
 assert.equal(snapshotIsRecent(null,now),false);
 assert.equal(snapshotIsRecent(at(SNAPSHOT_EVERY_MS-1),now),true);
 assert.equal(snapshotIsRecent(at(SNAPSHOT_EVERY_MS),now),false);
});

test("the weather look-ahead reaches the 24-hour cutoff",async()=>{
 const {UPCOMING_AIRPORTS_SQL,WEATHER_LOOKAHEAD_HOURS}=await import("../scripts/uv022-weather.mjs");
 // A 24-hour record is written 24 hours before its window starts; a shorter look-ahead selects no airport then.
 assert.ok(WEATHER_LOOKAHEAD_HOURS>24);
 assert.ok(UPCOMING_AIRPORTS_SQL.includes("interval '"+WEATHER_LOOKAHEAD_HOURS+" hours'"));
 assert.ok(!UPCOMING_AIRPORTS_SQL.includes("interval '9 hours'"));
});
