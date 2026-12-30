// S198 static integrity guards for the protected server/ and scripts/ code.
// They read source text only and execute no project module. They fail on a
// broken relative import, a named import that the target does not export, an
// undeclared package, a new silent empty catch, or a new destructive statement
// outside the reviewed list. The baselines live in this file; section 5 of
// checkpoints-progress/2026-12-24/2026-12-24_S198_FULL_GOVERNANCE_CODE_AUDIT.md
// classifies each empty catch.
import {test} from "node:test";
import assert from "node:assert/strict";
import {existsSync, readdirSync, readFileSync, statSync} from "node:fs";
import {dirname, join, relative, resolve, sep} from "node:path";
import {fileURLToPath} from "node:url";
import {builtinModules} from "node:module";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const walk = (dir) => readdirSync(join(ROOT, dir), {withFileTypes: true}).flatMap((e) => {
 const rel = join(dir, e.name);
 if (e.isDirectory()) return walk(rel);
 return /\.(mjs|js|cjs)$/.test(e.name) ? [rel.split(sep).join("/")] : [];
});
const sourceFiles = [...walk("server"), ...walk("scripts")];

// The complete-main overlay job runs this file inside .uv022-main, where the
// original main's own server/ and scripts/ files are also present. Those files
// are governed by the main tree's guards, not by this branch's reviewed lists,
// so the two source-scope ratchets run on the branch tree (the regression job).
// Every other guard runs in both places.
const IN_COMPLETE_MAIN_OVERLAY = import.meta.url.includes("/.uv022-main/");
const OVERLAY_SKIP = IN_COMPLETE_MAIN_OVERLAY && "complete-main overlay: source-scope ratchet runs on the branch tree";
const text = (f) => readFileSync(join(ROOT, f), "utf8");

const resolveLocal = (from, spec) => {
 const base = resolve(dirname(join(ROOT, from)), spec);
 for (const c of [base, base + ".mjs", base + ".js", base + "/index.mjs", base + "/index.js"]) {
  if (existsSync(c) && statSync(c).isFile()) return relative(ROOT, c).split(sep).join("/");
 }
 return null;
};

// Statement-level import parsing. Each statement must start a line, so a fixture
// string that merely contains an import keyword is not read as an import.
const importStatements = (src) => {
 const out = [];
 for (const m of src.matchAll(/^\s*import\s+([^;]*?)\s+from\s+["']([^"']+)["']/gm)) out.push({clause: m[1], spec: m[2], reexport: false});
 for (const m of src.matchAll(/^\s*import\s+["']([^"']+)["']/gm)) out.push({clause: "", spec: m[1], reexport: false});
 for (const m of src.matchAll(/^\s*export\s+(?:\*|\{[^}]*\})\s*from\s+["']([^"']+)["']/gm)) {
  out.push({clause: m[0].match(/\{[^}]*\}/)?.[0] ?? "", spec: m[1], reexport: true});
 }
 return out;
};
const namedOf = (clause) => [...clause.matchAll(/\{([^}]*)\}/g)]
 .flatMap((m) => m[1].split(","))
 .map((x) => x.trim().replace(/^type\s+/, ""))
 .filter(Boolean)
 .map((x) => x.split(/\s+as\s+/)[0].trim());
const hasDefaultBinding = (clause) => clause.replace(/\{[^}]*\}/g, "").replace(/\*\s*as\s+[\w$]+/g, "").replace(/,/g, "").trim().length > 0;

const exportsOf = (src) => {
 const names = new Set();
 for (const m of src.matchAll(/export\s+(?:async\s+)?(?:function\*?|const|let|var|class)\s+([A-Za-z_$][\w$]*)/g)) names.add(m[1]);
 for (const m of src.matchAll(/export\s*\{([^}]*)\}/g)) {
  for (const part of m[1].split(",")) {
   const t = part.trim().replace(/^type\s+/, "");
   if (!t) continue;
   const [a, b] = t.split(/\s+as\s+/);
   names.add((b ?? a).trim());
  }
 }
 if (/export\s+default\b/.test(src)) names.add("default");
 return {names, star: /export\s*\*\s*from/.test(src)};
};

