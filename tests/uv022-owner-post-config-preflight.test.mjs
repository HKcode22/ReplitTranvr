import {test} from "node:test";
import assert from "node:assert/strict";
import {parsePostConfig,postConfigNames,validatePostConfig} from "../scripts/uv022-owner-post-config-preflight.mjs";
const seven=postConfigNames.map(k=>k+"=abc").join("\n");
test("G10 owner preflight refuses unrelated or duplicate credential names and empty templates",()=>{
 assert.throws(()=>parsePostConfig("AERODATABOX_API_KEY=abc"),/UNEXPECTED_OR_DUPLICATE_NAME/);
 assert.throws(()=>parsePostConfig(seven+"\nDATABASE_URL=abc"),/UNEXPECTED_OR_DUPLICATE_NAME/);
 assert.throws(()=>parsePostConfig(seven+"\n"+postConfigNames[0]+"=abc"),/UNEXPECTED_OR_DUPLICATE_NAME/);
 assert.throws(()=>parsePostConfig("# template"),/REQUIRED_NAMES_MISSING/);
 assert.throws(()=>parsePostConfig(seven.replace("=abc","=")),/VALUE_FORMAT/);
 assert.equal(Object.keys(parsePostConfig(seven)).length,7);
 assert.throws(()=>validatePostConfig(seven,"a".repeat(40)),/CODE_PIN/);
});
