# Dependency publishing repair — December 5, 2026 UTC

## Source and review

- Branch: `maintenance/replit-dependency-security`.
- Dependency repair was already recorded in `d80d453afaaf021ca2269b58c33d12dc10266fec` before this work resumed.
- Reviewed protected executable delta from the previous source pin: only the dependency manifest and lockfile. No application, scientific, provider, or database code changed.
- The manifest and lockfile retain Vite 7.3.8, cross-spawn 7.1.0, and CommonJS-compatible p-limit 3.0.2; yocto-queue is absent. ESLint resolves to 10.16.0.
- Fixture repairs committed at `536b8e73a05b96cd5b8a856c340091e85440226f`.
- Configuration-only pin adoption committed at `7eb531f9`; the V6 wrapper and all its checks remain unchanged.
- This is direct engineering review and user-authorized source-pin adoption, not independent approval or scientific acceptance.

## Verification

- TypeScript: passed.
- Full clean-checkout suite: 665 files passed, 49 skipped; 4,964 tests passed, 282 skipped, zero failures.
- Targeted Git-filter, authentication and repository scan fixtures: 23/23 passed.
- After pin adoption, callback build/release suites: 10/10 passed.
- Existing V6 source-equivalence preflight and exact callback-only build command: passed.
- Built binary in managed-workspace mode: listened successfully; GET `/` returned HTTP 200.
- Production-mode local startup: failed before listening when the existing sealed-configuration object lookup received App Storage HTTP 403. No storage ACL or credential change was attempted. This is not evidence of the hosted deployment's result.

## Remaining hosted verification

The user must initiate Publish. No hosted attempt was started by this work. Check installation through the hosted firewall, compilation, and startup for the new exact revision; do not infer hosted success from local tests. If startup also returns App Storage 403, reconcile the existing deployment's bucket access without bypassing sealed-configuration or custody controls.

No push, production database mutation, paid provider operation, scientific collection, or source-guard bypass was performed. Existing no-Replit-Agent/connector and no-Codex external invocation restrictions remain in effect; no such external agent or review service was invoked.
