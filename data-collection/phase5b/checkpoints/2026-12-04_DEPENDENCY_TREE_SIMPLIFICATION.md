# December 4, 2026 — dependency tree simplification candidate

**Scope:** Repository-wide dependency cleanup on the existing draft PR #1007 branch `phase5b/s012-standalone-t6-runtime`. This is a measurable cleanup candidate, not a newly assigned S/F/I/T/C ID or a claimed parent-tier closure. Source code commit: `e97115d67c8804870fd87bc6388008f31d6bc407`; reviewed V6 source pin commit: `877e4d716ddb328c7995ff15462311c7ccb67b0f`.

## Changes and measured reduction

- Removed six unused direct production dependencies: `@duffel/components`, `@jridgewell/trace-mapping`, `framer-motion`, `next-themes`, `react-icons`, and `tw-animate-css`. Their unreachable package subtrees were removed from the lockfile.
- Moved Drizzle ORM/Zod and their schema adapter packages to compatible current major releases. Updated form generics and server validation paths for Zod 4 input/output types and issue reporting.
- Updated semver-compatible production and development packages, deduplicated the lockfile, and applied non-breaking `npm audit fix` updates. No dependency override was added.
- Against the PR #1007 base `b6cd719484a103a6f17f13d97be2316b8ce748fe`, the lockfile went from 932 to 838 installed-package entries: 105 entries removed and 11 added (94 fewer net). Direct production dependencies went from 82 to 76.
- The production audit moved from 44 findings (13 high) on the initial candidate to 5 moderate findings, with no high or critical findings. The complete dependency audit now reports 7 moderate findings, 0 high, 0 critical. The remaining findings are the used Replit object-storage/Google Cloud storage chain (`retry-request`, `teeny-request`, `uuid`) and Tailwind Typography's pinned selector parser. The available `--force` Typography remediation downgrades the active plugin to 0.5.4; that breaking downgrade was not applied. The used Replit storage SDK remains necessary and its audit entry has no fix available.

## Verification

- `npm run v39:typecheck -- --pretty false` passed.
- `npm run v39:test:full -- --reporter=dot` passed: 665 files passed, 49 skipped; 4,942 tests passed, 279 skipped, 0 failed. Skips are authorization/environment gated, including real-PG16-only cases.
- `npm run v39:build` passed and baked `877e4d716ddb328c7995ff15462311c7ccb67b0f`. It still reports the existing >500 kB client chunk and PostCSS/Zod annotation warnings; this cleanup did not claim bundle-size closure.
- `scripts/v39_phase5_callback_release_v6_reviewed_build_v39.sh e97115d67c8804870fd87bc6388008f31d6bc407 --verify-only` returned `PHASE5_V6_CALLBACK_SOURCE_EQUIVALENCE_VERIFIED_NOT_PUBLISHED`.
- `git diff --check` passed. Exact-head hosted checks on `ef9a9aabc3409bf2353325c2c92bce971ac86de9` completed with 17 passes, 17 authorization-gated skips, 0 failures, and 0 pending: [offline safety](https://github.com/HKcode22/ReplitTranvr/actions/runs/47302972020), [actual POST partition PG16](https://github.com/HKcode22/ReplitTranvr/actions/runs/47302972045), [V0116 settlement/readback PG16](https://github.com/HKcode22/ReplitTranvr/actions/runs/47302972099), [source diagnostics](https://github.com/HKcode22/ReplitTranvr/actions/runs/47302972113), [role admission](https://github.com/HKcode22/ReplitTranvr/actions/runs/47302972235), and [V6 source-equivalence build](https://github.com/HKcode22/ReplitTranvr/actions/runs/47302972039).

## Adoption and remaining work

PR #1007 is still an open draft based on main `4101bdc1b5382f22890cedfa1fe7cd1acb44878c`; this candidate is not deployed. The latest read-only owner configuration census in this task found six protected-variable mismatches. No protected variable write, Replit publish, production database operation, provider request, paid workflow, or merge occurred.

Next: push this exact candidate to the existing draft PR and review its hosted checks. Production target/relay adoption remains on the existing coordinated owner cutover path after reviewed candidate adoption; the six protected-variable mismatches must not be repaired independently. Phase 5B remains active, and no scientific acceptance is inferred from this package work.
