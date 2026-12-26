import {test} from "node:test";

import {snapshotReviewedPostRouteRows} from "../server/collection/receipt.mjs";
import assert from "node:assert/strict";
import {createHash,generateKeyPairSync,sign} from "node:crypto";
import {loadProductionBinding,existingPostRequestSha,createProductionReservationPort,prearmProductionSourceOnce,sourcePacingTargetMs,planProductionSourceWake,runProductionSourceChild,createProductionSourcePort,detachedPostReviewPreimage,inspectDetachedPostReview,runProductionDetachedPostChild,createProductionDetachedPostLane,createProductionDetachedPostRecoveryLane,detachedPostOutcomeNeedsReconciliation,reconcileProductionDetachedPostCapture} from "../server/collection/production.mjs";
const sha=x=>createHash("sha256").update(x).digest("hex"),T=Date.parse("2026-12-15T06:00:00.000Z"),iso=x=>new Date(x).toISOString(),H=x=>x.repeat(64);
function fixture(kind="SOURCE",changes={},decorate=()=>{}){
 const p={kind,manifestSha256:H("a"),providerContractSha256:H("b"),rightsSha256:H("c"),githubRunId:"123456",physicalRequestSha256:H("d"),airportIcao:"KSFO",fromLocal:"2026-12-15T00:00",toLocal:"2026-12-15T04:00",airportIanaTimezone:"America/Los_Angeles",plannedSourceFromUtc:"2026-12-15T08:00:00.000Z",plannedSourceToUtc:"2026-12-15T12:00:00.000Z",dispatchStartUtc:iso(T),dispatchEndUtc:iso(T+60000),earlyDrawSha256:H("e"),reviewedReleaseSha256:H("f"),runDayIndex:18,slot:"HUB",horizon:"T-6h",queryKey:"q-reviewed",predictionCutoffUtc:iso(T+300000),priceSha256:H("1"),contextSha256:H("2"),categoryBudgetSha256:H("3"),...changes};
 if(kind==="POST"&&!changes.physicalRequestSha256)p.physicalRequestSha256=existingPostRequestSha(p);
 p.frame={opportunityId:p.physicalRequestSha256,manifestSha256:p.manifestSha256,contractSha256:p.providerContractSha256,airportIcao:p.airportIcao,fromLocal:p.fromLocal,toLocal:p.toLocal,direction:"Departure",filters:{withCancelled:true,withCodeshared:true,withCargo:false,withPrivate:false,withLocation:false,withLeg:true},dispatchStartMs:Date.parse(p.dispatchStartUtc),dispatchEndMs:Date.parse(p.dispatchEndUtc),timeoutMs:10000,maxBodyBytes:100000,maxRows:100};
 p.frameSha256=sha(JSON.stringify(p.frame));const bytes=Buffer.from(JSON.stringify(p)),pin=sha(bytes);decorate(bytes);return loadProductionBinding(bytes,pin);
}
const one=x=>({rowCount:1,rows:[x]});
function db(p,opts={}){
 const calls=[],ledger=new Map();let now=T+1000,commits=0;
 const source=p.kind==="SOURCE";
 const q={query_digest:p.physicalRequestSha256,manifest_sha256:p.manifestSha256,github_run_id:p.githubRunId,query_key:p.queryKey,run_day_index:p.runDayIndex,slot_id:p.slot,horizon:p.horizon,airport_icao:p.airportIcao,early_draw_sha256:p.earlyDrawSha256,reviewed_release_sha256:p.reviewedReleaseSha256,rights_review_sha256:p.rightsSha256,provider_contract_sha256:p.providerContractSha256,from_local:p.fromLocal,to_local:p.toLocal,airport_iana_timezone:p.airportIanaTimezone,service_window_start_utc:new Date(p.from),service_window_end_utc:new Date(p.to),planned_dispatch_utc:new Date(p.start),hard_latest_dispatch_utc:new Date(p.end),prediction_cutoff_utc:new Date(p.predictionCutoffUtc),api_units_per_attempt:2,max_physical_attempts:1,state:"ACTIVE"};
 const pool={connect:async()=>{let ro=false,pending=false;return {release:discard=>assert.equal(discard,true),query:async(sql,args=[])=>{
 calls.push({sql,args});if(sql.startsWith("BEGIN")){ro=sql.endsWith("READ ONLY");if(opts.lostBegin)throw Error("lost BEGIN acknowledgement");return one({})}
 if(sql==="ROLLBACK"&&opts.lostRollback)throw Error("lost ROLLBACK acknowledgement");
 if(sql.startsWith("SET LOCAL")||sql==="ROLLBACK")return one({});
 if(sql.startsWith("SELECT current_database"))return one({db:"neondb",role:source?"phase5_fids_source_prod_20261107":"phase5_other_rest_reserve_prod_20261108",login:source?"phase5_p5_source_login_20261108":"phase5_p5_other_rest_reserve_login_20261110",ver:160016,ro:ro?"on":"off",now:new Date(now),rolsuper:false,rolcreaterole:false,rolbypassrls:false,rolcreatedb:false,...opts.session});
 if(sql.includes("FROM clean.phase5_fids_allowed_query_v39"))return one({...q,last_reserved_attempt:ledger.size?1:0,...opts.row});
 if(sql.includes("clean.reserve_phase5_")){assert.equal(ro,false);const expected=source?[p.manifestSha256,p.physicalRequestSha256,p.githubRunId,p.earlyDrawSha256,p.rightsSha256,p.token]:[p.manifestSha256,p.physicalRequestSha256,p.githubRunId,p.rightsSha256,p.priceSha256,p.token,p.contextSha256,p.categoryBudgetSha256,p.dispatchStartUtc,p.dispatchEndUtc];assert.deepEqual(args.slice(0,expected.length),expected);if(sql.includes("CASE WHEN")){assert.equal(args.length,expected.length+1);if(now>=Date.parse(args.at(-1))||opts.expiredDuringStatement)return one({reserved_at:null});}else assert.equal(args.length,expected.length);if(opts.error)throw Object.assign(Error(opts.error),{code:"P0001"});if(ledger.size)throw Object.assign(Error("P5_V0083_DUPLICATE_PHYSICAL_GET_NEVER_RETRY"),{code:"P0001"});pending=true;return one({reserved_at:new Date(now)})}
 if(sql==="COMMIT"){if(pending){ledger.set(p.token,now);commits++;if(opts.lostAck)throw Error("lost ack")}return one({})}
 if(sql.includes("FROM clean.phase5_fids_physical_attempt_v39"))return one({reservation_sha256:p.token,query_digest:p.physicalRequestSha256,manifest_sha256:p.manifestSha256,github_run_id:p.githubRunId,physical_attempt_number:1,charged_reserved_units:2,committed_at_utc:new Date(ledger.get(p.token)),...opts.readback});
 throw Error("unexpected SQL");
 }}}};
 return {pool,calls,ledger,commits:()=>commits,setNow:x=>{now=x}};
}
const port=(p,d,extra={})=>createProductionReservationPort({binding:p,pool:d.pool,custodyReady:async()=>true,liveAdmission:async()=>true,...extra});
test("F003 F010 F034 F041 F048 W063 W074: existing V0079 identity, exact readback and one-use dispatch, no restart replay",async()=>{
 const p=fixture(),d=db(p),a=port(p,d);
 assert.notEqual(p.frame.sha256,p.physicalRequestSha256);
 const c=await a.reserveOriginalOnce(p.frame.opportunityId);assert.equal(c.status,"RESERVED_COMMITTED");
 assert.equal((await a.claimDispatchOnce(c)).status,"DISPATCH_COMMITTED");assert.equal((await a.claimDispatchOnce(c)).status,"HOLD_NO_REPLAY");
 assert.equal((await port(p,d).reserveOriginalOnce(p.frame.opportunityId)).status,"HOLD_NO_REPLAY");assert.equal(d.commits(),1);
});
test("F042 F048 S039: V0129 exact physical identity, no per-member or restarted reservation, no reserve-role SELECT expansion",async()=>{
 const p=fixture("POST"),d=db(p),a=port(p,d),c=await a.reserveOriginalOnce(p.frame.opportunityId);
 assert.equal(c.status,"RESERVED_COMMITTED");assert.equal((await a.claimDispatchOnce(c)).status,"DISPATCH_COMMITTED");
 assert.equal((await port(p,d).reserveOriginalOnce(p.frame.opportunityId)).status,"HOLD_NO_REPLAY");
 assert.equal(d.commits(),1);assert.ok(d.calls.some(x=>x.sql.includes("reserve_phase5_detached_post_once_v39")));assert.ok(!d.calls.some(x=>x.sql.includes("FROM clean.phase5_other_rest_physical_reservation_v39")));
 assert.throws(()=>fixture("POST",{physicalRequestSha256:H("9")}),/POST_SCOPE/);
});
test("F015 F048: lost COMMIT, mismatched readback, wrong actor, STOP, retention and unready custody never dispatch",async()=>{
 for(const opts of [{lostAck:true},{readback:{charged_reserved_units:4}},{session:{login:"neondb_owner"}},{row:{from_local:"2026-12-15T01:00"}}]){
  const p=fixture(),d=db(p,opts),a=port(p,d);await assert.rejects(a.reserveOriginalOnce(p.frame.opportunityId));
  assert.equal((await a.claimDispatchOnce({opportunityId:p.frame.opportunityId,attemptId:p.token,requestSha256:p.frame.sha256,status:"RESERVED_COMMITTED"})).status,"HOLD_NO_REPLAY");
 }
 const p=fixture(),d=db(p,{error:"P5_PHYSICAL_REST_PRIMARY_FIDS_HARD_DUE_OR_INVALID"});assert.equal((await port(p,d).reserveOriginalOnce(p.frame.opportunityId)).status,"HOLD_OVERDUE_RETENTION");assert.equal(d.commits(),0);
 const n=db(p);assert.equal((await port(p,n,{custodyReady:async()=>false}).reserveOriginalOnce(p.frame.opportunityId)).status,"HOLD_SCOPE_OR_STOP");assert.equal(n.calls.length,0);
 const s=db(p),a=port(p,s,{liveAdmission:async()=>false}),c=await a.reserveOriginalOnce(p.frame.opportunityId);assert.equal(c.status,"HOLD_SCOPE_OR_STOP");assert.equal(s.calls.length,0);assert.equal(s.commits(),0);
 const l=db(p),b=port(p,l),v=await b.reserveOriginalOnce(p.frame.opportunityId);l.setNow(p.end);assert.equal((await b.claimDispatchOnce(v)).status,"OUTSIDE_ORIGINAL_WINDOW");
});


