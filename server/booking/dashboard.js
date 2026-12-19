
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
