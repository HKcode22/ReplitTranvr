import test from "node:test";
import assert from "node:assert/strict";
import {existsSync,readFileSync} from "node:fs";
import {parseRegister,validateRegister,projectRecoveryRegister} from "../scripts/v39_phase5b_progress_report_v39.mjs";
const doc=readFileSync(new URL("../data-collection/phase6/RECOVERY_REGISTER.md",import.meta.url),"utf8");
const refs=s=>s.split(",").map(s=>s.trim());
test("consecutive F/I/C/T identifiers, valid reciprocal references and durable operator entrypoint",()=>{
 const rows=parseRegister(doc);validateRegister(rows);
 for(const row of rows.filter(r=>r[0].startsWith("T")))for(const path of row[6].split(";").map(x=>x.trim())){
  // Cross-repository fixtures must be immutable exact-commit links; existence is checked separately in relay CI and checkpoint.
  if(/^https:\/\/github\.com\/HKcode22\/TravnrClockRelay\/blob\/[a-f0-9]{40}\/(?:isolated\/)?[A-Za-z0-9_.-]+\.test\.mjs$/.test(path))continue;
  assert.match(path,/^(tests\/|\.github\/workflows\/)[A-Za-z0-9_.\/-]+$/);
  assert.ok(!path.split("/").includes(".."),"invalid test path");
  assert.ok(existsSync(new URL("../"+path,import.meta.url)),row[0]+" missing test path "+path);
 }
 assert.match(readFileSync(new URL("../AGENTS.md",import.meta.url),"utf8"),/data-collection\/phase6\/RECOVERY_REGISTER\.md/);
});
const minimal=`## Failures
| F001 | Open | example | I001 |
## Implementations
| I001 | Partial | example | F001 |
## Completion components (not gates)
| C001 | Open | example | F001 | I001 |
## Regression tests
| T001 | Open | example | F001 | I001 | C001 | tests/example.test.mjs |
## Regression crosswalk
| F001 | historical fixture | expected proof |
`;
test("F032: historical crosswalk repeats IDs without registering them twice",()=>{
 const rows=parseRegister(minimal);assert.equal(rows.length,4);validateRegister(rows);
});
test("primary duplicate, missing section, malformed row and wrong reference remain fatal",()=>{
 assert.throws(()=>validateRegister(parseRegister(minimal.replace("## Implementations","| F001 | Open | duplicate | I001 |\n## Implementations"))),/duplicate primary ID/);
 assert.throws(()=>parseRegister(minimal.replace("## Implementations","## Other")),/missing register section/);
 assert.throws(()=>parseRegister(minimal.replace("| I001 | Partial | example | F001 |","| I001 | Partial | F001 |")),/wrong column count/);
 assert.throws(()=>validateRegister(parseRegister(minimal.replace("| F001 | Open | example | I001 |","| F001 | Open | example | F001 |"))),/wrong reference family/);
});

test("T058 every failure and implementation has a corresponding actual regression mapping",()=>{
 const two=minimal.replace("## Implementations","| F002 | Open | other | I002 |\n## Implementations").replace("## Completion components","| I002 | Partial | other | F002 |\n## Completion components");
 assert.throws(()=>validateRegister(parseRegister(two)),/failure without matching implementation regression F002/);
 const wrong=two.replace("F001 | I001 | C001 | tests/example","F001 | I001, I002 | C001 | tests/example");
 assert.throws(()=>validateRegister(parseRegister(wrong)),/unrelated implementation I002/);
 const untested=minimal.replace("F001 | Open | example | I001","F001 | Open | example | I001, I002").replace("## Completion components","| I002 | Partial | other | F001 |\n## Completion components");
 assert.throws(()=>validateRegister(parseRegister(untested)),/implementation without matching regression I002/);
});

