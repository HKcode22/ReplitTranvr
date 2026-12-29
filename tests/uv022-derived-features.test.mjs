// The record inputs this system works out itself: departures counted from the
// board already paid for, and weather as it stood when that board arrived.
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {execFileSync} from "node:child_process";
import {mkdtempSync,mkdirSync,writeFileSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import test from "node:test";
import {departuresInHourAround,loadFidsFrame} from "../server/collection/fids.mjs";
import {boardCongestionRows,createWeatherAsOf,recordWeather,suppliedHere} from "../server/collection/derived-features.mjs";
import {collectWeather} from "../server/collection/weather-store.mjs";
import {publishWeather} from "../scripts/uv022-weather.mjs";

const hash=v=>createHash("sha256").update(v).digest("hex");
const from=Date.parse("2030-03-01T10:17:00.000Z"),to=from+14400000,at=m=>from+m*60000;
const utc=ms=>new Date(ms).toISOString();
const row=(minutes,destination,extra={})=>({status:"Expected",codeshareStatus:"IsOperator",
 departure:{scheduledTime:{utc:utc(at(minutes))}},arrival:{airport:{icao:destination}},...extra});

function board(departures){
 const body=Buffer.from(JSON.stringify({departures}));
 const bytes=Buffer.from(JSON.stringify({opportunityId:"q1",manifestSha256:"a".repeat(64),contractSha256:"b".repeat(64),airportIcao:"AAAA",
  fromLocal:"2030-03-01T10:17",toLocal:"2030-03-01T14:17",direction:"Departure",
  filters:{withCancelled:false,withCodeshared:true,withCargo:false,withPrivate:false,withLocation:false,withLeg:true},
  dispatchStartMs:100,dispatchEndMs:200,timeoutMs:2000,maxBodyBytes:8192,maxRows:100}));
 const frame=loadFidsFrame(bytes,hash(bytes));
 const receipt={requestSha256:frame.sha256,bodySha256:hash(body),opportunityId:frame.opportunityId,
  manifestSha256:frame.manifestSha256,availableMs:300,observedMs:310,expiryMs:500};
 return (scheduled,window={fromMs:from,toMs:to})=>departuresInHourAround(body,frame,receipt,scheduled,window);
}

test("busyness counts one aircraft once, in a full hour inside the window",()=>{
 const count=board([
  row(0,"AAAA"),row(10,"BBBB"),
  row(10,"BBBB",{codeshareStatus:"IsCodeshared"}),
  row(20,"CCCC",{codeshareStatus:"Unknown"}),row(20,"CCCC",{codeshareStatus:"Unknown"}),
  row(30,"DDDD",{status:"Canceled"}),row(31,"EEEE",{isCargo:true}),
  row(100,"FFFF"),row(130,"GGGG"),row(239,"HHHH")
 ]);
 // At the window's start the hour is moved inside it: minutes 0 to 59.
 assert.equal(count(at(0)),3);
 // In the middle it is centred: minutes 70 to 129.
 assert.equal(count(at(100)),1);
 // At the end: minutes 180 to 239.
 assert.equal(count(at(239)),1);
 assert.equal(count(at(240)),null,"not in the window");
 assert.equal(count(at(10),{fromMs:from,toMs:from+1800000}),null,"under an hour");
});

test("a busyness row names its definition and source response",()=>{
 const given={count:7,memberKey:"flight-0001",originIcao:"AAAA",bodySha256:"c".repeat(64),availableAtUtc:utc(from)};
 const [one]=boardCongestionRows(given);
 assert.equal(one.value,7);assert.equal(one.field,"airport_congestion_1h");
 assert.match(one.reviewedHistorySha256,/^[a-f0-9]{64}$/);
 assert.equal(boardCongestionRows(given)[0].sourceRecordId,one.sourceRecordId);
 assert.notEqual(boardCongestionRows({...given,bodySha256:"d".repeat(64)})[0].sourceRecordId,one.sourceRecordId);
 assert.deepEqual(boardCongestionRows({...given,count:null}),[]);
});

const anchor=Date.parse("2030-03-01T10:00:00.000Z");
async function weatherRepo(run){
 const root=mkdtempSync(join(tmpdir(),"uv022-asof-"));
 try{
  const remote=join(root,"remote.git"),clone=join(root,"clone");
  execFileSync("git",["init","--quiet","--bare",remote]);execFileSync("git",["init","--quiet",clone]);
  let n=0;
  const save=async(savedMs,report)=>{
   const got=await collectWeather(["AAAA"],{now:()=>savedMs,requestImpl:async()=>({status:200,
    arrayBuffer:async()=>Buffer.from(JSON.stringify([{icaoId:"AAAA",metarType:"METAR",obsTime:savedMs/1000-60,...report}]))})});
   const dir=join(root,"collected-"+n++);mkdirSync(dir);
   for(const [file,bytes] of got.files)writeFileSync(join(dir,file),bytes);
   writeFileSync(join(dir,"index.json"),JSON.stringify(got.index));
   process.env.GIT_COMMITTER_DATE=utc(savedMs).replace(".000Z","Z");
   try{publishWeather({dir,base:root,url:remote})}finally{delete process.env.GIT_COMMITTER_DATE}
  };
  await run({remote,clone,save});
 }finally{rmSync(root,{recursive:true,force:true})}
}
const ask=reader=>reader.rows({memberKey:"flight-0001",originIcao:"AAAA",selectedNativeTUtc:utc(anchor+21600000),anchorUtc:utc(anchor)});
const values=rows=>Object.fromEntries(rows.map(r=>[r.field,r.value]));

test("weather is what was saved before the source response, the same for every later reader",async()=>{
 await weatherRepo(async({remote,clone,save})=>{
  await save(anchor-3600000,{visib:4,wspd:8});
  await save(anchor-600000,{visib:6,wspd:12});
  const first=createWeatherAsOf({cwd:clone,remote});
  first.refresh();
  assert.deepEqual(values(ask(first)),{origin_metar_visibility_m:9656,origin_metar_wind_kt:12});
  // Saved afterwards, or too close before the response: never used for it.
  await save(anchor-60000,{visib:1,wspd:30});
  await save(anchor+600000,{visib:2,wspd:40});
  const later=createWeatherAsOf({cwd:clone,remote});
  later.refresh();
  assert.deepEqual(ask(later),ask(first));
 });
});

test("a clear-weather report keeps the reporting ceiling as its visibility",async()=>{
 await weatherRepo(async({remote,clone,save})=>{
  await save(anchor-600000,{visib:"10+",wspd:5});
  const us=createWeatherAsOf({cwd:clone,remote});us.refresh();
  assert.equal(values(ask(us)).origin_metar_visibility_m,16093);
  await save(anchor-300000,{visib:"6+",wspd:5,rawOb:"METAR AAAA 010950Z 05005KT CAVOK 25/20 Q1012"});
  const metric=createWeatherAsOf({cwd:clone,remote});metric.refresh();
  assert.equal(values(ask(metric)).origin_metar_visibility_m,10000);
  await save(anchor-200000,{visib:"6+",wspd:5,rawOb:"METAR AAAA 010955Z 05005KT 25/20 Q1012"});
  const unsure=createWeatherAsOf({cwd:clone,remote});unsure.refresh();
  assert.deepEqual(values(ask(unsure)),{origin_metar_wind_kt:5},"no stated visibility, none recorded");
 });
});

test("a forecast is the one issued and saved before the source response",async()=>{
 await weatherRepo(async({remote,clone,save})=>{
  const issued=ms=>({issueTime:utc(ms),fcsts:[]});
  await save(anchor-600000,issued(anchor-900000));
  await save(anchor+600000,issued(anchor+300000));
  const reader=createWeatherAsOf({cwd:clone,remote});reader.refresh();
  assert.equal(reader.forecast({originIcao:"AAAA",anchorUtc:utc(anchor)}).issueTime,utc(anchor-900000));
  assert.equal(reader.forecast({originIcao:"BBBB",anchorUtc:utc(anchor)}),null);
  assert.equal(reader.forecast({originIcao:"AAAA",anchorUtc:utc(anchor-7200000)}),null);
 });
});

test("no saved weather, or weather off, leaves it out without stopping anything",()=>{
 const root=mkdtempSync(join(tmpdir(),"uv022-asof-none-"));
 try{
  execFileSync("git",["init","--quiet",root]);
  const reader=createWeatherAsOf({cwd:root,remote:join(root,"no-such-remote")});
  reader.refresh();
  assert.deepEqual(ask(reader),[]);
 }finally{rmSync(root,{recursive:true,force:true})}
 assert.equal(recordWeather({}),null);
 assert.equal(suppliedHere("airport_congestion_1h"),true);
 assert.equal(suppliedHere("origin_taf_flight_category"),false);
});