test("F003/F010/F048 W063: actual prearm is one immutable V0080 write and fresh exact readback",async()=>{
 const p=fixture("SOURCE",{slot:"REGIONAL",predictionCutoffUtc:iso(T+360000),sourceCustody:{providerApiVersion:"1.15.4",fidsProtocolVersion:"v39",sourceAccessSeconds:72000,rightsNotAfterUtc:iso(T+86400000)}}),calls=[];
 let state="PREPARED",attempts=0,loseAck=false,missing=false;
 const exact=iso(T-1000),at=new Date(T-1000),prearm=sha(["phase5-v0080",p.manifestSha256,p.physicalRequestSha256,p.githubRunId,p.earlyDrawSha256,p.rightsSha256].join("|"));
 const q={query_digest:p.physicalRequestSha256,manifest_sha256:p.manifestSha256,query_key:p.queryKey,run_day_index:p.runDayIndex,slot_id:p.slot,horizon:p.horizon,airport_icao:p.airportIcao,early_draw_sha256:p.earlyDrawSha256,reviewed_release_sha256:p.reviewedReleaseSha256,rights_review_sha256:p.rightsSha256,provider_contract_sha256:p.providerContractSha256,from_local:p.fromLocal,to_local:p.toLocal,airport_iana_timezone:p.airportIanaTimezone,service_window_start_utc:new Date(p.from),service_window_end_utc:new Date(p.to),planned_dispatch_utc:new Date(p.start),hard_latest_dispatch_utc:new Date(p.end),prediction_cutoff_utc:new Date(p.predictionCutoffUtc),api_units_per_attempt:2,max_physical_attempts:1,last_reserved_attempt:0,provider_api_version:"1.15.4",fids_protocol_version:"v39"};
 const pool={connect:async()=>{let ro=false,wrote=false;return {release:x=>assert.equal(x,true),query:async(sql,args=[])=>{
  calls.push(sql);if(sql.startsWith("BEGIN")){ro=sql.endsWith("READ ONLY");return one({})}
  if(sql.startsWith("SET LOCAL")||sql==="ROLLBACK")return one({});
  if(sql.startsWith("SELECT current_database"))return one({db:"neondb",role:"phase5_fids_source_prod_20261107",login:"phase5_p5_source_login_20261108",ver:160016,ro:ro?"on":"off",now:new Date(T+1000),rolsuper:false,rolcreaterole:false,rolbypassrls:false,rolcreatedb:false});
  if(sql.includes("FROM clean.phase5_fids_allowed_query_v39"))return one({...q,state,github_run_id:state==="ACTIVE"?p.githubRunId:"00000"});
  if(sql.includes("SELECT clean.prearm_phase5_fids_github_query_v39")){assert.equal(ro,false);assert.deepEqual(args,[p.manifestSha256,p.physicalRequestSha256,p.githubRunId,p.earlyDrawSha256,p.rightsSha256,prearm]);attempts++;wrote=true;return one({exact_at:exact})}
  if(sql==="COMMIT"){if(wrote){state=missing?"PREPARED":"ACTIVE";if(loseAck)throw Error("lost ACK")}return one({})}
  if(sql.includes("FROM clean.phase5_fids_github_prearm_v39")){assert.equal(ro,true);return one({...q,github_run_id:p.githubRunId,prearm_sha256:prearm,prearmed_at_utc:at,exact_at:exact})}
  throw Error("unexpected SQL");
 }}}};
 const run=(overrides={})=>prearmProductionSourceOnce({binding:p,pool,assertCommissioned:async()=>true,liveAdmission:async()=>true,...overrides});
 assert.equal((await run({liveAdmission:async()=>false})).status,"HOLD_SCOPE_OR_STOP");assert.equal(calls.length,0);
 let r=await run();assert.equal(r.prearmVerified,true);assert.equal(r.commitAcknowledged,true);assert.equal(r.providerCalls,0);assert.equal(attempts,1);
 r=await run();assert.equal(r.prearmVerified,true);assert.equal(r.writeAttempted,false);assert.equal(attempts,1);
 // An already verified prearm before a future pacing target must return
 // immediately, without a reservation or sleeping in a paid worker slot.
 assert.ok(sourcePacingTargetMs(p,120,15)>T+1000);
 const wake=await runProductionSourceChild({binding:p,pool,credential:"fixture-no-provider",assertCommissioned:async()=>true,prearmAdmission:async()=>true,liveAdmission:async()=>true,recordOutcomeOnce:async()=>{throw Error("must not record")},maxResponseAndPersistSeconds:120,pacingHeadroomSeconds:15,signal:new AbortController().signal,waitForDispatch:false});
 assert.equal(wake.status,"SOURCE_PREARMED_WAITING_FOR_PACING");assert.equal(wake.prearmVerified,true);assert.equal(attempts,1);
 assert.ok(!calls.some(s=>s.includes("reserve_phase5_fids_physical_get")));
 // Lost read-only clock after positive immutable prearm is a local hold.
 let reads=0;
 const brokenClock={connect:async()=>{if(++reads===2)throw Error("clock checkout");return pool.connect()}};
 const held=await runProductionSourceChild({binding:p,pool:brokenClock,credential:"fixture-no-provider",assertCommissioned:async()=>true,prearmAdmission:async()=>true,liveAdmission:async()=>true,recordOutcomeOnce:async()=>{throw Error("must not record")},maxResponseAndPersistSeconds:120,pacingHeadroomSeconds:15,signal:new AbortController().signal,waitForDispatch:false});
 assert.equal(held.status,"SOURCE_PREFLIGHT_UNAVAILABLE");assert.equal(reads,2);assert.equal(attempts,1);
 assert.ok(!calls.some(s=>s.includes("reserve_phase5_fids_physical_get")));
 state="PREPARED";loseAck=true;r=await run();assert.equal(r.prearmVerified,true);assert.equal(r.commitAcknowledged,false);assert.equal(attempts,2);
 state="PREPARED";missing=true;r=await run();assert.equal(r.status,"PREARM_UNVERIFIED_NO_REPLAY");assert.equal(attempts,3);
});


