# X71 material-60 model with weather forecasts (research candidate)

From run 53133537968, the 2.5 hour horizon. Inputs: schedule, FAA notices, observed weather, airport forecasts (TAF),
earlier departure statuses and the usual inbound flight. It refuses without FAA, observed weather and the origin
forecast. It met the Brier rule in both periods; the cancellation version did not and is not saved. X94 (run
53155887073) found it better than X56 on identical flights in both periods, and its replay through the scoring
service passed; an earlier replay failed because the test omitted next-UTC-date forecasts. Historical data only, no
live feed, not promoted. The only change after training is the "featureSet" label in model.json. Not for customers.
