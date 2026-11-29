import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { lstatSync, readFileSync } from "node:fs";
import { join } from "node:path";

/** Files that can affect the published V39 server or its executable build. */
export const V39_BUILD_SOURCE_INPUTS = [
  "client",
  "server",
  "shared",
  // Runtime server modules also import policy/adapter code from scripts.
  // Checking only the build entry point permits an unchanged server import
  // to bundle different dependency bytes under an older source identity.
  "scripts",
  "package.json",
  "package-lock.json",
  "vite.config.ts",
  "tsconfig.json",
  "postcss.config.js",
  "tailwind.config.ts",
  "components.json",
  "drizzle.config.ts",
];

function git(args: string[], cwd: string) {
  return spawnSync("git", args, {
    cwd,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "ignore"],
  });
}

function verifyBuildInputBytes(source: string, cwd: string): void {
  const tree = git(["ls-tree", "-r", "-z", source, "--", ...V39_BUILD_SOURCE_INPUTS], cwd);
  const indexed = git(["ls-files", "--cached", "-z", "--", ...V39_BUILD_SOURCE_INPUTS], cwd);
  if (tree.status !== 0 || indexed.status !== 0) {
    throw new Error("V39_BUILD_SOURCE_PIN_MISMATCH");
  }
  const entries = tree.stdout.split("\0").filter(Boolean).map((entry) => {
    const match = /^(100644|100755) blob ([a-f0-9]{40})\t(.+)$/s.exec(entry);
    // Symlinks and submodules can resolve executable bytes outside this
    // source tree. No such runtime-input authority is commissioned here.
    if (!match) throw new Error("V39_BUILD_SOURCE_NONREGULAR");
    return { mode: match[1], oid: match[2], path: match[3] };
  });
  const sourcePaths = entries.map((entry) => entry.path).sort();
  const indexPaths = indexed.stdout.split("\0").filter(Boolean).sort();
  if (sourcePaths.join("\0") !== indexPaths.join("\0")) {
    throw new Error("V39_BUILD_SOURCE_PIN_MISMATCH");
  }

  const checkedDirectories = new Set<string>();
  for (const entry of entries) {
    const parts = entry.path.split("/");
    if (parts.some((part) => !part || part === "." || part === "..")) {
      throw new Error("V39_BUILD_SOURCE_NONREGULAR");
    }
    try {
      for (let depth = 1; depth < parts.length; depth++) {
        const directory = join(cwd, ...parts.slice(0, depth));
        if (!checkedDirectories.has(directory)) {
          if (!lstatSync(directory).isDirectory()) throw new Error("nonregular");
          checkedDirectories.add(directory);
        }
      }
      const fullPath = join(cwd, entry.path);
      const stat = lstatSync(fullPath);
      if (!stat.isFile()) throw new Error("nonregular");
      const executable = (stat.mode & 0o111) !== 0;
      if (executable !== (entry.mode === "100755")) {
        throw new Error("mismatch");
      }
      const bytes = readFileSync(fullPath);
      // Hash the actual bytes consumed by the build without Git clean/smudge
      // filters or index trust flags. Smudged LFS/runtime files deliberately
      // fail closed unless a separate content-verification path is reviewed.
      const actual = createHash("sha1").update(`blob ${bytes.length}\0`).update(bytes).digest("hex");
      if (actual !== entry.oid) throw new Error("mismatch");
    } catch (error) {
      if (error instanceof Error && error.message === "nonregular") {
        throw new Error("V39_BUILD_SOURCE_NONREGULAR");
      }
      throw new Error("V39_BUILD_SOURCE_PIN_MISMATCH");
    }
  }
}

/**
 * Resolve an honest source commit for the published bundle.
 *
 * A supplied pin is accepted only when it is a real ancestor commit and the
 * current build inputs are byte-identical to that commit. Builds without an
 * available Git checkout cannot claim a verifiable source commit.
 */
export function resolveBuildGitHead(
  explicitValue: string | undefined,
  cwd = process.cwd(),
): string {
  const explicit = String(explicitValue ?? "").trim().toLowerCase();
  if (explicit && !/^[a-f0-9]{40}$/.test(explicit)) {
    throw new Error("V39_BUILD_GIT_HEAD_INVALID");
  }

  const headResult = git(["rev-parse", "HEAD"], cwd);
  const head = headResult.status === 0 ? headResult.stdout.trim().toLowerCase() : "";
  if (!/^[a-f0-9]{40}$/.test(head)) {
    throw new Error("V39_BUILD_GIT_METADATA_REQUIRED");
  }

  const source = explicit || head;
  if (git(["cat-file", "-e", `${source}^{commit}`], cwd).status !== 0) {
    throw new Error("V39_BUILD_GIT_HEAD_NOT_A_COMMIT");
  }
  if (git(["merge-base", "--is-ancestor", source, head], cwd).status !== 0) {
    throw new Error("V39_BUILD_GIT_HEAD_NOT_ANCESTOR");
  }
  verifyBuildInputBytes(source, cwd);
  const untracked = git(
    // Include ignored files too: they are absent from the source commit but
    // can still affect a local build. Collapse wholly untracked directories
    // so ignored dependency trees are reported without walking every file.
    ["ls-files", "--others", "--directory", "--no-empty-directory", "--", ...V39_BUILD_SOURCE_INPUTS],
    cwd,
  );
  if (untracked.status !== 0 || untracked.stdout.trim()) {
    throw new Error("V39_BUILD_SOURCE_UNTRACKED");
  }
  return source;
}
