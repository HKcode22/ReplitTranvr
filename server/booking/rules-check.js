// Private rebooking rules check page. Sends one check to /api/private-rules-check; nothing is stored.
const $=(id)=>document.getElementById(id);
const el=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=String(text);return e;};
let trips=[];
const LABEL={covered_by_waiver:'Covered by waiver',covered_by_airline_rebooking_policy:'Covered by airline policy',allowed_with_fee:'Allowed with fee',allowed_needs_approval:'Needs approval',not_allowed:'Not allowed',agent_must_verify:'Agent must check'};
const ROUTE={agency_desk:'Agency desk (open now)',agency_desk_next_open:'Agency desk when it opens',after_hours_desk:'After-hours line',airline_direct:'Airline (too close to departure for an agency change)',unknown:'Not known'};
const money=(n)=>n===null||n===undefined?'unknown':'$'+Math.round(n);

function fillFlights(){
 const t=trips.find(x=>x.id===$('trip').value),sel=$('affected');sel.replaceChildren();
 (t?t.flights:[]).forEach((f,i)=>{const o=el('option',null,(i+1)+'. '+f.carrier+f.flightNumber+' '+f.origin+'→'+f.dest+' '+f.date+' '+f.departureLocal);o.value=String(i);sel.append(o);});
}
fetch('/api/private-trips').then(r=>r.ok?r.json():Promise.reject(Error('read failed'))).then(d=>{
 trips=d.trips;
 for(const t of trips){const o=el('option',null,t.id.slice(0,12)+' · '+t.flights.map(f=>f.carrier+f.flightNumber).join(', '));o.value=t.id;$('trip').append(o);}
 if(!trips.length)$('status-line').textContent='No imported trips yet. Import an itinerary email first.';
 fillFlights();
}).catch(()=>{$('status-line').textContent='Could not read imported trips.';});
$('trip').addEventListener('change',fillFlights);

const LEG=/^([A-Z0-9]{2})\s*(\d{1,4})\s+(\d{4}-\d{2}-\d{2})\s+([A-Z]{3})\s+(\d{2}:\d{2})\s+([A-Z]{3})\s+(\d{2}:\d{2})(?:\s+(economy|premium_economy|business|first))?$/i;
function parseOptions(text){
 const out=[];
 text.split(/\n/).map(s=>s.trim()).filter(Boolean).forEach((line,i)=>{
  let rest=line,price=null,seats=null;
  const p=/\s*\$\s*(\d+(?:\.\d{1,2})?)\s*$/.exec(rest);if(p){price=Number(p[1]);rest=rest.slice(0,p.index);}
  const s=/\s*seats\s+(\d+)\s*$/i.exec(rest);if(s){seats=Number(s[1]);rest=rest.slice(0,s.index);}
  const segments=rest.split('+').map(x=>x.trim()).map(leg=>{
   const m=LEG.exec(leg);if(!m)throw Error('Option '+(i+1)+': verify the required flight format; do not include traveler identifiers');
   const seg={carrier:m[1].toUpperCase(),flightNumber:m[2],date:m[3],origin:m[4].toUpperCase(),departureLocal:m[5],dest:m[6].toUpperCase(),arrivalLocal:m[7]};
   if(m[8])seg.cabin=m[8].toLowerCase();return seg;
  });
  const o={id:'O'+(i+1),segments};if(price!==null)o.priceUsd=price;if(seats!==null)o.seatsAvailable=seats;out.push(o);
 });
 return out;
}

