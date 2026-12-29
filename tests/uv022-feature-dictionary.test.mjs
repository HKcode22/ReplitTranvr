// The dictionary is documentation the code must not drift away from.
import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {FEATURE_NAMES} from "../server/collection/pre.mjs";
import {DERIVED_FIELDS} from "../server/collection/derived-features.mjs";

const read=p=>readFileSync(new URL(p,import.meta.url),"utf8");
const d=JSON.parse(read("../config/phase6b/feature-dictionary.json"));
const all=[...d.planned,d.label,...d.candidates];

test("the planned inputs are exactly the code's 16 names",()=>{
 assert.deepEqual(d.planned.map(x=>x.id).sort(),[...FEATURE_NAMES].sort());
});
test("the 50 candidates are all there, once, with every column filled",()=>{
 assert.equal(d.candidates.length,50);
 assert.equal(new Set(all.map(x=>x.id)).size,all.length);
 assert.equal(new Set(d.candidates.map(x=>x.name)).size,50);
 for(const x of all)for(const key of ["name","family","state","source","rights","knowable","definition"])assert.ok(x[key],x.id+" "+key);
 for(const x of all){assert.ok(d.states[x.state],x.state);assert.ok(d.rights[x.rights],x.rights);if(x.sameAs)assert.ok(FEATURE_NAMES.includes(x.sameAs),x.sameAs);}
});
test("what the dictionary calls filled is what the software fills",()=>{
 const filled=d.planned.filter(x=>x.state==="in_records").map(x=>x.id);
 assert.equal(filled.length,6);
 for(const name of DERIVED_FIELDS)assert.ok(filled.includes(name),name);
 assert.equal(d.planned.filter(x=>["in_records","allowed_not_filled"].includes(x.state)).length,10);
});
test("the readable table lists every entry",()=>{
 const md=read("../checkpoints-progress/UV022_FEATURE_DICTIONARY.md");
 for(const x of all)assert.ok(md.includes("`"+x.id+"`"),x.id);
});
test("a proposed input marked as noted beside the record is in a registry file",()=>{
 const registered=new Set(["","-2","-history","-reference","-faa","-3"].flatMap(n=>JSON.parse(read("../config/phase6b/extended-features"+n+".json")).features.map(f=>f.name)));
 for(const x of d.candidates)if(x.extra_input)assert.ok(registered.has(x.extra_input),x.name);
});
