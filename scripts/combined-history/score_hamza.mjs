// Scores every flight in a BTS month CSV with Hamza's logistic model (pilot server/ml/model.mjs), outcome-free.
// Usage: node score_hamza.mjs PILOT_DIR MODEL_JSON IN.csv OUT.csv
import {readFileSync,createReadStream,writeFileSync,appendFileSync} from 'node:fs';
import {createInterface} from 'node:readline';
const [pilot,modelPath,inCsv,outCsv]=process.argv.slice(2);
const M=await import(pilot+'/server/ml/model.mjs');
const model=JSON.parse(readFileSync(modelPath,'utf8'));
const w=Float64Array.from(model.weights);
let header=null,n=0;const buf=['flight_date,carrier,flight_num,origin,dest,crs_dep,p,out_of_support'];
for await (const line of createInterface({input:createReadStream(inCsv)})){
  if(!line)continue;
  const f=M.csvFields(line);
  if(!header){header=f;continue;}
  const raw=Object.fromEntries(header.map((h,i)=>[h,f[i]??'']));
  // drop every outcome column before the model sees the row
  for(const k of ['DepTime','DepDelay','DepDelayMinutes','DepDel15','ArrTime','ArrDelay','ArrDelayMinutes','ArrDel15','Cancelled','Diverted','CancellationCode','TaxiOut','TaxiIn','WheelsOff','WheelsOn','ActualElapsedTime','AirTime','CarrierDelay','WeatherDelay','NASDelay','SecurityDelay','LateAircraftDelay'])raw[k]='';
  const r=M.normalizeFlight(raw); if(!r)continue;
  const p=M.probability(w,r.tokens);
  let oos=0;for(const t of r.tokens){const c=t.indexOf(':'),k=t.slice(0,c),v=t.slice(c+1);if(model.support[k]&&((model.support[k][v]||0)<model.minimumSupport[k]))oos=1;}
  const [d,car,fn,o,de,t]=r.identity.split('|');
  buf.push([d,car,fn,o,de,t,p.toFixed(6),oos].join(','));n++;
}
writeFileSync(outCsv,buf.join('\n')+'\n');console.log('scored',n);
