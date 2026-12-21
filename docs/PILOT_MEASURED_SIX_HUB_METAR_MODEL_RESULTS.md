# Genuine six-hub archived METAR model results — verified, not customer released

**Measured from the successful original GitHub artifact, December 21, 2026.** [Full actual weather-source + model CI #50796014203](https://github.com/HKcode22/ReplitTranvr/actions/runs/50796014203) **PASS**; [original aggregate evidence artifact #17436833705](https://github.com/HKcode22/ReplitTranvr/actions/runs/50796014203/artifacts/17436833705). Source SHA `20e24743455629940cd4be12ea940d0d10bb854a`. The numbers below were read from `six-hub-aggregate/report.json`, not assumed from a workflow name. These are **six actually fitted models**: two static per-head and two different forecast-time source variants for each of two heads.

## What was really trained?

Exactly **277,176** selected six-airport historical BTS flights from **10 selected calendar months**: train **104,438** 2025, calibration **78,004** Jan–Mar 2026, exposed retrospective comparison **80,734** Apr–Jun 2026. All six origins: ATL 53,793, DEN 53,668, DFW 53,372, LAX 32,544, ORD 59,059, STL 10,740. This is a *separate* cohort from the 34-month, 800k-sampled schedule-only baseline or the 21-month 1.14M train cohort. Never compare their raw AUCs as though denominators agree.

The source adapter acquired **60 original archived IEM airport-months** and joined eligible METAR observations at T−6h and T−2h *historical proxy cutoff minus 30 minutes*. The source-only gate records original SHA and non-null fields, and individual flight vectors stay on the runner. **18 numeric weather derived fields** plus 9 original schedule families. The archive contains observation timestamps, not a proof that TravelPlex's live service could have received the same information at each cutoff.

## Actual matched original comparison on the same 80,734 flights

| Independent label | Historical horizon | Static-only ROC AUC | With METAR ROC AUC | Static AP | With METAR AP | Static Brier | With METAR Brier |
|---|---|---:|---:|---:|---:|---:|---:|
| Cancellation | T−2h | 0.6027 | **0.7394** | 0.0241 | **0.0744** | 0.016062 | **0.015675** |
| Cancellation | T−6h | 0.6027 | **0.6943** | 0.0241 | **0.0422** | 0.016062 | 0.016037 |
| Material60 | T−2h | 0.6482 | **0.7026** | 0.1669 | **0.2544** | 0.090725 | **0.086678** |
| Material60 | T−6h | 0.6482 | **0.6841** | 0.1669 | **0.2020** | 0.090725 | **0.089017** |

*ROC AUC* asks whether higher-risk flights tend to rank above lower-risk flights; **0.5 is random-ranking performance**. *Average precision (AP)* measures performance when the high-risk class is relatively uncommon. *Brier score* penalizes inaccurate risk probabilities: **lower is better**, but calibration and future generalization need separate verification. The static comparator is matched within *this* six-airport CatBoost study; it is not identical to the older 800k static logistic model.

**Actual advisor usefulness at 10% daily capacity, not hypothetical perfect predictions:**

- Cancellation on T−2: exactly **8,035 reviews**; matched static catches **241 of 1,306** known cancellations, weather catches **414 of 1,306**, with **7,621 non-cancellation reviewed**.
- Material60 on T−2: exactly **8,035 reviews**; static catches **1,631 of 8,371** known material events; weather catches **2,168 of 8,371**, a gain of **537** caught events and **537 fewer false reviews** (weather **5,867 false**, static **6,404 false**).
- Material60 on T−6: exactly **8,035 reviews**; static catches **1,631**, weather **1,849 of 8,371**, with weather **6,186 false**.

Actual paired-day bootstrap (91 comparison dates) for T−2 **material** weather-minus-static Brier (new minus static) is **−0.004047**, with descriptive 95% date-block interval **[−0.005411, −0.002875]**. For T−2 **cancellation**, the corresponding interval is **[−0.000847, +0.000039]** and crosses zero: do NOT claim conclusively better calibrated cancellation probabilities merely because AUC and AP improved.

## Technical next choices

1. **Keep the archived weather T−2 material learner as a research challenger** and measure whether the gains remain on new genuinely untouched future issue-time inputs. It is not the production champion yet.
2. **Fix real FAA input handling and compare the original 12 FAA fields** on its own exact source-matched six-hub cohort. The first real job #50797367036 failed at missing FAA event validity end represented as `pd.NaT`; the corrected input must remain UNKNOWN, not a fake zero/empty restriction. Re-run full source QA before fitting.
3. **Compare the historical 28-feature calendar/bank additions on the 1.14M cohort** only after the exact-head 21-month CI completes. This answers whether historical source features independently help before combining all sources.
4. **Don't concatenate 163 saved metadata feature names with every new dynamic source.** Validate original issue/receive timestamps, airport/timezone/flight identity, no future weather observation, source missingness and actual source rights first.
5. **For TravelPlex this week:** deliver the verified, anonymous human-advisor-only historical/synthetic demo with clear uncertainty and no real booking/email; source-received live risk and customer-specific waiver/seat/fare evidence remain separate human and engineering gates.

## Verdict in plain English

**Yes, one set of real models improved.** Weather augmentation substantially improved *retrospective material-risk ranking and advisor event capture* on 80,734 same-flight examples, especially at two hours. That's encouraging but does not prove customer readiness, production forecast time, all US airports, or unseen prospective accuracy. The historical comparison window was previously examined by the research team; repeated iterations on it can overfit our project decisions even without numeric model leakage.
