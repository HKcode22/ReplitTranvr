#!/usr/bin/env python3
"""X81: a model that needs only inputs the pilot can compute itself: schedule, same-day status, usual inbound.

No FAA or weather, so nothing has to be fetched from a source not yet built. Also measures what happens to the
saved X56 model when FAA and weather are blank. PREREGISTERED per target: the runnable model is a research candidate
if its Brier interval versus schedule-only is below zero in BOTH periods."""
import argparse,json,tempfile
from pathlib import Path
import numpy as np,pandas as pd
import pilot_bank_experiments as be
import pilot_candidate_scorer as scorer
import pilot_x46_usual_inbound as x46
import pilot_x47_candidate_model as x47
import pilot_x56_census_candidate as x56
from pilot_e04_full_year_rich import FIELDS,TARGETS
from pilot_bts_scale_learning_curve import write
from download_bts import fetch,sha_file
def apply_shift(p,s):
    p=np.clip(p,1e-7,1-1e-7);return 1/(1+np.exp(-(np.log(p/(1-p))+s)))
def hour_offsets(p,y,hours):
    """X83: one logit shift per time of day, learned on May-June only. Bands: before 10, 10-15, 16 and later."""
    band=np.digitize(hours,[10,16]);shift={}
    for b in (0,1,2):
        k=band==b
        if k.sum()<500 or y[k].sum()<20:shift[b]=0.;continue
        lo,hi=-3.,3.
        for _ in range(60):
            mid=(lo+hi)/2;lo,hi=(mid,hi) if apply_shift(p[k],mid).mean()<y[k].mean() else (lo,mid)
        shift[b]=(lo+hi)/2
    return shift
def apply_offsets(p,hours,shift):
    band=np.digitize(hours,[10,16]);q=p.copy()
    for b,s in shift.items():q[band==b]=apply_shift(p[band==b],s)
    return q
def study(full,groups,today_cols,saved,target,out):
    out.mkdir(parents=True);c=be.Ctx(full,{"STATIC":groups["STATIC"],"FAA":[],"WEATHER":[]},target)
    status=list(today_cols)+list(x47.STATUS);cols=list(FIELDS)+list(today_cols)+list(x46.COLS)
    cats,maps=x47.fit_models(c,list(FIELDS),cols,out)
    write(out/"model.json",{"schema":"travnr-x47-candidate-v1","target":target,"categoricalFields":list(FIELDS),"referenceColumns":list(FIELDS),"candidateColumns":cols,"liveStatusColumns":status,
        "categories":cats,"maps":maps,"files":{n:sha_file(out/n) for n in ("reference.cbm","candidate.cbm","candidate.lgb.txt")},"researchCandidateOnly":True,"customerReady":False})
    model=scorer.Candidate(out);ref={};new={};full_saved={};blank={}
    weather_faa=[k for k in groups["FAA"]+groups["WEATHER"]]
    for p,rows in c.periods.items():
        sub=full.loc[rows];off=sub.copy();off[status]=np.nan;ref[p]=model.score(off).probability.to_numpy();new[p]=model.score(sub).probability.to_numpy()
        full_saved[p]=saved.score(sub).probability.to_numpy();none=sub.copy();none[weather_faa]=np.nan;blank[p]=saved.score(none).probability.to_numpy()
    cal=full.loc[c.cal];hour=lambda f:f.hour.astype(int).to_numpy()
    shift=hour_offsets(model.score(cal).probability.to_numpy(),c.y(c.cal).astype(float),hour(cal))
    timed={p:apply_offsets(new[p],hour(full.loc[rows]),shift) for p,rows in c.periods.items()}
    res=be.evaluate(c,{"RUNNABLE":new,"RUNNABLE_BY_HOUR":timed,"X56_FULL":full_saved,"X56_WEATHER_FAA_BLANK":blank},ref)
    versus=be.evaluate(c,{"RUNNABLE_BY_HOUR":timed},new)
    report={"schema":"travnr-x81-v1","target":target,"periods":res,
        "meanPrediction":{p:{"observed":float(full.loc[r,target].mean()),"runnable":float(new[p].mean()),"x56Blank":float(blank[p].mean())} for p,r in c.periods.items()},
        "hourShift":shift,"byHourVersusRunnable":versus,"byHourHelps":bool(all(versus[p]["candidates"]["RUNNABLE_BY_HOUR"]["brierMinusReference"]["interval95"][1]<0 for p in versus)),
        "researchCandidate":bool(all(res[p]["candidates"]["RUNNABLE"]["brierMinusReference"]["interval95"][1]<0 for p in res)),"customerReady":False,"promotionAllowed":False}
    write(out/"report.json",report);print("X81_RESULT",target,report["researchCandidate"],report["meanPrediction"],flush=True)
    return report
def run(matrix,models,out):
    man=json.loads((matrix/"manifest.json").read_text())
    if sha_file(matrix/"matrix.parquet")!=man["sha256"]:raise ValueError("X81_REFUSED: matrix bytes")
    m=pd.read_parquet(matrix/"matrix.parquet");out.mkdir();parts=[]
    def months():
        for month in range(1,13):
            with tempfile.TemporaryDirectory() as td:
                entry=fetch(2025,month,Path(td));raw=pd.read_csv(Path(td)/entry["csv_file"],usecols=x46.RAW,low_memory=False)
            parts.append(x56.census_rows(raw));yield raw
            print("X81_MONTH",month,flush=True)
    usual=x46.join(m,x46.build(months()));today=x56.census_features(pd.concat(parts,ignore_index=True),m)
    full=pd.concat([m,today,usual],axis=1)
    for t in TARGETS:study(full,man["groups"],list(today.columns),scorer.Candidate(models/t),t,out/t)
if __name__=="__main__":
    a=argparse.ArgumentParser();a.add_argument("matrix",type=Path);a.add_argument("models",type=Path);a.add_argument("out",type=Path);x=a.parse_args();run(x.matrix,x.models,x.out)
