import test from "node:test";
import assert from "node:assert/strict";
import {decideRolloverStep,rollOver,nextSettingsPath,OUTCOME_TAIL_MS} from "../scripts/uv022-cycle-rollover.mjs";

const HOUR=3600000,end=1000*HOUR;
/** A pretend database that each step changes the way the real one does. */
function world(over={}){
 const db={current:{manifestSha256:"old",enabled:true},staged:"NONE",preservation:"ABSENT",on:false,packets:true,now:end+OUTCOME_TAIL_MS+HOUR,...over};
 const performed={
  disable:()=>{db.current.enabled=false},turnover:()=>{db.current=null},
  calendar:()=>{db.current={manifestSha256:"new",enabled:false};db.staged="CALENDAR"},
  cost:()=>{db.staged="CALENDAR_AND_COST"},preservation:()=>{db.preservation="MATCH"},enable:()=>{db.on=true}
 };
 const observe=async()=>({next:{manifestSha256:"new"},approved:db.approved??true,previousEndMs:end,nowMs:db.now,
  stageBeforeMs:end+400*HOUR,current:db.current,turnoverBlockers:db.current&&db.packets?["PRIVATE_PACKETS_STILL_HELD"]:[],
  switch:db.on?"ALREADY_ON":"STAGED_AND_OFF",staged:db.staged,preservation:db.preservation});
 return {db,observe,perform:async step=>performed[step]()};
}

test("a finished cycle is switched off, held until its private packets are gone, then replaced",async()=>{
 const w=world();
 assert.deepEqual(await rollOver(w),{status:"UV022_ROLLOVER_WAIT",reason:"PRIVATE_PACKETS_STILL_HELD",performed:["disable"]});
 w.db.packets=false;
 assert.deepEqual(await rollOver(w),{status:"UV022_ROLLOVER_DONE",reason:null,performed:["turnover","calendar","cost","preservation","enable"]});
 assert.deepEqual((await rollOver(w)).performed,[]);
});

test("nothing is written without the standing approval, or while the last cycle runs",async()=>{
 for(const [over,reason] of [[{approved:false},"NO_STANDING_APPROVAL_FOR_NEXT_CYCLE"],[{now:end+HOUR},"PREVIOUS_CYCLE_STILL_RUNNING"]]){
  const w=world(over);
  assert.deepEqual(await rollOver(w),{status:"UV022_ROLLOVER_WAIT",reason,performed:[]});
  assert.equal(w.db.current.enabled,true);
 }
});

test("a late, unmatched or ineffective step holds for a person",async()=>{
 const base={next:{manifestSha256:"new"},approved:true,previousEndMs:end,nowMs:end+100*HOUR,stageBeforeMs:end+400*HOUR,
  current:{manifestSha256:"new"},switch:"STAGED_AND_OFF",staged:"CALENDAR_AND_COST",preservation:"MATCH",turnoverBlockers:[]};
 assert.equal(decideRolloverStep(base).step,"enable");
 assert.equal(decideRolloverStep({...base,nowMs:end+400*HOUR}).reason,"TOO_LATE_FOR_DAY_1");
 assert.equal(decideRolloverStep({...base,preservation:"DIFFERENT"}).reason,"PRESERVATION_ROW_DIFFERENT");
 assert.equal(decideRolloverStep({...base,staged:"NONE"}).reason,"STAGED_ROWS_DO_NOT_MATCH");
 assert.equal(decideRolloverStep({...base,switch:"REVOKED"}).step,"HOLD");
 const stuck=await rollOver({observe:async()=>base,perform:async()=>{}});
 assert.equal(stuck.reason,"STEP_DID_NOT_TAKE_EFFECT_ENABLE");
});

test("only a cycle built by rule can be rolled into, so Cycle 2 never is",()=>{
 assert.notEqual(nextSettingsPath(new URL("..",import.meta.url).pathname),"config/phase6b/cycle-02/stage-settings.json");
});
