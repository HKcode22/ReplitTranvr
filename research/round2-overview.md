# Round 2: why the model misses, and what we add

**Current physical layout:** These Round2 research notes now live directly under [`research/`](README.md), second-generation original source is in [`scripts/combined-round2/`](../scripts/combined-round2/), original FAA-derived Parquets are in [`data/`](../data/README.md), and exact original scores live under [`reports/combined-round2/`](../reports/combined-round2/). All prior Git source bytes are preserved in commit history and mapped in the [relocation ledger](../governance/PILOT_RESEARCH_RELOCATION_MANIFEST.json).

Started 2026-12-20 16:35 UTC at Karim's request: higher accuracy, deep study of misses, many logged tries, every possible cause audited.

- CAUSES.md: 40 causes of delays and cancellations, whether each is knowable live at 24/6/2 h, the source, whether v1 uses it.
- RESEARCH.md: products and papers, build vs buy.
- LIVE_TEST_PLAN.md: AeroDataBox shadow test in Replit (setup, units, timeline).
- results/TRY_LOG.tsv: every try (id, horizon, dev period, month, top-10% hit rate, recall, AUC, Brier skill, what changed).
- results/miss_sep2026_2h.json: breakdown of the September 2026 2-hour misses.
- data/faa_events.parquet, data/faa_plans.parquet: FAA ATCSCC ground stops, delay programs, arrival/scheduling delays and morning operations plans, Dec 2024 to Dec 2026, parsed from fly.faa.gov with each advisory's send time.
- scripts/combined-round2: data pulls, input builders, try harness.

Honesty rules for round 2: October 2026 is already graded and is not used for any choice. Dev periods: Sep 2026, Jul 2025, Jan 2026. The next sealed grade is April and June 2026 (rolling origin) and November 2026 when BTS publishes it. Every outcome-based input counts a past flight only once it has surely landed before the prediction time.
