# Pilot live FAA source completeness and program-interval correction

**Research-only.** The merged FAA advisory parser formerly substituted `start = signature` and `end = start + 3 hours` when an original program interval was absent. FAA advisory issuance is not a validity period; the fabricated three-hour interval can incorrectly assert an actual operational ground stop and artificially inflate training-like live features.

Another failure: failed daily list/detail requests were recorded as `failed>0` but the feature builder still treated the incomplete set of parsed advisories as a complete zero-hazard airport source. A maxPages truncation similarly hid unknown advisories.

The original live parser now retains `start:null`, `end:null` when explicit FAA program validity is unavailable. Ground-stop and delay-program input becomes `null` rather than an asserted zero or one for such intervals. Conflicting latest same-issued event records cannot arbitrarily become positive/negative from Parquet/list order. Explicit signed cancellations remain separate observable source assertions. The live downloader sets `complete:false` on any list or detail error or page truncation; the feature builder then marks every affected FAA numeric input unavailable and the flight's `missing` array includes FAA source incompleteness.

Five adversarial synthetic no-network regressions cover explicit period, unknown period, conflicting same-signature updates, failed source completeness and page truncation. The historical teammate feature code and all trained LightGBM weights remain untouched. This is a necessary source-meaning correction, not proof of independently received FAA signatures, commercial rights or calibrated model uplift.
