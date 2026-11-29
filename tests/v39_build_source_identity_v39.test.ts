import { spawnSync } from "node:child_process";
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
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

  it("rejects a valid ancestor whose executable inputs differ", () => {
    const root = makeRepo();
    const reviewed = git(root, ["rev-parse", "HEAD"]);
    writeFileSync(join(root, "server", "index.ts"), "export const version = 2;\n");
    expect(() => resolveBuildGitHead(reviewed, root)).toThrow("V39_BUILD_SOURCE_PIN_MISMATCH");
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
