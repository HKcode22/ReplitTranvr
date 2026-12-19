// Inspectable validation-only scientific diagnostics for the BTS pilot.
// NO customer risk certification; never analyze the protected test partition here.
import { evaluate, probability } from './model.mjs';

function pct(n,d){return d ? n/d : null;}
// The date is the sampling/uncertainty cluster; reject JavaScript-normalized
// impossible civil dates rather than silently merging them into a plausible day.
function exactFlightDay(value){
 if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(value))return false;
 const parsed=new Date(value+'T00:00:00Z');
 return Number.isFinite(parsed.getTime())&&parsed.toISOString().slice(0,10)===value;
}
function requireObservedRow(row,context){
 if(!row||!exactFlightDay(row.flightDate)||(row.label!==0&&row.label!==1)||
   !Array.isArray(row.tokens))
  throw Error(context+' requires real flight dates, observed binary labels and static tokens');
}
export function calibrationAudit(rows,weights,{binCount=10,featureVariant='BASELINE_9'}={}) {
 if(!Number.isSafeInteger(binCount)||binCount<2||binCount>30)throw new Error('Bad binCount');
 if(!rows.length)throw new Error('Calibration sample empty');
 const bins=Array.from({length:binCount},(_,i)=>({rangeStart:i/binCount,rangeEnd:(i+1)/binCount,count:0,predictedSum:0,positiveCount:0}));
 for(const row of rows){
  if(row.label!==0&&row.label!==1)throw new Error('Calibration requires observed binary outcomes');
  const p=probability(weights,row.tokens,{featureVariant});
  const bin=bins[Math.min(binCount-1,Math.floor(p*binCount))];
  bin.count++;bin.predictedSum+=p;bin.positiveCount+=row.label;
 }
 let ece=0,maxGap=0;
 const table=bins.map(({predictedSum,positiveCount,...rest})=>{
  const meanPredicted=pct(predictedSum,rest.count);
  const observed=pct(positiveCount,rest.count);
  const absGap=rest.count?Math.abs(meanPredicted-observed):null;
  if(rest.count){ece+=rest.count*absGap/rows.length;maxGap=Math.max(maxGap,absGap);}
  return {...rest,meanPredicted,observedRate:observed,absoluteGap:absGap};
 });
 return {n:rows.length,expectedCalibrationError:ece,maxBinGap:maxGap,bins:table,
 note:'Equal-width reliability bins on validation only; ECE is descriptive, not a proof of calibration. Rare bins may be unstable.'};
}
export function thresholdAudit(rows,weights,thresholds=[.25,.35,.5,.55]){
 if(!rows.length)throw new Error('Threshold audit needs observed validation labels');
 return thresholds.map(threshold=>{
  if(!(threshold>0&&threshold<1))throw new Error('Invalid threshold');
  let tp=0,fp=0,tn=0,fn=0;
  for(const r of rows){
   if(r.label!==0&&r.label!==1)throw new Error('Unknown validation label');
   const positive=probability(weights,r.tokens)>=threshold;
   if(positive&&r.label===1)tp++;
   else if(positive)fp++;
   else if(r.label===1)fn++;
   else tn++;
  }
  return {threshold,tp,fp,tn,fn,
   alertFraction:(tp+fp)/rows.length,precision:pct(tp,tp+fp),
   recall:pct(tp,tp+fn),falsePositiveRate:pct(fp,fp+tn),
   note:'Research threshold only. False alarms, misses and advisor costs are not yet approved.'};
 });
}
export function subgroupAudit(rows,weights,{tokenPrefix='carrier:',minRows=200,limit=12,featureVariant='BASELINE_9'}={}){
 if(!['carrier:','origin:','dest:','route:'].includes(tokenPrefix))throw new Error('Unsupported subgroup key');
 const groups=new Map();
 for(const row of rows){
  const token=row.tokens.find(t=>t.startsWith(tokenPrefix));
  const name=token?token.slice(tokenPrefix.length):'UNKNOWN';
  if(!groups.has(name))groups.set(name,[]);
  groups.get(name).push(row);
 }
 const sorted=[...groups.entries()].sort((a,b)=>b[1].length-a[1].length);
 const reported=sorted.filter(([_,g])=>g.length>=minRows).slice(0,limit).map(([name,g])=>{
  const m=evaluate(g,weights,{featureVariant});
  return {group:name,rows:m.rows,positives:m.positives,prevalence:m.prevalence,
   brier:m.brier,rocAuc:m.rocAuc,averagePrecision:m.averagePrecision};
 });
 return {dimension:tokenPrefix.slice(0,-1),minimumGroupRows:minRows,reported,
  totalGroups:groups.size,unreportedGroups:groups.size-reported.length,
  note:'Operational-carrier/airport/route coverage audit, NOT protected-class fairness testing. Small groups suppressed; cross-group differences are descriptive.'};
}
export function monthlyAudit(rows,weights,{featureVariant='BASELINE_9'}={}){
 const byMonth=new Map();
 for(const r of rows){const k=r.flightDate.slice(0,7);if(!byMonth.has(k))byMonth.set(k,[]);byMonth.get(k).push(r);}
 return [...byMonth.entries()].sort((a,b)=>a[0].localeCompare(b[0])).map(([month,g])=>{
  const m=evaluate(g,weights,{featureVariant});
  return {month,rows:m.rows,prevalence:m.prevalence,brier:m.brier,rocAuc:m.rocAuc};
 });
}
function rng(seed=17381){let x=seed>>>0;return ()=>{x^=x<<13;x^=x>>>17;x^=x<<5;return (x>>>0)/4294967296;};}
export function dayBlockBrierInterval(rows,weights,{replicates=160}={}){
 if(!Array.isArray(rows)||!rows.length||!Number.isSafeInteger(replicates)||
    replicates<100||replicates>2000)
  throw Error('Bounded nonempty development rows and bootstrap replicates required');
 const days=new Map();let sum=0;
 for(const r of rows){
  requireObservedRow(r,'Date-block Brier');
  const p=probability(weights,r.tokens);
  if(!Number.isFinite(p)||p<0||p>1)throw Error('Invalid date-block Brier probability');
  const d=days.get(r.flightDate)||{count:0,loss:0};
  const loss=(p-r.label)**2;
  d.count++;d.loss+=loss;days.set(r.flightDate,d);
  sum+=loss;
 }
 // The seed must bind dates, not the input iteration order: reordering the
 // same matched validation records must not change an uncertainty interval.
 const clusters=[...days.entries()].sort(([a],[b])=>a.localeCompare(b)).map(([,x])=>x);
 const pointBrier=sum/rows.length;
 if(clusters.length<7)return {status:'INSUFFICIENT_DAYS',dayClusters:clusters.length,
  rows:rows.length,pointBrier,interval:null,noPromotion:true};
 const random=rng(), estimates=[];
 for(let b=0;b<replicates;b++){
  let loss=0,n=0;
  for(let j=0;j<clusters.length;j++){
   const d=clusters[Math.floor(random()*clusters.length)];
   n+=d.count;loss+=d.loss;
  }
  estimates.push(loss/n);
 }
 estimates.sort((a,b)=>a-b);
 return {status:'DESCRIPTIVE',dayClusters:clusters.length,rows:rows.length,
  pointBrier,replicates,noPromotion:true,
  interval95:[estimates[Math.floor((replicates-1)*.025)],estimates[Math.floor((replicates-1)*.975)]],
  note:'Fixed-seed chronological date-block bootstrap Brier interval, conditional on sampled retrospective development only; not independent-flight or prospective uncertainty.'};
}