test("W063/F003/F010 S024: source pacing preserves original slot and explicit reviewed headroom",()=>{
 const p=fixture("SOURCE",{predictionCutoffUtc:iso(T+360000)});
 const old=sourcePacingTargetMs(p,120,5),proposal=sourcePacingTargetMs(p,120,15);
 assert.ok(old>=p.start&&old<=p.end-5000);assert.ok(proposal>=p.start&&proposal<=p.end-15000);
 assert.throws(()=>sourcePacingTargetMs(p,120,undefined),/PACING_SCOPE/);
 assert.throws(()=>sourcePacingTargetMs(p,1000,5),/PACING_GEOMETRY/);
});
test("W063/F003/F048: stopped or unapproved child never starts prearm, reservation or transport",async()=>{
 const p=fixture("SOURCE",{predictionCutoffUtc:iso(T+360000),sourceCustody:{providerApiVersion:"1.15.4",fidsProtocolVersion:"v39",sourceAccessSeconds:72000,rightsNotAfterUtc:iso(T+86400000)}}),d=db(p);
 const cfg={binding:p,pool:d.pool,credential:"fixture-only",assertCommissioned:async()=>true,prearmAdmission:async()=>false,liveAdmission:async()=>false,recordOutcomeOnce:async()=>{throw Error("must not write")},maxResponseAndPersistSeconds:120,pacingHeadroomSeconds:5};
 const c=new AbortController();c.abort();
 assert.equal((await runProductionSourceChild({...cfg,signal:c.signal})).status,"SOURCE_CHILD_STOPPED");
 assert.equal((await runProductionSourceChild({...cfg,signal:new AbortController().signal})).status,"HOLD_SCOPE_OR_STOP");
 assert.equal(d.calls.length,0);assert.equal(d.commits(),0);
});

test("F003/F010/F048 S019: protected STOP and signed review expiry before irreversible reservation or dispatch",async()=>{
 const p=fixture(),expired=db(p),e=port(p,expired,{reviewNotAfterMs:T+500});assert.equal((await e.reserveOriginalOnce(p.frame.opportunityId)).status,"HOLD_SCOPE_OR_STOP");assert.equal(expired.commits(),0);
 const boundary=db(p,{expiredDuringStatement:true}),b=port(p,boundary,{reviewNotAfterMs:T+10000});assert.equal((await b.reserveOriginalOnce(p.frame.opportunityId)).status,"HOLD_SCOPE_OR_STOP");assert.equal(boundary.commits(),0);
 const later=db(p),l=port(p,later,{reviewNotAfterMs:T+10000}),c=await l.reserveOriginalOnce(p.frame.opportunityId);assert.equal(c.status,"RESERVED_COMMITTED");later.setNow(T+10000);assert.equal((await l.claimDispatchOnce(c)).status,"HOLD_SCOPE_OR_STOP");assert.equal(later.commits(),1);
 let allow=true;const d=db(p),a=port(p,d,{liveAdmission:async()=>allow});const x=await a.reserveOriginalOnce(p.frame.opportunityId);assert.equal(x.status,"RESERVED_COMMITTED");allow=false;assert.equal((await a.claimDispatchOnce(x)).status,"HOLD_SCOPE_OR_STOP");assert.equal(d.commits(),1);
});

test("F017/F048 S018: production outcome sink cannot record a synthetic response before transport",async()=>{
 const p=fixture("SOURCE",{sourceCustody:{providerApiVersion:"1.15.4",fidsProtocolVersion:"v39",sourceAccessSeconds:72000,rightsNotAfterUtc:iso(T+86400000)}}),d=db(p);
 let writes=0;
 const a=createProductionSourcePort({binding:p,pool:d.pool,credential:"fixture-no-provider",assertCommissioned:async()=>false,liveAdmission:async()=>false,recordOutcomeOnce:async()=>{writes++;throw Error("must not write")}});
 const claim={opportunityId:p.frame.opportunityId,attemptId:p.token,requestSha256:p.frame.sha256,status:"RESERVED_COMMITTED"};
 await assert.rejects(a.recordOutcomeOnce(claim,{httpStatus:204,classification:"PROVIDER_NO_CONTENT"}),/SOURCE_OUTCOME_NOT_FROM_ONE_USE_TRANSPORT/);
 assert.equal(writes,0);assert.equal(d.calls.length,0);
});


