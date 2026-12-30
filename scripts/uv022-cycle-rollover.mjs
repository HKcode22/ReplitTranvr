// Moves from a finished cycle to the next one with nobody typing a step:
// switch off, turn over, stage the calendar and cost, install the preservation
// row and switch on. Each run does what is safe now and then stops.
//
// It writes nothing unless the owner's signed standing approval admits the
// next cycle, and that cycle's files were built by rule and released.
// It only runs the steps of uv022-cycle-stage.mjs, with their own checks.
import {existsSync,readFileSync,readdirSync} from "node:fs";
import {join,resolve} from "node:path";
import {execFileSync} from "node:child_process";
import {pathToFileURL} from "node:url";

/** Outcomes of the last day are still asked for this long after the last window. */
export const OUTCOME_TAIL_MS=72*3600000;

/** The next step from what was read. Waiting and finished steps write nothing. */
export function decideRolloverStep(s){
 if(!s.next)return {step:"WAIT",reason:"NO_NEXT_CYCLE_RELEASED"};
 if(!s.approved)return {step:"WAIT",reason:"NO_STANDING_APPROVAL_FOR_NEXT_CYCLE"};
 if(s.current&&s.current.manifestSha256!==s.next.manifestSha256){
  if(!(s.nowMs>=s.previousEndMs+OUTCOME_TAIL_MS))return {step:"WAIT",reason:"PREVIOUS_CYCLE_STILL_RUNNING"};
  if(s.current.enabled)return {step:"disable"};
  if(s.turnoverBlockers.length)return {step:"WAIT",reason:s.turnoverBlockers[0]};
  return {step:"turnover"};
 }
 if(s.switch==="ALREADY_ON")return {step:"DONE"};
 if(s.switch==="REVOKED"||s.switch==="ANOTHER_PACKAGE_IS_STAGED")return {step:"HOLD",reason:s.switch};
 if(!(s.nowMs<s.stageBeforeMs))return {step:"HOLD",reason:"TOO_LATE_FOR_DAY_1"};
 if(!s.current)return {step:"calendar"};
 if(s.staged==="CALENDAR")return {step:"cost"};
 if(s.staged!=="CALENDAR_AND_COST")return {step:"HOLD",reason:"STAGED_ROWS_DO_NOT_MATCH"};
 if(s.preservation==="ABSENT")return {step:"preservation"};
 if(s.preservation!=="MATCH")return {step:"HOLD",reason:"PRESERVATION_ROW_"+s.preservation};
 return {step:"enable"};
}

/** The newest cycle built by rule. Cycle 2 was signed by hand and is never one. */
export function nextSettingsPath(root){
 const base=join(root,"config/phase6b");
 const found=readdirSync(base).filter(d=>/^cycle-\d{2}$/.test(d)).sort().reverse().find(d=>{
  const path=join(base,d,"stage-settings.json");
  return existsSync(path)&&JSON.parse(readFileSync(path,"utf8")).packageSource==="successor-beacon";
 });
 return found?"config/phase6b/"+found+"/stage-settings.json":null;
}

/** Repeats decide-then-do until a step waits, holds or finishes. */
export async function rollOver({observe,perform,maxSteps=8}){
 const done=[];
 for(let i=0;i<maxSteps;i++){
  const decision=decideRolloverStep(await observe());
  if(["WAIT","HOLD","DONE"].includes(decision.step))
   return {status:"UV022_ROLLOVER_"+decision.step,reason:decision.reason??null,performed:done};
  // A step that leaves the state unchanged must not repeat.
  if(done.includes(decision.step))return {status:"UV022_ROLLOVER_HOLD",reason:"STEP_DID_NOT_TAKE_EFFECT_"+decision.step.toUpperCase(),performed:done};
  await perform(decision.step);
  done.push(decision.step);
 }
 return {status:"UV022_ROLLOVER_HOLD",reason:"TOO_MANY_STEPS",performed:done};
}