test("the static audit reads a meaningful set of protected source files", () => {
 assert.ok(sourceFiles.length >= 100, `only ${sourceFiles.length} source files found`);
 assert.ok(sourceFiles.includes("server/collection/signed-day.mjs"));
 assert.ok(sourceFiles.includes("scripts/uv022-pre-attest-execution.mjs"));
 // A parser that silently matched nothing would pass every import test below.
 const statements = sourceFiles.reduce((n, f) => n + importStatements(text(f)).length, 0);
 assert.ok(statements >= 200, `only ${statements} import statements parsed`);
});

test("every relative import in server/ and scripts/ resolves to an existing file", () => {
 const broken = [];
 for (const f of sourceFiles) {
  for (const {spec} of importStatements(text(f))) {
   if (spec.startsWith(".") && !resolveLocal(f, spec)) broken.push(`${f} -> ${spec}`);
  }
 }
 assert.deepEqual(broken, []);
});

test("every named or default import from a local server/ or scripts/ module is exported by it", () => {
 const missing = [];
 for (const f of sourceFiles) {
  for (const {clause, spec, reexport} of importStatements(text(f))) {
   if (!spec.startsWith(".")) continue;
   const target = resolveLocal(f, spec);
   if (!target || !/^(server|scripts)\//.test(target)) continue;
   const ex = exportsOf(text(target));
   if (ex.star) continue;
   for (const n of namedOf(clause)) if (!ex.names.has(n)) missing.push(`${f} imports ${n} from ${target}`);
   if (!reexport && hasDefaultBinding(clause) && !ex.names.has("default")) missing.push(`${f} default-imports ${target}`);
  }
 }
 assert.deepEqual(missing, []);
});

test("every bare import in server/ and scripts/ is a Node builtin or a declared dependency", () => {
 const pkg = JSON.parse(readFileSync(join(ROOT, "package.json"), "utf8"));
 const declared = new Set([...Object.keys(pkg.dependencies ?? {}), ...Object.keys(pkg.devDependencies ?? {})]);
 const builtins = new Set(builtinModules.flatMap((m) => [m, m.replace(/^node:/, "")]));
 const undeclared = [];
 for (const f of sourceFiles) {
  for (const {spec} of importStatements(text(f))) {
   if (spec.startsWith(".") || spec.startsWith("/") || spec.startsWith("node:") || builtins.has(spec)) continue;
   const name = spec.startsWith("@") ? spec.split("/").slice(0, 2).join("/") : spec.split("/")[0];
   if (!declared.has(name)) undeclared.push(`${f} -> ${spec}`);
  }
 }
 assert.deepEqual(undeclared, []);
});

// Reviewed silent-catch baseline (S198). Each entry is a cleanup, release or
// best-effort reporting site already classified in the S198 audit. A new empty
// catch, or an increase in one of these, must be reviewed before it lands.
const EMPTY_CATCH_BASELINE = Object.freeze({
 "server/collection/one-wake.mjs": 1,
 "server/collection/original-lanes.mjs": 1,
 "server/collection/production.mjs": 3,
 "server/collection/signed-day.mjs": 1,
 "scripts/uv022-branch-existing-actors-readonly.mjs": 2,
 "scripts/uv022-operator-audit.mjs": 1,
 "scripts/uv022-primary-cycle-intent-scheduler.mjs": 1,
 "scripts/uv022-protected-sql-plan-candidate-readonly.mjs": 1,
 "scripts/uv022-readonly-role-catalog.mjs": 2,
});

test("empty catch blocks in server/ and scripts/ stay within the reviewed baseline", {skip: OVERLAY_SKIP}, () => {
 const re = /catch\s*(?:\([^)]*\))?\s*\{\s*\}/g;
 const over = [];
 for (const f of sourceFiles) {
  const n = [...text(f).matchAll(re)].length;
  const allowed = EMPTY_CATCH_BASELINE[f] ?? 0;
  if (n > allowed) over.push(`${f}: ${n} empty catch, reviewed baseline ${allowed}`);
 }
 assert.deepEqual(over, []);
});

