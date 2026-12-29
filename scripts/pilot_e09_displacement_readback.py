#!/usr/bin/env python3
"""Read only the exact aggregate E09 artifact; no flight/source acquisition or training."""
import argparse,hashlib,json,zipfile
from pathlib import Path,PurePosixPath
from pilot_e09_artifact_diagnostics import require
ARTIFACT=18135509774
DIGEST='0ecd6e385e6ccd8e07e6ef4cbc07df2ebcfa459286828f3b8012d7e63e83c8eb'
PARTS=('both','baselineOnly','challengerOnly','neither')
COUNTS=('scheduled','knownEvents','knownNonEvents','unknownOutcomes')
NET={'netKnownEventsCaptured':'knownEvents','netKnownFalseReviews':'knownNonEvents','netUnknownReviews':'unknownOutcomes'}
TARGETS=('cancellation','material_60')
CANDIDATES=('BROAD','ORIGIN_ROUTED','FIXED_MEAN')
RATES=('0.05','0.1','0.2')
def check_partition(v):
    p=v['partitions'];require(set(p)==set(PARTS),'Partition inventory')
    for x in p.values():
        require(set(x)==set(COUNTS) and all(type(n) is int and n>=0 for n in x.values()) and
            x['scheduled']==sum(x[k] for k in COUNTS[1:]),'Partition count conservation')
    for k,f in NET.items():
        require(type(v[k]) is int and v[k]==p['challengerOnly'][f]-p['baselineOnly'][f],'Net count mismatch')
    return p
def unknown_capture_bounds(p):
    """Sharp possible delta in true captured events on *replaced* review slots.

    Shared review slots cancel from the model difference. Ungraded slots may
    eventually be positive or negative; never count them as known negatives.
    These are uncertainty limits, not independent evaluation or calibration.
    """
    a=p['baselineOnly'];b=p['challengerOnly']
    known=b['knownEvents']-a['knownEvents']
    lo=known-a['unknownOutcomes'];hi=known+b['unknownOutcomes']
    return {'knownEventDelta':known,
            'ungradedBaselineOnly':a['unknownOutcomes'],
            'ungradedChallengerOnly':b['unknownOutcomes'],
            'possibleTrueEventDeltaMin':lo,'possibleTrueEventDeltaMax':hi,
            'strictlyPositiveForAllUnknownResolutions':lo>0,
            'strictlyNegativeForAllUnknownResolutions':hi<0}

def audit_capacity(v,ref,challenger):
    p=check_partition(v['total'])
    require(v['reviewSlotsEach']==ref['reviewSlots']==p['both']['scheduled']+p['baselineOnly']['scheduled']==p['both']['scheduled']+p['challengerOnly']['scheduled'] and
        v['reviewOverlap']==p['both']['scheduled'] and v['replacedSlotsEach']==p['baselineOnly']['scheduled']==p['challengerOnly']['scheduled'],'Slot conservation')
    require(sum(x['scheduled'] for x in p.values())==ref['scheduledFlights'] and
        sum(x['knownEvents'] for x in p.values())==ref['knownPositiveEvents'] and
        sum(x['unknownOutcomes'] for x in p.values())==ref['unknownOutcomes'],'Cohort conservation')
    for field,k in [('caughtKnownEvents','knownEvents'),('knownFalseReviews','knownNonEvents'),('unknownOutcomeReviews','unknownOutcomes')]:
        require(ref['models']['SIX_HUB'][field]==p['both'][k]+p['baselineOnly'][k] and ref['models'][challenger][field]==p['both'][k]+p['challengerOnly'][k],'Capacity parity')
    require(set(v['slices'])=={'origin','carrier','month'},'Slice families')
    for family,groups in v['slices'].items():
        require(bool(groups) and all(isinstance(k,str) and 0<len(k)<=32 for k in groups),'Invalid groups')
        parts=[check_partition(g) for g in groups.values()]
        require(all(sum(x[part][k] for x in parts)==p[part][k] for part in PARTS for k in COUNTS),'Group conservation')
    return {'reviewSlotsEach':v['reviewSlotsEach'],'reviewOverlap':v['reviewOverlap'],'replacedSlotsEach':v['replacedSlotsEach'],
        'netKnownEventsCaptured':v['total']['netKnownEventsCaptured'],'netKnownFalseReviews':v['total']['netKnownFalseReviews'],
        'netUnknownReviews':v['total']['netUnknownReviews'],'unknownCaptureBounds':unknown_capture_bounds(p),'slices':{family:{k:{'scheduled':sum(q['scheduled'] for q in g['partitions'].values()),
            'knownEvents':sum(q['knownEvents'] for q in g['partitions'].values()),
            'baselineCaptures':g['partitions']['both']['knownEvents']+g['partitions']['baselineOnly']['knownEvents'],
            'challengerCaptures':g['partitions']['both']['knownEvents']+g['partitions']['challengerOnly']['knownEvents'],
            'netKnownEventsCaptured':g['netKnownEventsCaptured'],
            'netKnownFalseReviews':g['netKnownFalseReviews'],'netUnknownReviews':g['netUnknownReviews'],
            'unknownCaptureBounds':unknown_capture_bounds(g['partitions'])}
            for k,g in groups.items()} for family,groups in v['slices'].items()}}
