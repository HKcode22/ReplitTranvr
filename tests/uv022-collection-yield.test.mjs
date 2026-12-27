import test from "node:test";
import assert from "node:assert/strict";
import {assessYield,collectionYield,plannedByDate} from "../scripts/uv022-collection-yield.mjs";

const root=process.cwd();
const full={published:4,requested:4,stored:4,enrolled:9,preserved:7};
const client=(on,counts)=>({query:async sql=>({rows:sql.includes("adb_phase6_authorization")?(on?[{manifest_sha256:"a".repeat(64)}]:[]):[counts]})});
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
