import test from "node:test";
import assert from "node:assert/strict";
import {copyFileSync,existsSync,mkdirSync,mkdtempSync,readFileSync,rmSync,writeFileSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {fileURLToPath} from "node:url";
import {spawnSync} from "node:child_process";

// Execute the actual guard and the byte-identical local production wrapper.
// Only Git metadata is simulated. No repository, provider or deployment is
// touched, and npm is trapped so an accidental callback build cannot run.
const BASE="24df876fc612c0e4fdfb6f69585ed90bcc56f9b8";
const BASE_982="697501b9443837018414082434cbe798ab835f92";
const BASE_POST="9426eda5f749e43b1e798b1c308f5c428f696882";
const PIN="c3c3050e12c4e327f9c82c35c95f856f3c1cbd20";
const HEAD="a".repeat(40);
const MATCHER="server/lib/disruption/phase5ConditionalPostOutcomeMatcher_v39.ts";
const WRAPPER="scripts/v39_phase5_callback_release_v5_reviewed_build_v39.sh";
const GUARD="scripts/v39_phase5b_callback_worker_only_guard.sh";
const priorInputs=[
 "server/lib/disruption/phase5AmendmentEGateOutDelayLabel_v39.ts",
 MATCHER,
 "server/lib/disruption/phase5ConditionalPrePermitPreparation_v39.ts",
 "server/lib/disruption/phase5ConditionalSignedSchedulePair_v39.ts",
 "server/lib/disruption/phase5V0083FuturePostOriginalDb_v39.ts",
 "server/lib/disruption/phase6NativePostSignedPublication_v39.mjs",
 "server/lib/disruption/phase6PostNativePreCandidateReadOnce_v39.mjs",
 "server/lib/disruption/phase7LocalPrivatePreHandoff_v39.ts"
];
const worker982Inputs=[
 MATCHER,
 "server/lib/disruption/phase5ConditionalFidsServiceRecovery_v39.ts",
 "server/lib/disruption/phase5ConditionalBoundSourceReview_v39.ts",
 "server/lib/disruption/phase6LaterT24EvidenceBatchReadOnly_v39.ts",
 "server/lib/disruption/phase5ConditionalPrePermitPreparation_v39.ts",
 "server/lib/disruption/phase6StoredSourceNativeCandidateAudit_v39.mjs"
];
const fullInputs=[...new Set([...priorInputs,...worker982Inputs])];
const postInputs=[MATCHER,"server/lib/disruption/phase5ConditionalSignedSchedulePair_v39.ts","server/lib/disruption/phase5ProspectiveProviderScheduleRevisionPrimary_v39.ts","server/lib/disruption/phase5V0083FuturePostOriginalDb_v39.ts","server/lib/disruption/phase6PostNativePreCandidateReadOnce_v39.mjs"];
const postUnion=[...new Set([...fullInputs,...postInputs])];
const repositoryRoot=fileURLToPath(new URL("../",import.meta.url));
const holdMarker="PHASE5B_WORKER_ONLY_CALLBACK_SCOPE_HOLD";
const passMarker="PHASE5B_WORKER_ONLY_CALLBACK_PUBLICATION_REFUSED_AS_REQUIRED";

const gitMock=String.raw`#!/usr/bin/env node
const fs=require("node:fs");
const args=process.argv.slice(2);
const fixture=JSON.parse(fs.readFileSync(process.env.P5B_CALLBACK_FIXTURE,"utf8"));
fs.appendFileSync(process.env.P5B_CALLBACK_TRACE,JSON.stringify(args)+"\n");
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const finish=(code,text="")=>{if(text)process.stdout.write(text);process.exit(code);};
const unexpected=why=>{
 fs.appendFileSync(process.env.P5B_CALLBACK_UNEXPECTED_GIT,JSON.stringify({why,args})+"\n");
 finish(91,why+"\n");
};
const matches=(path,spec)=>{
 if(path===spec||path.startsWith(spec+"/"))return true;
 const parts=spec.split("*").map(x=>x.replace(/[.*+?^$\x7b\x7d()|[\]\\]/g,"\\$&"));
 return spec.includes("*")&&new RegExp("^"+parts.join(".*")+"$").test(path);
};
const within=(paths,specs)=>paths.filter(path=>specs.some(spec=>matches(path,spec)));
if(same(args,["rev-parse","HEAD"]))finish(0,fixture.head+"\n");
if(same(args,["rev-parse","--show-toplevel"]))finish(0,fixture.root+"\n");
if(args[0]==="merge-base"&&args[1]==="--is-ancestor"&&args[3]==="HEAD"&&args.length===4)
 finish(fixture.missingAncestors.includes(args[2])?1:0);
if(same(args,["cat-file","-e",fixture.pin+"^{commit}"]))finish(0);
if(same(args,["show",fixture.pin+":.replit"]))finish(0,fixture.oldReplit);
const separator=args.indexOf("--"),specs=args.slice(separator+1);
if(args[0]==="diff"&&separator>0){
 const prefix=args.slice(0,separator);
 let changes;
 if(same(prefix,["diff","--quiet","HEAD"]))changes=fixture.unstaged;
 else if(same(prefix,["diff","--cached","--quiet"])||same(prefix,["diff","--cached","--quiet","HEAD"]))changes=fixture.staged;
 else if(prefix[1]==="--quiet"&&prefix[3]==="HEAD"&&prefix.length===4){
  const base=prefix[2];
  if(!Object.hasOwn(fixture.changes,base))unexpected("UNEXPECTED_GIT_BASE");
  changes=fixture.changes[base];
  // The outer guard sees drift. In this negative case the real wrapper is
  // falsely told source equivalence on its own later read and returns 0.
  // The guard must reject that successful --verify-only result, not publish.
  if(base===fixture.pin&&fixture.wrapperFalseSuccess){
   const calls=fs.readFileSync(process.env.P5B_CALLBACK_TRACE,"utf8").trim().split("\n").map(JSON.parse);
   const pinReads=calls.filter(a=>a[0]==="diff"&&a[1]==="--quiet"&&a[2]===fixture.pin).length;
   if(pinReads>1)changes=[];
  }
 }else if(prefix[1]==="--name-only"&&prefix[2]==="--no-renames"&&prefix[4]==="HEAD"&&prefix.length===5){
  const base=prefix[3];
  if(base===fixture.failNameRead)finish(128);
  if(!Object.hasOwn(fixture.changes,base))unexpected("UNEXPECTED_GIT_BASE");
  const names=within(fixture.changes[base],specs);
  finish(0,names.length?names.join("\n")+"\n":"");
 }
 if(changes)finish(within(changes,specs).length?1:0);
}
if(same(args.slice(0,separator),["ls-files","--others","--exclude-standard"])||same(args.slice(0,separator),["ls-files","--others","--directory","--no-empty-directory"])){ 
 if(fixture.failUntrackedRead)finish(128);
 const names=within(fixture.untracked,specs);
 finish(0,names.length?names.join("\n")+"\n":"");
}
unexpected("UNEXPECTED_GIT_COMMAND");
`;

function runGuard(options={}){
 const root=mkdtempSync(join(tmpdir(),"v39-p5b-callback-scope-"));
 try{
  mkdirSync(join(root,"scripts"));mkdirSync(join(root,"bin"));
  const activeGuard=options.candidate?"scripts/v39_phase5b_build_identity_candidate_guard.sh":GUARD;
  copyFileSync(join(repositoryRoot,activeGuard),join(root,activeGuard));
  copyFileSync(join(repositoryRoot,WRAPPER),join(root,WRAPPER));
  const originalWrapper=readFileSync(join(repositoryRoot,WRAPPER));
  assert.deepEqual(readFileSync(join(root,WRAPPER)),originalWrapper);
  const oldReplit='build = ["bash", "scripts/v39_phase5_callback_release_v4_reviewed_build_v39.sh"]\n';
  writeFileSync(join(root,".replit"),options.v6?`build = ["bash", "scripts/v39_phase5_callback_release_v6_reviewed_build_v39.sh", "${PIN}"]\n`:oldReplit.replace("release_v4_","release_v5_"));
  writeFileSync(join(root,"bin","git"),gitMock,{mode:0o700});
  const buildTrace=join(root,"unexpected-build");
  writeFileSync(join(root,"bin","npm"),'#!/usr/bin/env bash\nprintf "BUILD_ATTEMPTED\\n" >> "$P5B_CALLBACK_BUILD_TRACE"\nexit 97\n',{mode:0o700});
  const trace=join(root,"git-trace.jsonl"),fixturePath=join(root,"fixture.json"),unexpectedGit=join(root,"unexpected-git.jsonl");
  const fixture={root,pin:PIN,head:HEAD,oldReplit,missingAncestors:[],
   changes:{[BASE]:fullInputs,[BASE_982]:worker982Inputs,[PIN]:fullInputs},
   unstaged:[],staged:[],untracked:[],wrapperFalseSuccess:false,...options.fixture};
  writeFileSync(fixturePath,JSON.stringify(fixture));
  const result=spawnSync("bash",[join(root,activeGuard),...(options.v6?["--offline-v6-successor",options.base??BASE_982,options.head??HEAD,options.pin??PIN]:[options.base??BASE_982,options.head??HEAD])],{
   cwd:root,encoding:"utf8",timeout:15000,
   env:{...process.env,PATH:join(root,"bin")+":"+process.env.PATH,V39_BUILD_GIT_HEAD:options.override??"",
    P5B_CALLBACK_FIXTURE:fixturePath,P5B_CALLBACK_TRACE:trace,P5B_CALLBACK_BUILD_TRACE:buildTrace,
    P5B_CALLBACK_UNEXPECTED_GIT:unexpectedGit}
  });
  assert.equal(result.error,undefined,result.error?.message);
  const calls=existsSync(trace)?readFileSync(trace,"utf8").trim().split("\n").filter(Boolean).map(JSON.parse):[];
  assert.equal(existsSync(unexpectedGit),false,existsSync(unexpectedGit)?readFileSync(unexpectedGit,"utf8"):"unexpected Git command");
  assert.equal(existsSync(buildTrace),false,"callback build was attempted");
  assert.equal(existsSync(join(root,"dist")),false,"callback binary artifacts were created");
  assert.deepEqual(readFileSync(join(root,WRAPPER)),originalWrapper,"production wrapper changed");
  assert.doesNotMatch(result.stdout+result.stderr,/UNEXPECTED_GIT_/);
  return {...result,calls};
 }finally{rmSync(root,{recursive:true,force:true});}
}

const wrapperReadCount=result=>result.calls.filter(a=>a[0]==="rev-parse"&&a[1]==="--show-toplevel").length;
function assertHold(result,{wrapperRan=false}={}){
 assert.equal(result.status,2,result.stdout+result.stderr);
 assert.equal(result.stdout,"");
 assert.equal(result.stderr.trim(),holdMarker);
 assert.equal(wrapperReadCount(result),wrapperRan?1:0);
}

test("T136/T139 worker-only #982 requires all six reviewed repairs and the twelve-file historical union while refusing publication",()=>{
 assert.equal(priorInputs.length,8);assert.equal(worker982Inputs.length,6);assert.equal(fullInputs.length,12);
 for(const changes of [
  {[BASE]:fullInputs,[BASE_982]:worker982Inputs,[PIN]:fullInputs},
  {[BASE]:[...fullInputs].reverse(),[BASE_982]:[...worker982Inputs].reverse(),[PIN]:fullInputs}
 ]){
  const result=runGuard({fixture:{changes}});
  assert.equal(result.status,0,result.stdout+result.stderr);
  assert.equal(result.stdout.trim(),passMarker);assert.equal(result.stderr,"");
  assert.equal(wrapperReadCount(result),1);
  const pinDiffs=result.calls.filter(a=>a[0]==="diff"&&a[1]==="--quiet"&&a[2]===PIN);
  assert.equal(pinDiffs.length,2,"both guard and real wrapper independently inspect the unchanged runtime PIN");
  assert.ok(result.calls.some(a=>a[0]==="cat-file"&&a[2]===PIN+"^{commit}"));
 }
});

test("T139 #982 refuses every missing repair, the former matcher-only subset and any additional input",()=>{
 const missing=worker982Inputs.map(path=>worker982Inputs.filter(x=>x!==path));
 const historicalExtra="server/lib/disruption/phase5ConditionalSignedSchedulePair_v39.ts";
 for(const changed of [...missing,[MATCHER],[],
  [...worker982Inputs,historicalExtra],[historicalExtra,...worker982Inputs],
  [...worker982Inputs,"server/unreviewed.ts"]])
  assertHold(runGuard({fixture:{changes:{[BASE]:fullInputs,[BASE_982]:changed,[PIN]:fullInputs}}}));
});

test("T139 #982 independently requires every member of the full historical union and refuses extra drift",()=>{
 for(const changed of [...fullInputs.map(path=>fullInputs.filter(x=>x!==path)),[...fullInputs,"server/unreviewed.ts"]])
  assertHold(runGuard({fixture:{changes:{[BASE]:changed,[BASE_982]:worker982Inputs,[PIN]:fullInputs}}}));
});

test("T136 preserves the complete original eight-file scope and the legacy accepted base",()=>{
 const legacy=runGuard({base:BASE,fixture:{changes:{[BASE]:priorInputs,[BASE_982]:[],[PIN]:priorInputs}}});
 assert.equal(legacy.status,0,legacy.stdout+legacy.stderr);assert.equal(legacy.stdout.trim(),passMarker);
 assert.equal(wrapperReadCount(legacy),1);
 // The legacy selector cannot be used to waive the new successor scope.
 assertHold(runGuard({base:BASE}));
 for(const changed of [priorInputs.slice(1),[...priorInputs,"server/unreviewed.ts"]])
  assertHold(runGuard({base:BASE,fixture:{changes:{[BASE]:changed,[BASE_982]:[],[PIN]:priorInputs}}}));
});

test("T136 refuses changed .replit or reviewed callback wrappers without executing the wrapper",()=>{
 for(const path of [".replit",WRAPPER,"scripts/v39_phase5_reviewed_source_build_v39.sh",
  "scripts/v39_phase5_callback_release_v4_reviewed_build_v39.sh"]){
  assertHold(runGuard({fixture:{changes:{[BASE]:[...fullInputs,path],[BASE_982]:[...worker982Inputs,path],[PIN]:fullInputs}}}));
  // A contradictory base read must not let #982's independent protection go missing.
  assertHold(runGuard({fixture:{changes:{[BASE]:fullInputs,[BASE_982]:[...worker982Inputs,path],[PIN]:fullInputs}}}));
 }
});

test("T136 refuses dirty tracked, staged and untracked executable/publication inputs",()=>{
 for(const key of ["unstaged","staged","untracked"])
  for(const path of [MATCHER,worker982Inputs[1],".replit",WRAPPER])assertHold(runGuard({fixture:{[key]:[path]}}));
});

test("T136 requires actual verify-only exit-2 HOLD and rejects a false successful real wrapper",()=>{
 const result=runGuard({fixture:{wrapperFalseSuccess:true}});
 assertHold(result,{wrapperRan:true});
 assert.ok(result.calls.some(a=>a[0]==="show"&&a[1]===PIN+":.replit"),"real wrapper reached its verify-only source-equivalence path");
 assert.equal(result.calls.filter(a=>a[0]==="rev-parse"&&a[1]==="HEAD").length,2,"real wrapper passed its configuration checks and reached its successful verify-only return");
});

test("T136 refuses unknown metadata, wrong head/ancestry, clean runtime PIN and code-identity override",()=>{
 assertHold(runGuard({head:"b".repeat(40)}));
 for(const missing of [BASE,BASE_982,PIN])assertHold(runGuard({fixture:{missingAncestors:[missing]}}));
 for(const base of [BASE,BASE_982])assertHold(runGuard({fixture:{failNameRead:base}}));
 assertHold(runGuard({fixture:{changes:{[BASE]:fullInputs,[BASE_982]:worker982Inputs,[PIN]:[]}}}));
 assertHold(runGuard({override:PIN}));
});

test("T142 exact POST-worker successor refuses callback publication and unreviewed drift",()=>{
 const post=postInputs,full=postUnion;
 const changes={[BASE]:full,[BASE_982]:worker982Inputs,[BASE_POST]:post,[PIN]:full};
 const result=runGuard({base:BASE_POST,fixture:{changes}});
 assert.equal(result.status,0,result.stdout+result.stderr);
 assert.equal(result.stdout.trim(),passMarker);
 assert.equal(wrapperReadCount(result),1);
 for(const changed of [post.slice(1),[...post,"server/unreviewed.ts"],[...post,WRAPPER]])
  assertHold(runGuard({base:BASE_POST,fixture:{changes:{...changes,[BASE_POST]:changed}}}));
});

test("T146 conditional Packet B worker successor preserves callback publication refusal",()=>{
 const base="a02e3d6eddc378871f030848235746de160b71e5",scoped="server/lib/disruption/phase7PostScopedGroup_v39.ts",union=[...postUnion,scoped];
 assert.equal(union.length,14);
 const p7=[scoped,"server/lib/disruption/phase5V0083FuturePostOriginalDb_v39.ts","server/lib/disruption/phase6LaterT24EvidenceBatchReadOnly_v39.ts","server/lib/disruption/phase6PostNativePreCandidateReadOnce_v39.mjs"];
 const changes={[BASE]:union,[base]:p7,[PIN]:union};
 const result=runGuard({base,fixture:{changes}});
 assert.equal(result.status,0,result.stdout+result.stderr);
 assert.equal(result.stdout.trim(),passMarker);
 assert.equal(wrapperReadCount(result),1);
 for(const incomplete of union.map(path=>union.filter(x=>x!==path)))
  assertHold(runGuard({base,fixture:{changes:{...changes,[BASE]:incomplete}}}));
 for(const missing of p7)assertHold(runGuard({base,fixture:{changes:{...changes,[base]:p7.filter(x=>x!==missing)}}}));
 assertHold(runGuard({base,fixture:{changes:{...changes,[base]:[]}}}));
 assertHold(runGuard({base,fixture:{changes:{...changes,[base]:[...p7,"server/index.ts"]}}}));
});

test("F026 #985 exact PRE writer compatibility worker change refuses callback publication",()=>{
 const base="f441a5e6cde2a6bf8d3ca4be6b5b3219aa1c04fe",changed="server/lib/disruption/phase7PrePolicyCommission_v39.ts";
 const heartbeat="server/lib/disruption/phase6AutonomousGithubControllerHeartbeat_v39.mjs";
 const audit="server/lib/disruption/phase6ActualPostOutcomeObservability_v39.ts";
 const revision="server/lib/disruption/phase5ProspectiveProviderScheduleRevisionPrimary_v39.ts";
 const full=[...postUnion,"server/lib/disruption/phase7PostScopedGroup_v39.ts",changed,heartbeat,audit];
 assert.equal(full.length,17);
 const exact=[changed,heartbeat,"server/lib/disruption/phase6LaterT24EvidenceBatchReadOnly_v39.ts","server/lib/disruption/phase7PostScopedGroup_v39.ts",revision,audit];
 const changes={[BASE]:full,[base]:exact,[PIN]:full};
 const result=runGuard({base,fixture:{changes}});
 assert.equal(result.status,0,result.stdout+result.stderr);assert.equal(result.stdout.trim(),passMarker);
 for(const incomplete of full.map(path=>full.filter(x=>x!==path)))assertHold(runGuard({base,fixture:{changes:{...changes,[BASE]:incomplete}}}));
 for(const invalid of [[],...exact.map(path=>exact.filter(x=>x!==path)),[...exact,"server/unreviewed.ts"],[...exact,WRAPPER]])assertHold(runGuard({base,fixture:{changes:{...changes,[base]:invalid}}}));
});

test("F042 #986 exact prospective issuer and separate settlement workers preserve real callback refusal",()=>{
 const base="86fac97f769c8fb3f4cc59ba0c0cca0c617b4269";
 const exact=[
  "server/lib/disruption/phase5ConditionalBoundSourceReview_v39.ts",
  "server/lib/disruption/phase5ConditionalPrePermitPreparation_v39.ts",
  "server/lib/disruption/phase5ConditionalPreQueuePacket_v39.ts",
  "server/lib/disruption/phase5ConditionalSignedSchedulePair_v39.ts",
  "server/lib/disruption/phase5V0083FuturePostOriginalDb_v39.ts",
  "server/lib/disruption/phase6ConditionalPostRequestBinding_v39.ts",
  "server/lib/disruption/phase6ConditionalPostSignedPublication_v39.ts",
  "server/lib/disruption/phase6ConditionalSchedulePolicyCompiler_v39.ts",
  "server/lib/disruption/phase6ConditionalScheduleProtectedRuntime_v39.ts",
  "server/lib/disruption/phase6ConditionalScheduleReceiptProducer_v39.ts",
  "server/lib/disruption/phase6ConditionalScheduleReceipts_v39.ts",
  "server/lib/disruption/phase6LaterT24EvidenceBatchReadOnly_v39.ts",
  "server/lib/disruption/phase6NativePostSignedPublication_v39.d.mts",
  "server/lib/disruption/phase6NativePostSignedPublication_v39.mjs",
  "server/lib/disruption/phase6PostNativePreCandidateReadOnce_v39.d.mts",
  "server/lib/disruption/phase6PrivateSourcePostPublisherOnce_v39.d.mts",
  "server/lib/disruption/phase7ConditionalScheduleSettlement_v39.ts",
  "server/lib/disruption/phase7DurableDerivedBundleCandidate_v39.ts",
  "server/lib/disruption/phase7ExactSourcePreProofProducer_v39.ts",
  "server/lib/disruption/phase7LocalPrivatePostHandoff_v39.ts",
  "server/lib/disruption/phase7PostPreservationBridge_v39.ts",
  "server/lib/disruption/phase7RetainedPreCoverage_v39.ts",
  "server/lib/disruption/phase7StoredPostRecoveryAdmission_v39.ts"
];
 const full=[...new Set([...postUnion,
  "server/lib/disruption/phase7PostScopedGroup_v39.ts",
  "server/lib/disruption/phase7PrePolicyCommission_v39.ts",
  "server/lib/disruption/phase6AutonomousGithubControllerHeartbeat_v39.mjs",
  "server/lib/disruption/phase6ActualPostOutcomeObservability_v39.ts",...exact])];
 const changes={[BASE]:full,[base]:exact,[PIN]:full};
 const result=runGuard({base,fixture:{changes}});
 assert.equal(result.status,0,result.stdout+result.stderr);assert.equal(result.stdout.trim(),passMarker);
 assert.equal(wrapperReadCount(result),1);
 for(const missing of exact)assertHold(runGuard({base,fixture:{changes:{...changes,[base]:exact.filter(x=>x!==missing)}}}));
 for(const extra of ["server/index.ts","server/unreviewed.ts","client/src/App.tsx",WRAPPER,".replit"])
  assertHold(runGuard({base,fixture:{changes:{...changes,[base]:[...exact,extra]}}}));
 for(const key of ["unstaged","staged","untracked"])assertHold(runGuard({base,fixture:{changes,[key]:[exact[0]]}}));
 assertHold(runGuard({base,fixture:{changes,wrapperFalseSuccess:true}}),{wrapperRan:true});
 // F059/T125 recurrence: #987 changes only owner helpers/tests/docs; exact
 // deployed callback inputs must be unchanged and the real wrapper must HOLD.
 const deployed="b7ca27f81d85525a0f473b25859748b5b68ab854";
 const ownerChanges={...changes,[deployed]:[]};
 const owner=runGuard({base:deployed,fixture:{changes:ownerChanges}});
 assert.equal(owner.status,0,owner.stdout+owner.stderr);
 assert.equal(owner.stdout.trim(),passMarker);
 assert.equal(wrapperReadCount(owner),1);
 for(const path of [exact[0],"server/unreviewed.ts","client/src/App.tsx",WRAPPER,".replit","scripts/v39_phase5_callback_release_v4_reviewed_build_v39.sh"])
  assertHold(runGuard({base:deployed,fixture:{changes:{...ownerChanges,[deployed]:[path]}}}));
 assertHold(runGuard({base:deployed,fixture:{changes:{...ownerChanges,[base]:exact.slice(1)}}}));
 assertHold(runGuard({base:deployed,fixture:{changes:ownerChanges,missingAncestors:[deployed]}}));
 assertHold(runGuard({base:deployed,fixture:{changes:ownerChanges,wrapperFalseSuccess:true}}),{wrapperRan:true});
 const workflow=readFileSync(join(repositoryRoot,".github/workflows/phase5-reviewed-replit-callback-only-build-no-provider.yml"),"utf8");
 assert.ok(workflow.includes("github.event.pull_request.base.sha == '"+deployed+"'"));
 assert.ok(workflow.includes("github.event.before == '"+deployed+"'"));
 assert.ok(workflow.includes("github.event.pull_request.number == 987"));
 const candidateLine=workflow.split("\n").find(line=>line.includes("BUILD_IDENTITY_CANDIDATE:"));
 assert.ok(candidateLine.includes("github.event.before == '"+deployed+"'"));
 assert.ok(candidateLine.includes("github.event.pull_request.number == 989 && github.event.pull_request.base.sha == '3fa7ace6ceed8711edf2becb3f4506d1dad684e4'"));
 assert.ok(candidateLine.includes("github.event.before == '3fa7ace6ceed8711edf2becb3f4506d1dad684e4'"));
 assert.ok(workflow.indexOf('if [[ "$BUILD_IDENTITY_CANDIDATE" == true ]]')<workflow.indexOf('elif [[ "$WORKER_ONLY_PR" == true ]]'));
 assert.ok(workflow.includes("env -u V39_BUILD_GIT_HEAD -u V39_CALLBACK_ONLY_BUILD npm run build"));
 assert.ok(workflow.includes("meta.git_head!==expected"));
 assert.ok(workflow.includes("echo 'publishable=false'"));
 const candidateGuard=readFileSync(join(repositoryRoot,"scripts/v39_phase5b_build_identity_candidate_guard.sh"),"utf8");
 assert.ok(candidateGuard.includes("EXPECTED=(scripts/build.ts scripts/v39_build_source_identity_v39.ts server/lib/disruption/timestampTaxonomy_v3.ts)"));
 assert.ok(!candidateGuard.includes("server/*"));
 assert.ok(candidateGuard.includes("PHASE5B_BUILD_IDENTITY_CANDIDATE_VERIFIED_NO_PUBLICATION"));

});

// T172: exercise the exact successor build-identity guard, including negative input and ancestry drift.
test("Day8 owner successor is a nonpublishable full build only with unchanged exact predecessor inputs",()=>{
 const prior="b7ca27f81d85525a0f473b25859748b5b68ab854",base="3fa7ace6ceed8711edf2becb3f4506d1dad684e4";
 const exact=["scripts/build.ts","scripts/v39_build_source_identity_v39.ts","server/lib/disruption/timestampTaxonomy_v3.ts"];
 const changes={[prior]:exact,[base]:[]};
 const run=(fixture={},options={})=>runGuard({candidate:true,base,fixture:{changes,...fixture},...options});
 const ok=run();assert.equal(ok.status,0,ok.stderr+ok.stdout);assert.equal(ok.stdout.trim(),"PHASE5B_BUILD_IDENTITY_CANDIDATE_VERIFIED_NO_PUBLICATION");
 for(const bad of [
  run({changes:{...changes,[base]:["server/index.ts"]}}),
  run({changes:{...changes,[base]:["tailwind.config.js"]}}),
  run({changes:{...changes,[base]:[WRAPPER]}}),
  run({changes:{...changes,[prior]:exact.slice(1)}}),
  run({missingAncestors:[base]}),run({staged:["scripts/build.ts"]}),run({untracked:["server/new.ts"]}),run({}, {override:"unreviewed"})
 ]){assert.equal(bad.status,2,bad.stdout+bad.stderr);assert.match(bad.stderr,/PHASE5B_BUILD_IDENTITY_CANDIDATE_HOLD/);assert.equal(bad.stdout,"");}
});

test("post-validation heartbeat, bundle and POST discovery cleanup admit only exact inputs for nonpublishable CI",()=>{
 const prior="b7ca27f81d85525a0f473b25859748b5b68ab854",base="d01dfe5e28e45a0bc44467d438007b9eff112759";
 const heartbeat="server/lib/disruption/phase6AutonomousGithubControllerHeartbeat_v39.mjs";
 const bundle="server/lib/disruption/phase7DurableDerivedBundleCandidate_v39.ts";
 const discovery="server/lib/disruption/phase7CommittedPostRecovery_v39.ts";
 const queue="server/lib/disruption/phase5SourceUpcomingDueQueueReadonly_v39.ts",parity="server/lib/disruption/phase7CanonicalFieldParity_v39.ts";
 const ledger="server/lib/disruption/phase6RollingRestSettlementReadback_v39.mjs";
 const exact=["scripts/build.ts","scripts/v39_build_source_identity_v39.ts","server/lib/disruption/timestampTaxonomy_v3.ts",heartbeat,bundle,discovery,queue,parity,ledger];
 const scoped=[heartbeat,bundle,discovery,queue,parity,ledger],changes={[prior]:exact,[base]:scoped};
 const run=(fixture={},options={})=>runGuard({candidate:true,base,fixture:{changes,...fixture},...options});
 const good=run();assert.equal(good.status,0,good.stdout+good.stderr);assert.equal(good.stdout.trim(),"PHASE5B_BUILD_IDENTITY_CANDIDATE_VERIFIED_NO_PUBLICATION");
 for(const [label,bad] of [
  ["missing input",run({changes:{...changes,[base]:[]}})],
  ...scoped.map(path=>["missing exact input: "+path,run({changes:{...changes,[base]:scoped.filter(x=>x!==path)}})]),
  ["unexpected input",run({changes:{...changes,[base]:[...scoped,"server/index.ts"]}})],
  ["missing historical input",run({changes:{...changes,[prior]:exact.slice(0,3)}})],
  ...[WRAPPER,".replit","scripts/v39_phase5_reviewed_source_build_v39.sh","scripts/v39_phase5_callback_release_v4_reviewed_build_v39.sh"].map(path=>["immediate base publication drift: "+path,run({changes:{...changes,[base]:[...scoped,path]}})]),
  ["missing ancestry",run({missingAncestors:[base]})],
  ["unstaged input",run({unstaged:[heartbeat]})],
  ...["unstaged","staged","untracked"].flatMap(key=>[WRAPPER,".replit","scripts/v39_phase5_reviewed_source_build_v39.sh","scripts/v39_phase5_callback_release_v4_reviewed_build_v39.sh"].map(path=>[key+" publication drift: "+path,run({[key]:[path]})])),
  ["failed untracked census",run({failUntrackedRead:true})],
  ["identity override",run({}, {override:"unreviewed"})]
 ]){
  assert.equal(bad.status,2,label+": "+bad.stdout+bad.stderr);assert.match(bad.stderr,/PHASE5B_BUILD_IDENTITY_CANDIDATE_HOLD/);assert.equal(bad.stdout,"");
 }
 const workflow=readFileSync(join(repositoryRoot,".github/workflows/phase5-reviewed-replit-callback-only-build-no-provider.yml"),"utf8");
 const line=workflow.split("\n").find(s=>s.includes("BUILD_IDENTITY_CANDIDATE:"));
 assert(line.includes("github.event.pull_request.number == 990 && github.event.pull_request.base.sha == '"+base+"'"));
 assert(!line.includes("github.event.before == '"+base+"'"),"draft CI only; no future push admission by implication");
});

test("S009/S017 V6 nonpublishable successor CI no longer depends on historical PR or base numbers",()=>{
 const base="caac7c17a9d751c2bf80e006ed1af9371321ce4a";
 const worker="server/lib/disruption/phase5Stage28DedicatedRolePool_v39.ts";
 const v6="scripts/v39_phase5_callback_release_v6_reviewed_build_v39.sh";
 const changes={[base]:[worker],[PIN]:[worker]};
 const run=(fixture={},options={})=>runGuard({candidate:true,v6:true,base,fixture:{changes,...fixture},...options});
 const good=run();
 assert.equal(good.status,0,good.stdout+good.stderr);
 assert.equal(good.stdout.trim(),"PHASE5B_BUILD_IDENTITY_CANDIDATE_VERIFIED_NO_PUBLICATION");
 assert.equal(wrapperReadCount(good),0,"the workflow owns the single actual V6 refusal");
 for(const bad of [
  run({changes:{...changes,[PIN]:[]}}),
  run({missingAncestors:[base]}),run({missingAncestors:[PIN]}),
  run({},{head:"b".repeat(40)}),run({},{pin:"wrong"}),run({},{override:PIN}),
  run({failUntrackedRead:true}),
  ...[".replit",v6,WRAPPER,"scripts/v39_phase5_reviewed_source_build_v39.sh"].map(path=>run({changes:{...changes,[base]:[worker,path]}})),
  ...["staged","unstaged","untracked"].flatMap(key=>[worker,".replit",v6].map(path=>run({[key]:[path]})))
 ]){
  assert.equal(bad.status,2,bad.stdout+bad.stderr);
  assert.match(bad.stderr,/PHASE5B_BUILD_IDENTITY_CANDIDATE_HOLD/);
  assert.equal(bad.stdout,"");
 }
 const workflow=readFileSync(join(repositoryRoot,".github/workflows/phase5-reviewed-replit-callback-only-build-no-provider.yml"),"utf8");
 assert.match(workflow,/OFFLINE_V6_SUCCESSOR:.*head.repo.full_name == github.repository/);
 assert.ok(workflow.includes("reason=EXECUTABLE_DRIFT_AFTER_PIN"));
 assert.ok(workflow.includes('--offline-v6-successor "$BASE_SHA" "$EXACT_SHA" "$PIN"'));
 assert.ok(workflow.includes("echo 'publishable=false'"));
 assert.ok(workflow.includes("if: steps.callback-admission.outputs.publishable == 'true'"));
});
