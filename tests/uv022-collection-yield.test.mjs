import test from "node:test";
import assert from "node:assert/strict";
import {assessYield,assessPartialLoss,yieldAlarmSettings,collectionYield,plannedByDate,plannedTimes} from "../scripts/uv022-collection-yield.mjs";

const root=process.cwd();
const full={published:4,requested:4,stored:4,enrolled:9,preserved:8};
const rows=(sql,c)=>sql.includes("AS empty_readable")?[{empty_readable:true}]:sql.includes("GROUP BY q.airport_icao")?[{airport:"WSSS",published:c.published,requested:c.requested,stored:c.stored,empty:c.empty??0}]
 :sql.includes("GROUP BY horizon")?[{horizon:"T-6h",enrolled:c.enrolled,preserved:c.preserved,missed:0,quarantined:0}]:[c];
const client=(on,counts)=>({query:async (sql,args)=>({rows:sql.includes("adb_phase6_authorization")?(on?[{manifest_sha256:"a".repeat(64)}]:[])
 :sql.includes("WITH cohort AS")?(args?.[0]??[]).map(feature=>({feature,records:0,held:0}))
 :sql.includes("::int records")?[{records:0,held:0}]:rows(sql,counts)})});
const at=text=>Date.parse(text);

test("a finished day that kept nothing is named with the first empty step",()=>{
 assert.deepEqual(assessYield([{day:"d1",planned:4,...full},{day:"d2",planned:4,...full,enrolled:0,preserved:0},{day:"d3",planned:0,...full,stored:0}]),
  [{day:"d2",nothingAt:"enrolled"}]);
});
test("an open window with no cycle on raises the alarm; a quiet period does not",async()=>{
 const open=await collectionYield({client:client(false),root,now:at("2027-01-03T12:00:00Z")});
 assert.deepEqual([open.status,open.alarm],["WINDOW_OPEN_AND_NO_CYCLE_SWITCHED_ON",true]);
 const quiet=await collectionYield({client:client(false),root,now:at("2026-09-01T00:00:00Z")});
 assert.deepEqual([quiet.status,quiet.alarm],["NO_CYCLE_DUE",false]);
});
test("finished planned days are judged, and a healthy one stays quiet",async()=>{
 const planned=plannedByDate(root,2),first=[...planned.keys()].sort()[0],now=at(first+"T00:00:00Z")+2.5*86400000;
 const good=await collectionYield({client:client(true,full),root,now});
 assert.deepEqual([good.status,good.alarm,good.days[0].day],["YIELD_REPORTED",false,first]);
 const lost=await collectionYield({client:client(true,{...full,preserved:0}),root,now});
 assert.deepEqual([lost.status,lost.alarm,lost.lost[0].nothingAt],["A_FINISHED_DAY_KEPT_NOTHING",true,"preserved"]);
});
test("switched on ahead of the window is quiet",async()=>{
 const r=await collectionYield({client:client(true,full),root,now:at("2026-12-27T15:00:00Z")});
 assert.deepEqual([r.status,r.alarm],["CYCLE_ON_WAITING_FOR_ITS_WINDOW",false]);
});
test("an overdue request and an unpublished day are reported before the day is lost",async()=>{
 const first=Math.min(...plannedTimes(root,2)),now=first-3600000;
 const r=await collectionYield({client:client(true,{...full,published:0,overdue:2}),root,now});
 assert.deepEqual([r.status,r.alarm,r.now.map(x=>x.problem)],
  ["SOMETHING_IS_WRONG_NOW",true,["REQUESTS_OVERDUE","DAY_NOT_PUBLISHED"]]);
 const fine=await collectionYield({client:client(true,{...full,overdue:0}),root,now});
 assert.equal(fine.alarm,false);
});

test("a day that kept only part of a step raises the alarm, against the same cohort",()=>{
 const share=yieldAlarmSettings(root).minimumShare;
 const day={day:"d1",planned:4,published:40,requested:40,stored:20,enrolled:100,preserved:80,attested:10,byHorizon:[{horizon:"T-6h",preserved:40}]};
 assert.deepEqual(assessPartialLoss([day],share),[{day:"d1",step:"stored",kept:20,of:40}]);
 assert.deepEqual(assessPartialLoss([day],share,{attestationOn:true}).map(x=>x.step),["stored","attested"]);
 // A count that could not be read is not a zero.
 assert.deepEqual(assessPartialLoss([{...day,stored:40,attested:null}],share,{attestationOn:true}),[]);
});
test("an unreadable attestation store does not stop the report",async()=>{
 const planned=plannedByDate(root,2),first=[...planned.keys()].sort()[0],now=at(first+"T00:00:00Z")+2.5*86400000;
 const inner=client(true,{...full,enrolled:4,preserved:4});
 const r=await collectionYield({client:{query:async(sql,args)=>{if(sql.includes("frozen_native_packet"))throw new Error("denied");return inner.query(sql,args)}},root,now,attestationOn:true});
 assert.deepEqual([r.status,r.days[0].attested,r.days[0].byAirport[0].airport],["SOMETHING_IS_WRONG_NOW",null,"WSSS"]);
 // With 6-hour records kept, not knowing how many were verified is raised.
 assert.ok(r.alarm&&r.now.some(x=>x.problem==="VERIFIED_COUNT_UNREADABLE"));
});

