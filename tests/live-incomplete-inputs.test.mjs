import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { planRetention } from '../server/live/retention.mjs';

// Dec 29: refused horizon points keep their inputs under incomplete/<date>/ for side-by-side
// scoring later; the folder follows the scoring log cache's retention window.
test('incomplete inputs age out with the boards they were built from', () => {
  const root = mkdtempSync(join(tmpdir(), 'inc-'));
  for (const d of ['2026-12-20', '2026-12-29']) {
    mkdirSync(join(root, 'incomplete', d), { recursive: true });
    writeFileSync(join(root, 'incomplete', d, 'UA1-IAH-2h.json'), '{}');
  }
  const now = Date.parse('2026-12-30T12:00:00Z');
  const plan = planRetention(root, { now, days: 6 }).filter(p => p.kind === 'incomplete').map(p => p.path);
  assert.deepEqual(plan, [join('incomplete', '2026-12-20')]);
});
test('feed saves a refused point once, behind its switch', () => {
  const src = readFileSync(new URL('../server/live/feed.mjs', import.meta.url), 'utf8');
  assert.match(src, /saveIncompleteInputs: env\.LIVE_SAVE_INCOMPLETE_INPUTS !== '0'/);
  assert.match(src, /if \(cfg\.saveIncompleteInputs && due\)/);
  assert.match(src, /if \(!\(await readJson\(store, ip\)\)\)/);
});
