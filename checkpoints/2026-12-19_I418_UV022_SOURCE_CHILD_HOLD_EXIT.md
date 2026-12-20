# I418/T415 — protected SOURCE hold reaches actual child process status

Branch: `phase6b/uv022-clean-restart`; parent `67e6b30132ebaf666f94195b4b8a12f75fe47793`. December 19, 2026 Pacific.

The native SOURCE adapter returns `uv022ExecutionHold:true` when there is neither a verified original nor acknowledged HTTP 204. The complete-main staged CLI previously logged this result and exited zero, allowing same-query PRE steps guarded by GitHub `success()` to proceed. The existing integration recipe now sets the child exit code to 2 after logging the redacted hold. No new provider path, retry, queue, or global PRE gate. Existing success and legacy behavior unchanged.

T415 exercises the actual staged guard and checks the existing two dependent workflow step conditions. F003/F048, C006/C009, W218/H218, S044; four canonical registers and manifest pins updated atomically. The test requires the staged native main file; clean-tree test skips that native fixture. Local full test execution not available in this editing session; successor CI required. Predecessor [CI 50581692364](https://github.com/HKcode22/ReplitTranvr/actions/runs/50581692364) was running at review. Do not cancel it by triggering another batch prematurely.

No main/pilot, production, paid request, role grant, scheduler or relay changes. Protected startup and future scientific observations remain separate.