test("F003/F010/F034 W063 S019/S024: a future prearm cannot consume a ready airport's automatic dispatch slot",()=>{
 const row=(slot,state,id,start=T)=>{
  const p=fixture("SOURCE",{slot,physicalRequestSha256:sha(id),dispatchStartUtc:iso(start),dispatchEndUtc:iso(start+60000),predictionCutoffUtc:iso(start+360000)});
  return {binding:p,opportunityId:p.physicalRequestSha256,state,maxResponseAndPersistSeconds:120,reviewNotAfterMs:start+60000};
 };
 const first=row("REGIONAL","PREPARED","future late slot"),ready=row("HUB","ACTIVE","ready slot"),alreadyArmed=row("MID_A","ACTIVE","already armed future slot"),other=row("MID_B","PREPARED","future peer");
 const plan=planProductionSourceWake([first,alreadyArmed,other,ready],T+1000,15);
 assert.equal(plan.ready,1);assert.equal(plan.waiting,3);
 assert.deepEqual(plan.entries.map(x=>x.opportunityId),[ready.opportunityId,other.opportunityId,first.opportunityId]);
 assert.equal(plan.nextTargetMs,sourcePacingTargetMs(alreadyArmed.binding,120,15));
 assert.equal(plan.invalidPacing,0);
 // Recovered one-wake mode includes already ACTIVE future originals ONLY
 // for independent immutable V0080 prearm readback. This cannot issue a
 // physical GET ahead of the existing approved pacing target.
 const oneShot=planProductionSourceWake([first,alreadyArmed,other,ready],T+1000,15,true);
 assert.equal(oneShot.ready,1);
 assert.equal(oneShot.waiting,3);
 assert.equal(oneShot.entries.length,4);
 assert.equal(oneShot.entries[0].opportunityId,ready.opportunityId);
 assert.ok(oneShot.entries.some(x=>x.opportunityId===alreadyArmed.opportunityId));
 assert.equal(oneShot.nextTargetMs,plan.nextTargetMs);
 assert.throws(()=>planProductionSourceWake([first],T+1000,15,"true"),/SOURCE_WAKE_SCOPE/);
 const fresh=planProductionSourceWake([first,alreadyArmed,other,ready],T+45000,15);
 assert.equal(fresh.ready,4);assert.equal(fresh.waiting,0);
 assert.equal(fresh.nextTargetMs,null);
 const tooLate=planProductionSourceWake([{...first,reviewNotAfterMs:T+1000},ready],T+1000,15);
 assert.equal(tooLate.invalidPacing,1);assert.deepEqual(tooLate.entries,[ready]);
});

test("F003/F010 S019: signed SOURCE wake tie-break never depends on optional IDs or duplicates a physical query",()=>{
 const a=fixture("SOURCE",{slot:"HUB",physicalRequestSha256:sha("source A"),predictionCutoffUtc:iso(T+360000)});
 const b=fixture("SOURCE",{slot:"HUB",physicalRequestSha256:sha("source B"),predictionCutoffUtc:iso(T+360000)});
 const row=p=>({binding:p,state:"ACTIVE",maxResponseAndPersistSeconds:120,reviewNotAfterMs:T+60000});
 const planned=planProductionSourceWake([row(b),row(a),row(a)],T+1000,15);
 assert.equal(planned.ready,2);assert.equal(planned.invalidPacing,1);
 assert.deepEqual(planned.entries.map(x=>x.binding.physicalRequestSha256),[a.physicalRequestSha256,b.physicalRequestSha256].sort());
 assert.equal(planned.nextTargetMs,null);
 const forged=planProductionSourceWake([{...row(a),opportunityId:b.physicalRequestSha256},row(b)],T+1000,15);
 assert.equal(forged.invalidPacing,1);assert.deepEqual(forged.entries.map(x=>x.binding.physicalRequestSha256),[b.physicalRequestSha256]);
 // A repeated authenticated binding cannot consume multiple future slots.
 const waiting=planProductionSourceWake([{...row(a),state:"PREPARED"},{...row(a),state:"PREPARED"}],T-1000,15);
 assert.equal(waiting.invalidPacing,1);assert.equal(waiting.entries.length,1);
});

function detachedFixture(changes={}){
 const p=fixture("POST",changes),keys=generateKeyPairSync("ed25519");
 const route={schema:"v39.phase6.conditional-physical-post-route-projection.v1",manifestSha256:p.manifestSha256,reviewedProviderContractSha256:p.providerContractSha256,requestSha256:p.physicalRequestSha256,airportIcao:p.airportIcao,plannedSourceFromUtc:p.plannedSourceFromUtc,plannedSourceToUtc:p.plannedSourceToUtc,fromLocal:p.fromLocal,toLocal:p.toLocal,airportIanaTimezone:p.airportIanaTimezone,postDispatchEarliestUtc:p.dispatchStartUtc,postDispatchHardLatestUtc:p.dispatchEndUtc};
 const review={schema:"v39.phase6.detached-physical-post-review.v1",manifestSha256:p.manifestSha256,reviewedCodeSha:"a".repeat(40),requestSha256:p.physicalRequestSha256,conditionalPolicySha256:H("4"),reviewedSourceRightsSha256:p.rightsSha256,reviewedProviderPriceSha256:p.priceSha256,reviewedCategoryBudgetSha256:p.categoryBudgetSha256,detachedGeometryRightsReviewSha256:H("5"),independentEligibilityReviewSha256:H("6"),reviewerFingerprintSha256:sha(keys.publicKey.export({type:"spki",format:"der"})),reviewedAtUtc:iso(T-120000),sourceAccessNotAfterUtc:iso(T-60000),validUntilUtc:iso(T+120000),routeRetentionNotAfterUtc:iso(T+3600000)};
 const wireFor=r=>({review:r,signatureBase64:sign(null,detachedPostReviewPreimage(r),keys.privateKey).toString("base64")});
 const input={route,wire:wireFor(review),githubRunId:p.githubRunId};
 const trust={pins:{independentDetachedGeometryReviewApproved:true,expectedManifestSha256:p.manifestSha256,expectedReviewedCodeSha:review.reviewedCodeSha,expectedConditionalPolicySha256:review.conditionalPolicySha256,expectedSourceRightsSha256:p.rightsSha256,expectedProviderPriceSha256:p.priceSha256,expectedCategoryBudgetSha256:p.categoryBudgetSha256,expectedDetachedGeometryRightsReviewSha256:review.detachedGeometryRightsReviewSha256,expectedIndependentEligibilityReviewSha256:review.independentEligibilityReviewSha256,expectedReviewerFingerprintSha256:review.reviewerFingerprintSha256,expectedSourceAccessNotAfterUtc:review.sourceAccessNotAfterUtc,policyValidFromUtc:iso(T-180000),policyValidUntilUtc:iso(T+3600000),maximumRouteRetentionNotAfterUtc:iso(T+3600000)},reviewerPublicKeyPem:keys.publicKey.export({type:"spki",format:"pem"}),providerContractSha256:p.providerContractSha256,limits:{timeoutMs:5000,maxBodyBytes:100000,maxRows:100,maxRangeMinutes:240,rightsNotAfterUtc:iso(T+48*3600000)}};
 return {input,trust,wireFor,review};
}
test("W068 S039: detached POST review is exact, independently signed and bounded after prior SOURCE expiry",()=>{
 const {input,trust,wireFor,review}=detachedFixture(),at=iso(T+1000);
 const verified=inspectDetachedPostReview(input,trust,at);
 assert.equal(verified.originalAccessWindowClosed,true);assert.equal(verified.withinSignedDispatchWindow,true);assert.equal(verified.paidGo,false);
 assert.equal(inspectDetachedPostReview(input,trust,iso(T-1000)).withinSignedDispatchWindow,false);
 assert.throws(()=>inspectDetachedPostReview(input,trust,iso(T+60000)),/DETACHED_REVIEW_CLOCK/);
 assert.throws(()=>inspectDetachedPostReview({...input,route:{...input.route,airportIcao:"KLAX"}},trust,at),/POST_SCOPE/);
 assert.throws(()=>inspectDetachedPostReview({...input,route:{...input.route,fromLocal:"2026-12-15T00:01"}},trust,at),/FRAME_OR_GEOMETRY_DRIFT/);
 assert.throws(()=>inspectDetachedPostReview({...input,wire:{...input.wire,signatureBase64:Buffer.alloc(64).toString("base64")}},trust,at),/DETACHED_REVIEW_SIGNATURE/);
 assert.throws(()=>inspectDetachedPostReview({...input,wire:wireFor({...review,reviewedAtUtc:review.sourceAccessNotAfterUtc})},trust,at),/DETACHED_REVIEW_CLOCK/);
 assert.throws(()=>inspectDetachedPostReview({...input,wire:wireFor({...review,routeRetentionNotAfterUtc:iso(T+3600001)})},trust,at),/DETACHED_REVIEW_CLOCK/);
 // G10: a policy whose own maximum retention pin exceeds seven days past
 // review (AeroDataBox Terms Article 5.5 ordinary ceiling) is refused, even
 // though it would otherwise satisfy every other existing clock relation.
 const overLongMaximum=iso(review.reviewedAtUtc?Date.parse(review.reviewedAtUtc)+604800001:0);
 assert.throws(()=>inspectDetachedPostReview(input,{...trust,pins:{...trust.pins,maximumRouteRetentionNotAfterUtc:overLongMaximum}},at),/DETACHED_REVIEW_CLOCK/);
 // Exactly at the seven-day mark (reviewed + 604800000ms) remains accepted.
 const atSevenDays=iso(Date.parse(review.reviewedAtUtc)+604800000);
 assert.doesNotThrow(()=>inspectDetachedPostReview(input,{...trust,pins:{...trust.pins,maximumRouteRetentionNotAfterUtc:atSevenDays}},at));
 assert.throws(()=>inspectDetachedPostReview(input,{...trust,pins:{...trust.pins,expectedIndependentEligibilityReviewSha256:H("7")}},at),/DETACHED_REVIEW_PIN/);
 assert.throws(()=>inspectDetachedPostReview(input,{...trust,limits:{...trust.limits,rightsNotAfterUtc:iso(T+23*3600000)}},at),/DETACHED_NEW_ORIGINAL_RIGHTS/);
 assert.throws(()=>inspectDetachedPostReview(input,{...trust,pins:{...trust.pins,independentDetachedGeometryReviewApproved:false}},at),/DETACHED_REVIEW_SCOPE/);
});
test("W068 S039: detached POST denies uncommissioned or stopped work before DB access",async()=>{
 const {input,trust}=detachedFixture();let connections=0;
 const pool=()=>({connect:async()=>{connections++;throw Error("must not access DB")}});
 const runtime={input,trust,reviewPool:pool(),reservePool:pool(),sourcePool:pool(),credential:"fixture-no-provider",assertCommissioned:async()=>false,liveAdmission:async()=>true,recordOutcomeOnce:async()=>{throw Error("must not record")},signal:new AbortController().signal};
 assert.equal((await runProductionDetachedPostChild(runtime)).status,"HOLD_SCOPE_OR_STOP");
 assert.equal((await runProductionDetachedPostChild({...runtime,assertCommissioned:async()=>true,liveAdmission:async()=>false})).status,"HOLD_SCOPE_OR_STOP");
 const stop=new AbortController();stop.abort();
 assert.equal((await runProductionDetachedPostChild({...runtime,signal:stop.signal})).status,"HOLD_SCOPE_OR_STOP");
 assert.equal(connections,0);
});


