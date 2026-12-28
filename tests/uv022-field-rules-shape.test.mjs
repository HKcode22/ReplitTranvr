import test from "node:test";
import assert from "node:assert/strict";
import {preservationPolicyShape} from "../server/collection/cycle-package.mjs";
import {PRE_FEATURE_SOURCES} from "../server/collection/pre.mjs";

test("the stored rules are reported for all sixteen features, by name only",()=>{
 const all=Object.keys(PRE_FEATURE_SOURCES);
 const dispositions=[{field:all[0],disposition:"REVIEWED_DERIVED_BUCKET",secretRule:"x"},{field:all[6],disposition:"LONG_TERM_RIGHTS_REQUIRED"}];
 const shape=preservationPolicyShape(Buffer.from(JSON.stringify({dispositions})).toString("base64"));
 assert.equal(all.length,16);
 assert.deepEqual(shape.featuresRulesAllow,[all[0]]);
 assert.deepEqual(shape.featuresNeedingRights,[all[6]]);
 assert.equal(shape.featuresWithNoRule.length,14);
 assert.ok(!JSON.stringify(shape).includes("secretRule"));
});
