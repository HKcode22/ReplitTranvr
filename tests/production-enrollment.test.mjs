import {test} from "node:test";
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {executeProductionEnrollmentBatch,enrollmentFunctionPins,readProductionEnrollmentPacket,createProductionEnrollmentTick} from "../server/collection/production.mjs";
const H=x=>x.repeat(64),hash=x=>createHash("sha256").update(x).digest("hex"),T=Date.parse("2026-12-15T06:00:00.000Z"),iso=x=>new Date(x).toISOString();
const scope={manifestSha256:H("a"),rightsSha256:H("b"),approvedCodeSha:"c".repeat(40),conditionalPreScope:{protocolSha256:H("d"),standaloneApproval:{protocolSha256:H("e"),firstRunDayIndex:1,effectiveUtc:iso(T-86400000),validUntilUtc:iso(T+86400000)}},independentlyApprovedStandaloneProtocolSha256:H("f")};
function entry(id="1",mode="standalone",conditional=true,changes={}){
 const flightInstanceId=(conditional?"leg:g5a:":"leg:p5v1:")+H(id),horizon=mode==="t24"?"T-24h":"T-6h",selectedTNativeUtc=iso(T+(mode==="t24"?86400000:21600000)+60000);
 const p={manifestSha256:scope.manifestSha256,expectedReviewedSourceRightsSha256:scope.rightsSha256,queryDigestSha256:H("7"),expectedSourceResponseSha256:H("8"),independentlyReviewedNativeTEvidenceSha256:H("9"),expectedSourcePopulationQueryId:"12345678-1234-4234-9234-123456789012",flightInstanceId,horizon,selectedTNativeUtc,maxPopulationStalenessSeconds:600,runDayIndex:18,identityEvidenceTier:conditional?"CONDITIONAL_QUERY_FILTERED_SERVICE":"PROVIDER_NATIVE_OPERATING_LEG",...(conditional?{reviewedProtocolAmendmentSha256:H("d")}:{})};
 if(mode==="standalone")p.reviewedStandaloneLaterNoT24={schema:"v39.phase5.standalone-later-asof-no-t24.v1",reviewedProtocolSha256:conditional?H("e"):H("f"),reviewedOriginalResponseSha256:p.expectedSourceResponseSha256,reviewedNativeTSemanticsSha256:p.independentlyReviewedNativeTEvidenceSha256,missingT24Class:"HONEST_T24_UNOBSERVED_NOT_BACKFILLED",independentLaterAsOfAndMissingnessReviewAttested:true};
 if(mode==="witnessed"){const cut=Date.parse(selectedTNativeUtc)-86400000;const w={schema:"v39.phase5.stage24.externally-reviewed-stage17-receipt.v1",snapshotId:"42",flightInstanceId,selectedTNativeUtc,frozenT24CutoffUtc:iso(cut),expectedSelectedTVersion:"v1",t24OriginalFidsSha256:H("1"),t24SourceQueryDigestSha256:H("2"),t24FrameSha256:H("3"),t24ConfigSha256:H("4"),witnessDbObservedAtUtc:iso(cut-2000),stage17PostCommitReadbackAtUtc:iso(cut-1000)};w.receiptSha256=hash(Object.values(w).join("|"));p.reviewedT24WitnessReceipt=w;}
 const schema=conditional?({t24:"v39.phase5.github-conditional-t24-pre-witness-reviewed.v1",standalone:"v39.phase5.github-conditional-standalone-later-pre-asof-reviewed.v1",witnessed:"v39.phase5.github-conditional-witnessed-later-pre-reviewed.v1"}[mode]):({t24:"v39.phase5.github-native-t24-pre-witness-reviewed.v1",standalone:"v39.phase5.github-standalone-later-pre-asof-reviewed.v2",witnessed:"v39.phase5.github-witnessed-later-pre-reviewed.v1"}[mode]);
 const bytes=Buffer.from(JSON.stringify({schema,reviewedCodeSha:scope.approvedCodeSha,...(conditional?{reviewedConditionalProtocolSha256:H("d")}:{ }),...(mode==="t24"?{witnessReview:{fixture:true}}:{}),prePermit:{...p,...changes}}));return {bytes,packetSha256:hash(bytes)};
}
function db({fault=false,badPin=false}={}){
 const calls=[],ledger=new Map();const one=x=>({rowCount:1,rows:[x]});
 const pool={connect:async()=>({release:x=>assert.equal(x,true),query:async(sql,args=[])=>{
  if(sql.startsWith("SELECT current_database"))return one({db:"neondb",role:"phase5_fids_prepare_prod_20261107",login:"phase5_p30_prepare_login_20261107",ver:160016,ro:"off",replica:false,rolsuper:false,rolcreaterole:false,rolcreatedb:false,rolbypassrls:false,rolinherit:false,rolreplication:false});
  if(sql.startsWith("SELECT x.sig")){const rows=Object.entries(enrollmentFunctionPins).map(([sig,body_sha256])=>({sig,body_sha256:badPin?H("0"):body_sha256,prosecdef:true,proconfig:["search_path=pg_catalog, pg_temp"],owner:"phase5_cd_source_registration_owner_v39",allowed:true,source_allowed:false,public_allowed:false}));return {rowCount:rows.length,rows};}
  if(sql.startsWith("SELECT has_table_privilege"))return one({task_insert:false,task_update:false,raw_read:false,member_read:false});
  if(sql.includes("enrollment_clock")){calls.push(args);if(T+2000>=Date.parse(args.at(-1)))return one({now:new Date(T),registration:null});const key=args[2]+"|"+args[3];if(args[2].endsWith(H("5")))throw Object.assign(Error("P5_CD_V0091_SOURCE_MEMBER_NOT_NATIVE_OPERATING_LEG"),{code:"P0001"});if(ledger.has(key))return one({now:new Date(T),registration:[{task_id:ledger.get(key),newly_registered:false}]});const id=String(ledger.size+1);ledger.set(key,id);if(fault)throw Error("lost ack");return one({now:new Date(T),registration:[{task_id:id,newly_registered:true}]});}
  throw Error("unexpected SQL");
 }})};return {pool,calls,ledger};
}
const run=(d,entries,extra={})=>executeProductionEnrollmentBatch({pool:d.pool,entries,scope,authenticatePacket:async()=>true,assertCommissioned:async()=>true,limit:20,...extra});
test("F026 F030 W064 W066: exact existing standalone, witnessed and T24 routing, isolated member refusal and durable ensure",async()=>{
 const d=db(),items=[entry("1"),entry("2","witnessed"),entry("3","t24",false),entry("5"),entry("1")];
 const r=await run(d,items);assert.equal(r.newlyRegistered,3);assert.equal(r.memberHeld,1);assert.equal(r.duplicate,1);assert.equal(r.scientificPreVerified,false);
 assert.ok(d.calls.some(a=>a.length===13&&a[2].endsWith(H("2"))));assert.ok(d.calls.some(a=>a.length===12&&a[2].endsWith(H("1"))));
 const again=await run(d,items);assert.equal(again.alreadyRegistered,3);assert.equal(again.newlyRegistered,0);assert.equal(d.ledger.size,3);
});
test("F026 S012 S019: exact signed scope, no inferred standalone authority, conflicting member held locally",async()=>{
 const d=db(),items=[entry("1"),entry("1","standalone",true,{maxPopulationStalenessSeconds:601}),entry("2")];
 const r=await run(d,items);assert.equal(r.conflictingMembers,1);assert.equal(r.newlyRegistered,1);
 const a=await run(d,[entry("3")],{authenticatePacket:async()=>false});assert.equal(a.status,"ENROLLMENT_SIGNED_ROSTER_REJECTED");assert.equal(a.rejected,1);assert.equal(d.calls.length,1);
 const invalid=structuredClone(scope);invalid.conditionalPreScope.standaloneApproval=null;await assert.rejects(readProductionEnrollmentPacket(entry("3"),invalid,async()=>true));
 const bad=db({badPin:true});assert.equal((await run(bad,[entry("3")])).status,"ENROLLMENT_CONTRACT_UNVERIFIED");assert.equal(bad.calls.length,0);
});
test("F048: unknown registration acknowledgement is not success and same authenticated ENSURE reconciles",async()=>{
 const d=db({fault:true}),items=[entry("1"),entry("2")],r=await run(d,items);assert.equal(r.uncertain,1);assert.equal(r.newlyRegistered,0);assert.equal(r.deferred,1);
 const attempted=items.find(e=>JSON.parse(e.bytes.toString("utf8")).prePermit.flightInstanceId===d.calls[0][2]);assert.ok(attempted);
 const again=await run(d,[attempted]);assert.equal(again.alreadyRegistered,1);assert.equal(d.ledger.size,1);
});


