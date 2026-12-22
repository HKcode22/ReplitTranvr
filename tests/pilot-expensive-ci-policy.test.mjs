import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const heavy=readFileSync(new URL('../.github/workflows/pilot-expanded-season-priority.yml',import.meta.url),'utf8');
const fast=readFileSync(new URL('../.github/workflows/pilot-expanded-season-preflight.yml',import.meta.url),'utf8');
test('completed 2024 expanded-season 80-100 minute training requires explicit dispatch',()=>{
  assert.match(heavy,/on:\n  workflow_dispatch:\nconcurrency:/);
  assert.doesNotMatch(heavy,/^\s*push:\s*$/m);
  assert.match(heavy,/cancel-in-progress: false/);
  assert.match(heavy,/timeout-minutes: 150/);
});
test('fast preflight still auto-tests source code changes without heavy BTS downloads',()=>{
  assert.match(fast,/on:\n  workflow_dispatch:\n  push:/);
  assert.match(fast,/branches: \[pilot\]/);
  for(const p of ['compare_expanded_priority.py','schedule_bank_features.py','schedule_network_features.py','schedule_holiday_features.py'])
    assert.ok(fast.includes(p),p);
  assert.doesNotMatch(fast,/download_bts\.py/);
  assert.match(fast,/test_early_calibration_selection\.py/);
});
