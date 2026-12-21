#!/usr/bin/env python3
"""Future challenger: strictly chronological, PUBLICATION-time-aware target encoding.

Original combined-v2 trainer uses shuffled training-only KFold encoding; that
can use labels from future months for earlier training examples. This module
does NOT modify those original frozen weights or claim true 2026 BTS label
publication times. It refuses missing/guessed label publication timestamps.
Call only when independent source-published+durable labels are available.
"""
import datetime as dt
import math
from collections import defaultdict

UTC=dt.timezone.utc

def utc(value,name):
    if not isinstance(value,str) or not value.endswith('Z'):
        raise ValueError('CAUSAL_ENCODING_REFUSED: '+name+' requires exact UTC Z')
    try:
        t=dt.datetime.fromisoformat(value[:-1]+'+00:00')
    except (ValueError,TypeError):
        raise ValueError('CAUSAL_ENCODING_REFUSED: malformed '+name) from None
    if t.utcoffset()!=dt.timedelta(0):
        raise ValueError('CAUSAL_ENCODING_REFUSED: non UTC '+name)
    return t

def asof_category_rates(labeled_training,queries,prior=0.2,strength=20):
    """Return rates in input query order using ONLY previously mature TRAIN labels.

    Required labeled TRAIN records:
        key (non-PII hashed immutable unique row id); category (str);
        cutoffUtc (prediction time), label (0 or 1);
        labelPublishedDurableUtc (source independently verified publication
        and durable time, NOT guessed from BTS flight date).
    Required query records: key, category, cutoffUtc and NO label fields.
    Label maturation is STRICTLY earlier than each queried prediction cutoff.
    This is reference encoding, not an optimized millions-of-rows trainer.
    """
    if not isinstance(prior,(int,float)) or isinstance(prior,bool) or not math.isfinite(prior) or not 0<prior<1:
        raise ValueError('CAUSAL_ENCODING_REFUSED: prior must be fixed predeclared external baseline')
    if not isinstance(strength,(int,float)) or isinstance(strength,bool) or not math.isfinite(strength) or strength<=0:
        raise ValueError('CAUSAL_ENCODING_REFUSED: smoothing strength')
    if not isinstance(labeled_training,list) or not isinstance(queries,list):
        raise ValueError('CAUSAL_ENCODING_REFUSED: training and query lists required')
    known=set()
    eligible=[]
    for r in labeled_training:
        if not isinstance(r,dict) or set(r)!={'key','category','cutoffUtc','label','labelPublishedDurableUtc'}:
            raise ValueError('CAUSAL_ENCODING_REFUSED: exactly complete training source record')
        if not isinstance(r['key'],str) or not r['key'] or r['key'] in known:
            raise ValueError('CAUSAL_ENCODING_REFUSED: repeated train flight/source identity')
        known.add(r['key'])
        if not isinstance(r['category'],str) or not r['category'] or len(r['category'])>120:
            raise ValueError('CAUSAL_ENCODING_REFUSED: bounded category')
        if type(r['label']) is not int or r['label'] not in (0,1):
            raise ValueError('CAUSAL_ENCODING_REFUSED: known binary training label only')
        cut=utc(r['cutoffUtc'],'original prediction cutoff')
        available=utc(r['labelPublishedDurableUtc'],'true label publication and durable clock')
        if available<=cut:
            raise ValueError('CAUSAL_ENCODING_REFUSED: label cannot be published before own flight forecast')
        eligible.append((available,r['key'],r['category'],r['label']))
    eligible.sort()
    query=[]
    for i,r in enumerate(queries):
        if not isinstance(r,dict) or set(r)!={'key','category','cutoffUtc'}:
            raise ValueError('CAUSAL_ENCODING_REFUSED: no labels in validation/query records')
        if not isinstance(r['key'],str) or not r['key'] or not isinstance(r['category'],str) or not r['category']:
            raise ValueError('CAUSAL_ENCODING_REFUSED: query key/category')
        query.append((utc(r['cutoffUtc'],'query cutoff'),i,r))
    query.sort()
    counts=defaultdict(lambda:[0,0])
    pointer=0;result=[None]*len(query)
    for cutoff,index,r in query:
        while pointer<len(eligible) and eligible[pointer][0]<cutoff:
            _,key,category,label=eligible[pointer]
            counts[category][0]+=1
            counts[category][1]+=label
            pointer+=1
        count,positives=counts[r['category']]
        rate=(positives+strength*prior)/(count+strength)
        result[index]={'key':r['key'],'cutoffUtc':r['cutoffUtc'],
            'category':r['category'],'encodedRisk':rate,
            'trainingLabelsPublishedBeforeCutoff':count,
            'matureTrainingPositives':positives,
            'labelPublicationTimeQualifiedByCallerNotInferred':True,
            'featureAvailabilityAndSourceRightsIndependentlyQualified':False,
            'customerReady':False}
    return result