test("an input that has quietly stopped arriving raises the alarm",async()=>{
 const {assessFeatureFill,readFeatureFill,yieldAlarmSettings}=await import("../scripts/uv022-collection-yield.mjs");
 const {features}=yieldAlarmSettings(process.cwd());
 const fill=await readFeatureFill({query:async()=>({rows:[{feature:"congestion_bin",records:40,held:39},{feature:"wind_bin",records:40,held:3},{feature:"turnaround_bin",records:40,held:0}]})});
 assert.deepEqual(assessFeatureFill(fill,features),[{problem:"FEATURE_MOSTLY_MISSING",feature:"wind_bin",held:3,of:40}]);
 assert.deepEqual(assessFeatureFill({wind_bin:{records:5,held:0}},features),[],"too few records to judge");
 assert.equal(await readFeatureFill({query:async()=>{throw Error("denied")}}),null);
 assert.deepEqual(assessFeatureFill(null,features),[{problem:"FEATURES_UNREADABLE"}],"unread is not healthy");
});

test("records without their extra inputs raise the alarm",async()=>{
 const {assessExtraFill,readExtraFill}=await import("../scripts/uv022-collection-yield.mjs");
 const settings={minimumRecords:20,minimumShare:0.5};
 assert.deepEqual(assessExtraFill({records:40,held:0},settings),[{problem:"EXTRA_INPUTS_NOT_STORED",held:0,of:40}]);
 assert.deepEqual(assessExtraFill({records:40,held:30},settings),[]);
 assert.deepEqual(assessExtraFill({records:5,held:0},settings),[]);
 assert.deepEqual(assessExtraFill(null,settings),[{problem:"EXTRA_INPUTS_UNREADABLE"}]);
 assert.equal(await readExtraFill({query:async()=>{throw Error("no table")}}),null);
});

test("a day with verified records but no outcome request or no match raises the alarm",async()=>{
 const {assessLabels}=await import("../scripts/uv022-collection-yield.mjs");
 const {labels}=yieldAlarmSettings(root),day={day:"d1",planned:4,attested:8,outcomeUnits:24,matched:3};
 assert.deepEqual(assessLabels([day],labels),[]);
 assert.deepEqual(assessLabels([{...day,outcomeUnits:0,matched:0}],labels),[{problem:"NO_OUTCOME_REQUESTS",day:"d1",records:8}]);
 assert.deepEqual(assessLabels([{...day,matched:0}],labels),[{problem:"NO_OUTCOME_MATCHED",day:"d1",records:8}]);
 assert.deepEqual(assessLabels([{...day,matched:null}],labels),[{problem:"OUTCOME_COUNT_UNREADABLE",day:"d1"}]);
 assert.deepEqual(assessLabels([{...day,attested:2,matched:0}],labels),[],"too few records to judge");
});
test("the report reads the same matched-review path the matching job writes",async()=>{
 const {readFileSync}=await import("node:fs");
 const writer=readFileSync("server/collection/signed-day.mjs","utf8"),report=readFileSync("scripts/uv022-collection-yield.mjs","utf8");
 for(const text of ['"data-collection/phase5/frozen/p7review_"','"HKcode22/ReplitTranvr:"'])assert.ok(writer.includes(text),text);
 assert.ok(writer.includes('settlementKind="DETACHED_CONDITIONAL_SETTLEMENT"'));
 assert.ok(report.includes("HKcode22/ReplitTranvr:DETACHED_CONDITIONAL_SETTLEMENT:v1"));
});

