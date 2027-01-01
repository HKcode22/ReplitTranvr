#!/usr/bin/env python3
"""Independent readback of the experiment bank, X14 and X17 aggregate reports: re-derive every preregistered
verdict, check capture arithmetic, and require the shared reference model to score identically across groups."""
import argparse,json,math
from pathlib import Path
TARGETS=("cancellation","material_60");PERIODS=("TEST","LATER");GROUPS=("families","tuning","features","calibration")
def require(ok,msg):
    if not ok:raise ValueError("PILOT_BANK_READBACK_REFUSED: "+msg)
def flags(r):require(r["customerReady"] is False and r["promotionAllowed"] is False,"prohibited claim")
def interval(v):
    a,b=v["interval95"];require(math.isfinite(a) and math.isfinite(b) and a<=b,"interval order");return a,b
def bank(reports):
    require({(r["group"],r["target"]) for r in reports}=={(g,t) for g in GROUPS for t in TARGETS} and len(reports)==8,"all eight bank reports")
    out={}
    for r in reports:
        require(r["schema"]=="travnr-bank-v1","schema");flags(r);require(set(r["periods"])==set(PERIODS),"periods")
        for p,q in r["periods"].items():
            for n,c in q["candidates"].items():
                require(c["caught10MinusReference"]["difference"]==c["caught10"]-q["reference"]["caught10"],"capture arithmetic "+n)
                interval(c["brierMinusReference"]);interval(c["caught10MinusReference"])
        derived={n:all(r["periods"][p]["candidates"][n]["brierMinusReference"]["interval95"][1]<0 for p in PERIODS) for n in r["periods"]["TEST"]["candidates"]}
        require(derived==r["beatsReferenceBothPeriods"],"beats re-derivation "+r["group"])
    for t in TARGETS:
        for p in PERIODS:
            refs=[r["periods"][p]["reference"] for r in reports if r["target"]==t]
            require(max(x["brier"] for x in refs)-min(x["brier"] for x in refs)<1e-9 and len({x["caught10"] for x in refs})==1,"reference reproducibility "+t+" "+p)
    for g in GROUPS:
        rs={r["target"]:r for r in reports if r["group"]==g}
        out[g]={n:bool(all(rs[t]["beatsReferenceBothPeriods"].get(n,False) for t in TARGETS)) for n in rs["cancellation"]["beatsReferenceBothPeriods"]}
    return {"beatsReferenceBothTargetsBothPeriods":out,"referenceReproducedAcrossGroups":True}
def x14(r):
    require(r["schema"]=="travnr-x14-weather-ablation-v1" and r["actualNativeFits"]==16,"schema");flags(r)
    cells={f"{t}:{p}":r["targets"][t]["periods"][p]["paired"]["CATBOOST_JOINT-minus-CATBOOST_FAA"]["brier"]["interval95"][1]<0 for t in TARGETS for p in PERIODS}
    require(r["verdict"]=={"cells":cells,"weatherAddsValueSupported":all(cells.values())},"weather verdict re-derivation")
    leak=all(v["leakage"]["shuffledLabelPass"] and not v["leakage"]["nearPerfectFeatures"] for v in r["targets"].values());require(leak==r["leakagePass"],"leakage flag")
    return {"weather":cells,"leakagePass":leak}
def x17(r):
    require(r["schema"]=="travnr-x17-horizon-v1" and r["actualNativeFits"]==14 and r["cutoffMinutes"]=={"T150":150,"T390":390,"T1470":1470},"schema");flags(r)
    for t in TARGETS:
        for block in ("horizon","trainingSize"):
            for p,q in r["targets"][t][block].items():
                for name,pair in q["paired"].items():
                    a,b=name.split("-minus-");require(pair["capture10"]["difference"]==q["capture10"][a]-q["capture10"][b],"capture arithmetic "+name)
                    interval(pair["brier"]);interval(pair["capture10"])
    return {"checked":True}
def main():
    p=argparse.ArgumentParser();p.add_argument("kind",choices=("bank","x14","x17"));p.add_argument("reports",type=Path,nargs="+");p.add_argument("--out",type=Path,required=True);a=p.parse_args()
    rs=[json.loads(x.read_text()) for x in a.reports]
    res=bank(rs) if a.kind=="bank" else {"x14":x14,"x17":x17}[a.kind](rs[0])
    a.out.write_text(json.dumps({"status":"INDEPENDENT_AGGREGATE_READBACK_NO_NEW_FITS","kind":a.kind,**res,"customerReady":False,"promotionAllowed":False},indent=1,sort_keys=True)+"\n")
    print("BANK_READBACK",a.kind,json.dumps(res,sort_keys=True),flush=True)
if __name__=="__main__":main()
