import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync,writeFileSync,readFileSync,rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
import {createHash} from 'node:crypto';
import { csvFields,normalizeFlight,indexes,datePartitions,fit,evaluate,loadPublicCsv } from '../server/ml/model.mjs';
import { calibrationAudit,thresholdAudit,subgroupAudit,dayBlockBrierInterval } from '../server/ml/audit.mjs';

test('CSV quoting and predeparture schedule-only features',()=>{
 assert.deepEqual(csvFields('A,"B, C","D""E"'),['A','B, C','D"E']);
 assert.equal(normalizeFlight({FlightDate:'2026-02-30',Reporting_Airline:'AA',Origin:'STL',Dest:'BOS',CRSDepTime:'615'}),null);
 const r=normalizeFlight({FlightDate:'2026-01-10',Reporting_Airline:'AA',Origin:'STL',Dest:'BOS',CRSDepTime:'615',Distance:'1031',Cancelled:'0',DepDel15:'1',ActualDepTime:'2300'});
 assert.equal(r.label,1);assert.equal(r.tokens.some(s=>s.includes('2300')),false);
 assert.equal(normalizeFlight({FlightDate:'2026-01-10',Reporting_Airline:'AA',Origin:'STL',Dest:'BOS',CRSDepTime:'615',Cancelled:'0'}).label,null);
 assert.equal(normalizeFlight({FlightDate:'2026-01-10',Reporting_Airline:'AA',Origin:'STL',Dest:'BOS',CRSDepTime:'615',Cancelled:'1'}).label,1);
 assert.ok(indexes(r.tokens).every(i=>i>=0&&i<8192));
 assert.equal(normalizeFlight({FlightDate:'2026-01-10',Reporting_Airline:'AA',Origin:'STL',Dest:'BOS',CRSDepTime:'0615',Cancelled:'',DepDel15:'0'}).label,null,
  'missing cancellation status cannot be labeled negative');
 assert.equal(normalizeFlight({FlightDate:'2026-01-10',Reporting_Airline:'AA',Origin:'STL',Dest:'BOS',CRSDepTime:'0615',Cancelled:'0',DepDel15:'0'}).label,0);
});
test('chronological split never mixes same calendar day or leaks outcomes',()=>{
 const rows=[];
 for(let day=0;day<62;day++){
  const date=new Date(Date.UTC(2026,0,1+day)).toISOString().slice(0,10);
  rows.push({flightDate:date,label:day%2,tokens:['carrier:AA','dow:'+day%7]});
 }
 const s=datePartitions(rows);
 assert.ok(s.boundaries.trainEnd<s.boundaries.validationStart);
 assert.ok(s.boundaries.validationEnd<s.boundaries.testStart);
 const train=rows.filter(r=>s.assignment.get(r.flightDate)==='train');
 const w=fit(train,{epochs:2});
 assert.ok(Number.isFinite(evaluate(rows.filter(r=>s.assignment.get(r.flightDate)==='validation'),w).brier));
});
test('end to end trains offline and keeps test sealed unless explicitly requested',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'travnr-pilot-'));
 try{
  const csv=join(dir,'bts.csv'),out=join(dir,'model');
  const lines=['FlightDate,Reporting_Airline,Origin,Dest,CRSDepTime,Distance,Cancelled,DepDel15,Flight_Number_Reporting_Airline'];
  for(let d=0;d<62;d++)for(let i=0;i<10;i++){
   const date=new Date(Date.UTC(2026,0,d+1)).toISOString().slice(0,10);
   lines.push([date,i%2?'DL':'AA','STL','BOS','0615','1031',0,Number((d+i)%4===0),100+i].join(','));
  }
  writeFileSync(csv,lines.join('\n')+'\n');
  const loaded=await loadPublicCsv([csv],{sampleFraction:1,maxRows:2000});
  assert.equal(loaded.rows.length,620);
  assert.equal(loaded.audit.eligibleWithObservedLabel,620);
  assert.equal(loaded.audit.selectedBeforeReservoir,620);
  assert.equal(loaded.audit.duplicatedSampledIdentities,0);
  execFileSync(process.execPath,['scripts/train.mjs','--out',out,'--sample','1','--max-rows','2000',csv],{cwd:process.cwd(),stdio:'pipe'});
  const manifest=JSON.parse(readFileSync(join(out,'manifest.json'),'utf8'));
  assert.equal(manifest.sealedTest,true);assert.equal(manifest.metrics.test,undefined);
  assert.equal(manifest.partitionCounts.test.positives,'SEALED',
    'Must not publish protected test label distribution');
  assert.ok(manifest.scientificAudit.calibration.expectedCalibrationError>=0);
  assert.ok(manifest.scientificAudit.thresholdTradeoffs.length===4);
  assert.equal(manifest.scientificAudit.customerReady,false);
  assert.equal(manifest.scientificAudit.dayBlockBrier.status,'DESCRIPTIVE');
  assert.ok(Number.isFinite(manifest.metrics.naiveBaseline.brier));
  assert.ok(Number.isFinite(manifest.metrics.comparison.brierImprovement));
  assert.equal(manifest.metrics.naiveBaseline.method,'constant training-partition positive prevalence');
  const flight=join(dir,'flight.json');
  writeFileSync(flight,JSON.stringify({FlightDate:'2026-12-16',Reporting_Airline:'AA',Origin:'STL',Dest:'BOS',CRSDepTime:'0615',Distance:'1031'}));
  const result=JSON.parse(execFileSync(process.execPath,['scripts/score.mjs',join(out,'model.json'),flight],{cwd:process.cwd(),encoding:'utf8'}));
  assert.equal(result.policy.bookingAction,'NO_AUTOMATIC_PURCHASE_OR_REISSUE');
  assert.equal(result.policy.airlineWaiver,'UNKNOWN_CHECK_AIRLINE');
  assert.ok(result.riskProbability>=0&&result.riskProbability<=1);
 }finally{rmSync(dir,{recursive:true,force:true});}
});

