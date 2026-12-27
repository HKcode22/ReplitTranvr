import test from "node:test";
import assert from "node:assert/strict";
import {execFileSync} from "node:child_process";
import {existsSync} from "node:fs";
import {fileURLToPath} from "node:url";

// The package and runner import TypeScript libraries, so they run under tsx.
// The additive complete-main overlay keeps main's older calendar writer, which
// cannot read Cycle 2's treatment order. Production runs from this branch.
const overlay=!existsSync(new URL("../.github/workflows/uv022-offline.yml",import.meta.url));

test("cycle package and day runner against the real Cycle 2 package",{skip:overlay},()=>{
 const out=execFileSync(process.execPath,["--import","tsx",fileURLToPath(new URL("./day-publication-cases.mjs",import.meta.url))],
  {cwd:fileURLToPath(new URL("..",import.meta.url)),encoding:"utf8"});
 assert.match(out,/DAY_PUBLICATION_CASES_PASS/);
});
