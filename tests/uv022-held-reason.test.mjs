import test from "node:test";
import assert from "node:assert/strict";
import {heldReason} from "../scripts/uv022-held-reason.mjs";

test("a held job names its fixed code and place",()=>{
 const e=Error("UV022_SIGNED_DAY_POST_SUPPLY_DRAFT");
 e.stack="Error: x\n    at need (file:///w/server/collection/signed-day.mjs:12:3)";
 assert.deepEqual(heldReason(e),{status:"UV022_HELD_REASON",reason:"UV022_SIGNED_DAY_POST_SUPPLY_DRAFT",at:"server/collection/signed-day.mjs:12"});
});
test("a message or code that could carry a value is never repeated",()=>{
 const e=Object.assign(Error('password authentication failed for user "someone"'),{code:"28P01"});
 const out=heldReason(e);
 assert.equal(out.reason,"NOT_A_FIXED_CODE");assert.equal(out.code,"28P01");
 assert.ok(!JSON.stringify(out).includes("someone"));
 assert.deepEqual(heldReason(undefined),{status:"UV022_HELD_REASON",reason:"NOT_A_FIXED_CODE"});
});
