import test from "node:test";
import assert from "node:assert/strict";
import {blankCopiedTimes,COPIED_TIMES} from "../scripts/uv022-blank-copied-times.mjs";

// One table with two due rows and one switched-on guard; the rest are absent.
const fake=({due=2,changes=false}={})=>{
 const seen=[];let prints=0;
 return {seen,query:async(sql,args)=>{
  seen.push(sql);
  if(sql.startsWith("SELECT to_regclass"))return {rows:[{t:args[0]===COPIED_TIMES[0].table?args[0]:null}]};
  if(sql.startsWith("SELECT count(*)::int AS n"))return {rows:[{n:due}]};
  if(sql.startsWith("SELECT tgname"))return {rows:[{tgname:"guard",tgenabled:"O"}]};
  if(sql.startsWith("SELECT count(*)::int AS rows"))return {rows:[{rows:3,rest:changes&&prints++?"other":"same"}]};
  return {rows:[],rowCount:due};
 }};
};
test("without apply it rolls back; with apply it commits with the guard put back",async()=>{
 const dry=fake();
 assert.equal((await blankCopiedTimes(dry)).status,"UV022_COPIED_TIMES_DRY_RUN_ROLLED_BACK");
 assert.equal(dry.seen.at(-1),"ROLLBACK");
 const real=fake(),out=await blankCopiedTimes(real,{apply:true});
 assert.equal(out.tables.phase5_cd_pre_task_v39,2);assert.equal(out.tables.flight_snapshots,"ABSENT");
 assert.equal(real.seen.at(-1),"COMMIT");
 const off=real.seen.findIndex(s=>s.includes("DISABLE TRIGGER")),on=real.seen.findIndex(s=>s.includes(" ENABLE TRIGGER"));
 assert.ok(off>0&&on>off);
 assert.ok(!real.seen.some(s=>/\bDELETE\b|DROP /.test(s)));
});
test("any other change rolls the whole run back",async()=>{
 const bad=fake({changes:true});
 await assert.rejects(blankCopiedTimes(bad,{apply:true}),/UV022_BLANK_OTHER_DATA_CHANGED/);
 assert.equal(bad.seen.at(-1),"ROLLBACK");assert.ok(!bad.seen.includes("COMMIT"));
});
test("nothing due takes no lock",async()=>{
 const idle=fake({due:0});
 await blankCopiedTimes(idle,{apply:true});
 assert.ok(!idle.seen.some(s=>s.startsWith("LOCK")||s.startsWith("ALTER")));
});