test("T060 each named failure in a multi-failure T must match its own implementation",()=>{
 const two=minimal.replace("## Implementations","| F002 | Open | other | I002 |\n## Implementations").replace("## Completion components","| I002 | Partial | other | F002 |\n## Completion components");
 const both=two.replace("## Regression crosswalk","| T002 | Open | actual second regression | F002 | I002 | C001 | tests/example.test.mjs |\n## Regression crosswalk");
 validateRegister(parseRegister(both));
 const mislabeled=both.replace("F001 | I001 | C001 | tests/example","F001, F002 | I001 | C001 | tests/example");
 assert.throws(()=>validateRegister(parseRegister(mislabeled)),/T001 unrelated failure F002/);
});

const matrixPath=new URL("../data-collection/phase5b/closure-matrix.json",import.meta.url);
// F046: owner-directed exact deployed coordinated-release correction; #1011 and #1012 retention both verified. No scientific or unrelated family promoted.
const reviewedClosedIds=Object.freeze(["F001","F002","F004","F006","F009","F013","F014","F022","F025","F028","F032","F035","F040","F043","F046","F047","F049","F050","F052","F055","F056","F057","F058","F059"]);
function validateClosure(m,rows){
 const fs=rows.filter(r=>r[0].startsWith("F"));
 assert.equal(m.failures.length,fs.length,"lost failure");
 const seen=new Set();
 const counts={narrowCorrected:0,exactCiGreenPendingDeployment:0,partialOrOpen:0,historicalLoss:0};
 const cls={NARROW_CORRECTION_RECORDED:"narrowCorrected",EXACT_CI_GREEN_DEPLOYMENT_PENDING:"exactCiGreenPendingDeployment",PARTIAL_OR_OPEN:"partialOrOpen",HISTORICAL_LOSS_NO_BACKFILL:"historicalLoss"};
 let closed=0;
 for(const f of m.failures){
  assert.ok(!seen.has(f.id),"duplicate failure");seen.add(f.id);
  const r=fs.find(x=>x[0]===f.id);assert.ok(r,"unknown failure");
  assert.deepEqual(f.implementations,refs(r[3]),"mapping drift "+f.id);
  assert.ok(Object.hasOwn(cls,f.classification),"unknown classification");
  counts[cls[f.classification]]++;
  const eligible=f.classification==="NARROW_CORRECTION_RECORDED";
  assert.equal(f.closureStatus,eligible?"CLOSED":"NOT_CLOSED","partial promotion or lost scoped closure "+f.id);
  if(eligible){closed++;assert.equal(f.closureEvidence,r[2],"closed evidence drift "+f.id);}
  assert.ok(["P0_SCIENTIFIC","P1_SCIENTIFIC","OPERATIONAL"].includes(f.scientificRisk),"missing scientific risk");
  assert.ok(["preservation_admission","outcome_truth","source_effectiveness","release_reliability","evidence_integrity"].includes(f.workstream),"missing workstream");
  assert.ok(typeof f.next==="string"&&f.next.trim().length>0,"missing acceptance");
 }
 assert.deepEqual(m.failures.filter(f=>f.closureStatus==="CLOSED").map(f=>f.id).sort(),[...reviewedClosedIds].sort(),"closure requires explicit reviewed evidence decision");
 assert.deepEqual(m.counts,counts,"classification count mismatch");
 assert.equal(m.binaryClosure.closed,closed);
 assert.equal(m.binaryClosure.notClosed,fs.length-closed);
 for(const id of ["F005","F010","F026","F027","F029","F042"])assert.equal(m.failures.find(f=>f.id===id)?.scientificRisk,"P0_SCIENTIFIC","critical scientific risk "+id);
}
test("T116 actual matrix has binary closure, immutable IDs, evidence and scientific severity",()=>{
 // The dedicated Phase5B folder is introduced only on the follow-on branch.
 const m=JSON.parse(readFileSync(matrixPath,"utf8"));
 validateClosure(m,parseRegister(doc));
});
test("T116 refuses premature closure, duplicates, omissions, count and risk drift",()=>{
 const original=JSON.parse(readFileSync(matrixPath,"utf8")),rows=parseRegister(doc);
 const bad=change=>{const m=structuredClone(original);change(m);assert.throws(()=>validateClosure(m,rows));};
 bad(m=>{m.failures.find(f=>f.id==="F027").closureStatus="CLOSED";});
 bad(m=>{const f=m.failures.find(f=>f.id==="F046");f.closureStatus="NOT_CLOSED";f.classification="PARTIAL_OR_OPEN";m.counts.narrowCorrected--;m.counts.partialOrOpen++;m.binaryClosure.closed--;m.binaryClosure.notClosed++;});
 bad(m=>{m.failures.find(f=>f.id==="F046").closureEvidence="owner authorization alone";});
 bad(m=>{const f=m.failures.find(f=>f.id==="F027");f.classification="NARROW_CORRECTION_RECORDED";f.closureStatus="CLOSED";f.closureEvidence=rows.find(r=>r[0]==="F027")[2];m.counts.narrowCorrected++;m.counts.partialOrOpen--;m.binaryClosure.closed++;m.binaryClosure.notClosed--;});
 bad(m=>{const f=m.failures.find(f=>f.id==="F048");f.classification="NARROW_CORRECTION_RECORDED";f.closureStatus="CLOSED";f.closureEvidence=rows.find(r=>r[0]==="F048")[2];m.counts.narrowCorrected++;m.counts.partialOrOpen--;m.binaryClosure.closed++;m.binaryClosure.notClosed--;});
 bad(m=>{m.failures[1]=structuredClone(m.failures[0]);});
 bad(m=>{m.failures.pop();});
 bad(m=>{m.binaryClosure.closed++;});
 bad(m=>{m.failures.find(f=>f.id==="F026").scientificRisk="OPERATIONAL";});
 bad(m=>{m.failures.find(f=>f.id==="F014").closureEvidence="budget approval only";});
 bad(m=>{m.failures.find(f=>f.id==="F009").closureEvidence="retention ACK only";});
 bad(m=>{m.failures.find(f=>f.id==="F035").closureEvidence="relay wake ACK only";});
 bad(m=>{m.failures.find(f=>f.id==="F022").closureEvidence="unsupported";});
 bad(m=>{m.failures.find(f=>f.id==="F032").implementations.pop();});
});

