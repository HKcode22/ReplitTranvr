# TravelPlex first shadow trial — private acceptance protocol (E12/X3)

**State: proposed operational protocol, not partner authorization, not a production release.** No real traveler details in this repository. Use an approved private system and access controls only after permission and source rights are documented.

## Before the first case

| Decision | Required evidence |
|---|---|
| Scope | Written partner approval; 4–5 opted-in travelers or fewer approved cases; named authorized advisor role; agreed domestic operating-leg scope. |
| Source permissions | Approved use/retention for every source and verified original observation clocks. |
| Intake | Exact operating flight, departure/date/timezone and schedule version; private case mapping separated from anonymized evidence. |
| Advisor access | Least privilege, approved retention, no public demo/real booking data, no automated messages or changes. |
| Comparator | Agree the incumbent notice definition, comparable observation window and how actual first observed FlightAware/Power Automate notices are recorded. |
| Safety | Human confirms original ticket, waiver, fare, carrier, corporate rules and availability; no claims when unknown. |
| Stop | Source unavailable, ambiguous identity, privacy issue, expired approval, spend limit or operator stop prevents unsupported prediction/action. |

## Case evidence (blank fields; keep completed forms private)

- Opaque case/leg reference and schedule version; approval reference and observer role.
- Observation-window start/end; source issued/received/durable clocks and evidence references.
- Original T24/T6/T120 score or explicit no-score, model and source receipt fingerprints, original schedule version. T90 only when independently qualified.
- First genuinely useful Travnr notice and first incumbent notice; confirmed no-notice only with complete coverage, otherwise UNKNOWN.
- Advisor decision, minutes spent, source-confirmed ticket/waiver/fare/policy outcome, escalation and unresolved fields. No guessed price or availability.
- Final independently matured outcome, exact label and evidence reference; unknown remains null.
- Case-level acceptance: successful workflow execution, refusal where unsupported, any defect, corrective action and independent advisor acceptance.

## Reporting

The first trial demonstrates workflow feasibility, not statistically validated model accuracy. Report the all-enrolled denominator, coverage/abstentions, matched first-useful-notice times and single-sided notices, advisor burden, verified policy correctness, missed events, unknown outcomes and any safety incident. Separate historical replay, synthetic results, prospective results and unresolved cases. Do not claim flight disruption was prevented without causal evidence. Do not infer paid rollout, model promotion or L2 efficacy from a few cases.

Existing [execution plan](../governance/COMBINED_PRODUCT/EXECUTION_PLAN.md), [scientific standard](../governance/ML_SCIENCE/DATA_AND_EVALUATION_STANDARD.md), [paired notice auditor](../server/ml/paired-advisor-notice.mjs) and existing privacy/retention rules govern. No authorization created by this file.
