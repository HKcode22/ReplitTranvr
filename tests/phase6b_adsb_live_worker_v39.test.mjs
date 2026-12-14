import test from "node:test";
import assert from "node:assert/strict";
import {createHash,generateKeyPairSync,sign} from "node:crypto";
import {readFileSync} from "node:fs";
import {authenticateAdsbLiveScopeV39,admitAdsbProtectedWorkerV39,adsbLiveSqlPortV39,applyAdsbExpiryMarginV39,classifyAdsbAreaResultV39,verifyAdsbExpiryReadbackV39,verifyAdsbActorFunctionsV39} from "../scripts/v39_phase6_adsb_live_worker_v39.mjs";
import {buildAdsbDisabledScopeRowV39,stageAdsbDisabledScopeOnceV39,checkedAdsbOwnerStageUrlV39} from "../scripts/v39_phase6b_adsb_signed_scope_stage_owner.mjs";
const sha=x=>x.repeat(64),hash=b=>createHash("sha256").update(b).digest("hex"),now="2026-12-10T22:35:00.000Z";
const key=generateKeyPairSync("ed25519"),pub=key.publicKey.export({type:"spki",format:"pem"});
const scope={schema:"v39.phase6b.adsb.live-scope.v1",manifestSha256:sha("a"),fidsRightsReviewSha256:sha("b"),conditionalProtocolSha256:sha("c"),sourceRightsReviewSha256:sha("d"),retentionReviewSha256:sha("e"),validFromUtc:"2026-12-10T22:00:00.000Z",validUntilUtc:"2026-12-11T22:00:00.000Z",dailyMax:384,areas:[{airportIcao:"WSSS",areaId:"HUB",lat:1.36,lon:103.99,radiusNm:100}],apiMode:"KEYLESS",odblAndFidsUseRightsVerified:true,liveSourceAccessVerified:true,allowConditionalServiceCandidateTracking:true};
function envFor(s){const b=Buffer.from(JSON.stringify(s));return {V39_P5_MANIFEST_SHA256:scope.manifestSha256,V39_P5_RIGHTS_SHA256:scope.fidsRightsReviewSha256,P6_ADSB_SCOPE_BASE64:b.toString("base64"),P6_ADSB_SCOPE_SHA256:hash(b),P6_ADSB_SCOPE_SIGNATURE_BASE64:sign(null,b,key.privateKey).toString("base64"),P6_ADSB_SCOPE_REVIEWER_PUBLIC_KEY_BASE64:Buffer.from(pub).toString("base64"),P6_ADSB_SCOPE_REVIEWER_FINGERPRINT_SHA256:hash(key.publicKey.export({type:"spki",format:"der"}))};}
test("actual signed exact scope, no missing rights, no inflated quota or unreviewed key mode",()=>{
 const e=envFor(scope),s=authenticateAdsbLiveScopeV39(e,now);assert.equal(s.reviewSha256,e.P6_ADSB_SCOPE_SHA256);assert.equal(s.independentlyVerified,true);
 for(const x of [{...scope,odblAndFidsUseRightsVerified:false},{...scope,dailyMax:1000},{...scope,validUntilUtc:now},{...scope,apiMode:"ADHOC"},{...scope,areas:[{...scope.areas[0],radiusNm:251}]}])assert.throws(()=>authenticateAdsbLiveScopeV39(envFor(x),now));
 assert.throws(()=>authenticateAdsbLiveScopeV39({...e,P6_ADSB_SCOPE_SIGNATURE_BASE64:Buffer.alloc(64).toString("base64")},now));
 assert.equal(authenticateAdsbLiveScopeV39({...e,P6_ADSB_LOL_API_KEY:"test-key-123"},now).apiMode,"KEYLESS");
 const adhoc=authenticateAdsbLiveScopeV39({...envFor({...scope,apiMode:"ADHOC"}),P6_ADSB_LOL_API_KEY:"test-key-123"},now);assert.equal(adhoc.dailyMax,384);
});
test("protected entrypoint no owner, paid credentials or cross-lane secrets",()=>{
 const e={GITHUB_ACTIONS:"true",GITHUB_REPOSITORY:"HKcode22/ReplitTranvr",GITHUB_REF:"refs/heads/main",GITHUB_RUN_ATTEMPT:"1",GITHUB_ACTOR:"HKcode22",GITHUB_TRIGGERING_ACTOR:"HKcode22",GITHUB_EVENT_NAME:"schedule",GITHUB_SHA:"a".repeat(40),P6_PHASE5B_RUNTIME_EXECUTABLE_SHA:"a".repeat(40),P6_ADSB_EXPIRY_ENABLED:"true",P6_ADSB_COLLECT_ENABLED:"true",ADB_AUTO_COLLECT:"0",V39_PHASE6_PROCESS_ARMED:"0",V39_PHASE6_OWNER_APPROVED:"0"};
 admitAdsbProtectedWorkerV39(e,"collect");admitAdsbProtectedWorkerV39({...e,P6_ADSB_COLLECT_ENABLED:"false"},"expire");
 for(const x of [{DATABASE_URL:"owner"},{AERODATABOX_API_KEY:"paid"},{P6_ADSB_EXPIRY_ENABLED:"false"},{GITHUB_RUN_ATTEMPT:"2"},{P6_ADSB_EXPIRY_DATABASE_URL:"wrong"}])assert.throws(()=>admitAdsbProtectedWorkerV39({...e,...x},"collect"));
 assert.throws(()=>admitAdsbProtectedWorkerV39({...e,P6_ADSB_SCOPE_BASE64:"scope"},"expire"));
 const actorEnv={...e,GITHUB_EVENT_NAME:"workflow_dispatch",P6_ADSB_COLLECT_ENABLED:"",P6_ADSB_WRITER_DATABASE_URL:"writer",P6_ADSB_READER_DATABASE_URL:"reader"};
 admitAdsbProtectedWorkerV39(actorEnv,"verify-actors");
 for(const patch of [{GITHUB_EVENT_NAME:"schedule"},{P6_ADSB_COLLECT_ENABLED:"true"},{P6_ADSB_COLLECT_ENABLED:"unexpected"},{P6_ADSB_WRITER_DATABASE_URL:""},{P6_ADSB_READER_DATABASE_URL:""},{P6_ADSB_EXPIRY_DATABASE_URL:"expiry"},{V39_P5_SOURCE_DATABASE_URL:"source"},{P6_ADSB_SCOPE_SHA256:"digest"},{P6_ADSB_LOL_API_KEY:"key"},{AERODATABOX_API_KEY:"paid"}])
  assert.throws(()=>admitAdsbProtectedWorkerV39({...actorEnv,...patch},"verify-actors"));
 const w=readFileSync(".github/workflows/phase6-adsb-study-flight-collection.yml","utf8");assert.match(w,/needs: due-only-expiry/);assert.ok(!w.includes("secrets.AERODATABOX_API_KEY"));assert.ok(!w.includes("secrets.DATABASE_URL"));
});
test("exact live SQL wrapper mapping and original expiry safety margin",async()=>{
 const p=adsbLiveSqlPortV39({query:async(s,args)=>({s,args})});assert.match((await p.query("SELECT * FROM phase6_private.adsb_study_reserve_v39($1)",["a"])).s,/adsb_live_reserve_v39/);assert.throws(()=>p.query("DELETE FROM phase6_private.adsb_conditional_candidate_v39",[]));
 const r={observeUntilUtc:"2026-12-11T05:00:00.000Z",sourceExpiresAtUtc:"2026-12-11T01:00:00.000Z"};
 assert.equal(applyAdsbExpiryMarginV39([r],scope,now)[0].sourceExpiresAtUtc,"2026-12-11T00:30:00.000Z");
 assert.equal(applyAdsbExpiryMarginV39([{...r,sourceExpiresAtUtc:"2026-12-10T23:00:00.000Z"}],scope,now).length,0);
});


