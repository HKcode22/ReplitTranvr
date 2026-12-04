# December 4 — #1015 green and F034/F041 worker continuity correction

Owner #1014 coordinated adoption completed: target fe6af0f6bff3e0744c8edd2be3f247f13eff8126, relay 1cd8e68c32c2f7ab9c470d4e9ee0c6027d6768b3; retention 47435622097 both jobs success; paused pin readback passed. Scoped #1014 engineering DEPLOYED. [Retention run](https://github.com/HKcode22/ReplitTranvr/actions/runs/47435622097).

Exact #1015 f75a7c82d8a31e1d7105dabbcc6c63046a46b756: 12 observed workflows successful; 16/16 real restricted downstream settlement job 145399075304, T215 no-mock marker observed; non-draft, DEPLOY_PENDING. Retained PRE fixture is seeded; full upstream admission, protected execution and prospective paid evidence not established. [Exact V0116 job](https://github.com/HKcode22/ReplitTranvr/actions/runs/47435377111/job/145399075304). No additional production code is needed for the demonstrated downstream regression.

## Actual successor code correction

Successor corrects a bounded pending-worker false-green: a newer in-progress/queued dispatch older than 120 seconds must not be replaced by older successful worker evidence while inside the existing lane freshness window. Existing heartbeat entrypoint regression extended for five active statuses and peer isolation. CODE_COMPLETE_TEST_PENDING / DEPLOY_PENDING; no new workflow, DB, provider or paid authority. The existing two-minute test only protected very recent pending dispatches, leaving a newer dispatch at ten minutes unobserved while an older successful dispatch could be selected. The existing lane freshness limit already bounds eligibility; remove the redundant two-minute selection restriction. Do not declare a production recurrence from this code finding. Exact hosted tests and coordinated adoption remain pending. No historical evidence rewrite, no new F/I/T/C IDs or changes to the canonical full family counts (24 CLOSED / 36 NOT_CLOSED). Preserve F046 CLOSED.

The #1015 tested head is not modified. This is a separate stacked successor. Do not deploy before #1015 adoption; do not squash the reviewed executable source ancestor.