test('ingestion rejects missing source columns before silently training',async()=>{
 const d=mkdtempSync(join(tmpdir(),'travnr-bad-bts-'));
 try{
  const file=join(d,'bad.csv');
  writeFileSync(file,'FlightDate,Reporting_Airline,Origin,Dest,CRSDepTime,Cancelled\n2026-01-01,AA,STL,BOS,0615,0\n');
  await assert.rejects(()=>loadPublicCsv([file],{sampleFraction:1}),/Missing departure outcome labels/);
  writeFileSync(file,'FlightDate,Reporting_Airline,Origin,Dest,CRSDepTime,Cancelled,DepDel15,DepDel15\n2026-01-01,AA,STL,BOS,0615,0,0,1\n');
  await assert.rejects(()=>loadPublicCsv([file],{sampleFraction:1}),/Duplicate BTS CSV columns/);
 }finally{rmSync(d,{recursive:true,force:true});}
});

test('multi-year predeclared cutoffs keep whole calendar dates in one split',()=>{
 const rows=[];
 for(let year=2024;year<=2026;year++){
  const last=year===2026?10:12;
  for(let month=1;month<=last;month++){
   for(let d=1;d<=28;d++) rows.push({flightDate:new Date(Date.UTC(year,month-1,d)).toISOString().slice(0,10)});
  }
 }
 const {assignment,boundaries}=datePartitions(rows,{trainThrough:'2025-12-31',validationThrough:'2026-06-30'});
 assert.equal(assignment.get('2024-01-01'),'train');
 assert.equal(assignment.get('2025-12-28'),'train');
 assert.equal(assignment.get('2026-01-01'),'validation');
 assert.equal(assignment.get('2026-06-28'),'validation');
 assert.equal(assignment.get('2026-07-01'),'test');
 assert.equal(assignment.get('2026-10-28'),'test');
 assert.equal(boundaries.method,'FIXED_PROSPECTIVE_CUTOFFS');
 assert.equal(boundaries.partitionDays.test,112);
 assert.throws(()=>datePartitions(rows,{trainThrough:'2026-07-01',validationThrough:'2025-01-01'}),/ordered/);
});

