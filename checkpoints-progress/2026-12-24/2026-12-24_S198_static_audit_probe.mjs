// S198 static audit probe. Read-only: reads tracked source text, runs git ls-files, executes no project module.
// Static audit of tracked server/, scripts/, tests/ and workflows.
// Reads only; executes no repository code (no dynamic import of project modules).
import {readFileSync, existsSync} from "node:fs";
import {join, dirname, resolve, basename} from "node:path";
import {execFileSync} from "node:child_process";
import {builtinModules} from "node:module";
import {fileURLToPath} from "node:url";

const ROOT = fileURLToPath(new URL("../../", import.meta.url)).replace(/\/$/, "");
const git = (args) => execFileSync("git", args, {cwd: ROOT, encoding: "utf8", maxBuffer: 64 << 20}).split("\n").filter(Boolean);
const tracked = git(["ls-files"]);
const has = (f) => tracked.includes(f);
const read = (f) => readFileSync(join(ROOT, f), "utf8");
const codeFiles = tracked.filter((f) => /^(server|scripts|tests)\/.*\.(mjs|js|cjs)$/.test(f));
const srcFiles = tracked.filter((f) => /^(server|scripts)\/.*\.(mjs|js|cjs)$/.test(f));
const pkg = JSON.parse(read("package.json"));
const deps = new Set([...Object.keys(pkg.dependencies ?? {}), ...Object.keys(pkg.devDependencies ?? {})]);
const builtins = new Set(builtinModules.flatMap((m) => [m, m.replace(/^node:/, "")]));

const exportNames = (src) => {
  const names = new Set();
  let star = false;
  for (const m of src.matchAll(/export\s+(?:async\s+)?(?:function\*?|const|let|var|class)\s+([A-Za-z_$][\w$]*)/g)) names.add(m[1]);
  for (const m of src.matchAll(/export\s*\{([^}]*)\}/g)) {
    for (const part of m[1].split(",")) {
      const t = part.trim().replace(/^type\s+/, "");
      if (!t) continue;
      const alias = t.split(/\s+as\s+/);
      names.add((alias[1] ?? alias[0]).trim());
    }
  }
  if (/export\s*\*\s*from/.test(src)) star = true;
  if (/export\s+default\b/.test(src)) names.add("default");
  return {names, star};
};

const resolveLocal = (fromFile, spec) => {
  const base = resolve(dirname(join(ROOT, fromFile)), spec);
  const rel = base.slice(ROOT.length + 1);
  for (const c of [rel, rel + ".mjs", rel + ".js", rel + "/index.mjs", rel + "/index.js"]) {
    if (has(c)) return c;
  }
  return null;
};

const findings = {BROKEN_IMPORT: [], MISSING_PACKAGE: [], MISSING_EXPORT: [], BROKEN_DYNAMIC_IMPORT: []};
const importGraph = new Map();

for (const f of codeFiles) {
  const src = read(f);
  const stripped = src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:"'`])\/\/.*$/gm, "$1");
  const edges = [];
  const staticRe = /import\s+([\s\S]*?)\s+from\s+["']([^"']+)["']/g;
  const sideRe = /import\s+["']([^"']+)["']/g;
  const reexportRe = /export\s+(?:\*|\{[^}]*\})\s*from\s*["']([^"']+)["']/g;
  const dynRe = /import\(\s*["']([^"']+)["']\s*\)/g;
  const clauses = [];
  for (const m of stripped.matchAll(staticRe)) clauses.push({clause: m[1], spec: m[2]});
  for (const m of stripped.matchAll(sideRe)) clauses.push({clause: "", spec: m[1]});
  for (const m of stripped.matchAll(reexportRe)) clauses.push({clause: "{}", spec: m[1], reexport: true});
  for (const {clause, spec} of clauses) {
    if (spec.startsWith(".") || spec.startsWith("/")) {
      const target = resolveLocal(f, spec);
      if (!target) {
        findings.BROKEN_IMPORT.push(`${f} -> ${spec}`);
        continue;
      }
      edges.push(target);
      const named = [...clause.matchAll(/\{([^}]*)\}/g)].flatMap((m) => m[1].split(",")).map((x) => x.trim().replace(/^type\s+/, "")).filter(Boolean).map((x) => x.split(/\s+as\s+/)[0].trim());
      if (named.length && srcFiles.includes(target) || named.length && target.startsWith("tests/") === false && codeFiles.includes(target)) {
        const ex = exportNames(read(target));
        if (!ex.star) {
          for (const n of named) if (!ex.names.has(n)) findings.MISSING_EXPORT.push(`${f} imports ${n} from ${target}`);
        }
      }
    } else if (!builtins.has(spec) && !spec.startsWith("node:")) {
      const pkgName = spec.startsWith("@") ? spec.split("/").slice(0, 2).join("/") : spec.split("/")[0];
      if (!deps.has(pkgName)) findings.MISSING_PACKAGE.push(`${f} -> ${spec} (not in package.json)`);
    }
  }
  for (const m of stripped.matchAll(dynRe)) {
    const spec = m[1];
    if (spec.startsWith(".")) {
      if (!resolveLocal(f, spec)) findings.BROKEN_DYNAMIC_IMPORT.push(`${f} -> ${spec}`);
    }
  }
  importGraph.set(f, edges);
}