test("F026 F048 W064 W066 S019: fresh automatic PREPARE wakes reconcile exact unknown registration without starving peers",async()=>{
 const d=db({fault:true}),items=[entry("1"),entry("2"),entry("3")];let reads=0;const signal=new AbortController().signal;
 const tick=createProductionEnrollmentTick({pool:d.pool,scope,limit:4,signal,authenticatePacket:async()=>true,assertCommissioned:async()=>true,readReviewedEntries:async()=>{reads++;return items}});
 const a=await tick();assert.equal(a.uncertain,1);assert.equal(a.newlyRegistered,0);assert.equal(a.deferred,2);
 const first=d.calls[0][2];const b=await tick();assert.equal(b.uncertain,1);assert.notEqual(d.calls[1][2],first);
 const c=await tick();assert.equal(c.uncertain,1);assert.equal(c.alreadyRegistered,1);assert.equal(d.ledger.size,3);
 const e=await tick();assert.equal(e.uncertain,0);assert.equal(e.alreadyRegistered,2);assert.equal(e.acknowledgedInCurrentScan,1);
 const f=await tick();assert.equal(f.processed,0);assert.equal(f.acknowledgedInCurrentScan,3);assert.equal(reads,5);assert.equal(d.calls.length,6);
});
test("F026 S019: unavailable selection, oversized batch and stopped PREPARE never open a writer",async()=>{
 const d=db(),c=new AbortController();let rows=Array.from({length:3},()=>entry("1"));let unavailable=true;
 const tick=createProductionEnrollmentTick({pool:d.pool,scope,limit:2,signal:c.signal,authenticatePacket:async()=>true,assertCommissioned:async()=>true,readReviewedEntries:async()=>{if(unavailable)throw Error("read unavailable");return rows}});
 assert.equal((await tick()).status,"ENROLLMENT_SELECTION_UNAVAILABLE");unavailable=false;
 assert.equal((await tick()).status,"ENROLLMENT_SELECTION_INVALID");rows=[];
 assert.equal((await tick()).status,"NO_DUE_WORK");c.abort();assert.equal((await tick()).status,"ENROLLMENT_STOPPED");assert.equal(d.calls.length,0);
 await assert.rejects(run(d,[],{limit:385}),/ENROLLMENT_BATCH_SCOPE/);
});

