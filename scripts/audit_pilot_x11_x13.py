#!/usr/bin/env python3
"""Independent readback of X11/X12 and X13: recompute every capture difference and 7-day circular block interval
from the saved aggregate per-day counts with a separate implementation, and re-derive the preregistered verdicts."""
import argparse,json
from pathlib import Path
import numpy as np
SCEN=("NOMINAL","ORIGIN_UNAVAILABLE","PEER_UNAVAILABLE","ALL_FAA_UNAVAILABLE")
def require(ok,msg):
    if not ok:raise ValueError("PILOT_X11_X13_READBACK_REFUSED: "+msg)
def interval(diff,replicates=2000,block=7,seed=20261231):
    d=[int(v) for v in diff];n=len(d);require(n>=block,"days")
    starts=np.random.default_rng(seed).integers(0,n,size=(replicates,-(-n//block)))
    sums=[]
    for row in starts:
        take=[d[(s+o)%n] for s in row for o in range(block)][:n];sums.append(sum(take))
    return [float(np.percentile(sums,2.5)),float(np.percentile(sums,97.5))]
def check_cell(cell):
    out={}
    for name,m in cell["minusBinary"].items():
        a=cell["daily"][name];b=cell["daily"]["BINARY"];require(len(a)==len(b),"aligned days")
        require(sum(a)==cell["caught"][name] and sum(b)==cell["caught"]["BINARY"],"daily totals")
        diff=[x-y for x,y in zip(a,b)];require(sum(diff)==m["difference"],"difference")
        i=interval(diff);require(np.allclose(i,m["interval95"],rtol=0,atol=1e-6),"interval recompute")
        out[name]={"difference":sum(diff),"interval95":i}
    return out
def audit(r):
    require(r["schema"] in ("travnr-x11-capture-uncertainty-v1","travnr-x13-later-period-v1"),"schema")
    require(not any(r[k] for k in ("originalSourceClocksVerified","customerReady","promotionAllowed")),"prohibited claim")
    require(set(r["scenarios"])==set(SCEN),"four masks")
    out={}
    for s,v in r["scenarios"].items():
        cells=v["capacity"] if "capacity" in v else v
        require(set(cells)=={"0.05","0.1","0.2"},"rates");out[s]={k:check_cell(c) for k,c in cells.items()}
    return out
def verdicts(r,res):
    if r["schema"]=="travnr-x13-later-period-v1":
        if r["target"]!="material_60":return None
        h={"H1a":("NOMINAL","BLEND"),"H1b":("ORIGIN_UNAVAILABLE","BLEND"),"H2":("ORIGIN_UNAVAILABLE","RANK_MEAN")}
        v={k:res[s]["0.1"][c]["interval95"][0]>0 for k,(s,c) in h.items()}
        require(v=={k:x["supported"] for k,x in r["verdicts"].items()},"verdict re-derivation");return v
    return {"originUnavailableRoutedExcludesZero":bool(res["ORIGIN_UNAVAILABLE"]["0.1"]["ROUTED_MEAN"]["interval95"][0]>0)}
def main():
    p=argparse.ArgumentParser();p.add_argument("reports",type=Path,nargs="+");p.add_argument("--out",type=Path,required=True);a=p.parse_args()
    out={}
    for path in a.reports:
        r=json.loads(path.read_text());res=audit(r);key=r["schema"]+":"+r["target"]
        require(key not in out,"duplicate report");out[key]={"verdicts":verdicts(r,res),"recomputed":res}
    a.out.write_text(json.dumps({"status":"INDEPENDENT_INTERVAL_RECOMPUTE_NO_NEW_FITS","reports":out,"customerReady":False,"promotionAllowed":False},sort_keys=True,indent=1)+"\n")
    for k,v in out.items():print("X11_X13_READBACK",k,v["verdicts"],flush=True)
if __name__=="__main__":main()
