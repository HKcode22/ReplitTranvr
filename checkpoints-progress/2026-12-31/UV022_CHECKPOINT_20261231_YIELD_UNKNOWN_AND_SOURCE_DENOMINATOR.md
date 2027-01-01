# UV022 independent checkpoint — December 31 Pacific: unknown empty receipts and source coverage denominator

Parent ce3381f3a3e97064670f351b6c4071275ceea274; last observed live ec1eb13b990a1963882d4508ea3494a676ce7afb; existing independent release candidate e70f04b61dd34f082592aadf0cced1e1c378f1b6. Candidate CI 53100244370 still running at initial read. No ref/pin, SQL grants, data, provider, rights or retention changed.

## Reproduced defects

1. readDayCounts aggregated empty via sum(rows,key), whose null-coalescing means an inaccessible empty-receipt count was printed as zero, contrary to the report's unknown contract. dayEmptyCount now requires a readable SQL projection and nonnegative integer values; returns null otherwise, including empty result with denied permission. Known empty set with access returns zero. Existing conservative alarm denominator requested-(empty??0) unchanged; no unknown counted as verified 204.
2. readSourceFill used INNER JOIN extended_feature. Eligible fragments without an extension row disappeared from both denominator and numerator, masking complete absence of extra inputs. New SQL uses EXISTS to count eligible live-linked fragment rows once and separately tests existence of a matching nonnull source value. Missing extension remains in denominator; repeated link/extension matches do not multiply rows. No new privileges or raw values in output.

## Evidence and testing

Node v22.16.0 isolated test executed: 10 pass, 0 fail (original null collapse reproduction, unknown/zero/positive/invalid/empty cases, mock SQL contract and query failure). Added repository regression tests invoking actual functions. SQL semantics not executed on PostgreSQL here; integrated CI and protected reader acceptance required. Test fixtures distinguish readable grants from denied access. No production results claimed.

## Remaining scientific accounting work

readLabelCounts currently selects count(*) from phase7_private.derived_release_bundle_v39 with no manifest filter; current reportReaderGrants grants only packet_id on that table. Do not invent a manifest column or extend grants. Inspect original schema, packet association, cross-cycle fixture, and least privilege before implementing exact cycle scope. readFeatureFill/readExtraFill/readSourceFill use active links, not proven current-cycle membership; resolve common task/manifest linkage, duplicate-link effects and row-level cutoff identity before declaring cycle coverage. Existing item 167. Live source batch and branch retention success, PREPARE started, latest PRE pending as observed; no evidence of 22 overdue tasks resolved. Existing 164 requires per-task lawful reconciliation without replay. Item 175 still requires narrow receipt grant live proof. No new gate/closure. Integrate through normal exact-head CI and coordinated safe release.
