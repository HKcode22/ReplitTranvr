#!/usr/bin/env node
// Same 34 original BTS months and EXACT 2024-25/2026 sealed cohort as baseline.
// Hash-width source-only ablation is isolated from customer registered model.
import {readFileSync,mkdirSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {performance} from 'node:perf_hooks';
import {fnv32,loadPublicCsv,datePartitions} from '../server/ml/model.mjs';
import {HEADS,SOURCE_MONTHS,checkOriginals,splitLabelsByScope,TRAIN_THROUGH,VALIDATE_THROUGH} from './pilot-34month-priority.mjs';
import {fixedDailyReviewBudgets} from '../server/ml/review-budget.mjs';
export const WIDTHS=Object.freeze([8192,32768,131072]);
export const ORIGINAL_BASELINE_SHAS=Object.freeze({
 cancellation:'15fe307bfc071bb486ee79afd1dba747d839fa8a799a5995ed4d8ae53ece2fb7',
 material_60:'748abc065decec96b309fac3b9f4e41be5cdf899b635923d5d16405b3e537d29'
});
const need=(v,s)=>{if(!v)throw Error('HASH_WIDTH_ORIGINAL_SOURCE_REFUSED: '+s);};
const hash=s=>createHash('sha256').update(s).digest('hex');
export function indices(tokens,width){
 need(WIDTHS.includes(width)&&Array.isArray(tokens)&&tokens.length===9,
  'Only supported widths and original nine tokens');
 return [0,...tokens.map(t=>1+fnv32(t)%(width-1))];
}
export function predict(weights,tokens){
 let z=0;for(const i of indices(tokens,weights.length))z+=weights[i]||0;
 return 1/(1+Math.exp(-Math.max(-30,Math.min(30,z))));
}
export function train(rows,width,epochs=4){
 need(WIDTHS.includes(width)&&Number.isInteger(epochs)&&epochs>=1&&epochs<=8&&
  rows.length>=4&&rows.every(r=>(r.label===0||r.label===1)&&r.tokens.length===9)&&
  rows.some(r=>r.label===0)&&rows.some(r=>r.label===1),
  'Original labeled rows, fixed epochs and source width');
 let state=123456789>>>0;
 const random=()=>{state^=state<<13;state^=state>>>17;state^=state<<5;return(state>>>0)/4294967296;};
 const weights=new Float64Array(width),order=rows.map((r,i)=>i);
 for(let ep=0;ep<epochs;ep++){
  for(let i=order.length-1;i>0;i--){
   const j=Math.floor(random()*(i+1));
   [order[i],order[j]]=[order[j],order[i]];
  }
  const rate=.09/Math.sqrt(ep+1);
  for(const k of order){
   const r=rows[k],ix=indices(r.tokens,width),delta=r.label-predict(weights,r.tokens);
   for(const j of ix)weights[j]+=rate*(delta-.0001*weights[j]);
  }
 }
 return weights;
}
export function metrics(rows,weights){
 need(rows.length>0&&rows.every(r=>(r.label===0||r.label===1)&&r.tokens.length===9),
  'Original known binary outcomes required');
 const pairs=[];let brier=0,loss=0,correct=0,events=0;
 for(const r of rows){
  const p=predict(weights,r.tokens);
  pairs.push({p,y:r.label});events+=r.label;
  brier+=(p-r.label)**2;
  loss-=r.label*Math.log(Math.max(p,1e-12))+(1-r.label)*Math.log(Math.max(1-p,1e-12));
  correct+=Number((p>=.5)===Boolean(r.label));
 }
 pairs.sort((a,b)=>b.p-a.p);
 let tp=0,fp=0,ap=0;
 for(let i=0;i<pairs.length;){
  let j=i,pos=0,neg=0;
  while(j<pairs.length&&pairs[j].p===pairs[i].p){
   if(pairs[j].y)pos++;else neg++;j++;
  }
  tp+=pos;fp+=neg;ap+=pos*tp/(tp+fp);i=j;
 }
 let below=0,wins=0;
 for(let i=pairs.length-1;i>=0;){
  let j=i,pos=0,neg=0;
  while(j>=0&&pairs[j].p===pairs[i].p){
   if(pairs[j].y)pos++;else neg++;j--;
  }
  wins+=pos*(below+neg/2);below+=neg;i=j;
 }
 const n=rows.length;
 return {rows:n,positives:events,prevalence:events/n,brier:brier/n,
  logLoss:loss/n,accuracy05:correct/n,
  rocAuc:events&&events<n?wins/(events*(n-events)):null,
  averagePrecision:events?ap/events:null};
}
export function collisions(rows,width){
 need(WIDTHS.includes(width),'Unknown source width');
 const tokens=new Set();for(const r of rows)for(const t of r.tokens)tokens.add(t);
 const bins=new Set([...tokens].map(t=>1+fnv32(t)%(width-1)));
 return {trainingOnly:true,width,distinctScheduleTokens:tokens.size,
  distinctHashBuckets:bins.size,collidingDistinctTokens:tokens.size-bins.size,
  collisionFraction:tokens.size?(tokens.size-bins.size)/tokens.size:0};
}
export async function run(inputs,out){
 need(inputs.length===34&&inputs.every((x,i)=>
  x.endsWith('bts_'+SOURCE_MONTHS[i].replace('-','_')+'.csv')),
  'Exact original 34 sorted source months required');
 const manifest=JSON.parse(readFileSync(join(
  inputs[0].slice(0,inputs[0].lastIndexOf('/')),'download-manifest.json')));
 checkOriginals(manifest);
 const loaded=await loadPublicCsv(inputs,{sampleFraction:.3,maxRows:800000,
  selectionMode:'SCHEDULE_ONLY_ALL_OUTCOMES',auditThrough:'2026-06-30',
  sealedOutcomeFrom:'2026-07-01'});
 need(loaded.rows.length===800000&&loaded.sources.length===34&&
  loaded.audit.outcomeSelectionPerformed===false&&
  loaded.audit.sourceOutcomeAudit?.protectedHoldoutOutcomesAudited===false&&
  loaded.rows.filter(r=>r.flightDate>='2026-07-01').every(
   r=>r.cancelled===null&&r.label===null&&r.operatedDelayMinutes===null),
  'Population drift or protected July-Oct outcome exposure');
 for(let i=0;i<34;i++)need(
  loaded.sources[i].sha256===manifest.sources[i].csv_sha256&&
  loaded.sources[i].expectedMonth===SOURCE_MONTHS[i],
  'Source SHA/month order drift '+SOURCE_MONTHS[i]);
 const {assignment,boundaries}=datePartitions(loaded.rows,{
  trainThrough:TRAIN_THROUGH,validationThrough:VALIDATE_THROUGH});
 const heads={};
 for(const head of HEADS){
  const group=splitLabelsByScope(loaded.rows,assignment,head);
  need(group.train.length>500000&&group.validation.length>100000&&
   group.holdoutRows>90000,'Different original labeled population');
  heads[head]={trainKnown:group.train.length,
   validationKnown:group.validation.length,
   protectedScheduleRows:group.holdoutRows,
   trainEvents:group.train.reduce((v,r)=>v+r.label,0),
   validationEvents:group.validation.reduce((v,r)=>v+r.label,0),
   variants:{}};
  for(const width of WIDTHS){
   const start=performance.now(),w=train(group.train,width);
   const duration=(performance.now()-start)/1000;
   const sha=hash(JSON.stringify(Array.from(w)));
   if(width===8192)need(sha===ORIGINAL_BASELINE_SHAS[head],
    'Exact original 8192 weight reproduction failed; do not compare results');
   const q=metrics(group.validation,w);
   const budget=fixedDailyReviewBudgets(group.validation.map(r=>({
    identity:r.identity,flightDate:r.flightDate,label:r.label,score:predict(w,r.tokens)})));
   heads[head].variants[String(width)]={
    width,trainingSeconds:Number(duration.toFixed(4)),
    sameOriginalTrainHashFootprint:collisions(group.train,width),
    originalWeightsSha256:sha,validation:q,
    reviewerBudgets:budget,
    modelWeightsUploaded:false};
   console.log('PILOT_ORIGINAL_STATIC_HASH_WIDTH_FIT',JSON.stringify({
    head,width,auc:q.rocAuc,ap:q.averagePrecision,brier:q.brier,
    collisions:heads[head].variants[String(width)].sameOriginalTrainHashFootprint.collidingDistinctTokens,
    seconds:duration,customerReady:false}));
  }
 }
 const result={schema:'travnr-pilot-34month-three-widths-two-heads-v1',
  sourceOriginalRowsParsed:loaded.audit.parsed,
  originalSampledRows:loaded.rows.length,
  shaByMonth:Object.fromEntries(loaded.sources.map(x=>[x.expectedMonth,x.sha256])),
  sourceMonths:SOURCE_MONTHS,split:boundaries,
  widths:WIDTHS,heads,
  original8192WeightsReproducedFromOriginalShas:true,
  sampledOutcomesBlinded:true,julyOctoberHoldoutOutcomesRead:false,
  historicalAprJuneAlreadyExposed:true,
  realIssuedScheduleOrDynamicFeedCutoffVerified:false,
  customerReady:false,modelWeightsUploaded:false,modelPromotionAllowed:false};
 mkdirSync(out);
 writeFileSync(join(out,'report.json'),JSON.stringify(result,null,2)+'\n');
 const lines=['# Real 34-month BTS schedule hash collision width experiment','',
 '**Original source, identical outcome-blind 800k sample, same 2024–25 fit/Jan–Jun26 development and protected Jul–Oct26 schedule-only. Not customer-ready.**',
 '','Compare STATIC family hashes at 8192 (original frozen SHA), 32768, 131072. This tests whether lost feature collisions materially affect accuracy; wider is not automatically better.',
 '','| Label | Width | Train rows | Validation rows | Distinct hash collisions | Real fit seconds | ROC AUC | AP | Brier |',
 '|---|---:|---:|---:|---:|---:|---:|---:|---:|'];
 for(const head of HEADS)for(const width of WIDTHS){
  const v=heads[head].variants[String(width)];
  lines.push('| '+head+' | '+width+' | '+heads[head].trainKnown+' | '+
   heads[head].validationKnown+' | '+v.sameOriginalTrainHashFootprint.collidingDistinctTokens+
   ' | '+v.trainingSeconds+' | '+v.validation.rocAuc.toFixed(5)+
   ' | '+v.validation.averagePrecision.toFixed(5)+
   ' | '+v.validation.brier.toFixed(6)+' |');
 }
 lines.push('','Real same-date 5/10/20% hypothetical advisor workload, train-only token collisions and original source SHA are in JSON. Never choose based on sealed later outcomes; no original on-disk model weights are published. Historical development period has been viewed repeatedly.');
 writeFileSync(join(out,'report.md'),lines.join('\n')+'\n');
 return result;
}
if(process.argv[1]&&new URL('file://'+process.argv[1]).href===import.meta.url){
 const args=process.argv.slice(2);
 need(args.length===36&&args[0]==='--out','Usage --out dir 34 ordered BTS CSVs');
 await run(args.slice(2),args[1]);
}