test("F042 F048 W075 S019 S039: signed POST expires between selection and child clock, no review/reservation write",async()=>{
 const {input,trust}=detachedFixture(),clock=db(fixture());clock.setNow(T+60000);
 let forbidden=0;
 const never=()=>({connect:async()=>{forbidden++;throw Error("write role must not connect")}});
 const runtime={input,trust,reviewPool:never(),reservePool:never(),sourcePool:clock.pool,credential:"fixture-no-provider",assertCommissioned:async()=>true,liveAdmission:async()=>true,recordOutcomeOnce:async()=>{throw Error("no outcome")},signal:new AbortController().signal};
 assert.equal((await runProductionDetachedPostChild(runtime)).status,"OUTSIDE_ORIGINAL_WINDOW");
 assert.equal(clock.commits(),0);assert.equal(forbidden,0);
 assert.ok(clock.calls.every(x=>!x.sql.startsWith("BEGIN")||x.sql.endsWith("READ ONLY")));
 await assert.rejects(()=>runProductionDetachedPostChild({...runtime,input:{...input,wire:{...input.wire,signatureBase64:Buffer.alloc(64).toString("base64")}}}),/DETACHED_REVIEW_SIGNATURE/);
 assert.equal(forbidden,0);
});

test("F042 F048 S019 S039: transient child read-only preflight failure does not fence signed POST or stop peer scans",async()=>{
 const {input,trust}=detachedFixture(),clock=db(fixture());let reads=0,forbidden=0;
 const sourcePool={connect:async()=>{if(++reads%2===0)throw Error("transient child checkout");return clock.pool.connect()}};
 const never=()=>({connect:async()=>{forbidden++;throw Error("no mutation")}});
 const lane=createProductionDetachedPostLane({sourcePool,reviewPool:never(),reservePool:never(),credential:"fixture-no-provider",assertCommissioned:async()=>true,liveAdmission:async()=>true,recordOutcomeOnce:async()=>{throw Error("no outcome")},signal:new AbortController().signal,intervalMs:100,limit:1,parallelism:1,githubRunId:input.githubRunId,readReviewedRoutes:async()=>[{input,trust}]});
 for(let i=0;i<2;i++){
  const out=await lane.tick();
  assert.equal(out.status,"POST_ACQUISITION_TICK_COMPLETE");
  assert.deepEqual(out.outcomes,{POST_CHILD_PREFLIGHT_UNAVAILABLE:1});assert.equal(out.locallyHeld,0);assert.equal(out.captured,0);
 }
 assert.equal(reads,4);assert.equal(forbidden,0);assert.equal(clock.commits(),0);
});


test("F003 F048 S019: read-only SOURCE prearm and reservation admission exceptions do not imply an attempted mutation",async()=>{
 const p=fixture("SOURCE",{sourceCustody:{providerApiVersion:"1.15.4",fidsProtocolVersion:"v39",sourceAccessSeconds:72000,rightsNotAfterUtc:iso(T+86400000)}}),d=db(p);
 const unavailable=async()=>{throw Error("fixture control plane unavailable")};
 const base={binding:p,pool:d.pool,assertCommissioned:async()=>true,liveAdmission:async()=>true};
 assert.equal((await prearmProductionSourceOnce({...base,assertCommissioned:unavailable})).status,"SOURCE_PREFLIGHT_UNAVAILABLE");
 assert.equal((await prearmProductionSourceOnce({...base,pool:{connect:unavailable}})).status,"SOURCE_PREFLIGHT_UNAVAILABLE");
 assert.equal(d.calls.length,0);
 for(const kind of ["SOURCE","POST"]){
  const binding=fixture(kind),state=db(binding);
  for(const checks of [{custodyReady:unavailable},{liveAdmission:unavailable}]){
   const a=port(binding,state,checks),claim=await a.reserveOriginalOnce(binding.physicalRequestSha256);
   assert.equal(claim.status,"RESERVATION_PREFLIGHT_UNAVAILABLE");
   assert.equal((await a.reserveOriginalOnce(binding.physicalRequestSha256)).status,"HOLD_NO_REPLAY");
   assert.equal(state.commits(),0);assert.equal(state.calls.length,0);
  }
 }
});


