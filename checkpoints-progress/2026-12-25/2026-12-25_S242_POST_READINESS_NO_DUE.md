# S242 — protected POST no-due readiness without publication or acquisition

**As of:** December 26, 2026, 01:52 UTC / December 25, 17:52 Pacific.
**Branch:** `phase6b/uv022-clean-restart`.
**Hard deadline:** December 28, 2026, 23:59 Pacific / December 29, 07:59 UTC.

## Decision and result

S242 adds one read-only predeployment readiness mode to the existing protected POST workflow. It reuses the authenticated signed route inventory, the existing scoped `POST_CENSUS` reader, and existing route selection checks. The exact owner confirm is `UV022_VERIFY_SIGNED_POST_READINESS_NO_PROVIDER`.

The mode accepts readiness only when the inventory and restricted census are complete and clean: zero due, inspected, bound, selected, unknown and unverified entries, with `providerCalls=0`, `databaseWrites=0` and `paidGo=false`. It returns `POST_READINESS_NO_DUE_NO_PROVIDER_NO_WRITE` only for that case. Due or bound work, malformed counters, uncertain evidence or any claimed effect produces a hold. The mode does not write the private POST selection file. The route publication and paid-acquisition workflow steps only run for the prior manual-acquire mode or the separately selected automatic lifecycle mode. Their runtime host guards reject the readiness-only flag if either step is accidentally reached.

This fills a safe protected-readiness path for G10. It does not create or publish any POST route and does not turn a future scientific outcome into a deployment condition. Exact hosted CI and actual protected no-due acceptance are still pending; no protected workflow or production read was run in S242.

## Engineering changes

- Updated the existing registered workflow's manual confirm allowlist and made the protected POST census step run for the readiness confirm.
- Added a strict `postRouteReadinessReceipt` classifier. Only a clean zero-due receipt qualifies; due or bound work and every unknown/unverified case hold.
- Suppressed the private selection handoff in readiness-only mode.
- Restricted publisher and paid-acquisition conditions to the existing acquire/auto modes, and added runtime flag checks to both boundaries.
- Added T466 positive and negative cases for no-due, due, bound, unknown, unverified, invalid status, forged effect fields and workflow fallthrough.

No signer, reviewer, credential, database role, migration, route, scheduler, policy, budget, provider request or deployment was added. The code did not mutate production, issue a signature, read the production database, or change existing main/pilot/relay pins.

## Verification

- Focused local batch: **20/20 passed** across `tests/uv022-branch-post-readiness.test.mjs`, `tests/uv022-branch-post-current-run-review.test.mjs` and `tests/uv022-branch-post-acquire.test.mjs`.
- `node --check` passed for the changed preflight, publisher and acquisition runtime modules.
- `git diff --check` passed.
- Exact hosted four-job CI is pending on the final executable head. No hosted result is inferred from the local checks.
- The G10 protected no-due read itself is not executed. A protected receipt must come from the owner-operated workflow after exact CI and exact protected code/readiness pins match.

## G10 boundary and remaining integration

The full G10 requirement remains OPEN. It has two finite parts:

1. Continuous branch-owned path from genuinely approved prospective evidence, through the existing reviewer/issuer boundary, to restricted route publication, selection and scheduling.
2. Protected readiness acceptance of the applicable scope, including safe no-due behavior.

S242 advances part 2 as code. It is not actual protected acceptance. S241's `issueApprovedDetachedPostInventory` remains a standalone tested adapter. The protected workflow still lacks an authenticated branch-owned prospective draft plus its independently held digest as an input to that issuer. A Boolean caller field or digest computed from untrusted draft bytes cannot prove independent approval. Do not generate/sign missing review evidence, infer approval from an installed key name, repurpose a settlement review as physical geometry review, or fabricate an external package. A real, exact independently reviewed prospective draft package and its approved custody binding would allow the integration work to continue using existing trust, reviewer key and native route inventory consumer.

## Gate and product status

The six full-scope predeployment gates remain **G10, G11, G14, G15, G16 and G17 OPEN**. Earlier accepted G scopes remain accepted; G05 is closed only at the owner-attested seven-day/168-hour PITR policy level. S242 closes no gate.

Cycle 1 remains historical with its original signed clocks and 20/5/6 train/validation/test split. Latest recorded S238 evidence remains `SOURCE NO_DUE_NO_GET`, with PREPARE/PRE only partial roster reconciliation; the redacted receipts do not name an exact upstream cause. S239 presence census distinguishes index/claim presence but does not establish why publication was absent. No replay, retroactive recovery, route call or scientific acceptance follows.

Cycle 2 remains an unsigned Jan 2–Feb 14, 2027 candidate: 21 ordinary site identities are unselected, the seed is unwitnessed and the budget calculation is historical sensitivity, not signed authority. Cycle 3 has no dates or geometry. Neither is commissioned.

No real model training or model evaluation on a released lawful research dataset is evidenced in this work. Synthetic offline fixtures are engineering tests only. Stage C data yield, scientific adequacy, customer validation and actual model results are outside G gates, but Travelplex/customer readiness remains **NOT ESTABLISHED** until an adopted product release and its applicable product/scientific acceptance evidence exist.

## Next bounded steps

1. Push this candidate and read all four exact-head offline CI jobs on the same final SHA; fix any red result before treating S242 as tested.
2. If exact CI is green and protected code/readiness pins are current, the owner may run the single read-only readiness confirm below. Its input is the only intended operation; do not substitute the acquisition or auto-lifecycle confirm.
3. Record the actual scoped receipt. A `NO_DUE` result is predeployment readiness only, not a route, GET, PRE, Packet B or model result. Any hold requires a current exact reason; no rerun of an ambiguous mutating action.
4. Continue the separate G10 integration only when actual independently reviewed draft bytes and digest are available from existing approved custody. Keep G11 and G14–G17 work on their own exact governing scope.

Owner-operated protected readiness command after exact CI and pin checks:

```sh
gh workflow run phase6-autonomous-gh-controller-heartbeat-no-provider.yml \
  --ref phase6b/uv022-clean-restart \
  -f confirm=UV022_VERIFY_SIGNED_POST_READINESS_NO_PROVIDER
```

This invokes the current protected workflow's read-only signed-inventory/POST_CENSUS preflight. It is not a request to publish or acquire POST, and it uses only existing protected read authority. The owner should inspect the resulting run and preserve its exact SHA and job outcome. If the workflow/Secrets or protected identity is unavailable or mismatched, the run should hold; do not broaden credentials or fall back to another database role.
