import { spawnSync } from "node:child_process";

/** Files that can affect the published V39 server or its executable build. */
export const V39_BUILD_SOURCE_INPUTS = [
  "client",
  "server",
  "shared",
  "package.json",
  "package-lock.json",
  "scripts/build.ts",
  "scripts/v39_build_source_identity_v39.ts",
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
  if (git(["diff", "--quiet", source, "--", ...V39_BUILD_SOURCE_INPUTS], cwd).status !== 0) {
    throw new Error("V39_BUILD_SOURCE_PIN_MISMATCH");
  }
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
