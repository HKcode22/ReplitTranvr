import test from "node:test";
import assert from "node:assert/strict";
import {traceRecord} from "../scripts/uv022-record-trace.mjs";
import {datasetManifest} from "../scripts/uv022-phase7b-dataset.mjs";

const row={releaseRowId:"a",horizon:"T-6h",split:"train",studyDay:1,features:{x:"1"},extended:{y:2},label:1,labelSealed:false,labelStatus:["MATCHED"]};

test("a record with every link is complete, and a gap is named",()=>{
 assert.equal(traceRecord([row],{receipts:1,overdue:0}).status,"UV022_TRACE_COMPLETE");
 assert.deepEqual(traceRecord([{...row,label:null,extended:null}],{receipts:0,overdue:2}).missing,
  ["signed_receipt","extra_inputs","label","source_deletion"]);
 assert.equal(traceRecord([{...row,labelSealed:true}],{receipts:1,overdue:0}).status,"UV022_TRACE_NO_RECORD_YET");
});

test("the same rows give the same release identity whenever exported",()=>{
 const summary={model:{inputColumns:2,inputContractSha256:"c".repeat(64)}};
 const make=(createdAtUtc,rows=[row])=>datasetManifest({text:JSON.stringify(rows),summary,rows,codeSha:"f".repeat(40),createdAtUtc});
 assert.equal(make("2027-01-01").releaseId,make("2027-02-01").releaseId);
 assert.notEqual(make("2027-01-01").releaseId,make("2027-01-01",[{...row,label:0}]).releaseId);
});
