import test from "node:test";
import assert from "node:assert/strict";
import {existsSync,readFileSync} from "node:fs";
const native=new URL("../scripts/v39_phase6_private_source_one_original_child_github_v39.mjs",import.meta.url);
const workflow=new URL("../.github/workflows/phase5-one-signed-day-source-child-dispatch.yml",import.meta.url);
test("I408/T405: exact main integration selects SOURCE once without an extra dispatcher",{skip:!existsSync(native)||!existsSync(workflow)},()=>{
 const src=readFileSync(native,"utf8"),yml=readFileSync(workflow,"utf8");
 const selection=src.indexOf('selectUv022StoredSourceRoute(env,gate)==="UV022_PROTECTED_SOURCE"');
 const oldReader=src.indexOf("let admittedEnv=env;");
 const originalChild=src.lastIndexOf("runP6OneSourceThroughExistingP5ChildAdmission");
 assert.ok(selection>0&&selection<oldReader&&oldReader<originalChild);
 assert.match(src,/return await runUv022StoredSourceChild\(env,gate\)/);
 assert.match(src,/UV022_PROTECTED_SOURCE_HOLD_NO_REPLAY/);
 assert.match(src,/out\.githubOutputWritten!==true/);
 const step=yml.split("- name: Authenticate real private PG16 signed index and query, then ORIGINAL one-physical-GET child")[1]?.split("- name: Independently read actual committed native candidates")[0];
 assert.ok(step?.includes("UV022_PROTECTED_ROLE_PLAN_BASE64:")&&step.includes("UV022_PROTECTED_ROLE_PLAN_SHA256:"));
 assert.equal(yml.split("UV022_PROTECTED_ROLE_PLAN_BASE64:").length-1,1);
 assert.equal(yml.split("UV022_PROTECTED_ROLE_PLAN_SHA256:").length-1,1);
 assert.match(yml,/node scripts\/v39_phase5b_conditional_derived_exec_v39\.mjs npx --no-install tsx scripts\/v39_phase6_private_source_one_original_child_github_v39\.mjs/);
});

// The staged native child must not report a protected hold as success.
test("I418/T415: native protected SOURCE hold fails the child without retry",{skip:!existsSync(native)||!existsSync(workflow)},()=>{
 const src=readFileSync(native,"utf8"),yml=readFileSync(workflow,"utf8");
 const mark="if(out.uv022ExecutionHold===true)process.exitCode=2;";
 const entry=src.slice(src.lastIndexOf('if(process.env.P6_PRIVATE_SOURCE_CHILD_RUNTIME_ENTRYPOINT'));
 assert.ok(entry.indexOf(mark)>entry.indexOf("console.log(JSON.stringify(out));"));
 assert.ok(entry.indexOf(mark)<entry.indexOf("}).catch("));
 const guard=new Function("out","process",mark);
 for(const [out,expected] of [[{uv022ExecutionHold:true},2],[{uv022ExecutionHold:false},0],[{providerNoContent:true},0],[{providerNoContent:false},0]]){
  const mock={exitCode:0};guard(out,mock);assert.equal(mock.exitCode,expected);
 }
 for(const name of ["Independently read actual committed native candidates","Review and publish later PRE"]){
  const step=yml.slice(yml.indexOf("- name: "+name));
  assert.ok(step.startsWith("- name: "+name));
  assert.match(step.split("\n").slice(0,5).join("\n"),/success\(\)/);
 }
});
