# UV022 Phase 6B — S061 / I448 / T444: optional archived PRE proof cannot globally veto independently valid inline T−6

**Recorded 2026-12-21 02:41 PST.** Authorized clean-branch engineering only. **Stage A:** change to safe original software, not production admission or science acceptance.

## Defect and corrected behavior
S059 authenticated genuine separately issued immutable V0106 `PRE_PROOF` bytes when its existing Ed25519 public signer review and exact signed independent source/rights context were supplied. However `runProtectedBranchNativePre` previously called `reviewedNativePreProofArchive` **before** constructing its independently signed native PRE lane, meaning an invalid/partial *optional archive-only* public key or unavailable optional POST fingerprint could reject the **entire** T6/T90 wake, even where the original signed roster already carried a valid inline field proof.

**I448** preserves all original canonical proof/SQL validation but isolates this optional artifact dependency. `selectOptionalNativePreProofArchive` calls the strict `reviewedNativePreProofArchive` implementation and returns either an authenticated archive adapter or `archive:undefined` with `archiveConfigurationHeld:true` for bad optional configuration. Missing optional archive configuration returns `archive:undefined` with no false accusation of an error. Native `createProductionLaterPreLanes(...,["PRE"])` continues to validate independently signed inline proof, original SOURCE and real cutoff as before, without a fake proof, private signing key, waived original rights, paid job or T24/POST peer gate. When there is no inline proof and no authenticated archive, original PRE selection remains `PRE_PROOF_SELECTION_HELD`, **not** reported as success. Native output includes `optionalPreProofArchiveConfigurationHeld` without any credentials, signer text or flight identifiers.

**T444** tests real Ed25519 good archive, missing archive, forged fingerprint, malformed public key, successful valid inline PRE despite optional archive HOLD, unavailable proof still red, and actual call wiring. A corrupted optional archive's own proof never qualifies. This is a targeted simplification of an unrelated peer gate, not a relaxation of the scientific proof requirement.

## Separate CI and operations
Prior S060 exact [CI #50782314217](https://github.com/HKcode22/ReplitTranvr/actions/runs/50782314217) had Node green at observation, authentic SQL/PG16/complete-main in progress. New I448 exact-head full four-job verification required. Replit-protected roles/branch clock/POST recovery and paid SOURCE are **Stage B** commissioning; actual 16-field source yield, independent physical gate-out, packet B amounts and Phase7 release are **Stage C after lawful prospective runs**.

No `main`/`pilot` change, no paid API, no database writes, role grants, scheduler or new data source.


## T442 exact-head compatibility repair
[CI #50782808632](https://github.com/HKcode22/ReplitTranvr/actions/runs/50782808632) Node regression failed **only** because existing S059 T442 test inspected a literal code line `const fieldProofArchive=reviewedNativePreProofArchive(...)`. S061 correctly replaced that **direct** archive call with `const optionalProofArchive=selectOptionalNativePreProofArchive(...)` followed by `const fieldProofArchive=optionalProofArchive.archive`; the test still asserted the old direct call. Corrected static test to verify both new lines and actual V0106 `createProductionPreProofBatchReader` wiring. This is a test assertion update, not a reversal of strict Ed25519 proof validation. The earlier red run remains historical and requires new exact-head CI before release acceptance.
