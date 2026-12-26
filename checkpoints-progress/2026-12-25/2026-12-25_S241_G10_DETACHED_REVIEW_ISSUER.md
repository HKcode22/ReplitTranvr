# S241 — G10 detached reviewed-draft issuer bridge (December 25, 2026 Pacific)

## Scope and result

S241 advances the existing G10 path on the single canonical candidate branch `phase6b/uv022-clean-restart`. Owner commit `591b7d65a128b7070638fc59495693996b56f0b3` adds `scripts/uv022-post-draft-issuer.mjs`, which converts exact prospective draft bytes into the already existing detached POST route inventory wire. It uses the existing Ed25519 preimage, custody validator and production inventory consumer. It rejects altered bytes or authority pins, mismatched reviewer keys, reviewer overlap with the two source-reviewer identities, duplicate route identities, nonfuture dispatch windows and expired source-use windows.

This is one bounded issuer adapter, not a new route, approval system, key, workflow, scheduler or database. It only returns a private in-memory inventory; its public result says `paidGo=false` and `commissioned=false`. The candidate contains no production signer receipt and the new issuer is not yet called by a protected workflow. That missing protected custody-to-selection integration and authentic reviewer material keep G10 OPEN.

## Evidence

- Exact code head: `591b7d65a128b7070638fc59495693996b56f0b3` on `phase6b/uv022-clean-restart`.
- Hosted exact-head run [`51877451022`](https://github.com/HKcode22/ReplitTranvr/actions/runs/51877451022) completed SUCCESS in all four jobs: `regression`, `pg16-disposable`, `pg16-authentic-sql-contracts`, and `complete-main-offline`. These jobs started together; the database jobs used disposable PostgreSQL fixtures. This is engineering and test evidence only.
- Focused local test batch passed 31/31 with a private absolute `TMPDIR`, covering the issuer, owner assembly, signed-index census, Cycle 2 compiler/authority and synthetic baseline contracts.
- `node scripts/uv022-verify-governance.mjs` passed: 47 engineering crosswalk references, 132 root pins, 51 governance link pages and 45 restored-source links.
- Cycle 1 audit read the original 31-day schedule, 20/5/6 split and 6,144 templates. It made zero provider calls and database writes. Automation audit is structural only: `cycle2Signed=false`, `primaryInstalled=false`, `cronLiveVerified=false`, and `retentionApplyInstalled=false`.
- The research-baseline check used a tiny synthetic fixture only. No real dataset was opened and no ML model was trained.

## Scope status

The controlling owner scope correction is [G10 and all G gates: predeployment only](2026-12-25_G10_PREDEPLOYMENT_ONLY_OWNER_SCOPE.md). The existing full-scope open gates remain G10, G11, G14, G15, G16 and G17. G05 remains closed only at its documented owner-attested seven-day PITR scope. No gate was closed or reopened in S241.

G10's finite remaining predeployment work is continuous branch-owned integration from approved evidence through this issuer into restricted publication, selection and scheduling, plus protected readiness acceptance for the applicable scope, including a safe NO_DUE case. S241 verifies two reusable components; it does not complete that integration or acceptance. The issuer does not validate the provenance of a caller's authority object by itself and must only be invoked after the existing trusted custody boundary supplies the separately reviewed digest and pins. G10 does not require an actual future POST/Packet B outcome, reviews for every future route, sample sufficiency or model performance.

S238's actual C1 child evidence remains: SOURCE returned no due original and made no GET; PREPARE and PRE reported partial roster reconciliation. The redacted receipts do not identify the exact day or upstream cause. S239's read-only presence census can distinguish signed-index and claim presence, but it does not establish why a publication is absent or authorize publication, replay or retiming. Preserve C1's original cutoffs and missingness.

Cycle 2 remains the unsigned Jan 2–Feb 14, 2027 candidate. Its 31-day, 20/5/6 shape and five matched pairs are planning inputs; 21 ordinary site identities remain unselected, the seed remains unwitnessed, and the budget calculation is historical sensitivity only. Cycle 3 has no dates, geometry, site assignments, seed, rights or budget. Neither cycle is commissioned.

## Effects and next bounded work

No main, pilot, relay, production database, protected setting, route pin, retention policy or paid route changed. No provider call, paid request, signature issuance, migration, SQL write, deployment, source replay or scientific acceptance was performed. The separate stale draft PR #1095 remains outside this branch: its head is `904e255b972167b960690ff61578ba415722a642`, and its last observed run has three failed checks. It is not evidence against the green S241 branch run and is not a current integration target.

Next work should complete the continuous predeployment caller and custody path in the existing protected no-provider review/selection boundary, then verify exact protected readiness including a safe NO_DUE case. Reuse existing keys and reviewers; do not recreate missing package bytes, infer approval from CI, rebind operational pins from this checkpoint, or trigger paid POST. No future observation or model metric is needed to close a G gate. No new F, W, H or C is assigned: this uses the existing F026/F042/F048 families and C009, with I467/T465 recorded in the canonical recovery register.

## Deadline and readiness

The current hard target is Monday December 28, 2026, 23:59 America/Los_Angeles (December 29, 07:59 UTC). On this evidence, the code repair is green but full predeployment is not complete. The UV022 candidate is not deployed or fully commissioned, Cycle 2/3 are not authorized, and Travelplex/customer product readiness is not established. Any later real data adequacy, lawful release and scientific/model evaluation belongs to postdeployment Stage C, not G closure.
