#!/usr/bin/env python3
"""Independent compact-source label census for the fixed recency experiment.

The schedule denominator and known-label fitting denominator are different.
Read only the already-approved compact historical exports; do not read new
months, use unknown outcomes as zeros, or change model selection.
"""
import csv
import hashlib
import json
import os
from pathlib import Path
import sys

HEADS = ('cancellation', 'material_60')
MONTHS = ([f'2024-{i:02d}' for i in range(1, 4)]
          + [f'2025-{i:02d}' for i in range(1, 13)]
          + [f'2026-{i:02d}' for i in range(1, 7)])
PARTS = {'history': 285714, 'train': 1142856,
         'calibration': 285714, 'comparison': 285714}


def require(ok, message):
    if not ok:
        raise ValueError('RECENCY_CENSUS_REFUSED: ' + message)


def empty_counts():
    return {'scheduled': 0, 'known': 0, 'unknown': 0, 'events': 0}


def count_month(path, month, role):
    result = {h: empty_counts() for h in HEADS}
    with path.open(newline='', encoding='utf-8') as stream:
        reader = csv.DictReader(stream)
        require({'split', 'date', *HEADS}.issubset(reader.fieldnames or []),
                'required compact fields')
        for row in reader:
            require(row['split'] == role and row['date'].startswith(month+'-'),
                    'month/partition mismatch')
            for head in HEADS:
                value = row[head]
                require(value in ('', '0', '1'), 'invalid outcome encoding')
                c = result[head]
                c['scheduled'] += 1
                if value == '':
                    c['unknown'] += 1
                else:
                    c['known'] += 1
                    c['events'] += int(value)
    return result


def verify_head(head_report, counts, monthly, head):
    for role in ('train', 'calibration', 'comparison'):
        c = counts[role]
        require(c['known'] + c['unknown'] == c['scheduled'],
                head+' '+role+' reconciliation')
        require(0 < c['events'] < c['known'], head+' '+role+' classes')
        require(head_report['knownRows'][role] == c['known'],
                head+' '+role+' known rows')
        require(head_report['events'][role] == c['events'],
                head+' '+role+' known events')
    require(head_report['frozenReferenceRows'] == counts['history']['known'],
            head+' history known rows')
    require(head_report['allComparisonSchedules'] == counts['comparison']['scheduled']
            and head_report['unknownComparisonLabels'] == counts['comparison']['unknown'],
            head+' comparison schedule/unknown reconciliation')
    for mode, model in head_report['models'].items():
        w = model['weightAudit']
        require(w['uniqueFitRows'] == counts['train']['known']
                and w['fitEvents'] == counts['train']['events'],
                head+' '+mode+' actual fit rows/events')
        for metric, role in (('validationRawBeforeIntercept', 'calibration'),
                             ('comparisonRaw', 'comparison'),
                             ('comparisonCalibrated', 'comparison')):
            m = model[metric]
            require(m['rows'] == counts[role]['known']
                    and m['positives'] == counts[role]['events'],
                    head+' '+mode+' '+metric+' denominators')
        for month in ('2026-04', '2026-05', '2026-06'):
            m = model['comparisonMonthlyCalibrated'][month]
            require(m['rows'] == monthly[month]['known']
                    and m['positives'] == monthly[month]['events'],
                    head+' '+mode+' '+month+' denominators')


def audit(root, report):
    raw = (root/'manifest.json').read_bytes()
    manifest = json.loads(raw)
    require(report['source'] == manifest
            and report['sourceManifestSha256'] == hashlib.sha256(raw).hexdigest(),
            'report/source manifest binding')
    require(manifest['codeSha'] == os.environ['GITHUB_SHA']
            and manifest['months'] == MONTHS and manifest['parts'] == PARTS
            and manifest['holdoutExported'] is False
            and manifest['capPerMonth'] == 95238, 'fixed source contract')
    require([s['month'] for s in manifest['sources']] == MONTHS, 'source order')
    totals = {h: {p: empty_counts() for p in PARTS} for h in HEADS}
    monthly = {h: {} for h in HEADS}
    for source in manifest['sources']:
        month = source['month']
        role = ('history' if month.startswith('2024') else
                'train' if month.startswith('2025') else
                'calibration' if month <= '2026-03' else 'comparison')
        filename = 'bts_'+month.replace('-', '_')+'.csv'
        require(source['filename'] == filename and source['role'] == role
                and source['sampledRows'] == 95238, 'fixed month schedule count')
        counts = count_month(root/filename, month, role)
        for head, c in counts.items():
            require(c['scheduled'] == 95238, head+' '+month+' schedule count')
            monthly[head][month] = c
            for key, value in c.items():
                totals[head][role][key] += value
    for head in HEADS:
        for role, c in totals[head].items():
            require(c['scheduled'] == PARTS[role], head+' '+role+' scheduled total')
            require(c['known'] + c['unknown'] == c['scheduled'], 'label reconciliation')
        print('PILOT_RECENCY_LABEL_CENSUS', head, json.dumps(totals[head]), flush=True)
        verify_head(report['heads'][head], totals[head], monthly[head], head)
    return {'schema': 'travnr-recency-independent-label-census-v1',
            'sourceManifestSha256': report['sourceManifestSha256'],
            'reportSha256': hashlib.sha256((root.parent/'recency-results'/'report.json').read_bytes()).hexdigest()
                if (root.parent/'recency-results'/'report.json').is_file() else None,
            'partitions': totals, 'monthly': monthly,
            'customerReady': False, 'modelPromotionAllowed': False}


if __name__ == '__main__':
    root, report_path, out = map(Path, sys.argv[1:])
    result = audit(root, json.loads(report_path.read_text()))
    result['reportSha256'] = hashlib.sha256(report_path.read_bytes()).hexdigest()
    out.write_text(json.dumps(result, sort_keys=True, indent=2)+'\n')
