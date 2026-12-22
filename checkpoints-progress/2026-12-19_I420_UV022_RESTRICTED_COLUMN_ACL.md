# UV022 I420/T417 — restricted catalog column privilege parity

December 19, 2026 Pacific. Branch `phase6b/uv022-clean-restart`; parent `51c2d8cd7e392b832e235d2f415f13002e7c6e14`.

## Engineering

The existing role inspector checks table-wide SELECT and INSERT grants. A PostgreSQL role with only a column-specific grant can nevertheless perform restricted column reads or writes; `has_table_privilege` alone reports false in this case. A denied SELECT/INSERT pin could therefore incorrectly match.

Keep the existing full-table positive pins and negative no-access semantics. Inspect both table-wide and any-column privileges in the same catalog statement, without an extra checkout or query. UPDATE retains its existing any-column semantics. This change does not grant, revoke or expand production rights. If an actual owner-reviewed contract intends limited column access, that must be explicitly represented and reviewed; no new permission is inferred.

T417 checks absent, column-only and full-table grants using the existing Node role test and an actual PG16 fixture, plus revocation. The fixture uses the existing synthetic SOURCE role and a transient test relation, then drops the relation. No production schema change.

F048/C005/C009, W220/H220, S010/S022. All four canonical append-only registers and manifest pins synchronized.

## CI

The corrected I419 batch [50586163001](https://github.com/HKcode22/ReplitTranvr/actions/runs/50586163001) passed its Node regression job 156089796474 with 958 passed, 5 skipped, zero failures, including both the original single-page recovery and new bounded PREPARE regressions. Its other jobs were still in progress during I420 work. Exact successor CI is required; no full local suite executed here. Actual startup role plan/catalog and prospective observations remain separately outstanding.

No production change, paid request, new provider, database, scheduler or production role. No main/pilot changes.

## Corrective CI disposition — real preceding batch

[CI #50586477504](https://github.com/HKcode22/ReplitTranvr/actions/runs/50586477504) completed with Node regression and complete-main failing the same inherited C009 mock positive assertion: the test returned `select:true` without the new catalog booleans `select_any:true` and `insert_any:false`. Node: 958 passed, 1 failed, 5 skipped. Disposable PG16 and authentic original-main SQL jobs passed. Correct the inherited fixture only; maintain strict runtime role-denial semantics and actual PG16 role tests. Full corrected exact-head CI required. The prior release must not be marked green.
