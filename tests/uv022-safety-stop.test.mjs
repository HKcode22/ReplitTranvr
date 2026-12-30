import test from "node:test";
import assert from "node:assert/strict";
import {readSafety,clearDeletionStop} from "../scripts/uv022-safety-stop.mjs";

const fake=({stops=[],late=0,links=0,old=0}={})=>{
 const seen=[];
 return {seen,query:async sql=>{
  seen.push(sql);
  if(sql.startsWith("SELECT cause"))return {rows:stops};
  if(sql.startsWith("SELECT count(*)::int n FROM clean.fids"))return {rows:[{n:late}]};
  if(sql.includes("pre_source_link"))return {rows:[{n:links}]};
  if(sql.includes("phase5_cd_pre_task"))return {rows:[{n:old}]};
  if(sql.includes("flight_snapshots"))return {rows:[{n:0}]};
  return {rows:[],rowCount:sql.startsWith("UPDATE")?1:0};
 }};
};
test("clear, late and stopped are told apart; late and stopped alarm",async()=>{
 assert.equal((await readSafety(fake())).status,"UV022_SAFETY_CLEAR");
 assert.equal((await readSafety(fake({late:2}))).status,"UV022_DELETION_IS_LATE");
 const out=await readSafety(fake({stops:[{cause:"deletion",n:1,since:"2027-01-07T00:00:00Z"}]}));
 assert.equal(out.status,"UV022_SAFETY_STOP_BLOCKS_COLLECTION");assert.equal(out.alarm,true);
});
test("F015 a deletion stop is cleared only when nothing is overdue",async()=>{
 const late=fake({late:1});
 assert.equal((await clearDeletionStop(late)).status,"UV022_NOT_CLEARED_ROWS_STILL_OVERDUE");
 assert.ok(!late.seen.some(s=>s.startsWith("UPDATE")));
 const fine=fake();
 assert.equal((await clearDeletionStop(fine)).status,"UV022_DELETION_STOP_CLEARED");
 assert.ok(fine.seen.find(s=>s.startsWith("UPDATE")).includes("cause='deletion'"));
});
test("a link left past its expiry alarms; old task rows are counted, not alarmed",async()=>{
 assert.equal((await readSafety(fake({links:3}))).status,"UV022_RECORD_LINKS_NOT_DELETED");
 const out=await readSafety(fake({old:9}));
 assert.equal(out.alarm,false);assert.equal(out.taskRowsPastSevenDays,9);
});
test("once blanking is on, an exact time past seven days alarms",async()=>{
 const out=await readSafety(fake({old:1}),{blankingOn:true});
 assert.equal(out.status,"UV022_COPIED_TIMES_NOT_BLANKED");assert.equal(out.alarm,true);
});