def inspect(path):
    require(path.stat().st_size<=1_000_000 and hashlib.sha256(path.read_bytes()).hexdigest()==DIGEST,'Pinned artifact digest')
    with zipfile.ZipFile(path) as z:
        entries=z.infolist();names=[x.filename for x in entries]
        require(len(entries)<=10 and len(names)==len(set(names)) and sum(x.file_size for x in entries)<=5_000_000,'ZIP inventory')
        for name in names:
            p=PurePosixPath(name);require(not p.is_absolute() and '..' not in p.parts and '\\' not in name,'ZIP path')
        matches=[n for n in names if PurePosixPath(n).name=='routing.json']
        require(len(matches)==1,'Routing report missing')
        r=json.loads(z.read(matches[0]))
    require(r['originalAggregateMetricsReproduced'] is True and r['postHocExposedHypothesis'] is True and
        r['newFits']==r['calibratorRefits']==0 and r['promotionAllowed'] is False and r['independentHoldoutEvaluated'] is False and
        set(r['targets'])==set(TARGETS),'Research boundary')
    result={}
    for t,v in r['targets'].items():
        require(set(v['pairedReviewDisplacement'])==set(CANDIDATES),'Candidate inventory')
        result[t]={}
        for k,q in v['pairedReviewDisplacement'].items():
            require(q['schema']=='travnr-paired-review-displacement-v1' and all(q[a] is True for a in ('rankedAllSchedules','unknownIsNotNegative','groupSlicesUseGlobalDailyRanking','postHocExposedDiagnostic')) and
                all(q[a] is False for a in ('independentHoldoutEvaluated','customerReady','promotionAllowed')) and set(q['capacities'])==set(RATES),'Displacement scope')
            result[t][k]={rate:audit_capacity(q['capacities'][rate],v['capacity']['capacities'][rate],k) for rate in RATES}
    return {'schema':'travnr-e09-displacement-readback-v1','sourceArtifactId':ARTIFACT,'sourceSha256':DIGEST,
        'allPartitionAndGroupCountsReconciled':True,'newModelFits':0,'independentHoldoutEvaluated':False,
        'promotionAllowed':False,'customerReady':False,
        'unknownResolutionPolicy':'NO_UNGRADED_OUTCOME_TREATED_AS_NEGATIVE;SHARP_REPLACED_SLOT_BOUNDS',
        'targets':result}
if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('archive',type=Path);p.add_argument('out',type=Path);a=p.parse_args()
    r=inspect(a.archive);a.out.write_text(json.dumps(r,indent=2,allow_nan=False)+'\n')
    for t,v in r['targets'].items():
        q=v['ORIGIN_ROUTED']['0.1']
        print('E09_DISPLACEMENT_READBACK',t,json.dumps(q,allow_nan=False),flush=True)
