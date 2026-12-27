// Public research aggregate only; no raw flight rows or personal data.
import {readFileSync} from 'node:fs';
const path=new URL('./matched-research-scorecard.json',import.meta.url);
const exact=(x,keys)=>x&&typeof x==='object'&&!Array.isArray(x)&&
 Object.keys(x).length===keys.length&&keys.every(k=>Object.hasOwn(x,k));
const integer=(v,min=0)=>Number.isSafeInteger(v)&&v>=min;
const p=v=>typeof v==='number'&&Number.isFinite(v)&&v>=0&&v<=1;
const text=(v,n=180)=>typeof v==='string'&&v.length>0&&v.length<=n;
const flags=['customerReady','independentHoldoutEvaluated','liveForecast','modelPromotionAllowed'];
const decisions=new Set(['NO_PROMOTION_CAPTURE_DECREASED','PRESERVE_RESEARCH_CHALLENGER','PRESERVE_BASELINE_RESEARCH_CHALLENGER','SOURCE_CORRECTION_REQUIRED_NO_PROMOTION']);
const studyKeys=['id','title','source','runId','jobId','artifactId','codeSha','readback','modelFits','train','calibration','development','days','reviewSlots','unknownOutcomes','trainMonths','calibrationMonths','developmentMonths','targets'];
const variantKeys=['label','features','brier','auc','ap','ece','captures'];
function monthList(v){return Array.isArray(v)&&v.length>0&&v.every(x=>typeof x==='string'&&/^\d{4}-(0[1-9]|1[0-2])$/.test(x))&&new Set(v).size===v.length}
function variant(v,s,events){
 if(!exact(v,variantKeys)||!text(v.label)||!integer(v.features,1)||
  !['brier','auc','ap','ece'].every(k=>p(v[k]))||!integer(v.captures)||
  v.captures>Math.min(s.reviewSlots,events))throw Error('Invalid aggregate model variant');
 return {...v,precisionAtReviewBudget:v.captures/s.reviewSlots,recallOfKnownEvents:v.captures/events,
  knownFalseReviews:s.reviewSlots-v.captures,missedKnownEvents:events-v.captures};
}
export function validateMatchedResearchScorecard(x){
 if(!exact(x,['schema','updatedUtc','studies',...flags])||x.schema!=='travnr-matched-research-scorecard-v1'||
  typeof x.updatedUtc!=='string'||!Number.isFinite(Date.parse(x.updatedUtc))||
  flags.some(k=>x[k]!==false)||!Array.isArray(x.studies)||x.studies.length<1||x.studies.length>20)
  throw Error('Invalid research evidence scope');
 const seen=new Set(),studies=x.studies.map(s=>{
  if(!exact(s,studyKeys)||!text(s.id,80)||!/^[a-z0-9-]+$/.test(s.id)||seen.has(s.id)||
   !text(s.title)||!text(s.source)||!['runId','jobId','artifactId','modelFits','train','calibration','development','days','reviewSlots'].every(k=>integer(s[k],1))||
   s.days>s.development||s.reviewSlots>s.development||s.unknownOutcomes!==0||
   !/^[0-9a-f]{40}$/.test(s.codeSha)||
   !['SUCCESSFUL_JOB_LOG_VERIFIED_ARTIFACT_ID_REPORTED','PREVIOUS_DOCUMENTED_ARTIFACT_READBACK_ROUNDED_METRICS'].includes(s.readback)||
   !['trainMonths','calibrationMonths','developmentMonths'].every(k=>monthList(s[k]))||
   [...s.trainMonths,...s.calibrationMonths,...s.developmentMonths].some(m=>m==='2024-04'||m>='2026-07')||
   s.trainMonths.some(m=>m>=s.calibrationMonths.slice().sort()[0])||
   s.calibrationMonths.some(m=>m>=s.developmentMonths.slice().sort()[0])||
   !exact(s.targets,['cancellation','material_60']))throw Error('Invalid matched study');
  seen.add(s.id);
  const targets={};
  for(const k of ['cancellation','material_60']){
   const t=s.targets[k];
   if(!exact(t,['events','baseline','challenger','decision'])||!integer(t.events,1)||
    t.events>s.development||!decisions.has(t.decision))throw Error('Invalid target denominator');
   const b=variant(t.baseline,s,t.events),c=variant(t.challenger,s,t.events);
   targets[k]={events:t.events,baseline:b,challenger:c,decision:t.decision,
    delta:{brier:c.brier-b.brier,auc:c.auc-b.auc,captures:c.captures-b.captures},
    customerReady:false,modelPromotionAllowed:false};
  }
  if(targets.material_60.events<targets.cancellation.events)throw Error('Inconsistent nested outcomes');
  return {...s,targets,cohortScope:'EXPOSED_RETROSPECTIVE_DEVELOPMENT',customerReady:false,
   modelPromotionAllowed:false};
 });
 return {...x,studies};
}
export function loadMatchedResearchScorecard(){return validateMatchedResearchScorecard(JSON.parse(readFileSync(path,'utf8')))}
const esc=v=>String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const count=n=>n.toLocaleString('en-US');
const dec=n=>n.toFixed(6);
const pct=n=>(100*n).toFixed(2)+'%';
const sign=n=>n>0?'+'+n:String(n);
const decisionLabel={NO_PROMOTION_CAPTURE_DECREASED:'Keep baseline; capture decreased',PRESERVE_RESEARCH_CHALLENGER:'Preserve research challenger; not deployed',PRESERVE_BASELINE_RESEARCH_CHALLENGER:'Preserve baseline research candidate; mixed results',SOURCE_CORRECTION_REQUIRED_NO_PROMOTION:'Source integrity correction required; corrected candidate research only'};
const targetLabel={cancellation:'Cancellation',material_60:'Cancellation or departure delay ≥60 min'};
export function renderMatchedResearchScorecard(data=loadMatchedResearchScorecard()){
 // The loader validates strictly; only fixed allowlisted aggregate fields are rendered.
 return data.studies.map(s=>{
  const rows=Object.entries(s.targets).map(([k,t])=>{
   const row=(v,kind)=>'<tr><th scope="row">'+esc(kind+' · '+v.label)+'</th><td>'+count(v.features)+'</td><td>'+dec(v.brier)+'</td><td>'+dec(v.auc)+'</td><td>'+dec(v.ap)+'</td><td>'+dec(v.ece)+'</td><td>'+count(v.captures)+' / '+count(t.events)+'</td><td>'+pct(v.precisionAtReviewBudget)+'</td><td>'+pct(v.recallOfKnownEvents)+'</td></tr>';
   return '<h3>'+esc(targetLabel[k])+'</h3><div class="table-scroll matched-research-table" tabindex="0" role="region" aria-label="'+esc(targetLabel[k]+' matched model comparison')+'"><table><thead><tr><th>Model</th><th>Fields</th><th>Brier ↓</th><th>AUC ↑</th><th>AP ↑</th><th>ECE ↓</th><th>Events caught</th><th>Precision</th><th>Recall</th></tr></thead><tbody>'+row(t.baseline,'Baseline')+row(t.challenger,'Challenger')+'</tbody></table></div><p class="muted">Same '+count(s.reviewSlots)+' daily-budgeted review positions. Change: '+sign(t.delta.captures)+' events; Brier difference '+(t.delta.brier>=0?'+':'')+dec(t.delta.brier)+'. '+esc(decisionLabel[t.decision])+'.</p>';
  }).join('');
  return '<article class="panel matched-study"><h2>'+esc(s.title)+'</h2><p class="muted">'+esc(s.source)+' · '+count(s.modelFits)+' actual fits · '+count(s.train)+' fit rows per model · '+count(s.calibration)+' calibration rows · '+count(s.development)+' exposed comparison flights · '+count(s.days)+' days.</p>'+rows+'<p class="muted">Train: '+esc(s.trainMonths.join(', '))+'; calibration: '+esc(s.calibrationMonths.join(', '))+'; comparison: '+esc(s.developmentMonths.join(', '))+'. <a href="https://github.com/HKcode22/ReplitTranvr/actions/runs/'+s.runId+'/job/'+s.jobId+'">Training job</a> · <a href="https://github.com/HKcode22/ReplitTranvr/actions/runs/'+s.runId+'/artifacts/'+s.artifactId+'">Aggregate artifact</a>. '+(s.readback.startsWith('SUCCESSFUL')?'Successful CI log readback; artifact identifier reported, ZIP not independently downloaded here.':'Prior documented artifact readback; stored rounded metrics.')+'</p></article>';
 }).join('');
}