test("F026/F033 W065: authenticated stored roster expiry reaches the enrollment SQL boundary",async()=>{
 const d=db(),r=await run(d,[entry("1")],{authenticatePacket:async()=>({authenticated:true,validUntilMs:T+1000})});
 assert.equal(r.expired,1);assert.equal(r.newlyRegistered,0);assert.equal(d.ledger.size,0);assert.equal(d.calls[0].at(-1),iso(T+1000));
});


test("F026 F048 S019: PREPARE read-only commissioning, checkout and catalog failure recover on the same worker",async()=>{
 const good=db(),bad=db({badPin:true});let commissions=0,connections=0,reads=0;
 const pool={connect:async()=>{connections++;if(connections===1)throw Error("checkout");return (connections===2?bad:good).pool.connect()}};
 const tick=createProductionEnrollmentTick({pool,scope,limit:2,signal:new AbortController().signal,authenticatePacket:async()=>true,assertCommissioned:async()=>{if(++commissions===1)throw Error("commissioning");return true},readReviewedEntries:async()=>{reads++;return [entry("1")]}});
 for(const expected of ["ENROLLMENT_PREFLIGHT_UNAVAILABLE","ENROLLMENT_PREFLIGHT_UNAVAILABLE","ENROLLMENT_CONTRACT_UNVERIFIED"]){
  const out=await tick();assert.equal(out.status,expected);assert.equal(out.processed,0);assert.equal(out.uncertain,0);assert.equal(out.deferred,1);
  assert.equal(good.calls.length,0);assert.equal(bad.calls.length,0);
 }
 assert.equal((await tick()).newlyRegistered,1);assert.equal(good.ledger.size,1);
 assert.equal((await tick()).acknowledgedInCurrentScan,1);assert.equal(good.calls.length,1);
 assert.equal(connections,3);assert.equal(reads,5);
});
test("F026 F048 S019: malformed or sparse PREPARE selection cannot erase exact prior acknowledgements",async()=>{
 const d=db(),item=entry("1");let rows=[item];
 const tick=createProductionEnrollmentTick({pool:d.pool,scope,limit:2,signal:new AbortController().signal,authenticatePacket:async()=>true,assertCommissioned:async()=>true,readReviewedEntries:async()=>rows});
 assert.equal((await tick()).newlyRegistered,1);
 for(const invalid of [Array(1),[null],[{bytes:item.bytes,packetSha256:"invalid"}]]){
  rows=invalid;assert.equal((await tick()).status,"ENROLLMENT_SELECTION_INVALID");assert.equal(d.calls.length,1);
 }
 rows=[item];assert.equal((await tick()).acknowledgedInCurrentScan,1);assert.equal(d.calls.length,1);
});


