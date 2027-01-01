# X71 material-60 model with weather forecasts (research candidate)

From run 53133537968, the 2.5 hour horizon. Inputs: schedule, FAA notices, observed weather, airport forecasts (TAF),
earlier departure statuses and the usual inbound flight. It refuses without FAA, observed weather and the origin
forecast. It met the Brier rule in both periods; the cancellation version did not and is not saved. It has NOT been
replayed through the scoring service, and X56 and X71 have not been compared head to head. The only change after
training is the "featureSet" label in model.json. Not for customers.
