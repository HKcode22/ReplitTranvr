// Predeclared retrospective training-size sensitivity study.
// Only the January fitting cohort changes. No development or sealed outcome
// may influence selection. These are not prospective operational predictions.
import {createHash} from 'node:crypto';
const sha=s=>createHash('sha256').update(s).digest('hex');
const memberHash=rows=>sha(JSON.stringify(rows.map(r=>r.identity).sort()));
export function nestedJanuaryCohorts(rows,{smallTrainRows=30000}={}){
 if(!Array.isArray(rows)||rows.length>400000||
    !Number.isSafeInteger(smallTrainRows)||smallTrainRows<1)
  throw Error('Invalid bounded nested cohort');
 const seen=new Set(),parts={train:[],calibration:[],development:[],sealed:[]};
 for(const r of rows){
  if(typeof r?.identity!=='string'||!r.identity||seen.has(r.identity)||
     typeof r.flightDate!=='string'||!/^2024-0[1-4]-\d{2}$/.test(r.flightDate))
   throw Error('Unique January-April 2024 schedule identities required');
  const date=new Date(r.flightDate+'T00:00:00Z');
  if(!Number.isFinite(date.getTime())||date.toISOString().slice(0,10)!==r.flightDate)
   throw Error('Invalid service date');
  seen.add(r.identity);
  parts[({ '01':'train','02':'calibration','03':'development','04':'sealed'})[r.flightDate.slice(5,7)]].push(r);
 }
 if(parts.train.length<=smallTrainRows||!parts.calibration.length||
    !parts.development.length||!parts.sealed.length)
  throw Error('Expanded train must exceed fixed small training cohort; all partitions required');
 const ranked=parts.train.map(r=>({id:r.identity,h:sha('travnr-pilot-nested-fit-v1:'+r.identity)}))
  .sort((a,b)=>a.h<b.h?-1:a.h>b.h?1:a.id<b.id?-1:a.id>b.id?1:0);
 const keep=new Set(ranked.slice(0,smallTrainRows).map(r=>r.id));
 const smallTrain=parts.train.filter(r=>keep.has(r.identity));
 const fixed=rows.filter(r=>r.flightDate.slice(5,7)!=='01');
 return {
  small:rows.filter(r=>r.flightDate.slice(5,7)!=='01'||keep.has(r.identity)),
  expanded:rows.slice(),
  manifest:{schema:'travnr-pilot-nested-fit-cohort-v1',
   selection:'JANUARY_IDENTITY_HASH_ONLY_NESTED_SUBSET',
   smallTrainRows:smallTrain.length,expandedTrainRows:parts.train.length,
   smallTrainIdentitySha256:memberHash(smallTrain),expandedTrainIdentitySha256:memberHash(parts.train),
   calibrationRows:parts.calibration.length,calibrationIdentitySha256:memberHash(parts.calibration),
   developmentRows:parts.development.length,developmentIdentitySha256:memberHash(parts.development),
   sealedRows:parts.sealed.length,sealedIdentitySha256:memberHash(parts.sealed),
   fixedNontrainingIdentitySha256:memberHash(fixed),holdoutEvaluated:false,
   customerReady:false}
 };
}
