import {test} from "node:test";
import assert from "node:assert/strict";
import {spawnSync} from "node:child_process";
import {classifyRedactedSourceChildLog,summarizeRedactedSourceJobs} from "../scripts/uv022-source-outcome-audit.mjs";
const prefix=["INNER_ADMITTED","SOURCE_LOCAL_GEOMETRY_VERIFIED","DUE_QUEUE_BOUND","PREARM_COMMITTED","PACING_ROTATED_SLOT","SIGNED_SLOT_REACHED","RESERVATION_STARTED","RESERVATION_CONFIRMED","HTTP_STARTED"];
const persisted=["HTTP_OK","FIDS_BODY_VALID","ORIGINAL_PERSIST_STARTED","ORIGINAL_PERSIST_CONFIRMED","OUTCOME_TIMELY"];
const noContent=["HTTP_NO_CONTENT","FIDS_BODY_UNAVAILABLE","OUTCOME_UNOBSERVED"];
const terminal="P6_SIGNED_PRIVATE_SOURCE_ORIGINAL_P5_CHILD_RETURNED_NOT_PROVIDER_RECEIPT_NO_PRE_POST_CLAIM";
const log=(steps,{finished=true,extra=""}={})=>steps.map((s,i)=>"2026-12-20T03:00:"+String(i).padStart(2,"0")+".1000000Z P6_SOURCE_DIAG "+s).join("\n")+"\n"+(finished?terminal+"\n":"")+extra;
const valid=p=>{assert.equal(p.durableOriginalIndependentlyReadBack,false);
 assert.equal(p.preVerified,false);assert.equal(p.postVerified,false);
 assert.equal(p.physicalGateOutVerified,false);assert.equal(p.eligiblePhase7Dataset,false);
 assert.equal(p.paidGo,false);assert.equal(p.replayPermitted,false);
 assert.equal(p.providerCallsByObserver,0);assert.equal(p.databaseWritesByObserver,0);
};
test("I416/T413: actual signed SOURCE log sequence distinguishes persisted 200 from no-body 204 without database custody claim",()=>{
 const first=classifyRedactedSourceChildLog(log([...prefix,...persisted]));
 const second=classifyRedactedSourceChildLog(log([...prefix,...noContent]));
 assert.equal(first.status,"SOURCE_ORIGINAL_PERSISTENCE_LOG_OBSERVED_NOT_READBACK");
 assert.equal(first.originalPersistenceLogObserved,true);
 assert.equal(first.httpResponseClassification,"HTTP_200_BODY_VALID");
 assert.equal(second.status,"SOURCE_HTTP_NO_CONTENT_LOG_OBSERVED_NOT_CUSTODY");
 assert.equal(second.httpResponseClassification,"HTTP_204_NO_BODY");
 assert.equal(second.originalPersistenceLogObserved,false);
 valid(first);valid(second);
 const batch=summarizeRedactedSourceJobs([log([...prefix,...persisted]),log([...prefix,...persisted]),
  ...Array(6).fill(log([...prefix,...noContent]))]);
 assert.equal(batch.status,"SOURCE_DIAGNOSTIC_BATCH_COUNTS_NOT_SCIENTIFIC_YIELD");
 assert.deepEqual([batch.sampledJobCount,batch.persistedDiagnosticOnly,batch.noContentDiagnosticOnly,batch.unverifiedOrOther],[8,2,6,0]);
 assert.equal(batch.originalCustodyIndependentlyReadBack,false);
 assert.equal(batch.sourceSignedScopeIndependentlyVerified,false);
 valid(batch);
});
test("I416/T413: missing, out-of-order, duplicated or contradictory source evidence remains unknown not green",()=>{
 const examples=[
  log([...prefix,...persisted],{finished:false}),
  log([...prefix,...noContent],{finished:false}),
  log([...prefix,...persisted,"HTTP_NO_CONTENT"]),
  log([...prefix,...persisted,"OUTCOME_TIMELY"]),
  log([...prefix,...persisted].reverse()),
  log([...prefix,...persisted].filter(x=>x!=="PREARM_COMMITTED")),
  log([...prefix,...noContent,"FIDS_BODY_VALID"]),
  log([...prefix,...noContent],{extra:terminal+"\n"}),
  log([...prefix,...persisted],{extra:"P6_SOURCE_DIAG ORIGINAL_PERSIST_CONFIRMED\n"}),
  log([...prefix,...persisted],{extra:"2026-12-20T03:00:40.0000000Z P6_SOURCE_DIAG FOREIGN_STEP\n"}),
  3,null,{}, "x".repeat(1024*1024+1)
 ];
 for(const sample of examples){
  const state=classifyRedactedSourceChildLog(sample);
  assert.equal(state.status,"SOURCE_LOG_DIAGNOSTIC_UNVERIFIED_NO_REPLAY");
  valid(state);
 }
 const badBatch=summarizeRedactedSourceJobs(Array(129).fill(log([...prefix,...persisted])));
 assert.equal(badBatch.status,"SOURCE_LOG_BATCH_UNVERIFIED_NO_REPLAY");
 assert.equal(summarizeRedactedSourceJobs([log([...prefix,...persisted]),"truncated"]).unverifiedOrOther,1);
});
test("I416/T413: CLI accepts one stdin log only, emits no provider, flight, credential or source bytes",()=>{
 const secret="super-secret-provider-token-do-not-echo",flight="private-flight-identification";
 const input=log([...prefix,...persisted],{extra:"SENSITIVE "+secret+" "+flight+"\n"});
 const p=spawnSync(process.execPath,["scripts/uv022-source-outcome-audit.mjs","--stdin"],{input,encoding:"utf8",timeout:10000});
 assert.equal(p.status,0,p.stderr);
 assert.equal(JSON.parse(p.stdout).status,"SOURCE_ORIGINAL_PERSISTENCE_LOG_OBSERVED_NOT_READBACK");
 assert.ok(!p.stdout.includes(secret)&&!p.stdout.includes(flight));
 const invalid=spawnSync(process.execPath,["scripts/uv022-source-outcome-audit.mjs","--paid-replay"],{input,encoding:"utf8",timeout:10000});
 assert.equal(invalid.status,2);
 assert.equal(invalid.stdout,"");
 assert.match(invalid.stderr,/UV022_SOURCE_DIAGNOSTIC_REFUSED/);
});