// Paired validation-only Brier difference on identical flight observations.
// Negative means candidate better; date clusters are the resampling unit.
export function pairedDayBlockBrierDifference(rows,{replicates=320}={}){
 if(!Array.isArray(rows)||!rows.length||!Number.isInteger(replicates)||
    replicates<100||replicates>2000)throw Error('Bounded matched development sample required');
 const days=new Map();let total=0,sum=0;
 for(const r of rows){
  const p=r?.candidateScore,q=r?.referenceScore,y=r?.label;
  if(!exactFlightDay(r?.flightDate)||
     (y!==0&&y!==1)||typeof p!=='number'||!Number.isFinite(p)||p<0||p>1||
     typeof q!=='number'||!Number.isFinite(q)||q<0||q>1)
   throw Error('Paired Brier requires observed identical development labels and bounded probabilities');
  const diff=(p-y)**2-(q-y)**2;
  const d=days.get(r.flightDate)||{n:0,diff:0};
  d.n++;d.diff+=diff;days.set(r.flightDate,d);
  total++;sum+=diff;
 }
 const blocks=[...days.entries()].sort(([a],[b])=>a.localeCompare(b)).map(([,v])=>v);
 const pointDifference=sum/total;
 if(blocks.length<7)return {status:'INSUFFICIENT_DATE_BLOCKS',dateBlocks:blocks.length,
  rows:total,pointDifference,interval95:null,noPromotion:true};
 const random=rng(20261219),estimates=[];
 for(let b=0;b<replicates;b++){
  let n=0,diff=0;
  for(let j=0;j<blocks.length;j++){
   const v=blocks[Math.floor(random()*blocks.length)];
   n+=v.n;diff+=v.diff;
  }
  estimates.push(diff/n);
 }
 estimates.sort((a,b)=>a-b);
 const low=estimates[Math.floor((replicates-1)*.025)];
 const high=estimates[Math.floor((replicates-1)*.975)];
 return {status:'DESCRIPTIVE_PAIRED_DEVELOPMENT_ONLY',dateBlocks:blocks.length,
  rows:total,replicates,pointDifference,interval95:[low,high],
  candidateAdvantageObserved:pointDifference<0,
  intervalExcludesZero:high<0||low>0,
  method:'Fixed-seed flight/service-date clustered paired Brier difference; within-date row weighting',
  caveat:'Retrospective development only; not an independent future test or T-minus acceptance',
  noPromotion:true};
}

