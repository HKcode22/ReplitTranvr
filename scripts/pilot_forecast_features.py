#!/usr/bin/env python3
"""X91: the airport weather forecast inputs of the X71 model, computed by the X30 training code from raw TAF rows.

request["taf"] = {airport: CSV text in the IEM archive layout}. Only airports the model was trained on (the six hubs)
are read. Only forecasts issued by the model's cutoff (150 minutes before departure, or asOf if earlier) are used.
Issue time stands in for receipt time, as in training: a live feed must record when each forecast arrived."""
import math
import pandas as pd
import pilot_live_features as live
import pilot_x30_full_forecast as x30
def features(flight,taf,as_of,minutes=live.CUTOFF):
    departure=live.utc(flight["schedDep"]);cutoff=max(float(minutes),(departure-as_of).total_seconds()/60);row={}
    for side,airport in (("origin",flight["origin"]),("dest",flight["dest"])):
        values=[math.nan]*13+[0.]
        if airport in live.HUBS and taf.get(airport):
            products,_=x30.parse(str(taf[airport]).encode(),airport)
            values=x30.features(products,sorted(products),airport,departure,cutoff)
        row.update(zip((f"{side}_full_taf_{n}" for n in x30.NAMES),values))
    return row
def uses_forecasts(model):return any("_full_taf_" in c for c in model.m.get("candidateColumns",[]))
