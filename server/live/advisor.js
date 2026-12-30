// Advisor alert screen. Reads /api/alerts; the rules check posts to /api/rules-check (same page only).
const $=id=>document.getElementById(id);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const when=ms=>new Date(ms).toLocaleString([], {weekday:'short',month:'short',day:'numeric',hour:'numeric',minute:'2-digit'});
const LABEL={act:'Act now',watch:'Watch',normal:'Normal',unscored:'Not scored'};
let alerts=[],current=null,reviewed=null,context=null,selectedSegments=[],reviewEpoch=0,loadEpoch=0,boardEpoch=0,contextEpoch=0;
const TICKET={validatingCarrier:'',ticketStock:null,issueDate:'',fareBrand:'',cabin:'',ticketType:'unknown',totalPaidUsd:null,merchantOfRecord:'unknown'};
const OPTIONS=[];
const OPT_FIELDS=['carrier','flight','date','origin','dest','dep','arr','price','seats'];
const TICKET_FIELDS=['carrier','stock','date','cabin','type','merchant','brand','price'];

const reviewable=a=>Boolean(a?.rulesCheck&&['act','watch'].includes(a.level)&&
  typeof a.rulesCheck.scheduleBinding==='string'&&/^[a-f0-9]{64}$/.test(a.rulesCheck.scheduleBinding)&&Number.isSafeInteger(a.scoredAt)&&typeof a.reviewRevision==='string'&&/^[a-f0-9]{64}$/.test(a.reviewRevision));
