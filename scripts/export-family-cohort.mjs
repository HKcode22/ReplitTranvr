#!/usr/bin/env node
// A bounded, development-ONLY, same-cohort bridge for Python CatBoost.
// Clean/label/source catalog remain owned by the frozen JavaScript BTS loader.
// Never write April outcomes, raw BTS source rows or user/booking data.
import {readFileSync,mkdirSync,writeFileSync,createWriteStream} from 'node:fs';
import {once} from 'node:events';
import {join,basename} from 'node:path';
import {createHash} from 'node:crypto';
import {loadPublicCsv,probability} from '../server/ml/model.mjs';
import {familyLabel,FAMILY_NAMES,FAMILY_SCHEMA} from '../server/ml/family-training.mjs';
const SHA=s=>createHash('sha256').update(s).digest('hex');
export const FIELDS=Object.freeze(['carrier','origin','dest','route','month','dow','hour','hourbin','distancebin']);
export function exportFamilyDevelopmentRow(row,split,model){
 if(!['train','calibration','comparison','temporal_transfer'].includes(split))
  throw Error('Protected or unrecognized export partition');
 if(split==='temporal_transfer'&&
    !(row?.flightDate>='2024-05-01'&&row?.flightDate<='2024-06-30'))
  throw Error('Only exact 2024 May-June external research window accepted; April SEALED');
 if(!row?.flightDate||!Array.isArray(row.tokens)||row.tokens.length!==FIELDS.length)
  throw Error('Only complete source-normalized nine-token schedule rows allowed');
 const fields={};
 for(const token of row.tokens){
  if(typeof token!=='string')throw Error('Invalid source token');
  const at=token.indexOf(':'),key=token.slice(0,at),value=token.slice(at+1);
  if(at<=0||!FIELDS.includes(key)||Object.hasOwn(fields,key)||!value)
   throw Error('Unsafe or repeated source feature');
  fields[key]=value;
 }
 if(Object.keys(fields).length!==9||fields.route!==fields.origin+'-'+fields.dest)
  throw Error('Malformed source-normalized route');
 const labels=Object.fromEntries(FAMILY_NAMES.map(name=>[name,familyLabel(row,name)]));
 const o={split,date:row.flightDate,identity:row.identity,fields,labels};
 if(split==='comparison'){
  if(model?.schema!==FAMILY_SCHEMA||model.featureVariant!=='BASELINE_9'||
     model.holdoutEvaluated!==false||model.customerReady!==false)
   throw Error('Expected unchanged nonpromoted baseline model');
  o.nodeReference=Object.fromEntries(FAMILY_NAMES.map(name=>{
   const weights=model.fitted?.[name]?.weights;
   if(!Array.isArray(weights)||weights.length!==8192)throw Error('Missing JS family weights');
   return [name,probability(weights,row.tokens)];
  }));
 }
 return o;
}
if(process.argv[1]&&new URL('file://'+process.argv[1]).href===import.meta.url){
 const [out,modelPath,summaryPath,...sourceFiles]=process.argv.slice(2);
 if(!out||!modelPath||!summaryPath||sourceFiles.length!==4||
   sourceFiles.map(x=>basename(x)).join(',')!==
   ['bts_2024_01.csv','bts_2024_02.csv','bts_2024_03.csv','bts_2024_04.csv'].join(','))
  throw Error('Usage: export-family-cohort.mjs OUT MODEL_JSON MODEL_SUMMARY_JSON FOUR_JAN_TO_APR_2024_CSVS');
 const modelBytes=readFileSync(modelPath),model=JSON.parse(modelBytes);
 const summary=JSON.parse(readFileSync(summaryPath));
 if(summary.modelSha256!==SHA(modelBytes)||summary.status!=='REAL_BTS_SAMPLED_MODEL_TRAINED_DEVELOPMENT_ONLY'||
    summary.featureVariant!=='BASELINE_9'||summary.sourceSelectionMode!=='SCHEDULE_ONLY_ALL_OUTCOMES'||
    summary.holdoutEvaluated!==false||summary.customerReady!==false||
    model.trainThrough!=='2024-02-29'||model.calibrationStart!=='2024-02-01'||
    model.validationThrough!=='2024-03-31'||model.holdoutEvaluated!==false)
  throw Error('Unverified or wrong-year model-source input');
 const {rows,audit,sources}=await loadPublicCsv(sourceFiles,{
  sampleFraction:.25,maxRows:120000,selectionMode:'SCHEDULE_ONLY_ALL_OUTCOMES',
  auditThrough:'2024-03-31'});
 const catalog=sources.map(({filename,sha256,rawRows})=>({filename,sha256,rawRows}));
 const stats=summary.cohort;
 if(audit.parsed!==summary.sourceRows||
    summary.sourceAudit?.scheduleIdentityEligible!==audit.scheduleIdentityEligible||
    JSON.stringify(summary.sourceAudit)!==JSON.stringify(audit))
  throw Error('Cleaned source audit mismatch with trained Node baseline');
 // The independent source hashes are established by the shared loader.
 // They are persisted in the export manifest, and rechecked below against
 // the baseline research report in Python.
 mkdirSync(out,{recursive:true});
 const f=createWriteStream(join(out,'development.jsonl'),{flags:'wx',mode:0o600});
 const counts={train:0,calibration:0,comparison:0,sealed:0};
 const eligible=Object.fromEntries(FAMILY_NAMES.map(k=>[k,{train:0,calibration:0,comparison:0}]));
 for(const row of rows){
  const date=row.flightDate;
  const split=date<='2024-01-31'?'train':
   date<='2024-02-29'?'calibration':
   date<='2024-03-31'?'comparison':'sealed';
  counts[split]++;
  if(split==='sealed')continue;
  const record=exportFamilyDevelopmentRow(row,split,model);
  for(const name of FAMILY_NAMES)if(record.labels[name]!==null)eligible[name][split]++;
  if(!f.write(JSON.stringify(record)+'\n'))await once(f,'drain');
 }
 f.end();await once(f,'finish');
 if(counts.train!==stats.train||counts.calibration!==stats.calibration||
    counts.comparison!==stats.comparison||counts.sealed!==stats.holdout.rows)
  throw Error('Source/partition disagreement with sealed baseline research model');
 const manifest={status:'DEVELOPMENT_SOURCE_COHORT_ONLY',
  sourceSha256:catalog,sourceAudit:audit,
  modelSha256:SHA(modelBytes),featureContract:FIELDS,
  sourceSelectionMode:'SCHEDULE_ONLY_ALL_OUTCOMES',
  cohort:counts,familyEligibility:eligible,
  calibrationStart:'2024-02-01',validationThrough:'2024-03-31',
  holdoutOutcomes:'SEALED',holdoutExported:false,
  codeSha:process.env.GITHUB_SHA||null};
 writeFileSync(join(out,'cohort.json'),JSON.stringify(manifest,null,2)+'\n',{flag:'wx',mode:0o600});
 console.log(JSON.stringify({status:manifest.status,cohort:counts,
  familyEligibility:eligible,holdoutExported:false,sourceRows:audit.parsed},null,2));
}