// T203: exercise the actual historical recurrence mappings against the
// current canonical register. Never generate a new scientific closure.
test("canonical projection is idempotent and restores omitted reciprocal/matrix links",()=>{
 const original=JSON.parse(readFileSync(matrixPath,"utf8"));
 assert.deepEqual(projectRecoveryRegister(doc,original),{register:doc,matrix:original});
 for(const [fid,iid] of [["F026","I057"],["F007","I176"]]){
  const matrix=structuredClone(original),f=matrix.failures.find(x=>x.id===fid);
  assert.ok(f.implementations.includes(iid));f.implementations=f.implementations.filter(x=>x!==iid);
  const damaged=doc.replace(new RegExp("^\\| "+fid+" \\|.*$","m"),line=>{
   const cols=line.split("|");cols[cols.length-2]=" "+refs(cols[cols.length-2]).filter(x=>x!==iid).join(", ")+" ";return cols.join("|");
  });
  const restored=projectRecoveryRegister(damaged,matrix);
  assert.deepEqual(restored,{register:doc,matrix:original});
  validateClosure(restored.matrix,parseRegister(restored.register));
 }
});
test("projection refuses missing explicit F metadata, dropped links, and closure drift",()=>{
 const original=JSON.parse(readFileSync(matrixPath,"utf8"));
 const bad=fn=>{const m=structuredClone(original);fn(m);return m;};
 assert.throws(()=>projectRecoveryRegister(doc,bad(m=>m.failures.pop())),/explicit failure metadata/);
 assert.throws(()=>projectRecoveryRegister(doc,bad(m=>m.failures[0].implementations.push("I999"))),/existing link would be removed/);
 assert.throws(()=>projectRecoveryRegister(doc,bad(m=>m.failures[0].closureEvidence="unsupported")),/closed evidence drift/);
 assert.throws(()=>projectRecoveryRegister(doc,bad(m=>m.failures.find(f=>f.id==="F027").closureStatus="CLOSED")),/closure decision conflict/);
 const damaged=bad(m=>{m.counts.partialOrOpen=0;m.registerCounts.implementations=0;m.binaryClosure.notClosed=0;});
 assert.deepEqual(projectRecoveryRegister(doc,damaged),{register:doc,matrix:original});
});