test('source deduplication requires real reporting flight number',async()=>{
 const d=mkdtempSync(join(tmpdir(),'travnr-missing-flight-'));
 try{
  const p=join(d,'bts.csv');
  writeFileSync(p,'FlightDate,Reporting_Airline,Origin,Dest,CRSDepTime,Cancelled,DepDel15,Flight_Number_Reporting_Airline\n2026-01-01,AA,STL,BOS,0615,0,0,\n2026-01-01,AA,STL,BOS,0615,0,1,200\n');
  const data=await loadPublicCsv([p],{sampleFraction:1,maxRows:1000});
  assert.equal(data.rows.length,1);
  assert.equal(data.audit.missingFlightNumber,1);
  assert.equal(data.audit.excluded,1);
 }finally{rmSync(d,{recursive:true,force:true});}
});

test('missing clock, conflicting labels and malformed row widths cannot silently become training truth',async()=>{
 const base={FlightDate:'2026-01-01',Reporting_Airline:'AA',Origin:'STL',Dest:'BOS',CRSDepTime:'0615',Cancelled:'0'};
 assert.equal(normalizeFlight({...base,CRSDepTime:''}),null);
 assert.equal(normalizeFlight({...base,DepDel15:'0',DepDelay:'26'}).label,null);
 assert.equal(normalizeFlight({...base,DepDel15:'0',DepDelay:'26'}).labelConflict,true);
 assert.equal(normalizeFlight({...base,Cancelled:'1',DepDelay:''}).label,1);
 const d=mkdtempSync(join(tmpdir(),'travnr-width-'));
 try{
  const file=join(d,'sample.csv');
  writeFileSync(file,'FlightDate,Reporting_Airline,Origin,Dest,CRSDepTime,Cancelled,DepDel15,Flight_Number_Reporting_Airline,DepDelay\n2026-01-01,AA,STL,BOS,0615,0,0,100,22\n2026-01-01,AA,STL,BOS,0615,0,0,101,0,extra\n2026-01-01,AA,STL,BOS,0615,0,0,102,0\n');
  const v=await loadPublicCsv([file],{sampleFraction:1,maxRows:1000});
  assert.equal(v.audit.parsed,3);assert.equal(v.audit.labelConflicts,1);assert.equal(v.audit.malformedRows,1);assert.equal(v.rows.length,1);
 }finally{rmSync(d,{recursive:true,force:true});}
});
test('average precision uses grouped ties rather than order of identical probabilities',()=>{
 const w=Array(8192).fill(0);
 const rows=[{tokens:[],label:1},{tokens:[],label:0},{tokens:[],label:0},{tokens:[],label:1}];
 assert.equal(evaluate(rows,w).averagePrecision,.5);
 assert.equal(evaluate([...rows].reverse(),w).averagePrecision,.5);
});

