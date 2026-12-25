// Real capture clock for strictly prospective, anonymous schedule-only research.
// This records what the operator entered NOW; it does not authenticate the schedule,
// assert airline receipt, capture weather, know tail assignment or produce an alert.
import {openSync,writeSync,fsyncSync,closeSync,mkdirSync,lstatSync,fstatSync,unlinkSync} from 'node:fs';
import {dirname,resolve} from 'node:path';
import {constants} from 'node:fs';
import {assertPrivateJournalAppendCapacity} from './prospective-journal-policy.mjs';
const UTC=/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?Z$/;
const IATA=/^[A-Z]{3}$/;
const WINDOWS=Object.freeze([{name:'T_MINUS_24',ms:24*3600_000},
 {name:'T_MINUS_6',ms:6*3600_000},
 {name:'T_MINUS_2',ms:2*3600_000},{name:'T_MINUS_90',ms:90*60_000}]);
function exactKeys(obj,allowed,name){
 if(!obj||typeof obj!=='object'||Array.isArray(obj)||
    Object.keys(obj).some(key=>!allowed.includes(key)))
  throw Error(name+' contains unsupported fields; passenger and booking records are forbidden');
}
function dateMs(x,label){
 if(typeof x!=='string'||!UTC.test(x))throw Error(label+' must be exact UTC Z timestamp');
 const d=new Date(x);
 if(!Number.isFinite(d.getTime())||d.toISOString().slice(0,19)!==x.slice(0,19))
  throw Error(label+' invalid UTC timestamp');
 return d.getTime();
}
export function validateScheduledFlight(input){
 exactKeys(input,['schema','flight','sourceKind'], 'snapshot');
 if(input.schema!=='travnr-pilot-schedule-capture-v1')throw Error('Unknown schema');
 if(input.sourceKind!=='MANUAL_OPERATOR_ENTRY'&&input.sourceKind!=='SYNTHETIC_EXAMPLE')
  throw Error('Only manual or explicitly synthetic schedule input supported');
 const f=input.flight;
 exactKeys(f,['operatingCarrier','flightNumber','origin','dest','scheduledDepartureUtc'], 'flight');
 if(!['operatingCarrier','flightNumber','origin','dest'].every(k=>typeof f[k]==='string')||
   !/^[A-Z0-9]{2,3}$/.test(f.operatingCarrier)||!/^[0-9]{1,4}$/.test(f.flightNumber)||Number(f.flightNumber)===0||
   !IATA.test(f.origin)||!IATA.test(f.dest)||f.origin===f.dest)
  throw Error('Invalid anonymous operating-leg schedule');
 dateMs(f.scheduledDepartureUtc,'scheduledDepartureUtc');
 return f;
}
export function prospectiveObservation(input,now=new Date()){
 const f=validateScheduledFlight(input);
 if(!(now instanceof Date)||!Number.isFinite(now.getTime()))throw Error('Invalid system capture clock');
 const observedUtc=now.toISOString();
 const remainingMs=dateMs(f.scheduledDepartureUtc,'scheduledDepartureUtc')-now.getTime();
 if(remainingMs<=0||remainingMs>31*24*3600_000)throw Error('Flight must be in future <=31 days');
 // +/-15 minutes is a predeclared *capture density diagnostic*, not an
 // actual T-minus eligibility or scientifically accepted forecast issue.
 const near=WINDOWS.filter(w=>Math.abs(remainingMs-w.ms)<=15*60_000).map(w=>w.name);
 return {schema:'travnr-pilot-prospective-observation-v1',
  observedAtUtc:observedUtc,flight:{...f},sourceKind:input.sourceKind,
  sourceReceiptProven:false,sourceIssueProven:false,actualScheduleVersionProven:false,
  providerCallMade:false,qualifiedTMinusForecast:false,
  horizonWindowCandidates:near,remainingMinutes:Number((remainingMs/60000).toFixed(3)),
  observationClass:'MANUAL_SCHEDULE_SNAPSHOT_UNQUALIFIED',
  labelAvailable:false,modelInferencePerformed:false,
  customerReady:false};
}

const OBSERVATION_FIELDS=['schema','observedAtUtc','flight','sourceKind','sourceReceiptProven',
 'sourceIssueProven','actualScheduleVersionProven','providerCallMade',
 'qualifiedTMinusForecast','horizonWindowCandidates','remainingMinutes','observationClass',
 'labelAvailable','modelInferencePerformed','customerReady'];