test("the empty-catch baseline names only files that still exist and still contain one", () => {
 const re = /catch\s*(?:\([^)]*\))?\s*\{\s*\}/;
 const stale = Object.keys(EMPTY_CATCH_BASELINE).filter((f) => !existsSync(join(ROOT, f)) || !re.test(text(f)));
 assert.deepEqual(stale, []);
});

// Destructive statements are confined to reviewed files. Retention deletion is
// SQL-owned and must not be rewritten in JavaScript (register G05).
const DESTRUCTIVE = /\b(?:DELETE\s+FROM|TRUNCATE\s|DROP\s+(?:TABLE|FUNCTION|SCHEMA|INDEX|CONSTRAINT|TRIGGER)|ALTER\s+TABLE|CREATE\s+TRIGGER)\b|\brmSync\(|\bunlinkSync\(|\bfs\.rm\(|\brm\s+-rf\b/;
const DDL_EMITTERS = Object.freeze([
 "scripts/uv022-cycle-authority-history.mjs",
 "scripts/uv022-cycle-calendar-draw-namespace.mjs",
 "scripts/uv022-cycle-epoch-namespace.mjs",
 "scripts/uv022-cycle-authority-rollover-grant.mjs",
]);
const REVIEWED_DESTRUCTIVE = new Map([
  ["scripts/uv022-outcome-inputs.mjs", "replaces only its own runner-temporary inputs file for this run"],
  ["scripts/uv022-pre-attest-once.mjs", "removes only its own runner-temporary signed handoff after each pass"],
 ["scripts/uv022-notes-publish.mjs", "removes only expired rows of the two new research tables it writes"],
 ["scripts/uv022-coverage.mjs", "removes only expired rows of the coverage counts table it writes"],
 ["scripts/uv022-owner-research-tables.mjs", "creates a new schema only; its one DROP line is the undo note in the header comment"],
 ["scripts/uv022-cycle-turnover.mjs", "moves a finished cycle's day-numbered rows to history before removing them; refusals and exact restore proved on PostgreSQL"],
  ["scripts/uv022-blank-copied-times.mjs", "owner-switched: inside one transaction locks a table, switches its guards off, blanks only two time columns, restores them and rolls back on any other change; proved on PostgreSQL"],
 ["server/collection/closed-epoch-retirement.mjs", "fenced, exact closed-day retirement with inventory and count checks"],
 ["server/lib/disruption/phase6PrivateSourcePostReadOnce_v39.mjs", "ported from main: unlinks only the private 0600 packet file it just created with flag wx"],
 ...DDL_EMITTERS.map((f) => [f, "emits reviewed DDL text only; see the no-execution test"]),
]);

test("destructive SQL and filesystem statements appear only in reviewed files", {skip: OVERLAY_SKIP}, () => {
 const unexpected = sourceFiles.filter((f) => DESTRUCTIVE.test(text(f)) && !REVIEWED_DESTRUCTIVE.has(f));
 assert.deepEqual(unexpected, []);
});

test("the reviewed destructive list has no stale entries", () => {
 const stale = [...REVIEWED_DESTRUCTIVE.keys()].filter((f) => !existsSync(join(ROOT, f)) || !DESTRUCTIVE.test(text(f)));
 assert.deepEqual(stale, []);
});

test("the DDL emitters execute no SQL and start no process", () => {
 for (const f of DDL_EMITTERS) {
  assert.doesNotMatch(text(f), /\.query\(|\.execute\(|\bpsql\b|child_process|spawnSync|execFileSync|\bspawn\(/, f);
 }
});

// The private packet reader refuses to write unless this exact line exists.
test("the runner-only private packet folder is ignored by the exact line its reader requires", () => {
 assert.ok(text(".gitignore").split(/\r?\n/).includes("/data-collection/phase5/frozen/"));
});
