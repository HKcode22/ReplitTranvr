import test from "node:test";
import assert from "node:assert/strict";
import {T24_WORDINGS,isT24WordingPair,isT24Class} from "../server/collection/t24-wording.mjs";

test("each wording is accepted only as a pair",()=>{
 const [off,on]=T24_WORDINGS;
 for(const w of T24_WORDINGS){assert.ok(isT24WordingPair(w.schema,w.missingT24Class));assert.ok(isT24Class(w.missingT24Class))}
 assert.equal(isT24WordingPair(off.schema,on.missingT24Class),false);
 assert.equal(isT24WordingPair(on.schema,off.missingT24Class),false);
 assert.equal(isT24Class("PRESENT"),false);
});
