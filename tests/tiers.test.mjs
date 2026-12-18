import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {parseTiers,summary} from '../scripts/tiers.mjs';
const doc=readFileSync(new URL('../governance/TIERS/REGISTER.md',import.meta.url),'utf8');
test('fresh pilot tiers are unique and every cross-reference resolves',()=>{
 const rows=parseTiers(doc);
 assert.ok(rows.length>=30);
 const counts=summary(rows);
 assert.equal(Object.values(counts).reduce((a,x)=>a+Object.values(x).reduce((s,v)=>s+v,0),0),rows.length);
 assert.throws(()=>parseTiers(doc.replace('I001 T001 C001','I999 T001 C001')),/Unknown tier reference/);
 assert.throws(()=>parseTiers(doc.replace('| F001 | VERIFIED |','| F001 | DONE |')),/Invalid tier entry/);
});
