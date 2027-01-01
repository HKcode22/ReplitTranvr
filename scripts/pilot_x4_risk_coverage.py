"""X4 descriptive disagreement-based abstention, fixed capacities; never a release policy."""
from math import ceil
from datetime import date
import numpy as np
def require(ok,msg):
    if not ok:raise ValueError("X4_RISK_COVERAGE_REFUSED: "+msg)
def risk_coverage(dates,identities,labels,a,b):
    d=np.asarray(dates,dtype=str);ids=np.asarray(identities,dtype=str);n=len(labels)
    a=np.asarray(a,dtype=float);b=np.asarray(b,dtype=float)
    require(n>0 and d.shape==ids.shape==a.shape==b.shape==(n,) and len(set(ids))==n,"unique aligned schedule")
    require(all(len(v)==64 and all(c in "0123456789abcdef" for c in v) for v in ids) and all(date.fromisoformat(v).isoformat()==v for v in d),"identity/date syntax")
    require(all(v is None or type(v) is int and v in (0,1) for v in labels),"tri-state outcomes")
    require(np.isfinite(a).all() and np.isfinite(b).all() and ((a>=0)&(a<=1)&(b>=0)&(b<=1)).all(),"bounded predictions")
    y=np.array([-1 if v is None else v for v in labels]);p=(a+b)/2;gap=np.abs(a-b)
    groups=[np.flatnonzero(d==day) for day in sorted(set(d))]
    # Fixed absolute probability disagreement cutoffs, not fitted from evaluation outcomes.
    result={}
    for threshold in (1.,.20,.10,.05,.02):
        eligible=gap<=threshold+1e-12;known=eligible&(y>=0);events=int((y==1).sum())
        block={"maxAbsoluteDisagreement":threshold,"scheduled":n,"scored":int(eligible.sum()),"abstained":int((~eligible).sum()),
          "coverage":float(eligible.mean()),"knownOutcomesScored":int(known.sum()),"unknownOutcomesScored":int((eligible&(y==-1)).sum()),
          "knownEventsAbstained":int(((~eligible)&(y==1)).sum()),"knownEventsAllScheduled":events,
          "brierOnScoredKnown":float(np.mean((p[known]-y[known])**2)) if known.any() else None,"dailyCapacity":{}}
        for frac in (.05,.10,.20):
            slots=reviewed=tp=fp=unknown=0
            for ix in groups:
                k=ceil(len(ix)*frac);slots+=k;keep=ix[eligible[ix]]
                order=np.lexsort((ids[keep],-p[keep]));chosen=keep[order[:k]]
                reviewed+=len(chosen);tp+=int((y[chosen]==1).sum());fp+=int((y[chosen]==0).sum());unknown+=int((y[chosen]==-1).sum())
            block["dailyCapacity"][str(frac)]={"slots":slots,"reviewed":reviewed,"unusedSlots":slots-reviewed,"capturedKnownEvents":tp,"knownFalseReviews":fp,"unknownOutcomeReviews":unknown,"missedKnownEvents":events-tp,"recallAllKnownEvents":tp/events if events else None}
        result[str(threshold)]=block
    return {"status":"EXPOSED_HISTORICAL_DESCRIPTIVE_ONLY","fixedDisagreementThresholds":[1.,.20,.10,.05,.02],"thresholdSelectedUsingLabels":False,"scoresAreFixedMean":True,"sourceMasksAreHypothetical":True,"customerReady":False,"promotionAllowed":False,"curve":result}
