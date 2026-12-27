"""Opt-in source-limited research profile for the original combined trainer.

Explicit exclusions are based on the documented Dec 27 live source inventory.
This is a fixed experimental feature policy, not proof that the remaining
historical predictors were available live. No provider or label access.
"""
PROFILE='live-no-national-v1'
# Exactly the 23 parity-row median defaults plus fields documented as unknown
# and quarantined FAA plans. No inferred-zero replacements.
EXCLUSIONS=(
 'z_car_d1_rate','z_car_d1_canc','z_car_d3_rate','z_car_d3_canc','z_car_day_vs_typ',
 'z_tail30_rate','z_tail30_canc','z_tail30_n','z_tail7_rate','z_type60_rate','z_type60_canc',
 'z_pad','z_pad_ratio','z_org_hour_vs_typ','z_dst_arrhour_vs_typ','z_org_day_vs_typ',
 'z_org_d1_rate','z_org_d1_canc','z_dst_d1_rate','z_dst_d1_canc','z_orgcar_d1_rate','z_orgcar_d1_canc','z_org_taxiout30',
 'z_model','z_ftyp_type60','z_in_o_spc','z_in_o_nws_svr','z_in_o_nws_winter','z_in_o_nws_trop',
 'z_o_plan','z_d_plan','z_in_o_plan',
)
def effective_drops(profile, existing=''):
    if profile not in ('legacy',PROFILE):raise ValueError('Unknown live source profile')
    original=tuple(k.strip() for k in existing.split(',') if k.strip())
    return tuple(dict.fromkeys((*original,*(EXCLUSIONS if profile==PROFILE else ()))))
def check_roles(train,calibration,evaluation):
    # Month strings are normalized by the original trainer's months().
    if not train or not calibration or not evaluation or max(train)>=min(calibration) or max(calibration)>=min(evaluation):
        raise ValueError('Source-limited training requires strictly chronological disjoint train/calibration/evaluation months')
def check_feature_inventory(names,profile):
    if not names or len(set(names))!=len(names):raise ValueError('Invalid feature inventory')
    if profile==PROFILE and set(names).intersection(EXCLUSIONS):raise ValueError('Forbidden source-limited feature reached model')