// Reference graph for orphans: which tracked files mention each source module by path or basename.
const textFiles = tracked.filter((f) => /\.(mjs|js|cjs|yml|yaml|json|md|sh)$/.test(f) && !f.startsWith("node_modules/") && !f.startsWith("checkpoints-progress/") && !f.startsWith("AGENTS") && !f.startsWith("GOVERNANCE") && !f.startsWith("HISTORY") && !f.includes("SOURCE_LIBRARY"));
const corpus = new Map(textFiles.map((f) => [f, read(f)]));
const orphanReport = [];
for (const f of srcFiles) {
  const name = basename(f);
  const stem = name.replace(/\.(mjs|js|cjs)$/, "");
  let inTests = 0, inWorkflows = 0, inCode = 0, inDocs = 0, inScripts = 0;
  for (const [g, text] of corpus) {
    if (g === f) continue;
    const hit = text.includes(f) || text.includes(name) || (stem.length > 6 && text.includes(stem));
    if (!hit) continue;
    if (g.startsWith("tests/")) inTests++;
    else if (g.startsWith(".github/")) inWorkflows++;
    else if (g.startsWith("scripts/") || g.startsWith("server/")) { inCode++; if (g.startsWith("scripts/")) inScripts++; }
    else inDocs++;
  }
  orphanReport.push({f, inTests, inWorkflows, inCode, inDocs});
}
const zeroRefs = orphanReport.filter((x) => x.inTests + x.inWorkflows + x.inCode + x.inDocs === 0);
const onlyTests = orphanReport.filter((x) => x.inTests > 0 && x.inWorkflows + x.inCode === 0);
const onlyDocs = orphanReport.filter((x) => x.inTests + x.inWorkflows + x.inCode === 0 && x.inDocs > 0);

// Broken path references in workflows, package.json and current governance docs.
const pathRe = /\b((?:scripts|server|tests|config|migrations|CURRENT_GOVERNANCE|TIERS)\/[A-Za-z0-9_./-]+\.(?:mjs|js|cjs|sh|sql|json|md|yml))\b/g;
const brokenRefs = [];
const refSources = tracked.filter((f) => f.startsWith(".github/workflows/") || f === "package.json" || f === "RUNBOOK_UV022_OWNER_S197.md" || f === "README.md" || f === "GOVERNANCE.md" || f.startsWith("CURRENT_GOVERNANCE/UV022_") || f.startsWith("CURRENT_GOVERNANCE/UV_") || f === "AGENTS.md");
for (const f of refSources) {
  const text = read(f);
  for (const m of text.matchAll(pathRe)) {
    const p = m[1].replace(/[.,;:)]+$/, "");
    if (!has(p) && !existsSync(join(ROOT, p))) brokenRefs.push(`${f}: ${p}`);
  }
}

