import {test} from "node:test";
import assert from "node:assert/strict";
import {formatQueueDensitySummary} from "./stage14-queue-density-report.mjs";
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
test("C+D: incomplete, duplicate and malformed benchmark cells are refused",()=>{
 assert.throws(()=>formatQueueDensitySummary(rows().slice(1)),/REPORT_SCOPE/);
 const duplicate=rows();duplicate[1]=duplicate[0];
 assert.throws(()=>formatQueueDensitySummary(duplicate),/REPORT_DUPLICATE/);
 for(const change of [{selection:"unsafe|value"},{claimTransactionP95Ms:NaN},{samples:0}]){
  const input=rows();Object.assign(input[0],change);
  assert.throws(()=>formatQueueDensitySummary(input),/REPORT_ROW/);
 }
});
