# Phase 6B Cycle 2 — not yet commissioned

**There is no independently signed Cycle 2 calendar or actual Cycle 2 paid authority in this repository.** Do not substitute Cycle 1's original signed day plans or change their 31-day SHA pins. Do not create a new actual date by automatically adding 31 calendar days; the original Phase 6B design explicitly permits nonconsecutive physical days and requires predeclared draws.

An **unsigned candidate** may be audited offline with `node scripts/uv022-cycle2-proposal-preflight.mjs <draft.json> 2026-12-27T04:00:00.000Z`. A valid candidate must contain exactly 31 future nonoverlapping parent windows and chronological 20 train / 5 validation / 6 test partitions. This audit never sets `paidGo=true` or produces a scientifically signed manifest.

To commission Cycle 2 after the first cycle, the existing reviewed prospective calendar solver, independent signer/manifest, real rights, provider/category UTC budgets, model cutoffs, no replay, source and PRE/POST roles, and separate cycle-specific database identities and retention must be tied together in a tested successor runtime. There must be only one active approved paid production scheduler; the existing isolated external Cron relay is the intended caller, not an extra hidden scheduler. The final genuinely reviewed Cycle 2 signed documents and effective expiry/valid-from must replace this planning-only gap before actual Cycle 2 work begins.

**Current state: NOT READY for automatic Cycle 2 rollover.** Reference: `checkpoints-progress/2026-12-22/2026-12-22_2205_PST_S103_CYCLE_CLOCK_CORRECTION.md`.

## Owner-directed planning focus (Dec 25 Pacific)

UV022 engineering focus has moved to Cycles 2 and 3. Cycle 1 D01–D31 is historical material for later Phase 7B eligibility review, preserving original partitions and actual missingness. The existing C2 geometry below remains review-only. Its January 2–February 14 candidate dates are not a selected live calendar. The proposed seed is not independently witnessed. Do not change candidate dates, produce a new package from elapsed input, or begin C2 until current frame, independent calendar/seed, rights, category and UTC-day budget, STOP, predecessor-tail transition, retention and exact runtime commissioning are accepted.

Use [`../SUCCESSOR_CYCLES_2_3_PLAN.md`](../SUCCESSOR_CYCLES_2_3_PLAN.md) for the sequence and C3 planning boundary. C3 has no date map or airport identities yet.


S147 adds `unsigned-date-geometry.json`: exact original historical five-pair solver proposal, Jan 2–Feb 14 2027, 31 dates. Historical eligibility is not current authorization; 21 ordinary airport identities remain unselected, no seed or treatment assignment and no approved C2 budget/rights. S148 adds native original-source parity to the existing offline complete-main job. Candidate dates are conditional on actual predecessor authority tail and current eligible frame; never silently activate. 

## S217 — owner-side unsigned native package materialization

The native compiler now supports an offline file-based command on Node 24. It consumes a real JSON object with exactly the existing compiler input keys (geometry, expectedGeometrySha256, predecessor, stage, envelope, timing, expectedStageInputSha256, expectedShapeEnvelopeSha256, expectedTimingJsonSha256), and an independently supplied SHA-256 of those exact file bytes. The package directory must be new under an owner-private 0700 parent. It contains 31 exact native plan files, the seven-category budget candidate and an unsigned hash manifest written last. No output is signed, installed or automatically activated. Never use the synthetic test input or commit protected candidate contents. A past draw/acquisition deadline is refused; the original geometry needs current independent approval. The command does not replace the independent frame, seed/treatment and rights/budget review.

```bash
# Run only when the actual review input and separate digest exist.
node scripts/uv022-cycle2-native-plan-compiler.mjs --unsigned-package \
  "$HOME/UV022_C2_REVIEW/actual-input.json" "$REVIEWED_INPUT_SHA256" \
  "$HOME/UV022_C2_REVIEW/unsigned-candidate"
```

If an interrupted output directory has no final manifest, treat it as incomplete; use a new private directory after reviewing the cause. Do not upload any candidate as live signed authority.

S220 corrects the matched-treatment compiler: 21 ordinary days must be 4h, and each of the five fixed pairs has one control and the original designated alternative (three split, two six-hour). The branch helper `buildCycleTwoTreatmentEnvelopeCandidate` reproduces the original solver's seed-to-order calculation over the exact date geometry. Supply a genuinely frozen and independently witnessed prospective seed after pair/contrast/eligibility freeze; it does not choose a new seed or approve a calendar. A successful template count cannot conceal incorrect treatment assignment.

S221 adds a read-only owner-side current frame eligibility check, `scripts/uv022-cycle2-frame-readonly.mjs --once <geometry-file> <exact-JSON-digest>`. Use only the existing temporary Replit shell, never GitHub owner credentials. It does not select ordinary airports, establish rights, choose a seed, or authorize a calendar. The existing historical frame evidence is reused for schema, not presented as current eligibility.

S223: actual owner current frame evidence accepted; see `historical-budget-sensitivity-REVIEW_ONLY.json` for all 32 treatment orders under historical cost assumptions. Not a budget grant or selected seed.

S233 freezes a single prospective proposed seed (not independently witnessed) and generates the actual 31 native **unsigned review-only** plans and dated budget in offline CI. Uses current owner frame and historical original timing/cost basis, actual draft hashes, no invented ordinary site selections. The candidate artifact is for review, never production. Rights, current quota, independent review, actual predecessor tail and rollover remain open.

S235: verify the exact extracted review package against this branch's frozen inputs with `node scripts/uv022-cycle2-review-candidate.mjs --verify /absolute/path/to/extracted-package` on Node 24 without provider or database credentials. The result includes the actual manifest SHA-256 and exact file count. This verifies bytes, not independent approval; elapsed packages remain historical evidence and cannot be generated again for prospective use. CI explicitly reports an elapsed-generation hold without blocking unrelated software regression.
