#!/usr/bin/env python3
"""FROZEN postfit source-family outage operator: no new training/labels or customer scoring.

For previously explored 2026-04-06/07 source-proxy evaluation ONLY, simulate
what the EXACT same fitted model does if the as-of archived FAA or IEM TAF
feature family is unavailable. Missing values are NULL + existing missingness
indicators, never false 'no restriction' or 'clear weather'. This operator is
not evidence that these sources were actually received at a flight cutoff.
"""
from collections import Counter

OUTAGES=('FAA_UNAVAILABLE','TAF_UNAVAILABLE','BOTH_UNAVAILABLE')
FAMILIES={'FAA_UNAVAILABLE':('faa_',),
          'TAF_UNAVAILABLE':('taf_',),
          'BOTH_UNAVAILABLE':('faa_','taf_')}

def require(ok,reason):
    if not ok: raise ValueError('PILOT_SOURCE_OUTAGE_REFUSED_'+reason)


def mask_original_source_families(row,outage):
    require(outage in OUTAGES,'ONLY_PREDECLARED_FAA_TAF_OUTAGES')
    require(type(row) is dict and
        type(row.get('schedule')) is dict and
        type(row.get('source')) is dict and
        type(row['source'].get('scheduleStatic')) is dict and
        type(row['source'].get('sourceFeatures')) is dict,
        'FROZEN_MATCHED_ORIGINAL_SOURCE_RECORD')
    src=row['source']
    old=src['sourceFeatures']
    require(len(old)==26 and
            all(type(k) is str and k.startswith(('faa_','taf_'))
                for k in old) and
            any(k.startswith('faa_') for k in old) and
            any(k.startswith('taf_') for k in old),
            'EXACT_REAL_26_SOURCE_FEATURE_COLUMNS')
    # Never overwrite the input or train/cal/test source chronology.
    # Do not examine or edit the postflight outcomes to choose the outage.
    selected=FAMILIES[outage]
    changed={k:(None if k.startswith(selected) else v) for k,v in old.items()}
    masked=dict(row,source=dict(src,sourceFeatures=changed))
    require(masked['schedule']==row['schedule'] and
        masked['source']['scheduleStatic']==src['scheduleStatic'] and
        masked.get('labels')==row.get('labels') and
        all(masked['source'][k]==src[k] for k in src if k!='sourceFeatures'),
        'OUTAGE_MAY_ONLY_CHANGE_SOURCE_INPUT_FIELDS')
    return masked


def source_outage_census(rows):
    require(type(rows) is list and len(rows)>0,'NO_REAL_TEST_SOURCE_ROWS')
    baseline=rows[0]['source']['sourceFeatures']
    keys=tuple(sorted(baseline))
    require(len(keys)==26,'ORIGINAL_26_COLUMNS')
    counts=Counter()
    for row in rows:
        v=row['source']['sourceFeatures']
        require(tuple(sorted(v))==keys,'MISMATCHED_TEST_SOURCE_FIELDS')
        for k,x in v.items():
            if x is not None:counts[k.split('_',1)[0]]+=1
    return {'originalSourceNonNullFeatureCellsByFamily':
        {name:int(counts.get(name,0)) for name in ('faa','taf')},
       'originalTestScheduleRows':len(rows),'originalFeatureColumns':len(keys),
       'didNotInterpretSourceAbsenceAsZero':True,'sourceAvailabilityAtActualCutoffVerified':False}
