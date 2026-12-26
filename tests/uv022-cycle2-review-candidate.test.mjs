import {test} from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,readFileSync,rmSync,readdirSync,statSync,writeFileSync,unlinkSync,symlinkSync,existsSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {createHash} from "node:crypto";
import {buildActualCycleTwoReviewCandidate,writeActualCycleTwoReviewCandidate,verifyActualCycleTwoReviewCandidate,materializeCycleTwoReviewForCi} from "../scripts/uv022-cycle2-review-candidate.mjs";
test("G11 actual frozen geometry, actual frame and one proposed seed compile 31 native review-only days and complete historical cost envelope",()=>{
 const x=buildActualCycleTwoReviewCandidate();
 assert.equal(x.receipt.parentDays,31);assert.equal(x.receipt.templates,6144);assert.deepEqual(x.receipt.horizonCounts,{"T-24h":2048,"T-6h":2048,"T-90m":2048});
 assert.equal(x.receipt.historicalBudgetUnits,41954);assert.equal(x.receipt.paidGo,false);assert.equal(x.receipt.calendarSigned,false);assert.equal(x.receipt.independentSeedWitnessVerified,false);assert.equal(x.receipt.providerRightsVerified,false);
 assert.equal(x.files.length,31);assert.equal(x.calendarDraft.calendarDays.filter(d=>d.pairAirportSet===null).length,21);assert.equal(x.budget.utcCategoryRows.length,46);
 const parent=mkdtempSync(join(tmpdir(),"uv022-actual-c2-")),out=join(parent,"candidate");
 try{
  assert.throws(()=>writeActualCycleTwoReviewCandidate(out,process.cwd(),"2027-01-02T00:00:00.000Z"),/ELAPSED_DRAW_OR_REQUEST/);
  const receipt=writeActualCycleTwoReviewCandidate(out,process.cwd(),"2026-12-25T23:20:00.000Z"),m=JSON.parse(readFileSync(join(out,"UNSIGNED_REVIEW_MANIFEST.json"),"utf8"));
  assert.equal(receipt.materializedFiles,39);assert.equal(readdirSync(out).length,39);assert.equal(m.paidGo,false);
  for(const f of m.files){const path=join(out,f.name);assert.equal(createHash("sha256").update(readFileSync(path)).digest("hex"),f.sha256);assert.equal(statSync(path).mode&0o077,0)}
  assert.throws(()=>writeActualCycleTwoReviewCandidate(out,process.cwd(),"2026-12-25T23:20:00.000Z"),/EEXIST/);
 }finally{rmSync(parent,{recursive:true,force:true})}
});

test("G11 exact review package rebuild rejects rewritten files and self-consistent forged manifest; elapsed archive remains verifiable",()=>{
 const parent=mkdtempSync(join(tmpdir(),"uv022-c2-verify-")),out=join(parent,"candidate"),now="2026-12-25T23:20:00.000Z";
 const verify=(when=now)=>verifyActualCycleTwoReviewCandidate(out,process.cwd(),when);
 try{
  const receipt=writeActualCycleTwoReviewCandidate(out,process.cwd(),now);
  const good=verify();assert.equal(good.filesVerified,39);assert.equal(good.manifestSha256,receipt.manifestSha256);assert.equal(good.paidGo,false);
  const elapsed=verify("2027-01-02T00:00:00.000Z");assert.equal(elapsed.status,"CYCLE2_ARCHIVED_REVIEW_BYTES_MATCH_ELAPSED_NO_GO");assert.equal(elapsed.prospective,false);
  const held=join(parent,"elapsed");assert.equal(materializeCycleTwoReviewForCi(held,process.cwd(),"2027-01-02T00:00:00.000Z").materializedFiles,0);assert.equal(existsSync(held),false);
  const name="phase6-source-day-01.json",file=join(out,name),raw=readFileSync(file),manifestPath=join(out,"UNSIGNED_REVIEW_MANIFEST.json"),mraw=readFileSync(manifestPath);
  const changed=Buffer.from(raw.toString("utf8").replace('"apiUnitsPerAttempt":2','"apiUnitsPerAttempt":3'));assert.equal(changed.length,raw.length);assert.notDeepEqual(changed,raw);
  writeFileSync(file,changed);assert.throws(()=>verify(),/REVIEW_FILE_BYTES/);
  const m=JSON.parse(mraw);m.files.find(f=>f.name===name).sha256=createHash("sha256").update(changed).digest("hex");writeFileSync(manifestPath,JSON.stringify(m));
  assert.throws(()=>verify(),/MANIFEST_BYTES/);
  writeFileSync(manifestPath,mraw);writeFileSync(file,raw);assert.equal(verify().filesVerified,39);
  writeFileSync(join(out,"unexpected.json"),"{}");assert.throws(()=>verify(),/REVIEW_FILE_SET/);unlinkSync(join(out,"unexpected.json"));
  unlinkSync(file);assert.throws(()=>verify(),/REVIEW_FILE_SET/);
  const target=join(parent,"substitute");writeFileSync(target,raw);symlinkSync(target,file);assert.throws(()=>verify(),/ELOOP/);
  unlinkSync(file);writeFileSync(file,raw);assert.equal(verify().filesVerified,39);
 }finally{rmSync(parent,{recursive:true,force:true})}
});