test('source month and complete file accounting reject mixed month rows',async()=>{
 const d=mkdtempSync(join(tmpdir(),'travnr-source-month-'));
 try{
  const file=join(d,'bts_2026_01.csv');
  writeFileSync(file,'FlightDate,Reporting_Airline,Origin,Dest,CRSDepTime,Cancelled,DepDel15,Flight_Number_Reporting_Airline\n2026-01-01,AA,STL,BOS,0615,0,0,100\n2026-02-01,AA,STL,BOS,0615,0,1,101\n2026-01-03,AA,STL,BOS,,0,0,102\n');
  const v=await loadPublicCsv([file],{sampleFraction:1,maxRows:1000});
  assert.equal(v.rows.length,1);
  assert.equal(v.audit.wrongSourceMonth,1);assert.equal(v.sources[0].quality.invalidSchedule,1);
  assert.equal(v.sources[0].quality.wrongSourceMonth,1);assert.equal(v.sources[0].quality.eligible,1);
  assert.equal(v.sources[0].quality.missingDistance,1);
 }finally{rmSync(d,{recursive:true,force:true});}
});
test('changing postflight outcome or final aircraft never alters input features',()=>{
 const schedule={FlightDate:'2026-01-01',Reporting_Airline:'AA',Origin:'STL',Dest:'BOS',CRSDepTime:'0615',Distance:'1031'};
 const a=normalizeFlight({...schedule,Cancelled:'0',DepDel15:'0',DepDelay:'-4',Tail_Number:'N111AA',ArrDelay:'-10'});
 const b=normalizeFlight({...schedule,Cancelled:'0',DepDel15:'1',DepDelay:'65',Tail_Number:'N222AA',ArrDelay:'80',WheelsOff:'0930',WeatherDelay:'45',LateAircraftDelay:'20'});
 assert.equal(a.label,0);assert.equal(b.label,1);
 assert.deepEqual(a.tokens,b.tokens);
});

test('separate historical targets never impute a canceled flight or missing delay as zero',()=>{
 const s={FlightDate:'2026-01-01',Reporting_Airline:'AA',Origin:'STL',Dest:'BOS',CRSDepTime:'0615'};
 const a=normalizeFlight({...s,Cancelled:'1',DepDelay:'0'});
 assert.equal(a.cancelled,1);assert.equal(a.operatedDelayMinutes,null);
 assert.equal(normalizeFlight({...s,Cancelled:'0',DepDel15:'0',DepDelay:''}).operatedDelayMinutes,null);
 assert.equal(normalizeFlight({...s,Cancelled:'0',DepDel15:'0',DepDelay:'25'}).operatedDelayMinutes,null);
 assert.equal(normalizeFlight({...s,Cancelled:'0',DepDel15:'0',DepDelay:'-4'}).operatedDelayMinutes,-4);
});

