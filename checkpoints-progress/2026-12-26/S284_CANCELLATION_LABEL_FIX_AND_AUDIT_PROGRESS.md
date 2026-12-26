# S284 - cancellation label defect fixed; full re-audit in progress (December 26, 2026 PST)

## Fixed
1. **Cancelled flight was labelled "not revised".** `draftConditionalPostMembers`
   never read `status`, so a cancelled service that kept its old scheduled time
   became value 0. Amendment E keeps cancellation separate. It now returns
   `CANCELLATION_SEPARATE_OUTCOME` and no label (test added). The POST side is
   not installed, so no stored label is affected.
2. **S283 CI failed.** The release audit refused the new `.sql` file
   (`RUNTIME_UNCLASSIFIED`). The guard is unchanged; the measurement is now
   `scripts/uv022-owner-label-prevalence-readonly.sh`. S283 CI run 52027888814
   did not pass and 7859ba20c was never pinned.

## Open findings (not fixed here)
- F-A `fids.mjs` confirmed-leg id includes the scheduled time, so a retime makes
  a new flight id (V3.9 7.1 and 21.3 want a stable one). Labels match on
  flight+origin+destination, so they are unaffected; counts may double.
- F-B A flight retimed beyond the POST window is `NO_POST_MEMBER`, so the
  largest revisions can drop out and bias the label toward 0.
- F-C One provider attempt per request (V3.9 allows 3). Kept: no-replay rule.

## Read so far in the re-audit
In full: `V3.9_F8_FULL_PLAN.md`; `server/collection/` fids, source,
signed-source, pre, post; policy.mjs lines 1-100. Everything else in
`CURRENT_GOVERNANCE`, `server/` and `scripts/` is not yet re-read in full.

UV022 is still not ready to deploy (master plan sections 19 and 20).
