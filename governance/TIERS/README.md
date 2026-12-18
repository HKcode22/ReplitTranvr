# Pilot TIERS — one canonical tracking register

This is a fresh tracking system for the pilot only, using the original UV022 letter meanings but **none of its IDs, inherited closures or paid-collection obligations**. Start at 001 independently in each letter. Use [REGISTER.md](REGISTER.md) as the single canonical table. Run npm run tiers in the pilot checkout for a live count of documented statuses; CI validates identifiers and references. Do not infer release readiness from a count.

| Letter | Meaning | How to use |
|---|---|---|
| F | Failure / gap / scientific risk | observed issue or unmet goal; record consequence and closure boundary |
| W | Why | mechanism/causal hypothesis and confidence; not assumed root cause |
| H | How | specific repair or testable engineering approach |
| I | Implementation | actual code/data/report change or planned implementation |
| T | Test | exact regression or empirical evidence, distinguish fixture vs real |
| C | Component | current functional deliverable and scope; not simply number of tests |
| S | Simplification | reduction of unnecessary engineering; retain scientific safety |

Statuses: OPEN (not complete), IN_PROGRESS (real work started), VERIFIED (specific claim backed by named evidence), BLOCKED (external dependency). VERIFIED never means customer-ready or production-ready. F can be verified resolved only for the narrow scope specified; do not erase adjacent open risks. W can be VERIFIED as an observed mechanism, not an invented causal diagnosis. C is independently scoped. Record new evidence as a dated Git commit; keep IDs stable, never reuse. One row per substantive issue; cross-link related IDs in the last column. Use existing documents for detailed method and evidence, not seven duplicate copies. Prior evidence is preserved by Git history. The owner target is finish core prototype before seven days (internal Dec 22; Dec 24 outer sprint review); evidence-dependent gates remain open.
