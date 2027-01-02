// Missing labels (analysis plan section 6): say who is left out, how much that
// could matter, and weight the labelled rows to stand for the rest. A missing
// label is never filled in. Sealed test rows are not read.

const usable=r=>r.horizon==="T-6h"&&r.split!=="test";
const known=r=>r.label===0||r.label===1;
const value=(r,n)=>r.features?.[n]??r.extended?.[n]??null;
const MAX_LEVELS=30,CLIP=Object.freeze([0.1,10]);

/** Numeric columns and category levels, learned from training rows only. */
function design(train,names){
 const columns=[];
 for(const n of names){
  const seen=train.map(r=>value(r,n)).filter(v=>v!==null);
  if(!seen.length)continue;
  if(seen.length<train.length)columns.push({name:n,of:r=>value(r,n)===null?1:0});
  if(seen.every(v=>typeof v==="number")){
   const mean=seen.reduce((a,b)=>a+b,0)/seen.length,sd=Math.sqrt(seen.reduce((a,b)=>a+(b-mean)**2,0)/seen.length);
   if(sd>0)columns.push({name:n,of:r=>typeof value(r,n)==="number"?(value(r,n)-mean)/sd:0});
  }else{
   const levels=[...new Set(seen.map(String))].sort().slice(0,MAX_LEVELS);
   if(levels.length>1)for(const level of levels)columns.push({name:n,of:r=>String(value(r,n))===level?1:0});
  }
 }
 return columns;
}

const sigmoid=z=>1/(1+Math.exp(-z));
/** Ridge logistic regression by gradient descent; small data, no library. */
function fit(x,y,{steps=600,rate=0.2,ridge=0.01}={}){
 const k=x[0].length,w=new Array(k).fill(0);
 const base=Math.min(1-1e-6,Math.max(1e-6,y.reduce((a,b)=>a+b,0)/y.length));
 let b=Math.log(base/(1-base));
 for(let s=0;s<steps;s++){
  const g=new Array(k).fill(0);let gb=0;
  for(let i=0;i<x.length;i++){
   const e=sigmoid(x[i].reduce((a,v,j)=>a+v*w[j],b))-y[i];
   gb+=e;for(let j=0;j<k;j++)g[j]+=e*x[i][j];
  }
  b-=rate*gb/x.length;for(let j=0;j<k;j++)w[j]-=rate*(g[j]/x.length+ridge*w[j]);
 }
 return row=>sigmoid(row.reduce((a,v,j)=>a+v*w[j],b));
}

/** How far labelled and unlabelled training rows differ on each input, largest first. */
function differences(train,columns){
 const by=new Map();
 const yes=train.filter(known),no=train.filter(r=>!known(r));
 if(!yes.length||!no.length)return [];
 for(const c of columns){
  const mean=rows=>rows.reduce((a,r)=>a+c.of(r),0)/rows.length;
  const all=mean(train),sd=Math.sqrt(train.reduce((a,r)=>a+(c.of(r)-all)**2,0)/train.length);
  const d=sd>0?Math.abs(mean(yes)-mean(no))/sd:0;
  by.set(c.name,Math.max(d,by.get(c.name)??0));
 }
 return [...by].map(([input,d])=>({input,standardisedDifference:Math.round(d*1000)/1000}))
  .sort((a,b)=>b.standardisedDifference-a.standardisedDifference||(a.input<b.input?-1:1));
}

/** Report plus a weight for each labelled training or validation row. */
export function missingLabelReport(rows){
 const scope=rows.filter(usable),train=scope.filter(r=>r.split==="train"),weights=new Map();
 const bounds=Object.fromEntries(["train","validation"].map(split=>{
  const all=scope.filter(r=>r.split===split),lab=all.filter(known),ones=lab.reduce((a,r)=>a+r.label,0),n=all.length;
  return [split,{records:n,labelled:lab.length,positives:ones,
   rateAmongLabelled:lab.length?ones/lab.length:null,
   // The truth for all records lies between these, whatever was missing.
   lowestPossibleRate:n?ones/n:null,highestPossibleRate:n?(ones+n-lab.length)/n:null}];
 }));
 const labelled=train.filter(known).length;
 const names=[...new Set(scope.flatMap(r=>[...Object.keys(r.features??{}),...Object.keys(r.extended??{})]))].sort();
 const columns=design(train,names);
 let weighting="NOT_NEEDED_OR_NOT_POSSIBLE",effectiveSampleSize=null;
 // Both kinds are needed to learn which rows tend to get a label.
 if(columns.length&&labelled>=20&&train.length-labelled>=20){
  const vector=r=>columns.map(c=>c.of(r));
  const predict=fit(train.map(vector),train.map(r=>known(r)?1:0));
  const share=labelled/train.length;
  for(const r of scope.filter(known))
   weights.set(r.releaseRowId,Math.min(CLIP[1],Math.max(CLIP[0],share/predict(vector(r)))));
  const w=train.filter(known).map(r=>weights.get(r.releaseRowId));
  effectiveSampleSize=Math.round(w.reduce((a,b)=>a+b,0)**2/w.reduce((a,b)=>a+b*b,0));
  weighting="INVERSE_PROBABILITY_STABILISED_CLIPPED";
 }
 const largest=differences(train,columns);
 return {weights,report:{bounds,labelGaps:labelGapReasons(rows),weighting,effectiveSampleSize,
  // Above 0.1 is the usual sign that the groups differ.
  inputsThatDiffer:largest.filter(x=>x.standardisedDifference>0.1).slice(0,15)}};
}

/**
 * Why each row has no label, by horizon and split. Only reasons the row itself
 * can show are named; a 6-hour row with no label stays one group, because
 * "outcome not bought", "window elapsed" and "not yet due" need the outcome
 * tables (checklist item 211). Sealed test rows are counted, never read.
 */
export function labelGapReasons(rows){
 const out={};
 for(const r of rows){
  const reason=r.excluded?"INVALID_EVIDENCE"
   :r.split==="test"?"SEALED_TEST_NOT_READ"
   :r.horizon!=="T-6h"?"DESIGN_HORIZON_NOT_LABELLED"
   :known(r)?"LABELLED":"NO_OUTCOME_STORED_CAUSE_NEEDS_OUTCOME_TABLES";
  const key=`${r.horizon}|${r.split}|${reason}`;
  out[key]=(out[key]??0)+1;
 }
 return Object.fromEntries(Object.entries(out).sort(([a],[b])=>a<b?-1:1));
}
