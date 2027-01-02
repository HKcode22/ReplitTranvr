# X99 material-60 model without observed weather (research candidate)

From run 53247714925, the 2.5 hour horizon. Same as X71 but trained without observed weather reports: inputs are schedule,
FAA notices, airport forecasts (TAF), earlier departure statuses and the usual inbound flight. X98 found observed weather
added no measurable value; X99 confirmed it: top-10% catches 2338 vs 2325 (TEST) and 2945 vs 2943 (LATER), paired Brier
intervals straddle zero, and the replay through the scoring service matched research scores on all five days.
So it may stand in for X71 where no observed-weather feed exists. Historical data only, no live feed, not promoted.
Not for customers.
