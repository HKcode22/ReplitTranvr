const $=id=>document.getElementById(id);
const pct=v=>v==null?'—':(100*v).toFixed(1)+'%';
const num=v=>v==null?'—':Number(v).toLocaleString('en-US');
const fixed=v=>v==null?'—':Number(v).toFixed(4);
function cell(row,value){const td=document.createElement('td');td.textContent=String(value??'—');row.append(td);}
// Fixed synthetic development-date preset, not an observed flight or live forecast.
const date='2026-05-15';
const samples={stl:['AA','STL','BOS','0615','1031','DL'],atl:['DL','ATL','LGA','1845','762','AA'],sfo:['UA','SFO','LAX','1200','337','AA']};
function clearResult(){
 $('score').textContent='—';$('band').textContent='Analyze the current inputs.';$('meter').hidden=true;
 $('coverage').textContent='';$('explanation').hidden=true;$('comparison').hidden=true;
 $('ticket').textContent='UNVERIFIED';$('action').textContent='Review only. No automatic action.';
}
function preset(k){const v=samples[k];$('date').value=date;['carrier','origin','dest','time','distance','alternative'].forEach((id,i)=>$(id).value=v[i]);$('alternate-time').value='';clearResult();}
$('form').addEventListener('input',clearResult);
document.querySelectorAll('[data-preset]').forEach(b=>b.addEventListener('click',()=>preset(b.dataset.preset)));
preset('stl');
async function metadata(){
 try{
  const res=await fetch('/api/model-info');if(!res.ok)throw Error('Could not read model metadata');
  const m=await res.json();$('verified').textContent=m.verified?'Verified historical artifact':'Artifact metrics not verified';
  $('token-field').hidden=!m.requiresToken;
  $('metrics').replaceChildren();
  const v=m.validation||{};
  for(const [label,value] of [['Source months',num(m.sourceMonths)],['Rows processed',num(m.rawRows)],['Training rows',num(m.counts?.train)],['Validation AUC',fixed(v.auc)],['Brier loss',fixed(v.brier)],['Baseline Brier',fixed(v.baselineBrier)]]){
   const d=document.createElement('div');d.className='metric';const b=document.createElement('strong');b.textContent=value;const l=document.createElement('small');l.textContent=label;d.append(b,l);$('metrics').append(d);
  }
  $('provenance').textContent=m.verified?'GitHub run '+m.runId+' · '+m.algorithm+' · '+m.dimensions+' weights · validation '+m.boundaries.validationStart+' to '+m.boundaries.validationEnd+' · historical holdout sealed.':'No registry-matched metrics available. Research weights only.';
  $('thresholds').replaceChildren();
  for(const t of m.thresholds||[]){const row=document.createElement('tr');[pct(t.threshold),pct(t.precision),pct(t.recall),num(t.fp),num(t.fn)].forEach(x=>cell(row,x));$('thresholds').append(row);}
 }catch(e){$('verified').textContent='Metadata unavailable';$('metrics').textContent=e.message;}
}
$('form').addEventListener('submit',async event=>{
 event.preventDefault();$('submit').disabled=true;$('score').textContent='…';$('band').textContent='Scoring…';$('meter').hidden=true;$('explanation').hidden=true;
 $('coverage').textContent='';$('action').textContent='Review only. No automatic action.';$('comparison').hidden=true;
 const controls=[...$('form').querySelectorAll('input'),...document.querySelectorAll('[data-preset]')];controls.forEach(x=>x.disabled=true);
 const body={FlightDate:$('date').value,Reporting_Airline:$('carrier').value.trim().toUpperCase(),Origin:$('origin').value.trim().toUpperCase(),Dest:$('dest').value.trim().toUpperCase(),CRSDepTime:$('time').value.trim(),Distance:$('distance').value,proposedCarrier:$('alternative').value.trim().toUpperCase()||undefined};
 try{
  const res=await fetch('/score',{method:'POST',headers:{'content-type':'application/json',...($('secret').value?{authorization:'Bearer '+$('secret').value}:{})},body:JSON.stringify(body)});
  const d=await res.json();if(!res.ok)throw Error(d.error||'Unable to score');
  $('score').textContent=d.riskProbability===null?'No estimate':pct(d.riskProbability);
  $('band').textContent=d.riskBand.replaceAll('_',' ')+' · historical only';
  if(d.riskProbability!==null){$('meter').hidden=false;$('meter').value=d.riskProbability*100;}
  $('coverage').textContent=d.applicability.status==='LEGACY_MODEL_SUPPORT_NOT_RECORDED'?'Coverage was not recorded for this older model. Treat the estimate as illustrative.':d.applicability.status==='INSUFFICIENT_TRAINING_SUPPORT'?'Insufficient training coverage: '+d.applicability.unsupported.map(x=>x.dimension).join(', '):'Training support recorded; this is still not prospective validation.';
  $('policy').textContent='CHECK REQUIRED';$('waiver').textContent='UNKNOWN';
  $('ticket').textContent=d.policy.crossAirline==='SAME_CARRIER'?'VERIFY CHANGE COST':'SEPARATE TICKET REVIEW';
  $('action').textContent=d.researchReviewCandidate?'Exploratory higher-risk scenario. An advisor would need independently verified live evidence, ticket rules, available fares and policy before acting. No actual alert issued.':'Exploratory scenario only. A lower score does not establish that the flight will operate on time. No actual alert issued.';
  $('intercept').textContent='Intercept: '+fixed(d.explanation.intercept);
  $('terms').replaceChildren();for(const t of d.explanation.terms){const r=document.createElement('tr');[t.token,t.weightIndex,fixed(t.logOddsWeight)].forEach(x=>cell(r,x));$('terms').append(r);}
  $('explanation').hidden=d.riskProbability===null;
  const alternativeTime=$('alternate-time').value.trim()||body.CRSDepTime;
  if(body.proposedCarrier||$('alternate-time').value.trim()){
   $('comparison').hidden=false;
   $('original-estimate').textContent=d.riskProbability===null?'No estimate':pct(d.riskProbability);
   $('original-context').textContent=body.Reporting_Airline+' · '+body.CRSDepTime;
   const alt={...body,Reporting_Airline:body.proposedCarrier||body.Reporting_Airline,CRSDepTime:alternativeTime,proposedCarrier:undefined};
   $('alternate-context').textContent=alt.Reporting_Airline+' · '+alt.CRSDepTime+' · same date and route';
   $('alternate-estimate').textContent='Scoring…';$('comparison-note').textContent='';
   try{
    const response=await fetch('/score',{method:'POST',headers:{'content-type':'application/json',...($('secret').value?{authorization:'Bearer '+$('secret').value}:{})},body:JSON.stringify(alt)});
    const other=await response.json();if(!response.ok)throw Error(other.error||'Alternate scoring failed');
    $('alternate-estimate').textContent=other.riskProbability===null?'No estimate':pct(other.riskProbability);
    $('comparison-note').textContent=(d.riskProbability===null||other.riskProbability===null)?'Comparison unavailable because training coverage is insufficient.':'Difference in historical scores: '+((other.riskProbability-d.riskProbability)*100).toFixed(1)+' percentage points (alternate minus original). No live flight, fare or eligibility verified.';
   }catch(err){$('alternate-estimate').textContent='Unavailable';$('comparison-note').textContent=err.message;}
  }
 }catch(e){$('score').textContent='Unable to score';$('band').textContent=e.message;$('ticket').textContent='UNVERIFIED';}
 finally{$('submit').disabled=false;controls.forEach(x=>x.disabled=false);}
});
metadata();

async function decisionLab(){
 try{
  const res=await fetch('/api/decision-lab');if(!res.ok)throw Error('Decision example unavailable');
  const d=await res.json();
  $('risk-queue').textContent=d.riskOnly.join(' → ')||'None';$('decision-queue').textContent=d.reviewQueue.join(' → ')||'None';
  $('decision-rows').replaceChildren();
  for(const c of d.cases){const tr=document.createElement('tr');[c.id,c.description,pct(c.probability),c.impact,c.windowMinutes,c.estimatedReviewValue===null?'Unknown':c.estimatedReviewValue.toFixed(1),c.nextStep.replaceAll('_',' '),c.nextCheck].forEach(x=>cell(tr,x));$('decision-rows').append(tr);}
  $('decision-assumptions').textContent=d.assumptions+' No action is authorized.';
 }catch(e){$('decision-assumptions').textContent=e.message;}
}
decisionLab();
