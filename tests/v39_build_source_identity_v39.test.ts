import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdtempSync, mkdirSync, renameSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { resolveBuildGitHead } from "../scripts/v39_build_source_identity_v39";

const roots: string[] = [];

function makeRepo(): string {
  const root = mkdtempSync(join(tmpdir(), "v39-build-source-"));
  roots.push(root);
  mkdirSync(join(root, "server"), { recursive: true });
  mkdirSync(join(root, "docs"), { recursive: true });
  writeFileSync(join(root, "server", "index.ts"), "export const version = 1;\n");
  writeFileSync(join(root, "package.json"), "{\"name\":\"fixture\"}\n");
  writeFileSync(join(root, "docs", "note.md"), "first\n");
  git(root, ["init", "--quiet"]);
  git(root, ["config", "user.name", "V39 test"]);
  git(root, ["config", "user.email", "v39-test@example.invalid"]);
  git(root, ["add", "server", "package.json", "docs"]);
  git(root, ["commit", "--quiet", "-m", "fixture baseline"]);
  return root;
}

function git(cwd: string, args: string[]): string {
  const result = spawnSync("git", args, { cwd, encoding: "utf8" });
  if (result.status !== 0) throw new Error(result.stderr || `git ${args.join(" ")} failed`);
  return result.stdout.trim();
}

afterEach(() => {
  for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true });
});

