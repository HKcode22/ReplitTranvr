import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {REQUIRED,PAUSED,switchCheck} from "../scripts/uv022-switch-check.mjs";
const yml=readFileSync(new URL("../.github/workflows/phase6-private-transport-two-login-readonly-manual.yml",import.meta.url),"utf8");

test("a switch that is missing or wrong is named, and its value is not",()=>{
 const on={...REQUIRED,...Object.fromEntries(PAUSED.map(k=>[k,"1"]))};
 assert.deepEqual(switchCheck(on).notMet,[]);
 const r=switchCheck({...on,V39_P5_REST_UNIT_PRICE_APPROVED:"private-text",P5_CD_GH_PRE_STOP:"1"});
 assert.deepEqual(r.notMet,["V39_P5_REST_UNIT_PRICE_APPROVED","P5_CD_GH_PRE_STOP"]);
 assert.ok(!JSON.stringify(r).includes("private-text"));
 assert.deepEqual(switchCheck({...REQUIRED}).notMet,[]);
});

// The complete-main job pairs this test with main's older workflow file.
test("every approval switch a job reads is covered by the check and passed to it",{skip:import.meta.url.includes("/.uv022-main/")},()=>{
 // Set by the cycle package to 1 or 0 as the settings say, so not a fixed value.
 const byPackage=new Set(["P5_CD_GH_STANDALONE_LATER_APPROVED"]);
 const used=new Set([...yml.matchAll(/secrets\.([A-Z0-9_]+(?:APPROVED|ARMED|SIGNED|REVIEWED|STOP))\b/g)].map(m=>m[1]));
 const known=new Set([...Object.keys(REQUIRED),...PAUSED]);
 assert.deepEqual([...used].filter(k=>!known.has(k)&&!byPackage.has(k)),[]);
 const step=yml.slice(yml.indexOf("- name: Check every approval switch"),yml.indexOf("node scripts/uv022-switch-check.mjs"));
 for(const k of known)assert.ok(step.includes(`${k}: \${{ secrets.${k} }}`),k);
 // Secrets worth "0" and "1" would hide those digits in the report's own log.
 const report=yml.slice(yml.indexOf("  protected-branch-collection-yield:"),yml.indexOf("  protected-branch-switch-check:"));
 assert.ok(report.length>500);
 for(const k of known)assert.ok(!report.includes(`secrets.${k} `),k);
});
