#!/usr/bin/env python3
"""Verify an already downloaded aggregate source-evolution ZIP; never refit."""
import argparse
import hashlib
import json
import math
import zipfile
from pathlib import Path


def require(ok, message):
    if not ok:
        raise ValueError(message)


def verify(path, expected_sha):
    require(hashlib.sha256(path.read_bytes()).hexdigest() == expected_sha,
            'Artifact ZIP digest mismatch')
    with zipfile.ZipFile(path) as z:
        def read(name):
            require(z.namelist().count(name) == 1, 'Missing or duplicate artifact member: ' + name)
            return json.loads(z.read(name))
        r = read('source-evolution-results/report.json')
        receipts = read('source-evolution-results/partial-fit-receipts.json')
        faa = read('joint-faa-original/faa-feature-audit.json')
        wx = read('joint-metar-original/source-feature-audit.json')
    require(r['schema'] == 'travnr-pilot-original-t2-source-evolution-v1', 'Wrong report schema')
    require(all(r[k] is False for k in ('customerReady', 'independentHoldoutEvaluated',
        'historicalReceiverReceiptVerified', 'q2OutcomesUsedForFitOrEvaluation')), 'Invalid research scope')
    require(r['sourceCohortSha256'] == receipts['sourceCohortSha256'] ==
        faa['sourceOriginalBtsSha256'] == wx['sourceShaOfJoinedOriginalBts'], 'Cohort mismatch')
    require(r['sourceFaaVectorSha256'] == faa['sourcePrivateVectorSha256'] and
        r['sourceMetarVectorSha256'] == wx['privateInRunnerWeatherVectorsSha256'], 'Vector mismatch')
    require(r['actualModelFitCount'] == receipts['actualCompletedFitCount'] == len(receipts['fits']) == 8,
        'Fit receipt count mismatch')
    fits = {(x['target'], x['candidate']): x for x in receipts['fits']}
    require(len(fits) == 8 and set(r['targets']) == {'cancellation', 'material_60'}, 'Duplicate or missing fit')
    summary = {}
    for target, part in r['targets'].items():
        require(len(part['models']) == 4, 'Missing candidate')
        for name, model in part['models'].items():
            receipt = fits[(target, name)]
            require(all(model[k] == receipt[k] for k in ('fitRows', 'fitSeconds', 'modelSha256RunnerOnly')),
                    'Fit receipt mismatch')
            require(math.isfinite(model['fitSeconds']) and model['fitSeconds'] > 0 and
                model['fitRows'] == part['knownRowsByRole']['train'] and
                len(model['inputFeatures']) == (53 if 'PLUS' in name else 39), 'Invalid fit metadata')
        capacity = part['allScheduledAdvisorCapacity']['capacities']
        for cap in capacity.values():
            require(cap['scheduledFlights'] == part['scheduledRowsByRole']['development'] and
                cap['knownPositiveEvents'] == part['eventsByRole']['development'], 'Roster mismatch')
            for m in cap['models'].values():
                require(m['caughtKnownEvents'] + m['knownFalseReviews'] + m['unknownOutcomeReviews'] == cap['reviewSlots'] and
                    m['caughtKnownEvents'] + m['missedKnownEvents'] == cap['knownPositiveEvents'], 'Review accounting mismatch')
        cap = capacity['0.1']
        summary[target] = {'reviews': cap['reviewSlots'], 'events': cap['knownPositiveEvents'],
            'captures': {k: v['caughtKnownEvents'] for k, v in cap['models'].items()}}
    return {'status': 'AGGREGATE_ARTIFACT_CONSISTENCY_VERIFIED_NOT_LIVE', 'actualFits': len(fits),
        'fitSeconds': sum(x['fitSeconds'] for x in fits.values()), 'targets': summary}


if __name__ == '__main__':
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('zip', type=Path)
    p.add_argument('--sha256', required=True)
    args = p.parse_args()
    print(json.dumps(verify(args.zip, args.sha256), indent=2))