test("F026/F048 S019: cancelled PREPARE archive read performs no authentication or checkout",async()=>{
 for(const reject of [false,true]){
  const c=new AbortController();let authenticated=0,connections=0;
  const tick=createProductionEnrollmentTick({pool:{connect:async()=>{connections++;throw Error("forbidden")}},scope,limit:2,signal:c.signal,authenticatePacket:async()=>{authenticated++;return true},assertCommissioned:async()=>true,readReviewedEntries:async()=>{c.abort();if(reject)throw Error("cancelled");return [entry("1")]}});
  assert.equal((await tick()).status,"ENROLLMENT_STOPPED");assert.equal(authenticated,0);assert.equal(connections,0);
 }
});

test("F026/F048: nonempty invalid PREPARE roster never becomes successful or opens a writer",async()=>{
 const d=db(),entryOne=entry("1"),bad=entry("2");
 let connections=0;
 const pool={connect:async()=>{connections++;return d.pool.connect()}};
 const tick=createProductionEnrollmentTick({pool,scope,limit:4,signal:new AbortController().signal,authenticatePacket:async()=>false,assertCommissioned:async()=>true,readReviewedEntries:async()=>[entryOne,bad]});
 const held=await tick();
 assert.equal(held.status,"ENROLLMENT_SIGNED_ROSTER_REJECTED");
 assert.equal(held.selected,2);assert.equal(held.rejected,2);
 assert.equal(held.processed,0);assert.equal(held.newlyRegistered,0);assert.equal(connections,0);
});

test("F026/S019: PREPARE preserves valid peer but reports rejected peer as partial",async()=>{
 const d=db(),ok=entry("1"),bad=entry("2");
 const tick=createProductionEnrollmentTick({pool:d.pool,scope,limit:4,signal:new AbortController().signal,
  authenticatePacket:async ({packetSha256})=>packetSha256===ok.packetSha256,
  assertCommissioned:async()=>true,readReviewedEntries:async()=>[ok,bad]});
 const first=await tick();
 assert.equal(first.status,"ENROLLMENT_TICK_PARTIAL_REVIEW_HOLD");
 assert.equal(first.selected,2);assert.equal(first.rejected,1);
 assert.equal(first.newlyRegistered,1);assert.equal(first.processed,1);assert.equal(d.calls.length,1);
 const again=await tick();
 assert.equal(again.status,"ENROLLMENT_TICK_PARTIAL_REVIEW_HOLD");
 assert.equal(again.acknowledgedInCurrentScan,1);assert.equal(again.processed,0);
 assert.equal(d.calls.length,1);
});


test("S010/F026: existing catalog verification cannot authorize enrollment after owner STOP",async()=>{
 const d=db();let calls=0;
 const r=await run(d,[entry("1")],{assertCommissioned:async()=>++calls===1});
 assert.equal(r.status,"ENROLLMENT_COMMISSIONING_REQUIRED");assert.equal(d.calls.length,0);assert.equal(calls,2);
});
