"""Calibration-only bounded logistic recalibration. No development labels accepted."""
import numpy as np
from scipy.optimize import minimize
from scipy.special import expit,logit

EPS=1e-6
def probabilities(p):
    x=np.asarray(p,dtype=float)
    if x.ndim!=1 or not len(x) or not np.isfinite(x).all() or ((x<0)|(x>1)).any():
        raise ValueError('Invalid probability vector')
    return np.clip(x,EPS,1-EPS)

def fit_slope(calprob,caly):
    p=probabilities(calprob)
    y=np.asarray(caly,dtype=float)
    if y.shape!=p.shape or len(y)<100 or not np.isin(y,[0,1]).all() or min(y.sum(),len(y)-y.sum())<20:
        raise ValueError('Calibration requires at least 20 of each known class')
    x=logit(p)
    # Small fixed penalty discourages unstable slopes; not tuned on development.
    penalty=0.001
    def objective(theta):
        intercept,slope=theta
        z=intercept+slope*x
        residual=expit(z)-y
        loss=np.mean(np.logaddexp(0,z)-y*z)+penalty*(slope-1)**2
        grad=np.array([residual.mean(),np.mean(residual*x)+2*penalty*(slope-1)])
        return loss,grad
    opt=minimize(objective,[0.,1.],jac=True,method='L-BFGS-B',
        bounds=[(-20,20),(.05,5.)],options={'maxiter':500,'ftol':1e-12,'gtol':1e-8})
    if not opt.success or not np.isfinite(opt.x).all():raise ValueError('Calibration optimizer failed')
    return {'method':'BOUNDED_POSITIVE_SLOPE_LOGISTIC','intercept':float(opt.x[0]),
        'slope':float(opt.x[1]),'rows':len(y),'positives':int(y.sum()),
        'penalty':penalty,'epsilon':EPS,'developmentLabelsUsed':False}

def apply_slope(p,params):
    if params.get('method')!='BOUNDED_POSITIVE_SLOPE_LOGISTIC' or params.get('epsilon')!=EPS:
        raise ValueError('Invalid calibrator identity')
    a,b=params['intercept'],params['slope']
    if not np.isfinite([a,b]).all() or not -20<=a<=20 or not .05<=b<=5:
        raise ValueError('Invalid calibration parameters')
    return expit(a+b*logit(probabilities(p)))

def rare_positive_weight(labels):
    y=np.asarray(labels,dtype=float)
    if y.ndim!=1 or not np.isin(y,[0,1]).all() or not 0<y.sum()<len(y):
        raise ValueError('Known two-class training labels required')
    # Fixed bounded sqrt imbalance rule; no validation tuning or resampling.
    return float(np.clip(np.sqrt((len(y)-y.sum())/y.sum()),1,12))
