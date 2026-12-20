import test from 'node:test';
import assert from 'node:assert/strict';
import {MONTHS,verifyPriorMonth} from '../scripts/export-large-recalibration.mjs';
test('frozen recalibration source omits original training and protected holdout months',()=>{
 assert.equal(MONTHS.length,9);
 assert.ok(MONTHS.every(x=>x.startsWith('2024-0')||x>='2026-01'&&x<='2026-06'));
 assert.ok(!MONTHS.includes('2024-04')&&!MONTHS.some(x=>x.startsWith('2025-'))&&!MONTHS.includes('2026-07'));
});
test('original source identity must match all raw/sample/role/hash fields',()=>{
 const meta={month:'2026-04',role:'comparison',rawRows:123,sampledRows:80,sha256:'a'.repeat(64)};
 assert.doesNotThrow(()=>verifyPriorMonth(meta,{...meta},'2026-04'));
 for(const field of ['month','role','rawRows','sampledRows','sha256']){
  const x={...meta,[field]:'other'};
  assert.throws(()=>verifyPriorMonth(meta,x,'2026-04'),/mismatch/);
 }
});
