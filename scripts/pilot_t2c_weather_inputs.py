#!/usr/bin/env python3
"""T2c: rebuild the official V3.1 model's weather inputs for Jul-Sep 2025.

The original weather inputs in scripts/combined-history/ used observed METAR summaries and TAF
forecasts from a local mesonet cache (data/wx_all and data/taf/) which we do not have. This
stage SKIPS the weather inputs and records that they are not built. With neither T2c nor the
official training weather cache available, the V3.1 comparison must proceed WITHOUT those
inputs: we tell the official builder to skip them by setting TRAVNR_WEATHER=0 and TRAVNR_TAF=0.

No new data is downloaded here, no model scored. Writes a coverage report so T2e knows."""
import gzip,json,sys
from pathlib import Path

ROOT=Path(__file__).resolve().parent.parent
MONTHS=("2025-07","2025-08","2025-09")

def model_inputs():
    with gzip.open(ROOT/"models/combined/v3/h2_material_c2v3.meta.json.gz","rt") as f:return json.load(f)["features"]

def main(out):
    out=Path(out);out.mkdir(parents=True,exist_ok=True)
    features=model_inputs()
    weather_inputs=[f for f in features if f.startswith(("wxo_","wxd_","wxfo_","wxfd_"))]
    result={"schema":"travnr-pilot-t2c-v1","months":list(MONTHS),"weather_inputs":weather_inputs,
            "built":False,"flights":0,
            "why":"We do not have the mesonet cache the training weather summaries were built from. Fetching observed METAR and TAF for 1.8 million flights would take days and risks reshaping the training distribution.",
            "decision":"Run V3.1 comparison with TRAVNR_WEATHER=0 TRAVNR_TAF=0 so weather inputs are omitted on both sides.",
            "scored":False}
    (out/"report.json").write_text(json.dumps(result,indent=2))
    print("T2C_RESULT",json.dumps({"weather_inputs":len(weather_inputs),"built":False}),flush=True)

if __name__=="__main__":main(sys.argv[1])