const uniqueAlert=id=>{
  const matches=alerts.filter(a=>a?.id===id);
  return matches.length===1?matches[0]:null;
};
// A refreshed alert can correct risk, evidence or suggested actions while
// keeping its original scoring timestamp. Do not preserve a draft, context,
// board request or completed review across such a correction. These objects
// are JSON from the private alert endpoint; different key order conservatively
// requires reopening. The server revision is a display digest, not authorization.
const sameReview=(a,b)=>{
  if(!reviewable(a)||!reviewable(b)||a.id!==b.id||a.scoredAt!==b.scoredAt||
    a.rulesCheck.scheduleBinding!==b.rulesCheck.scheduleBinding)return false;
  try{return JSON.stringify(a)===JSON.stringify(b);}catch{return false;}
};
function clearReview(){
  reviewEpoch++;boardEpoch++;contextEpoch++;$('fill-board').disabled=false;$('load-context').disabled=false;current=null;reviewed=null;context=null;selectedSegments=[];$('check').hidden=true;$('ticket').value='';$('options').value='';$('client').value='';
  for(const k of OPT_FIELDS)$('opt-'+k).value='';$('option-message').textContent='';
  for(const k of TICKET_FIELDS)$('ticket-'+k).value=['type','merchant'].includes(k)?'unknown':'';
  $('ticket-message').textContent='';$('ticket-segments').innerHTML='';$('scope-message').textContent='';
  $('check-flight').textContent='';$('result').textContent='';$('run').disabled=false;
}
function invalidateReview(){reviewEpoch++;reviewed=null;$('result').textContent='';$('run').disabled=false;renderAlerts();}
function applyTicket(){
 if(!reviewable(current))return;
 const read=k=>$('ticket-'+k).value.trim(),carrier=read('carrier').toUpperCase(),stock=read('stock'),date=read('date'),
  cabin=read('cabin'),type=read('type'),merchant=read('merchant'),brand=read('brand'),price=read('price');
 const d=Date.parse(date+'T00:00:00Z');
 if(!/^[A-Z0-9]{2}$/.test(carrier)||(stock&&!/^\d{3}$/.test(stock))||!Number.isFinite(d)||new Date(d).toISOString().slice(0,10)!==date||
 !['economy','premium_economy','business','first'].includes(cabin)||!['unknown','published','corporate_negotiated','award','group','companion'].includes(type)||
 !['unknown','agency','airline'].includes(merchant)||brand.length>40||/[@\d]{6,}/.test(brand)||(price!==''&&(!Number.isFinite(Number(price))||Number(price)<0||Number(price)>=100000))){
  $('ticket-message').textContent='Enter valid carrier, issue date, recorded cabin and optional ticket facts. Never enter a full ticket number.';return;
 }
 $('ticket').value=JSON.stringify({validatingCarrier:carrier,ticketStock:stock||null,issueDate:date,cabin,ticketType:type,merchantOfRecord:merchant,fareBrand:brand||null,totalPaidUsd:price===''?null:Number(price)},null,1);
 invalidateReview();$('ticket-message').textContent='Ticket facts entered; verify them in your GDS.';
}
function snapshotMatches(s,a){return s?.alertId===a.id&&s.scoredAt===a.scoredAt&&s.scheduleBinding===a.rulesCheck.scheduleBinding&&s.reviewRevision===a.reviewRevision;}
function setTicketSegment(index,checked){
 if(!context||!context.segments.some(s=>s.index===index)||index===context.affectedFlight)return;
 selectedSegments=checked?[...new Set([...selectedSegments,index])].sort((a,b)=>a-b):selectedSegments.filter(i=>i!==index);
 invalidateReview();$('scope-message').textContent='Ticket scope changed; run the rules check again.';
}
async function loadContext(){
 if(!reviewable(current)||$('load-context').disabled)return;
 invalidateReview();const selected=current,request=++contextEpoch;$('load-context').disabled=true;
 context=null;selectedSegments=[];$('ticket-segments').innerHTML='';
 $('scope-message').textContent='Loading current schedule…';
 try{
  const r=await fetch('/api/review-context',{method:'POST',headers:{'Content-Type':'application/json','X-Travnr-Local':'1'},
   body:JSON.stringify({alertId:selected.id,expectedScheduleBinding:selected.rulesCheck.scheduleBinding,expectedScoredAt:selected.scoredAt,expectedReviewRevision:selected.reviewRevision})});
  const j=await r.json();if(request!==contextEpoch||!sameReview(selected,current))return;
  if(r.status===409||r.status===404){clearReview();renderAlerts();$('review-notice').textContent='Alert or itinerary changed. Refresh and reopen the current flight.';return;}
  if(!r.ok||!snapshotMatches(j.reviewSnapshot,selected)||j.ticketMembershipVerified!==false||j.bookingActionAuthorized!==false||
    !Array.isArray(j.segments)||j.segments.length<1||j.segments.length>12||!Number.isInteger(j.affectedFlight)||
    j.segments.some((s,i)=>s.index!==i)||!j.segments.some(s=>s.index===j.affectedFlight))throw Error('Unqualified itinerary');
  // A rules check submitted while the context was loading must not be
  // presented as a check of the newly loaded scope.
  invalidateReview();context=j;selectedSegments=[j.affectedFlight];
  const box=$('ticket-segments');
  box.innerHTML=j.segments.map(s=>'<label class="segment-check"><input type="checkbox" data-ticket-segment="'+s.index+'" '+(s.index===j.affectedFlight?'checked disabled':'')+'> '+esc(s.carrier)+esc(s.flightNumber)+' · '+esc(s.origin)+'–'+esc(s.dest)+' · '+esc(s.date)+' '+esc(s.departureLocal)+' local'+(s.index===j.affectedFlight?' (affected)':'')+'</label>').join('');
  for(const cb of box.querySelectorAll('[data-ticket-segment]'))cb.addEventListener('change',()=>setTicketSegment(Number(cb.dataset.ticketSegment),cb.checked));
  $('scope-message').textContent='Schedule only; select additional flights only after checking the same ticket.';
 }catch{if(request===contextEpoch&&sameReview(selected,current))$('scope-message').textContent='Itinerary unavailable or changed; only affected flight included.';}
 finally{if(request===contextEpoch)$('load-context').disabled=false;}
}
function addOption(){
 if(!reviewable(current))return;
 const read=k=>$('opt-'+k).value.trim(),carrier=read('carrier').toUpperCase(),flightNumber=read('flight'),date=read('date'),origin=read('origin').toUpperCase(),dest=read('dest').toUpperCase(),departureLocal=read('dep'),arrivalLocal=read('arr');
 const day=Date.parse(date+'T00:00:00Z'),clock=/^(?:[01]\d|2[0-3]):[0-5]\d$/;
 const price=read('price'),seats=read('seats');
 if(!/^[A-Z0-9]{2}$/.test(carrier)||!/^\d{1,4}$/.test(flightNumber)||Number(flightNumber)===0||!Number.isFinite(day)||new Date(day).toISOString().slice(0,10)!==date||! /^[A-Z]{3}$/.test(origin)||! /^[A-Z]{3}$/.test(dest)||origin===dest||!clock.test(departureLocal)||!clock.test(arrivalLocal)||
    (price!==''&&(!Number.isFinite(Number(price))||Number(price)<0||Number(price)>=100000))||(seats!==''&&(!Number.isSafeInteger(Number(seats))||Number(seats)<0))){$('option-message').textContent='Enter a valid complete flight and optional nonnegative quote/seat count.';return;}
 let opts;try{opts=JSON.parse($('options').value)}catch{$('option-message').textContent='Repair alternatives JSON first.';return;}
 if(!Array.isArray(opts)||opts.length>=10){$('option-message').textContent='Up to ten alternatives allowed.';return;}
 let n=1;while(opts.some(o=>o?.id==='OPTION-'+n))n++;
 opts.push({id:'OPTION-'+n,priceUsd:price===''?null:Number(price),seatsAvailable:seats===''?null:Number(seats),segments:[{carrier,flightNumber,date,origin,dest,departureLocal,arrivalLocal}]});
 $('options').value=JSON.stringify(opts,null,1);invalidateReview();$('option-message').textContent='Alternative added. Run the rules check to see its review.';
 for(const k of OPT_FIELDS)$('opt-'+k).value='';
}
// Native model feature coverage is not actual airline/weather source freshness.
function modelCoverageMarkup(a){
 const ev=a?.modelInputEvidence,heads=ev?.heads;
 if(ev?.kind!=='RETROSPECTIVE_MODEL_FEATURE_COMPLETENESS_ONLY'||
   ev.originalSourceClocksVerified!==false||ev.providerRightsVerified!==false||
   ev.prospectiveProbabilityValidated!==false||ev.bookingAuthority!==false||
   !heads||typeof heads!=='object')
  return '<p class="muted">Model input completeness unavailable; verify actual source receipts independently.</p>';
 const labels=[['cancel','Cancellation'],['material','Material60'],['dot','DOT 15+']];
 const pct=k=>Number.isInteger(heads[k]?.modelFeatureCoveragePct)&&
   heads[k].modelFeatureCoveragePct>=0&&heads[k].modelFeatureCoveragePct<=100
    ?heads[k].modelFeatureCoveragePct+'%':'unknown';
 const detail=labels.map(([key,label])=>label+' '+pct(key)).join(' · ');
 const gaps=Number.isSafeInteger(ev.distinctMissingInputIndicators)&&
   ev.distinctMissingInputIndicators>=0&&ev.distinctMissingInputIndicators<=1000
    ?' · '+ev.distinctMissingInputIndicators+' model input gap indicators':'';
 const allowed=new Set(['FAA advisories','FAA plans','Predecessor legs','Origin weather',
   'Destination weather','Historical flight inputs','Aircraft attributes',
   'Network/airline history','Schedule inputs','Airport-board inputs',
   'Origin NWS context','Destination NWS context','Inbound NWS context',
   'Model encoding','Prior historical outcomes','Aircraft model code']);
 const familyRows=ev.modelInputGapsAreNotProviderOutages===true&&
   ev.sourceFamilyOutageVerified===false&&Array.isArray(ev.modelGapFamilies)&&ev.modelGapFamilies.length<=5
   ?ev.modelGapFamilies.filter(r=>r&&allowed.has(r.family)&&
     Number.isSafeInteger(r.missingModelInputs)&&r.missingModelInputs>=1&&r.missingModelInputs<=1000):[];
 const familyHint=familyRows.length
   ?' · Missing model-input families (NOT verified provider outages): '+
      familyRows.map(r=>r.family+' '+r.missingModelInputs).join(', '):'';
 return '<p class="muted">Retrospective model feature completeness: '+esc(detail+gaps+familyHint)+
  '. This does not verify airline/weather source timing, provider rights or live prediction validity.</p>';
}
function optionMarkup(o){
 const segments=Array.isArray(o.segments)?o.segments:[];
 const quote=Number.isFinite(o.enteredPriceUsd)?'Advisor-entered quote: $'+o.enteredPriceUsd.toFixed(2):'Quote not entered';
 const seats=Number.isSafeInteger(o.enteredSeatCount)?'; advisor-entered seats: '+o.enteredSeatCount:'';
 const from=o.source==='DEPARTURES_BOARD_SCHEDULE_NOT_VERIFIED'?' <span class="muted">from the departures board, schedule only</span>':'';
 return `<div class="opt"><b>${esc(o.optionId)}</b>${from}<ul>${segments.map(s=>`<li>${esc(s.carrier)}${esc(s.flightNumber)} · ${esc(s.origin)}–${esc(s.dest)} · ${esc(s.date)} · ${esc(s.departureLocal)}–${esc(s.arrivalLocal)} local</li>`).join('')}</ul><p class="muted">${esc(quote+seats)}. Neither fare nor seats verified.</p><p>${esc(o.headline)}</p><ul>${(Array.isArray(o.checks)?o.checks:[]).slice(0,8).map(c=>`<li>${esc(c)}</li>`).join('')}</ul></div>`;
}
async function fillFromBoard(){
 if(!reviewable(current)||$('fill-board').disabled)return;
 const selected=current,request=++boardEpoch;
 let opts;try{opts=JSON.parse($('options').value)}catch{$('option-message').textContent='Repair alternatives JSON first.';return;}
 if(!Array.isArray(opts)){$('option-message').textContent='Repair alternatives JSON first.';return;}
 $('fill-board').disabled=true;$('option-message').textContent='Reading the saved departures board…';
 try{
  const q=new URLSearchParams({alertId:selected.id,scoredAt:String(selected.scoredAt),scheduleBinding:selected.rulesCheck.scheduleBinding,reviewRevision:selected.reviewRevision});
  const r=await fetch('/api/board-alternatives?'+q,{headers:{'X-Travnr-Local':'1'}});
  if(request!==boardEpoch||!sameReview(selected,current))return;
  if(r.status===409||r.status===404){clearReview();renderAlerts();$('review-notice').textContent='Alert changed or expired. Reopen the current flight.';return;}
  const j=await r.json();
  if(request!==boardEpoch||!sameReview(selected,current))return;
  if(!r.ok||!snapshotMatches(j,selected)||j.inventoryVerified!==false||j.bookingActionAuthorized!==false||!Array.isArray(j.options)||!Array.isArray(j.details))throw Error('bad board response');
  // The advisor can edit alternatives while the saved-board request is
  // pending. Merge into the CURRENT draft, never the pre-request snapshot.
  try{opts=JSON.parse($('options').value)}catch{$('option-message').textContent='Alternatives changed while reading the board. Repair the JSON and retry.';return;}
  if(!Array.isArray(opts)){$('option-message').textContent='Alternatives changed while reading the board. Repair the JSON and retry.';return;}
  // Flight number and service date are NOT a schedule version. If an advisor
  // typed an earlier departure or another destination for the same marketed
  // number, keep that draft AND add the newly observed board schedule.
  // Match the private server's matchingBoardOptionIds segment identity.
  const sig=o=>JSON.stringify((o?.segments??[]).map(x=>
    [x.carrier,x.flightNumber,x.date,x.origin,x.dest,x.departureLocal,x.arrivalLocal]));
  opts=opts.filter(o=>!String(o?.id??'').startsWith('BOARD-'));
  const have=new Set(opts.map(sig)),detail=new Map(j.details.map(d=>[d.id,d]));
  const added=[];
  for(const o of j.options){if(opts.length>=10)break;if(have.has(sig(o)))continue;have.add(sig(o));opts.push(o);added.push(o);}
  $('options').value=JSON.stringify(opts,null,1);invalidateReview();
  const read=j.boardReadAt?when(j.boardReadAt):'never';
  const notes=added.map(o=>{const d=detail.get(o.id);return d&&(d.estimatedDepartureLocal||d.boardStatus!=='Expected'&&d.boardStatus!=='Scheduled')?`${d.flight}: board shows ${d.boardStatus}${d.estimatedDepartureLocal?', estimated '+d.estimatedDepartureLocal:''}`:null;}).filter(Boolean);
  const ages=added.map(o=>detail.get(o.id)).filter(d=>d&&Number.isFinite(d.legObservedAt??d.boardReadAt))
    .map(d=>`${d.flight}: saved ${when(d.legObservedAt??d.boardReadAt)}`);
  $('option-message').textContent=added.length
   ?`Added ${added.length} later nonstop${added.length>1?'s':''} from the departures board (latest saved read ${read}). Schedule only: no fares or seats. Confirm each in Travelport or Sabre, then run the check.${notes.length?' '+notes.join('; ')+'.':''}${ages.length?' Per-option source times: '+ages.join('; ')+'.':''}`
   :j.reason==='NO_SAVED_ORIGIN_BOARD'?`No departures board is saved for ${selected.origin} yet. Search the GDS, including connections.`:
    j.reason==='NO_RECENT_ORIGIN_BOARD'||j.reason==='NO_RECENT_SOURCE_LEGS'?
      'Saved board or individual flight observations are too old or not source-timestamped for current alternatives. Refresh the authorized source independently; search the GDS, including connections.':
      `No later nonstop on the recently observed departures board (read ${read}). Search the GDS, including connections.`;
 }catch{if(request===boardEpoch&&sameReview(selected,current))$('option-message').textContent='Departures board unavailable. Enter alternatives from the GDS.';}
 finally{if(request===boardEpoch)$('fill-board').disabled=false;}
}
async function load(){
  const epoch=++loadEpoch;
  const r=await fetch('/api/alerts');if(!r.ok)throw Error('Unable to refresh alerts');
  const j=await r.json();if(epoch!==loadEpoch)return;
  alerts=Array.isArray(j.alerts)?j.alerts:[];
  if(current&&!sameReview(current,uniqueAlert(current.id))){
    clearReview();$('review-notice').textContent='Alert changed or expired. Reopen the current flight and verify ticket details again.';
  }
  renderAlerts();
  const statusResponse=await fetch('/api/status');if(!statusResponse.ok)throw Error('Unable to refresh status');
  const s=await statusResponse.json();if(epoch!==loadEpoch)return;
  const g=s.grades?.byHorizon?.['2'];
  $('status').textContent=`Last update ${s.lastCycle?when(s.lastCycle.at):'never'}. Model ${s.lastCycle?.scoringPolicy??'not yet recorded'}. AeroDataBox units today: ${s.unitsToday}. Saved scores intact: ${s.chain.ok?'yes':'NO'} (${s.chain.count}). Graded flights: ${s.grades?.gradedFlights??0}${g?.note?'. '+g.note:''}`;
}
function renderAlerts(){
  const box=$('alerts');
  if(!alerts.length){box.innerHTML='<p class="muted">No watched flights in the next 26 hours.</p>';}
  else box.innerHTML=alerts.map(a=>`<article class="card ${a.level}">
    <div class="top"><div><span class="flight">${esc(a.flight)}${a.marketing?` <span class="muted">(sold as ${esc(a.marketing)})</span>`:''} ${esc(a.origin)} to ${esc(a.dest)}</span><br>
    <span class="muted">Departs ${esc(when(a.schedDep))}${a.estDep&&Math.abs(a.estDep-a.schedDep)>=300000?`, now estimated ${esc(when(a.estDep))}`:''}. Provider-reported status (unverified): ${esc(a.status)}.</span></div>
    <span class="badge ${a.level}">${LABEL[a.level]}</span></div>
    <p>${esc(a.headline)}${a.lowData?' <span class="muted">Some inputs may be missing or invalid; source timing is unverified.</span>':''}</p>
    ${a.precisionNote?`<p class="muted">${esc(a.precisionNote)}</p>`:''}
    ${modelCoverageMarkup(a)}
    ${a.reasons.length?`<ul>${a.reasons.map(x=>`<li>${esc(x)}</li>`).join('')}</ul>`:''}
    <ol>${a.actions.map(x=>`<li>${esc(x)}</li>`).join('')}</ol>
    <p class="muted">Scored ${esc(when(a.scoredAt))} with ${esc(a.modelVersion??'unbound historical model')} · ${esc(a.horizonHours)} h. Saved before departure: ${a.frozenHorizons.length?a.frozenHorizons.map(h=>h+' h').join(', '):'none yet'}. ${a.faaPlanStatus==='UNKNOWN_POSTING_CLOCK'?'FAA plan levels withheld (posting chronology unknown).':''}</p>
    ${reviewable(a)&&uniqueAlert(a.id)===a?`<button type="button" data-check="${esc(a.id)}">Review rebooking options</button><p class="muted">No automatic GDS inventory search. Enter alternatives to check.</p>`:''}
    ${reviewed&&sameReview(reviewed.alert,a)&&uniqueAlert(a.id)===a?`<section class="reviewed-options"><h3>Reviewed alternatives — agent must verify</h3>${reviewed.options.length?reviewed.options.map(optionMarkup).join(''):'<p>No alternatives supplied.</p>'}</section>`:''}
  </article>`).join('');
  for(const b of box.querySelectorAll('[data-check]'))b.addEventListener('click',()=>openCheck(b.dataset.check));

}
function openCheck(id){
  const selected=uniqueAlert(id);
  clearReview();$('review-notice').textContent='';
  if(!reviewable(selected))return;
  current=selected;$('check').hidden=false;renderAlerts();
  $('check-flight').textContent=`${current.flight} ${current.origin} to ${current.dest}. ${current.rulesCheck.causeNote}`;
  $('ticket').value=JSON.stringify(TICKET,null,1);
  $('options').value=JSON.stringify(OPTIONS,null,1);
  $('check').scrollIntoView({behavior:'smooth'});
}
async function run(){
  if(!reviewable(current)||$('run').disabled)return;
  let ticket,options;
  try{ticket=JSON.parse($('ticket').value);options=JSON.parse($('options').value);}catch{ $('result').textContent='The ticket or options are not valid JSON.';return;}
  reviewed=null;renderAlerts();
  const selected=current,epoch=reviewEpoch;
  $('run').disabled=true;$('result').textContent='Checking…';
  try{
  const r=await fetch('/api/rules-check',{method:'POST',headers:{'Content-Type':'application/json','X-Travnr-Local':'1'},body:JSON.stringify({alertId:selected.id,expectedScheduleBinding:selected.rulesCheck.scheduleBinding,expectedScoredAt:selected.scoredAt,expectedReviewRevision:selected.reviewRevision,client:$('client').value.trim()||null,ticket,options,...(context?{sameTicketFlights:selectedSegments}: {})})});
  const j=await r.json();
  if(epoch!==reviewEpoch||!sameReview(selected,current))return;
  if(r.status===409||r.status===404){clearReview();renderAlerts();$('review-notice').textContent='Alert or itinerary changed. Refresh and reopen the current flight.';return;}
  if(!r.ok){$('result').innerHTML=`<p>${esc(j.error)}</p>${(j.details||[]).map(d=>`<p class="muted">${esc(d)}</p>`).join('')}`;return;}
  const snapshot=j.reviewSnapshot;
  if(!snapshotMatches(snapshot,selected)||
     j.inventoryVerified!==false||j.bookingActionAuthorized!==false||!Array.isArray(j.rebookingOptions)||j.rebookingOptions.some(o=>o.inventoryVerified!==false||o.bookable!==false||o.actionAuthorized!==false)){throw Error('Unverified review response');}
  if(context&&(j.ticketMembershipVerified!==false||JSON.stringify(j.sameTicketFlights)!==JSON.stringify(selectedSegments)))throw Error('Ticket scope changed');
  const res=j.result;
  reviewed={alert:selected,options:j.rebookingOptions};
  $('result').innerHTML=`<p class="muted">Rules engine ${esc(j.engineVersion)}: ${esc(j.status)}. No booking action authorized.</p>`+
    reviewed.options.map(optionMarkup).join('')+`<p><b>Next:</b> ${res.tasks.map(t=>esc(t.text)).join(' ')}</p>`;
  renderAlerts();
  }catch{if(epoch===reviewEpoch)$('result').textContent='Rules check unavailable. Verify the current flight before retrying.';}
  finally{if(epoch===reviewEpoch)$('run').disabled=false;}
}
$('run').addEventListener('click',run);$('close').addEventListener('click',()=>{clearReview();renderAlerts();});
$('add-option').addEventListener('click',addOption);
$('apply-ticket').addEventListener('click',applyTicket);$('load-context').addEventListener('click',loadContext);
$('fill-board').addEventListener('click',fillFromBoard);
for(const k of ['ticket','options','client'])$(k).addEventListener('input',invalidateReview);
const refresh=()=>load().catch(()=>{clearReview();renderAlerts();$('review-notice').textContent='Unable to refresh alerts; verify current airline status before review.';});
refresh();setInterval(refresh,60000);
