"""Tiny, source-free fit→calibrate→review→serialize preflight for recency research."""
import json
import unittest
from contextlib import redirect_stdout
from datetime import date, timedelta
from io import StringIO
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest.mock import patch

import pandas as pd

import pilot_fixed_recency_experiment as experiment
from compare_large_priority import HEADS


def synthetic_cohort():
    rows = []
    identity = 0
    periods = (
        ('history', 2024, (1, 2, 3)),
        ('train', 2025, tuple(range(1, 13))),
        ('calibration', 2026, (1, 2, 3)),
        ('comparison', 2026, (4, 5, 6)),
    )
    for split, year, months in periods:
        for month in months:
            for i in range(40):
                service_date = date(year, month, 1) + timedelta(days=i % 20)
                origin = 'ORD' if i % 2 == 0 else 'DFW'
                destination = 'LAX' if i % 3 else 'JFK'
                rows.append({
                    'split': split,
                    'date': service_date.isoformat(),
                    'identity': f'{identity:064x}',
                    'carrier': 'AA' if i % 2 == 0 else 'DL',
                    'origin': origin,
                    'dest': destination,
                    'route': origin + '-' + destination,
                    'month': str(month),
                    'dow': str(service_date.weekday()),
                    'hour': str(i % 24),
                    'hourbin': str(i % 4),
                    'distancebin': 'long' if i % 2 else 'short',
                    'cancellation': int(i % 20 == 0),
                    'material_60': int(i % 5 == 0),
                })
                identity += 1
    manifest = {
        'holdoutExported': False,
        'customerReady': False,
        'codeSha': 'a' * 40,
        'months': [f'2025-{month:02d}' for month in range(1, 13)],
    }
    return pd.DataFrame(rows), manifest


class RecencyPipelinePreflightTests(unittest.TestCase):
    def test_all_eight_tiny_fits_reach_calibrated_report_without_source_access(self):
        frame, manifest = synthetic_cohort()
        with TemporaryDirectory() as folder:
            cohort = Path(folder)
            (cohort / 'manifest.json').write_text(json.dumps(manifest) + '\n')
            with patch.object(experiment, 'load', return_value=(frame, manifest)), \
                 redirect_stdout(StringIO()):
                report = experiment.evaluate(cohort)

        packed = json.dumps(report, sort_keys=True, allow_nan=False)
        saved = json.loads(packed)
        self.assertEqual(saved['fitCount'], 8)
        self.assertEqual(set(saved['heads']), set(HEADS))
        self.assertFalse(saved['customerReady'])
        self.assertFalse(saved['modelPromotionAllowed'])
        self.assertFalse(saved['holdoutOutcomesRead'])
        for head in HEADS:
            self.assertEqual(set(saved['heads'][head]['models']), set(experiment.MODES))
            self.assertEqual(saved['heads'][head]['allComparisonSchedules'], 120)
            self.assertEqual(set(saved['heads'][head]['allScheduledDailyReview']['capacities']),
                             {'0.05', '0.1', '0.2'})


if __name__ == '__main__':
    unittest.main()
