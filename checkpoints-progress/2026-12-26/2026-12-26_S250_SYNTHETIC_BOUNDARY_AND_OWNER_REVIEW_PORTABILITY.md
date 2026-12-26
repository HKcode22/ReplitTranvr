# S250 — synthetic baseline boundary and owner-review portability repair

**Parent:** S249, exact branch head `6294b7f500ccb19cb9e9c5d8db9a91993b8acad4`.

**Scope:** Stage A engineering and regression repair on the canonical `phase6b/uv022-clean-restart` pilot branch. This checkpoint records code and test work only. It does not authorize paid collection, POST acquisition, Cycle 2 activation, model release, customer use, or a production deployment.

## Why this repair was made

The S249 G17/P7-0 CLI was described as synthetic-fixture-only, but its public entrypoint accepted any absolute JSON file that happened to satisfy the bucketed development schema. The model core already rejects known provider and identity field names and always reports `trainingAuthorized:false`, `modelReleaseAuthorized:false`, `adequacyVerified:false`, `testEvaluated:false`, zero provider calls and zero database writes. Those controls do not prove that a caller's input file is synthetic.

The same audit found a real portability defect in `scripts/uv022-replit-owner-review.sh`: the report template placed `.log` after the random `X` characters. BSD/macOS `mktemp` does not substitute that form and left the literal `XXXXXXXX`, causing a same-second owner-review collision. GNU/Linux `mktemp` accepts the suffix, so the problem was platform-dependent.

## Implemented changes

### G17/P7-0 explicit fixture envelope

`scripts/uv022-research-baseline-cli.mjs` now accepts only a plain JSON envelope with exactly these keys:

```json
{"format":"v39.uv022.synthetic-baseline-fixture.v1","fixture":{}}
```

The inner fixture still goes through the unchanged `researchDigest` and `fitConditionalBaselineCore` validation and fitting path. A missing or wrong envelope fails with `UV022_BASELINE_CLI_SYNTHETIC_ENVELOPE` before the core runs. The envelope is an explicit caller declaration, not provenance proof, independent approval or a substitute for the rights-cleared Packet B boundary. No live data was passed to the CLI.

The CLI tests now cover the envelope success path, subprocess output redaction, malformed input, size bounds, relative paths, an unwrapped otherwise-valid fixture, and a wrong envelope format. This makes the synthetic-only contract explicit without creating a new scientific gate or granting training authority.

### Portable owner review report creation

`scripts/uv022-replit-owner-review.sh` now uses a trailing `XXXXXXXXXX` `mktemp` template and does not depend on a suffix after the random characters. This preserves the existing private report directory, redacted output, single-process flow, no-provider behavior and no-deployment boundary while working with both BSD/macOS and GNU/Linux `mktemp`.

## Verification

| Check | Result |
|---|---|
| CLI and owner-review focused tests | 5/5 passed: 3 G17 CLI tests and 2 owner-review tests. |
| Governance verifier | Passed `UV022_GOVERNANCE_ENGINEERING_CROSSWALK_PASS 47`, `UV022_GOVERNANCE_ROOT_PINNED_PASS 132`, `UV022_GOVERNANCE_LINK_PAGES_PASS 51`, and `UV022_GOVERNANCE_RESTORED_SOURCE_INDEX_PASS 45`; the PRE slot line remains the honest `NOT_PROVED` diagnostic. |
| Full serial suite | `TMPDIR=/private/var/folders/.../T npm test -- --test-concurrency=1`: 1,431 tests, 1,421 passed, 0 failed, 10 skipped. The canonical temporary path avoids the macOS `/var` alias that the existing strict private-ledger tests intentionally reject. |
| Diff hygiene | `git diff --check` passed. |

Before the `mktemp` repair, the full local run reproduced the owner-review collision. A run without the canonical macOS `TMPDIR` still shows the existing strict `realpathSync` private-directory tests rejecting `/var` aliases; that is a local path-environment issue, not evidence of a production failure. GitHub's Linux runner uses canonical paths. No security relaxation was made to the private-ledger checks.

## Pilot, ML, Travelplex and customer readiness

The software candidate is stronger at Stage A: the remote parent S249 exact-head offline run [#51895555557](https://github.com/HKcode22/ReplitTranvr/actions/runs/51895555557) passed all four jobs, and this repair is now ready for a new exact-head run. That prior run does not test these new bytes.

The protected no-due child receipts observed after S249 remain scoped operational evidence: SOURCE reported zero selected requests and zero provider calls, while PREPARE and PRE reported no due work. They do not establish an acquired original, committed PRE, Packet B row, physical outcome or scientific yield. G10, G11 and G14–G17 remain open in full scope. The new POST reviewer public trust recorded in S249 still does not provide an actual signed route or settlement package.

The baseline CLI is an engineering path only. No qualifying rights-cleared Packet B cohort, frozen chronological 20/5/6 split, model evaluation, model release or customer-facing performance result was produced. Travelplex and customer readiness remain **not ready to claim** until the project has lawful retained data, protected end-to-end preservation, scientific QA, held-out model evaluation and actual workflow/reliability acceptance.

## Next bounded actions

1. Commit and publish this repair by a non-force fast-forward to `phase6b/uv022-clean-restart`, then require a new exact-head four-job offline CI run.
2. Use the S239 read-only signed-index inventory only after the new exact SHA and protected pins match. Preserve `DAY_INDEX_NOT_PUBLISHED` as a hold until its published/claimed/absent D01–D31 result is compared with the original signed calendar.
3. Classify the separate detached POST acquisition hold by exact redacted step before any future run; do not retry an uncertain original or treat reviewer trust as a route decision.
4. Keep ML work synthetic and contract-bound until the independent P7 release boundary has a rights-cleared dataset and authority. Then train on train only, tune on validation only, evaluate the held-out test once, and record sample counts, missingness, calibration, discrimination and site/subgroup performance.
5. Keep G10/G11/G14–G17 and customer readiness open until their actual finite implementation, protected commissioning and lawful evidence requirements are met. No new gate is created by S250.

**Effects:** no provider calls, no database writes, no secret changes, no production deployment, no paid activation, no model release and no scientific acceptance.
