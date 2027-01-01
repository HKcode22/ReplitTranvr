#!/usr/bin/env python3
"""X70: which groups of inputs pushed a score up or down, in plain words, for the advisor.

Uses exact SHAP values of the candidate's CatBoost half. It explains what the MODEL used, not what causes a delay,
and the other (LightGBM) half is not explained."""
import numpy as np,pandas as pd
from catboost import Pool
from pilot_candidate_scorer import frame
GROUPS=("Earlier delays today","The incoming flight","Weather","FAA notices","The usual schedule")
def group_of(column,fields):
    if column in fields:return GROUPS[4]
    if column.startswith("today_"):return GROUPS[0]
    if column.startswith("usual_"):return GROUPS[1]
    if column.startswith(("retained_","net_faa_")):return GROUPS[3]
    if column.startswith(("wx_","trend_","peer_wx_","dest_wx_","dest_trend_")) or "_taf_" in column:return GROUPS[2]
    raise ValueError("unmapped input: "+column)
def reasons(candidate,rows,top=3):
    m=candidate.m;columns=m["candidateColumns"];fields=m["categoricalFields"]
    data=frame(rows,columns,fields)
    values=candidate.cat.get_feature_importance(Pool(data,cat_features=[c for c in columns if c in fields]),type="ShapValues")[:,:-1]
    names=np.array([group_of(c,fields) for c in columns]);out=[]
    present=rows.reindex(columns=columns).notna().to_numpy()
    for row,have in zip(values,present):
        # A group with no data for this flight is not shown: 'weather raises risk' with no weather would mislead.
        total={g:float(row[names==g].sum()) for g in GROUPS if have[names==g].any()}
        ranked=sorted(total.items(),key=lambda kv:-abs(kv[1]))[:top]
        out.append([{"factor":g,"effect":"raises risk" if v>0 else "lowers risk","strength":round(abs(v),3)} for g,v in ranked if v])
    return out
