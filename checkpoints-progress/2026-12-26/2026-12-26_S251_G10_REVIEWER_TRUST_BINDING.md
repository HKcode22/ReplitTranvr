# S251 — G10 detached POST assembler reviewer trust binding

**Scope:** Stage A engineering repair on `phase6b/uv022-clean-restart`, based on merge `d8febff6167a32d83de37fa9f4b1a931e2fc287b`. This is an incremental checkpoint under existing G10 and the existing F/W/H/I/T/C/S system, not a new gate, approval, production release or scientific acceptance.

## Observed boundary and failure mode

The new `scripts/uv022-owner-post-review-assemble.mjs` signs a detached physical POST review with the supplied Ed25519 private key. Before S251, it derived both `reviewerFingerprintSha256` and `trust.pins.expectedReviewerFingerprintSha256` from that same key. Its subsequent production-validator self-check could therefore pass with any fresh Ed25519 key supplied to the assembler. The self-check was useful for wire shape and temporal constraints but could not establish that the signer matched the independently installed POST reviewer public trust. This is a reproduced local acceptance gap in the new assembler, not evidence that an unauthorized production signature was issued or accepted by a protected consumer.

S249 records a newly installed public-only `P6_PRIVATE_POST_REVIEWER_TRUST_BASE64` identity and owner-retained private key. The actual protected trust value and owner review decisions were not available to this local test. S250 separately recorded candidate review-document mappings, including unresolved price and provider-contract source bytes; those mappings are not authority. Do not generate another key, reuse an unrelated owner decision as independent eligibility review, or infer approval from a hash match.

## Repair

- The assembler now requires `expectedReviewerFingerprintSha256` as a separate, exact lower-case SHA-256 input before it signs. Missing or malformed input fails closed as `UV022_POST_ASSEMBLE_REVIEWER_TRUST_FINGERPRINT_REQUIRED`.
- The Ed25519 public-key SPKI fingerprint derived from the supplied private key must equal that independent expected value. A mismatched signing key fails before signing as `UV022_POST_ASSEMBLE_REVIEWER_KEY_TRUST_MISMATCH`.
- The production-validator self-check uses the supplied expected fingerprint rather than constructing that trust pin from the signing key. Existing review/route wire shape, timing limits, provider/contract/rights inputs and no-effect behavior are unchanged.
- Synthetic tests cover the positive path, absent independent fingerprint and a different valid Ed25519 private key. A wrong-key fixture fails even though that key could produce a mathematically valid detached signature.

The caller must obtain the expected fingerprint from the *already installed, independently approved public trust* or an authenticated owner readback of that same trust. A caller could deliberately put a matching self-computed fingerprint into a config file; this CLI cannot prove the provenance of that supplied pin. The protected issuer, publisher and settlement admission must still compare against effective protected trust and exact applicable approved policy. `selfVerified` remains a local contract result, never a protected commissioning or independent human approval receipt.

## Verification and effects

| Boundary | Evidence |
| --- | --- |
| Focused assembler regression | `node --test tests/uv022-post-review-assemble.test.mjs`: 7/7 passed, including missing and different-key negatives. |
| Governance | `node scripts/uv022-verify-governance.mjs`: crosswalk 47, root pins 132, link pages 51, restored source index 45 passed; PRE 16-slot line remains explicitly NOT_PROVED. |
| Full local serial suite | Canonical macOS `TMPDIR` run: 1,438 tests, 1,428 passed, 0 failed, 10 skipped. The initial default `/var`-alias run failed pre-existing strict private-ledger path fixtures; the canonical rerun is the accepted environment. |
| Prior hosted baseline | Exact `d8febff6` offline run [51897819725](https://github.com/HKcode22/ReplitTranvr/actions/runs/51897819725) passed regression, disposable PG16, authentic SQL PG16 and complete-main. That run tests the parent, not this S251 repair. |

No real signer key, protected secret value, provider request, database write, paid unit, production deployment, model training or customer operation was used by S251. The local positive test uses generated synthetic keys and documents only.

## Readiness and remaining work

**Stage A:** This closes the narrow self-derived signer-trust defect in the new assembler when exact-head CI passes; it does not close G10. The assembler still needs genuine reviewed route geometry, independent eligibility, rights, price, contract and budget bytes/digests, an exact current executable/policy pin, and the applicable protected evidence-to-issuer-to-restricted-publication/selection/scheduling contract. Maintain existing F/W/H/I/T/C/S references and classify any distinct actual failure before assigning new IDs.

**Stage B:** The protected reviewer trust and private signer match, scoped actor, policy, STOP, budget, retention and actual no-due or due commissioning must be verified on the selected exact release. The prior S249 public-trust install is a component receipt, not a signed route or protected acceptance. No owner action is requested until an authentic current route package and reviewed bytes exist; then use one bounded owner-operated Shell handoff and keep private material out of Git, logs and chat.

**Stage C and product:** No lawful retained qualifying Packet B cohort, physical POST outcome, scientific adequacy, held-out evaluation, Travelplex product trial or customer reliability proof was produced by this repair. These outcomes are separate postdeployment evidence and are not predeployment G-gate prerequisites. Current Travelplex/customer release claim remains unsubstantiated. Cycle 1 historical loss and missingness remain unchanged; Cycle 2 unsigned and Cycle 3 planning-only.

**Deadline:** The current controlling deadline is December 28, 2026 at 23:59 America/Los_Angeles. Six full-scope predeployment gates G10/G11/G14–G17 remain open. The next engineering step is exact-head four-job offline CI for this patch, then protected/owner work only against genuinely reviewed current scope. Do not force a gate closure or paid activation to meet the clock.
