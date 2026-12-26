# S208 — revert S207's test-gate removal; CI caught a real break

Date: 2026-12-25, about 08:45 UTC. This does not rewrite S207; it corrects it going forward.

## 1. What happened

S207 removed the `AGENTS.md.startsWith("> **MANDATORY NEXT-GPT CONTINUATION HANDOFF")` gate from 5 tests
(2 in `tests/uv022-branch-admission-observations.test.mjs`, 3 in `tests/uv022-checkpoints-progress.test.mjs`),
having verified all 5 pass against this branch's own tree. They do. Exact-head CI (run `51756053099`) then
failed the `complete-main-offline` job: `not ok 869/870/997/998`.

## 2. Root cause

`complete-main-offline` runs the entire test suite a second time with `working-directory: .uv022-main` - a
disposable copy of `main` at a pinned SHA, onto which only a fixed allow-list of paths is overlaid from
this branch (`server/collection`, `scripts`, `tests`, `migrations`, specific `config/phase6b` paths,
`GOVERNANCE.md`, `CURRENT_GOVERNANCE` - see `.github/workflows/uv022-offline.yml:187`).
`.github/workflows/*` and `checkpoints-progress/*` are deliberately not on that list. So inside
`.uv022-main`, the S075 tests parse `main`'s older, structurally different workflow YAML, and the S076
tests look for a `checkpoints-progress/` directory that does not exist there at all (confirmed:
`git ls-tree -r --name-only 7c17d960b1188ae5ef48dc0cb3021007d9402016 -- checkpoints-progress` returns
nothing). The stale-header gate, however indirect, was the thing keeping these 5 tests skipped in that
second context. It was not dead weight.

## 3. What I did

Reverted both test files to their exact content at the S205 commit (`89aab85f5cf78af392e79bacb7da4d6ff1efaf39`,
via `git show <sha>:<path>`), confirmed locally that all 5 tests go back to skipping, confirmed no other
file changed, and am pushing this as a new commit on top - not an amend of the S207 commit, not a
force-push. Governance check passes locally before commit.

## 4. Corrected classification of the 5 S075/S076 tests

They are legitimately delegated, the same category as the two PG16-fixture tests and the `.replit`-gated
test - just via a more awkward, easily-misread proxy condition (an AGENTS.md header string) instead of a
direct check on the thing that actually differs between the two run contexts. A cleaner gate exists in
principle (e.g. `!existsSync("checkpoints-progress")` for the S076 three, and something that detects the
disposable-overlay context directly for the S075 two) and would be a real, bounded improvement - but
redesigning it correctly, without repeating this exact mistake, needs more care than a live release cycle
under deadline pressure should get. Not attempted here.

## 5. Verification before this commit

- `git diff` against the S205 commit for both test files: empty (exact revert).
- `node scripts/uv022-verify-governance.mjs`: passes.
- Will confirm via exact-head CI after push, same as every other commit this session: all four jobs,
  including `complete-main-offline`, must go green before the relay pin moves.

## 6. Standing lesson

Before changing a test's skip condition, check every CI job that runs that test file, not just the one
this branch's own tree satisfies - a gate that looks stale in one context can be load-bearing in another.
Candidate addition to AGENTS.md if this pattern recurs; not added yet, since this is the first time it's
come up.
