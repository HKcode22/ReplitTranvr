import test from "node:test";
import assert from "node:assert/strict";
import {spawn,spawnSync} from "node:child_process";
import {once} from "node:events";
import {createHash} from "node:crypto";
import {existsSync,lstatSync,mkdtempSync,mkdirSync,readFileSync,readdirSync,rmSync,writeFileSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {fileURLToPath} from "node:url";
import {startPidfdGuardian,performDay8Handoff,validateSuccessorIdentity,successorHasFreshOriginalWait,formatDay8HandoffHold} from "../scripts/v39_phase5b_day8_owner_handoff.mjs";
import {ADOPTION_MAIN,ADOPTION_MODE,captureDay8AdoptionSnapshot} from "../scripts/v39_phase5b_day8_owner_adoption_audit.mjs";
const head="a".repeat(40),at=Date.parse("2026-11-29T21:00:00.000Z"),guardFile=fileURLToPath(new URL("../scripts/v39_phase5b_day8_pidfd_guard.py",import.meta.url));
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const blob=b=>createHash("sha1").update("blob "+b.length+"\0").update(b).digest("hex");
test("T168 handoff HOLD formatter reports only an allowlisted stage and error code",()=>{
 const error=Object.assign(new Error("private path /home/owner/secret"),{code:"ENOENT",day8HandoffFailure:{stage:"INITIAL_CUSTODY",transitionAttempted:false}});
 assert.equal(formatDay8HandoffHold(error,"bad/private stage"),"HOLD_P5B_DAY8_HANDOFF_INITIAL_CUSTODY_ENOENT_NO_PROCESS_TRANSITION");
 assert(!formatDay8HandoffHold(error).includes("/home/owner/secret"));
});
async function fixture(){
 const directory=mkdtempSync(join(tmpdir(),"day8-real-handoff-")),script=join(directory,"original.mjs"),successor=join(directory,"successor.mjs"),children=[];
 for(const name of ["source","conditional-post","day8-prepare","actors"])mkdirSync(join(directory,name),{mode:0o700});
 const put=(path,value)=>writeFileSync(path,typeof value==="string"?value:JSON.stringify(value),{mode:0o600});
 put(script,'process.send("READY");process.on("message",()=>process.exit(0));process.on("disconnect",()=>process.exit(0));setInterval(()=>{},1000);\n');
 const child=spawn(process.execPath,[script,head,ADOPTION_MODE],{stdio:["ignore","pipe","pipe","ipc"]});children.push(child);await once(child,"message");
 const actorDigest=createHash("sha256").update("phase5b-day8-actor-only-"+ADOPTION_MAIN).digest("hex"),actor={queryDigest:actorDigest,runId:8},inspection={schema:"v39.phase5b.prospective-source-pilot-owner.v1",status:"READONLY_ORIGINAL_PROSPECTIVE_WINDOW",reviewedMainSha:ADOPTION_MAIN,priorIntentPresent:false,workflowDispatches:0,scope:{runDayIndex:8,horizon:"T-24h",preparationOpensUtc:"2026-12-01T16:00:00.000Z"},readiness:{status:"WAIT_ORIGINAL_EARLY_DRAW",preparedCount:0,drawCount:0,eligibleForDispatch:false,observedAtUtc:"2026-11-29T20:00:00.000Z"}},intent={schema:"synthetic-original-intent",automaticRetry:false};
 put(join(directory,"day8-validation.lock"),{schema:"v39.phase5b.day8-owner-lock.v1",pid:child.pid});put(join(directory,"PILOT_INSPECT_T24h.json"),inspection);put(join(directory,"PRE_ACTORS.json"),actor);
 const actorFile=join(directory,"actors","phase5b-pre-actor-intent-"+ADOPTION_MAIN+"-"+actorDigest+".json");put(actorFile,intent);
 const originalInspection=readFileSync(join(directory,"PILOT_INSPECT_T24h.json")),originalActorReceipt=readFileSync(join(directory,"PRE_ACTORS.json")),baseline=captureDay8AdoptionSnapshot(directory),lock=readFileSync(join(directory,"day8-validation.lock")),actorBytes=readFileSync(actorFile),originalInode=lstatSync(join(directory,"day8-validation.lock")).ino;
 const guardian=()=>startPidfdGuardian(guardFile,{pid:baseline.pid,uid:process.getuid(),startToken:baseline.startToken,argv:baseline.argv,scriptBlob:baseline.scriptBlob});
 let launches=0;
 put(successor,`import {writeFileSync,renameSync} from 'node:fs'; const d=${JSON.stringify(directory)};writeFileSync(d+'/day8-validation.lock',JSON.stringify({schema:'v39.phase5b.day8-owner-lock.v1',pid:process.pid}),{flag:'wx',mode:0o600});writeFileSync(d+'/PILOT_INSPECT_T24h.new',JSON.stringify(${JSON.stringify({...inspection,readiness:{...inspection.readiness,observedAtUtc:'2026-11-29T21:00:01.000Z'}})}),{mode:0o600});renameSync(d+'/PILOT_INSPECT_T24h.new',d+'/PILOT_INSPECT_T24h.json');process.send('READY');process.on('message',()=>process.exit(0));process.on('disconnect',()=>process.exit(0));setInterval(()=>{},1000);\n`);
 const launch=async()=>{launches++;const p=spawn(process.execPath,[successor,head,ADOPTION_MODE],{stdio:["ignore","pipe","pipe","ipc"]});children.push(p);await once(p,"message");return p;};
 const verifyStartup=async p=>{const s=captureDay8AdoptionSnapshot(directory);assert.equal(s.pid,p.pid);assert.equal(s.argv[1],successor);assert.equal(s.argv[2],head);assert.equal(s.scriptBlob,blob(readFileSync(successor)));assert.equal(s.emptyJournalDirectories,true);assert.deepEqual(s.children,[]);const archive=join(directory,"owner-handoff-from-9184","original-actors_"+actorFile.split("/").at(-1));validateSuccessorIdentity(s,baseline,{head,runner:successor,runnerBlob:blob(readFileSync(successor)),expectedStartToken:s.startToken,actorIntentSha256:createHash("sha256").update(actorBytes).digest("hex"),currentActorIntentSha256:createHash("sha256").update(readFileSync(actorFile)).digest("hex"),archivedActorIntentSha256:createHash("sha256").update(readFileSync(archive)).digest("hex")});assert.equal(successorHasFreshOriginalWait(s,baseline,{started:at,at:at+2000}),true);return {status:"EXACT_SUCCESSOR_FRESH_PREWINDOW_WAIT_VERIFIED",pid:p.pid,startToken:s.startToken,readinessObservedAtUtc:s.inspection.readiness.observedAtUtc};};
 const args={directory,baseline,candidateSha:head,candidateBlob:blob(readFileSync(successor)),stageDirectory:directory};
 const run=overrides=>performDay8Handoff(args,{guardian:guardian(),capture:()=>captureDay8AdoptionSnapshot(directory),launch,verifyStartup,now:()=>at,...overrides});
 const close=async()=>{for(const p of children)if(p.exitCode===null&&p.signalCode===null){p.kill("SIGCONT");const exited=once(p,"exit");if(p.connected)p.send("END_DISPOSABLE_FIXTURE",()=>{});await exited;}rmSync(directory,{recursive:true,force:true});};
 return {directory,baseline,child,lock,originalInspection,originalActorReceipt,actorFile,actorBytes,originalInode,guardian,args,run,close,launches:()=>launches};
}
async function waitRunning(pid){for(let n=0;n<200;n++){try{const s=readFileSync("/proc/"+pid+"/stat","utf8");if(["R","S"].includes(s.slice(s.lastIndexOf(") ")+2).split(" ")[0]))return;}catch{}await sleep(10);}assert.fail("original must be resumed");}
test("T168 real pidfd process handoff preserves original lock and actor intent, starts exactly one successor",{skip:process.platform!=="linux"},async()=>{
 const f=await fixture();try{const r=await f.run();assert.equal(r.ownerHelperAdopted,true);assert.equal(r.successorLaunches,1);assert.equal(f.launches(),1);assert.notEqual(r.successorPid,f.baseline.pid);const j=join(f.directory,"owner-handoff-from-9184");assert.deepEqual(readFileSync(join(j,"original-day8-validation.lock")),f.lock);assert.equal(lstatSync(join(j,"original-day8-validation.lock")).ino,f.originalInode);assert.deepEqual(readFileSync(f.actorFile),f.actorBytes);assert.deepEqual(readFileSync(join(j,"original-PILOT_INSPECT_T24h.json")),f.originalInspection);assert.deepEqual(readFileSync(join(j,"original-PRE_ACTORS.json")),f.originalActorReceipt);const archive=readdirSync(j).find(n=>n.startsWith("original-actors_"));assert(archive);assert.deepEqual(readFileSync(join(j,archive)),f.actorBytes);assert.equal(JSON.parse(readFileSync(join(f.directory,"day8-validation.lock"))).pid,r.successorPid);assert.equal(f.child.signalCode,"SIGTERM");assert.deepEqual(r.scientificFamiliesClosed,[]);}finally{await f.close();}
});
for(const point of ["INTENT","STOP_ATTEMPTED","FROZEN_CUSTODY_VERIFIED"])test("T168 interruption at "+point+" restores original and refuses replay",{skip:process.platform!=="linux"},async()=>{
 const f=await fixture();try{await assert.rejects(f.run({checkpoint:stage=>{if(stage===point)throw Error("fixture interruption");}}),/fixture interruption/);await waitRunning(f.baseline.pid);assert.deepEqual(readFileSync(join(f.directory,"day8-validation.lock")),f.lock);assert.equal(f.launches(),0);await assert.rejects(f.run(),/PRIOR_HANDOFF_INTENT_NO_RETRY/);assert.equal(f.launches(),0);}finally{await f.close();}
});
for(const point of ["ORIGINAL_EXIT_VERIFIED","LOCK_ARCHIVE_DURABLE","ORIGINAL_LOCK_RETIRED","SUCCESSOR_LAUNCH_ATTEMPTED"])test("T168 interruption at "+point+" preserves explicit uncertainty without a successor retry",{skip:process.platform!=="linux"},async()=>{
 const f=await fixture();try{await assert.rejects(f.run({checkpoint:stage=>{if(stage===point)throw Error("fixture interruption");}}),/fixture interruption/);assert.equal(f.launches(),0);const j=join(f.directory,"owner-handoff-from-9184");assert(existsSync(join(j,"INTENT.json")));const archived=join(j,"original-day8-validation.lock");if(existsSync(archived))assert.deepEqual(readFileSync(archived),f.lock);else assert.deepEqual(readFileSync(join(f.directory,"day8-validation.lock")),f.lock);assert(existsSync(join(j,point+".json")));}finally{await f.close();}
});
test("T168 frozen child/custody drift resumes original before any termination",{skip:process.platform!=="linux"},async()=>{
 const f=await fixture();try{const capture=()=>{const s=captureDay8AdoptionSnapshot(f.directory);if(s.processState==="T")s.children=["123456"];return s;};await assert.rejects(f.run({capture}),/FROZEN_CUSTODY_OR_MARGIN_CHANGED/);await waitRunning(f.baseline.pid);assert.equal(f.launches(),0);assert.deepEqual(readFileSync(join(f.directory,"day8-validation.lock")),f.lock);assert(!existsSync(join(f.directory,"owner-handoff-from-9184","TERMINATION_ATTEMPTED.json")));}finally{await f.close();}
});
test("T168 ambiguous successor readiness never launches a second process or deletes its lock",{skip:process.platform!=="linux"},async()=>{
 const f=await fixture();try{await assert.rejects(f.run({verifyStartup:async()=>{throw Error("startup proof unavailable");}}),error=>{assert.match(error.message,/startup proof unavailable/);assert.equal(error.day8HandoffFailure.stage,"SUCCESSOR_STARTUP");assert.equal(error.day8HandoffFailure.transitionAttempted,true);assert.equal(formatDay8HandoffHold(error),"HOLD_P5B_DAY8_HANDOFF_SUCCESSOR_STARTUP_REDACTED_UNCERTAIN_KEEP_ORIGINAL_CUSTODY_NO_RETRY");return true;});assert.equal(f.launches(),1);const bytes=readFileSync(join(f.directory,"day8-validation.lock"));const journal=join(f.directory,"owner-handoff-from-9184"),holdFile=readdirSync(journal).find(name=>name.startsWith("HOLD-")),hold=JSON.parse(readFileSync(join(journal,holdFile),"utf8"));assert.equal(hold.failureStage,"SUCCESSOR_STARTUP");assert.equal(hold.transitionAttempted,true);assert.equal(hold.failureCode,"REDACTED");assert.equal(hold.automaticRetry,false);assert(!JSON.stringify(hold).includes("startup proof unavailable"));await assert.rejects(f.run(),/PRIOR_HANDOFF_INTENT_NO_RETRY/);assert.equal(f.launches(),1);assert.deepEqual(readFileSync(join(f.directory,"day8-validation.lock")),bytes);}finally{await f.close();}
});

test("T168 missing custody CLI reports stage and no-transition without exposing private path",{skip:process.platform!=="linux"},()=>{
 const root=mkdtempSync(join(tmpdir(),"day8-handoff-cli-missing-")),home=join(root,"private-home"),script=fileURLToPath(new URL("../scripts/v39_phase5b_day8_owner_handoff.mjs",import.meta.url));
 try{
  const outcome=spawnSync(process.execPath,[script,head],{env:{PATH:process.env.PATH,HOME:home},encoding:"utf8",timeout:10000});
  assert.equal(outcome.status,2);assert.equal(outcome.stdout,"");assert.equal(outcome.stderr.trim(),"HOLD_P5B_DAY8_HANDOFF_INITIAL_CUSTODY_AUDIT_CUSTODY_ROOT_ENOENT_NO_PROCESS_TRANSITION");assert(!outcome.stderr.includes(root));
 }finally{rmSync(root,{recursive:true,force:true});}
});
test("T168 guardian stdin disconnect after SIGSTOP restores exact original without termination",{skip:process.platform!=="linux"},async()=>{
 const f=await fixture();try{const g=f.guardian();assert.equal((await g.bound).status,"PIDFD_BOUND");await g.command("STOP","EXACT_ORIGINAL_STOPPED");g.close();await waitRunning(f.baseline.pid);assert.deepEqual(readFileSync(join(f.directory,"day8-validation.lock")),f.lock);assert.equal(f.launches(),0);}finally{await f.close();}
});

test("T168 guardian bounded inactivity after SIGSTOP restores original without a parent command",{timeout:40000,skip:process.platform!=="linux"},async()=>{
 const f=await fixture();try{const g=f.guardian();assert.equal((await g.bound).status,"PIDFD_BOUND");await g.command("STOP","EXACT_ORIGINAL_STOPPED");await once(g.process,"exit");await waitRunning(f.baseline.pid);assert.deepEqual(readFileSync(join(f.directory,"day8-validation.lock")),f.lock);assert.equal(f.launches(),0);}finally{await f.close();}
});

test("T168 guardian SIGTERM interruption after stopping original resumes the bound process",{skip:process.platform!=="linux"},async()=>{
 const f=await fixture();try{const g=f.guardian();assert.equal((await g.bound).status,"PIDFD_BOUND");await g.command("STOP","EXACT_ORIGINAL_STOPPED");const ended=once(g.process,"exit");g.process.kill("SIGTERM");await ended;await waitRunning(f.baseline.pid);assert.deepEqual(readFileSync(join(f.directory,"day8-validation.lock")),f.lock);assert.equal(f.launches(),0);}finally{await f.close();}
});
for(const [name,change,reason]of [
 ["actor run changed",(s,c)=>{s.actor.runId=99;},"SUCCESSOR_ORIGINAL_ACTOR_CUSTODY_CHANGED"],
 ["actor intent bytes changed",(s,c)=>{c.currentActorIntentSha256="changed";},"SUCCESSOR_ORIGINAL_ACTOR_CUSTODY_CHANGED"],
 ["archived intent bytes changed",(s,c)=>{c.archivedActorIntentSha256="changed";},"SUCCESSOR_ORIGINAL_ACTOR_CUSTODY_CHANGED"],
 ["new PID reused",(s,c)=>{c.expectedStartToken="999";},"SUCCESSOR_PID_REUSE_NO_RELAUNCH"]
])test("T168 successor startup refuses "+name,()=>{
 const base={pid:100,actor:{runId:8}},s={pid:101,argv:["node","/runner.mjs",head,ADOPTION_MODE],scriptBlob:"b".repeat(40),processOwned:true,startToken:"123",actor:{runId:8}},c={head,runner:"/runner.mjs",runnerBlob:"b".repeat(40),expectedStartToken:"123",actorIntentSha256:"original",currentActorIntentSha256:"original",archivedActorIntentSha256:"original"};
 change(s,c);assert.throws(()=>validateSuccessorIdentity(s,base,c),new RegExp(reason));
});
test("T168 original preparation margin cannot be consumed before successor launch",{skip:process.platform!=="linux"},async()=>{
 const f=await fixture();let now=at;try{await assert.rejects(f.run({now:()=>now,checkpoint:stage=>{if(stage==="ORIGINAL_LOCK_RETIRED")now=Date.parse("2026-12-01T15:50:00.000Z");}}),/PREPARATION_MARGIN_EXPIRED_BEFORE_LAUNCH/);assert.equal(f.launches(),0);assert(existsSync(join(f.directory,"owner-handoff-from-9184","original-day8-validation.lock")));assert(!existsSync(join(f.directory,"owner-handoff-from-9184","SUCCESSOR_LAUNCH_ATTEMPTED.json")));}finally{await f.close();}
});

test("T168 stale original wait receipt never establishes new successor readiness",()=>{
 const old={inspection:{readiness:{observedAtUtc:"2026-11-29T20:00:00.000Z"}}};assert.equal(successorHasFreshOriginalWait(old,old,{started:at,at:at+2000}),false);
});
