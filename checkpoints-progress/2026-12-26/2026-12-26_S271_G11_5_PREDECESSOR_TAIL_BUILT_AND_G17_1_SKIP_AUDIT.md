# S271 — G11-5 predecessor-tail verifier built; G17-1 skipped-test audit (Dec 26 UTC)

Base: plan commit `948a13a5b26ac67dc4f14c5fc5ddf0581bbe250b`. Uncommitted work is
batched into one release cycle with the next Phase A tasks.

## G11-5 — `predecessorAuthorityTailVerified` (code done; value is time-gated)

`scripts/uv022-cycle2-review-candidate.mjs` gains a sixth optional argument
`predecessorTail={observedAtUtc,activeAuthorityUntilUtc}`. The flag is true
only if both are canonical ISO timestamps, the reading is not in the future
(60 s skew), the reading is at or after `cycle1LastServiceEndUtc`
(`2026-12-27T04:00:00.000Z`) and the predecessor authority's active-until is at
or after that same instant. This is the same tail rule the plan compiler
already enforces as `PREDECESSOR_TAIL`. The script reads no database or
network; the caller supplies a real clock reading and the authority's
active-until value. Omitted argument keeps the old false behavior.

Test added (`tests/uv022-cycle2-review-candidate.test.mjs`): false when absent;
false for a reading before Cycle 1 ends; false for an authority ending too early;
throws on future reading and on malformed input. Verified at 2026-12-26 11:08 UTC
(before the gate), so the true branch runs automatically after the gate. The
three tests in that file pass 3/3 with a private real-path `TMPDIR` (the
file's own private-parent check rejects macOS's symlinked default temp dir;
this is an environment artifact, not a code issue, and Linux CI is unaffected).

Remaining for G11-6: after 2026-12-27T04:00Z read the authority's active-until
from the read-only protected census and pass it with the clock reading.

## G17-1 — skipped-test audit (full offline suite, this head)

1442 tests, 1432 pass, 0 fail, 10 skipped (local macOS run). All ten are
condition-based skips, none is a hard `skip: true`:

| # | Test | Skip condition | Active where |
|---|---|---|---|
| 1-2 | C+D/P0 PG16 restricted sessions; two-process FIDS original | `UV022_SOURCE_FENCE_PG16_FIXTURE=1` | set at `uv022-offline.yml:465`, runs in the authentic PG16 job |
| 3-4 | I408/T405, I418/T415 SOURCE bridge | legacy native script and dispatch workflow absent | complete-main overlay job (clean branch intentionally omits them) |
| 5 | I409/T406 staged full-main tree | `.replit` absent | complete-main overlay tree |
| 6-7 | S075 named-child refusal; protected observer | `AGENTS.md` does not start with the legacy handoff banner | not active on this branch |
| 8-10 | S076 progress archive, work board, navigation | same banner condition | not active on this branch |

Finding (honest): skips 6-10 are never active on this branch, because the
condition tests for a banner that `AGENTS.md` no longer carries. They assert
the legacy repository layout, not UV022 behavior. They are recorded as
**legacy-layout tests that do not apply**, not fixed by weakening or forcing them.
Decision needed only if the owner wants them rewritten against the current
`AGENTS.md`; no live behavior depends on them.
