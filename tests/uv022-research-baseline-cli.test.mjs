import {test} from "node:test";
import assert from "node:assert/strict";
import {spawnSync} from "node:child_process";
import {writeFileSync,mkdtempSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {runConditionalBaselineFromBytes} from "../scripts/uv022-research-baseline-cli.mjs";
const now="2026-12-24T00:00:00.000Z",end="2027-01-01T00:00:00.000Z";
const id=n=>"12345678-1234-4234-8234-"+String(n).padStart(12,"0");
function fixture(){
 const row=(n,day,target,value)=>({groupId:id(n),releaseRowId:id(n+100),cohortBucket:day,featureBuckets:{bucket_a:value},missingness:{bucket_a:value===null},qualityFlags:0,target});
 return {schema:"v39.uv022.p7-conditional-development-input.v1",contractSha256:"a".repeat(64),profileSha256:"b".repeat(64),conditionalPolicySha256:"c".repeat(64),targetName:"provider_schedule_revision_abs_ge_15_min",primaryHorizon:"T-6h",assessment:"FIRST_T_PLUS_2H",researchExpiryUtc:end,features:[{name:"bucket_a",bucketCount:2}],train:[row(1,0,0,0),row(2,2,0,0),row(3,3,1,1),row(4,19,1,1),row(5,18,0,null)],validation:[row(6,20,0,0),row(7,24,1,1)]};
}
const envelope=()=>({format:"v39.uv022.synthetic-baseline-fixture.v1",fixture:fixture()});
test("G17/P7-0 CLI path runs the existing core and prints no private model",()=>{
 const report=runConditionalBaselineFromBytes(Buffer.from(JSON.stringify(envelope())),now);
 assert.equal(report.status,"P7_CONDITIONAL_BASELINE_CORE_EXECUTED_NOT_RELEASE");
 assert.equal(report.trainingAuthorized,false);assert.equal(report.modelReleaseAuthorized,false);
 assert.equal(Object.keys(report).includes("privateModel"),false);
 assert(JSON.stringify(report).length>0);
});
test("G17/P7-0 CLI subprocess reads a file and prints only the public report",()=>{
 const dir=mkdtempSync(join(tmpdir(),"uv022-baseline-cli-"));
 try{
  const path=join(dir,"input.json");
  writeFileSync(path,JSON.stringify(envelope()));
  const out=spawnSync(process.execPath,["scripts/uv022-research-baseline-cli.mjs",path,now],{encoding:"utf8"});
  assert.equal(out.status,0,out.stderr);
  const report=JSON.parse(out.stdout);
  assert.equal(report.status,"P7_CONDITIONAL_BASELINE_CORE_EXECUTED_NOT_RELEASE");
  assert.equal(report.train.rows,5);assert.equal(report.validation.rows,2);
  assert.equal(Object.keys(report).includes("privateModel"),false);
 }finally{rmSync(dir,{recursive:true,force:true})}
});
test("G17/P7-0 CLI rejects malformed or oversized input and relative paths",()=>{
 assert.throws(()=>runConditionalBaselineFromBytes(Buffer.from("not json"),now),/UV022_BASELINE_CLI_JSON/);
 assert.throws(()=>runConditionalBaselineFromBytes(Buffer.alloc(0),now),/UV022_BASELINE_CLI_INPUT_SIZE/);
 assert.throws(()=>runConditionalBaselineFromBytes(Buffer.from(JSON.stringify(fixture())),now),/UV022_BASELINE_CLI_SYNTHETIC_ENVELOPE/);
 assert.throws(()=>runConditionalBaselineFromBytes(Buffer.from(JSON.stringify({format:"wrong",fixture:fixture()})),now),/UV022_BASELINE_CLI_SYNTHETIC_ENVELOPE/);
 const out=spawnSync(process.execPath,["scripts/uv022-research-baseline-cli.mjs","relative.json",now],{encoding:"utf8"});
 assert.equal(out.status,2);assert.match(out.stderr,/UV022_BASELINE_CLI_USAGE/);
});
