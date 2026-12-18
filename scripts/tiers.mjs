#!/usr/bin/env node
// Read-only canonical tier ledger parser. No separate mutable JSON status copy.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const path=fileURLToPath(new URL('../governance/TIERS/REGISTER.md',import.meta.url));
export function parseTiers(markdown){
 const records=[];
 let group=null;
 const valid=new Set(['OPEN','IN_PROGRESS','VERIFIED','BLOCKED']);
 for(const line of markdown.split(/\r?\n/)){
  const h=/^## Tier ([FWHITCS])$/.exec(line);
  if(h){group=h[1];continue;}
  if(!/^\| [FWHITCS]\d{3} \|/.test(line))continue;
  const parts=line.split('|').slice(1,-1).map(x=>x.trim());
  if(parts.length!==4)throw Error('Invalid tier row: '+line);
  const [id,status,scope,links]=parts;
  if(id[0]!==group||!valid.has(status)||!scope||!links)throw Error('Invalid tier entry '+id);
  const refs=links.split(/\s+/);
  if(refs.some(x=>! /^[FWHITCS]\d{3}$/.test(x)))throw Error('Invalid relation '+id);
  records.push({id,status,scope,refs});
 }
 const ids=new Set(records.map(r=>r.id));
 if(ids.size!==records.length)throw Error('Duplicate tier ID');
 for(const letter of 'FWHITCS')if(!records.some(x=>x.id[0]===letter))throw Error('Missing tier '+letter);
 for(const r of records)for(const id of r.refs)if(!ids.has(id))throw Error('Unknown tier reference '+id+' in '+r.id);
 return records;
}
export function summary(rows){
 const counts={};
 for(const letter of 'FWHITCS'){
  const x={OPEN:0,IN_PROGRESS:0,VERIFIED:0,BLOCKED:0};
  for(const r of rows.filter(r=>r.id[0]===letter))x[r.status]++;
  counts[letter]=x;
 }
 return counts;
}
if(process.argv[1]&&fileURLToPath(import.meta.url)===process.argv[1]){
 const records=parseTiers(readFileSync(path,'utf8'));
 console.log('Pilot tier register — evidence status, NOT release authorization');
 console.table(summary(records));
 console.log('Total:',records.length);
 for(const r of records.filter(r=>r.status!=='VERIFIED'))console.log(r.id+' '+r.status+' '+r.scope);
}
