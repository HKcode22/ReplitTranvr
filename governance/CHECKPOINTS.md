# Travnr pilot — engineering checkpoints, December 18 Pacific / December 19 UTC

**Single source of truth for current engineering evidence, not deployment authorization.** Every checkpoint distinguishes repository, GitHub CI, actual Replit workspace, source research and customer adoption. Increment the date and pin the exact SHA/run before calling anything verified. Never infer a model training run from `npm test`.

## C00 — confirmed historical research and partner demo
| Area | Evidence | Current claim |
|---|---|---|
| 34-month BTS 20,002,715 historical records / 1m comparison | [Real research run 50433523105](https://github.com/HKcode22/ReplitTranvr/actions/runs/50433523105), [permanent results](../reports/BTS_2024_2026_RICH_FEATURES.md) | Real CPU CatBoost/LightGBM ablations complete, no customer-ready T−6 model; rich fields did not reliably improve loss. |
| Same-tail delay propagation | [50455001973](https://github.com/HKcode22/ReplitTranvr/actions/runs/50455001973) | Retrospective association verified, final tail NOT known-as-of proof. |
| Historic TAF exploration | [50455002018](https://github.com/HKcode22/ReplitTranvr/actions/runs/50455002018) | Bounded forecast timestamps counted, 0 valid weather features qualified. |
| Current NOAA TAF/METAR | [50459433939](https://github.com/HKcode22/ReplitTranvr/actions/runs/50459433939) | Actual KSTL/KBOS current source receipt, 2+2 records; cannot invent past source receipts. |
| Synthetic Travelport-style file import | [50459586078](https://github.com/HKcode22/ReplitTranvr/actions/runs/50459586078) | Fictional email/PII-minimized local index passed; real mailbox, partner template and approval OPEN. |
| Pilot offline suite | [50459647374](https://github.com/HKcode22/ReplitTranvr/actions/runs/50459647374), exact old head `5a459f4` | Green on GitHub; user local 29-test run was older stale checkout. |

## C01 — active preview failure: user-supplied exact reproducible evidence
- **Git pull blocked:** untracked local `.replit` conflicts with tracked pilot `.replit`. Replit user output shows `Updating 3190843..5a459f4` followed by `Aborting`, hence the later 29-test run and 55 tiers were from old code.
- **Actual pilot Node model server:** registered model SHA `71aaaaa759f1e12363bb4878824d9ced5c64e2dfe9d2f72cefcb2b96a0d36a4b` verified and Node announced `0.0.0.0:8799`; local HTTP/Preview not independently checked in user's workspace.
- **Unrelated Run failure:** `./node_modules/.bin/tsx: No such file or directory` is an existing legacy Replit launch task, not the Node pilot entrypoint. Published `hamza-live` receiver pin inspection is separate and **not modified**.
- **Software remediation:** [safe workspace recovery](../scripts/recover-pilot-workspace.sh), [preview checker](../scripts/check-preview.mjs), [server `/healthz`](../server/demo-server.mjs), corrected [tracked `.replit`](../.replit), actual registry-backed GitHub preview smoke. Local Replit validation requires the owner's actual workspace sync and Run dropdown selection.
- **Operator instructions:** [REPLIT_PREVIEW_RECOVERY.md](../docs/REPLIT_PREVIEW_RECOVERY.md). Don't claim "preview fixed" until shell proof and Replit browser both work.

## Sunday December 20 minimum pass / blockers
1. **P0:** owner backup-and-fast-forward untracked config; `npm run checkpoint`, `npm run preview:check`, inspect port-8799 web preview.
2. **P0:** historical-score page and synthetic agency page render; public demo rejects private data. A separate private local booking example is tested without exposing loopback 8801 publicly.
3. **P0:** full pilot offline CI and dedicated real registered-model preview CI green at exact code HEAD; post real SHA/run links in the checkpoint.
4. **P1:** 2 synthetic email layouts tested; real TravelPlex template, receiving mailbox, privacy/consent, Travelport admin and sandbox credentials BLOCKED pending owner/vendor, no invented automatic intake.
5. **P1 research:** NOAA source semantics and original live schedule/previous-tail receipts remain OPEN. No extra full 9GB BTS run, GPU, paid provider, production DB or main/UV022 write merely to meet sprint day.

**Scientific boundary:** real T−24/T−6/T−90 input snapshots cannot be backfilled from final BTS rows. Three output families (cancellation, operated delay severity, direct material cancellation/≥60) remain the locked modeling plan. None is promoted as operational alerts. CI verifies code; Replit's selected Run workflow and browser Preview are user-workspace state.
