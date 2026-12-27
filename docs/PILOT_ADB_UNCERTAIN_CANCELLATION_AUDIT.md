# Original pilot AeroDataBox uncertain cancellation source correction

AeroDataBox status `CanceledUncertain` is **not** a confirmed cancellation. The original teammate merger set the internal `cancelled` boolean for both `Canceled` and `CanceledUncertain`, while evaluation code already excluded uncertain outcomes. That contradiction could bias aircraft-chain, airport disruption-rate and overnight-flight inputs.

The source adapter now sets `cancelled:true` only for `Canceled`, and sets `cancelUncertain:true` for `CanceledUncertain`. The live input layer excludes uncertain operational states from disruption denominators; scheduled airport bank density remains a separate count of visible scheduled legs. A previous-leg uncertain cancellation cannot become a confirmed predecessor cancellation or yesterday outcome.

[Four synthetic original-source regressions](../tests/live-uncertain-cancel-source.test.mjs) accompany this correction, including confirmed status positive controls. It does not establish independent airline status, physical gate-out, authentic provider receipt clocks, paid rights or customer model reliability.
