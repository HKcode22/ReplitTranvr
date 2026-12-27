#!/usr/bin/env python3
"""Read only the pinned aggregate historical result; no refit or model promotion."""
import hashlib,json,math,sys,zipfile
from pathlib import Path
PIN='fbee584332d2c6ccae2301a4af49ae182e40480a66fdf5ba4cb0029c90c4a3b3'
def readback(path):
    raw=path.read_bytes()
    if len(raw)>2_000_000 or hashlib.sha256(raw).hexdigest()!=PIN:
        raise ValueError('Pinned T24 result ZIP mismatch')
    with zipfile.ZipFile(path) as z:
        names=[n for n in z.infolist() if n.filename.rsplit('/',1)[-1]=='report.json']
        if len(names)!=1 or names[0].file_size>4_000_000:raise ValueError('Invalid aggregate report inventory')
        r=json.loads(z.read(names[0]))
    if r['schema']!='travnr-pilot-t24-faa-notice-value-v1' or r['actualModelFitCount']!=8 or r['status']!='MATCHED_T24_FAA_STATIC_COMPARISON':
        raise ValueError('Unexpected original study contract')
    if any(r[k] is not False for k in ('customerReady','promotionAllowed','q2OutcomesUsedForFitOrEvaluation','independentHoldoutEvaluated','historicalReceiverReceiptVerified')):
        raise ValueError('Scientific boundaries changed')
    if r['variants']!={'STATIC':9,'T1440_FAA':33} or set(r['targets'])!={'cancellation','material_60'}:
        raise ValueError('Comparison variants changed')
    out={}
    for key,t in r['targets'].items():
        if t['actualModelFitCount']!=4:raise ValueError('Missing fits')
        cap=t['allScheduledAdvisorCapacity']['capacities']['0.1']
        m={}
        for v in ('MEAN_STATIC','MEAN_T1440_FAA'):
            q=t['fixedEnsembles'][v]['developmentCalibrated']
            if any(not isinstance(q[k],(int,float)) or not math.isfinite(q[k]) or not 0<=q[k]<=1 for k in ('brier','rocAuc','averagePrecision','ece')):
                raise ValueError('Invalid aggregate metrics')
            c=cap['models'][v]
            if c['caughtKnownEvents']+c['knownFalseReviews']+c['unknownOutcomeReviews']!=cap['reviewSlots']:
                raise ValueError('Review accounting mismatch')
            m[v]={k:q[k] for k in ('rows','positives','brier','rocAuc','averagePrecision','ece')}
            m[v].update(caught=c['caughtKnownEvents'],knownFalseReviews=c['knownFalseReviews'],unknownOutcomeReviews=c['unknownOutcomeReviews'])
        ci=t['pairedChallengerMinusStaticBrier']['MEAN']
        delta=m['MEAN_T1440_FAA']['brier']-m['MEAN_STATIC']['brier']
        if abs(delta-ci['catboostMinusNodeBrierPoint'])>1e-8:raise ValueError('Paired Brier mismatch')
        out[key]={'models':m,'challengerMinusStaticBrier':delta,'pairedDayInterval95':ci['interval95'],
            'reviewSlots':cap['reviewSlots'],'knownPositiveEvents':cap['knownPositiveEvents'],
            'unknownOutcomes':cap['unknownOutcomes'],'scheduledFlights':cap['scheduledFlights']}
    return {'schema':'travnr-pilot-t24-faa-aggregate-readback-v1','artifactId':17878403515,'artifactSha256':PIN,
        'actualModelFitCount':8,'newFits':0,'historicalDevelopmentOnly':True,'customerReady':False,'promotionAllowed':False,'targets':out}
if __name__=='__main__':
    r=readback(Path(sys.argv[1]))
    Path(sys.argv[2]).write_text(json.dumps(r,indent=2)+'\n')
    print('T24_FAA_VERIFIED_AGGREGATES',json.dumps(r),flush=True)
