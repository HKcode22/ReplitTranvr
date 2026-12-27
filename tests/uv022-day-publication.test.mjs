import test from "node:test";
import assert from "node:assert/strict";
import {execFileSync} from "node:child_process";
import {fileURLToPath} from "node:url";

// The package and runner import TypeScript libraries, so they run under tsx.
test("cycle package and day runner against the real Cycle 2 package",()=>{
 const out=execFileSync(process.execPath,["--import","tsx",fileURLToPath(new URL("./day-publication-cases.mjs",import.meta.url))],
  {cwd:fileURLToPath(new URL("..",import.meta.url)),encoding:"utf8"});
 assert.match(out,/DAY_PUBLICATION_CASES_PASS/);
});
