"""Jan/Feb fit -> March retrospective selector -> Apr/Jun descriptive scorer.
Fixed methods and nontrivial Brier margin BEFORE scoring Apr/Jun.
No model weights changed, no protected April 2024 or July-Oct 2026 outcomes.
"""
import numpy as np
from scipy.special import expit,logit
from priority_calibration import probabilities,fit_slope,apply_slope
from compare_family_catboost import calibrate

METHODS=('RAW','JANFEB_INTERCEPT','JANFEB_SLOPE')
MARGIN=0.00005
def finite_binary(p,y,where,minimum=100):
 p=probabilities(p)
 y=np.asarray(y,dtype=float)
 if len(y)<minimum or y.shape!=p.shape or not np.isin(y,[0,1]).all() or     int(y.sum())<20 or int(len(y)-y.sum())<20:
  raise ValueError('EARLY_CALIBRATION_REFUSED: '+where+' insufficient two-class rows')
 return p,y
def brier(p,y):return float(np.mean((p-y)**2))
def choose_early_calibration(fit_p,fit_y,march_p,march_y,april_june_p):
 fit,y=finite_binary(fit_p,fit_y,'JanFeb')
 march,ym=finite_binary(march_p,march_y,'March')
 dev=probabilities(april_june_p)
 _,shift=calibrate(fit,y,fit)
 slope=fit_slope(fit,y)
 def candidates(p):
  return {'RAW':p,
   'JANFEB_INTERCEPT':expit(logit(p)+shift),
   'JANFEB_SLOPE':apply_slope(p,slope)}
 bm={method:brier(x,ym) for method,x in candidates(march).items()}
 # Prespecified no-change preference unless a challenger improves March
 # Brier by at least the fixed margin. No Apr-Jun labels are accepted here.
 options=[k for k in METHODS[1:] if bm[k]<bm['RAW']-MARGIN]
 selected=min(options,key=lambda x:(bm[x],METHODS.index(x))) if options else 'RAW'
 return {'status':'RESEARCH_ONLY_JANFEB_CALIBRATION_MARCH_METHOD_SELECTION',
  'methodSelectedByMarchBrier':selected,
  'marchBrier':bm,'janFebFitRows':len(y),'janFebFitEvents':int(y.sum()),
  'marchSelectionRows':len(ym),'marchSelectionEvents':int(ym.sum()),
  'janFebIntercept':float(shift),'janFebSlope':slope,
  'minimumDescriptiveMargin':MARGIN,
  'aprilJuneSelectedScores':candidates(dev)[selected],
  'aprilJuneRawScores':dev,
  'methodList':list(METHODS),
  'selectedWithoutAprJuneOutcomes':True,
  'holdoutEvaluated':False,'customerReady':False,'promotionAllowed':False,
  'marchNotPristineProjectWide':True}