test('family schedule sampling precedes outcomes and retains cancellation-known rows with missing delay',async()=>{
 const d=mkdtempSync(join(tmpdir(),'pilot-family-select-'));
 try{
  const csv=join(d,'bts.csv');
  const head='FlightDate,Reporting_Airline,Origin,Dest,CRSDepTime,Cancelled,DepDel15,DepDelay,Flight_Number_Reporting_Airline';
  const row=(num,c,del15,delay)=>['2024-01-05','AA','STL','BOS','0615',c,del15,delay,num].join(',');
  writeFileSync(csv,[head,row(101,'0','',''),row(102,'1','',''),
   row(103,'0','0','25'),row(104,'0','0','0'),row(105,'','','')].join('\n')+'\n');
  const legacy=await loadPublicCsv([csv],{sampleFraction:1,maxRows:100});
  const family=await loadPublicCsv([csv],{sampleFraction:1,maxRows:100,selectionMode:'SCHEDULE_ONLY_ALL_OUTCOMES'});
  assert.equal(legacy.rows.length,2);
  assert.equal(family.rows.length,5);
  assert.equal(family.audit.selectionMode,'SCHEDULE_ONLY_ALL_OUTCOMES');
  assert.equal(family.audit.outcomeSelectionPerformed,false);
  assert.equal(family.audit.eligibleWithObservedLabel,null);
  assert.equal(family.audit.scheduleIdentityEligible,5);
  const get=n=>family.rows.find(r=>r.identity.split('|')[2]===String(n));
  assert.equal(get(101).cancelled,0);
  assert.equal(get(101).operatedDelayMinutes,null);
  assert.equal(get(103).labelConflict,true);
  assert.equal(get(103).cancelled,0);
  assert.equal(get(103).operatedDelayMinutes,null);
  assert.equal(get(105).cancelled,null);
  await assert.rejects(()=>loadPublicCsv([csv],{selectionMode:'unknown'}),/Unknown historical sampling/);
 }finally{rmSync(d,{recursive:true,force:true});}
});
test('family sampled identities do not change when outcomes are edited before sampling',async()=>{
 const d=mkdtempSync(join(tmpdir(),'pilot-family-outcome-blind-'));
 try{
  const head='FlightDate,Reporting_Airline,Origin,Dest,CRSDepTime,Cancelled,DepDel15,DepDelay,Flight_Number_Reporting_Airline';
  const paths=[join(d,'a.csv'),join(d,'b.csv')];
  for(const [k,path] of paths.entries()){
   const records=[head];
   for(let i=0;i<100;i++)records.push(['2024-01-05','AA','STL','BOS','0615',
     k?'':i%2?'1':'0',k?'':i%2?'':'0',k?'':i%2?'':'0',100+i].join(','));
   writeFileSync(path,records.join('\n')+'\n');
  }
  const options={sampleFraction:1,maxRows:20,selectionMode:'SCHEDULE_ONLY_ALL_OUTCOMES'};
  const a=await loadPublicCsv([paths[0]],options),b=await loadPublicCsv([paths[1]],options);
  assert.deepEqual(a.rows.map(x=>x.identity),b.rows.map(x=>x.identity));
  assert.equal(a.audit.selectedBeforeReservoir,100);
  assert.equal(b.audit.selectedBeforeReservoir,100);
 }finally{rmSync(d,{recursive:true,force:true});}
});
test('family sampled duplicate identities are quarantined regardless of outcome',async()=>{
 const d=mkdtempSync(join(tmpdir(),'pilot-family-dedupe-'));
 try{
  const csv=join(d,'bts.csv'),head='FlightDate,Reporting_Airline,Origin,Dest,CRSDepTime,Cancelled,DepDel15,DepDelay,Flight_Number_Reporting_Airline';
  const row=(n,c,d15,delay)=>['2024-01-05','AA','STL','BOS','0615',c,d15,delay,n].join(',');
  writeFileSync(csv,[head,row(100,'1','',''),row(100,'0','1','60'),
   row(100,'1','',''),row(101,'0','0','0'),row(101,'0','0','0'),row(102,'0','0','0')].join('\n')+'\n');
  const x=await loadPublicCsv([csv],{sampleFraction:1,maxRows:100,selectionMode:'SCHEDULE_ONLY_ALL_OUTCOMES'});
  assert.equal(x.rows.length,1);
  assert.equal(x.rows[0].identity.split('|')[2],'102');
  assert.equal(x.audit.conflictingIdentities,null);
    assert.equal(x.audit.quarantinedSampledDuplicateIdentities,2);
 }finally{rmSync(d,{recursive:true,force:true});}
});

test('train and evaluation never coerce unknown/null outcome to negative class',()=>{
 const a={label:0,tokens:['carrier:AA']},b={label:1,tokens:['carrier:DL']};
 const invalid=[null,undefined,NaN,-1,2];
 for(const value of invalid){
  assert.throws(()=>fit([a,b,{label:value,tokens:a.tokens}],{epochs:1}),/Training requires/);
  assert.throws(()=>evaluate([a,b,{label:value,tokens:a.tokens}],Array(8192).fill(0)),/Evaluation requires/);
 }
 assert.throws(()=>fit([a,b],{epochs:0}),/Bounded positive/);
 assert.throws(()=>fit([a,b],{epochs:100000}),/Bounded positive/);
 assert.ok(Number.isFinite(evaluate([a,b],fit([a,b],{epochs:1})).brier));
});
test('date partitions reject civil-date normalization and invalid fixed cutoffs',()=>{
 const rows=Array.from({length:62},(_,i)=>({flightDate:new Date(Date.UTC(2026,0,i+1)).toISOString().slice(0,10)}));
 for(const bad of ['2026-02-30','2026-02-29','2026-13-01','2026-04-31']){
  assert.throws(()=>datePartitions([...rows,{flightDate:bad}]),/Invalid flight date/);
  assert.throws(()=>datePartitions(rows,{trainThrough:bad,validationThrough:'2026-03-01'}),/valid ordered/);
 }
});