function render(data){
 const out=$('out');out.replaceChildren();
 const r=data.result;
 out.append(el('h2',null,'Answer'));
 if(r.handoff)out.append(el('p',null,'Who acts now: '+(ROUTE[r.handoff.route]||r.handoff.route)+'. '+r.handoff.reason));
 if(!r.inScope)out.append(el('div','notice',r.scopeReason));
 out.append(el('p','small','DOT refund right: '+r.federal.refundRight+'. '+r.federal.reason));
 for(const w of r.warnings)out.append(el('p','small',w));
 for(const o of r.options){
  const box=el('div','opt');
  const h=el('h3',null,o.optionId+' ');h.append(el('span','verdict v-'+o.verdict,LABEL[o.verdict]||o.verdict));box.append(h);
  box.append(el('p',null,o.headline));
  box.append(el('p','small','Cost to client: '+money(o.money.costToCompanyUsd)+(o.money.isEstimate?' (estimate)':'')+' · Who pays: '+o.whoPays.replace(/_/g,' ')+' · Old ticket: '+o.money.oldTicketValue.form+(o.money.oldTicketValue.creditExpiresOn?' (credit expected to expire '+o.money.oldTicketValue.creditExpiresOn+')':'')+' · Confidence: '+o.confidence));
  if(o.approver)box.append(el('p','small','Approval: '+o.approver));
  if(o.policyFlags.length){const ul=el('ul');for(const f of o.policyFlags)ul.append(el('li',null,f.message));box.append(el('strong',null,'Flags'),ul);}
  if(o.agentChecks.length){const ul=el('ul');for(const c of o.agentChecks)ul.append(el('li',null,c));box.append(el('strong',null,'Agent checks'),ul);}
  const rules=o.rulesApplied.filter(x=>x.applies);
  if(rules.length){const ul=el('ul');for(const x of rules){const li=el('li',null,x.ruleId+': '+x.reason);if(x.source&&/^https:\/\//.test(x.source.url)){const a=el('a',null,' source ('+x.source.tag+')');a.href=x.source.url;a.target='_blank';a.rel='noreferrer';li.append(a);}ul.append(li);}box.append(el('strong',null,'Rules used'),ul);}
  if(o.pnrNotes.length)box.append(el('strong',null,'PNR lines (use your GDS remark entry)'),el('pre',null,o.pnrNotes.join('\n')));
  out.append(box);
 }
 if(r.tasks.length){out.append(el('h2',null,'Tasks'));const ul=el('ul');for(const t of r.tasks)ul.append(el('li',null,'['+t.priority+'] '+t.text));out.append(ul);}
 out.append(el('p','small','Engine '+data.engineVersion+'. '+data.status.replace(/_/g,' ').toLowerCase()+'.'));
}

$('form').addEventListener('submit',async(ev)=>{
 ev.preventDefault();const line=$('status-line');line.textContent='Checking…';$('go').disabled=true;
 try{
  const ticket={validatingCarrier:$('vc').value.trim().toUpperCase(),issueDate:$('issue').value,cabin:$('cabin').value,ticketType:$('ttype').value,merchantOfRecord:$('merchant').value};
  if($('stock').value.trim())ticket.ticketStock=$('stock').value.trim();
  if($('orig').value)ticket.originalIssueDate=$('orig').value;
  if($('brand').value.trim())ticket.fareBrand=$('brand').value.trim();
  if($('paid').value.trim())ticket.totalPaidUsd=Number($('paid').value);
  const disruption={kind:$('kind').value,status:$('status').value,cause:$('cause').value};
  if($('newdep').value)disruption.newDepartureLocal=$('newdep').value.slice(0,16);
  const affected=Number($('affected').value||0);
  const extra=$('same').value.split(',').map(x=>x.trim()).filter(Boolean).map(x=>{const n=Number(x);if(!Number.isInteger(n)||n<1)throw Error('Same-ticket flights must be flight numbers like 2,3');return n-1;});
  const check={affectedFlight:affected,disruption,ticket,client:$('client').value||null,agency:$('agency').value||null,options:parseOptions($('options').value)};
  if(extra.length)check.sameTicketFlights=[...new Set([affected,...extra])];
  const res=await fetch('/api/private-rules-check',{method:'POST',headers:{'Content-Type':'application/json','X-Travnr-Local':'1'},body:JSON.stringify({tripId:$('trip').value,check})});
  const data=await res.json();
  if(!res.ok)throw Error((data.error||'Check refused')+(data.details?': '+data.details.join('; '):''));
  line.textContent='';render(data);
 }catch(e){line.textContent=e.message;}finally{$('go').disabled=false;}
});
