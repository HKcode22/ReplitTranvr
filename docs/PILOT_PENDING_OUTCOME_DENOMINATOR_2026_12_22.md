# Pending frozen prediction outcome denominator — December 22, 2026 (Pacific)

Parent exact-head [offline #51242130137](https://github.com/HKcode22/ReplitTranvr/actions/runs/51242130137) SUCCESS. The separate [21-month six-fit source experiment #51242130269](https://github.com/HKcode22/ReplitTranvr/actions/runs/51242130269) remains running at last inspection: fixed-weight and chronology tests passed; original public BTS source reacquisition underway. Do not restart it or claim scores before its artifact is verified.

## Defect and repair

A score's outcome may not exist yet. The old gradeAll code wrote the derived summary only if a new grade or three-day censor arrived. Consequently a legitimate pending-only cohort could have no summary; adding a pending score to a previously fully observed cohort could leave its displayed coverage at 100% until a later unrelated event. The early return also prevented an all-closed cohort from rebuilding a stale derived summary.

New code derives the summary from the full frozen score files, persisted grade receipts and the updated status ledger, including pending and censored records. No board-log read when there are no open scores; only changed summaries are written. The outcome-matching guards and three-day censoring rule remain unchanged. Example: one observed result plus one pending flight changes the observed outcome share from 1/1 to 1/2 while the existing grade and Brier are unchanged. That is a coverage correction, not measured predictive lift. All-eligible (never-scored) flight coverage is still unknown. This is not a distributed transaction, qualified gate-out truth or proof of prospective airline data. Legacy grouping by operating flight key plus horizon remains conservative and is a separate review item.

| Regression | Expected |
|---|---|
| Pending-only scores | Publish 0 observed out of 1 frozen immediately |
| Add a new pending score to a previously observed cohort | 1/2 observed, no additional grade and same original Brier |
| All-closed stale summary | Rebuild from durable receipts and remain stable on repeat |

No production or paid source access. New exact-head CI pending. 
