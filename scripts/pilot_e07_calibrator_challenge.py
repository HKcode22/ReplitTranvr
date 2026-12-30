#!/usr/bin/env python3
"""E07 prespecified January-2026 logistic calibration family research.

Two *calibration-only* fits per binary head on pinned E06 raw model scores.
Never fit original outcome model, choose using exposed February/March labels,
open April 2024, or assert prospective/production probabilities.
"""
import numpy as np
from scipy.optimize import minimize
from scipy.special import expit
from compare_family_catboost import binary_labels, probability_vector

JANUARY_DATES=frozenset(f'2026-01-{d:02d}' for d in range(1,32))
LAMBDA=0.002
MIN_POS=100
FAMILIES=('PLATT_LOGIT','BETA_MONOTONE')


def _design(p,family):
    z=np.clip(probability_vector(p),1e-6,1-1e-6)
    if family=='PLATT_LOGIT':
        x=np.column_stack([np.log(z)-np.log1p(-z),np.ones(len(z))])
        initial=np.array([1.,0.])
        bounds=[(0.1,5.),(-12.,12.)]
    elif family=='BETA_MONOTONE':
        x=np.column_stack([np.log(z),-np.log1p(-z),np.ones(len(z))])
        initial=np.array([1.,1.,0.])
        bounds=[(0.1,5.),(0.1,5.),(-12.,12.)]
    else:
        raise ValueError('Unknown E07 family')
    return x,initial,bounds


def fit_january_calibrators(scores,labels,dates):
    p=probability_vector(scores)
    y=binary_labels(labels).astype(float)
    d=np.asarray(dates,dtype=str)
    if (p.shape!=y.shape or y.shape!=d.shape or len(y)<2*MIN_POS or
        not np.isin(d,tuple(JANUARY_DATES)).all() or
        min(int(y.sum()),len(y)-int(y.sum()))<MIN_POS):
        raise ValueError('E07_CALIBRATION_HOLD: January-only labels and minimum class support required')
    out={}
    for family in FAMILIES:
        X,initial,bounds=_design(p,family)
        def objective(theta):
            eta=X@theta
            residual=expit(eta)-y
            regularization=LAMBDA*np.sum((theta-initial)**2)
            loss=np.mean(np.logaddexp(0.,eta)-y*eta)+regularization
            grad=(X.T@residual)/len(y)+2*LAMBDA*(theta-initial)
            return float(loss),grad
        res=minimize(objective,initial,jac=True,method='L-BFGS-B',
                     bounds=bounds,options={'maxiter':250,'ftol':1e-12,'gtol':1e-8})
        if not res.success or not np.isfinite(res.x).all() or not np.isfinite(res.fun):
            raise ValueError('E07_CALIBRATION_HOLD: bounded optimizer failed')
        out[family]={'family':family,'parameters':[float(v) for v in res.x],
                     'penaltyL2':LAMBDA,'fitRows':int(len(y)),
                     'fitEvents':int(y.sum()),'fitNonEvents':int(len(y)-y.sum()),
                     'fitMonth':'2026-01','developmentLabelsUsed':False,
                     'monotoneByConstruction':True,'objectiveValue':float(res.fun)}
    return out


def apply_calibrator(scores,fit):
    family=fit.get('family')
    X,_,bounds=_design(scores,family)
    params=np.asarray(fit.get('parameters'),dtype=float)
    if (params.shape!=(len(bounds),) or
        not np.isfinite(params).all() or
        any(v<lo-1e-9 or v>hi+1e-9 for v,(lo,hi) in zip(params,bounds)) or
        fit.get('fitMonth')!='2026-01' or
        fit.get('developmentLabelsUsed') is not False or
        fit.get('monotoneByConstruction') is not True):
        raise ValueError('E07_CALIBRATION_HOLD: invalid or unfrozen calibration')
    q=expit(X@params)
    if not np.isfinite(q).all() or ((q<0)|(q>1)).any():
        raise ValueError('E07_CALIBRATION_HOLD: invalid probabilities')
    return q