const sameValue=(a,b)=>JSON.stringify(a)===JSON.stringify(b);

// One fail-closed validation path shared by the writer and the read-only auditor.
// A caller cannot bypass the CLI's PII/source-receipt guard by importing the writer.
export function validateProspectiveObservation(record){
 if(!record||typeof record!=='object'||Array.isArray(record)||
    Object.keys(record).sort().join('|')!==OBSERVATION_FIELDS.slice().sort().join('|'))
  throw Error('Observation envelope wrong shape or has extra fields');
 if(record.schema!=='travnr-pilot-prospective-observation-v1')
  throw Error('Unknown prospective observation schema');
 for(const key of ['sourceReceiptProven','sourceIssueProven','actualScheduleVersionProven',
  'providerCallMade','qualifiedTMinusForecast','labelAvailable','modelInferencePerformed','customerReady'])
  if(record[key]!==false)throw Error(key+' is falsely asserted true');
 if(record.observationClass!=='MANUAL_SCHEDULE_SNAPSHOT_UNQUALIFIED')
  throw Error('Cannot relabel unqualified manual schedule observation');
 if(!Number.isFinite(record.remainingMinutes))throw Error('Invalid remainingMinutes');
 if(typeof record.observedAtUtc!=='string'||!record.observedAtUtc.endsWith('Z'))
  throw Error('No UTC capture clock');
 const observed=new Date(record.observedAtUtc);
 if(!Number.isFinite(observed.getTime())||observed.toISOString()!==record.observedAtUtc)
  throw Error('Uncanonical capture UTC timestamp');
 const canonical=prospectiveObservation({
  schema:'travnr-pilot-schedule-capture-v1',flight:record.flight,sourceKind:record.sourceKind
 },observed);
 for(const key of ['horizonWindowCandidates','remainingMinutes','observationClass','flight','sourceKind'])
  if(!sameValue(record[key],canonical[key]))
   throw Error(key+' differs from clock-derived schedule');
 return canonical;
}

// Serialize cooperating local writers before checking capacity. A stale
// lease is a HOLD, never automatically stolen; this is not a distributed lock.
function acquireJournalAppendLease(path){
 const lock=path+'.append.lock';
 let fd;
 try{fd=openSync(lock,'wx',0o600)}
 catch(e){if(e.code==='EEXIST')throw Error('PRIVATE_JOURNAL_APPEND_LEASE_HELD');throw e}
 const original=fstatSync(fd);
 return ()=>{
  try{
   let current;
   try{current=lstatSync(lock)}catch(e){if(e.code!=='ENOENT')throw e}
   if(current&&current.ino===original.ino&&current.dev===original.dev&&!current.isSymbolicLink())
    unlinkSync(lock);
  }finally{closeSync(fd)}
 };
}

export function appendProspectiveObservation(observation,{file='pilot-private/prospective-observations.jsonl'}={}){
 const verified=validateProspectiveObservation(observation);
 const line=JSON.stringify(verified)+'\n';
 const bytes=Buffer.byteLength(line);
 if(bytes>2048)throw Error('Snapshot envelope too large');
 const path=resolve(file);
 const dir=dirname(path);
 mkdirSync(dir,{recursive:true,mode:0o700});
 const release=acquireJournalAppendLease(path);
 try{
  try{if(lstatSync(path).isSymbolicLink())throw Error('Refusing symlink snapshot log')}catch(e){if(e.code!=='ENOENT')throw e}
  const fd=openSync(path,constants.O_WRONLY|constants.O_APPEND|constants.O_CREAT|constants.O_NOFOLLOW|constants.O_NONBLOCK,0o600);
  try{
   const stats=fstatSync(fd);
   if(!stats.isFile()||(stats.mode&0o077)!==0||stats.nlink!==1)
    throw Error('Refusing non-private or non-regular snapshot log (including multiple links)');
   assertPrivateJournalAppendCapacity(stats.size,bytes);
   const written=writeSync(fd,line);
   if(written!==bytes)throw Error('Incomplete snapshot write');
   fsyncSync(fd);
  }finally{closeSync(fd)}
 }finally{release()}
 return {status:'LOCAL_PROSPECTIVE_SNAPSHOT_APPENDED',path,observedAtUtc:verified.observedAtUtc,
   horizonWindowCandidates:verified.horizonWindowCandidates,qualifiedTMinusForecast:false};
}