test("F042 F048 S019 S039: optional detached POST draft commissioning exception never reaches a restricted checkout",async()=>{
 const {input,trust}=detachedFixture();let connections=0;
 const pool={connect:async()=>{connections++;throw Error("fixture no DB allowed")}};
 const signal=new AbortController().signal;
 const result=await reconcileProductionDetachedPostCapture({input,trust,sourcePool:pool,draftMembers:[{packetId:"12345678-1234-4234-9234-123456789abc"}],assertCommissioned:async()=>{throw Error("temporary optional review outage")},signal});
 assert.deepEqual(result,{status:"DETACHED_POST_DRAFT_HOLD",drafted:0,providerCalls:0,databaseWrites:0,associationVerified:false,labelQualified:false,physicalGateOutVerified:false});
 assert.equal(connections,0);
});

test("F042/F048/S039: no-replay child cannot disappear behind a later empty acquisition wake",()=>{
 // The original three statuses were covered. The previously omitted
 // physical transport, persistence and outcome-ACK failures are equally
 // irreversible and must hold the paid lane for reconciliation.
 for(const status of [
  "RESERVATION_UNKNOWN_NO_REPLAY","POST_REVIEW_COMMIT_UNKNOWN_NO_REPLAY",
  "POST_EXECUTION_UNKNOWN_NO_REPLAY","REQUEST_UNCERTAIN_NO_REPLAY",
  "OUTCOME_ACK_UNKNOWN_NO_REPLAY","POST_CAPTURE_UNKNOWN_NO_REPLAY",
  "POST_ORIGINAL_READBACK_UNKNOWN_NO_REPLAY","MALFORMED_ORIGINAL_NO_REPLAY",
  "DETACHED_RESTART_READBACK_UNAVAILABLE_NO_REPLAY",
  "DETACHED_RESTART_CAPTURE_UNAVAILABLE_NO_REPLAY"
 ])assert.equal(detachedPostOutcomeNeedsReconciliation(status),true,status);
 for(const known of [
  "DETACHED_RESTART_HTTP_RECEIPT_VERIFIED_NO_REPLAY",
  "POST_CHILD_PREFLIGHT_UNAVAILABLE","HOLD_SCOPE_OR_STOP",
  "DETACHED_POST_ORIGINAL_VERIFIED_SETTLEMENT_REQUIRED",
  "PROVIDER_NO_CONTENT","NO_DUE_WORK"
 ])assert.equal(detachedPostOutcomeNeedsReconciliation(known),false,known);
});

test("F048: reservation transaction discards sessions without repeating an uncertain terminal command",async()=>{
 for(const kind of ["SOURCE","POST"]){
  const p=fixture(kind),unknown=db(p,{lostAck:true}),a=port(p,unknown);
  await assert.rejects(a.reserveOriginalOnce(p.frame.opportunityId),/RESERVATION_UNKNOWN_NO_REPLAY/);
  assert.equal(unknown.calls.filter(x=>x.sql==="COMMIT").length,1);
  assert.equal(unknown.calls.filter(x=>x.sql==="ROLLBACK").length,0);
  assert.equal(unknown.commits(),1);
  assert.equal((await a.reserveOriginalOnce(p.frame.opportunityId)).status,"HOLD_NO_REPLAY");
  const lostBegin=db(p,{lostBegin:true});
  await assert.rejects(port(p,lostBegin).reserveOriginalOnce(p.frame.opportunityId),/RESERVATION_UNKNOWN_NO_REPLAY/);
  assert.equal(lostBegin.calls.filter(x=>x.sql==="ROLLBACK").length,1);
  assert.equal(lostBegin.calls.filter(x=>x.sql.includes("reserve_phase5_")).length,0);
 }
 const p=fixture(),f=db(p,{lostRollback:true}),a=port(p,f);
 await assert.rejects(a.reserveOriginalOnce(p.frame.opportunityId),/lost ROLLBACK acknowledgement/);
 assert.equal(f.calls.filter(x=>x.sql==="ROLLBACK").length,1);
 assert.equal(f.commits(),1);
 assert.equal((await a.reserveOriginalOnce(p.frame.opportunityId)).status,"HOLD_NO_REPLAY");
});

test("F042/S006/S019/S039: identical signed physical POST routes coalesce before child or source GET",async()=>{
 const {input,trust}=detachedFixture(),clock=db(fixture());
 let reads=0,mutations=0;
 const sourcePool={connect:async()=>{reads++;if(reads===2)throw Error("read-only child unavailable");return clock.pool.connect()}};
 const noWrite=()=>({connect:async()=>{mutations++;throw Error("no provider reservation")}});
 const lane=createProductionDetachedPostLane({sourcePool,reviewPool:noWrite(),reservePool:noWrite(),
  credential:"fixture-no-provider",assertCommissioned:async()=>true,liveAdmission:async()=>true,
  recordOutcomeOnce:async()=>{mutations++;throw Error("must not write")},
  signal:new AbortController().signal,intervalMs:100,limit:3,parallelism:2,githubRunId:input.githubRunId,
  readReviewedRoutes:async()=>[{input,trust},{input:structuredClone(input),trust:structuredClone(trust)}]});
 const r=await lane.tick();
 assert.equal(r.selected,2);assert.equal(r.processed,1);assert.equal(r.duplicate,1);
 assert.equal(r.rejected,0);assert.equal(r.conflicts,0);
 assert.deepEqual(r.outcomes,{POST_CHILD_PREFLIGHT_UNAVAILABLE:1});
 assert.equal(reads,2);assert.equal(mutations,0);
});
test("F042/S006/S019/S039: read-only POST recovery deduplicates exact signed approval",async()=>{
 const {input,trust}=detachedFixture(),clock=db(fixture());
 let reads=0;
 const sourcePool={connect:async()=>{reads++;if(reads===2)throw Error("no readback");return clock.pool.connect()}};
 const lane=createProductionDetachedPostRecoveryLane({sourcePool,signal:new AbortController().signal,
  intervalMs:100,limit:3,assertCommissioned:async()=>true,
  readReviewedRoutes:async()=>[{input,trust},{input:structuredClone(input),trust:structuredClone(trust)}]});
 const r=await lane.tick();
 assert.equal(r.selected,2);assert.equal(r.processed,1);assert.equal(r.duplicate,1);
 assert.equal(r.rejected,0);assert.equal(r.providerCalls,0);assert.equal(r.databaseWrites,0);
 assert.equal(reads,2);
});

test("F042/W068/S019: future signed POST recovery is not fake completion and receives a precise next-wake hint",async()=>{
 const {input,trust}=detachedFixture({dispatchStartUtc:iso(T+5000)});
 const clock=db(fixture("SOURCE"));
 let reads=0,mutations=0;
 const lane=createProductionDetachedPostRecoveryLane({
  sourcePool:{connect:async()=>{reads++;return clock.pool.connect()}},
  readReviewedRoutes:async()=>[{input,trust}],
  assertCommissioned:async()=>true,signal:new AbortController().signal,
  intervalMs:60000,limit:2
 });
 const r=await lane.tick();
 assert.equal(r.status,"POST_RECOVERY_AWAITING_DUE");
 assert.equal(r.pending,1);assert.equal(r.processed,0);
 assert.equal(r.nextWakeMs,4000);assert.equal(reads,1);
 assert.equal(r.providerCalls,0);assert.equal(r.databaseWrites,0);
 assert.equal(mutations,0);
});

