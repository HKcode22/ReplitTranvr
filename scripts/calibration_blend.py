"""Fixed-grid calibration-only convex combination of two already-fitted models."""
import numpy as np
WEIGHTS=(0.,.25,.5,.75,1.)
def checked_prob(values):
    x=np.asarray(values,dtype=float)
    if x.ndim!=1 or not len(x) or not np.isfinite(x).all() or np.any((x<0)|(x>1)):
        raise ValueError('Expected finite bounded probability vector')
    return x
def blend(weather,combined,weight):
    a,b=checked_prob(weather),checked_prob(combined)
    if a.shape!=b.shape or not isinstance(weight,(float,int)) or not np.isfinite(weight) or not 0<=weight<=1:
        raise ValueError('Matched members and bounded blend weight required')
    return (1-float(weight))*a+float(weight)*b
def choose_blend_on_calibration(weather,combined,labels):
    a,b=checked_prob(weather),checked_prob(combined)
    y=np.asarray(labels,dtype=float)
    if a.shape!=b.shape or y.shape!=a.shape or len(y)<100 or not np.isin(y,[0,1]).all() or min(y.sum(),len(y)-y.sum())<20:
        raise ValueError('Calibration-only two-class support and matched rows required')
    loss={str(w):float(np.mean((blend(a,b,w)-y)**2)) for w in WEIGHTS}
    best=min(WEIGHTS,key=lambda w:(loss[str(w)],w))
    return {'blendWeightOnCombined':best,'calibrationRows':len(y),'calibrationEvents':int(y.sum()),
      'calibrationRawBrierByWeight':loss,'weightsFrozenBeforeMarchAndDevelopment':True,
      'selectionMetric':'RAW_BRIER_ON_2026_JAN_FEB_ONLY','grid':list(WEIGHTS)}
