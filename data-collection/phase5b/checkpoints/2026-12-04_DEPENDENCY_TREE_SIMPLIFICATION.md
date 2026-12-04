# December 4, 2026 — dependency tree simplification candidate

**Scope:** Repository-wide dependency cleanup on the existing draft PR #1007 branch `phase5b/s012-standalone-t6-runtime`. This is a measurable cleanup candidate, not a newly assigned S/F/I/T/C ID or a claimed parent-tier closure. Source code commit: `e97115d67c8804870fd87bc6388008f31d6bc407`; reviewed V6 source pin commit: `877e4d716ddb328c7995ff15462311c7ccb67b0f`.

## Changes and measured reduction

- Removed six unused direct production dependencies: `@duffel/components`, `@jridgewell/trace-mapping`, `framer-motion`, `next-themes`, `react-icons`, and `tw-animate-css`. Their unreachable package subtrees were removed from the lockfile.
- Moved Drizzle ORM/Zod and their schema adapter packages to compatible current major releases. Updated form generics and server validation paths for Zod 4 input/output types and issue reporting.
- Updated semver-compatible production and development packages, deduplicated the lockfile, and applied non-breaking `npm audit fix` updates. No dependency override was added.
- Against the PR #1007 base `b6cd719484a103a6f17f13d97be2316b8ce748fe`, the lockfile went from 932 to 838 installed-package entries: 105 entries removed and 11 added (94 fewer net). Direct production dependencies went from 82 to 76.
- The production audit moved from 44 findings (13 high) on the initial candidate to 5 moderate findings, with no high or critical findings. The complete dependency audit now reports 7 moderate findings, 0 high, 0 critical. The remaining findings are the used Replit object-storage/Google Cloud storage chain (`retry-request`, `teeny-request`, `uuid`) and Tailwind Typography's pinned selector parser. The available `--force` Typography remediation downgrades the active plugin to 0.5.4; that breaking downgrade was not applied. The used Replit storage SDK remains necessary and its audit entry has no fix available.

### Sentry SDK alignment — local follow-up on #1007

- The committed #1007 tree had `@sentry/node@10.78.0` alongside `@sentry/react@10.51.0`, which installed duplicate `@sentry/core` versions. The local follow-up aligns both direct SDK ranges to `^10.78.0`; `npm ls` now resolves one `@sentry/core@10.78.0` across the Node and React SDKs.
- Against the exact tracked #1007 head `573bbf9b82bbf358c491caa9fed1d1ec9480f875`, the lockfile decreases from 838 to 835 package entries and packages with multiple locked versions decrease from 55 to 54. This is a three-entry net reduction, with no override or additional runtime path.
- Local typecheck, Sentry import/API smoke check and Vite client build passed. `npm audit --omit=dev` remains at 5 moderate findings and zero high/critical. The full suite completed with 4,939 passed, 279 skipped and 3 failures in exact-clean-source/pin tests because the package files are intentionally uncommitted. The pinned `v39:build` stopped before building with `V39_BUILD_SOURCE_PIN_MISMATCH`; the source-integrity checks remain intact. This follow-up is `CODE_COMPLETE_TEST_PENDING` for exact clean-tree and hosted verification, not a parent or component closure.

### Remove redundant `@types/bcryptjs`

- A literal-use scan of 2,515 tracked source/config files found no `@types/bcryptjs` reference. Both authentication routes import `bcryptjs`; the locked `bcryptjs@3.0.3` package itself declares `types` and conditional `exports.types`, so the standalone DefinitelyTyped package duplicates bundled declarations.
- Removed `@types/bcryptjs` from production dependencies. No runtime import or authentication behavior changed. The lockfile decreases another entry from 835 to 834, and direct production dependencies decrease from 76 to 75.
- `npm run v39:typecheck -- --pretty false` passed after removal. `npm audit --omit=dev` remains at 5 moderate findings, zero high and zero critical. Exact-clean-source full-suite and hosted checks remain pending for a clean reviewed candidate; this stays scoped dependency cleanup only.

### Remove inactive server reference copies

- `server/routes_v2.ts` explicitly says the server2 v2 risk/monitor/polling pipeline was disabled on 2026-08-06, is a reference copy only, and must not be wired in. `server/index_v2.ts` carries the same disabled/reference-only status. Current tracked-source searches found no imports or runtime config references to either file; `scripts/build.ts` bundles `server/index.ts` (or the callback-only entrypoint), and `server/index.ts` imports `server/routes.ts`.
- Removed both unreachable files: 11,307 lines and 503,096 bytes. This resolves the Oct15 inventory's proposed `KEEP_ACTIVE` classification for `routes_v2.ts` using current import/runtime evidence; the dated inventory snapshot remains unchanged. Git history retains the reference copies.
- No runtime route or provider behavior changed. The full suite after these deletions reported 663 files passed, 49 skipped; 4,939 tests passed, 279 skipped, 3 failed. All three failures are existing exact-clean-source/V6 source-pin guards reacting to the uncommitted package changes; no test failed because either deleted reference file was absent. Typecheck passed after removal.

## Verification

