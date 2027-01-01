# UV022 checkpoint — Dec 31 Pacific: PRE disposition, cohort attribution and release-transition drift

Parent feb3de0a1d73b5e3f7b43a93ed25c00b2760ff66. Canonical e70f04b61dd34f082592aadf0cced1e1c378f1b6 at observation; last live worker old ec1eb13b. Canonical offline 53102576742 running, candidate database CI 53102716641 queued. No SQL/paid request, pin, main or role changes. Existing scratch CI may be superseded by this new exact candidate according to its configured concurrency.

## Confirmed protected failure

Attestation run 53101765534/job 164438691396 at 06:47:36–06:49:37 UTC repeated UV022_PRE_ATTEST_UNMET V39_P5_POST_APPROVED_CODE_SHA and UV022_PRE_ATTEST_EXEC_HELD_NO_PROVIDER_NO_REPLAY ISSUE UV022_PRE_ATTEST_EXEC_HOST five times, then session ticks=5 failed=5 exit 2. Correct exact SHA refusal; do not relax. Canonical/worker versions differed during observed release; exact source of mismatched variable requires release owner readback. Item 191 added, 177/189 remain open. No evidence of permanently lost individual attestation.

## Implemented count-only repair

V0087 original task table proves all six queue states, cutoff, first write clock, receipt hash and immutable source_response_sha256. New scripts/uv022-pre-disposition.mjs uses parameterized active manifest and as-of database clock. It counts groups by horizon/state/due/write evidence/receipt evidence; validates and rejects invalid or duplicate groups; returns totals in disjoint terminal/unresolved buckets. No personal or source IDs or raw receipts returned. cycle-counts --pre-disposition invokes a repeatable-read read-only transaction with transaction_timestamp and exact active manifest. Retention can remove some evidence; receipt presence is not proof of valid on-time completion independent of queue state. Actual overdue count not refreshed yet; no individual task IDs exported. Local node 22.16.0 test run: 10 passed, 0 failed for identical helper and fixtures, including an illustrative 51/29/22 aggregate (not the actual state breakdown). New repository tests cover SQL shape and transaction; not executed on PostgreSQL.

Cohort count query previously joined source_population_query_id alone, which can multiply tasks or assign wrong cohort if multiple response mappings. Candidate uses exact source_response_sha256/response_hash; distinct cohort candidates grouped by original key, only unambiguous mappings accepted, otherwise LEFT JOIN unknown cohort. Existing total count must remain one per task. Item 192 tracks actual PG fixtures and production readback; no claim duplicates actually observed.

## Schema investigation 186/187

Original V0115 shows exact live snapshot-to-verified PRE task/manifest join. The candidate NOT_FOR_INSTALL schema illustrates durable PRE intentionally excludes snapshot ID; temporary link contains snapshot_id, but reportReaderGrants currently grants only row_id/expires_at_utc on link. The derived bundle count has only packet_id granted and no proven manifest identity. A scoped count-only database interface with independently reviewed role and expiry is preferable to widening grants or making provider identity durable. Do not change actual schema based on preview. No implementation of 186/187 claimed.

## Checklist

192 items: 108 done, 84 open. New 191/192; progress on 176,186,187; all acceptance remains open. Exact protected integration and task-level reconciliation needed. Canonical release must use the existing coordinated process. No new branch.