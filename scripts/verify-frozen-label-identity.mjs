#!/usr/bin/env node
// Verify original 2m model family label definition without forbidding
// additive, unrelated research diagnostics elsewhere in family-training.mjs.
import {execFileSync} from 'node:child_process';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
export const ORIGINAL='15776940159adfbd49e8b3b8c7e70b18c58ec111';
export function frozenLabelContract(source){
 if(typeof source!=='string')throw Error('Missing original family source');
 const get=(re,label)=>{
  const m=re.exec(source);
  if(!m)throw Error('Missing frozen '+label);
  return m[0];
 };
 return [
  get(/^const LEVELS=\[15,30,60,120\];$/m,'delay thresholds'),
  get(/^function finiteNumber\(x\)\{return typeof x==='number'&&Number.isFinite\(x\)\}$/m,'delay finiteness rule'),
  get(/export function familyLabel\(row,name\)\{[\s\S]*?\n\}\nfunction tokenFields\(/,'label definition')
 ].join('\n');
}
function main(){
 const args=process.argv.slice(2);
 if(args.length>1||args[0]&&args[0]!==ORIGINAL)
  throw Error('Frozen original source SHA required');
 const file='server/ml/family-training.mjs';
 const old=execFileSync('git',['show',ORIGINAL+':'+file],{encoding:'utf8'});
 const current=execFileSync('git',['show','HEAD:'+file],{encoding:'utf8'});
 if(frozenLabelContract(old)!==frozenLabelContract(current))
  throw Error('FROZEN_BTS_LABEL_CONTRACT_DRIFT: refuse original source re-read');
 console.log('FROZEN_BTS_LABEL_EXTRACTOR_IDENTITY_VERIFIED '+ORIGINAL);
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url))
 try{main()}catch(e){console.error(e.message);process.exitCode=1}