test("T241 known duplicate area does not starve next area; quota/backoff is normal, ambiguous ACK still holds",()=>{
 const q="ADSB_RESERVATION_NOT_NEW_OR_UNKNOWN_NO_REPLAY";
 assert.equal(classifyAdsbAreaResultV39({status:q,reservationDisposition:"HOLD_ALREADY_RESERVED_NO_REPLAY"}),"CONTINUE");
 for(const reservationDisposition of ["HOLD_SHARED_PROVIDER_BACKOFF","HOLD_PROJECT_DAILY_LIMIT"])assert.equal(classifyAdsbAreaResultV39({status:q,reservationDisposition}),"STOP_NORMAL");
 for(const reservationDisposition of ["HOLD_OUTSTANDING_ACK_NO_REPLAY","UNKNOWN_OR_INVALID_ACK","HOLD_LIVE_SCOPE_OR_EXPIRY","HOLD_CLOCK_OR_KEY"])assert.equal(classifyAdsbAreaResultV39({status:q,reservationDisposition}),"HOLD");
 assert.equal(classifyAdsbAreaResultV39({status:"ADSB_RATE_LIMIT_NO_REPLAY",sharedBackoffCommitted:true}),"STOP_NORMAL");
 assert.equal(classifyAdsbAreaResultV39({status:"ADSB_REQUEST_LEDGER_FINISH_UNKNOWN_NO_REPLAY"}),"HOLD");
 assert.equal(classifyAdsbAreaResultV39({status:"ADSB_NO_LINKED_STUDY_TARGETS"}),"CONTINUE");
});

