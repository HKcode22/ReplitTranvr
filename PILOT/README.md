# Travnr Pilot — clean Replit file explorer

**Open this folder (`PILOT/`) in Replit.** Choose plain-English names below. There are no numbered categories inside this view and no model or research duplicates created here.

- **[Data](Data/)** — Original BTS/FAA/weather source files, integrity and rights. (Original organized alias: `00-PILOT-WORKSPACE/01-DATA-SOURCES`)
- **[Features](Features/)** — Historical and real as-of feature implementations. (Original organized alias: `00-PILOT-WORKSPACE/02-FEATURE-ENGINEERING`)
- **[Models](Models/)** — Model training code and preserved V1/V2/V3 bundles. (Original organized alias: `00-PILOT-WORKSPACE/03-MODEL-TRAINING`)
- **[Tests](Tests/)** — Original regressions, CI evidence and comparisons. (Original organized alias: `00-PILOT-WORKSPACE/04-TESTS-AND-CI`)
- **[Advisor](Advisor/)** — Private fictional-mailbox demo and human-advisor workflow. (Original organized alias: `00-PILOT-WORKSPACE/05-ADVISOR-DEMO`)
- **[Team](Team/)** — Original Mahid and Almurtada experiment rounds, no altered bytes. (Original organized alias: `00-PILOT-WORKSPACE/06-TEAM-RESEARCH-ROUNDS`)
- **[Results](Results/)** — Source-backed positive and negative experiment reports. (Original organized alias: `00-PILOT-WORKSPACE/07-ORIGINAL-RESULTS`)
- **[Governance](Governance/)** — Science requirements, decisions and immutable checkpoints. (Original organized alias: `00-PILOT-WORKSPACE/08-GOVERNANCE-AND-PROGRESS`)
- **[Replit](Replit/)** — Replit checkout, preview and operations guides. (Original organized alias: `00-PILOT-WORKSPACE/09-REPLIT-OPERATIONS`)

## Why old folders still exist

Every item above is a **Git symlink to the existing organized view**, which itself points to the original files. Old import paths, Mahid's and Almurtada's source code, the Round2 experiments, distinct saved V1/V2/V3 model manifests, hundreds of immutable checkpoints and GitHub workflow references remain in place. **No original file was deleted, renamed or duplicated.** Replit/Linux traverses the symlinks directly; GitHub's website may show the symlink target rather than expand it like a directory.

It is not safe to delete the existing original paths simply because two names look alike. The versioned weights contain seven authentic identical-content Git groups; same-named original research scripts also contain *different* code. Use `npm run repo:names` for SHA-based basename comparisons and `npm run repo:audit` to verify that **all 1,136 original tracked paths** survive.

If this folder is not visible in Replit, the local checkout has not yet been synchronized from GitHub. Follow [the guarded pilot-only Replit update procedure](../docs/REPLIT_MISSING_SCRIPTS_RECOVERY.md) and **never use `git reset --hard` or delete files to make this appear**.

A cleaner explorer is not a live TravelPlex integration, approved waiver or qualified T−2 model. See [the existing scientific decision board](../docs/PILOT_ENGINEERING_AND_SCIENCE_DECISION_BOARD_2026_12_21.md) and [latest checkpoints](../checkpoints/README.md).