// Silent-failure and fail-open patterns in code and workflows.
const patterns = {
  EMPTY_CATCH: /catch\s*(?:\([^)]*\))?\s*\{\s*\}/g,
  CATCH_RETURN_NULL: /catch\s*(?:\([^)]*\))?\s*\{\s*return\s+(?:null|false|undefined|\[\]|\{\})\s*;?\s*\}/g,
  OR_TRUE: /\|\|\s*true\b/g,
  DEV_NULL: /2>\s*\/dev\/null/g,
  CONTINUE_ON_ERROR: /continue-on-error:\s*true/g,
  TODO_FIXME: /\b(TODO|FIXME|XXX|HACK)\b/g,
  DEBUGGER: /\bdebugger\b/g,
};
const patternCounts = {};
for (const [name, re] of Object.entries(patterns)) {
  patternCounts[name] = [];
  for (const f of [...srcFiles, ...tracked.filter((x) => x.startsWith(".github/workflows/"))]) {
    const text = read(f);
    const n = [...text.matchAll(re)].length;
    if (n) patternCounts[name].push(`${f}:${n}`);
  }
}

// Destructive operations in server/scripts (inventory, not a verdict).
const destructiveRe = /\b(DELETE\s+FROM|TRUNCATE\s+|DROP\s+(?:TABLE|FUNCTION|SCHEMA|INDEX)|ALTER\s+TABLE|rmSync|unlinkSync|fs\.rm|rm\s+-rf)\b/g;
const destructive = [];
for (const f of srcFiles) {
  const text = read(f);
  const n = [...text.matchAll(destructiveRe)].length;
  if (n) destructive.push(`${f}:${n}`);
}

// Hardcoded secret shapes across tracked files (values are never printed, only file locations).
const secretRes = {
  PRIVATE_KEY_BLOCK: /-----BEGIN (?:RSA |EC |OPENSSH |ENCRYPTED |)PRIVATE KEY-----/,
  URL_WITH_PASSWORD: /postgres(?:ql)?:\/\/[^\s'"`:\/]+:[^\s'"`@\/]{4,}@/,
  GITHUB_TOKEN: /\b(?:ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{30,}\b|\bgithub_pat_[A-Za-z0-9_]{40,}\b/,
  AWS_KEY: /\bAKIA[0-9A-Z]{16}\b/,
  SLACK_TOKEN: /\bxox[baprs]-[A-Za-z0-9-]{20,}/,
  OPENAI_STYLE: /\bsk-[A-Za-z0-9]{32,}\b/,
};
const secretHits = [];
for (const f of tracked) {
  if (/\.(png|jpg|jpeg|gif|pdf|zip|gz|tgz|bin|sqlite|db)$/i.test(f)) continue;
  if (f.startsWith("node_modules/")) continue;
  let text;
  try { text = read(f); } catch { continue; }
  for (const [name, re] of Object.entries(secretRes)) {
    if (re.test(text)) secretHits.push(`${name} ${f}`);
  }
}

const summary = {
  trackedFiles: tracked.length,
  codeFiles: codeFiles.length,
  sourceFiles: srcFiles.length,
  importEdges: [...importGraph.values()].reduce((a, b) => a + b.length, 0),
  findings: Object.fromEntries(Object.entries(findings).map(([k, v]) => [k, v.length])),
};
console.log(JSON.stringify(summary, null, 1));
for (const [k, v] of Object.entries(findings)) {
  if (v.length) { console.log(`\n## ${k} (${v.length})`); for (const x of v.slice(0, 60)) console.log("  " + x); }
}
console.log(`\n## ZERO_REFERENCE_SOURCE (${zeroRefs.length})`);
for (const x of zeroRefs) console.log("  " + x.f);
console.log(`\n## ONLY_REFERENCED_BY_TESTS (${onlyTests.length})`);
for (const x of onlyTests) console.log("  " + x.f + " tests=" + x.inTests);
console.log(`\n## ONLY_REFERENCED_BY_DOCS (${onlyDocs.length})`);
for (const x of onlyDocs) console.log("  " + x.f + " docs=" + x.inDocs);
console.log(`\n## BROKEN_PATH_REFERENCES (${brokenRefs.length})`);
for (const x of brokenRefs.slice(0, 80)) console.log("  " + x);
console.log("\n## PATTERN_COUNTS");
for (const [k, v] of Object.entries(patternCounts)) console.log(`  ${k} (${v.length} files): ${v.slice(0, 25).join(", ")}`);
console.log(`\n## DESTRUCTIVE_OPS (${destructive.length} files)`);
for (const x of destructive) console.log("  " + x);
console.log(`\n## SECRET_SHAPE_HITS (${secretHits.length})`);
for (const x of secretHits.slice(0, 40)) console.log("  " + x);
