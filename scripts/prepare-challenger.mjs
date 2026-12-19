#!/usr/bin/env node
// A single shared cleaning/identity/sample pipeline for JS and Python challengers.
// Exports only development rows; never exports or evaluates sealed holdout labels.
import {mkdirSync,writeFileSync,createWriteStream} from 'node:fs';
import {once} from 'node:events';
import {join} from 'node:path';
import {loadPublicCsv,datePartitions,fit,probability} from '../server/ml/model.mjs';
const [out,capText,...files]=process.argv.slice(2);
const cap=Number(capText);
if(!out||!Number.isSafeInteger(cap)||cap<300000||cap>1000000||files.length!==34)
 throw Error('Usage: node scripts/prepare-challenger.mjs OUT 300000..1000000 EXACT_34_CSV_FILES');
const {rows,audit,sources}=await loadPublicCsv(files,{sampleFraction:1,maxRows:cap,includeResearchFeatures:true});
const {assignment,boundaries}=datePartitions(rows,{trainThrough:'2025-12-31',validationThrough:'2026-06-30'});
const train=rows.filter(r=>assignment.get(r.flightDate)==='train');
const val=rows.filter(r=>assignment.get(r.flightDate)==='validation');
const weights=fit(train);
mkdirSync(out,{recursive:true});
const file=createWriteStream(join(out,'development.jsonl'),{flags:'wx'});
for(const [split,group] of [['train',train],['validation',val]]){
 for(const r of group){
  const obj={split,date:r.flightDate,tokens:r.tokens,label:r.label,cancelled:r.cancelled,operatedDelayMinutes:r.operatedDelayMinutes,rich:r.rich};
  if(split==='validation')obj.jsBaseline=probability(weights,r.tokens);
  if(!file.write(JSON.stringify(obj)+'\n'))await once(file,'drain');
 }
}
file.end();await once(file,'finish');
writeFileSync(join(out,'cohort.json'),JSON.stringify({audit,sources,boundaries,trainRows:train.length,validationRows:val.length,sealedRows:rows.length-train.length-val.length,holdoutExported:false,targetCohort:'Composite-eligible sampled rows; separate outcomes additionally require observed labels',codeSha:process.env.GITHUB_SHA||null},null,2)+'\n');
console.log('DEVELOPMENT_ONLY_EXPORT '+JSON.stringify({train:train.length,validation:val.length,sealed:rows.length-train.length-val.length}));
