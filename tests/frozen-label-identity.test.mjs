import test from 'node:test';
import assert from 'node:assert/strict';
import {frozenLabelContract} from '../scripts/verify-frozen-label-identity.mjs';
const sample=`const LEVELS=[15,30,60,120];
function finiteNumber(x){return typeof x==='number'&&Number.isFinite(x)}
export function familyLabel(row,name){
 return name==='cancellation'?row.cancelled:null;
}
function tokenFields(tokens){return tokens;}
`;
test('additive research reporting cannot invalidate unchanged frozen label semantics',()=>{
 const base=frozenLabelContract(sample);
 assert.equal(frozenLabelContract('import {newResult} from "./result.mjs";\n'+sample+'\nfunction extra(){return 1}'),base);
 assert.notEqual(frozenLabelContract(sample.replace('row.cancelled','1-row.cancelled')),base);
 assert.throws(()=>frozenLabelContract(sample.replace('const LEVELS=[15,30,60,120];','const LEVELS=[15,30,120];')),
  /thresholds/);
 assert.throws(()=>frozenLabelContract(sample.replace("typeof x==='number'","typeof x==='string'")),
  /finiteness/);
});