test("daily empty receipt accounting preserves unknown versus verified zero",async()=>{
 const {dayEmptyCount,EMPTY_ANSWER_SQL,readDayCounts}=await import("../scripts/uv022-collection-yield.mjs");
 const unread="NULL::int AS empty";
 assert.equal(dayEmptyCount([{empty:null}],unread),null);
 assert.equal(dayEmptyCount([],unread),null);
 assert.equal(dayEmptyCount([],EMPTY_ANSWER_SQL),0);
 assert.equal(dayEmptyCount([{empty:0}],EMPTY_ANSWER_SQL),0);
 assert.equal(dayEmptyCount([{empty:2},{empty:3}],EMPTY_ANSWER_SQL),5);
 assert.equal(dayEmptyCount([{empty:2},{empty:null}],EMPTY_ANSWER_SQL),null);
 assert.equal(dayEmptyCount([{empty:-1}],EMPTY_ANSWER_SQL),null);
 const inner=client(true,full);
 const result=await readDayCounts({query:async(sql,args)=>sql.includes("AS empty_readable")?{rows:[{empty_readable:false}]}:inner.query(sql,args)},"a".repeat(64),"2027-01-01");
 assert.equal(result.empty,null);
});
test("source coverage keeps the eligible record denominator when extra rows are absent",async()=>{
 const {readSourceFill,SOURCE_FILL_SQL,assessSourceFill}=await import("../scripts/uv022-collection-yield.mjs");
 const result=await readSourceFill({query:async(sql,args)=>{
  assert.equal(sql,SOURCE_FILL_SQL);assert.deepEqual(args,[["wind"]]);
  assert.match(sql,/FROM phase7_private\.pre_fragment_v39 f WHERE EXISTS/);
  assert.doesNotMatch(sql,/JOIN uv022_research\.extended_feature/);
  return {rows:[{records:40,held:4}]};
 }},{NOAA:["wind"]});
 assert.deepEqual(result,{NOAA:{records:40,held:4}});
 assert.deepEqual(assessSourceFill(result,{minimumRecords:20,minimumShare:{NOAA:0.5}}),[{problem:"INPUT_SOURCE_STOPPED",source:"NOAA",held:4,of:40}]);
 assert.equal(await readSourceFill({query:async()=>{throw Error("denied")}},{NOAA:["wind"]}),null);
});

test("malformed present feature and source counts cannot clear monitoring",async()=>{
 const {validFillCount,assessFeatureFill,assessSourceFill}=await import("../scripts/uv022-collection-yield.mjs");
 for(const value of [null,{}, {records:-1,held:0},{records:4,held:5},{records:4,held:-1},{records:NaN,held:0},{records:4,held:1.5},{records:"4",held:2}]){
  assert.equal(validFillCount(value),false);
  assert.deepEqual(assessFeatureFill({wind:value},{minimumRecords:20,minimumShare:{wind:0.5}}),[{problem:"FEATURE_COUNT_INVALID",feature:"wind"}]);
  assert.deepEqual(assessSourceFill({NOAA:value},{minimumRecords:20,minimumShare:{NOAA:0.5}}),[{problem:"EXTRA_SOURCE_COUNT_INVALID",source:"NOAA"}]);
 }
 assert.equal(validFillCount({records:0,held:0}),true);
 assert.equal(validFillCount({records:4,held:4}),true);
});

test("expected feature absent from every eligible row is counted, not dropped",async()=>{
 const {readFeatureFill,FEATURE_FILL_SQL,assessFeatureFill}=await import("../scripts/uv022-collection-yield.mjs");
 const fill=await readFeatureFill({query:async(sql,args)=>{
  assert.equal(sql,FEATURE_FILL_SQL);assert.deepEqual(args,[["wind_bin"]]);
  assert.match(sql,/LEFT JOIN cohort c ON true/);assert.match(sql,/SELECT unnest\(\$1::text\[\]\)/);
  return {rows:[{feature:"wind_bin",records:40,held:0}]};
 }},["wind_bin"]);
 assert.deepEqual(assessFeatureFill(fill,{minimumRecords:20,minimumShare:{wind_bin:0.5}}),[{problem:"FEATURE_MOSTLY_MISSING",feature:"wind_bin",held:0,of:40}]);
 const ask=rows=>readFeatureFill({query:async()=>({rows})},["wind_bin"]);
 assert.deepEqual(await ask([{feature:"wind_bin",records:0,held:0}]),{wind_bin:{records:0,held:0}});
 assert.equal(await ask([]),null);
 assert.equal(await ask([{feature:"wind_bin",records:40,held:3},{feature:"wind_bin",records:40,held:3}]),null);
 assert.equal(await ask([{feature:"wind_bin",records:40,held:3},{feature:"visibility_bin",records:4,held:3}]),null);
 assert.equal(await ask([{feature:"wind_bin",records:4,held:5}]),null);
});