test("F042/F048/S039: absent durable POST reservation remains readback hold inside its original window",async()=>{
 const {input,trust}=detachedFixture(),d=db(fixture("SOURCE"));
 let proofReads=0,providerWrites=0;
 const sourcePool={connect:async()=>{
  const c=await d.pool.connect();
  return {release:x=>c.release(x),query:async(sql,args)=>{
   if(sql.includes("clean.read_phase5_detached_reservation_proof_v39")){
    proofReads++;return one({reserved_at:null});
   }
   if(sql==="SELECT clock_timestamp() AS now")return one({now:new Date(T+1000)});
   return c.query(sql,args);
  }};
 }};
 const lane=createProductionDetachedPostRecoveryLane({sourcePool,
  readReviewedRoutes:async()=>[{input,trust}],
  assertCommissioned:async()=>true,signal:new AbortController().signal,
  intervalMs:60000,limit:2});
 const result=await lane.tick();
 assert.equal(result.status,"POST_RECOVERY_PARTIAL_READBACK");
 assert.equal(result.pendingReadback,1);assert.equal(result.unverified,1);
 assert.equal(result.providerCalls,0);assert.equal(result.databaseWrites,0);
 assert.equal(proofReads,1);assert.equal(providerWrites,0);
 assert.deepEqual(result.outcomes,{DETACHED_RESTART_RESERVATION_UNVERIFIED_NO_REPLAY:1});
});

test("F042/F048 I284/T281: protected POST recovery carries owner admission through original readback",async()=>{
 const {input,trust}=detachedFixture();
 for(const mode of ["abort","revoke","throw"]){
  const c=new AbortController(),d=db(fixture("SOURCE"));let allowed=true,proofReads=0,checkouts=0;
  const sourcePool={connect:async()=>{
   checkouts++;
   const q=await d.pool.connect();
   return {release:x=>q.release(x),query:async(sql,args)=>{
    if(sql.includes("clean.read_phase5_detached_reservation_proof_v39")){
     proofReads++;allowed=false;
     if(mode==="abort")c.abort();
     return one({reserved_at:new Date(T+1000)});
    }
    if(sql==="SELECT clock_timestamp() AS now")return one({now:new Date(T+1000)});
    return q.query(sql,args);
   }};
  }};
  const lane=createProductionDetachedPostRecoveryLane({sourcePool,signal:c.signal,
   intervalMs:100,limit:2,readReviewedRoutes:async()=>[{input,trust}],
   assertCommissioned:async()=>{if(!allowed&&mode==="throw")throw Error("owner unavailable");return allowed}});
  const r=await lane.tick();
  assert.equal(proofReads,1);assert.equal(checkouts,2,"no new original or HTTP receipt read after revocation");
  assert.equal(r.recoveredCaptures,0);assert.equal(r.verifiedHttpReceipts,0);
  assert.equal(r.providerCalls,0);assert.equal(r.databaseWrites,0);
  assert.equal(r.unverified,1);assert.equal(r.outcomes.DETACHED_RESTART_ADMISSION_HELD_NO_REPLAY,1);
  assert.equal(r.status,mode==="abort"?"COLLECTION_STOPPED":"POST_RECOVERY_PARTIAL_READBACK");
 }
 const stopped=new AbortController();stopped.abort();let opens=0;
 const sourcePool={connect:async()=>{opens++;throw Error("unexpected checkout")}};
 const r=await reconcileProductionDetachedPostCapture({input,trust,sourcePool,signal:stopped.signal,assertCommissioned:async()=>true});
 assert.equal(r.status,"DETACHED_RESTART_ADMISSION_HELD_NO_REPLAY");
 assert.equal(opens,0);assert.equal(r.originalVerified,false);
 await assert.rejects(reconcileProductionDetachedPostCapture({input,trust,sourcePool,signal:stopped.signal}),/DETACHED_RESTART_ADMISSION_SCOPE/);
 assert.equal(opens,0);
});

test("F042/F048 I285/T282: POST recovery prioritizes signed custody deadline and accounts for stopped due peers",async()=>{
 const later=detachedFixture(),urgent=detachedFixture({dispatchStartUtc:iso(T-1000)});
 urgent.input.wire=urgent.wireFor({...urgent.review,validUntilUtc:iso(T+70000)});
 const future=detachedFixture({dispatchStartUtc:iso(T+5000)});
 const rows=[later,urgent,future].map(({input,trust})=>({input,trust}));
 for(const stopEarly of [false,true]){
  const d=db(fixture("SOURCE")),stop=new AbortController(),seen=[];
  const sourcePool={connect:async()=>{
   const c=await d.pool.connect();
   return {release:x=>c.release(x),query:async(sql,args)=>{
    if(sql.includes("clean.read_phase5_detached_reservation_proof_v39")){
     seen.push(args[1]);if(stopEarly)stop.abort();
     return one({reserved_at:null});
    }
    if(sql==="SELECT clock_timestamp() AS now")return one({now:new Date(T+1000)});
    return c.query(sql,args);
   }};
  }};
  const lane=createProductionDetachedPostRecoveryLane({sourcePool,signal:stop.signal,
   intervalMs:60000,limit:3,assertCommissioned:async()=>true,readReviewedRoutes:async()=>rows});
  const r=await lane.tick();
  assert.deepEqual(seen,stopEarly?[urgent.input.route.requestSha256]:[urgent.input.route.requestSha256,later.input.route.requestSha256]);
  assert.equal(r.selected,3);assert.equal(r.processed,stopEarly?1:2);
  assert.equal(r.unverified,2);assert.equal(r.pendingReadback,stopEarly?1:2);
  assert.equal(r.pending,stopEarly?2:3);assert.equal(r.nextWakeMs,4000);
  assert.equal(r.status,stopEarly?"COLLECTION_STOPPED":"POST_RECOVERY_PARTIAL_READBACK");
  assert.equal(r.providerCalls,0);assert.equal(r.databaseWrites,0);
 }
});

test("F042/F048/S019: POST acquisition isolates a malformed archive slot without issuing a provider GET",async()=>{
 const {input,trust}=detachedFixture(),clock=db(fixture());
 let arrayGetters=0,iterators=0,childCheckouts=0,mutation=0;
 const rows=[null,{input,trust}];
 Object.defineProperty(rows,"0",{enumerable:true,configurable:true,
  get(){arrayGetters++;throw Error("forbidden array accessor")}});
 Object.defineProperty(rows,Symbol.iterator,{configurable:true,
  get(){iterators++;throw Error("forbidden iterator")}});
 const sourcePool={connect:async()=>{
  childCheckouts++;
  if(childCheckouts===2)throw Error("read-only child clock unavailable");
  return clock.pool.connect();
 }};
 const noWrite={connect:async()=>{mutation++;throw Error("no write authorized")}};
 const lane=createProductionDetachedPostLane({sourcePool,reviewPool:noWrite,
  reservePool:{connect:async()=>{mutation++;throw Error("no reservation authorized")}},
  credential:"offline-only",assertCommissioned:async()=>true,
  liveAdmission:async()=>true,recordOutcomeOnce:async()=>{mutation++;throw Error("no outcome")},
  signal:new AbortController().signal,intervalMs:100,limit:3,parallelism:1,
  githubRunId:input.githubRunId,readReviewedRoutes:async()=>rows});
 const out=await lane.tick();
 assert.equal(out.selected,2);
 assert.equal(out.rejected,1);
 assert.equal(out.processed,1,"valid signed peer still reaches one bounded child preflight");
 assert.equal(out.status,"POST_ACQUISITION_PARTIAL_RECONCILIATION_REQUIRED");
 assert.equal(arrayGetters,0);assert.equal(iterators,0);
 assert.equal(mutation,0);assert.equal(childCheckouts,2);
});
test("F042/F048/S039: read-only POST recovery preserves healthy signed peers despite a hostile nested route",async()=>{
 const {input,trust}=detachedFixture(),clock=db(fixture("SOURCE"));
 let forbiddenGetter=0,reads=0,mutations=0;
 const hostile={input:{route:{},wire:{}},trust:{}};
 Object.defineProperty(hostile.input.route,"postDispatchEarliestUtc",{
  enumerable:true,get(){forbiddenGetter++;throw Error("no GET")}});
 const rows=[hostile,{input,trust}];
 const sourcePool={connect:async()=>{
  reads++;
  if(reads===2)throw Error("scoped readback unavailable");
  return clock.pool.connect();
 }};
 const lane=createProductionDetachedPostRecoveryLane({sourcePool,
  readReviewedRoutes:async()=>rows,assertCommissioned:async()=>true,
  signal:new AbortController().signal,intervalMs:100,limit:3});
 const out=await lane.tick();
 assert.equal(out.selected,2);
 assert.equal(out.rejected,1,"invalid nested route is one scoped rejected peer");
 assert.equal(out.processed,1,"healthy signed route still receives one readback");
 assert.equal(out.status,"POST_RECOVERY_PARTIAL_READBACK");
 assert.equal(forbiddenGetter,0);
 assert.equal(reads,2);
 assert.equal(out.providerCalls,0);assert.equal(out.databaseWrites,0);
 assert.equal(mutations,0);
});

