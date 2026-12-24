// Advisor alert screen. Reads /api/alerts; the rules check posts to /api/rules-check (same page only).
const $=id=>document.getElementById(id);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const when=ms=>new Date(ms).toLocaleString([], {weekday:'short',month:'short',day:'numeric',hour:'numeric',minute:'2-digit'});
const LABEL={act:'Act now',watch:'Watch',normal:'Normal',unscored:'Not scored'};
let alerts=[],current=null;
const TICKET={validatingCarrier:'',ticketStock:'',issueDate:'',fareBrand:'',cabin:'economy',ticketType:'published',totalPaidUsd:0,merchantOfRecord:'airline'};
const OPTIONS=[{id:'OPTION-1',priceUsd:0,segments:[{carrier:'',flightNumber:'',date:'',origin:'',dest:'',departureLocal:'',arrivalLocal:''}]}];

async function load(){
  const r=await fetch('/api/alerts');const j=await r.json();alerts=j.alerts||[];
  const box=$('alerts');
  if(!alerts.length){box.innerHTML='<p class="muted">No watched flights in the next 26 hours.</p>';}
  else box.innerHTML=alerts.map(a=>`<article class="card ${a.level}">
    <div class="top"><div><span class="flight">${esc(a.flight)}${a.marketing?` <span class="muted">(sold as ${esc(a.marketing)})</span>`:''} ${esc(a.origin)} to ${esc(a.dest)}</span><br>
    <span class="muted">Departs ${esc(when(a.schedDep))}${a.estDep&&Math.abs(a.estDep-a.schedDep)>=300000?`, now estimated ${esc(when(a.estDep))}`:''}. Provider-reported status (unverified): ${esc(a.status)}.</span></div>
    <span class="badge ${a.level}">${LABEL[a.level]}</span></div>
    <p>${esc(a.headline)}${a.lowData?' <span class="muted">Some inputs may be missing or invalid; source timing is unverified.</span>':''}</p>
    ${a.precisionNote?`<p class="muted">${esc(a.precisionNote)}</p>`:''}
    ${a.reasons.length?`<ul>${a.reasons.map(x=>`<li>${esc(x)}</li>`).join('')}</ul>`:''}
    <ol>${a.actions.map(x=>`<li>${esc(x)}</li>`).join('')}</ol>
    <p class="muted">Scored ${esc(when(a.scoredAt))} with the ${esc(a.horizonHours)} h model. Saved before departure: ${a.frozenHorizons.length?a.frozenHorizons.map(h=>h+' h').join(', '):'none yet'}.</p>
    ${a.rulesCheck&&a.level!=='normal'?`<button type="button" data-check="${esc(a.id)}">Open rules check</button>`:''}
  </article>`).join('');
  for(const b of box.querySelectorAll('[data-check]'))b.addEventListener('click',()=>openCheck(b.dataset.check));
  const s=await (await fetch('/api/status')).json();
  const g=s.grades?.byHorizon?.['2'];
  $('status').textContent=`Last update ${s.lastCycle?when(s.lastCycle.at):'never'}. AeroDataBox units today: ${s.unitsToday}. Saved scores intact: ${s.chain.ok?'yes':'NO'} (${s.chain.count}). Graded flights: ${s.grades?.gradedFlights??0}${g?.note?'. '+g.note:''}`;
}
function openCheck(id){
  current=alerts.find(a=>a.id===id);if(!current)return;
  $('check').hidden=false;$('result').innerHTML='';
  $('check-flight').textContent=`${current.flight} ${current.origin} to ${current.dest}. ${current.rulesCheck.causeNote}`;
  if(!$('ticket').value)$('ticket').value=JSON.stringify(TICKET,null,1);
  if(!$('options').value)$('options').value=JSON.stringify(OPTIONS,null,1);
  $('check').scrollIntoView({behavior:'smooth'});
}
async function run(){
  let ticket,options;
  try{ticket=JSON.parse($('ticket').value);options=JSON.parse($('options').value);}catch{ $('result').textContent='The ticket or options are not valid JSON.';return;}
  const r=await fetch('/api/rules-check',{method:'POST',headers:{'Content-Type':'application/json','X-Travnr-Local':'1'},body:JSON.stringify({alertId:current.id,client:$('client').value.trim()||null,ticket,options})});
  const j=await r.json();
  if(!r.ok){$('result').innerHTML=`<p>${esc(j.error)}</p>${(j.details||[]).map(d=>`<p class="muted">${esc(d)}</p>`).join('')}`;return;}
  const res=j.result;
  $('result').innerHTML=`<p class="muted">Rules engine ${esc(j.engineVersion)}: ${esc(j.status)}.</p>`+
    res.options.map(o=>`<div class="opt"><b>${esc(o.optionId)}</b>: ${esc(o.headline)}<ul>${o.policyFlags.map(f=>`<li>${esc(f.message)}</li>`).join('')}${o.agentChecks.slice(0,4).map(c=>`<li>${esc(c)}</li>`).join('')}</ul></div>`).join('')+
    `<p><b>Next:</b> ${res.tasks.map(t=>esc(t.text)).join(' ')}</p>`;
}
$('run').addEventListener('click',run);$('close').addEventListener('click',()=>{$('check').hidden=true;});
load();setInterval(load,60000);
