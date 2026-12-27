#!/usr/bin/env node
// Actual saved V3.1 inference on preserved historical parity inputs, NOT accuracy.
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {dirname,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {loadModel,score,officialShadowBinding} from '../server/live/scoring.mjs';
import {scoreCombined} from '../server/ml/combined/combined-model.mjs';
import {levelOf} from '../server/live/alerts.mjs';
const heads=['cancel','material','dot'],horizons=[24,6,2];
const plans=['z_o_plan','z_d_plan','z_in_o_plan'];
const need=(b,m)=>{if(!b)throw Error('V31_SENSITIVITY_REFUSED: '+m)};
const sum=a=>a.reduce((x,y)=>x+y,0);
const top=(a,k)=>new Set(a.map((r,i)=>({i,p:r[k]})).sort((a,b)=>b.p-a.p||a.i-b.i).slice(0,Math.ceil(a.length*.1)).map(r=>r.i));
function compare(a,b){
 const byHead={};
 for(const k of heads){
  const d=a.map((r,i)=>b[i][k]-r[k]),abs=d.map(Math.abs),x=top(a,k),y=top(b,k);
  byHead[k]={meanSigned:sum(d)/d.length,meanAbsolute:sum(abs)/d.length,maxAbsolute:Math.max(...abs),
   changedRows:abs.filter(v=>v>1e-12).length,changesAtLeast05:abs.filter(v=>v>=.05).length,
   rawTopDecileSlots:x.size,rawTopDecileReplacements:x.size-[...x].filter(i=>y.has(i)).length};
 }
 const levelCounts=a=>Object.fromEntries(['act','watch','normal','unscored'].map(k=>[k,a.filter(s=>levelOf(s)===k).length]));
 return {byHead,originalLevels:levelCounts(a),scenarioLevels:levelCounts(b),
  levelChanges:a.filter((s,i)=>levelOf(s)!==levelOf(b[i])).length,
  scenarioNestedViolations:b.filter(s=>s.cancel>s.material+1e-10||s.cancel>s.dot+1e-10).length};
}
export function auditShadowSensitivity(){
 const bundle=loadModel(),binding=officialShadowBinding(bundle);
 const bytes=readFileSync(new URL('../models/combined/v3/parity.json.gz',import.meta.url));
 const fixtures=JSON.parse(gunzipSync(bytes).toString('utf8'));
 need(fixtures.length===9,'nine archived groups');
 const byHorizon=[];
 for(const h of horizons){
  const gs=fixtures.filter(f=>f.hours===h&&f.head==='material');
  need(gs.length===1&&gs[0].rows.length>=30,'predetermined input group');
  const rows=gs[0].rows,original=[],plan=[],combined=[],noInbound=[];
  let finitePlanValues=0,rowsWithPlan=0,rowsWithPredecessorOrigin=0;
  const before=JSON.stringify(rows);
  for(const {input} of rows){
   const count=plans.filter(k=>Number.isFinite(input.extra[k])).length;
   finitePlanValues+=count;rowsWithPlan+=Number(count>0);
   rowsWithPredecessorOrigin+=Number(Object.keys(input.extra).some(k=>k.startsWith('z_in_o_')&&Number.isFinite(input.extra[k])));
   const mask=prefix=>({...input,extra:Object.fromEntries(Object.entries(input.extra).map(([k,v])=>[k,k.startsWith(prefix)?null:v]))});
   const a=scoreCombined(bundle,input,h),b=score(bundle,input,h),c=score(bundle,mask('z_in_o_'),h),d=score(bundle,mask('z_in_'),h);
   for(const s of [a,b,c,d])need(s.horizonHours===h&&heads.every(k=>Number.isFinite(s[k])&&s[k]>=0&&s[k]<=1),'finite horizon');
   for(const s of [b,c,d])need(s.modelVersion===binding.policy&&plans.every(k=>s.qualifiedInput.extra[k]===null),'runtime plan quarantine');
   const direct=scoreCombined(bundle,b.qualifiedInput,h);need(heads.every(k=>b[k]===direct[k]),'exact sanitized score');
   original.push(a);plan.push(b);combined.push(c);noInbound.push(d);
  }
  need(JSON.stringify(rows)===before,'original rows unchanged');
  const incremental=compare(plan,combined);
  if(h===24)need(heads.every(k=>incremental.byHead[k].maxAbsolute===0),'T24 no predecessor dependence');
  byHorizon.push({horizonHours:h,archivedRows:rows.length,finitePlanValues,rowsWithPlan,rowsWithPredecessorOrigin,
   planEffect:compare(original,plan),jointMissingEffect:compare(original,combined),allNewInboundMissingEffect:compare(original,noInbound),incremental});
 }
 return {schema:'travnr-v31-shadow-sensitivity-v1',binding,archiveSha256:createHash('sha256').update(bytes).digest('hex'),
  archivedFlightHorizonRows:sum(byHorizon.map(h=>h.archivedRows)),byHorizon,actualRefits:0,independentOutcomeLabels:0,
  rankChangesAreNotCatches:true,originalSourceReceiptsVerified:false,prospectiveAccuracyMeasured:false,customerReady:false};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
 const [, ,flag,out]=process.argv;need(flag==='--out'&&out,'--out path');
 const r=auditShadowSensitivity();mkdirSync(dirname(resolve(out)),{recursive:true});writeFileSync(out,JSON.stringify(r,null,2)+'\n');
 console.log('V31_SAVED_WEIGHT_SENSITIVITY',JSON.stringify(r));
}
