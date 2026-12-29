#!/usr/bin/env python3
"""Independently hash the exact E08 native weights and check recorded research scope."""
import argparse
import hashlib
import json
import zipfile
from pathlib import Path, PurePosixPath

ARTIFACT = 18137587835
DIGEST = 'b56561f5b9b9c0d06b56acb3543b8e1d3360bcd1eefd05427f70f0fb409c354f'
ALGORITHMS = ('LightGBM', 'CatBoost')
HEADS = ('cancellation', 'material_60', 'operated_60_conditional', 'joint_state')
MODES = ('CONDITIONAL', 'JOINT', 'COHERENT_MEAN')


def require(condition, message):
    if not condition:
        raise ValueError(message)


def inspect(path, digest=DIGEST):
    require(path.stat().st_size <= 30_000_000, 'Archive exceeds size limit')
    require(hashlib.sha256(path.read_bytes()).hexdigest() == digest, 'Archive digest mismatch')
    with zipfile.ZipFile(path) as z:
        entries = z.infolist()
        names = [e.filename for e in entries]
        require(len(entries) <= 50 and len(names) == len(set(names)) and
                sum(e.file_size for e in entries) <= 80_000_000, 'Archive inventory')
        for name in names:
            p = PurePosixPath(name)
            require(not p.is_absolute() and '..' not in p.parts and '\\' not in name, 'Archive path')
        reports = [n for n in names if PurePosixPath(n).name == 'report.json']
        require(len(reports) == 1, 'Expected one report')
        report = json.loads(z.read(reports[0]))
        root = PurePosixPath(reports[0]).parent
        require(report['schema'] == 'travnr-e08-coherent-rich-v1' and
                report['status'] == 'MATCHED_HISTORICAL_RESEARCH' and
                type(report['actualModelFitCount']) is int and report['actualModelFitCount'] == 8 and
                report['exactOriginalBtsAndMetarBytesVerified'] is True and
                report['originalFaaAggregateMetricsReproduced'] is True, 'Report scope')
        for key in ('protectedMonthsOpened', 'independentHoldoutEvaluated', 'developmentUsedForSelection',
                    'historicalReceiverReceiptVerified', 'historicalScheduleAsOfVerified', 'customerReady', 'promotionAllowed'):
            require(report[key] is False, 'Research boundary: ' + key)
        require(set(report['fits']) == set(ALGORITHMS), 'Algorithm inventory')
        receipts = []
        for algorithm in ALGORITHMS:
            fits = report['fits'][algorithm]
            require(len(fits) == 4 and {f['target'] for f in fits} == set(HEADS), 'Head inventory')
            for f in fits:
                require(f['algorithm'] == algorithm and f['nativeReloadParity'] is True, 'Fit receipt')
                name = str(root / algorithm / (f['target'] + ('.txt' if algorithm == 'LightGBM' else '.cbm')))
                require(name in names and hashlib.sha256(z.read(name)).hexdigest() == f['modelSha256'], 'Native weight mismatch')
                receipts.append({'algorithm': algorithm, 'target': f['target'], 'sha256': f['modelSha256']})
        violations = report['nestedProbabilityViolations']
        require(set(violations) == {'LightGBM', 'CatBoost', 'ALGORITHM_MEAN'}, 'Violation inventory')
        for stages in violations.values():
            require(set(stages) == {'RAW', 'CALIBRATED'}, 'Stage inventory')
            for values in stages.values():
                require(all(type(values[k]) is int and values[k] == 0 for k in MODES), 'Coherent head violation')
        return {'schema': 'travnr-e08-rich-receipt-audit-v1', 'sourceArtifactId': ARTIFACT,
                'sourceZipSha256': digest, 'verifiedNativeWeights': receipts,
                'coherentViolationCountsVerified': True, 'independentHoldoutEvaluated': False,
                'customerReady': False, 'promotionAllowed': False}


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('archive', type=Path)
    parser.add_argument('output', type=Path)
    args = parser.parse_args()
    result = inspect(args.archive)
    args.output.write_text(json.dumps(result, indent=2) + '\n')
    print('E08_RICH_RECEIPTS_VERIFIED', len(result['verifiedNativeWeights']), flush=True)