test("T241 expiry readback requires an actual finite ordered PostgreSQL receipt clock",()=>{
 const before={observedAtUtc:"2026-12-10T22:34:59.123456+00:00",dueCandidates:2};
 const start="2026-12-10T22:35:00.000Z";
 const after={observedAtUtc:"2026-12-10T22:35:01.234567+00:00",lastExpiryUtc:"2026-12-10T22:35:00.123456+00:00",dueCandidates:0,lastDeletedCandidates:2};
 assert.equal(verifyAdsbExpiryReadbackV39(before,start,"2",after),2);
 assert.equal(verifyAdsbExpiryReadbackV39({...before,dueCandidates:0},start,0,{...after,lastDeletedCandidates:0}),0);
 for(const patch of [{lastExpiryUtc:null},{lastExpiryUtc:"invalid"},{lastExpiryUtc:"2026-12-10T22:35:00"},{observedAtUtc:null},{observedAtUtc:"invalid"},{lastExpiryUtc:"2026-12-10T22:34:59.999Z"},{lastExpiryUtc:"2026-12-10T22:35:02.000Z"},{dueCandidates:1},{lastDeletedCandidates:3}]){
  assert.throws(()=>verifyAdsbExpiryReadbackV39(before,start,2,{...after,...patch}),/ADSB_PROTECTED_WORKER_HOLD/);
 }
 for(const deleted of [null,true,-1,"-1","2.0","9007199254740992",Infinity,2.5])assert.throws(()=>verifyAdsbExpiryReadbackV39(before,start,deleted,after),/ADSB_PROTECTED_WORKER_HOLD/);
 for(const prior of [{observedAtUtc:null},{observedAtUtc:"2026-12-10T22:35:02.000Z"},{dueCandidates:-1},{dueCandidates:null}])assert.throws(()=>verifyAdsbExpiryReadbackV39({...before,...prior},start,2,after),/ADSB_PROTECTED_WORKER_HOLD/);
 assert.throws(()=>verifyAdsbExpiryReadbackV39(before,"invalid",2,after),/ADSB_PROTECTED_WORKER_HOLD/);
});

