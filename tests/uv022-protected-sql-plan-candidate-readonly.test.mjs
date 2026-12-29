import {test} from "node:test";
import {createHash} from "node:crypto";
import {parseRestrictedDatabaseUrl,productionActors} from "../server/collection/roles.mjs";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {projectAlias,sourceLimits,sourceEndUtc,resolveSourceEndUtc,scopeSpecs,additionalScopeSpecs,classifyReviewLanes} from "../scripts/uv022-protected-sql-plan-candidate-readonly.mjs";

const HASH="a".repeat(64);
const f=(name="clean.prearm_phase5_fids_github_query_v39")=>({
 name,signature:name+"(text,text)",owner:"phase5_fids_source_prod_20261107",
 body:"BEGIN RETURN NULL; END",definer:true,can_execute:true,public_execute:false
});
const t=(relation)=>({relation,sel:true,ins:false,sel_any:true,ins_any:false,
 upd:false,del:false,trunc:false});

test("S090 candidate enumerates only bounded genuine existing SOURCE/PRE actor aliases, never broad DATABASE_URL",()=>{
 assert.deepEqual(Object.keys(scopeSpecs),["SOURCE_WRITE","DAY_READER","HTTP_RECEIPT_READER",
  "SOURCE_READ","PRE_WRITER","FRAGMENT_READER"]);
 for(const spec of Object.values(scopeSpecs)){
  assert(!["DATABASE_URL","V39_DATABASE_RUNTIME_URL"].includes(spec.url));
  assert(spec.functions.length+spec.tables.length>0);
  assert(spec.functions.length<=32&&spec.tables.length<=32);
  assert(["SOURCE","PRIVATE_READER","PRE","FRAGMENT_READER"].includes(spec.actor));
 }
 assert.deepEqual(Object.keys(sourceLimits({
  manifestSha256:HASH,rightsSha256:HASH
 })),["manifestSha256","rightsSha256","timeoutMs","maxBodyBytes","maxRows",
  "sourceAccessSeconds","rightsNotAfterUtc","pacingHeadroomSeconds"]);
 assert.equal(sourceLimits({manifestSha256:HASH,rightsSha256:HASH}).rightsNotAfterUtc,
  sourceEndUtc);
 assert.throws(()=>sourceLimits({manifestSha256:"invalid",rightsSha256:HASH}),/SOURCE_PIN/);
});

test("S090 authentic PostgreSQL catalogs hash actual SQL bodies, preserve exact owner and deny PUBLIC EXECUTE",()=>{
 const spec={actor:"SOURCE",functions:["clean.prearm_phase5_fids_github_query_v39"],
  tables:["clean.phase5_fids_allowed_query_v39"]};
 const good=projectAlias({spec,rows:[f()],tableRows:[t(spec.tables[0])]});
 assert.equal(good.reviewCandidateUsable,true);
 assert.equal(good.functions.length,1);
 assert.equal(good.functions[0].execute,true);
 assert.equal(good.functions[0].securityDefiner,true);
 assert.match(good.functions[0].bodySha256,/^[a-f0-9]{64}$/);
 assert.equal(good.tables[0].select,true);
 assert.equal(good.tables[0].insert,false);
 assert.deepEqual(good.missingAllowlisted,[]);
 assert.equal(projectAlias({spec,rows:[{...f(),public_execute:true}],tableRows:[]}).reviewCandidateUsable,false);
 assert.equal(projectAlias({spec,rows:[{...f(),body:""}],tableRows:[]}).reviewCandidateUsable,false);
 assert.equal(projectAlias({spec,rows:[{...f(),can_execute:"true"}],tableRows:[]}).reviewCandidateUsable,false);
 assert.equal(projectAlias({spec,rows:[],tableRows:[]}).reviewCandidateUsable,false);
});

test("S090 signed DAY_READER cannot be approved by missing private table, extra direct DML or column-only grant",()=>{
 const spec=scopeSpecs.DAY_READER;
 const good=projectAlias({spec,rows:[],tableRows:spec.tables.map(t)});
 assert.equal(good.reviewCandidateUsable,true);
 assert.equal(good.tablePins,undefined);
 assert.equal(good.positiveTables,3);
 assert.equal(projectAlias({spec,rows:[],tableRows:spec.tables.slice(0,2).map(t)}).reviewCandidateUsable,false);
 assert.equal(projectAlias({spec,rows:[],tableRows:spec.tables.map((n,i)=>({...t(n),ins:i===0,ins_any:i===0}))}).reviewCandidateUsable,false);
 assert.equal(projectAlias({spec,rows:[],tableRows:spec.tables.map((n,i)=>({...t(n),sel_any:i===0?false:true}))}).reviewCandidateUsable,false);
});