/** Causal traceability, not a second runtime gate or a claim of historic
 * reproduction. Additional distinct W/H mechanisms have reviewed test
 * entrypoints; their actual incident attribution and scientific acceptance
 * remain in the canonical registers. */
const additionalCausalTestPaths=Object.freeze({
 "W063": [
  "tests/phase5b_source_diagnostics_v39.test.mjs",
  "tests/phase6_stored_source_child_dispatcher_v39.test.mjs"
 ],
 "W064": [
  "tests/phase5_conditional_bound_source_review_v39.test.ts",
  "tests/phase6_independent_nonpaid_pre_enrollment_v39.test.mjs"
 ],
 "W065": [
  "tests/phase5_cplusd_stage14_parallel_real_pg_v39.test.ts",
  "tests/phase5_cd_github_bounded_stage14_microburst_v39.test.ts"
 ],
 "W066": [
  "tests/phase6_private_restartable_later_enrollment_v39.test.ts",
  "tests/phase6_private_later_queue_roster_v39.test.ts"
 ],
 "W067": [
  "tests/phase6_private_expiry_clock_classes_v39.test.ts",
  "tests/phase6_closed_epoch_retirement_v39.test.mjs",
  "tests/phase6_day_epoch_signed_index_real_pg16_v39.mjs",
  "https://github.com/HKcode22/TravnrClockRelay/blob/fef0690827aec0a8d5fd16780dc0944e662db960/retention-recovery.test.mjs"
 ],
 "W068": [
  "tests/phase6_stored_post_child_dispatcher_v39.test.mjs",
  "tests/phase6_conditional_schedule_producer_integration_v39.test.ts",
  "tests/phase6_day_epoch_signed_index_once_v39.test.ts"
 ],
 "W069": [
  "tests/phase6_stored_post_child_dispatcher_v39.test.mjs",
  "tests/phase6_conditional_schedule_producer_v39.test.ts"
 ],
 "W070": [
  "tests/phase6_private_restartable_later_enrollment_v39.test.ts"
 ],
 "W071": [
  "tests/phase5_cd_github_bounded_stage14_microburst_v39.test.ts"
 ],
 "W072": [
  "tests/phase5_conditional_bound_source_review_v39.test.ts"
 ],
 "W073": [
  "tests/phase5_conditional_bound_source_review_v39.test.ts",
  "tests/phase6_standalone_t6_schedule_receipts_v39.test.ts"
 ],
 "W074": [
  "tests/phase6_autonomous_github_controller_heartbeat_v39.test.mjs",
  "tests/phase6_stored_source_child_dispatcher_v39.test.mjs"
 ],
 "W075": [
  "tests/phase7_post_preservation_bridge_v39.test.ts",
  "tests/phase7_conditional_schedule_settlement_pg16_v39.test.ts"
 ],
 "W076": [
  "tests/phase5b_conditional_review_timing_preview_v39.test.mjs",
  "tests/phase5_conditional_bound_source_review_v39.test.ts"
 ],
 "W077": [
  "tests/phase6b_adsb_live_worker_v39.test.mjs",
  "tests/phase6b_adsb_study_transport_v39.test.mjs"
 ],
 "W078": [
  "tests/phase6_rolling_parent_outcome_v39.test.mjs",
  "https://github.com/HKcode22/TravnrClockRelay/blob/fef0690827aec0a8d5fd16780dc0944e662db960/isolated/independent-wake.test.mjs"
 ]
});
test("UV021 W/H and S traceability: no lost historical F/T links or orphaned causal test entrypoints",()=>{
 const rows=parseRegister(doc);validateRegister(rows);
 const failures=rows.filter(r=>/^F\d{3}$/.test(r[0]));
 const components=rows.filter(r=>/^C\d{3}$/.test(r[0]));
 const tests=new Map(rows.filter(r=>/^T\d{3}$/.test(r[0])).map(r=>[r[0],r]));
 const causes=readFileSync(new URL("../data-collection/phase6/WHY_HOW_CAUSAL_REGISTER.md",import.meta.url),"utf8");
 const simplifications=readFileSync(new URL("../data-collection/phase5b/SIMPLIFICATION_REGISTER.md",import.meta.url),"utf8");
 const knownF=new Set(failures.map(r=>r[0]));
 const historical=causes.split("\n").filter(l=>/^\| F\d{3} \| \*\*W\d{3}\*\*/.test(l));
 assert.equal(historical.length,failures.length,"historical causal row count");
 const seen=new Set();
 for(const line of historical){
  const m=/^\| (F(\d{3})) \| \*\*W(\d{3})\*\*.*?\| \*\*H(\d{3})\*\*/.exec(line);
  assert.ok(m,"missing historical W/H pair");
  const [,f,number,w,h]=m;assert.ok(knownF.has(f));assert.ok(!seen.has(f),"duplicate historical "+f);seen.add(f);
  assert.equal(w,number);assert.equal(h,number);
  const linked=[...new Set(line.match(/\bT\d{3}\b/g)??[])];
  assert.ok(linked.length,"no historical test "+f);
  for(const t of linked)assert.ok(tests.has(t)&&refs(tests.get(t)[3]).includes(f),f+" mismatched "+t);
 }
  const ids=(doc,prefix)=>[...new Set([...doc.matchAll(new RegExp("\\b"+prefix+"\\d{3}\\b","g"))].map(m=>m[0]))].sort();
 const w=ids(causes,"W"),h=ids(causes,"H");
 const expected=[...failures.map(r=>"W"+r[0].slice(1)),...Object.keys(additionalCausalTestPaths)].sort();
 assert.deepEqual(w,expected,"unmapped W: update the causal test inventory, do not silently close");
 assert.deepEqual(h,expected.map(id=>"H"+id.slice(1)),"missing or unmapped H");
 for(const [id,files] of Object.entries(additionalCausalTestPaths)){
  assert.ok(files.length,id+" missing test paths");
  for(const path of files){
   if(/^https:\/\/github\\.com\/HKcode22\/TravnrClockRelay\/blob\/[a-f0-9]{40}\/(?:isolated\/)?[A-Za-z0-9_.-]+\\.test\\.mjs$/.test(path))continue;
   assert.ok(existsSync(new URL("../"+path,import.meta.url)),id+" missing "+path);
  }
 }
 for(const c of components)assert.ok([...tests.values()].some(t=>refs(t[5]).includes(c[0])),c[0]+" has no regression reference");
 const sRows=simplifications.split("\n").filter(l=>/^\| S\d{3} \|/.test(l));
 const sIds=sRows.map(l=>l.slice(2,6));
 assert.deepEqual(sIds,Array.from({length:40},(_,i)=>"S"+String(i+1).padStart(3,"0")));
 for(const line of sRows)for(const t of line.match(/\bT\d{3}\b/g)??[])assert.ok(tests.has(t),"unknown S regression "+t);
 const noExplicitT=sRows.filter(l=>!/\bT\d{3}\b/.test(l)).map(l=>l.slice(2,6));
 // Older S rows cite implementation families and specific release evidence
 // rather than explicit T identifiers. Report that traceability gap; don't
 // invent a behavioral pass or make absence a collection dependency.
 console.log(JSON.stringify({status:"CAUSAL_TRACEABILITY_INVENTORY_NOT_EXECUTION_PROOF",failureFamilies:failures.length,why:w.length,how:h.length,regressionIds:tests.size,components:components.length,simplifications:sRows.length,sWithoutExplicitT:noExplicitT}));
});