export function breakdown(rows){
 const data={rows:rows.length,cancelledConfirmed:0,delay15Confirmed:0,bothReported:0,
  unknownCancellation:0,unknownDelay15:0};
 for(const r of rows){
  if(r.cancelled===1)data.cancelledConfirmed++;
  if(r.delay15===1)data.delay15Confirmed++;
  if(r.cancelled===1&&r.delay15===1)data.bothReported++;
  if(r.cancelled===null)data.unknownCancellation++;
  if(r.delay15===null)data.unknownDelay15++;
 }
 return data;
}
export function validationAudit(rows,weights,trainRows){
 if(!Array.isArray(rows)||!rows.length||!Array.isArray(trainRows)||!trainRows.length)
  throw new Error('Empty evaluation partition');
 for(const row of rows)requireObservedRow(row,'Validation');
 for(const row of trainRows)requireObservedRow(row,'Training');
 const latestTraining=trainRows.reduce((last,r)=>r.flightDate>last?r.flightDate:last,'');
 const earliestValidation=rows.reduce((first,r)=>r.flightDate<first?r.flightDate:first,'9999-99-99');
 if(latestTraining>=earliestValidation)
  throw Error('Chronological train/validation overlap: training date must strictly precede every validation service day');
 return {
  calibration:calibrationAudit(rows,weights),
  thresholdTradeoffs:thresholdAudit(rows,weights),
  subgroup:{
   carriers:subgroupAudit(rows,weights,{tokenPrefix:'carrier:'}),
   origins:subgroupAudit(rows,weights,{tokenPrefix:'origin:'}),
   destinations:subgroupAudit(rows,weights,{tokenPrefix:'dest:'}),
   routes:subgroupAudit(rows,weights,{tokenPrefix:'route:',minRows:100})
  },
  calendarMonth:monthlyAudit(rows,weights),
  dayBlockBrier:dayBlockBrierInterval(rows,weights),
  labelBreakdown:{training:breakdown(trainRows),validation:breakdown(rows)},
  populationShift:{trainPrevalence:trainRows.reduce((s,r)=>s+r.label,0)/trainRows.length,
   validationPrevalence:rows.reduce((s,r)=>s+r.label,0)/rows.length},
  customerReady:false,
  reason:'BTS retrospective static fields are not prediction-time snapshots; score is not calibrated or validated for prospective customer outcomes.'
 };
}