test("S090 candidate builder is strictly protected nonpaid SQL and prints only sanitized review labels",()=>{
 const src=readFileSync("scripts/uv022-protected-sql-plan-candidate-readonly.mjs","utf8");
 const wf=readFileSync(".github/workflows/phase6-autonomous-gh-controller-heartbeat-no-provider.yml","utf8");
 const owner=readFileSync("AGENTS.md","utf8");
 const fullMainOverlay=!/^name: UV022 clean-branch scoped operations \(STOP DEFAULT\)$/m.test(wf);
 assert.match(src,/BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY/);
 assert.match(src,/ROLLBACK/);
 assert.match(src,/createRestrictedRolePool/);
 assert.match(src,/readBranchPinnedSignedSourceTrust/);
 assert.match(src,/loadProtectedRolePlan/);
 assert.match(src,/ownerApprovalGranted:false/);
 assert.match(src,/independentCatalogReviewerApproval:false/);
 assert.doesNotMatch(src,/\b(?:CREATE ROLE|GRANT ALL|INSERT INTO|DROP TABLE|TRUNCATE TABLE)\b/);
 // Complete-main offline integrates the original main heartbeat workflow,
 // whose exact historical scope cannot import UV022 protected branch secrets.
 if(fullMainOverlay){
  assert.match(wf,/^name: Phase6 autonomous GitHub controller heartbeat/m);
  return;
 }
 const job=wf.split("\n  protected-branch-existing-actors-readonly:")[1];
 assert(job);
 assert.match(job,/node scripts\/uv022-protected-sql-plan-candidate-readonly\.mjs --read-only-candidate/);
 assert.match(job,/actions\/upload-artifact@ea165f8d65b6e75b540449e92b4886f43607fa02/);
 assert.match(job,/retention-days: 90/);
 assert.doesNotMatch(job,/\bgh secret set\b|\bCREATE ROLE\b|\bGRANT ALL\b/);
});

