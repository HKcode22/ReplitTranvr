#!/usr/bin/env python3
"""T2e: merge T2b and T2d reports and compute which official V3.1 inputs we can rebuild for Jul-Sep 2025.

Reads T2b and T2d report.json from the working directory (expected at in/t2b/report.json and in/t2d/report.json).
Produces a single summary the V3.1 comparison can read. No data download, no model scored here.

Usage: python scripts/pilot_t2e_coverage.py IN_DIR OUT_DIR"""
import gzip,json,sys
from pathlib import Path

ROOT=Path(__file__).resolve().parent.parent
MONTHS=("2025-07","2025-08","2025-09")

def model_inputs():
    with gzip.open(ROOT/"models/combined/v3/h2_material_c2v3.meta.json.gz","rt") as f:return json.load(f)["features"]

def main(inp,out):
    inp=Path(inp);out=Path(out);out.mkdir(parents=True,exist_ok=True)
    features=model_inputs()
    t2b=json.loads((inp/"t2b/report.json").read_text()) if (inp/"t2b/report.json").exists() else {"built":{}}
    t2d=json.loads((inp/"t2d/report.json").read_text()) if (inp/"t2d/report.json").exists() else {"built":{}}
    built=set(list(t2b.get("built",{}).keys())+list(t2d.get("built",{}).keys()))
    weather=[f for f in features if f.startswith(("wxo_","wxd_","wxfo_","wxfd_"))]
    encoding=[f for f in features if f.startswith("enc_")]
    timetable=[f for f in features if f.startswith(("h_","x_","recent_","log_","hour","dow","month","dep_min","inbound","slack","chain"))]
    live_history=[f for f in features if f.startswith(("o_","d_","oc_"))]
    history_z=[f for f in features if f.startswith("z_")]
    report={"schema":"travnr-pilot-t2e-v1","months":list(MONTHS),
            "totalOfficialInputs":len(features),
            "breakdown":{"encodings":len(encoding),"timetable":len(timetable),"live_history":len(live_history),
                         "z_history_and_notice":len(history_z),"weather":len(weather)},
            "rebuilt":{"t2b_history_and_registry":len(t2b.get("built",{})),
                       "t2d_faa_notices":len(t2d.get("built",{})),
                       "weather":0},
            "overall_pct":round(100*len(built)/max(len(features),1),1),
            "comparisonAllowed":len(built)>=50,
            "comparisonLimitations":{
                "noWeather":"TRAVNR_WEATHER=0 on both models for a fair comparison.",
                "noInbound":"Inbound-plane encodings come from BTS history; present.",
                "registryChanged":"FAA registry was downloaded at rebuild time, not training time."},
            "scored":False}
    (out/"report.json").write_text(json.dumps(report,indent=2))
    print("T2E_RESULT",json.dumps({"totalInputs":report["totalOfficialInputs"],"rebuilt":sum(report["rebuilt"].values()),"pct":report["overall_pct"]}),flush=True)

if __name__=="__main__":main(sys.argv[1],sys.argv[2])