test("T241 writer and reader preflight checks exact nine ACLs without executing any data mutation",async()=>{
 for(const actor of ["writer","reader"]){
  const writerNames=/^phase6_private\.adsb_live_(reserve|finish|commit)_v39\(/;
  const readerNames=/^phase6_private\.adsb_live_(admitted|verify_reservation|verify_finished|verify_commit|status)_v39\(/;
  const client=patch=>({query:async(sql,[names])=>{
   assert.match(sql,/current_setting\('transaction_read_only'\)/);
   assert.match(sql,/LEFT JOIN pg_proc/);
   assert.equal(names.length,9);
   assert.equal(new Set(names).size,9);
   const rows=names.map(name=>({name,present:true,readonly:true,executable:(actor==="writer"?writerNames:readerNames).test(name)}));
   if(patch)patch(rows);
   return {rows};
  }});
  assert.equal(await verifyAdsbActorFunctionsV39(client(),actor),actor==="writer"?3:5);
  for(const patch of [r=>r.pop(),r=>r[0].present=false,r=>r[0].readonly=false,r=>r[0].executable=!r[0].executable,r=>r[0].name=r[1].name])
   await assert.rejects(verifyAdsbActorFunctionsV39(client(patch),actor),/ADSB_PROTECTED_WORKER_HOLD/);
 }
});

test("C008 owner scope projection accepts only authentic pinned scope and always disabled",()=>{
 const e=envFor(scope),row=buildAdsbDisabledScopeRowV39(e,now);
 assert.equal(row.enabled,false);assert.equal(row.review_sha256,e.P6_ADSB_SCOPE_SHA256);
 assert.deepEqual(row.area_ids,["HUB"]);assert.equal(row.daily_max,384);
 for(const patch of [{P6_ADSB_COLLECT_ENABLED:"true"},{P6_ADSB_SCOPE_SIGNATURE_BASE64:"bad"},{V39_P5_RIGHTS_SHA256:sha("0")},{P6_ADSB_SCOPE_REVIEWER_FINGERPRINT_SHA256:sha("0")}])
  assert.throws(()=>buildAdsbDisabledScopeRowV39({...e,...patch},now),/HOLD_ADSB_DISABLED_SCOPE_STAGE_/);
});
test("C008 staged scope core is read-only by default; disabled insert once, exact separate readback, no retry",async()=>{
 const env=envFor(scope),row=buildAdsbDisabledScopeRowV39(env,now);
 function fixture(mode="ok"){
  let persisted=null,inserted=null,readonly=false;
  const calls={inserts:0,commits:0,rollbacks:0,readbacks:0};
  const cp={database:"neondb",user:"neondb_owner",host:"ep-fixture.us-west-2.aws.neon.tech",port:5432};
  const reply=x=>({rows:[x]});
  const id=(pid,ro)=>({exact:true,primary:true,version:160000,readonly:ro,pid,tls:true,observed:now});
  const stream=(peer=false)=>({encrypted:peer?mode!=="peer_tls":mode!=="tls",authorized:mode!=="bad_certificate",
   getPeerCertificate:()=>({subjectaltname:"DNS:"+(mode==="wrong_hostname"?"other.neon.tech":cp.host)})});
  const owner={connectionParameters:cp,connection:{stream:stream()},query:async(sql,args)=>{
   if(sql.startsWith("BEGIN")){readonly=sql.endsWith("READ ONLY");if(mode==="lost_begin")throw Error("HOLD_ADSB_DISABLED_SCOPE_STAGE_SYNTHETIC_BEGIN_ACK");return {rows:[]};}
   if(sql.startsWith("SET LOCAL")||sql.startsWith("LOCK TABLE"))return {rows:[]};
   if(sql.includes("pg_try_advisory"))return reply({ok:mode!=="lock"});
   if(sql.startsWith("SELECT current_database"))return reply({...id(mode==="samepid"?2:1,readonly),tls:mode!=="backend_tls_false"});
   if(sql.includes("active_count"))return reply({active_count:1,matching_count:mode==="manifest"?0:1,stops:mode==="stop"?1:0,outstanding:mode==="outstanding"?1:0});
   if(sql.startsWith("SELECT manifest_sha256"))return {rows:mode==="existing"?[row]:[]};
   if(sql.startsWith("INSERT INTO")){
    calls.inserts++;assert.match(sql,/VALUES\(\$1,\$2,\$3,\$4,\$5,\$6,\$7,false\)/);
    assert.deepEqual(args,[row.manifest_sha256,row.review_sha256,row.fids_rights_sha256,row.valid_from_utc,row.valid_until_utc,row.daily_max,row.area_ids]);
    inserted={...row};return reply(mode==="return_drift"?{...row,enabled:true}:inserted);
   }
   if(sql==="COMMIT"){calls.commits++;if(mode!=="lost")persisted=inserted;if(["ack_unknown","lost"].includes(mode))throw Error("uncertain");return {rows:[]};}
   if(sql==="ROLLBACK"){calls.rollbacks++;inserted=null;return {rows:[]};}
   throw Error("unexpected owner SQL");
  }};
  const readback={connectionParameters:{...cp},connection:{stream:stream(true)},query:async(sql)=>{
   if(sql.startsWith("BEGIN")||sql.startsWith("SET LOCAL")||sql==="ROLLBACK")return {rows:[]};
   if(sql.startsWith("SELECT current_database"))return reply({...id(2,true),tls:mode!=="backend_tls_false"});
   if(sql.startsWith("SELECT manifest_sha256")){calls.readbacks++;return {rows:persisted?[mode==="readback_drift"?{...persisted,enabled:true}:persisted]:[]};}
   throw Error("unexpected readback SQL");
  }};
  return {owner,readback,env,calls};
 }
 for(const mode of ["verify","ok","backend_tls_false","ack_unknown","lost","readback_drift","return_drift","existing","manifest","stop","outstanding","lock","samepid","tls","peer_tls","bad_certificate","wrong_hostname","lost_begin"]){
  const x=fixture(mode),arg={owner:x.owner,readback:x.readback,env:x.env,apply:mode!=="verify"};
  if(mode==="verify")assert.equal((await stageAdsbDisabledScopeOnceV39({...arg,apply:undefined})).databaseWrites,0);
  else if(["ok","backend_tls_false","ack_unknown"].includes(mode)){
   const r=await stageAdsbDisabledScopeOnceV39(arg);assert.equal(r.disabledScopeRowVerified,true);assert.equal(r.collectorEnabled,false);assert.equal(r.activationAuthorized,false);assert.equal(r.commitAck,mode!=="ack_unknown");
  }else await assert.rejects(stageAdsbDisabledScopeOnceV39(arg),/HOLD_ADSB_DISABLED_SCOPE_STAGE_/);
  const committed=["ok","backend_tls_false","ack_unknown","lost","readback_drift"].includes(mode);
  assert.equal(x.calls.inserts,committed||mode==="return_drift"?1:0);
  assert.equal(x.calls.commits,committed?1:0);assert.equal(x.calls.readbacks,committed?1:0);
  if(mode==="return_drift"||mode==="lost_begin")assert.equal(x.calls.rollbacks,1);
 }
 const x=fixture();await assert.rejects(stageAdsbDisabledScopeOnceV39({owner:x.owner,readback:x.owner,env,apply:true}),/DISTINCT_OWNER_SESSIONS/);
 assert.equal(x.calls.inserts,0);
});

test("C008 local elapsed targets only continue after exact positive terminal ledger readback",()=>{
 const before={status:"ADSB_RESERVED_TARGETS_ELAPSED_NO_GET_NO_REPLAY",publicGetAttempts:0,requestLedgerOutcome:"NO_GET",requestLedgerReadbackVerified:true,sharedBackoffCommitted:false};
 const after={status:"ADSB_ALL_MATCHES_ELAPSED_NO_COMMIT_NO_REPLAY",publicGetAttempts:1,requestLedgerOutcome:"HTTP_RESPONSE",requestLedgerReadbackVerified:true,sharedBackoffCommitted:false,matched:2,expiredBeforeCommit:2};
 for(const result of [before,after]){
  assert.equal(classifyAdsbAreaResultV39(result),"CONTINUE");
  for(const patch of [{requestLedgerReadbackVerified:false},{requestLedgerReadbackVerified:undefined},{requestLedgerOutcome:"TRANSPORT_UNKNOWN"},{publicGetAttempts:3},{sharedBackoffCommitted:undefined}])assert.equal(classifyAdsbAreaResultV39({...result,...patch}),"HOLD");
 }
 assert.equal(classifyAdsbAreaResultV39({...after,expiredBeforeCommit:1}),"HOLD");
 assert.equal(classifyAdsbAreaResultV39({...after,candidateRowsVerified:1}),"HOLD");
 for(const status of ["ADSB_RESERVED_SLOT_ELAPSED_OR_STOP_NO_REPLAY","ADSB_MATCH_EXPIRED_OR_STOP_NO_REPLAY","ADSB_COMMIT_UNKNOWN_NO_REPLAY"])assert.equal(classifyAdsbAreaResultV39({...before,status}),"HOLD");
});

test("C008/S023 disabled scope verifies approved ADHOC document without transport key, while collecting still requires it",()=>{
 const e=envFor({...scope,apiMode:"ADHOC"});
 assert.equal(buildAdsbDisabledScopeRowV39(e,now).enabled,false);
 assert.throws(()=>authenticateAdsbLiveScopeV39(e,now));
 assert.throws(()=>buildAdsbDisabledScopeRowV39({...e,P6_ADSB_SCOPE_SIGNATURE_BASE64:"bad"},now));
 assert.throws(()=>buildAdsbDisabledScopeRowV39({...e,P6_ADSB_COLLECT_ENABLED:"true"},now));
 assert.equal(authenticateAdsbLiveScopeV39({...e,P6_ADSB_LOL_API_KEY:"fixture-key-123"},now).apiMode,"ADHOC");
});
test("C008 owner stage URL pins direct verified TLS and rejects other endpoint, role or connection options",()=>{
 const host="ep-fixture.us-west-2.aws.neon.tech",base="postgresql://neondb_owner:fixture@";
 assert.equal(checkedAdsbOwnerStageUrlV39(base+host+"/neondb?sslmode=require").searchParams.get("sslmode"),"verify-full");
 assert.equal(checkedAdsbOwnerStageUrlV39(base+host.replace("ep-fixture","ep-fixture-pooler")+"/neondb?sslmode=verify-full&channel_binding=require").hostname,host);
 for(const x of [base+host+"/neondb?sslmode=disable",base+host+"/other?sslmode=require",base+host+"/neondb?sslmode=require&options=x",base+host+"/neondb?sslmode=require&sslmode=require",base+"example.com/neondb?sslmode=require",base.replace("neondb_owner","other")+host+"/neondb?sslmode=require",base+host+"/neondb?sslmode=require#fragment"])
  assert.throws(()=>checkedAdsbOwnerStageUrlV39(x),/HOLD_ADSB_DISABLED_SCOPE_STAGE_/);
});