test('manifest source checksum binds byte-identical parsed CSV including BOM and quoted commas',async()=>{
 const d=mkdtempSync(join(tmpdir(),'pilot-source-fingerprint-'));
 try{
  const file=join(d,'bts_2026_01.csv');
  const csv='\uFEFFFlightDate,Reporting_Airline,Origin,Dest,CRSDepTime,Cancelled,DepDel15,Flight_Number_Reporting_Airline,ExtraColumn\n'+
   '2026-01-05,AA,STL,BOS,0615,0,0,100,"not a model input, with comma"\n';
  writeFileSync(file,csv,'utf8');
  const result=await loadPublicCsv([file],{sampleFraction:1,maxRows:100});
  assert.equal(result.rows.length,1);
  assert.equal(result.sources[0].sha256,createHash('sha256').update(readFileSync(file)).digest('hex'));
  assert.equal(result.sources[0].rawRows,1);
 }finally{rmSync(d,{recursive:true,force:true});}
});
test('composite-labelled sampled conflicts are quarantined',async()=>{
  const d=mkdtempSync(join(tmpdir(),'travnr-duplicate-conflict-'));
  try{
    const file=join(d,'bts.csv');
    const head='FlightDate,Reporting_Airline,Origin,Dest,CRSDepTime,Cancelled,DepDel15,DepDelay,Flight_Number_Reporting_Airline,Distance';
    const row=(n,distance,delay)=>['2024-01-05','AA','STL','BOS','0615','0','1',delay,n,distance].join(',');
    const records=[row(100,1000,30),row(100,1000,60),row(100,1000,30),row(101,1000,30),row(101,1250,30),row(102,1000,30),row(102,1000,30)];
    for(const selectionMode of ['COMPOSITE_LABELED']){
      for(const order of [records,[...records].reverse()]){
        writeFileSync(file,[head,...order].join('\n')+'\n');
        const result=await loadPublicCsv([file],{sampleFraction:1,maxRows:100,selectionMode});
        assert.deepEqual(result.rows.map(r=>r.identity.split('|')[2]),['102']);
        assert.equal(result.audit.conflictingIdentities,2);
        assert.equal(result.audit.deduplicationScope,'SAMPLED_ROWS_ONLY');
        assert.equal(result.audit.fullPopulationDeduplicated,false);
      }
    }
  }finally{rmSync(d,{recursive:true,force:true});}
});
test('research schedule differences within the same baseline bin quarantine sampled identities',async()=>{
  const d=mkdtempSync(join(tmpdir(),'travnr-rich-duplicate-'));
  try{
    const file=join(d,'bts.csv');
    const head='FlightDate,Reporting_Airline,Origin,Dest,CRSDepTime,Cancelled,DepDel15,DepDelay,Flight_Number_Reporting_Airline,Distance';
    const row=(n,distance)=>['2024-01-05','AA','STL','BOS','0615','0','1','30',n,distance].join(',');
    const records=[row(103,1000),row(103,1010),row(104,1000),row(104,1000)];
    for(const selectionMode of ['COMPOSITE_LABELED']){
      for(const order of [records,[...records].reverse()]){
        writeFileSync(file,[head,...order].join('\n')+'\n');
        const options={sampleFraction:1,maxRows:100,selectionMode};
        const baseline=await loadPublicCsv([file],options);
        assert.equal(baseline.rows.length,2);
        const rich=await loadPublicCsv([file],{...options,includeResearchFeatures:true});
        assert.deepEqual(rich.rows.map(r=>r.identity.split('|')[2]),['104']);
        assert.equal(rich.audit.conflictingIdentities,1);
      }
    }
  }finally{rmSync(d,{recursive:true,force:true});}
});
test('source reader rejects invalid reservoir sizes and impossible audit dates',async()=>{
  for(const maxRows of [0,-1,1.5,NaN,Infinity,'100',null]){
    await assert.rejects(()=>loadPublicCsv([],{maxRows}),/maxRows/);
  }
  for(const auditThrough of ['2024-02-30','2023-02-29','2024-13-01']){
    await assert.rejects(()=>loadPublicCsv([],{auditThrough}),/audit cutoff/);
  }
});
test('source reader rejects coerced fractions and repeated source bytes',async()=>{
  for(const sampleFraction of [null,false,'0.5',NaN,Infinity,-0.1,1.1])
    await assert.rejects(()=>loadPublicCsv([],{sampleFraction}),/sampleFraction/);
  const d=mkdtempSync(join(tmpdir(),'pilot-duplicate-source-'));
  try{
    const a=join(d,'a.csv'),copy=join(d,'copy.csv'),distinct=join(d,'distinct.csv');
    const head='FlightDate,Reporting_Airline,Origin,Dest,CRSDepTime,Cancelled,DepDel15,DepDelay,Flight_Number_Reporting_Airline';
    const row=(n)=>['2024-01-05','AA','STL','BOS','0615','0','1','30',n].join(',');
    writeFileSync(a,[head,row(101)].join('\n')+'\n');
    writeFileSync(copy,readFileSync(a));
    writeFileSync(distinct,[head,row(102)].join('\n')+'\n');
    for(const paths of [[a,a],[a,copy],[copy,a]])
      await assert.rejects(()=>loadPublicCsv(paths,{sampleFraction:1,maxRows:100}),/duplicate source bytes/i);
    const valid=await loadPublicCsv([a,distinct],{sampleFraction:1,maxRows:100});
    assert.equal(valid.rows.length,2);
  }finally{rmSync(d,{recursive:true,force:true});}
});
test('schedule-only sampled duplicate quarantine is outcome-blind',async()=>{
  const d=mkdtempSync(join(tmpdir(),'pilot-blind-dedup-'));
  try{
    const file=join(d,'bts.csv');
    const head='FlightDate,Reporting_Airline,Origin,Dest,CRSDepTime,Cancelled,DepDel15,DepDelay,Flight_Number_Reporting_Airline';
    const row=(n,c,flag,delay)=>['2024-01-05','AA','STL','BOS','0615',c,flag,delay,n].join(',');
    const variants=[
      [row(100,'0','0','0'),row(100,'0','0','0'),row(101,'0','0','0')],
      [row(100,'1','',''),row(100,'0','1','60'),row(101,'1','','')]
    ];
    for(const records of variants){
      for(const order of [records,[...records].reverse()]){
        writeFileSync(file,[head,...order].join('\n')+'\n');
        const x=await loadPublicCsv([file],{sampleFraction:1,maxRows:100,selectionMode:'SCHEDULE_ONLY_ALL_OUTCOMES'});
        assert.deepEqual(x.rows.map(r=>r.identity.split('|')[2]),['101']);
        assert.equal(x.audit.conflictingIdentities,null);
        assert.equal(x.audit.quarantinedSampledDuplicateIdentities,1);
        assert.equal(x.audit.fullPopulationDeduplicated,false);
      }
    }
  }finally{rmSync(d,{recursive:true,force:true});}
});
test('schedule-only quarantine sees sampled partial overlaps across distinct sources',async()=>{
  const d=mkdtempSync(join(tmpdir(),'pilot-partial-overlap-'));
  try{
    const a=join(d,'a.csv'),b=join(d,'b.csv');
    const head='FlightDate,Reporting_Airline,Origin,Dest,CRSDepTime,Cancelled,DepDel15,DepDelay,Flight_Number_Reporting_Airline';
    const row=(n,c,flag,delay)=>['2024-04-05','AA','STL','BOS','0615',c,flag,delay,n].join(',');
    writeFileSync(a,[head,row(100,'0','0','0'),row(101,'0','0','0')].join('\n')+'\n');
    for(const outcome of [['0','0','0'],['1','',''],['','','']]){
      writeFileSync(b,[head,row(100,...outcome),row(102,'0','0','0')].join('\n')+'\n');
      for(const paths of [[a,b],[b,a]]){
        const x=await loadPublicCsv(paths,{sampleFraction:1,maxRows:100,selectionMode:'SCHEDULE_ONLY_ALL_OUTCOMES'});
        assert.deepEqual(x.rows.map(r=>r.identity.split('|')[2]).sort(),['101','102']);
        assert.equal(x.audit.quarantinedSampledDuplicateIdentities,1);
        assert.equal(x.audit.conflictingIdentities,null);
        assert.equal(x.audit.sourceOutcomeAudit,null);
      }
    }
  }finally{rmSync(d,{recursive:true,force:true});}
});
test('schedule-only selected identity audit sees repeats outside the reservoir',async()=>{
  const dir=mkdtempSync(join(tmpdir(),'pilot-selected-audit-'));
  try{
    const file=join(dir,'bts.csv');
    const head='FlightDate,Reporting_Airline,Origin,Dest,CRSDepTime,Cancelled,DepDel15,DepDelay,Flight_Number_Reporting_Airline';
    const row=(c,d15,delay)=>['2024-01-05','AA','STL','BOS','0615',c,d15,delay,'100'].join(',');
    for(const records of [[row('0','0','0'),row('1','','')],[row('1','',''),row('0','1','60')]]){
      for(const order of [records,[...records].reverse()]){
        writeFileSync(file,[head,...order].join('\n')+'\n');
        const x=await loadPublicCsv([file],{sampleFraction:1,maxRows:1,selectionMode:'SCHEDULE_ONLY_ALL_OUTCOMES'});
        assert.equal(x.rows.length,0);
        assert.equal(x.audit.quarantinedSelectedIdentitiesWithFullSourceRepeat,1);
        assert.equal(x.audit.fullPopulationDeduplicated,false);
        assert.equal(x.audit.selectedIdentityAuditScope,'SELECTED_IDENTITIES_VS_ALL_VALID_SCHEDULE_SOURCE_ROWS');
      assert.equal(x.audit.deduplicationScope,'SELECTED_IDENTITIES_AGAINST_VALID_SOURCE_ROWS');
      }
    }
  }finally{rmSync(dir,{recursive:true,force:true});}
});
test('selected identity source audit spans distinct files outside the reservoir',async()=>{
  const dir=mkdtempSync(join(tmpdir(),'pilot-source-repeat-'));
  try{
    const a=join(dir,'a.csv'),b=join(dir,'b.csv');
    const head='FlightDate,Reporting_Airline,Origin,Dest,CRSDepTime,Cancelled,DepDel15,DepDelay,Flight_Number_Reporting_Airline';
    const row=(c,d,delay)=>['2024-01-05','AA','STL','BOS','0615',c,d,delay,'100'].join(',');
    writeFileSync(a,[head,row('0','0','0')].join('\n')+'\n');
    writeFileSync(b,[head,row('1','','')].join('\n')+'\n');
    for(const paths of [[a,b],[b,a]]){
      const x=await loadPublicCsv(paths,{sampleFraction:1,maxRows:1,selectionMode:'SCHEDULE_ONLY_ALL_OUTCOMES'});
      assert.equal(x.rows.length,0);
      assert.equal(x.audit.quarantinedSelectedIdentitiesWithFullSourceRepeat,1);
      assert.equal(x.audit.fullPopulationDeduplicated,false);
    }
  }finally{rmSync(dir,{recursive:true,force:true});}
});
