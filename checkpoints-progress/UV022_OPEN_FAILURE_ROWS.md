# Old failure rows still marked NOT_CLOSED

Read Dec 29 from `CURRENT_GOVERNANCE/TIERS/TIER_F_FAILURES.md`: 36 rows are NOT_CLOSED. Real closure needs
Cycle 2 evidence (checklist item 135). This page says what stands behind each one before launch.

## Named by at least one test or code file (20)

F003, F005, F010, F015, F016, F017, F018, F021, F024, F026, F027, F029, F030, F031, F033, F034, F041,
F042, F048, F060. A name in a test shows the case was considered. It does not by itself prove the fix.

## Not named by any test (16)

| Row | Short name | What was found in UV022 | Verified? |
|---|---|---|---|
| F007 | missed clock wake | backup clock and stall alert exist | seen running |
| F008 | unclear failure messages, hidden pre-start events, unproven witness | jobs print a named error; the paid and outcome jobs are pre-checked with named unmet switches; a broken record link is named; an unknown write halts and is not repeated | tests: `uv022-post-admission-check`, `uv022-hourly-watch`, `uv022-record-trace`, `phase6b-source-pre-post-chain` |
| F011 | restricted login lacked outcome metadata | logins checked live (run 52652660835); database rehearsal | partly |
| F012 | restricted writer lacked sequence rights | database rehearsals run as restricted roles; `check-research-writer` | partly |
| F019 | source age measured from the wrong clock | age counts from when the response arrived; test `uv022-later-producer` refuses a 4-hour-old board bound seconds ago | test |
| F020 | second record after a retime | `packet.mjs` refuses a second record for one flight and horizon | code read |
| F023 | idle publisher held a lock | the UV022 record publisher takes no lock | code read |
| F036 | cancelled wakes | production workflows set `cancel-in-progress: false` | code read |
| F037 | one slow lane starved the others | wake lanes run in parallel (`uv022-branch-relay-wake.mjs`) | code read |
| F038 | source swapped on a read retry | a changed response hash is refused; tests in `original-lanes.test.mjs` | test |
| F039 | parsed object differed from signed bytes | board frames are decoded from the pinned bytes (`fids.mjs`) | partly |
| F044 | newer policy rejected older records | outside Cycle 2: it arose when a new policy was added partway through the old calendar. Cycle 2 has one signed policy from day 1 and reads no earlier day | reason checked Dec 30; its tests stay on `main` |
| F045 | newer clock applied to older records | outside Cycle 2: same change of policy partway | same |
| F051 | reviewer key not bound | fingerprint checked (`review.mjs`, `protected-runtime.mjs`) | code read |
| F053 | approval flag without a real review | input files stored only if their hash matches an approval | partly |
| F054 | release checks went stale before merge | outside Cycle 2: a guard for merging into `main`, which UV022 never does. Its own release refuses unless CI is green and the clock's pin equals the branch head | reason checked Dec 30 |
