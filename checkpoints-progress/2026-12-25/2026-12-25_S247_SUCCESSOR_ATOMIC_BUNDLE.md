# S247 — successor migration bundle and cycle scoped presence

Parent b6f85663e9c5f2d56838cace95319eb6b9dcc9fa.

## S247 — combined successor-cycle migration and cycle-scoped census (Dec 25 PST)

G11/G14/G16: corrected the actual signed-index presence diagnostic to separate equal parent-day ordinals after namespace migration; legacy schema remains supported and partial namespace fails closed. G11/G16: deterministic disabled successor migration candidate now composes the existing authority-history, private-epoch, calendar/draw, cycle-aware retention and disabled rollover builders in one transaction with owner check before DDL and exact byte commitments. No authorization, schema installation, execution or cycle activation. G17: new regression tests for scope, order, drift and no activation. S246 regression and disposable PG16 passed at initial check; other jobs were running. Exact successor CI requested. All six full-scope gates remain open until their actual missing requirements are verified; no new gates or Stage C prerequisites.

This is an offline compiler, not an owner installer. Combined transaction has not been executed on actual PostgreSQL; separate component PG16 evidence is historical. Actual independently authorized cycle-specific input, reviewed migration and writer compatibility remain required. No new credentials, production mutation or paid call.
