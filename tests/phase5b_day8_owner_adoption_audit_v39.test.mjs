import test from "node:test";
import assert from "node:assert/strict";
import {spawn,spawnSync} from "node:child_process";
import {once} from "node:events";
import {fileURLToPath} from "node:url";
import {createHash} from "node:crypto";
import {mkdtempSync,mkdirSync,writeFileSync,readFileSync,readdirSync,rmSync,symlinkSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {ADOPTION_MAIN,ADOPTION_RELAY,ADOPTION_OLD_HEAD,ADOPTION_OLD_BLOB,ADOPTION_SCOPE,ADOPTION_MODE,ADOPTION_CI_PATHS,validateDay8AdoptionSnapshot,captureDay8AdoptionSnapshot,auditDay8OwnerAdoption,isDirectDay8CliEntry,sanitizedDay8AdoptionAuditHold} from "../scripts/v39_phase5b_day8_owner_adoption_audit.mjs";
const head="a".repeat(40),merge="b".repeat(40),tree="c".repeat(40),at=Date.parse("2026-11-29T20:00:00.000Z");
const digest=createHash("sha256").update("phase5b-day8-actor-only-"+ADOPTION_MAIN).digest("hex");
function snapshot(){return {schema:"v39.phase5b.day8-adoption-snapshot.v1",pid:3560,startToken:"123456",processState:"S",processOwned:true,argv:["node","/private/original.mjs",ADOPTION_OLD_HEAD,ADOPTION_MODE],scriptBlob:ADOPTION_OLD_BLOB,lock:{schema:"v39.phase5b.day8-owner-lock.v1",pid:3560},children:[],emptyJournalDirectories:true,custodyFingerprint:"d".repeat(64),
 inspection:{schema:"v39.phase5b.prospective-source-pilot-owner.v1",status:"READONLY_ORIGINAL_PROSPECTIVE_WINDOW",reviewedMainSha:ADOPTION_MAIN,priorIntentPresent:false,workflowDispatches:0,scope:{runDayIndex:8,horizon:"T-24h",preparationOpensUtc:"2026-12-01T16:00:00.000Z"},readiness:{status:"WAIT_ORIGINAL_EARLY_DRAW",preparedCount:0,drawCount:0,eligibleForDispatch:false,observedAtUtc:"2026-11-29T12:20:00.000Z"}},
 actor:{schema:"v39.phase5b.pre-actor-diagnostic-readback.v1",status:"PRE_ACTOR_DIAGNOSTIC_VERIFIED_NO_PROVIDER_NO_WRITES",reviewedMainSha:ADOPTION_MAIN,queryDigest:digest,runDayIndex:8,runId:700008,phase6PaidGo:false,actualSourcePrePostEvidence:false,providerCalls:0,databaseWrites:0,variableWrites:0,secretChanges:0},
 actorIntent:{schema:"v39.phase5b.pre-actor-dispatch-intent.v1",reviewedMainSha:ADOPTION_MAIN,queryDigest:digest,runDayIndex:8,confirm:"ONLY_PRE_INDEPENDENT_ACTOR_PREFLIGHT_NO_PROVIDER",dispatchAttempted:true,automaticRetry:false,createdAtUtc:"2026-11-29T11:00:00.000Z"}};}
function fixture({alter=()=>{},changeSecond=()=>{}}={}){
 const paths=[];let captures=0;
 const get=async path=>{paths.push(path);let v;
 if(path==="user")v={login:"HKcode22"};
 else if(path.endsWith("/actions/runs/700008"))v={id:700008,head_sha:ADOPTION_MAIN,head_branch:"main",path:".github/workflows/phase5-one-signed-day-source-child-dispatch.yml",event:"workflow_dispatch",run_attempt:1,actor:{login:"HKcode22"},triggering_actor:{login:"HKcode22"},status:"completed",conclusion:"success",display_title:"P5 SOURCE "+digest,created_at:"2026-11-29T11:00:00Z"};
 else if(path.includes("TravnrClockRelay/git/ref"))v={object:{sha:ADOPTION_RELAY}};
 else if(path.endsWith("git/ref/heads/main"))v={object:{sha:ADOPTION_MAIN}};
 else if(path.endsWith("pulls/987"))v={state:"open",merged:false,draft:true,head:{sha:head,ref:"phase5b/20261128-pause-commission-reconcile",repo:{full_name:"HKcode22/ReplitTranvr"}},base:{sha:ADOPTION_MAIN},merge_commit_sha:merge};
 else if(path.includes("actions/runs?"))v={total_count:ADOPTION_CI_PATHS.length,workflow_runs:ADOPTION_CI_PATHS.map(path=>({path,head_sha:head,event:"pull_request",run_attempt:1,status:"completed",conclusion:"success"}))};
 else if(path.includes("/git/commits/"))v={tree:{sha:tree},parents:[{sha:ADOPTION_MAIN},{sha:head}]};
 else if(path.includes("/variables?")){const vars=path.includes("/environments/")?{}:{P6_PRIVATE_SOURCE_STORED_DISPATCH_ENABLED:"false",P6_PRIVATE_POST_PARENT_ENABLED:"false",P6_NONPAID_SOURCE_SCHEDULE_ENABLED:"false",P6_PHASE5B_RUNTIME_EXECUTABLE_SHA:ADOPTION_MAIN,P5_PRIMARY_FIDS_EXPIRY_APPROVED_MAIN_SHA:ADOPTION_MAIN,P7_EXPIRY_APPROVED_MAIN_SHA:ADOPTION_MAIN};v={total_count:Object.keys(vars).length,variables:Object.entries(vars).map(([name,value])=>({name,value}))};}
 else throw Error("unexpected path");alter(path,v);return v;};
 return {paths,get,capture:()=>{const s=snapshot();if(++captures===2)changeSecond(s);return s;},now:()=>at};
}
test("T167 exact predecessor census and exact successor CI remain read-only, never adoption permission",async()=>{const f=fixture(),r=await auditDay8OwnerAdoption(head,f);assert.equal(r.status,"ORIGINAL_DAY8_WAIT_CONFIRMED_HANDOFF_STILL_REQUIRED");assert.equal(r.exactSuccessfulWorkflowCount,34);assert.equal(r.ownerHelperAdopted,false);assert.equal(r.successorStarted,false);assert.equal(r.handoffAuthorization,false);assert.equal(r.snapshotMayBecomeStale,true);for(const k of ["processSignals","lockMutations","journalWrites","workflowDispatches","providerCalls","databaseWrites"])assert.equal(r[k],0);assert(f.paths.every(p=>!p.includes("/dispatches")));});
for(const [name,change,reason]of [
 ["wrong lock PID",s=>s.lock.pid++,"LOCK_IDENTITY"],
 ["different reviewed helper",s=>s.argv[2]=head,"ORIGINAL_HELPER_IDENTITY"],
 ["modified helper bytes",s=>s.scriptBlob="e".repeat(40),"ORIGINAL_HELPER_IDENTITY"],
 ["reused actor process",s=>s.processOwned=false,"PROCESS_NOT_IDLE_OR_OWNED"],
 ["active child",s=>s.children=["123"],"PROCESS_NOT_IDLE_OR_OWNED"],
 ["stopped process",s=>s.processState="T","PROCESS_NOT_IDLE_OR_OWNED"],
 ["uninterruptible process",s=>s.processState="D","PROCESS_NOT_IDLE_OR_OWNED"],
 ["dead process",s=>s.processState="Z","PROCESS_NOT_IDLE_OR_OWNED"],
 ["existing admission journal",s=>s.emptyJournalDirectories=false,"ORIGINAL_ADMISSION_CUSTODY_ALREADY_PRESENT"],
 ["prior SOURCE intent",s=>s.inspection.priorIntentPresent=true,"INSPECTION_SCOPE"],
 ["different original clock",s=>s.inspection.scope.preparationOpensUtc="2026-12-02T16:00:00.000Z","ORIGINAL_PREPARATION_CLOCK"],
 ["already prepared",s=>s.inspection.readiness.preparedCount=192,"ORIGINAL_WAIT_RECEIPT"],
 ["dispatch already eligible",s=>s.inspection.readiness.eligibleForDispatch=true,"ORIGINAL_WAIT_RECEIPT"],
 ["actor intended paid operation",s=>s.actorIntent.confirm="PAID","ORIGINAL_ACTOR_INTENT"],
 ["actor observed provider call",s=>s.actor.providerCalls=1,"ORIGINAL_ACTOR_RECEIPT"]
])test("T167 holds on "+name,()=>{const s=snapshot();change(s);assert.throws(()=>validateDay8AdoptionSnapshot(s,at),new RegExp(reason));});
test("T167 original prep margin is mandatory",()=>assert.throws(()=>validateDay8AdoptionSnapshot(snapshot(),Date.parse("2026-12-01T15:50:00.000Z")),/PREPARATION_MARGIN_EXPIRED/));
for(const [name,alter,reason]of [
 ["Day5 actor falsely labeled Day8",(p,v)=>{if(p.endsWith("/actions/runs/700008"))v.display_title="P5 SOURCE different-day-digest";},"ACTUAL_ORIGINAL_ACTOR_RUN"],
 ["actor predates intent",(p,v)=>{if(p.endsWith("/actions/runs/700008"))v.created_at="2026-11-28T11:00:00Z";},"ACTUAL_ORIGINAL_ACTOR_RUN"],
 ["current main changed",(p,v)=>{if(p.endsWith("git/ref/heads/main")&&!p.includes("Relay"))v.object.sha=head;},"DEPLOYED_MAIN_OR_RELAY_DRIFT"],
 ["prior #32 relay pin",(p,v)=>{if(p.includes("TravnrClockRelay/git/ref"))v.object.sha="4a061e1521c786d579dec1ccfa32ed0adec83a34";},"DEPLOYED_MAIN_OR_RELAY_DRIFT"],
 ["candidate changed",(p,v)=>{if(p.endsWith("pulls/987"))v.head.sha=merge;},"EXACT_CANDIDATE"],
 ["CI missing workflow",(p,v)=>{if(p.includes("actions/runs?"))v.workflow_runs.pop();},"EXACT_SUCCESSOR_CI"],
 ["CI rerun",(p,v)=>{if(p.includes("actions/runs?"))v.workflow_runs[0].run_attempt=2;},"EXACT_SUCCESSOR_CI"],
 ["different tested tree",(p,v)=>{if(p.endsWith("/git/commits/"+merge))v.tree.sha=head;},"CI_MERGE_TREE_IDENTITY"],
 ["paid parent enabled",(p,v)=>{if(p.includes("/actions/variables?"))v.variables[0].value="true";},"PAUSE_OR_RUNTIME_PIN"],
 ["protected override enabled",(p,v)=>{if(p.includes("/environments/")){v.total_count=1;v.variables=[{name:"P6_PRIVATE_POST_PARENT_ENABLED",value:"true"}];}},"PAUSE_OR_RUNTIME_PIN"],
 ["incomplete variable page",(p,v)=>{if(p.includes("/actions/variables?"))v.total_count++;},"VARIABLE_PAGE"]
])test("T167 holds on "+name,async()=>await assert.rejects(auditDay8OwnerAdoption(head,fixture({alter})),new RegExp(reason)));
for(const [name,change]of [["PID reuse",s=>s.startToken="999"],["receipt drift",s=>s.custodyFingerprint="f".repeat(64)]])test("T167 detects "+name+" across remote reads",async()=>await assert.rejects(auditDay8OwnerAdoption(head,fixture({changeSecond:change})),/PROCESS_OR_CUSTODY_CHANGED/));
test("T167 actual filesystem snapshot reads preserve lock and original journals byte-for-byte",{skip:process.platform!=="linux"},()=>{
 const root=mkdtempSync(join(tmpdir(),"day8-readonly-audit-")),custody=join(root,"custody"),proc=join(root,"proc"),pid=join(proc,"3560"),script=join(root,"original.mjs"),s=snapshot();
 try{
 for(const d of [custody,proc,pid,join(pid,"task","3560"),... ["source","conditional-post","day8-prepare","actors"].map(n=>join(custody,n))])mkdirSync(d,{recursive:true,mode:0o700});
 const put=(path,value)=>writeFileSync(path,typeof value==="string"?value:JSON.stringify(value),{mode:0o600});
 put(script,"// known fixture, not original production bytes\n");put(join(custody,"day8-validation.lock"),s.lock);put(join(custody,"PILOT_INSPECT_T24h.json"),s.inspection);put(join(custody,"PRE_ACTORS.json"),s.actor);put(join(custody,"actors","phase5b-pre-actor-intent-"+ADOPTION_MAIN+"-"+digest+".json"),s.actorIntent);
 put(join(pid,"cmdline"),["node",script,ADOPTION_OLD_HEAD,ADOPTION_MODE,""].join("\0"));put(join(pid,"stat"),"3560 (node) S "+Array(18).fill("0").join(" ")+" 123456 0\n");put(join(pid,"task","3560","children"),"");symlinkSync(root,join(pid,"cwd"));symlinkSync("/usr/bin/node",join(pid,"exe"));
 const prior=readFileSync(join(custody,"day8-validation.lock")),names=readdirSync(custody);const got=captureDay8AdoptionSnapshot(custody,{procRoot:proc});assert.equal(got.startToken,"123456");assert.deepEqual(got.children,[]);assert.equal(got.emptyJournalDirectories,true);assert.deepEqual(readFileSync(join(custody,"day8-validation.lock")),prior);assert.deepEqual(readdirSync(custody),names);assert.throws(()=>validateDay8AdoptionSnapshot(got,at),/ORIGINAL_HELPER_IDENTITY/);
 }finally{rmSync(root,{recursive:true,force:true});}
});

test("T167 actual Linux CLI refuses unrecognized sleeping process without signaling, modifying custody or exposing stderr",{skip:process.platform!=="linux"},async()=>{
 assert.equal(process.platform,"linux","owner and hosted CI are Linux");
 const root=mkdtempSync(join(tmpdir(),"day8-actual-cli-")),home=join(root,"home"),custody=join(home,".phase5b-day8-production-evidence",ADOPTION_SCOPE),script=join(root,"sleeping.mjs"),s=snapshot();
 let child;
 try{
  for(const d of [custody,...["source","conditional-post","day8-prepare","actors"].map(n=>join(custody,n))])mkdirSync(d,{recursive:true,mode:0o700});
  const put=(path,value)=>writeFileSync(path,typeof value==="string"?value:JSON.stringify(value),{mode:0o600});
  put(script,'process.send("READY");process.on("message",()=>process.exit(0));setInterval(()=>{},1000);\n');
  child=spawn(process.execPath,[script,ADOPTION_OLD_HEAD,ADOPTION_MODE],{stdio:["ignore","pipe","pipe","ipc"]});
  await once(child,"message");s.pid=child.pid;s.lock.pid=child.pid;
  put(join(custody,"day8-validation.lock"),s.lock);put(join(custody,"PILOT_INSPECT_T24h.json"),s.inspection);put(join(custody,"PRE_ACTORS.json"),s.actor);put(join(custody,"actors","phase5b-pre-actor-intent-"+ADOPTION_MAIN+"-"+digest+".json"),s.actorIntent);
  const before=readFileSync(join(custody,"day8-validation.lock")),names=readdirSync(custody);
  const seen=captureDay8AdoptionSnapshot(custody);assert.equal(seen.pid,child.pid);assert.match(seen.startToken,/^\d+$/);assert.equal(seen.emptyJournalDirectories,true);assert.deepEqual(seen.children,[]);
  const outcome=spawnSync(process.execPath,[fileURLToPath(new URL("../scripts/v39_phase5b_day8_owner_adoption_audit.mjs",import.meta.url)),head],{env:{PATH:process.env.PATH,HOME:home,GH_TOKEN:"SYNTHETIC_PRIVATE_TOKEN_MUST_NOT_APPEAR",DATABASE_URL:"SYNTHETIC_PRIVATE_DATABASE_MUST_NOT_APPEAR"},encoding:"utf8",timeout:10000});
  assert.equal(outcome.status,2);assert.match(outcome.stderr,/HOLD_P5B_DAY8_ADOPTION_AUDIT_(?:INITIAL_CUSTODY|CUSTODY_ROOT|ORIGINAL_HELPER_IDENTITY|PREPARATION_MARGIN_EXPIRED|UNAVAILABLE_NO_CHANGES)_[A-Z0-9_]+_READ_ONLY/);assert.equal(outcome.stdout,"");assert(!outcome.stderr.includes("SYNTHETIC_PRIVATE"));assert.equal(child.exitCode,null);assert.equal(child.signalCode,null);assert.deepEqual(readFileSync(join(custody,"day8-validation.lock")),before);assert.deepEqual(readdirSync(custody),names);
 }finally{if(child&&child.exitCode===null){const exit=once(child,"exit");child.send("END_DISPOSABLE_TEST");await exit;}rmSync(root,{recursive:true,force:true});}
});

test("T167 stdin module import skips direct-entry realpath guard for dash",()=>{
 const moduleUrl=new URL("../scripts/v39_phase5b_day8_owner_adoption_audit.mjs",import.meta.url).href;
 const source=`import {ADOPTION_SCOPE} from ${JSON.stringify(moduleUrl)}; console.log(ADOPTION_SCOPE);`;
 const outcome=spawnSync(process.execPath,["--input-type=module","-"],{input:source,encoding:"utf8",timeout:10000});
 assert.equal(outcome.status,0,outcome.stderr);assert.equal(outcome.stdout,ADOPTION_SCOPE+"\n");assert.equal(outcome.stderr,"");
 assert.equal(isDirectDay8CliEntry("-",moduleUrl),false);
 assert.equal(isDirectDay8CliEntry(fileURLToPath(new URL("../scripts/v39_phase5b_day8_owner_adoption_audit.mjs",import.meta.url)),moduleUrl),true);
});

test("T167 audit HOLD exposes a safe stage and allowlisted filesystem code only",()=>{
 const error=Object.assign(new Error("/home/owner/private/day8-validation.lock"),{code:"ENOENT"});
 const hold=sanitizedDay8AdoptionAuditHold(error,"CUSTODY_ROOT");
 assert.equal(hold,"HOLD_P5B_DAY8_ADOPTION_AUDIT_CUSTODY_ROOT_ENOENT_READ_ONLY");
 assert(!hold.includes("/home/owner"));assert(!hold.includes("day8-validation.lock"));
});

test("T167 absent custody root reports a stage-specific redacted read-only HOLD",{skip:process.platform!=="linux"},()=>{
 const root=mkdtempSync(join(tmpdir(),"day8-missing-root-")),home=join(root,"private-home"),missing=join(home,".phase5b-day8-production-evidence",ADOPTION_SCOPE);
 try{
  const outcome=spawnSync(process.execPath,[fileURLToPath(new URL("../scripts/v39_phase5b_day8_owner_adoption_audit.mjs",import.meta.url)),head],{env:{PATH:process.env.PATH,HOME:home},encoding:"utf8",timeout:10000});
  assert.equal(outcome.status,2);assert.equal(outcome.stdout,"");assert.equal(outcome.stderr.trim(),"HOLD_P5B_DAY8_ADOPTION_AUDIT_CUSTODY_ROOT_ENOENT_READ_ONLY");assert(!outcome.stderr.includes(root));assert(!outcome.stderr.includes(missing));
 }finally{rmSync(root,{recursive:true,force:true});}
});

function paginatedVariablesFixture({total=71,changePage=()=>{}}={}){
 const required={P6_PRIVATE_SOURCE_STORED_DISPATCH_ENABLED:"false",P6_PRIVATE_POST_PARENT_ENABLED:"false",P6_NONPAID_SOURCE_SCHEDULE_ENABLED:"false",P6_PHASE5B_RUNTIME_EXECUTABLE_SHA:ADOPTION_MAIN,P5_PRIMARY_FIDS_EXPIRY_APPROVED_MAIN_SHA:ADOPTION_MAIN,P7_EXPIRY_APPROVED_MAIN_SHA:ADOPTION_MAIN};
 const rows=[...Array.from({length:total-6},(_,n)=>({name:"UNRELATED_EXISTING_VARIABLE_"+n,value:"SYNTHETIC_UNRELATED_VALUE"})),...Object.entries(required).map(([name,value])=>({name,value}))];
 return fixture({alter:(path,value)=>{
  if(!path.includes("/variables?"))return;
  const parsed=new URL("https://api.github.com/"+path),page=Number(parsed.searchParams.get("page"));
  assert.equal(parsed.searchParams.get("per_page"),"30","reuse the production thirty-row GitHub variable census");
  value.total_count=rows.length;value.variables=rows.slice((page-1)*30,page*30).map(v=>({...v}));
  changePage({path,page,value,rows});
 }});
}
for(const total of [31,71,1000])test("T167 reads complete production thirty-row variable census with "+total+" variables per scope",async()=>{
 const f=paginatedVariablesFixture({total}),result=await auditDay8OwnerAdoption(head,f);
 assert.equal(result.status,"ORIGINAL_DAY8_WAIT_CONFIRMED_HANDOFF_STILL_REQUIRED");
 assert.equal(f.paths.filter(p=>p.includes("/variables?")).length,2*Math.ceil(total/30));
 assert.equal(result.handoffAuthorization,false);assert.equal(result.databaseWrites,0);assert.equal(result.lockMutations,0);
});
for(const [name,changePage,reason]of [
 ["total changes on second page",({page,value})=>{if(page===2)value.total_count++;},"VARIABLE_PAGE"],
 ["paid shadow appears in protected third page",({path,page,value})=>{if(path.includes("/environments/")&&page===3)value.variables.find(v=>v.name==="P6_PRIVATE_POST_PARENT_ENABLED").value="true";},"PAUSE_OR_RUNTIME_PIN"],
 ["final variable page is incomplete",({page,value})=>{if(page===3)value.variables.pop();},"VARIABLE_PAGE"],
 ["duplicate appears in final page",({page,value,rows})=>{if(page===3)value.variables[0]={...rows[0]};},"VARIABLE_SET"]
])test("T167 refuses paginated census when "+name,async()=>await assert.rejects(auditDay8OwnerAdoption(head,paginatedVariablesFixture({changePage})),new RegExp(reason)));
