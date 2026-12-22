"""Four predeclared untrained cross-family score blends, NOT live predictions.

No flight identity, BTS label, date, tail or other postflight field enters
this score-only transformation. All components were independently fitted on
original 2025 schedules and 2026Q1 intercept-calibrated before this study.
2026Q2 development labels were already viewed by the pilot: no promotion.
"""
import numpy as np

BASE_FAMILIES=('logistic_sgd','lightgbm','catboost','xgboost')
FUSIONS={
    'logistic_lightgbm_equal':('logistic_sgd','lightgbm'),
    'logistic_catboost_equal':('logistic_sgd','catboost'),
    'logistic_xgboost_equal':('logistic_sgd','xgboost'),
    'all_four_equal':BASE_FAMILIES,
}

def fixed_fusions(predictions):
    """Average calibrated original model risks using immutable equal weights."""
    if not isinstance(predictions,dict) or not all(k in predictions for k in BASE_FAMILIES):
        raise ValueError('PILOT_FUSION_MISSING_FITTED_COMPONENT')
    arrays={};n=None
    for key in BASE_FAMILIES:
        a=np.asarray(predictions[key],dtype=np.float64)
        if a.ndim!=1 or len(a)==0 or not np.isfinite(a).all() or ((a<0)|(a>1)).any():
            raise ValueError('PILOT_FUSION_INVALID_CALIBRATED_SCORE_'+key)
        if n is not None and len(a)!=n:
            raise ValueError('PILOT_FUSION_MISMATCHED_SCHEDULED_POPULATION')
        n=len(a);arrays[key]=a
    return {name:sum(arrays[k]/len(components) for k in components)
            for name,components in FUSIONS.items()}