- `npm run v39:typecheck -- --pretty false` passed.
- `npm run v39:test:full -- --reporter=dot` passed: 665 files passed, 49 skipped; 4,942 tests passed, 279 skipped, 0 failed. Skips are authorization/environment gated, including real-PG16-only cases.
- `npm run v39:build` passed and baked `877e4d716ddb328c7995ff15462311c7ccb67b0f`. It still reports the existing >500 kB client chunk and PostCSS/Zod annotation warnings; this cleanup did not claim bundle-size closure.
- `scripts/v39_phase5_callback_release_v6_reviewed_build_v39.sh e97115d67c8804870fd87bc6388008f31d6bc407 --verify-only` returned `PHASE5_V6_CALLBACK_SOURCE_EQUIVALENCE_VERIFIED_NOT_PUBLISHED`.
- `git diff --check` passed. Exact-head hosted checks on `ef9a9aabc3409bf2353325c2c92bce971ac86de9` completed with 17 passes, 17 authorization-gated skips, 0 failures, and 0 pending: [offline safety](https://github.com/HKcode22/ReplitTranvr/actions/runs/47302972020), [actual POST partition PG16](https://github.com/HKcode22/ReplitTranvr/actions/runs/47302972045), [V0116 settlement/readback PG16](https://github.com/HKcode22/ReplitTranvr/actions/runs/47302972099), [source diagnostics](https://github.com/HKcode22/ReplitTranvr/actions/runs/47302972113), [role admission](https://github.com/HKcode22/ReplitTranvr/actions/runs/47302972235), and [V6 source-equivalence build](https://github.com/HKcode22/ReplitTranvr/actions/runs/47302972039).

## Adoption and remaining work

PR #1007 is still an open draft based on main `4101bdc1b5382f22890cedfa1fe7cd1acb44878c`; this candidate is not deployed. The latest read-only owner configuration census in this task found six protected-variable mismatches. No protected variable write, Replit publish, production database operation, provider request, paid workflow, or merge occurred.

The local dependency and inactive-reference cleanup is uncommitted and unpushed; it has no exact-head hosted result. PR #1007 remains an open draft at `573bbf9b82bbf358c491caa9fed1d1ec9480f875`. Production target/relay adoption remains on the existing coordinated owner cutover path after a reviewed candidate is adopted; protected-variable mismatches must not be repaired independently. Phase 5B remains active, and no scientific acceptance is inferred from this code cleanup.

### Dec4 10:25 UTC — exact committed build and full offline suite

- Source cleanup commit `dd5b2d38a96856b4b80544cb6d3c65cc93e6df66` and `.replit` source-pin follow-up `afe34f36ee1fadf862bde142573799bc8fc2b5c9` now form a clean candidate. The V6 verify-only command returned `PHASE5_V6_CALLBACK_SOURCE_EQUIVALENCE_VERIFIED_NOT_PUBLISHED`; the corresponding callback-only build returned `PHASE5_V6_CALLBACK_REVIEWED_BUILD_COMPLETE_NOT_DEPLOYED`.
- The exact lockfile installs with npm 10.8.2. `npm ci --ignore-scripts`, the complete audit and production-only audit pass; each audit reports zero vulnerabilities. Typecheck passes. The full offline suite passes 665 files, with 49 skipped; 4,942 tests passed, 279 authorization/environment-gated tests skipped, and zero failed. Focused standalone T6 suites pass 113/113 executable cases with 14 environment-gated skips.
- The standard build passes at the pinned source. Existing PostCSS/Zod annotation warnings and the over-500 kB client chunk warning remain; this cleanup does not claim bundle-size reduction. No Replit publication or production runtime change occurred.
- Exact-head hosted CI has not yet run for the new candidate. The existing 17/17 hosted result belongs to the preceding head. The candidate remains a draft and requires its own hosted results before adoption.

### Dec4 10:20 UTC follow-up — scoped dependency security and reproducible install

- A clean `npm ci --ignore-scripts` using npm 10.8.2 installed the exact updated lockfile. The complete dependency audit and `--omit=dev` production audit both report zero vulnerabilities.
- The storage advisory is resolved by changing only the `uuid` used under `@replit/object-storage` → `@google-cloud/storage` → `teeny-request`, from 9.0.1 to 11.1.1. The installed teeny-request module resolves UUID 11.1.1 and loads successfully; the existing GCS 7.22.0 API remains unchanged.
- Tailwind Typography pins `postcss-selector-parser` 6.0.10, while its existing Tailwind peers already use patched 6.1.6. A scoped Typography override now raises its parser to patched 6.1.5; installed `npm ls` reports a valid tree and the Typography import/parser smoke check passes. The plugin itself remains at 0.5.20; npm's breaking downgrade to 0.5.4 was not used.
- Against exact #1007 head `573bbf9b82bbf358c491caa9fed1d1ec9480f875`, direct production dependencies decrease 76→75, duplicate `@sentry/core` instances decrease 4→1, and package names with multiple lockfile versions decrease 55→54. The generated npm 10.8.2 lockfile has 841 records versus 839 at the tracked head because it records six optional bundled Tailwind WASI package entries; the installed dependency count and direct production count are separate from those metadata records.
- Local TypeScript checking passes. The standalone T6 producer, protected POST route and settlement suites pass 113 tests with 14 environment-gated skips. The complete prior offline run still has three exact-clean-source/source-pin guard failures on the modified checkout. `npm run build` stops at `V39_BUILD_SOURCE_PIN_MISMATCH` before building; the source-integrity check was not bypassed. This follow-up still requires exact-head hosted CI and does not close C009 or its parent.
- A fresh read-only pin census against target main `4101bdc1b5382f22890cedfa1fe7cd1acb44878c` and relay main `f66fc6294c16f86fb14aa2f202535992c3701373` found the same six protected mismatches. Relay run [47314646414](https://github.com/HKcode22/TravnrClockRelay/actions/runs/47314646414) again held before target forwarding with `HOLD_INDEPENDENT_WAKE_TARGET_MAIN_DRIFT`; backstop [47314787405](https://github.com/HKcode22/TravnrClockRelay/actions/runs/47314787405) succeeded. No protected setting, ref, database, provider, paid route or Replit publication changed.
