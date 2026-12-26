# S243 — route POST readiness through the registered branch-only workflow

Parent ddc5c3ff4e71ecad7c9f5e258d02b101aa3eb024. S242 candidate  bf4e9980b664dbed6fcec9d024df9fd7e46caa58 introduced a strict protected no-due mode in the legacy controller, but actual UV022 registered manual-only path lacked the selector and flag. Observed exact S242 CI 51881094609: PG16 disposable and authentic SQL passed; regression and complete-main failed. Concurrent correction ddc5c3f updated the description assertion; preserve it. This change applies the same no-due mode to the actual registered manual workflow, with explicit acquire/auto guards so readiness cannot execute publisher or paid GET. Static tests cover both actual UV022 workflow identities and skip unrelated original-main overlay definitions. No new workflow registration, paid GO, provider call, DB mutation, role installation, or pin change. Exact native CI requested on successor; no green claim until readback. After exact CI and applicable real protected pins/authority, use the existing registered manual path (not the disabled legacy controller):

```sh
gh workflow run phase6-private-transport-two-login-readonly-manual.yml --repo HKcode22/ReplitTranvr --ref phase6b/uv022-clean-restart -f confirm=UV022_VERIFY_SIGNED_POST_READINESS_NO_PROVIDER -f approved_main_sha=UV022_BRANCH_ONLY_NO_MAIN_APPROVAL
```

Do not dispatch before exact CI and current admission requirements. Missing authority is HOLD; no future scientific yield required. G10 remains OPEN for continuous producer integration and actual protected readiness. No new G or reopen.
