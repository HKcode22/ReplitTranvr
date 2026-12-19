> PREVIOUS DIAGNOSIS SUPERSEDED: the owner already resolved the original UNTRACKED .replit conflict and passed 37 tests. The current problem is a busy 8799, HTTP 404 health from an unidentified listener and a platform-modified TRACKED .replit. Use [PORT_8799_RECOVERY.md](PORT_8799_RECOVERY.md) instead.

# Replit pilot — fix blocked git pull and legacy Run/tsx workflow

**Observed user-reported blocker, December 18 Pacific:** In `$HOME/workspace`, the actual working checkout was the old pilot commit `3190843`. `git pull --ff-only origin pilot` **aborted**, because an untracked local `.replit` would be overwritten by the new tracked pilot `.replit`. The 29 passing `npm test` cases, 55-tier register and model startup therefore refer to the **stale checkout**, not the newer GitHub pilot. Separately, Replit's existing **Run button workflow** attempted `./node_modules/.bin/tsx` and failed. The actual Node historical demo announced a listener on `0.0.0.0:8799`; this does not prove Replit's selected Run workflow, Preview routing or published `hamza-live` deployment are correct.

**Do not install tsx simply to hide the startup error. Do not alter the protected hamza-live build pin, deployment credentials, production SQL, provider or UV022.** A separate read-only inspection concerned the old published receiver and reported an unrelated stale V39 build pin; that deployment is not the pilot preview.

## One-time recovery command — paste the entire block into the actual pilot Shell

This block **only runs if the Git branch is `pilot` and the npm package is the independent pilot**. It refuses tracked local changes. If `.replit` is untracked, it moves it intact to a timestamped backup **outside the repository** in `$HOME/.travnr-pilot-replit-backups`. It never deletes or edits it. Then it fast-forwards only `pilot`.

```bash
(
set -Eeuo pipefail
cd "$HOME/workspace"
test "$(git branch --show-current)" = pilot
node -e 'if(require("./package.json").name!=="travnr-independent-pilot")process.exit(2)'
git diff --quiet
git diff --cached --quiet
if [ -L .replit ]; then echo "Refusing symlink .replit" >&2; exit 1; fi
if [ -e .replit ] && [ -z "$(git ls-files -- .replit)" ]; then
  umask 077
  mkdir -p "$HOME/.travnr-pilot-replit-backups"
  BACKUP="$HOME/.travnr-pilot-replit-backups/legacy-replit-$(date -u +%Y%m%dT%H%M%SZ)-$$"
  mv -- .replit "$BACKUP"
  echo "Original local configuration preserved at: $BACKUP"
fi
git pull --ff-only origin pilot
git log -1 --format='%h %s'
grep '^run = ' .replit
npm test
npm run tiers
npm run checkpoint
)
```

If this exits on a guard, **do not run `git reset --hard`, `git clean`, or delete `.replit`**. Inspect `git status --short` and the branch before making other changes. After the pull, the repository contains the pilot Node-only `.replit` with `run = "npm run demo:public"` and `localPort = 8799`.

## Show the actual preview (two shells)

1. In Replit's toolbar, **Stop** the old failing workflow. Open the dropdown next to **Run** and select **Run Replit App** (the default `.replit` command), rather than the legacy TypeScript workflow. Replit documents that saved workflows override which command Run executes: https://docs.replit.com/features/workspace-tools/workflows .
2. If a saved custom workflow must be kept, edit only its pilot development shell task to `npm run demo:public`; do not modify a separate production receiver workflow or its deployment settings. Or simply use Shell A:

```bash
cd "$HOME/workspace"
npm run demo:public
```

3. With the Node server running, open **Shell B** in the same Replit workspace:

```bash
cd "$HOME/workspace"
npm run preview:check
curl -fsS http://127.0.0.1:8799/healthz
```

Expected proof: `PILOT_PREVIEW_PASS`, `modelVerified: true`, `modelRunId: 50011607358`, `agencyPreview: SYNTHETIC_ONLY`. Then open **Replit Preview for port 8799**, not the published `travnr-hamza.replit.app` receiver. The pilot shows its historical-score demo at `/` and synthetic agency page at `/agency-preview`. The `/healthz` route never queries production SQL or a paid API.

If the second-shell check passes but the Replit preview still crashes with `tsx`, the **Replit UI is launching the wrong saved workflow**, not the pilot HTTP server. Check Workflows selection; do not change model packages or disable scientific guards. If the second-shell check fails, copy only its status/error, `git rev-parse --short HEAD` and `ss -ltn '( sport = :8799 )'`; never expose secrets.

## Checkpoints and honest boundaries
- `npm run checkpoint`: local HEAD, branch, real tracked `.replit` state and counts from the pilot's canonical TIERS ledger; no online CI status claims.
- `governance/CHECKPOINTS.md`: dated evidence of which work is checked and external blockers.
- `npm run preview:check`: actual local HTTP + model metadata + synthetic agency preview + schedule scoring, not a simulated CI-only acceptance.
- GitHub `Pilot — registered model public preview smoke`: real registered model download, verify, launch and HTTP probes on a separate runner. A green job proves the **repository can serve**, but cannot prove this specific Replit app's selected workflow or browser Preview currently displays it.
- The unrelated **published hamza-live / UV022 V39 pin and dependency inspection** remains outside pilot scope; no publish, migrations or production startup changes here.

## Source-backed GitHub confirmation (does not touch Replit)
The dedicated public preview CI [50462972933](https://github.com/HKcode22/ReplitTranvr/actions/runs/50462972933) passed on head `9c54b809` after actually downloading the registered historical model and exercising the running server and synthetic agency page. The matching [offline CI 50462972857](https://github.com/HKcode22/ReplitTranvr/actions/runs/50462972857) also passed. Your actual local state still needs its untracked .replit backup and fast-forward. Do not misinterpret a green GitHub runner as a repaired Replit Run dropdown or a successfully republished hamza-live deployment.
