import {test} from "node:test";
import assert from "node:assert/strict";
import {formatQueueDensitySummary,formatCommittedClaimSummary,formatCommittedPreTiming,formatNativeStage14Lanes} from "./stage14-queue-density-report.mjs";
const rows=()=>["V0087_UNSCOPED","V0092_SIGNED_ROSTER"].flatMap(selection=>
 [50,100,250,500].flatMap(density=>[1,2,4,8,16].map(lanes=>({
  selection,density,lanes,waves:5,samples:lanes*5,
  claimTransactionP95Ms:2,claimTransactionP99Ms:3,minimumCutoffMarginMs:100,
  waitingLocksObservedAfterClaim:0
 }))));
test("C+D: queue summary renders all bounded cells without source data",()=>{
 const input=rows();input[0].raw="private source";
 const output=formatQueueDensitySummary(input);
 assert.match(output,/V0092_SIGNED_ROSTER/);assert.ok(!output.includes("private source"));
 assert.match(output,/exclude Stage14 writer commits/);
 assert.equal(output.split("\n").filter(l=>l.startsWith("| V")).length,40);
});
test("committed claim summary requires every lane and excludes source payloads",()=>{
 const cells=()=>[1,2,4,8,16].map(lanes=>({lanes,waves:5,samples:lanes*5,
  commitP95Ms:2,commitP99Ms:3,minimumCutoffMarginMs:100,
  independentReadbackP95Ms:4,independentReadbackP99Ms:5,minimumReadbackCutoffMarginMs:90}));
 const input=cells();input[0].raw="private source";
 const output=formatCommittedClaimSummary(input);
 assert.match(output,/include COMMIT/);assert.match(output,/Independent readback/);assert.ok(!output.includes("private source"));
 assert.equal(output.split("\n").filter(l=>/^\| [0-9]/.test(l)).length,5);
 assert.throws(()=>formatCommittedClaimSummary(cells().slice(1)),/COMMIT_REPORT_SCOPE/);
 const duplicate=cells();duplicate[1]=duplicate[0];
 assert.throws(()=>formatCommittedClaimSummary(duplicate),/COMMIT_REPORT_DUPLICATE/);
 const invalid=cells();invalid[0].commitP99Ms=1;
 assert.throws(()=>formatCommittedClaimSummary(invalid),/COMMIT_REPORT_ROW/);
 const badReadback=cells();badReadback[0].minimumReadbackCutoffMarginMs=0;
 assert.throws(()=>formatCommittedClaimSummary(badReadback),/COMMIT_REPORT_ROW/);
});
test("C+D: incomplete, duplicate and malformed benchmark cells are refused",()=>{
 assert.throws(()=>formatQueueDensitySummary(rows().slice(1)),/REPORT_SCOPE/);
 const duplicate=rows();duplicate[1]=duplicate[0];
 assert.throws(()=>formatQueueDensitySummary(duplicate),/REPORT_DUPLICATE/);
 for(const change of [{selection:"unsafe|value"},{claimTransactionP95Ms:NaN},{samples:0}]){
  const input=rows();Object.assign(input[0],change);
  assert.throws(()=>formatQueueDensitySummary(input),/REPORT_ROW/);
 }
});

test("native PRE timing reports separate writer, commit and verified cutoff margin",()=>{
 const timing={writeFunctionMs:2,commitMs:3,independentReadbackMs:4,
  readbackCutoffMarginMs:100,readbackExpiryMarginMs:200,raw:"private source"};
 const output=formatCommittedPreTiming(timing);
 assert.match(output,/COMMIT/);assert.match(output,/not a concurrent writer-density/);
 assert.ok(!output.includes("private source"));
 for(const patch of [{commitMs:NaN},{readbackCutoffMarginMs:0},{readbackExpiryMarginMs:-1}])
  assert.throws(()=>formatCommittedPreTiming({...timing,...patch}),/PRE_TIMING_REPORT_ROW/);
});

test("native writer lane report preserves held outcomes and refuses inconsistent totals",()=>{
 const cells=()=>[1,2,4,8,16].map(lanes=>({lanes,attempted:lanes,verified:lanes,
  serializationAborts:0,identityLockAborts:0,elapsedMs:10,commitReadbackP95Ms:4,
  commitReadbackP99Ms:5,minimumCutoffMarginMs:100}));
 const input=cells();Object.assign(input[0],{verified:0,serializationAborts:1,
  commitReadbackP95Ms:null,commitReadbackP99Ms:null,minimumCutoffMarginMs:null,raw:"private source"});
 const output=formatNativeStage14Lanes(input);
 assert.match(output,/Serialization aborts/);assert.match(output,/\| 1 \| 1 \| 0 \| 1 \|/);
 assert.ok(!output.includes("private source"));
 assert.throws(()=>formatNativeStage14Lanes(input.slice(1)),/NATIVE_LANES_SCOPE/);
 const invalid=cells();invalid[0].verified=0;
 assert.throws(()=>formatNativeStage14Lanes(invalid),/NATIVE_LANES_ROW/);
 const duplicate=cells();duplicate[1]=duplicate[0];
 assert.throws(()=>formatNativeStage14Lanes(duplicate),/NATIVE_LANES_DUPLICATE/);
});