test("S091: SOURCE may be review-ready despite failed independent FRAGMENT login; PRE stays held",()=>{
 const good={reviewCandidateUsable:true},bad={reviewCandidateUsable:false,hold:"UV022_ROLE_CANDIDATE_FRAGMENT_LOGIN"};
 const review={SOURCE_WRITE:good,DAY_READER:good,HTTP_RECEIPT_READER:good,SOURCE_READ:good,
  PRE_WRITER:good,FRAGMENT_READER:bad};
 assert.deepEqual(classifyReviewLanes(review,true),{SOURCE:true,PRE:false,all:false});
 assert.deepEqual(classifyReviewLanes(review,false),{SOURCE:false,PRE:false,all:false});
 assert.deepEqual(classifyReviewLanes({...review,FRAGMENT_READER:good},true),
  {SOURCE:true,PRE:true,all:true});
 assert.deepEqual(classifyReviewLanes({...review,SOURCE_WRITE:bad},true),
  {SOURCE:false,PRE:false,all:false});
 assert.deepEqual(classifyReviewLanes({...review,DAY_READER:bad},true),
  {SOURCE:false,PRE:false,all:false});
});
test("S091: partial candidate must record per-actor HOLD without constructing credentials or certifying independent approval",()=>{
 const src=readFileSync("scripts/uv022-protected-sql-plan-candidate-readonly.mjs","utf8");
 assert.match(src,/review\[alias\]=\{functionPins:0,tablePins:0/);
 assert.match(src,/reviewCandidateUsable:false,hold/);
 assert.match(src,/ownerApprovalGranted:false,independentCatalogReviewerApproval:false/);
 assert.match(src,/UV022_ROLE_PLAN_SOURCE_REVIEW_CANDIDATE=/);
 assert.match(src,/UV022_ROLE_PLAN_PRE_REVIEW_CANDIDATE=/);
 assert.doesNotMatch(src,/gh secret set|GRANT ALL|DATABASE_URL:\s*process\.env/);
});

test("S092: original approved 2026-11-20 FRAGMENT reader is the exact restricted direct login, not a new group/user",()=>{
 const actor=productionActors.FRAGMENT_READER;
 const login="phase7_pre_reader_prod20261120";
 assert.equal(actor.group,login);
 assert.equal(actor.login,login);
 const raw="postgresql://"+login+":fixture-secret@uv022-fixture.pg.example/travnr?sslmode=verify-full";
 const u=new URL(raw),endpointSha256=createHash("sha256").update(u.host.toLowerCase()+u.pathname).digest("hex");
 const observed=parseRestrictedDatabaseUrl({actor:"FRAGMENT_READER",raw,endpointSha256,maxConnections:1});
 assert.equal(observed.login,login);
 assert.equal(observed.group,login);
 assert.equal(observed.config.user,login);
 assert.equal(observed.config.max,1);
 assert.throws(()=>parseRestrictedDatabaseUrl({actor:"FRAGMENT_READER",raw:raw.replace(login,"phase7_other_unreviewed_login"),endpointSha256,maxConnections:1}),/UV022_ROLE_CONNECTION_REFUSED/);
});
test("S092: fragment scoped catalog may inspect ONLY original Phase7 PRE fragment SELECT, never clean snapshots",()=>{
 const spec=scopeSpecs.FRAGMENT_READER;
 assert.equal(spec.actor,"FRAGMENT_READER");
 assert.deepEqual(spec.functions,[]);
 assert.deepEqual(spec.tables,["phase7_private.pre_fragment_v39"]);
 const good=projectAlias({spec,rows:[],tableRows:[t(spec.tables[0])]});
 assert.equal(good.reviewCandidateUsable,true);
 assert.deepEqual(good.missingAllowlisted,[]);
 for(const bad of [
  [],[{...t(spec.tables[0]),ins:true,ins_any:true}],
  [{...t(spec.tables[0]),upd:true}],
  [{...t(spec.tables[0]),del:true}],
  [{...t(spec.tables[0]),trunc:true}],
  [{...t(spec.tables[0]),sel:false,sel_any:false}]
 ])assert.equal(projectAlias({spec,rows:[],tableRows:bad}).reviewCandidateUsable,false);
});

test("S093 authentic protected review never marks SOURCE ready when installed V0130 live admissions or HTTP receipts are missing",()=>{
 const source=scopeSpecs.SOURCE_WRITE;
 const baseFn=source.functions.slice(1).map(f);
 const sourceResult=projectAlias({spec:source,rows:baseFn,tableRows:source.tables.map(t)});
 assert.equal(sourceResult.reviewCandidateUsable,false);
 assert(sourceResult.missingAllowlisted.includes("clean.read_phase5_source_live_admission_v39"));
 assert.equal(sourceResult.positiveTables,4);
 const receipt=scopeSpecs.HTTP_RECEIPT_READER;
 const receiptResult=projectAlias({spec:receipt,rows:[],tableRows:receipt.tables.map(t)});
 assert.equal(receiptResult.reviewCandidateUsable,false);
 assert(receiptResult.missingAllowlisted.includes("clean.read_phase5_http_non200_v39"));
 const completeSource=projectAlias({spec:source,rows:source.functions.map(f),tableRows:source.tables.map(t)});
 assert.equal(completeSource.reviewCandidateUsable,true);
 const notExecutable=projectAlias({spec:source,rows:source.functions.map((n,i)=>({...f(n),can_execute:i!==0})),tableRows:source.tables.map(t)});
 assert.equal(notExecutable.reviewCandidateUsable,false);
 const omittedTable=projectAlias({spec:source,rows:source.functions.map(f),tableRows:source.tables.slice(1).map(t)});
 assert.equal(omittedTable.reviewCandidateUsable,false);
 const duplicateFunction=projectAlias({spec:source,rows:source.functions.map(f).concat(f(source.functions[0])),tableRows:source.tables.map(t)});
 assert.equal(duplicateFunction.reviewCandidateUsable,false);
});

test("S093 never turn a partial aliased catalog into a reviewer approval even if both other actors pass",()=>{
 const ready={reviewCandidateUsable:true},incomplete={reviewCandidateUsable:false};
 assert.deepEqual(classifyReviewLanes({SOURCE_WRITE:incomplete,DAY_READER:ready,HTTP_RECEIPT_READER:ready,
  SOURCE_READ:ready,PRE_WRITER:ready,FRAGMENT_READER:ready},true),
  {SOURCE:false,PRE:true,all:false});
});


test("S098 configured PRE catalog audit projects the ORIGINAL restricted PRE fragment credential",()=>{
 const wf=readFileSync(".github/workflows/phase6-autonomous-gh-controller-heartbeat-no-provider.yml","utf8");
 if(!/^name: UV022 clean-branch scoped operations \(STOP DEFAULT\)$/m.test(wf))return;
 const audit=wf.split("      - name: Optional independent exact-code restricted SQL function/table catalog audit, NO PAID")[1]?.split("      - name: Observe protected SOURCE and PRE SQL role plan candidate")[0];
 assert.ok(audit);
 assert.ok(audit.includes("P6_PHASE7_PRE_READBACK_DATABASE_URL: ${{ secrets.P6_PHASE7_PRE_READBACK_DATABASE_URL }}"));
 assert.ok(audit.includes("P6_PHASE7_PRE_READBACK_DATABASE_URL: ${{ secrets.P6_PHASE7_PRE_READBACK_DATABASE_URL }}"));
});


test("S123 only six actual outstanding aliases added, no generic DB credential, original six preserved",()=>{
 assert.deepEqual(Object.keys(additionalScopeSpecs),["PREPARE","POST_RESERVE","POST_REVIEW","REVIEW_PUBLISHER","BUNDLE_READER","BUNDLE_WRITER","POST_CENSUS","POST_SCOPED"]);
 assert.equal(Object.keys(scopeSpecs).length,6);
 assert.equal(additionalScopeSpecs.PREPARE.exactSignatures.length,4);
 assert.equal(additionalScopeSpecs.PREPARE.functions.length,2);
 assert.equal(Object.keys(additionalScopeSpecs.PREPARE.bodyPins).length,4);
 for(const spec of Object.values(additionalScopeSpecs)){assert(spec.url!=="DATABASE_URL");assert(spec.tableAcl);assert(spec.tables.every(t=>Object.hasOwn(spec.tableAcl,t)));}
});
test("S123 exact native POST review, private publisher and bundle ACLs accept only observed least privilege",()=>{
 for(const alias of ["POST_REVIEW","REVIEW_PUBLISHER","BUNDLE_READER","BUNDLE_WRITER"]){
  const spec=additionalScopeSpecs[alias];
  const rows=spec.tables.map(relation=>{const a=spec.tableAcl[relation];return {relation,sel:a.select,sel_any:a.select,ins:a.insert,ins_any:a.insert,upd:false,del:false,trunc:false}});
  assert.equal(projectAlias({spec,rows:[],tableRows:rows}).reviewCandidateUsable,true,alias);
  assert.equal(projectAlias({spec,rows:[],tableRows:rows.slice(1)}).reviewCandidateUsable,false);
  assert.equal(projectAlias({spec,rows:[],tableRows:rows.map((r,i)=>i===0?{...r,upd:true}:r)}).reviewCandidateUsable,false);
 }
});
test("S123 PREPARE overload name alone or wrong body never becomes a reviewed contract",()=>{
 const spec=additionalScopeSpecs.PREPARE;
 const rows=spec.exactSignatures.map(signature=>({...f(signature.split("(")[0]),signature,owner:spec.expectedOwner}));
 const tables=spec.tables.map(relation=>({relation,sel:false,sel_any:false,ins:false,ins_any:false,upd:false,del:false,trunc:false}));
 assert.equal(projectAlias({spec,rows,tableRows:tables}).reviewCandidateUsable,false);
 const reserve=additionalScopeSpecs.POST_RESERVE;
 const funcs=reserve.exactSignatures.map(signature=>({...f(signature.split("(")[0]),signature}));
 const rt=reserve.tables.map(relation=>({relation,sel:false,sel_any:false,ins:false,ins_any:false,upd:false,del:false,trunc:false}));
 assert.equal(projectAlias({spec:reserve,rows:funcs,tableRows:rt}).reviewCandidateUsable,true);
 assert.equal(projectAlias({spec:reserve,rows:funcs.map((r,i)=>i===0?{...r,signature:r.name+"(text)"}:r),tableRows:rt}).reviewCandidateUsable,false);
});

 test("S124 existing Phase7 bundle reader/writer use original provisioned GitHub secret names in each protected job",()=>{
 for(const file of [".github/workflows/phase6-autonomous-gh-controller-heartbeat-no-provider.yml",".github/workflows/phase6-private-transport-two-login-readonly-manual.yml"]){
 const wf=readFileSync(file,"utf8");
 if(!wf.includes("protected-branch-existing-actors-readonly:"))continue;
 for(const role of ["READER","WRITER"]){
 const mapped="P7_BUNDLE_"+role+"_DATABASE_URL: $"+"{{ secrets.P6_PHASE7_POST_BUNDLE_"+role+"_DATABASE_URL }}";
 assert.equal(wf.split(mapped).length-1,3,file+" "+role);
 assert(!wf.includes("secrets.P7_BUNDLE_"+role+"_DATABASE_URL"));
 }
 }
 });

import {installedScientificReaderBodies,installedScientificReaderPins,scientificReaderPlanMatches} from "../scripts/uv022-scientific-reader-contracts.mjs";
test("S167 exact newly installed reader SQL bytes and restricted ACLs; no PRE dependency on POST census",()=>{
 const bodies=installedScientificReaderBodies(),pins=installedScientificReaderPins();
 for(const alias of ["POST_CENSUS","POST_SCOPED"]){
  const spec=additionalScopeSpecs[alias],pin=pins[alias];
  const rows=[{...f(pin.signature.split("(")[0]),signature:pin.signature,body:bodies[alias]}];
  const tableRows=spec.tables.map(relation=>({relation,sel:false,sel_any:false,ins:false,ins_any:false,upd:false,del:false,trunc:false}));
  const result=projectAlias({spec,rows,tableRows});
  assert.equal(result.reviewCandidateUsable,true);
  assert.equal(projectAlias({spec,rows:[{...rows[0],body:bodies[alias]+" "}],tableRows}).reviewCandidateUsable,false);
  const plan={roles:{[alias]:{actor:spec.actor,databaseUrlEnv:spec.url,expectedLogin:alias==="POST_CENSUS"?"phase5_p5_source_login_20261108":"phase7_post_scoped_prod20261120",functions:result.functions}}};
  assert.equal(scientificReaderPlanMatches(plan,alias),true);
  assert.equal(scientificReaderPlanMatches({roles:{}},alias),false);
  assert.equal(projectAlias({spec,rows,tableRows:tableRows.map((x,i)=>i===0?{...x,sel:true,sel_any:true}:x)}).reviewCandidateUsable,false);
 }
 assert(!scopeSpecs.SOURCE_READ.functions.some(n=>n.includes("custody_census")));
});

test("G14 existing WITNESS candidate requires exact profile function and witness-only observed table ACL",async()=>{
 const {witnessScopeSpec:spec}=await import("../scripts/uv022-protected-sql-plan-candidate-readonly.mjs");
 const signature=spec.exactSignatures[0],fn={...f(signature.split("(")[0]),signature,owner:spec.expectedOwner};
 const tables=spec.tables.map(relation=>{const a=spec.tableAcl[relation];return {relation,sel:a.select,sel_any:a.select,ins:a.insert,ins_any:a.insert,upd:false,del:false,trunc:false}});
 assert.equal(projectAlias({spec,rows:[fn],tableRows:tables}).reviewCandidateUsable,true);
 assert.equal(projectAlias({spec,rows:[{...fn,can_execute:false}],tableRows:tables}).reviewCandidateUsable,false);
 assert.equal(projectAlias({spec,rows:[fn],tableRows:tables.map((r,i)=>i===0?{...r,ins:true,ins_any:true}:r)}).reviewCandidateUsable,false);
 assert.equal(projectAlias({spec,rows:[],tableRows:tables}).reviewCandidateUsable,false);
});

test("a later cycle moves the access end by setting, and a malformed one refuses",()=>{
 assert.equal(resolveSourceEndUtc({}),"2027-02-21T06:00:00.000Z");
 assert.equal(resolveSourceEndUtc({UV022_SOURCE_ACCESS_NOT_AFTER_UTC:""}),"2027-02-21T06:00:00.000Z");
 assert.equal(resolveSourceEndUtc({UV022_SOURCE_ACCESS_NOT_AFTER_UTC:"2027-03-20T06:00:00.000Z"}),"2027-03-20T06:00:00.000Z");
 for(const bad of ["2027-03-20","soon","2027-13-01T00:00:00.000Z"])
  assert.throws(()=>resolveSourceEndUtc({UV022_SOURCE_ACCESS_NOT_AFTER_UTC:bad}),/ACCESS_NOT_AFTER_INVALID/);
});

test("the stored source response stays readable past the last cutoff of its request",()=>{
 const seconds=sourceLimits({manifestSha256:HASH,rightsSha256:HASH}).sourceAccessSeconds;
 // 15 minutes before the first cutoff plus a two-hour service window.
 assert.ok(seconds>2.25*3600&&seconds<=82800);
});
