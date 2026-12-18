"""Same-day fixed-budget retrospective ranking, not a production queue."""
import numpy as np

def evaluate_review_budget(dates, observed, candidates, rates=(.05,.1,.2)):
    dates=np.asarray(dates); y=np.asarray(observed)
    if len(y)==0 or dates.shape!=y.shape or not np.isin(y,[0,1]).all():
        raise ValueError("Invalid material outcomes")
    scores={k:np.asarray(v,dtype=float) for k,v in candidates.items()}
    if any(p.shape!=y.shape or not np.isfinite(p).all() or ((p<0)|(p>1)).any() for p in scores.values()):
        raise ValueError("Invalid probability/ranking vector")
    groups=[np.flatnonzero(dates==d) for d in np.unique(dates)]
    total=int(y.sum())
    results={}
    for rate in rates:
        if not 0<rate<=1:raise ValueError("Invalid budget")
        counts={k:0 for k in scores}; review=0; expected=0.0
        for idx in groups:
            n=int(np.floor(len(idx)*rate))
            review+=n
            expected+=n*float(y[idx].mean())
            for key,p in scores.items():
                order=np.argsort(-p[idx],kind="stable")
                counts[key]+=int(y[idx[order[:n]]].sum())
        results[str(rate)]={"reviews":review,"eligible_rows":len(y),"material_outcomes":total,
             "random_expected_captured":expected,"rankers":{
               k:{"captured":tp,"missed":total-tp,"false_reviews":review-tp,
                 "precision":tp/review if review else None,"recall":tp/total if total else None}
               for k,tp in counts.items()}}
    return {"status":"RETROSPECTIVE_MATERIAL_EVENT_PROXY_NOT_ADVISOR_UTILITY",
       "days":len(groups),"budget_rule":"floor(daily eligible rows * budget fraction); stable ties by deterministic cohort row order",
       "same_population":True,"rates":results}
