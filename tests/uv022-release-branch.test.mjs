import test from "node:test";
import assert from "node:assert/strict";
import {readdirSync,readFileSync} from "node:fs";
import {RELEASE_BRANCH,RELEASE_REF} from "../scripts/uv022-release-branch.mjs";
import {renamed} from "../scripts/uv022-rename-release-branch.mjs";

const dir=new URL("../.github/workflows/",import.meta.url);

test("every branch written in a workflow is the configured one",{skip:import.meta.url.includes("/.uv022-main/")},()=>{
 let seen=0;
 for(const name of readdirSync(dir)){
  const text=readFileSync(new URL(name,dir),"utf8");
  for(const [ref] of text.matchAll(/refs\/heads\/phase6b\/[a-z0-9-]+/g)){assert.equal(ref,RELEASE_REF,name);seen++}
 }
 assert.ok(seen>50);
});

test("a script takes the name from the setting, not from its own text",()=>{
 const scripts=new URL("../scripts/",import.meta.url);
 for(const name of readdirSync(scripts))
  if(/\.(mjs|sh)$/.test(name))assert.equal(readFileSync(new URL(name,scripts),"utf8").includes(RELEASE_BRANCH),false,name);
});

test("a rename covers the plain, encoded and escaped forms",()=>{
 const from="phase6b/old-name",to="phase6b/new-name";
 assert.equal(renamed("a phase6b/old-name b phase6b%2Fold-name c phase6b\\/old-name",from,to),
  "a phase6b/new-name b phase6b%2Fnew-name c phase6b\\/new-name");
});
