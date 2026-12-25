import {test} from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,readFileSync,rmSync,readdirSync,statSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {createHash} from "node:crypto";
import {buildActualCycleTwoReviewCandidate,writeActualCycleTwoReviewCandidate} from "../scripts/uv022-cycle2-review-candidate.mjs";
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