test("G11-5 predecessor tail flag: true only with a real, non-future reading at or after Cycle 1 end and a covering authority",()=>{
 const end="2026-12-27T04:00:00.000Z",past=new Date(Date.now()-1000).toISOString();
 const run=t=>buildActualCycleTwoReviewCandidate(process.cwd(),undefined,undefined,undefined,undefined,t);
 assert.equal(run(undefined).receipt.predecessorAuthorityTailVerified,false);
 // reading before Cycle 1 ends (or authority ending before it) can never verify
 const early=new Date(Math.min(Date.now()-1000,Date.parse(end)-3600000)).toISOString();
 if(Date.now()<Date.parse(end)){
  assert.equal(run({observedAtUtc:past,activeAuthorityUntilUtc:end}).receipt.predecessorAuthorityTailVerified,false);
 }else{
  assert.equal(run({observedAtUtc:past,activeAuthorityUntilUtc:end}).receipt.predecessorAuthorityTailVerified,true);
  assert.equal(run({observedAtUtc:past,activeAuthorityUntilUtc:early}).receipt.predecessorAuthorityTailVerified,false);
 }
 assert.equal(run({observedAtUtc:early,activeAuthorityUntilUtc:end}).receipt.predecessorAuthorityTailVerified,false);
 assert.throws(()=>run({observedAtUtc:"2099-01-01T00:00:00.000Z",activeAuthorityUntilUtc:end}),/FUTURE_READING/);
 assert.throws(()=>run({observedAtUtc:"nope",activeAuthorityUntilUtc:end}),/TAIL_SHAPE/);
 assert.throws(()=>run({observedAtUtc:past}),/TAIL_SHAPE/);
});

test("S275 owner-abandoned Cycle 1: tail verifies only with a disabled-authority read and a prior declaration",()=>{
 const run=t=>buildActualCycleTwoReviewCandidate(process.cwd(),undefined,undefined,undefined,undefined,t);
 const end="2026-12-27T04:00:00.000Z",now=new Date(Date.now()-1000).toISOString(),decl="2026-12-26T00:00:00.000Z";
 const base={observedAtUtc:now,activeAuthorityUntilUtc:end};
 if(Date.now()<Date.parse(end)){
  assert.equal(run(base).receipt.predecessorAuthorityTailVerified,false);
  assert.equal(run({...base,cycle1AuthorityEnabledRead:false,ownerAbandonmentDeclaredAtUtc:decl}).receipt.predecessorAuthorityTailVerified,true);
  assert.equal(run({...base,cycle1AuthorityEnabledRead:true,ownerAbandonmentDeclaredAtUtc:decl}).receipt.predecessorAuthorityTailVerified,false);
  assert.equal(run({...base,ownerAbandonmentDeclaredAtUtc:decl}).receipt.predecessorAuthorityTailVerified,false);
  assert.equal(run({...base,cycle1AuthorityEnabledRead:false,ownerAbandonmentDeclaredAtUtc:new Date(Date.now()+3600000).toISOString()}).receipt.predecessorAuthorityTailVerified,false);
 }
});
