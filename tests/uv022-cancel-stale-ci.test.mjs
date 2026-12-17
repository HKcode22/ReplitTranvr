import test from "node:test";
import assert from "node:assert/strict";
import {selectStaleUv022Runs} from "../scripts/uv022-cancel-stale-ci.mjs";
const repo="HKcode22/ReplitTranvr",branch="phase6b/uv022-clean-restart";
const current="a".repeat(40),old="b".repeat(40);
const make=(id,head_sha,status,name="UV022 offline regression",head_branch=branch)=>({
 id,head_sha,status,name,head_branch,repository:{full_name:repo}});
test("S011: only old unstarted UV022 run IDs are eligible, not current HEAD or main",()=>{
 const rows=[make(1,old,"queued"),make(2,current,"queued"),make(3,old,"pending","UV022 focused offline CI"),
  make(4,old,"in_progress"),make(5,old,"completed"),make(6,old,"queued","P5 SOURCE"),
  make(7,old,"queued","UV022 offline regression","main"),
  {...make(8,old,"queued"),repository:{full_name:"other/repo"}},make(1,old,"queued")];
 assert.deepEqual(selectStaleUv022Runs(rows,current).map(x=>x.id),[1,3]);
});
test("F048: malformed run identity cannot silently reach a cancellation",()=>{
 assert.throws(()=>selectStaleUv022Runs([make(-1,old,"queued")],current),/RUN_IDENTITY/);
 assert.throws(()=>selectStaleUv022Runs([make(1,"bad","queued")],current),/RUN_IDENTITY/);
 assert.throws(()=>selectStaleUv022Runs([], "bad"),/SCOPE/);
 assert.throws(()=>selectStaleUv022Runs([null],current),/RUN_SHAPE/);
});
