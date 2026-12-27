# Original BTS advisor review usefulness, actual fixed daily capacity

**New independent utility analysis of completed actual LightGBM models** from [real source fit #51270270816](https://github.com/HKcode22/ReplitTranvr/actions/runs/51270270816), already independently original-artifact-verified [#51275632303](https://github.com/HKcode22/ReplitTranvr/actions/runs/51275632303). The script [`scripts/pilot_original_bts_advisor_utility.py`](../scripts/pilot_original_bts_advisor_utility.py) uses exact original aggregate `report.json` SHA256 `8ece801063575f3e0d9ae0a76d6f66997c128a8fb94aebdc6185f027cf209a53`. It rechecks the full 4-fit source, original 21 months/labels/feature/score/capacity accounting with an independent verifier before emitting only anonymous aggregate metrics. A new [GitHub CI](../.github/workflows/pilot-original-bts-advisor-utility.yml) downloads those fixed original bytes, runs five adversarial tests, generates the actual 5/10/20% review workload; **new CI pending** until verified.

## What the original 23-feature research baseline actually provides

At fixed capacity each day, the same **285,714 previously examined April–June 2026 scheduled flights** are eligible; 91 service dates, with 10% capacity choosing **28,608 flights to review**. The probability score is a *retrospective ranking suggestion*, **not an airline risk notification or evidence of preventing disruption**.

| Target | Capacity | Original 23-feature catches | 34-feature catches | Uniform same-day random expected catches | Original 23-feature baseline lift vs random |
|---|---:|---:|---:|---:|---:|
| Cancellation | 5% | 655 | 612 | 165.05 | 3.97× |
| Cancellation | **10%** | **1,126** | **1,059** | **329.57** | **3.42×** |
| Cancellation | 20% | 1,747 | 1,656 | 658.79 | 2.65× |
| Material60 | 5% | 2,842 | 2,850 | 1,272.40 | 2.23× |
| Material60 | **10%** | **5,350** | **5,329** | **2,540.63** | **2.11×** |
| Material60 | 20% | 9,493 | 9,487 | 5,078.07 | 1.87× |

This is a genuinely useful improvement in **ranking over same-day random review** compared with no ranking, although this comparison is already-exposed retrospective research, **not** evidence that our latest lagged features improved the baseline.

## What a human advisor would face at 10% capacity

| Metric | Cancellation 23 | Material60 23 |
|---|---:|---:|
| Known disrupted events on comparison | 3,292 | 25,375 |
| Known events caught by review | **1,126** | **5,350** |
| Events missed | **2,166** | **20,025** |
| Known false reviews | **27,482** | **23,258** |
| Review precision lower bound | **3.94%** | **18.70%** |
| Known event recall | **34.20%** | **21.08%** |
| All-scheduled review slots | 28,608 | 28,608 |
| Unknown outcome labels in the all-scheduled pool | 0 | 1 |

**Implication:** despite improved ranking over random, the baseline is nowhere near a self-justifying customer risk alert: about 96% of cancellation reviews are known negatives, and at least 2,166 known cancellations would still be missed at 10% capacity. Review-time costs, client itineraries, airline waiver eligibility and false-alert trust have **not** been measured. The one unknown Material60 outcome remains in the eligible review pool and does **not** become a negative or an excluded flight. Different 5/10/20% budgets explicitly trade off advisor workload and missed events.

The 34 lagged challenger deteriorated raw Brier/AUC/AP and both 10% captures (−67 cancellations; −21 material disruptions), and its minor +8 events at 5% Material60 capacity is **not** reason to promote after repeated exposed Q2 comparisons. Both 23 and 34 are research models only, neither is a deployed TravelPlex probability or readiness pass.

## Next direction

Freeze the original 23-feature baseline as a research reference; do not tune after viewing already-exposed Q2 outcomes. Establish **original as-of provider schedule/flight/assigned aircraft, FAA and issued weather source receipts at real T−2/T−6** and availability/missingness across selected flights. Then collect separately approved future labels and evaluate confidence/calibration, daily review burden and actual human decisions. Preserve all original teammate weights and no paid/customer data. **`customerReady=false`.**