test("F042/F048 I276/T273: signed POST route archive missingness cannot become empty acquisition/recovery",async()=>{
 let getterReads=0;
 const bad=[];
 Object.defineProperty(bad,"unverifiedRoutes",{enumerable:false,get(){
  getterReads++;throw Error("untrusted route telemetry accessor");
 }});
 assert.equal(snapshotReviewedPostRouteRows(bad,2),null);
 assert.equal(getterReads,0,"never invoke an untrusted metadata accessor");
 const excessive=[];Object.defineProperty(excessive,"unverifiedRoutes",{value:3});
 assert.equal(snapshotReviewedPostRouteRows(excessive,2),null);
 for(const mode of ["POST","POST_RECOVERY"]){
  const rows=[];Object.defineProperty(rows,"unverifiedRoutes",{value:1,enumerable:false});
  const snapshot=snapshotReviewedPostRouteRows(rows,2);
  assert.equal(snapshot.selected,1);
  assert.equal(snapshot.unverifiedRoutes,1);
  assert.equal(snapshot.rejected,0);
  let archiveReads=0,paidOrWriterCalls=0;
  const clock=db(fixture("SOURCE"));
  // The protected acquisition lane requires independently scoped review
  // and reserve role pools even if the test expects zero role operations.
  const forbidden=()=>({connect:async()=>{
   paidOrWriterCalls++;throw Error("missing archive is no provider admission")
  }});
  const config={sourcePool:clock.pool,signal:new AbortController().signal,
   assertCommissioned:async()=>true,intervalMs:100,limit:2,
   readReviewedRoutes:async()=>{archiveReads++;return rows}};
  const lane=mode==="POST"?createProductionDetachedPostLane({...config,
   reviewPool:forbidden(),reservePool:forbidden(),credential:"offline-no-provider",
   githubRunId:"123456",parallelism:1,liveAdmission:async()=>false,
   recordOutcomeOnce:async()=>{paidOrWriterCalls++;throw Error("no receipt write")},
   requestImpl:async()=>{paidOrWriterCalls++;throw Error("no GET")}
  }):createProductionDetachedPostRecoveryLane(config);
  const result=await lane.tick();
  assert.equal(result.status,mode==="POST"?
   "POST_ACQUISITION_PARTIAL_RECONCILIATION_REQUIRED":"POST_RECOVERY_PARTIAL_READBACK");
  assert.equal(result.selected,1);
  assert.equal(result.unverified,1);
  assert.equal(result.processed,0);
  assert.equal(archiveReads,1);
  assert.equal(paidOrWriterCalls,0);
 }
});

test("F042/F048 I276/T273: authenticated signed POST whose dispatch window closed remains expired without a paid call",async()=>{
 const {input,trust}=detachedFixture();
 const clock=db(fixture("SOURCE"));clock.setNow(T+60000);
 let archiveReads=0,paid=0;
 const role=()=>({connect:async()=>{paid++;throw Error("closed dispatch is no mutation")}});
 const lane=createProductionDetachedPostLane({
  sourcePool:clock.pool,reviewPool:role(),reservePool:role(),
  credential:"offline-no-provider",assertCommissioned:async()=>true,
  liveAdmission:async()=>{paid++;throw Error("expired route cannot admit paid GET")},
  recordOutcomeOnce:async()=>{paid++;throw Error("expired route cannot write outcome")},
  requestImpl:async()=>{paid++;throw Error("expired route cannot request provider")},
  signal:new AbortController().signal,intervalMs:100,limit:2,parallelism:1,
  githubRunId:input.githubRunId,
  readReviewedRoutes:async()=>{archiveReads++;return [{input,trust}]}
 });
 const r=await lane.tick();
 assert.equal(r.selected,1);
 assert.equal(r.expired,1);
 assert.equal(r.processed,0);
 assert.equal(r.captured,0);
 assert.equal(r.unverified,0);
 assert.equal(r.status,"POST_ACQUISITION_TICK_COMPLETE");
 assert.equal(archiveReads,1);
 assert.equal(paid,0);
 assert.equal(clock.commits(),0);
});

test("Pinned production binding decodes the authenticated bytes without caller methods",()=>{
 const hostile=b=>{b.toString=()=>{throw Error("CALLER_DECODE")};b.valueOf=()=>{throw Error("CALLER_COPY")}};
 assert.deepEqual(fixture("SOURCE",{},hostile),fixture());
 assert.deepEqual(fixture("POST",{},hostile),fixture("POST"));
});

test("I404/T401: future signed POST acquisition remains not-due with zero provider requests",async()=>{
 const {input,trust}=detachedFixture({dispatchStartUtc:iso(T+5000)});
 const clock=db(fixture("SOURCE"));let paid=0,reads=0;
 const rejectPaid={connect:async()=>{paid++;throw Error("future POST not paid")}};
 const lane=createProductionDetachedPostLane({sourcePool:{connect:async()=>{reads++;return clock.pool.connect()}},
  reviewPool:rejectPaid,reservePool:{connect:rejectPaid.connect},credential:"offline-only",
  assertCommissioned:async()=>true,liveAdmission:async()=>{paid++;throw Error("not due")},
  recordOutcomeOnce:async()=>{paid++;throw Error("not due")},
  signal:new AbortController().signal,intervalMs:60000,limit:2,parallelism:1,
  githubRunId:input.githubRunId,readReviewedRoutes:async()=>[{input,trust}]});
 const receipt=await lane.tick();
 assert.equal(receipt.status,"POST_ACQUISITION_AWAITING_DUE");
 assert.equal(receipt.selected,1);assert.equal(receipt.processed,0);
 assert.equal(receipt.pending,1);assert.equal(receipt.nextWakeMs,4000);
 assert.equal(receipt.http200Observed,0);assert.equal(receipt.captured,0);
 assert.equal(paid,0);assert.equal(reads,1);
});