describe("V39 build source identity", () => {
  it("uses the checkout head only when all tracked build inputs match it", () => {
    const root = makeRepo();
    const head = git(root, ["rev-parse", "HEAD"]);
    expect(resolveBuildGitHead(undefined, root)).toBe(head);
  });

  it("accepts a reviewed ancestor pin after documentation-only commits", () => {
    const root = makeRepo();
    const reviewed = git(root, ["rev-parse", "HEAD"]);
    writeFileSync(join(root, "docs", "note.md"), "documentation update\n");
    git(root, ["add", "docs/note.md"]);
    git(root, ["commit", "--quiet", "-m", "documentation only"]);
    expect(resolveBuildGitHead(reviewed, root)).toBe(reviewed);
  });

  it("retains the reviewed runtime pin after an owner-tooling-only amendment", () => {
    const root = makeRepo();
    mkdirSync(join(root, "review-tools"));
    writeFileSync(join(root, "review-tools", "owner.mjs"), "export const ownerProcedure = 1;\n");
    git(root, ["add", "review-tools"]);
    git(root, ["commit", "--quiet", "-m", "owner tooling baseline"]);
    const reviewed = git(root, ["rev-parse", "HEAD"]);
    writeFileSync(join(root, "review-tools", "owner.mjs"), "export const ownerProcedure = 2;\n");
    git(root, ["add", "review-tools"]);
    git(root, ["commit", "--quiet", "-m", "owner tooling only"]);
    expect(resolveBuildGitHead(reviewed, root)).toBe(reviewed);
    writeFileSync(join(root, "server", "index.ts"), "export const version = 2;\n");
    expect(() => resolveBuildGitHead(reviewed, root)).toThrow("V39_BUILD_SOURCE_PIN_MISMATCH");
  });

  it("rejects a valid ancestor whose executable inputs differ", () => {
    const root = makeRepo();
    const reviewed = git(root, ["rev-parse", "HEAD"]);
    writeFileSync(join(root, "server", "index.ts"), "export const version = 2;\n");
    expect(() => resolveBuildGitHead(reviewed, root)).toThrow("V39_BUILD_SOURCE_PIN_MISMATCH");
  });

  it.each(["--assume-unchanged", "--skip-worktree"])("rejects source changes hidden by %s", (flag) => {
    const root = makeRepo();
    const reviewed = git(root, ["rev-parse", "HEAD"]);
    git(root, ["update-index", flag, "server/index.ts"]);
    writeFileSync(join(root, "server", "index.ts"), "export const version = 2;\n");
    // This is the exact false-negative that the source guard must not trust.
    expect(git(root, ["diff", "--name-only", reviewed, "--", "server/index.ts"])).toBe("");
    expect(() => resolveBuildGitHead(reviewed, root)).toThrow("V39_BUILD_SOURCE_PIN_MISMATCH");
  });

  it("rejects changed raw bytes hidden by a Git clean filter", () => {
    const root = makeRepo();
    writeFileSync(join(root, ".gitattributes"), "server/index.ts filter=normalize\n");
    git(root, ["config", "filter.normalize.clean", "sed s/2/1/g"]);
    git(root, ["config", "filter.normalize.smudge", "cat"]);
    git(root, ["add", ".gitattributes"]);
    git(root, ["commit", "--quiet", "-m", "normalizing filter fixture"]);
    const reviewed = git(root, ["rev-parse", "HEAD"]);
    expect(resolveBuildGitHead(reviewed, root)).toBe(reviewed);
    writeFileSync(join(root, "server", "index.ts"), "export const version = 2;\n");
    // Run the clean filter explicitly through staging. Newer Git versions
    // can report a racy same-size worktree write as dirty before filtering.
    // The committed/index bytes must match while the raw worktree differs.
    git(root, ["add", "server/index.ts"]);
    expect(git(root, ["diff", "--name-only", reviewed, "--", "server/index.ts"])).toBe("");
    expect(() => resolveBuildGitHead(reviewed, root)).toThrow("V39_BUILD_SOURCE_PIN_MISMATCH");
  });

  it("rejects tracked symlinks resolving runtime source outside the tree", () => {
    const root = makeRepo();
    rmSync(join(root, "server", "index.ts"));
    writeFileSync(join(root, "outside.ts"), "export const version = 1;\n");
    symlinkSync("../outside.ts", join(root, "server", "index.ts"));
    git(root, ["add", "server/index.ts"]);
    git(root, ["commit", "--quiet", "-m", "symlink fixture"]);
    const reviewed = git(root, ["rev-parse", "HEAD"]);
    writeFileSync(join(root, "outside.ts"), "export const version = 2;\n");
    expect(git(root, ["diff", "--name-only", reviewed, "--", "server/index.ts"])).toBe("");
    expect(() => resolveBuildGitHead(reviewed, root)).toThrow("V39_BUILD_SOURCE_NONREGULAR");
  });

  it("rejects replacing a tracked source directory with a symlink", () => {
    const root = makeRepo();
    const reviewed = git(root, ["rev-parse", "HEAD"]);
    renameSync(join(root, "server"), join(root, "external-server"));
    symlinkSync("external-server", join(root, "server"));
    expect(() => resolveBuildGitHead(reviewed, root)).toThrow("V39_BUILD_SOURCE_NONREGULAR");
  });

  it("rejects submodule build inputs without separate verified content authority", () => {
    const root = makeRepo();
    const parent = git(root, ["rev-parse", "HEAD"]);
    git(root, ["update-index", "--add", "--cacheinfo", `160000,${parent},server/dependency`]);
    git(root, ["commit", "--quiet", "-m", "gitlink fixture"]);
    expect(() => resolveBuildGitHead(undefined, root)).toThrow("V39_BUILD_SOURCE_NONREGULAR");
  });

  it("fails closed on smudged LFS runtime bytes instead of trusting a pointer blob", () => {
    const root = makeRepo();
    const bytes = "export const version = 1;\n";
    const oid = createHash("sha256").update(bytes).digest("hex");
    const pointer = `version https://git-lfs.github.com/spec/v1\noid sha256:${oid}\nsize ${Buffer.byteLength(bytes)}\n`;
    writeFileSync(join(root, "server", "index.ts"), pointer);
    git(root, ["add", "server/index.ts"]);
    git(root, ["commit", "--quiet", "-m", "LFS pointer fixture"]);
    const reviewed = git(root, ["rev-parse", "HEAD"]);
    writeFileSync(join(root, "server", "index.ts"), bytes);
    expect(() => resolveBuildGitHead(reviewed, root)).toThrow("V39_BUILD_SOURCE_PIN_MISMATCH");
  });

  it("rejects staged runtime additions absent from the source pin", () => {
    const root = makeRepo();
    const reviewed = git(root, ["rev-parse", "HEAD"]);
    writeFileSync(join(root, "server", "extra.ts"), "export const extra = true;\n");
    git(root, ["add", "server/extra.ts"]);
    expect(() => resolveBuildGitHead(reviewed, root)).toThrow("V39_BUILD_SOURCE_PIN_MISMATCH");
  });

  it("rejects a changed runtime dependency imported from scripts", () => {
    const root = makeRepo();
    mkdirSync(join(root, "scripts"));
    writeFileSync(join(root, "scripts", "runtime-policy.ts"), "export const limit = 6;\n");
    writeFileSync(join(root, "server", "index.ts"), 'export { limit } from "../scripts/runtime-policy";\n');
    git(root, ["add", "server", "scripts"]);
    git(root, ["commit", "--quiet", "-m", "runtime script dependency"]);
    const reviewed = git(root, ["rev-parse", "HEAD"]);
    expect(resolveBuildGitHead(reviewed, root)).toBe(reviewed);

    writeFileSync(join(root, "scripts", "runtime-policy.ts"), "export const limit = 12;\n");
    expect(() => resolveBuildGitHead(reviewed, root)).toThrow("V39_BUILD_SOURCE_PIN_MISMATCH");
  });

  it("rejects an ignored script dependency absent from the claimed commit", () => {
    const root = makeRepo();
    mkdirSync(join(root, "scripts"));
    writeFileSync(join(root, ".gitignore"), "scripts/local-runtime-policy.ts\n");
    writeFileSync(join(root, "server", "index.ts"), 'export { limit } from "../scripts/local-runtime-policy";\n');
    git(root, ["add", ".gitignore", "server"]);
    git(root, ["commit", "--quiet", "-m", "uncommitted runtime script fixture"]);
    writeFileSync(join(root, "scripts", "local-runtime-policy.ts"), "export const limit = 12;\n");
    expect(() => resolveBuildGitHead(undefined, root)).toThrow("V39_BUILD_SOURCE_UNTRACKED");
  });

  it("rejects non-commit and non-ancestor 40-character declarations", () => {
    const root = makeRepo();
    const tree = git(root, ["rev-parse", "HEAD^{tree}"]);
    const unrelatedCommit = git(root, ["commit-tree", tree, "-m", "unrelated source"]);
    expect(() => resolveBuildGitHead("f".repeat(40), root)).toThrow("V39_BUILD_GIT_HEAD_NOT_A_COMMIT");
    expect(() => resolveBuildGitHead("not-a-sha", root)).toThrow("V39_BUILD_GIT_HEAD_INVALID");
    expect(() => resolveBuildGitHead(unrelatedCommit, root)).toThrow("V39_BUILD_GIT_HEAD_NOT_ANCESTOR");
  });

  it("rejects untracked build inputs and builds without Git metadata", () => {
    const root = makeRepo();
    const head = git(root, ["rev-parse", "HEAD"]);
    writeFileSync(join(root, "server", "untracked.ts"), "export const hidden = true;\n");
    expect(() => resolveBuildGitHead(head, root)).toThrow("V39_BUILD_SOURCE_UNTRACKED");

    const noGit = mkdtempSync(join(tmpdir(), "v39-build-no-git-"));
    roots.push(noGit);
    expect(() => resolveBuildGitHead("a".repeat(40), noGit)).toThrow("V39_BUILD_GIT_METADATA_REQUIRED");
  });

  it("rejects ignored files that could affect the build despite being absent from Git", () => {
    const root = makeRepo();
    writeFileSync(join(root, ".gitignore"), "server/ignored.ts\n");
    git(root, ["add", ".gitignore"]);
    git(root, ["commit", "--quiet", "-m", "ignore local source fixture"]);
    const head = git(root, ["rev-parse", "HEAD"]);
    writeFileSync(join(root, "server", "ignored.ts"), "export const hidden = true;\n");
    expect(() => resolveBuildGitHead(head, root)).toThrow("V39_BUILD_SOURCE_UNTRACKED");
  });
});
