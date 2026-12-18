import {test} from "node:test";
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {buildP7ReviewedPhysicalTargetCandidate,buildPhase7ContinuousGateOutTargetV39} from "../server/lib/disruption/phase7ContinuousGateOutTarget_v39.ts";
import {hashPhase7DerivedReleasePacket} from "../server/lib/disruption/phase6DerivedTrainingReleasePacket_v39.ts";
const h=x=>createHash("sha256").update(x).digest("hex"),iso=x=>new Date(x).toISOString(),t=Date.parse("2026-12-18T12:00:00.000Z");
test("I299/T296: existing continuous target receives only reviewed physical candidate with live mapping, without source-shaped output",async()=>{
 const rowId="11111111-1111-4111-8111-111111111111";
 const profile={schema:"v39.phase7.continuous-gate-out-target-profile.v1",version:"fixture_v39",termsReviewSha256:h("terms"),boundedSourceUseReviewSha256:h("bounded"),fieldInventoryReviewSha256:h("fields"),derivedWorkReviewSha256:h("derived"),transformReviewSha256:h("transform"),primaryHorizon:"T-6h",unit:"minutes",mappingExpiryHours:23,minValue:-360,maxValue:2880,approvedForUse:true,requiresSeparateObservations:true,temporaryMappingMustExpire:true,sourceIdentityOutput:false,sourceTimestampOutput:false,sourceRecordOutput:false,providerValueOutput:false};
 const derivedPacket={schema:"v39.phase6.phase7-derived-release-packet.v1",packetId:"22222222-2222-4222-8222-222222222222",contractVersion:"fixture_v39",featureDictionarySha256:h("dictionary"),rows:[{releaseRowId:rowId,horizon:"T-6h",cohortBucket:1,split:"train",featureBuckets:{x:1},labelBuckets:{y:1},missingness:{x:false,y:false},qualityFlags:0,censoring:"observed"}]};
 const candidate={schema:"v39.phase5.amendment-e-gateout-first-cycle-candidate.v1",frozenSourceOriginalSha256:h("original"),flightInstanceId:"leg:physical-fixture",horizon:"T-6h",selectedNativeTUtc:iso(t),preIssuedAtUtc:iso(t-21660000),originalSourceAvailableAtUtc:iso(t-21720000),operatingLegIdentityExternallyVerified:true,scheduled:{utc:iso(t),milestone:"SCHEDULED_GATE_OUT",externallyVerifiedGateOutMeaning:true,evidenceSha256:h("schedule")},outcome:{operation:"OPERATED",event:"ACTUAL_GATE_OUT",actualUtc:iso(t-300000),firstAvailableAtUtc:iso(t+600000),externallyVerifiedActualOnly:true,evidenceSha256:h("actual"),recoveryGraceElapsed:false}};
 const mapping={releaseRowId:rowId,derivedPacketSha256:hashPhase7DerivedReleasePacket(derivedPacket),flightInstanceId:candidate.flightInstanceId,frozenSourceOriginalSha256:candidate.frozenSourceOriginalSha256,selectedNativeTUtc:candidate.selectedNativeTUtc,preIssuedAtUtc:candidate.preIssuedAtUtc,horizon:candidate.horizon,mappingCreatedAtUtc:iso(t+600000),mappingExpiresAtUtc:iso(t+3600000),sourceExpiresAtUtc:iso(t+7200000),outcomeExpiresAtUtc:iso(t+7200000),scheduleObservedAtUtc:candidate.originalSourceAvailableAtUtc,sourceObservationCount:2};
 const args={profile,derivedPacket,observedAtUtc:iso(t+1200000),readReviewedEvidence:async id=>{assert.equal(id,rowId);return {candidate,mapping}},authenticateReviewedEvidence:async x=>{assert.ok(Object.isFrozen(x.candidate));return true},signal:new AbortController().signal};
 const result=await buildP7ReviewedPhysicalTargetCandidate(args);
 assert.deepEqual(result.packet.rows,[{releaseRowId:rowId,value:-5,censoring:"observed"}]);
 assert.equal(result.receipt.authorizationEnabled,false);assert.equal(result.receipt.databaseWrites,0);
 assert.equal(result.ephemeralReceipts[0].deleteNoLaterThanUtc,mapping.mappingExpiresAtUtc);
 assert.ok(!JSON.stringify(result.packet).includes(candidate.flightInstanceId));
 assert.ok(!JSON.stringify(result.packet).includes(candidate.outcome.actualUtc));
 await assert.rejects(buildP7ReviewedPhysicalTargetCandidate({...args,authenticateReviewedEvidence:async()=>false}),/AUTHORITY_REQUIRED/);
 // I306/T303: accessors, hidden fields and non-JSON aliases must never
 // reach independent authentication or silently normalize to a candidate.
 let getterCalls=0,authCalls=0;
 const getter={...candidate.outcome};Object.defineProperty(getter,"actualUtc",{enumerable:true,get(){getterCalls++;return candidate.outcome.actualUtc}});
 const hidden={...mapping};Object.defineProperty(hidden,"sourceBytes",{value:"not retained",enumerable:false});
 for(const raw of [{candidate:{...candidate,outcome:getter},mapping},{candidate,mapping:hidden},{candidate,mapping:{...mapping,sourceObservationCount:NaN}}]){
  await assert.rejects(buildP7ReviewedPhysicalTargetCandidate({...args,readReviewedEvidence:async()=>raw,authenticateReviewedEvidence:async()=>{authCalls++;return true}}),/READBACK_REQUIRED/);
 }
 assert.equal(getterCalls,0);assert.equal(authCalls,0);
 const secondId="33333333-3333-4333-8333-333333333333";
 const repeatedLegPacket={...derivedPacket,rows:[...derivedPacket.rows,{...derivedPacket.rows[0],releaseRowId:secondId}]};
 const repeatedPin=hashPhase7DerivedReleasePacket(repeatedLegPacket);
 await assert.rejects(buildP7ReviewedPhysicalTargetCandidate({...args,derivedPacket:repeatedLegPacket,
  readReviewedEvidence:async id=>({candidate,mapping:{...mapping,releaseRowId:id,derivedPacketSha256:repeatedPin}})}),/DUPLICATE_OPERATING_LEG/);
 // A conditional observed row is not a physical label; keep the source
 // packet immutable and produce missing physical target, not a proxy delay.
 const proxy=await buildP7ReviewedPhysicalTargetCandidate({...args,readReviewedEvidence:async()=>({candidate:{...candidate,outcome:{...candidate.outcome,event:"ESTIMATED_RUNWAY_OR_REVISED_SCHEDULE"}},mapping})});
 assert.deepEqual(proxy.packet.rows,[{releaseRowId:rowId,value:null,censoring:"missing"}]);
 assert.equal(proxy.packet.derivedPacketSha256,mapping.derivedPacketSha256);
 assert.equal(proxy.ephemeralReceipts[0].actualObservationEvidenceSha256,null);
 assert.equal(derivedPacket.rows[0].censoring,"observed");
 // A missing conditional schedule target must not discard a genuine
 // independently reviewed physical event. No changes to the original row.
 const missingPacket={...derivedPacket,rows:[{...derivedPacket.rows[0],censoring:"missing",labelBuckets:{y:null},missingness:{x:false,y:true}}]};
 const missingPin=hashPhase7DerivedReleasePacket(missingPacket);
 const physical=await buildP7ReviewedPhysicalTargetCandidate({...args,derivedPacket:missingPacket,
  readReviewedEvidence:async()=>({candidate,mapping:{...mapping,derivedPacketSha256:missingPin}})});
 assert.deepEqual(physical.packet.rows,[{releaseRowId:rowId,value:-5,censoring:"observed"}]);
 assert.equal(physical.packet.derivedPacketSha256,missingPin);
 assert.equal(missingPacket.rows[0].censoring,"missing");
 // Pending outcomes remain distinct from either numerical label.
 const pending=await buildP7ReviewedPhysicalTargetCandidate({...args,readReviewedEvidence:async()=>({
  candidate:{...candidate,outcome:{operation:"UNKNOWN",event:"NO_EVENT",actualUtc:null,firstAvailableAtUtc:null,externallyVerifiedActualOnly:false,evidenceSha256:null,recoveryGraceElapsed:false}},mapping})});
 assert.deepEqual(pending.packet.rows,[{releaseRowId:rowId,value:null,censoring:"not_due"}]);
 await assert.rejects(buildP7ReviewedPhysicalTargetCandidate({...args,observedAtUtc:mapping.mappingExpiresAtUtc}),/CUSTODY_WINDOW/);
 // Direct legacy native calls still require the target-specific packet state.
 const strictInput={releaseRowId:rowId,scheduledGateOutUtc:candidate.scheduled.utc,actualGateOutUtc:candidate.outcome.actualUtc,scheduleObservedAtUtc:mapping.scheduleObservedAtUtc,actualObservedAtUtc:candidate.outcome.firstAvailableAtUtc,scheduleObservationEvidenceSha256:candidate.scheduled.evidenceSha256,actualObservationEvidenceSha256:candidate.outcome.evidenceSha256,sourceObservationCount:2,mappingCreatedAtUtc:mapping.mappingCreatedAtUtc,mappingExpiresAtUtc:mapping.mappingExpiresAtUtc,derivedAtUtc:args.observedAtUtc,censoring:"observed"};
 assert.throws(()=>buildPhase7ContinuousGateOutTargetV39(profile,missingPacket,[strictInput]),/release-row-censoring-mismatch/);
});
