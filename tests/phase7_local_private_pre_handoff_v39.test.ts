import {describe,it,expect} from "vitest";
import {createHash,generateKeyPairSync} from "node:crypto";
import {mkdtempSync,rmSync,readFileSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {readP7LocalPreScope,callP7LocalPreRole,listenP7LocalPreRole,makeP7LocalPreRequest,openP7LocalPrivatePreHandoff,validateP7LocalPreRequest,projectP7ConditionalLaterDiagnostics,type P7LocalPreRole,type P7LocalPreScope} from "../server/lib/disruption/phase7LocalPrivatePreHandoff_v39";
import {hashPhase7DurableCandidate} from "../server/lib/disruption/phase7DurableDerivedBundleCandidate_v39";
import type {P5Stage14SingleFlightPrePermit} from "../server/lib/disruption/phase5V0079SingleBoundFlightPreWriter_v39";
import type {P7Wire} from "../server/lib/disruption/phase7PrivateSignedReviewTransport_v39";
const h=(x:string)=>createHash("sha256").update(x).digest("hex");
const scope:P7LocalPreScope={codeSha:"a".repeat(40),runId:"1234567",runDayIndex:2,queryDigestSha256:h("query"),manifestSha256:h("manifest"),rightsSha256:h("rights"),releaseSha256:h("release"),providerContractSha256:h("contract")};
const permit=(n:number)=>({manifestSha256:scope.manifestSha256,expectedReviewedSourceRightsSha256:scope.rightsSha256,expectedReviewedReleaseSha256:scope.releaseSha256,expectedProviderContractSha256:scope.providerContractSha256,expectedGithubSourceRunId:scope.runId,runDayIndex:scope.runDayIndex,queryDigestSha256:scope.queryDigestSha256,horizon:"T-6h",selectedTNativeUtc:"2035-11-25T12:00:00.000Z",flightInstanceId:"leg:synthetic-"+n} as P5Stage14SingleFlightPrePermit);
const wires=(p:P5Stage14SingleFlightPrePermit[],kind:string)=>p.map(x=>({permitSha256:hashPhase7DurableCandidate(x),wire:{payloadBase64:Buffer.from(kind+":"+hashPhase7DurableCandidate(x)).toString("base64"),signatureBase64:Buffer.alloc(64,1).toString("base64")}}));
describe("private same-runner PRE handoff transport",()=>{
 it("rejects changed run, query, duplicate permit, role alias and JSON digest drift",()=>{
  const p=permit(1),q=makeP7LocalPreRequest(scope,"issue_lane",[p]);
  expect(()=>validateP7LocalPreRequest(q,scope,"proof")).toThrow("ROLE_OPERATION");
  expect(()=>validateP7LocalPreRequest({...q,permits:[permit(2)]},scope,"lane")).toThrow("REQUEST_DIGEST");
  expect(()=>makeP7LocalPreRequest(scope,"issue_lane",[{...p,expectedGithubSourceRunId:"7654321"}])).toThrow("EXACT_PERMIT_SCOPE");
  expect(()=>makeP7LocalPreRequest(scope,"issue_lane",[p,p])).toThrow("DUPLICATE_PERMIT");
  expect(()=>makeP7LocalPreRequest(scope,"issue_lane",[{...p,optionalUnexpected:undefined} as P5Stage14SingleFlightPrePermit])).toThrow();
 });
 it("uses actual Unix sockets for one exact page, invokes separate handlers in order, refuses replay and checks stored wires",async()=>{
  const dir=mkdtempSync(join(tmpdir(),"p7h-")),paths={lane:join(dir,"l.sock"),proof:join(dir,"p.sock"),publisher:join(dir,"w.sock")};
  const servers:Awaited<ReturnType<typeof listenP7LocalPreRole>>[]=[],events:string[]=[],stored=new Map<string,P7Wire>(),lane=new Map<string,P7Wire>();
  const ps=[permit(1),permit(2)];
  try{
   for(const role of ["lane","proof","publisher"] as P7LocalPreRole[])servers.push(await listenP7LocalPreRole({path:paths[role],role,scope,maxLifetimeMs:30000,handler:async q=>{
    events.push(q.op);
    if(q.op==="issue_lane")return {wires:wires(q.permits,"lane"),committedCount:0};
    if(q.op==="issue_proof"){
     expect(q.permits.every(p=>lane.has(hashPhase7DurableCandidate(p)))).toBe(true);
     return {wires:wires(q.permits,"proof"),committedCount:0};
    }
    for(const x of q.wires)(q.op==="publish_lane"?lane:stored).set(x.permitSha256,x.wire);
    return {wires:[],committedCount:q.permits.length};
   }}));
   const port=openP7LocalPrivatePreHandoff({scope,paths,readStored:async p=>new Map(p.map(x=>[hashPhase7DurableCandidate(x),stored.get(hashPhase7DurableCandidate(x))!]))});
   expect((await port.readExactPermitProofs(ps)).size).toBe(2);
   expect(events).toEqual(["issue_lane","publish_lane","issue_proof","publish_proof"]);
   await expect(port.readExactPermitProofs(ps)).rejects.toThrow("REMOTE_HOLD_NO_REPLAY");
   expect(events).toHaveLength(4);
   await expect(callP7LocalPreRole(paths.proof,makeP7LocalPreRequest(scope,"issue_lane",ps))).rejects.toThrow();
  }finally{await Promise.all(servers.map(x=>x.close()));rmSync(dir,{recursive:true,force:true});}
 });
 it("stops after an unknown publication and never calls signer or publisher again",async()=>{
  const steps:string[]=[];
  const fake=async(_path:string,q:ReturnType<typeof makeP7LocalPreRequest>)=>{
   steps.push(q.op);if(q.op==="publish_lane")throw Error("UNKNOWN_COMMIT");
   return {schema:"v39.phase7.local-pre-handoff-response.v1" as const,requestSha256:q.requestSha256,ok:true as const,wires:wires(q.permits,"lane"),committedCount:0};
  };
  const port=openP7LocalPrivatePreHandoff({scope,paths:{lane:"l",proof:"p",publisher:"w"},call:fake,readStored:async()=>{throw Error("MUST_NOT_READ")}});
  await expect(port.readExactPermitProofs([permit(1)])).rejects.toThrow("UNKNOWN_COMMIT");
  expect(steps).toEqual(["issue_lane","publish_lane"]);
 });
});

import {projectP7LocalRoleEnvironment,readP7ConditionalInstructionRolePolicy,preflightP7PaidConditionalInstructionRole} from "../scripts/v39_phase7_local_pre_evidence_roles_v39";
import {deriveP6ConditionalPostEnvironment} from "../server/lib/disruption/phase6ConditionalSchedulePolicyCompiler_v39";
describe("actual protected role credential projection",()=>{
 const base:NodeJS.ProcessEnv={GITHUB_ACTIONS:"true",GITHUB_REPOSITORY:"HKcode22/ReplitTranvr",GITHUB_REF:"refs/heads/main",GITHUB_EVENT_NAME:"workflow_dispatch",GITHUB_RUN_ATTEMPT:"1",
  GITHUB_WORKFLOW_REF:"HKcode22/ReplitTranvr/.github/workflows/phase5-one-signed-day-source-child-dispatch.yml@refs/heads/main",GITHUB_SHA:scope.codeSha,V39_P5_APPROVED_CODE_SHA:scope.codeSha,
  GITHUB_RUN_ID:scope.runId,P5_SOURCE_BATCH_RUN_DAY_INDEX:String(scope.runDayIndex),P5_SOURCE_CHILD_EXPECTED_QUERY_DIGEST:scope.queryDigestSha256,V39_P5_MANIFEST_SHA256:scope.manifestSha256,V39_P5_RIGHTS_SHA256:scope.rightsSha256,V39_P5_RELEASE_SHA256:scope.releaseSha256,V39_P5_PROVIDER_CONTRACT_SHA256:scope.providerContractSha256,
  ADB_AUTO_COLLECT:"0",V39_PHASE6_PROCESS_ARMED:"0",P6_PHASE7_PRE_SAME_RUNNER_HANDOFF_APPROVED:"1",RUNNER_TRACKING_ID:"synthetic-tracking-id",
  P6_NONPAID_DAILY_POLICY_BASE64:"synthetic-policy",P6_NONPAID_DAILY_POLICY_SHA256:h("daily"),GITHUB_TOKEN:"must-not-forward",ACTIONS_RUNTIME_TOKEN:"must-not-forward"};
 const source="postgresql://phase5_p5_source_login_20261108:fake@ep-ci.example.neon.tech/neondb?sslmode=require";
 const endpoint=new URL(source);endpoint.password="";
 const lane={...base,V39_P5_SOURCE_DATABASE_URL:source,P6_PHASE7_PRE_LANE_EVIDENCE_AUTHORITY_PRIVATE_KEY_BASE64:"synthetic-lane-key",P6_PHASE7_PRE_REFERENCE_LINK_POLICY_BASE64:"synthetic-link-policy",P6_PHASE7_PRE_REFERENCE_LINK_POLICY_SHA256:h("link")};
 const proof={...base,V39_P5_SOURCE_DATABASE_URL:source,P6_PHASE7_PRE_PROOF_REVIEWER_PRIVATE_KEY_BASE64:"synthetic-proof-key",P6_PRIVATE_READER_DATABASE_URL:"synthetic-reader-url",
  P6_PHASE7_PRIVATE_REVIEW_TRANSPORT_APPROVED:"1",P6_PHASE7_PRIVATE_REVIEW_READER_LOGIN:"synthetic-reader",P6_PHASE7_PRIVATE_REVIEW_PUBLISHER_LOGIN:"synthetic-publisher"};
 const publisher={...base,P6_PRIVATE_READER_DATABASE_URL:"synthetic-reader-url",P6_PRIVATE_PUBLISHER_DATABASE_URL:"synthetic-publisher-url",P6_PHASE7_PRIVATE_REVIEW_TRANSPORT_APPROVED:"1",P6_PHASE7_PRIVATE_REVIEW_PUBLISH_APPROVED:"1",P6_PHASE7_PRIVATE_REVIEW_READER_LOGIN:"synthetic-reader",P6_PHASE7_PRIVATE_REVIEW_PUBLISHER_LOGIN:"synthetic-publisher"};
 it("exact approved successor survives every actual restricted role environment projection",()=>{
  const old="9c9cddb1aaeb04934d94af2937ee158e6d991f6c",head="7".repeat(40);
  const successor={GITHUB_SHA:head,V39_P5_APPROVED_CODE_SHA:old,P6_PHASE5B_RUNTIME_EXECUTABLE_SHA:head};
  for(const [role,env] of [["lane",lane],["proof",proof],["publisher",publisher]] as const){
   const projected=projectP7LocalRoleEnvironment({...env,...successor},role,role==="publisher"?endpoint.toString():undefined);
   expect(projected.P6_PHASE5B_RUNTIME_EXECUTABLE_SHA).toBe(head);
   expect(projected.V39_P5_APPROVED_CODE_SHA).toBe(old);
   expect(readP7LocalPreScope(projected).codeSha).toBe(head);
   expect(projected.GITHUB_TOKEN).toBeUndefined();
   expect(projected.ACTIONS_RUNTIME_TOKEN).toBeUndefined();
   for(const delta of [{P6_PHASE5B_RUNTIME_EXECUTABLE_SHA:""},{P6_PHASE5B_RUNTIME_EXECUTABLE_SHA:"8".repeat(40)},{GITHUB_RUN_ATTEMPT:"2"},{AERODATABOX_API_KEY:"forbidden"}])
    expect(()=>projectP7LocalRoleEnvironment({...env,...successor,...delta},role,role==="publisher"?endpoint.toString():undefined)).toThrow("PROTECTED_NO_PROVIDER_SCOPE");
  }
 });
 it("T034 exact protected conditional role policy survives successor projection and authenticates the pinned day plan",()=>{
  const stable="9c9cddb1aaeb04934d94af2937ee158e6d991f6c",head="7".repeat(40);
  const dk=generateKeyPairSync("ed25519").publicKey,qk=generateKeyPairSync("ed25519").publicKey;
  const fingerprint=(k:typeof dk)=>createHash("sha256").update(k.export({format:"der",type:"spki"})).digest("hex");
  const plan=Buffer.from(JSON.stringify({schema:"v39.phase6.reviewed-future-day-source-plan.v1",runDayIndex:scope.runDayIndex,reviewedRefreshTiming:{maxPopulationStalenessSeconds:3600}}));
  const planHash=createHash("sha256").update(plan).digest("hex"),calendar=h("calendar"),protocol=h("protocol"),review=h("conditional review");
  const trust={independentStudyTrustPinsApproved:true,expectedReaderSessionLogin:"phase6_private_reader_login_ci_fixture",reviewedCodeSha:stable,manifestSha256:scope.manifestSha256,calendarSha256:calendar,releaseSha256:scope.releaseSha256,rightsSha256:scope.rightsSha256,dayReviewerFingerprintSha256:fingerprint(dk),dayReviewerPublicKeyPem:dk.export({format:"pem",type:"spki"}).toString(),queryReviewerFingerprintSha256:fingerprint(qk),queryReviewerPublicKeyPem:qk.export({format:"pem",type:"spki"}).toString()};
  const daily={schema:"v39.phase6.delegated-daily-source-review-policy.v1",delegatedDailyPacketProductionApproved:true,approvedCodeSha:stable,manifestSha256:scope.manifestSha256,calendarSha256:calendar,releaseSha256:scope.releaseSha256,rightsSha256:scope.rightsSha256,providerContractSha256:scope.providerContractSha256,dayPlanSha256s:Array.from({length:31},(_,i)=>({runDayIndex:i+1,sha256:i+1===scope.runDayIndex?planHash:h("day "+(i+1))})),conditionalPreFeatureReview:{schema:"v39.phase5.conditional-pre-feature-review-policy.v1",approved:true,rightsSha256:scope.rightsSha256,protocolSha256:protocol,externalContentUseReviewSha256:review}};
  const bytes=Buffer.from(JSON.stringify(daily)),pins={GITHUB_SHA:head,V39_P5_APPROVED_CODE_SHA:stable,P6_PHASE5B_RUNTIME_EXECUTABLE_SHA:head,P6_NONPAID_DAILY_POLICY_BASE64:bytes.toString("base64"),P6_NONPAID_DAILY_POLICY_SHA256:createHash("sha256").update(bytes).digest("hex"),P6_PRIVATE_SOURCE_STORED_REVIEW_APPROVED:"1",P6_PRIVATE_SOURCE_STABLE_TRUST_BASE64:Buffer.from(JSON.stringify(trust)).toString("base64"),P6_PRIVATE_DAY_INDEX_REVISION:"3",P6_PRIVATE_DAY_INDEX_SHA256:h("index"),P6_CONDITIONAL_SERVICE_PROTOCOL_SHA256:protocol};
  const read=((path:unknown)=>{expect(path).toBe("data-collection/phase5/planning/phase6-source-day-02.json");return plan;}) as typeof import("node:fs").readFileSync;
  for(const [role,env] of [["lane",lane],["proof",proof]] as const){
   const projected=projectP7LocalRoleEnvironment({...env,...pins},role);
   const got=readP7ConditionalInstructionRolePolicy(projected,read);
   expect(preflightP7PaidConditionalInstructionRole(projected,read)).toBe("CONDITIONAL_INSTRUCTION_POLICY_READY_NO_GO");
   const native={...daily};delete (native as Partial<typeof daily>).conditionalPreFeatureReview;
   const nativeBytes=Buffer.from(JSON.stringify(native));
   expect(preflightP7PaidConditionalInstructionRole({...projected,P6_NONPAID_DAILY_POLICY_BASE64:nativeBytes.toString("base64"),P6_NONPAID_DAILY_POLICY_SHA256:createHash("sha256").update(nativeBytes).digest("hex"),P6_PRIVATE_DAY_INDEX_REVISION:""},(()=>{throw Error("native must not read conditional plan")}) as typeof read)).toBe("NATIVE_INSTRUCTION_PATH");
   expect(got).toMatchObject({expectedSourceRunId:scope.runId,selector:{runDayIndex:2,indexRevision:3,indexSha256:h("index"),queryDigestSha256:scope.queryDigestSha256},policy:{maximumPopulationStalenessSeconds:3600,conditionalPreFeatureReview:daily.conditionalPreFeatureReview}});
   expect(got.trust.reviewedCodeSha).toBe(stable);
   for(const bad of [{P6_PRIVATE_DAY_INDEX_REVISION:"0"},{P6_CONDITIONAL_SERVICE_PROTOCOL_SHA256:h("different protocol")},{P6_NONPAID_DAILY_POLICY_SHA256:h("wrong daily")}]){
    expect(()=>readP7ConditionalInstructionRolePolicy({...projected,...bad},read)).toThrow("CONDITIONAL_INSTRUCTION_POLICY");
    expect(()=>preflightP7PaidConditionalInstructionRole({...projected,...bad},read)).toThrow("CONDITIONAL_INSTRUCTION_POLICY");
   }
   expect(()=>readP7ConditionalInstructionRolePolicy(projected,(()=>Buffer.from("{}")) as typeof import("node:fs").readFileSync)).toThrow("CONDITIONAL_INSTRUCTION_DAY_PLAN");
   expect(()=>preflightP7PaidConditionalInstructionRole(projected,(()=>Buffer.from("{}")) as typeof import("node:fs").readFileSync)).toThrow("CONDITIONAL_INSTRUCTION_DAY_PLAN");
  }
  const pub=projectP7LocalRoleEnvironment({...publisher,...pins},"publisher",endpoint.toString());
  expect(pub.P6_PRIVATE_SOURCE_STABLE_TRUST_BASE64).toBeUndefined();expect(pub.P6_CONDITIONAL_SERVICE_PROTOCOL_SHA256).toBeUndefined();
 });
 it("UV021 W073: base roles ignore disabled optional receipt configuration without granting POST authority",()=>{
  const stale={P6_CONDITIONAL_POST_POLICY_BASE64:"malformed",P6_CONDITIONAL_POST_POLICY_SHA256:h("stale"),
   P6_CONDITIONAL_POST_POLICY_COMMITMENT_SHA256:h("stale commitment"),
   P6_STANDALONE_T6_SCHEDULE_POLICY_BASE64:"malformed",P6_STANDALONE_T6_SCHEDULE_POLICY_SHA256:h("stale standalone")};
  for(const [role,e] of [["lane",lane],["proof",proof],["publisher",publisher]] as const){
   for(const enabled of [undefined,"0","false"]){
    const projected=projectP7LocalRoleEnvironment({...e,...stale,P6_CONDITIONAL_POST_RECEIPTS_APPROVED:enabled},role,role==="publisher"?endpoint.toString():undefined);
    for(const name of Object.keys(stale))expect(projected[name]).toBeUndefined();
    expect(projected.P6_CONDITIONAL_POST_RECEIPTS_APPROVED).not.toBe("1");
    expect(readP7LocalPreScope(projected).codeSha).toBe(scope.codeSha);
   }
  }
  // Optional paired policy is not a base lane projection prerequisite.
  // The exact existing compiler must still reject it at receipt issuance.
  const enabled=projectP7LocalRoleEnvironment({...lane,...stale,P6_CONDITIONAL_POST_RECEIPTS_APPROVED:"1"},"lane");
  expect(readP7LocalPreScope(enabled).codeSha).toBe(scope.codeSha);
  expect(()=>deriveP6ConditionalPostEnvironment(enabled,true)).toThrow();
  const launcher=readFileSync("scripts/v39_phase7_local_pre_evidence_roles_v39.ts","utf8");
  const start=launcher.indexOf('if(q.op==="issue_standalone_pre")');
  const end=launcher.indexOf('if(q.op==="issue_conditional_later_review")',start);
  expect(start).toBeGreaterThan(-1);expect(end).toBeGreaterThan(start);
  const paired=launcher.slice(start,end);
  expect(paired).toContain("const pairedEnv=deriveP6ConditionalPostEnvironment(e,true)");
  expect(paired).toContain("standaloneAuthority(standalone),pairedEnv,standalone");
  expect(paired).toContain("readP7StandaloneT6CustodyTrust(e)");
  const proofStart=launcher.indexOf('}else if(role==="proof"){\n   const archive=');
  const proofRequest=launcher.indexOf('if(q.op==="issue_standalone_independent")',proofStart);
  const baseProof=launcher.indexOf("const m=await instructionContext.run",proofRequest);
  expect(proofStart).toBeGreaterThan(-1);expect(proofRequest).toBeGreaterThan(proofStart);expect(baseProof).toBeGreaterThan(proofRequest);
  const startup=launcher.slice(proofStart,proofRequest);
  expect(startup).toContain("await archive.inspect()");
  expect(startup).toContain("await a.preflight()");
  expect(startup).not.toContain("new Pool");
  expect(startup).not.toContain("admitP7ConditionalLaterMetadataEndpoint");
  const optional=launcher.slice(proofRequest,baseProof);
  expect(optional).toContain("readP7StandaloneT6CustodyTrust(e)");
  expect(optional).toContain("admitP7ConditionalLaterMetadataEndpoint");
  expect(optional).toContain("issueStandaloneIndependentReviews");
  expect(optional).toContain("finally{await metadata.end();}");
  const witness=readFileSync("server/lib/disruption/phase6LaterT24EvidenceBatchReadOnly_v39.ts","utf8");
  expect(witness).toContain("await assertP6ConditionalT24MetadataReader(c,conditionalMetadataReaderLogin)");
  expect(witness).toContain("readP6T24WitnessCustodyBatch({client:custody.readerClient,scope:custody.scope");
  expect(()=>projectP7LocalRoleEnvironment({...lane,...stale,P6_CONDITIONAL_POST_RECEIPTS_APPROVED:"0",P5_V39_PRE_DATABASE_URL:"forbidden"},"lane")).toThrow("CROSS_ROLE_LAUNCH_CREDENTIALS");
 });
 it("does not forward other keys, tokens, or the source password to publisher",()=>{
  const l=projectP7LocalRoleEnvironment(lane,"lane"),p=projectP7LocalRoleEnvironment(proof,"proof"),w=projectP7LocalRoleEnvironment(publisher,"publisher",endpoint.toString());
  expect(l.P6_PHASE7_PRE_LANE_EVIDENCE_AUTHORITY_PRIVATE_KEY_BASE64).toBe("synthetic-lane-key");expect(l.P6_PRIVATE_READER_DATABASE_URL).toBeUndefined();
  // T068: only explicitly enabled lane receives existing private-reader
  // credentials; never PRE writer or publisher credentials.
  const meta={P6_CONDITIONAL_LATER_METADATA_READ_ENABLED:"1",P6_PRIVATE_READER_DATABASE_URL:"synthetic-reader-url",
   P6_PHASE7_PRIVATE_REVIEW_TRANSPORT_APPROVED:"1",P6_PHASE7_PRIVATE_REVIEW_READER_LOGIN:"phase6_private_reader_login_ci_fixture"};
  expect(projectP7LocalRoleEnvironment({...lane,...meta},"lane")).toMatchObject(meta);
  expect(()=>projectP7LocalRoleEnvironment({...lane,...meta,P6_CONDITIONAL_LATER_METADATA_READ_ENABLED:"0"},"lane")).toThrow("CROSS_ROLE_LAUNCH_CREDENTIALS");
  expect(()=>projectP7LocalRoleEnvironment({...lane,...meta,P5_V39_PRE_DATABASE_URL:"forbidden"},"lane")).toThrow("CROSS_ROLE_LAUNCH_CREDENTIALS");
  expect(()=>projectP7LocalRoleEnvironment({...lane,...meta,P6_PRIVATE_PUBLISHER_DATABASE_URL:"forbidden"},"lane")).toThrow("CROSS_ROLE_LAUNCH_CREDENTIALS");
  expect(()=>projectP7LocalRoleEnvironment({...lane,...meta,P6_PRIVATE_READER_DATABASE_URL:""},"lane")).toThrow("ROLE_CONFIGURATION_MISSING");
  expect(p.P6_PHASE7_PRE_PROOF_REVIEWER_PRIVATE_KEY_BASE64).toBe("synthetic-proof-key");expect(p.P6_PRIVATE_PUBLISHER_DATABASE_URL).toBeUndefined();
  expect(new URL(w.V39_P5_SOURCE_DATABASE_URL!).password).toBe("");
  for(const x of [l,p,w]){expect(x.GITHUB_TOKEN).toBeUndefined();expect(x.ACTIONS_RUNTIME_TOKEN).toBeUndefined();}
  expect(Object.keys(w).filter(k=>k.includes("PRIVATE_KEY"))).toEqual([]);
  expect(()=>projectP7LocalRoleEnvironment({...lane,P6_PHASE7_PRE_PROOF_REVIEWER_PRIVATE_KEY_BASE64:"not allowed"},"lane")).toThrow("CROSS_ROLE_LAUNCH_CREDENTIALS");
  expect(()=>projectP7LocalRoleEnvironment({...publisher,V39_P5_SOURCE_DATABASE_URL:source},"publisher",endpoint.toString())).toThrow("PUBLISHER_SOURCE_CREDENTIAL");
  expect(()=>projectP7LocalRoleEnvironment({...proof,AERODATABOX_API_KEY:"not allowed"},"proof")).toThrow("PROTECTED_NO_PROVIDER_SCOPE");
 });
});

describe("T034 conditional instructions private role transport",()=>{
 const p={...permit(1),identityEvidenceTier:"CONDITIONAL_QUERY_FILTERED_SERVICE"} as P5Stage14SingleFlightPrePermit;
 const proof={schema:"fixture-only transport",opaque:"signed instruction bytes"};
 it("requires proof only on separate conditional issue operations; refuses mixed pages and publisher/control proof",()=>{
  expect(()=>makeP7LocalPreRequest(scope,"issue_lane",[p])).toThrow("CONDITIONAL_INSTRUCTION_SCOPE");
  expect(()=>makeP7LocalPreRequest(scope,"issue_lane",[p,permit(2)],[],proof)).toThrow("MIXED_IDENTITY_TIERS");
  expect(()=>makeP7LocalPreRequest(scope,"issue_lane",[permit(2)],[],proof)).toThrow("CONDITIONAL_INSTRUCTION_SCOPE");
  expect(()=>makeP7LocalPreRequest(scope,"publish_lane",[p],wires([p],"lane"),proof)).toThrow("CONDITIONAL_INSTRUCTION_SCOPE");
  expect(()=>makeP7LocalPreRequest(scope,"ready",[],[],proof)).toThrow("CONTROL_SCOPE");
  const q=makeP7LocalPreRequest(scope,"issue_lane",[p],[],proof);
  expect(()=>validateP7LocalPreRequest({...q,conditionalSourceProof:{...proof,opaque:"changed"}},scope,"lane")).toThrow("REQUEST_DIGEST");
 });
 it("same exact instructions are passed to both independent signers, never the publisher",async()=>{
  const steps:string[]=[],seen:unknown[]=[];let fetched=0;
  const port=openP7LocalPrivatePreHandoff({scope,paths:{lane:"l",proof:"p",publisher:"w"},
   readConditionalInstructionProof:async()=>{fetched++;return proof},
   call:async(_path,q)=>{steps.push(q.op);seen.push(q.conditionalSourceProof);
    return {schema:"v39.phase7.local-pre-handoff-response.v1" as const,requestSha256:q.requestSha256,ok:true as const,wires:q.op.startsWith("issue")?wires(q.permits,q.op==="issue_lane"?"lane":"proof"):[],committedCount:q.op.startsWith("publish")?q.permits.length:0};},
   readStored:async ps=>new Map(wires([...ps],"proof").map(x=>[x.permitSha256,x.wire]))});
  expect((await port.readExactPermitProofs([p])).size).toBe(1);expect(fetched).toBe(1);
  expect(steps).toEqual(["issue_lane","publish_lane","issue_proof","publish_proof"]);
  expect(seen).toEqual([proof,undefined,proof,undefined]);
 });
 it("refuses changed conditional proof replay for the same permit on an actual Unix socket",async()=>{
  const dir=mkdtempSync(join(tmpdir(),"p7-cond-")),path=join(dir,"lane.sock");let calls=0;
  const server=await listenP7LocalPreRole({path,role:"lane",scope,maxLifetimeMs:30000,handler:async q=>{calls++;return {wires:wires(q.permits,"lane"),committedCount:0}}});
  try{await callP7LocalPreRole(path,makeP7LocalPreRequest(scope,"issue_lane",[p],[],proof));
   await expect(callP7LocalPreRole(path,makeP7LocalPreRequest(scope,"issue_lane",[p],[],{...proof,opaque:"different"}))).rejects.toThrow("REMOTE_HOLD_NO_REPLAY");expect(calls).toBe(1);
  }finally{await server.close();rmSync(dir,{recursive:true,force:true});}
 });
});

it("T049 real local conditional T24 review transport accepts exact anchor and member list only on lane; replay cannot issue again",async()=>{
 const dir=mkdtempSync(join(tmpdir(),"p7r-")),paths={lane:join(dir,"l.sock"),proof:join(dir,"p.sock"),publisher:join(dir,"w.sock")};
 const id="leg:g5a:"+h("service"),request={anchor:{sourceGithubRunId:scope.runId,populationQueryId:"a23e4567-e89b-42d3-a456-426614174000",responseSha256:h("response")},flightInstanceIds:[id]};
 const proof={schema:"synthetic instruction"},review={page:{schema:"v39.phase5.conditional-pre-external-review-page.v1" as const,reviewedCodeSha:scope.codeSha,
 manifestSha256:scope.manifestSha256,rightsSha256:scope.rightsSha256,protocolSha256:h("protocol"),externalContentUseReviewSha256:h("contents"),
 queryDigestSha256:scope.queryDigestSha256,populationQueryId:request.anchor.populationQueryId,responseSha256:request.anchor.responseSha256,
 runDayIndex:scope.runDayIndex,horizon:"T-24h",sourceGithubRunId:scope.runId,reviews:[{flightInstanceId:id,reviewArtifactBase64:"fixture",reviewArtifactSha256:h("artifact")}]},
 signatureBase64:Buffer.alloc(64,1).toString("base64")};
 let called=0;
 const server=await listenP7LocalPreRole({path:paths.lane,role:"lane",scope,maxLifetimeMs:30000,handler:async q=>{
  called++;expect(q.op).toBe("issue_conditional_t24_review");expect(q.conditionalT24Review).toEqual(request);expect(q.conditionalSourceProof).toEqual(proof);
  return {wires:[],committedCount:0,conditionalReviewWire:review};
 }});
 try{
  const port=openP7LocalPrivatePreHandoff({scope,paths,readStored:async()=>new Map(),readConditionalT24ReviewInstructionProof:async()=>proof});
  const q=makeP7LocalPreRequest(scope,"issue_conditional_t24_review",[],[],proof,request);
  expect(()=>validateP7LocalPreRequest(q,scope,"proof")).toThrow("ROLE_OPERATION");
  expect(()=>makeP7LocalPreRequest(scope,"issue_conditional_t24_review",[],[],proof,{...request,flightInstanceIds:[id,id]})).toThrow("CONDITIONAL_REVIEW_REQUEST_SCOPE");
  expect(()=>makeP7LocalPreRequest(scope,"issue_conditional_t24_review",[],[],proof,{...request,anchor:{...request.anchor,sourceGithubRunId:"999999"}})).toThrow("CONDITIONAL_REVIEW_REQUEST_SCOPE");
  expect(await port.readConditionalT24Review(request)).toEqual(review);
  await expect(port.readConditionalT24Review(request)).rejects.toThrow("REMOTE_HOLD_NO_REPLAY");
  await expect(callP7LocalPreRole(paths.lane,makeP7LocalPreRequest(scope,"issue_conditional_t24_review",[],[],{...proof,extra:true},request))).rejects.toThrow("REMOTE_HOLD_NO_REPLAY");
  expect(called).toBe(1);
 }finally{await server.close();rmSync(dir,{recursive:true,force:true});}
});

it("T064 separate later review socket accepts exact subset or explicit no-review, rejects replay and wrong horizon",async()=>{
 const dir=mkdtempSync(join(tmpdir(),"p7lr-")),paths={lane:join(dir,"l.sock"),proof:join(dir,"p.sock"),publisher:join(dir,"w.sock")};
 const ids=["leg:g5a:"+h("a"),"leg:g5a:"+h("b"),"leg:g5a:"+h("c"),"leg:g5a:"+h("d"),"leg:g5a:"+h("e")];
 const request={anchor:{sourceGithubRunId:scope.runId,populationQueryId:"a23e4567-e89b-42d3-a456-426614174000",responseSha256:h("response")},flightInstanceIds:ids.slice(0,2),horizon:"T-6h" as const};
 const proof={schema:"synthetic later instruction"},review={page:{schema:"v39.phase5.conditional-pre-external-review-page.v1" as const,reviewedCodeSha:scope.codeSha,
  manifestSha256:scope.manifestSha256,rightsSha256:scope.rightsSha256,protocolSha256:h("protocol"),externalContentUseReviewSha256:h("contents"),
  queryDigestSha256:scope.queryDigestSha256,populationQueryId:request.anchor.populationQueryId,responseSha256:request.anchor.responseSha256,
  runDayIndex:scope.runDayIndex,horizon:"T-6h",sourceGithubRunId:scope.runId,reviews:[{flightInstanceId:ids[0],reviewArtifactBase64:"fixture",reviewArtifactSha256:h("artifact")}]},signatureBase64:Buffer.alloc(64,1).toString("base64")};
 let called=0,diagnostics=0;
 const diagnostic={requestedCount:2,reviewedCount:1,custodyCounts:{T24_PERSISTED_AND_SEPARATE_RECEIPT_MATCH_REVIEW_REQUIRED:1,LATER_REVIEW_LEAD_MISSED_CENSOR:1},heldCounts:{sourceOrTimingNotEligible:1,outsideReviewWindow:0,sourceOrPolicyExpiry:0,missingT24WithoutStandalone:0,standaloneT24NotYetDue:0,otherWitnessHold:0}};
 const server=await listenP7LocalPreRole({path:paths.lane,role:"lane",scope,maxLifetimeMs:30000,handler:async q=>{
  called++;expect(q.op).toBe("issue_conditional_later_review");expect(q.conditionalSourceProof).toEqual(proof);
  return {wires:[],committedCount:0,conditionalLaterReviewWire:called===1?review:called===2?null:called===4?undefined:{...review,page:{...review.page,horizon:"T-90m",reviews:[{...review.page.reviews[0],flightInstanceId:ids[3]}]}},...(called===1?{conditionalLaterReviewDiagnostics:diagnostic}:{})};
 }});
 try{
  const port=openP7LocalPrivatePreHandoff({scope,paths,readStored:async()=>new Map(),readConditionalLaterReviewInstructionProof:async()=>proof,onConditionalLaterReviewDiagnostics:()=>{diagnostics++;throw Error("synthetic optional telemetry sink failure");}});
  const q=makeP7LocalPreRequest(scope,"issue_conditional_later_review",[],[],proof,undefined,request);
  expect(()=>validateP7LocalPreRequest(q,scope,"proof")).toThrow("ROLE_OPERATION");
  expect(()=>makeP7LocalPreRequest(scope,"issue_conditional_later_review",[],[],proof,undefined,{...request,horizon:"T-24h" as any})).toThrow("CONDITIONAL_REVIEW_REQUEST_SCOPE");
  expect(await port.readConditionalLaterReview(request)).toEqual(review);
   expect(diagnostics).toBe(1);
  await expect(port.readConditionalLaterReview(request)).rejects.toThrow("REMOTE_HOLD_NO_REPLAY");
  expect(await port.readConditionalLaterReview({...request,flightInstanceIds:[ids[2]]})).toBeNull();
  await expect(port.readConditionalLaterReview({...request,flightInstanceIds:[ids[3]]})).rejects.toThrow("REMOTE_HOLD_NO_REPLAY");
  await expect(port.readConditionalLaterReview({...request,flightInstanceIds:[ids[4]]})).rejects.toThrow("REMOTE_HOLD_NO_REPLAY");
  expect(called).toBe(4);
 }finally{await server.close();rmSync(dir,{recursive:true,force:true});}
});

it("UV021 W064/W076: lane request clock does not repeat unrelated metadata readiness; actual custody and startup checks remain",()=>{
 const authority=readFileSync("server/lib/disruption/phase7ExactPreLaneEvidenceAuthority_v39.ts","utf8");
 const launcher=readFileSync("scripts/v39_phase7_local_pre_evidence_roles_v39.ts","utf8");
 const witness=readFileSync("server/lib/disruption/phase6LaterT24EvidenceBatchReadOnly_v39.ts","utf8");
 const transport=readFileSync("server/lib/disruption/phase6PrivateT24WitnessReceiptTransport_v39.mjs","utf8");
 const lane=launcher.slice(launcher.indexOf("if(role===\"lane\"){\n   const a=openP7ActualPreLaneEvidenceAuthority"),launcher.indexOf("}else if(role===\"proof\"){\n   const archive="));
 expect(lane).toContain("readClock=a.readSourceClock;await a.preflight();");
 expect(lane).not.toContain("readClock=a.preflight");
 expect(lane).toContain("observedDbClockUtc:await readClock()");
 expect(lane).toContain("a.issueConditionalLaterReview(");
 expect(lane).toContain("a.issueConditionalT24Review(");
 expect(authority).toContain("readSourceClock:()=>readP7RestrictedSourceClock(pool)");
 expect(authority).toContain("preflight:async()=>{const at=await readP7RestrictedSourceClock(pool);await metadataPreflight();return at;}");
 expect(authority).toContain("await assertP6ConditionalT24MetadataReader(c,meta.login)");
 expect(authority).toContain("const result=await issueP5ConditionalLaterSignedReviewPage(pool,{connect:metaConnect},scope,ids,");
 expect(witness).toContain("now=utc(await assertP6ConditionalT24MetadataReader(c,conditionalMetadataReaderLogin));");
 expect(witness).toContain("readP6T24WitnessCustodyBatch({client:custody.readerClient,scope:custody.scope");
 const batch=transport.slice(transport.indexOf("export async function readP6T24WitnessCustodyBatch"));
 expect(batch).toContain("await readP6DayEpochRestrictedReaderClock(client,scope.expectedSessionLogin)");
});

it("T083 SOURCE local actor cleanup requires successful dependency installation, retains paid admission interlock",()=>{
 const y=readFileSync(".github/workflows/phase5-one-signed-day-source-child-dispatch.yml","utf8");
 const s=y.slice(y.indexOf("  exact-private-source-existing-one-get-child:"));
 expect(s).toContain("id: pre_actor_dependencies");
 const dependencies=s.indexOf("id: pre_actor_dependencies"),lane=s.indexOf("name: Preflight independent PRE lane role"),readiness=s.indexOf("name: Validate native PRE publication readiness BEFORE SOURCE"),paid=s.indexOf("name: Authenticate real private PG16 signed index and query, then ORIGINAL one-physical-GET child"),cleanup=s.indexOf("name: Stop private PRE role processes");
 expect(dependencies).toBeGreaterThan(0);expect(lane).toBeGreaterThan(dependencies);expect(readiness).toBeGreaterThan(lane);expect(paid).toBeGreaterThan(readiness);expect(cleanup).toBeGreaterThan(paid);
 expect(s.slice(cleanup)).toContain("always() && steps.pre_actor_dependencies.outcome == 'success'");
 expect(s.slice(paid,paid+500)).toContain("success() && inputs.confirm == 'ONE_SIGNED_SOURCE_CHILD_MAX_ONE_PAID_GET'");
});

it("T119 T24 review socket accepts exact ordered subset or explicit no-review, rejects foreign IDs, duplicates, omission and replay",async()=>{
 const dir=mkdtempSync(join(tmpdir(),"p7-t24-subset-")),paths={lane:join(dir,"l.sock"),proof:join(dir,"p.sock"),publisher:join(dir,"w.sock")};
 const ids=Array.from({length:9},(_,i)=>"leg:g5a:"+h("t119-"+i));
 const request={anchor:{sourceGithubRunId:scope.runId,populationQueryId:"a23e4567-e89b-42d3-a456-426614174000",responseSha256:h("response")},flightInstanceIds:ids.slice(0,2)};
 const proof={schema:"synthetic T24 instruction"};
 const wire=(members:string[])=>({page:{schema:"v39.phase5.conditional-pre-external-review-page.v1" as const,reviewedCodeSha:scope.codeSha,manifestSha256:scope.manifestSha256,rightsSha256:scope.rightsSha256,protocolSha256:h("protocol"),externalContentUseReviewSha256:h("contents"),queryDigestSha256:scope.queryDigestSha256,populationQueryId:request.anchor.populationQueryId,responseSha256:request.anchor.responseSha256,runDayIndex:scope.runDayIndex,horizon:"T-24h",sourceGithubRunId:scope.runId,reviews:members.map(flightInstanceId=>({flightInstanceId,reviewArtifactBase64:"fixture",reviewArtifactSha256:h("artifact")}))},signatureBase64:Buffer.alloc(64,1).toString("base64")});
 let called=0;
 const server=await listenP7LocalPreRole({path:paths.lane,role:"lane",scope,maxLifetimeMs:30000,handler:async()=>{
  called++;return {wires:[],committedCount:0,conditionalReviewWire:called===1?wire([ids[1]]):called===2?null:called===3?wire([ids[8]]):called===4?wire([ids[4],ids[4]]):called===5?undefined:wire([ids[7],ids[6]])};
 }});
 try{
  const port=openP7LocalPrivatePreHandoff({scope,paths,readStored:async()=>new Map(),readConditionalT24ReviewInstructionProof:async()=>proof});
  expect(await port.readConditionalT24Review(request)).toEqual(wire([ids[1]]));
  await expect(port.readConditionalT24Review({...request,flightInstanceIds:[ids[0]]})).rejects.toThrow("REMOTE_HOLD_NO_REPLAY");
  expect(await port.readConditionalT24Review({...request,flightInstanceIds:[ids[2]]})).toBeNull();
  for(const members of [[ids[3]],[ids[4],ids[5]],[ids[8]],[ids[6],ids[7]]]){
   await expect(port.readConditionalT24Review({...request,flightInstanceIds:members})).rejects.toThrow("REMOTE_HOLD_NO_REPLAY");
  }
  expect(called).toBe(6);
 }finally{await server.close();rmSync(dir,{recursive:true,force:true});}
});

// Real socket round trip for the new final-task role transport. Wire bodies
// are synthetic transport fixtures; genuine signatures and restricted source
// reads are exercised separately by the existing source/PG16 suites.
it.each(["prior subset","late subset","all elapsed","foreign task","duplicate task","unknown acknowledgement"])("standalone optional peer exclusion: %s",async mode=>{
 const dir=mkdtempSync(join(tmpdir(),"p7-standalone-")),paths={lane:join(dir,"l.sock"),proof:join(dir,"p.sock"),publisher:join(dir,"w.sock")};
 const permits=[1,2,3].map(n=>({...permit(n),identityEvidenceTier:"CONDITIONAL_QUERY_FILTERED_SERVICE",flightInstanceId:"leg:g5a:"+h("standalone-"+n),
  reviewedStandaloneLaterNoT24:{reviewedProtocolSha256:h("standalone protocol")}} as unknown as P5Stage14SingleFlightPrePermit));
 const proof={schema:"synthetic exact source instruction"},reviewWire={page:{schema:"v39.phase5.conditional-pre-external-review-page.v1" as const,reviewedCodeSha:scope.codeSha,
  manifestSha256:scope.manifestSha256,rightsSha256:scope.rightsSha256,protocolSha256:h("protocol"),externalContentUseReviewSha256:h("content"),
  queryDigestSha256:scope.queryDigestSha256,populationQueryId:"a23e4567-e89b-42d3-a456-426614174000",responseSha256:h("response"),runDayIndex:scope.runDayIndex,
  horizon:"T-6h" as const,sourceGithubRunId:scope.runId,reviews:permits.map(x=>({flightInstanceId:x.flightInstanceId,reviewArtifactBase64:"fixture",reviewArtifactSha256:h(x.flightInstanceId)}))},
  signatureBase64:Buffer.alloc(64,1).toString("base64")};
 const tasks=wires(permits,"proof").map((x,i)=>({permitSha256:x.permitSha256,taskPacketSha256:h("final task "+i),fieldProof:x.wire}));
 const live=mode==="prior subset"?[permits[1]]:permits.slice(1),page={reviewWire,tasks:mode==="prior subset"?[tasks[1]]:tasks.slice(1)};
 const signed={bodyBase64:Buffer.alloc(128,2).toString("base64"),signatureBase64:Buffer.alloc(64,1).toString("base64")};
 const reviews={sourceFreezeWire:signed,missingT24Wire:signed},independent=page.tasks.map(t=>({taskPacketSha256:t.taskPacketSha256,reviews}));
 const row={taskPacketSha256:tasks[1].taskPacketSha256,wire:{preWire:signed,independentReviews:reviews}};
 const publications=mode==="all elapsed"?[]:mode==="foreign task"?[{...row,taskPacketSha256:tasks[0].taskPacketSha256}]:mode==="duplicate task"?[row,row]:[row];
 const servers:Awaited<ReturnType<typeof listenP7LocalPreRole>>[]=[],events:string[]=[];
 try{
  for(const role of ["proof","lane","publisher"] as const)servers.push(await listenP7LocalPreRole({path:paths[role],role,scope,maxLifetimeMs:30000,handler:async q=>{
   events.push(q.op);
   if(role==="proof"){expect(q.standalone).toEqual({page});return {wires:[],committedCount:0,standalone:{independent}};}
   if(role==="lane"){expect(q.standalone).toEqual({page,independent});return {wires:[],committedCount:0,standalone:{publications}};}
   expect(q.standalone).toEqual({publications});return {wires:[],committedCount:mode==="unknown acknowledgement"?0:publications.length};
  }}));
  const port=openP7LocalPrivatePreHandoff({scope,paths,readStored:async()=>new Map(),readConditionalInstructionProof:async()=>proof});
  const request=makeP7LocalPreRequest(scope,"issue_standalone_independent",live,[],proof,undefined,undefined,{page});
  expect(()=>validateP7LocalPreRequest(request,scope,"lane")).toThrow("ROLE_OPERATION");
  expect(()=>makeP7LocalPreRequest(scope,"issue_standalone_independent",permits,[],proof,undefined,undefined,{page})).toThrow("STANDALONE_TASK_SET");
  const badPage={...page,reviewWire:{...reviewWire,page:{...reviewWire.page,reviews:[reviewWire.page.reviews[0],reviewWire.page.reviews[0]]}}};
  expect(()=>makeP7LocalPreRequest(scope,"issue_standalone_independent",live,[],proof,undefined,undefined,{page:badPage})).toThrow("STANDALONE_TASK_SET");
  expect(()=>makeP7LocalPreRequest(scope,"issue_standalone_pre",live,[],proof,undefined,undefined,{page,independent:[{...independent[0],taskPacketSha256:h("foreign task")}]})).toThrow("STANDALONE_WIRE_SET");
  const rejected=mode==="foreign task"||mode==="duplicate task"||mode==="unknown acknowledgement";
  if(rejected)await expect(port.publishStandaloneT6PreReviews(live,page)).rejects.toThrow("REMOTE_HOLD_NO_REPLAY");
  else expect(await port.publishStandaloneT6PreReviews(live,page)).toEqual({committedCount:publications.length});
  const delivered=mode!=="all elapsed"&&mode!=="foreign task"&&mode!=="duplicate task";
  const expectedEvents=["issue_standalone_independent","issue_standalone_pre",...(delivered?["publish_standalone_pre"]:[])];
  expect(events).toEqual(expectedEvents);
  await expect(port.publishStandaloneT6PreReviews(live,page)).rejects.toThrow("REMOTE_HOLD_NO_REPLAY");
  expect(events).toEqual(expectedEvents);
 }finally{await Promise.all(servers.map(x=>x.close()));rmSync(dir,{recursive:true,force:true});}
});

// F026/F027/F042: aggregate evidence is never a new scientific admission gate.
it("conditional later diagnostic validates denominator, rejects identifiers and unknown reasons, preserves zero-review",()=>{
 const d={requestedCount:2,reviewedCount:0,custodyCounts:{T24_ABSENT_AFTER_CUTOFF_SEPARATE_MISSINGNESS_REVIEW_REQUIRED:2},heldCounts:{sourceOrTimingNotEligible:1,outsideReviewWindow:0,sourceOrPolicyExpiry:0,missingT24WithoutStandalone:1,standaloneT24NotYetDue:0,otherWitnessHold:0}};
 expect(projectP7ConditionalLaterDiagnostics(d,2,0)).toEqual(d);
 const screen={currentLeadSeconds:900,screenedCount:6,boundAfterCutoff:1,cutoffAtOrAfterExpiry:0,stalenessExceeded:1,cutoffElapsed:1,leadOnlyHoldCount:2,eligibleAtCurrentLead:1,eligibleAt900:1,eligibleAt600:2,eligibleAt300:3};
 // The source-level denominator can be larger than the requested page;
 // do not silently present a timing sensitivity count as a reviewed count.
 expect(projectP7ConditionalLaterDiagnostics({...d,sourceTimingScreen:screen},2,0)).toEqual({...d,sourceTimingScreen:screen});
 for(const invalid of [{...screen,eligibleAt300:4},{...screen,eligibleAt900:0},{...screen,screenedCount:7},{...screen,currentLeadSeconds:300},{...screen,flightInstanceId:"private"},{...screen,leadOnlyHoldCount:-1}])
  expect(projectP7ConditionalLaterDiagnostics({...d,sourceTimingScreen:invalid},2,0)).toBeNull();
 expect(projectP7ConditionalLaterDiagnostics({...d,flightInstanceId:"private"},2,0)).toBeNull();
 expect(projectP7ConditionalLaterDiagnostics({...d,custodyCounts:{unknown:2}},2,0)).toBeNull();
 expect(projectP7ConditionalLaterDiagnostics({...d,heldCounts:{...d.heldCounts,missingT24WithoutStandalone:2}},2,0)).toBeNull();
 expect(projectP7ConditionalLaterDiagnostics(d,2,1)).toBeNull();
 expect(projectP7ConditionalLaterDiagnostics(undefined,2,0)).toBeNull();
});

// UV020 49389078809: synthetic aggregate of two observed hold classes,
// not a reconstruction of private member clocks or a production yield claim.
it("UV021 W064/W076: preserve 8 lead holds and 3 absent-without-standalone holds; future 300s diagnostics are observational only",()=>{
 const d={requestedCount:11,reviewedCount:0,custodyCounts:{LATER_REVIEW_LEAD_MISSED_CENSOR:8,T24_ABSENT_AFTER_CUTOFF_SEPARATE_MISSINGNESS_REVIEW_REQUIRED:3},heldCounts:{sourceOrTimingNotEligible:8,outsideReviewWindow:0,sourceOrPolicyExpiry:0,missingT24WithoutStandalone:3,standaloneT24NotYetDue:0,otherWitnessHold:0}};
 expect(projectP7ConditionalLaterDiagnostics(d,11,0)).toEqual(d);
 expect(projectP7ConditionalLaterDiagnostics(d,11,1)).toBeNull();
 // Synthetic comparison only; no inference about actual production cutoffs.
 const s={currentLeadSeconds:300,screenedCount:8,boundAfterCutoff:0,cutoffAtOrAfterExpiry:0,stalenessExceeded:0,cutoffElapsed:0,leadOnlyHoldCount:2,eligibleAtCurrentLead:6,eligibleAt900:0,eligibleAt600:3,eligibleAt300:6};
 expect(projectP7ConditionalLaterDiagnostics({...d,sourceTimingScreen:s},11,0)).toEqual({...d,sourceTimingScreen:s});
 expect(projectP7ConditionalLaterDiagnostics({...d,sourceTimingScreen:{...s,eligibleAtCurrentLead:5,leadOnlyHoldCount:3}},11,0)).toBeNull();
 expect(projectP7ConditionalLaterDiagnostics({...d,sourceTimingScreen:{...s,currentLeadSeconds:299}},11,0)).toBeNull();
 expect(projectP7ConditionalLaterDiagnostics({...d,sourceTimingScreen:{...s,currentLeadSeconds:600}},11,0)).toBeNull();
});
