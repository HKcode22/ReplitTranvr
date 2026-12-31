// Dec 31: the side-by-side models load and score only while the heap has room (LIVE_SHADOW_HEAP_MAX_SHARE).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { shadowHeapOk } from '../server/live/feed.mjs';

test('room below the share, none at or above it, and the skip is counted', () => {
  const r = {};
  assert.equal(shadowHeapOk(0.7, r, { used_heap_size: 600, heap_size_limit: 1000 }), true);
  assert.equal(shadowHeapOk(0.7, r, { used_heap_size: 700, heap_size_limit: 1000 }), false);
  assert.equal(r.shadowSkippedHeap, 1);
});

test('both shadow paths wait on the guard, and the cycle line reports the heap', () => {
  const src = readFileSync(new URL('../server/live/feed.mjs', import.meta.url), 'utf8');
  assert.match(src, /cfg\.shadow6Model && shadowRoom && shadow6Bundle\(\)/);
  assert.match(src, /uiShadowInputs && shadowRoom && uiModelBundle\(\)/);
  assert.match(src, /errors, heap \$\{report\.heapUsedMB\}\/\$\{report\.heapLimitMB\} MB/);
});
