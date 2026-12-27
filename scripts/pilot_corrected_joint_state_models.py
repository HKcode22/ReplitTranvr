#!/usr/bin/env python3
"""Reevaluate coherent joint states after verified FAA input quarantine; no paid calls."""
import argparse,json,time
from pathlib import Path
import numpy as np,pandas as pd
from pilot_joint_state_models import (verify,sha,cohort,EXPECTED_COHORT,original_faa_index,
    build_vectors,PREVIOUS_NETWORK_SHA,write_json,FIELDS,FAA,NAMES,evaluate)
from pilot_faa_plan_conflict_models import corrected_origin,plan_conflicts
CORRECTED_SHA='3e9337fa99281098cf951adac53b0520bb0d1fc2a181e74eb1efada0f58f8aec'
COUNTS={'train':5485,'calibration':892,'development':1119}
def corrected_counts(d,origin,fixed):
    if list(d.columns)!=['date','origin','localMinute'] or origin.shape!=fixed.shape or len(d)!=len(origin):
        raise ValueError('Outcome-free aligned source vectors required')
    change=~np.isclose(origin,fixed,equal_nan=True).all(axis=1)
    months=d.date.str[:7]
    masks={'train':months.isin(['2025-01','2025-04','2025-07','2025-10']).to_numpy(),
        'calibration':months.eq('2026-01').to_numpy(),'development':months.isin(['2026-02','2026-03']).to_numpy()}
    if np.any(change&~np.logical_or.reduce(list(masks.values()))):raise ValueError('Outside declared roles changed')
    return {k:int((v&change).sum()) for k,v in masks.items()}
def qualify_corrected(d,origin,network,idx,plans,out):
    fixed=corrected_origin(d,origin,idx,plan_conflicts(plans))
    counts=corrected_counts(d,origin,fixed)
    path=out/'corrected-private.npz';np.savez_compressed(path,origin=fixed,network=network)
    if counts!=COUNTS or sha(path)!=CORRECTED_SHA:raise ValueError('Previously measured corrected vector or row census changed')
    return fixed,counts
def run(a):
    source=verify()
    for k,path in [('events',a.events),('plans',a.plans)]:
        if sha(path)!=source[k]['sha256']:raise ValueError('Original FAA SHA mismatch')
    d,m=cohort(a.cohort)
    if m['originalFlightCohortSha256']!=EXPECTED_COHORT:raise ValueError('Original cohort changed')
    idx,census=original_faa_index(pd.read_parquet(a.events),pd.read_parquet(a.plans))
    a.out.mkdir()
    origin,network,states=build_vectors(d[['date','origin','localMinute']],idx)
    vp=a.out/'private-source.npz';np.savez_compressed(vp,origin=origin,network=network)
    if sha(vp)!=PREVIOUS_NETWORK_SHA:raise ValueError('Previous exact network source fingerprint changed')
    fixed,counts=qualify_corrected(d[['date','origin','localMinute']],origin,network,idx,pd.read_parquet(a.plans),a.out)
    audit={'cohortSha256':EXPECTED_COHORT,'originalVectorSha256':sha(vp),'correctedVectorSha256':CORRECTED_SHA,'changedRowsByRole':counts,'originalFAA':source,
        'sourceStatusCounts':states,'customerReady':False}
    write_json(a.out/'source-audit.json',audit)
    x=pd.concat([d[list(FIELDS)],pd.DataFrame(fixed,index=d.index,columns=FAA),
        pd.DataFrame(network,index=d.index,columns=NAMES)],axis=1)
    start=time.perf_counter()
    r=evaluate(d,x,a.out)
    r.update(schema='travnr-pilot-corrected-joint-state-six-fit-v1',sourceCohortSha256=EXPECTED_COHORT,sourceVectorSha256=CORRECTED_SHA,changedRowsByRole=counts,
        fitEvaluationWallSeconds=time.perf_counter()-start)
    write_json(a.out/'report.json',r)
    print('JOINT_STATE_SIX_FITS',json.dumps({'fits':6,'customerReady':False}),flush=True)

if __name__=='__main__':
    p=argparse.ArgumentParser()
    for k in ('cohort','events','plans','out'):p.add_argument(k,type=Path)
    run(p.parse_args())

