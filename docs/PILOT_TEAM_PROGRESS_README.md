# Pilot team engineering status — source-backed joint work

**Live evidence snapshot: December 21, 2026. Owner view.** GitHub branch `pilot` is our shared integration target; incoming teammates work in separate branches/PRs to avoid overwriting each other's work. This page does NOT guess contributors behind GitHub handles, and it isn't a copy of any private partner meeting documents.

| Area | Verified source/branch evidence | Next meaningful comparison |
|---|---|---|
| Joint original combined LightGBM | v2 and v3 trained model metadata and 163 distinct saved feature names, [feature atlas](PILOT_ALL_163_SAVED_FEATURES.md), original team [direction](../governance/TEAM_COMBINED_MODEL_DIRECTION.md). v2/v3 are preserved, not overwritten by 64 small research variants. | Need matched cancellation/material60 future as-of comparisons alongside DOT, honest flight coverage and 2h features. |
| Owner-side BTS/FAA/IEM experimental research | [16 original baseline LightGBM](https://github.com/HKcode22/ReplitTranvr/actions/runs/50775161273), [64 actual small matched experiments](https://github.com/HKcode22/ReplitTranvr/actions/runs/50779070366), complete [64 measured report](PILOT_REAL_64_MODEL_RESULTS.md). | Improve historical and operational features; avoid using already-exposed April data as a new sealed test. |
| Multi-season 34-month actual training | [Original completed 34month model #50011607358](https://github.com/HKcode22/ReplitTranvr/actions/runs/50011607358): scanned 20,002,715, capped 300k, fitted 210,674. [New separate cancellation/material60 and larger 800k research](PILOT_34MONTH_OWNER_EXPLAINER.md). | Compare separate-target, larger train population after actual CI. Protect Jul–Oct 2026 outcomes. |
| Larger historical multi-season CatBoost/LightGBM | [Original 21month CatBoost source #50572726947](https://github.com/HKcode22/ReplitTranvr/actions/runs/50572726947), [current 8 candidate LGBM workflow #50779982662](https://github.com/HKcode22/ReplitTranvr/actions/runs/50779982662). | Read actual completed report, repair CI if needed. |
| Mahid's GitHub pull request | [Open PR #1100](https://github.com/HKcode22/ReplitTranvr/pull/1100) by GitHub `mahidbma`, rules-engine refund/credit/airline agency limitations with cited source changes. **Open/unmerged** at snapshot. | Review rules and citations, run full CI, integrate only after correctness and team coordination. |
| Booking/mailbox teammate PR | [Open PR #1101](https://github.com/HKcode22/ReplitTranvr/pull/1101) by **Almurtada** (GitHub `raya-media`, confirmed by the owner), branch `claude/pilot-booking-mailbox`, inbox reading prototype. **Open/unmerged**, not activated. Human teammate identity confirmed by the project owner. | Verify real mailbox permission, PII handling, idempotency and no automatic customer mail before adopting. |
| Synthetic customer-advisor workflow | [Registered historical model + five-case advisor/ticket-rules demo CI #50775331026](https://github.com/HKcode22/ReplitTranvr/actions/runs/50775331026) PASS, [TravelPlex guide](PILOT_TRAVELPLEX_SHADOW_DEMO_READINESS.md). | Independent legally usable flight status and real partner acceptance still open. |

## Find an actual new checkpoint

**[Open `pilot/checkpoints/README.md` → most recent first](../checkpoints/README.md).** On December 21, **10:25 UTC = 2:25 AM Pacific**. Checkpoint files are immutable dated engineering commits; a pending CI cannot be marked passed retroactively. New code commits include a new file, while new CI completion and incoming *unmerged* teammate PRs should be summarized in the next snapshot with exact run/commit/PR links.

Check [pilot commit history](https://github.com/HKcode22/ReplitTranvr/commits/pilot/), [pilot GitHub Actions](https://github.com/HKcode22/ReplitTranvr/actions?query=branch%3Apilot), and [open incoming pilot PRs](https://github.com/HKcode22/ReplitTranvr/pulls?q=is%3Apr+is%3Aopen+base%3Apilot). Entries above are an as-of evidence snapshot, not an automatically updating dashboard.

The next owner checkpoint should include status by team workstream, the exact git HEAD and which available CI runs actually completed, model changes and measured results, blocked human-authorized actions, and updated Pacific/UTC times. No false certification of real TravelPlex production, paid AeroDataBox, GDS waiver/fare/seat or customer PII.


## Completed source research as of this evidence check

The previously pending [34-month 68-minute actual two-target study #50782161757](https://github.com/HKcode22/ReplitTranvr/actions/runs/50782161757) and [21-month CatBoost/LightGBM #50779982662](https://github.com/HKcode22/ReplitTranvr/actions/runs/50779982662) **have both passed**. Read the [per-source-fitted-population, per-model and false-review metrics](PILOT_GENUINE_MULTIYEAR_RESULTS_AND_CI_TRIAGE.md). No unmerged incoming team PR is treated as active or serving. In the team table, Almurtada is the owner-confirmed human collaborator represented by `raya-media`; Mahid is `mahidbma`.