/** The real reader and doer, built on the cycle-stage steps. */
export async function cycleStageRollover(env,{root,codeSha40,now=()=>Date.now()}){
 const stageModule=await import("./uv022-cycle-stage.mjs");
 const {verifyCalendarApproval}=await import("../server/collection/cycle-switch.mjs");
 const {lastServiceEnd}=await import("./uv022-cycle-successor.mjs");
 const settingsPath=nextSettingsPath(root);
 const run=(mode,extra={})=>stageModule.runCycleStage({...env,...extra,UV022_STAGE_MODE:mode},{root,settingsPath,codeSha40});
 let next=null,approved=false,previousEndMs=NaN;
 if(settingsPath){
  const stage=stageModule.buildStage({root,settingsPath,codeSha40});
  next={manifestSha256:stage.input.manifestSha256,stageSha256:stage.stageSha256,costSha256:stage.costSha256,cycle:stage.settings.cycle,
   stageBeforeMs:Date.parse(stage.input.calendarDays[0].startUtc)-(24*60+50)*60000};
  previousEndMs=lastServiceEnd(root,"config/phase6b/cycle-"+String(stage.settings.cycle-1).padStart(2,"0")+"/stage-settings.json");
  try{
   approved=verifyCalendarApproval(env.UV022_CALENDAR_SIGNATURE,stage.input,stage.settings.calendarSignerFingerprintSha256,stage.standing,now()).admit===true;
  }catch{approved=false}
 }
 return rollOver(rolloverAdapters({next,approved,previousEndMs,run,now}));
}

/** What to read and what to do, given something that runs one stage step. */
export function rolloverAdapters({next,approved,previousEndMs,run,now=()=>Date.now()}){
 let turnedOver=null;
 const matches=async mode=>{try{await run(mode);return true}catch{return false}};
 const observe=async()=>{
  const s={next,approved,previousEndMs,nowMs:now(),stageBeforeMs:next?.stageBeforeMs,current:null,turnoverBlockers:[]};
  if(!next||!approved)return s;
  turnedOver=await run("check-turnover");
  s.current=turnedOver.cycle;
  if(s.current&&s.current.manifestSha256!==next.manifestSha256){
   s.turnoverBlockers=turnedOver.blockers.filter(b=>b!=="SWITCHED_ON_RUN_DISABLE_FIRST");
   return s;
  }
  if(!s.current)return s;
  s.switch=(await run("check-enable")).stagedRow;
  if(s.switch!=="STAGED_AND_OFF")return s;
  s.staged=await matches("readback")?"CALENDAR_AND_COST":await matches("readback-calendar")?"CALENDAR":"NONE";
  if(s.staged==="CALENDAR_AND_COST")s.preservation=(await run("check-preservation")).status;
  return s;
 };
 // The digests are the ones this code computed for the approved cycle.
 const perform=step=>run(step,step==="turnover"?{UV022_APPROVED_STAGE_SHA256:turnedOver.cycle.manifestSha256}:
  step==="preservation"?{UV022_APPROVED_STAGE_SHA256:next.manifestSha256}:
  {UV022_APPROVED_STAGE_SHA256:next.stageSha256,UV022_APPROVED_COST_SHA256:next.costSha256});
 return {observe,perform};
}

if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
 try{
  const root=resolve(new URL("..",import.meta.url).pathname);
  const codeSha40=execFileSync("git",["rev-parse","HEAD"],{cwd:root,encoding:"utf8"}).trim();
  const out=await cycleStageRollover(process.env,{root,codeSha40});
  console.log(JSON.stringify(out));
  // A hold needs a person, so the run fails and GitHub sends its email.
  if(out.status==="UV022_ROLLOVER_HOLD")process.exitCode=1;
 }catch(e){
  const s=String(e?.message??"");
  console.error(/^(UV022|HOLD_UV022|REFUSED_P5|HOLD_P5|REFUSED)_[A-Z0-9_]+$/.test(s)?s:"UV022_ROLLOVER_UNKNOWN_FAILURE "+(e?.code??""));
  process.exitCode=1;
 }
}
