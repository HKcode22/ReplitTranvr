# Day8 consolidated execution dependency audit

Reviewed against draft #987 `e14d2db3aa3807167c25dedb677d6a1231a948b3`. This is an implementation dependency audit, not production acceptance.

The SOURCE and conditional POST helpers already accept explicit run day 8 and bind its frozen plan. The consolidated `v39_phase5b_production_completion_986_owner.mjs` is still Day5-specific in all of the following coupled places:

| Boundary | Required Day8 integration |
| --- | --- |
| Bootstrap file set | Include exact Day8 plan and its preflight/preparation helper, with every imported dependency fetched from one reviewed commit. |
| Child environment | Pass explicit Day8 selection only to the SOURCE/POST helpers; preserve provider, DB and GitHub capability separation. |
| Nonpaid preparation | Use Day8 private intent/ACK, 192-row denominator and original Tuesday preparation bounds; independently read actual signed draw/index and ledger. |
| Actor diagnostic | Existing standalone helper uses a Day5-specific digest, dispatch input and receipt. Do not relabel its historical receipt as Day8; actual SOURCE children perform fresh actor preflight themselves. Any new preflight path must preserve no-provider/no-write execution and journal identity. |
| Commissioning | Existing fresh commission is a predecessor-bound Day5 continuation with original paused-audit and private intent/ACK custody. Missing journals cannot be replaced by an empty Day8 directory. Establish the actual policy's current validity and original commissioning identity before deciding whether a separate Day8 operation is needed. |
| Original clocks | Replace neither study dates nor elapsed windows. Use exact Day8 scope for all three prearm/cutoff windows and the POST deadline; keep monotonic clock and bounded waits. |
| Evidence loop | Preserve due paid admission priority, prompt independent settlement before optional publication, append-only historical readbacks, final current observation and broad pause verification. |
| Scope and budget | At most 12 original SOURCE GETs plus four eligible original POST GETs/32 units, subject to fresh real budget/account, original policy/rights/STOP and independent evidence. |
| Scientific acceptance | Keep physical gate-out, identity tier, repeated performance, full denominators and family closure independent of green execution or conditional settlement. |

The actor-only workflow itself accepts a reviewed day index; the hardcoded Day5 scope is in its owner helper. This is an integration gap, not evidence that its observed historical actor check failed. No new F/I/T/C identifier is assigned for this audit. Implement the coordinated existing runner extension rather than create a competing pipeline or invoke the current Day5 bootstrap with a substituted environment day.

The previous read-only Shell searches completed with no matching authentic Day5 journal files in the checked owner roots and bounded alternate locations. No provider, DB, deployment or dispatch operation was initiated by this dependency audit. All six scientific P0 requirements remain open.
