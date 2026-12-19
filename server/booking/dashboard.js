
const rows=document.getElementById('rows');const val=(x)=>String(x??'—');
fetch('/api/private-trips').then(r=>r.ok?r.json():Promise.reject(Error('Private read failed'))).then(d=>{
 document.getElementById('trips').textContent=d.trips.length;
 document.getElementById('legs').textContent=d.trips.reduce((n,t)=>n+t.flights.length,0);
 document.getElementById('empty').textContent=d.trips.length?'Imported schedules awaiting verification.':'No imported schedules. Use the offline .eml import CLI.';
 for(const trip of d.trips)for(const f of trip.flights){const tr=document.createElement('tr');
  for(const value of [trip.id.slice(0,12),f.carrier+f.flightNumber,f.origin+' → '+f.dest,f.date,f.departureLocal,'UNVERIFIED']){const td=document.createElement('td');td.textContent=val(value);tr.append(td)}
  rows.append(tr);
 }
}).catch(()=>document.getElementById('empty').textContent='Private dashboard read failed.');

const button=document.getElementById('import');
button.addEventListener('click',async()=>{
 const file=document.getElementById('eml').files[0],status=document.getElementById('import-status');
 if(!file){status.textContent='Select an .eml file first.';return;}
 if(!file.name.toLowerCase().endsWith('.eml')||file.size>524288){status.textContent='Only .eml files up to 512 KiB are supported.';return;}
 button.disabled=true;status.textContent='Validating and importing the selected message…';
 try{
  const res=await fetch('/api/private-import',{method:'POST',headers:{'Content-Type':'message/rfc822','X-Travnr-Local':'1'},body:await file.arrayBuffer()});
  const data=await res.json();if(!res.ok)throw Error(data.error||'Import refused');
  status.textContent=data.duplicate?'Already imported. No duplicate created.':'Imported '+data.trip.flights.length+' unverified scheduled legs; no PNR/name/email saved.';
  window.location.reload();
 }catch(e){status.textContent=e.message;}finally{button.disabled=false;}
});
