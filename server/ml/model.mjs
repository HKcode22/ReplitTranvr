// Public-BTS pilot model. This is NOT Phase-6B T-6h model parity.
import { createReadStream } from 'node:fs';
import { createHash } from 'node:crypto';
import readline from 'node:readline';
import {richSchedule,classifySourceColumn} from './rich-features.mjs';
import {expandScheduleTokens} from './feature-engineering.mjs';

export const MODEL_SCHEMA = 'travnr-public-bts-static-v1';
export const DIMENSIONS = 8192;

export function csvFields(line) {
  const out = []; let field = ''; let quoted = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (quoted && line[i + 1] === '"') { field += '"'; i++; }
      else quoted = !quoted;
    } else if (ch === ',' && !quoted) { out.push(field); field = ''; }
    else field += ch;
  }
  if (quoted) throw new Error('Malformed CSV: unclosed quoted field');
  out.push(field);
  return out;
}
function value(r, ...aliases) {
  for (const alias of aliases) {
    const s = r[alias.toLowerCase()];
    if (s !== undefined && s !== null && String(s).trim() !== '') return String(s).trim();
  }
  return '';
}
function binary(s) {
  if (/^1(?:\.0+)?$/.test(s)) return 1;
  if (/^0(?:\.0+)?$/.test(s)) return 0;
  return null;
}
export function normalizeFlight(raw) {
  const r = Object.fromEntries(Object.entries(raw).map(([k,v]) => [k.toLowerCase(),v]));
  const flightDate = value(r,'FlightDate','flight_date');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(flightDate))return null;
  const parsedDate=new Date(flightDate+'T00:00:00Z');
  if(!Number.isFinite(parsedDate.getTime())||parsedDate.toISOString().slice(0,10)!==flightDate)
    return null;
  const carrier = value(r,'Reporting_Airline','UniqueCarrier','OperatingCarrier').toUpperCase();
  const origin = value(r,'Origin').toUpperCase(), dest = value(r,'Dest','Destination').toUpperCase();
  if (!/^[A-Z0-9]{2,3}$/.test(carrier)||! /^[A-Z]{3}$/.test(origin)||! /^[A-Z]{3}$/.test(dest)||origin===dest)return null;
  const rawTime=value(r,'CRSDepTime','scheduled_departure_local_hhmm');
  if(!/^\d{1,4}$/.test(rawTime))return null; // a missing time is NOT midnight
  const t=rawTime.padStart(4,'0');
  const hh = Number(t.slice(0,-2)), mm = Number(t.slice(-2));
  if (!/^\d{4}$/.test(t) || hh > 23 || mm > 59) return null;
  const publishedDistance = value(r,'Distance');
  const distance = publishedDistance === '' ? NaN : Number(publishedDistance);
  const cancel = binary(value(r,'Cancelled'));
  const dep15 = binary(value(r,'DepDel15'));
  const rawDelay=value(r,'DepDelay');
  const depDelay=rawDelay===''?NaN:Number(rawDelay);
  // Published BTS delay minutes can include malformed/excessive numeric strings.
  // Do not convert an extreme finite value into a fake severe delay label.
  const extremeDelayMinutes=Number.isFinite(depDelay)&&(depDelay < -1440||depDelay>2880);
  const usableDelay=Number.isFinite(depDelay)&&!extremeDelayMinutes;
  const conflict=cancel===0&&dep15!==null&&usableDelay&&dep15!==Number(depDelay>=15);
  // Cancellation is a distinct outcome. The *pilot* target is a composite
  // disruption proxy: cancelled OR gate-departure delay >= 15 minutes.
  // Missing outcomes are NEVER converted to on-time negatives.
  let label = null;
  // A negative is known only when cancellation is explicitly 0.
  // An unknown cancellation field must NOT be interpreted as an on-time flight.
  if (conflict) label=null;
  else if (cancel === 1 || dep15 === 1) label = 1;
  else if (cancel === 0 && dep15 === 0) label = 0;
  else if (cancel === 0 && rawDelay !== '' && usableDelay)
    label = Number(depDelay >= 15);
  const day = new Date(flightDate + 'T00:00:00Z');
  const dow = day.getUTCDay();
  const month = day.getUTCMonth() + 1;
  const tokens = [
    'carrier:' + carrier, 'origin:' + origin, 'dest:' + dest,
    'route:' + origin + '-' + dest, 'month:' + month,
    'dow:' + dow, 'hour:' + hh, 'hourbin:' + Math.floor(hh/4),
    'distancebin:' + (Number.isFinite(distance) && distance >= 0 ? Math.floor(distance/250) : 'missing'),
  ];
  const identity = [flightDate,carrier,value(r,'Flight_Number_Reporting_Airline','FlightNum','Flight_Number'),origin,dest,t].join('|');
  // Retrospective outcomes are isolated from feature tokens. Delay severity is
  // observed only for known non-cancelled flights with consistent finite minutes.
  const operatedDelayMinutes=cancel===0&&!conflict&&usableDelay?depDelay:null;
  return { flightDate, identity, tokens, label, labelConflict:conflict,
    cancelled:cancel, delay15:dep15, operatedDelayMinutes, extremeDelayMinutes };
}
export function fnv32(str) {
  let h=2166136261;
  for(let i=0;i<str.length;i++) {h^=str.charCodeAt(i);h=Math.imul(h,16777619);}
  return h>>>0;
}
export function indexes(tokens,{featureVariant='BASELINE_9'}={}) {
  return [0, ...expandScheduleTokens(tokens,featureVariant).map(t => 1 + fnv32(t) % (DIMENSIONS-1))];
}
// Train-only collision accounting, not a new input feature or permission.
export function hashFootprint(rows,{featureVariant='BASELINE_9'}={}){
 const values=new Set();
 for(const r of rows)for(const token of expandScheduleTokens(r.tokens,featureVariant))values.add(token);
 const bins=new Set([...values].map(token=>1+fnv32(token)%(DIMENSIONS-1)));
 return {variant:featureVariant,fittedSourceRows:rows.length,uniqueInputTokens:values.size,
  uniqueHashBuckets:bins.size,collidingTokenCount:values.size-bins.size,
  hashDimensions:DIMENSIONS,collisionFraction:values.size?(values.size-bins.size)/values.size:null,
  trainOnly:true};
}
export function probability(weights,tokens,{featureVariant='BASELINE_9'}={}) {
  const ix=indexes(tokens,{featureVariant});
  let z=0; for(const i of ix) z+=weights[i]||0;
  return 1/(1+Math.exp(-Math.max(-30,Math.min(30,z))));
}
  const isDate=s=>{
    if(typeof s!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(s))return false;
    const day=new Date(s+'T00:00:00Z');
    return Number.isFinite(day.getTime())&&day.toISOString().slice(0,10)===s;
  };
export function datePartitions(rows,{trainThrough=null,validationThrough=null}={}) {
  if(!Array.isArray(rows)||rows.some(r=>!isDate(r?.flightDate)))
    throw new Error('Invalid flight date in chronological partition');
  const dates=[...new Set(rows.map(r=>r.flightDate))].sort();
  if(dates.length<31)throw new Error('Need at least 31 distinct flight dates');
  let trainEnd,validationEnd;
  let method;
  if(trainThrough!==null||validationThrough!==null){
    if(!isDate(trainThrough)||!isDate(validationThrough)||trainThrough>=validationThrough)
      throw new Error('Fixed chronological cutoffs require valid ordered trainThrough and validationThrough YYYY-MM-DD');
    trainEnd=trainThrough;validationEnd=validationThrough;
    method='FIXED_PROSPECTIVE_CUTOFFS';
  }else{
    const first=Math.floor(dates.length*20/31),second=Math.floor(dates.length*25/31);
    trainEnd=dates[first-1];validationEnd=dates[second-1];
    method='LEGACY_DATE_FRACTION';
  }
  const assignment=new Map(dates.map(d=>[d,d<=trainEnd?'train':d<=validationEnd?'validation':'test']));
  const train=dates.filter(d=>assignment.get(d)==='train');
  const val=dates.filter(d=>assignment.get(d)==='validation');
  const tst=dates.filter(d=>assignment.get(d)==='test');
  if(train.length<21||val.length<7||tst.length<7)
    throw new Error('Too few dates in one chronological partition; check complete months and cutoffs');
  return {assignment,boundaries:{
    method,trainThrough:trainEnd,validationThrough:validationEnd,
    trainStart:train[0],trainEnd:train[train.length-1],
    validationStart:val[0],validationEnd:val[val.length-1],
    testStart:tst[0],testEnd:tst[tst.length-1],days:dates.length,
    partitionDays:{train:train.length,validation:val.length,test:tst.length}
  }};
}
function seeded(seed=123456789) {
  let x=seed>>>0; return ()=>{x^=x<<13;x^=x>>>17;x^=x<<5;return (x>>>0)/4294967296;};
}
export function fit(rows,{epochs=5,featureVariant='BASELINE_9'}={}) {
  if(!Array.isArray(rows)||!rows.length||rows.some(r=>!r||
      (r.label!==0&&r.label!==1)||!Array.isArray(r.tokens)))
    throw new Error('Training requires observed binary labels and static feature tokens');
  if(!Number.isSafeInteger(epochs)||epochs<1||epochs>100)
    throw new Error('Bounded positive fitting epoch count required');
  const weights=new Float64Array(DIMENSIONS), rng=seeded();
  const order=rows.map((_,i)=>i);
  if(!rows.some(r=>r.label===0)||!rows.some(r=>r.label===1))
    throw new Error('Training partition needs both observed outcome classes');
  for(let ep=0;ep<epochs;ep++) {
    for(let i=order.length-1;i>0;i--) {const j=Math.floor(rng()*(i+1));[order[i],order[j]]=[order[j],order[i]];}
    const rate=0.09/Math.sqrt(ep+1);
    for(const k of order) {
      const row=rows[k], ix=indexes(row.tokens,{featureVariant}), p=probability(weights,row.tokens,{featureVariant}), delta=row.label-p;
      for(const feature of ix) weights[feature]+=rate*(delta-0.0001*weights[feature]);
    }
  }
  return Array.from(weights);
}
export function evaluate(rows,weights,{featureVariant='BASELINE_9'}={}) {
  if(!Array.isArray(rows)||!rows.length)
    throw new Error('Evaluation partition empty');
  let loss=0, brier=0, correct=0, positives=0;
  const pairs=[];
  for(const r of rows) {
    if(!r||(r.label!==0&&r.label!==1)||!Array.isArray(r.tokens))
      throw new Error('Evaluation requires observed binary labels and static feature tokens');
    const p=probability(weights,r.tokens,{featureVariant});
    if(!Number.isFinite(p)||p<0||p>1)
      throw new Error('Evaluation produced invalid model probability');
    loss-=r.label*Math.log(Math.max(p,1e-12))+(1-r.label)*Math.log(Math.max(1-p,1e-12));
    brier+=(p-r.label)**2;correct+=Number((p>=0.5)===Boolean(r.label));
    positives+=r.label; pairs.push({p,y:r.label});
  }
  if(!rows.length) throw new Error('Evaluation partition empty');
  pairs.sort((a,b)=>b.p-a.p);
  let tp=0, fp=0, ap=0, aucWins=0;
  // Integrate precision at distinct thresholds, independent of arbitrary order within ties.
  for(let i=0;i<pairs.length;){let j=i,pos=0,neg=0;while(j<pairs.length&&pairs[j].p===pairs[i].p){if(pairs[j].y)pos++;else neg++;j++;}tp+=pos;fp+=neg;ap+=pos*tp/(tp+fp);i=j;}
  // Mann-Whitney AUC, grouping tied predictions.
  let negBelow=0, wins=0;
  for(let i=pairs.length-1;i>=0;) {
    let j=i, pos=0,neg=0;
    while(j>=0&&pairs[j].p===pairs[i].p) {if(pairs[j].y)pos++;else neg++;j--;}
    wins+=pos*(negBelow+neg/2);negBelow+=neg;i=j;
  }
  const n=rows.length;
  return { rows:n, positives, prevalence:positives/n, brier:brier/n, logLoss:loss/n, accuracy05:correct/n,
    rocAuc:positives&&positives<n?wins/(positives*(n-positives)):null,
    averagePrecision:positives?ap/positives:null };
}

// Audit only retained reservoir identities against all valid schedule rows.
// Counts are bounded by maxRows; this is not full-population deduplication.
async function selectedIdentitySourceRepeats(manifests, rows) {
  const candidates=new Set(rows.map(r=>r.identity)), seen=new Set(), repeated=new Set();
  if(!candidates.size)return repeated;
  const allowed=new Set(['flightdate','flight_date','reporting_airline','uniquecarrier','operatingcarrier','origin','dest','destination','crsdeptime','scheduled_departure_local_hhmm','flight_number_reporting_airline','flightnum','flight_number']);
  for(const manifest of manifests){
    const sha=createHash('sha256'), input=createReadStream(manifest.filename);
    input.on('data',chunk=>sha.update(chunk));
    const lines=readline.createInterface({input,crlfDelay:Infinity});
    let headers=null;
    for await(const line of lines){
      if(!headers){headers=csvFields(line.replace(/^\uFEFF/,'')).map(x=>x.trim());continue;}
      if(!line.trim())continue;
      let fields;try{fields=csvFields(line);}catch{continue;}
      if(fields.length!==headers.length)continue;
      const raw={};
      for(let i=0;i<headers.length;i++)if(allowed.has(headers[i].toLowerCase()))raw[headers[i]]=fields[i];
      const row=normalizeFlight(raw);
      if(!row||(manifest.expectedMonth&&row.flightDate.slice(0,7)!==manifest.expectedMonth)||!row.identity.split('|')[2]||!candidates.has(row.identity))continue;
      if(seen.has(row.identity))repeated.add(row.identity);else seen.add(row.identity);
    }
    if(sha.digest('hex')!==manifest.sha256)throw new Error('BTS source bytes changed during selected-identity audit: '+manifest.filename);
  }
  if(seen.size!==candidates.size)throw new Error('Selected identity missing during source audit');
  return repeated;
}
// When a later historical test period is genuinely masked, the model loader
// may parse CSV structure for schedule identity, but must NEVER normalize
// outcome/actual-operation columns in the reserved period.
export const SOURCE_SCHEDULE_ONLY_COLUMNS=new Set([
 'flightdate','flight_date','reporting_airline','uniquecarrier','operatingcarrier',
 'origin','dest','destination','crsdeptime','scheduled_departure_local_hhmm',
 'flight_number_reporting_airline','flightnum','flight_number','distance'
]);
export async function loadPublicCsv(paths,{sampleFraction=0.2,maxRows=150000,
 includeResearchFeatures=false,selectionMode='COMPOSITE_LABELED',
 auditThrough=null,sealedOutcomeFrom=null,originHubCensus=null}={}) {
  if(!['COMPOSITE_LABELED','SCHEDULE_ONLY_ALL_OUTCOMES'].includes(selectionMode))
    throw Error('Unknown historical sampling/eligibility mode');
  // Family research samples schedules BEFORE using outcome availability,
  // including unknown/null outcomes; each family later applies its own label
  // eligibility. Legacy composite training retains its frozen selection.
  const scheduleOnly=selectionMode==='SCHEDULE_ONLY_ALL_OUTCOMES';
  // Development-only raw-source outcome audit: do not summarize protected
  // month labels. This census precedes the reservoir and is never a predictor.
  if(auditThrough!==null&&!isDate(auditThrough))
    throw Error('Invalid development-only outcome audit cutoff');
  if(sealedOutcomeFrom!==null&&(!isDate(sealedOutcomeFrom)||
    selectionMode!=='SCHEDULE_ONLY_ALL_OUTCOMES'||
    auditThrough!==null&&auditThrough>=sealedOutcomeFrom))
    throw Error('Masked outcomes require schedule-only selection and a later untouched time window');
  if(!Number.isSafeInteger(maxRows)||maxRows<1)
    throw Error('maxRows must be a positive safe integer');
  if(!Number.isFinite(sampleFraction)||sampleFraction<=0||sampleFraction>1)throw new Error('sampleFraction must be a finite number in (0, 1]');
  // E04 optional outcome-blind full original-source hub identity census,
  // counted BEFORE national reservoir sampling, never serialized as raw IDs.
  if(originHubCensus!==null&&(
    !scheduleOnly||!originHubCensus||!Array.isArray(originHubCensus.hubs)||
    originHubCensus.hubs.length<1||originHubCensus.hubs.length>25||
    new Set(originHubCensus.hubs).size!==originHubCensus.hubs.length||
    originHubCensus.hubs.some(h=>typeof h!=='string'||!/^[A-Z]{3}$/.test(h))||
    !Number.isSafeInteger(originHubCensus.maxDistinct)||
    originHubCensus.maxDistinct<1||originHubCensus.maxDistinct>1000000))
    throw Error('Invalid bounded schedule-only origin census configuration');
  const originHubTotals=originHubCensus===null?null:Object.fromEntries(
    originHubCensus.hubs.map(h=>[h,{eligibleOriginalRows:0,distinctOriginalIdentities:0,repeatedOriginalRows:0}]));
  const originHubSeen=originHubCensus===null?null:new Set();
  const rng=seeded(20261216), rows=[]; let seen=0, parsed=0, excluded=0, unlabeled=0, missingFlightNumber=0,malformedRows=0,labelConflicts=0,wrongSourceMonth=0;
  const sourceOutcomeByMonth={};
  const manifests=[];
  // Reject repeated complete source bytes; this is not row-overlap deduplication.
  const sourceHashes=new Map();
  for(const path of paths) {
    const sha=createHash('sha256');
    for await (const chunk of createReadStream(path)) sha.update(chunk);
    const expectedSourceSha256=sha.digest('hex');
    if(sourceHashes.has(expectedSourceSha256))throw new Error('Duplicate source bytes: '+path+' and '+sourceHashes.get(expectedSourceSha256));
    sourceHashes.set(expectedSourceSha256,path);
    // The first source fingerprint alone is insufficient: the underlying
    // file could change before the second stream feeds the training parser.
    const parsedSourceHash=createHash('sha256');
    const input=createReadStream(path);
    input.on('data',chunk=>parsedSourceHash.update(chunk));
    const lines=readline.createInterface({input,crlfDelay:Infinity});
    let headers=null, fileLines=0, columnProbeRows=0, nonblank=[], dateColumn=-1;
    const monthMatch=/(?:^|\/)bts_(\d{4})_(\d{2})\.csv$/.exec(path);
    const expectedMonth=monthMatch?monthMatch[1]+'-'+monthMatch[2]:null;
    const quality={invalidSchedule:0,malformedRows:0,wrongSourceMonth:0,missingFlightNumber:0,unknownLabel:0,conflictingLabel:0,eligible:0,selectedBeforeReservoir:0,missingDistance:0};
    for await (const line of lines) {
      if(!headers) {
        headers=csvFields(line.replace(/^\uFEFF/,'')).map(x=>x.trim());
        nonblank=headers.map(()=>0);
        const observed=headers.map(x=>x.toLowerCase());
        const columns=new Set(observed);
        dateColumn=observed.indexOf('flightdate');
        if(columns.size!==observed.length)throw new Error('Duplicate BTS CSV columns in '+path);
        for(const required of ['flightdate','origin','dest','crsdeptime','cancelled']) {
          if(!columns.has(required))throw new Error('Missing required BTS column '+required+' in '+path);
        }
        if(!['reporting_airline','uniquecarrier','operatingcarrier'].some(c=>columns.has(c)))
          throw new Error('Missing reporting carrier identity in '+path);
        if(!['depdel15','depdelay'].some(c=>columns.has(c)))
          throw new Error('Missing departure outcome labels in '+path);
        continue;
      }
      if(!line.trim())continue;
      fileLines++;
      parsed++;
      let fields;
      try{fields=csvFields(line);}catch{excluded++;malformedRows++;quality.malformedRows++;continue;}
      if(fields.length!==headers.length){excluded++;malformedRows++;quality.malformedRows++;continue;}
      if(includeResearchFeatures&&expectedMonth&&expectedMonth<='2026-06'&&columnProbeRows<1000){columnProbeRows++;for(let i=0;i<fields.length;i++)if(fields[i].trim())nonblank[i]++;}
      // During reserved July–October, keep only the original published
      // schedule/identity fields BEFORE normalization. Even the in-memory
      // cleaned row cannot contain the actual postflight outcomes.
      const masked=sealedOutcomeFrom!==null&&fields[dateColumn]>=sealedOutcomeFrom;
      const raw=Object.fromEntries(headers.map((h,i)=>[h,
        masked&&!SOURCE_SCHEDULE_ONLY_COLUMNS.has(h.toLowerCase())?'':(fields[i]||'')]));
      const row=normalizeFlight(raw);
      if(!row){excluded++;quality.invalidSchedule++;continue;}
      if(expectedMonth&&row.flightDate.slice(0,7)!==expectedMonth){excluded++;wrongSourceMonth++;quality.wrongSourceMonth++;continue;}
      // Reporting flight number is required to establish a defensible source-row
      // identity for deduplication. A blank number would collapse unrelated
      // same-route/same-time flights into one invented identity.
      if(!row.identity.split('|')[2]){excluded++;missingFlightNumber++;quality.missingFlightNumber++;continue;}
      if(auditThrough!==null&&row.flightDate<=auditThrough){
        const month=row.flightDate.slice(0,7);
        const q=sourceOutcomeByMonth[month]||{
          validScheduleIdentityRows:0,knownCancellation:0,cancelled:0,
          knownOperatedDelay:0,unknownOperatedDelay:0,unknownCancellation:0,
          compositeLabelKnown:0,contradictoryReportedDelay15:0,
          rejectedExtremeDelayMinutes:0,distanceMissing:0
        };
        q.validScheduleIdentityRows++;
        if(row.cancelled===null)q.unknownCancellation++;
        else {q.knownCancellation++;if(row.cancelled===1)q.cancelled++;}
        if(row.cancelled===0){
          if(row.operatedDelayMinutes===null)q.unknownOperatedDelay++;
          else q.knownOperatedDelay++;
        }
        if(row.label!==null)q.compositeLabelKnown++;
        if(row.labelConflict)q.contradictoryReportedDelay15++;
        if(row.extremeDelayMinutes)q.rejectedExtremeDelayMinutes++;
        if(row.tokens.includes('distancebin:missing'))q.distanceMissing++;
        sourceOutcomeByMonth[month]=q;
      }
      if(!scheduleOnly&&row.label===null){
        unlabeled++;quality.unknownLabel++;
        if(row.labelConflict){labelConflicts++;quality.conflictingLabel++;}
        continue;
      }
      // In SCHEDULE_ONLY_ALL_OUTCOMES this count means valid schedule+flight
      // identity, NOT 'event label known'. No April target prevalence/coverage
      // is reported or used to select a row.
      quality.eligible++;
      if(originHubTotals!==null){
        const hub=row.tokens.find(t=>t.startsWith('origin:'))?.slice(7);
        if(Object.hasOwn(originHubTotals,hub)){
          const b=originHubTotals[hub];
          b.eligibleOriginalRows++;
          if(originHubSeen.has(row.identity))b.repeatedOriginalRows++;
          else {
            originHubSeen.add(row.identity);b.distinctOriginalIdentities++;
            if(originHubSeen.size>originHubCensus.maxDistinct)
              throw Error('Original origin census identity bound exceeded; HOLD, not partial');
          }
        }
      }
      if(row.tokens.includes('distancebin:missing'))quality.missingDistance++;
      // Uniform deterministic reservoir across ALL provided dates/files;
      // a cap does not silently favor the earliest month.
      if(rng()>sampleFraction)continue;
      seen++;quality.selectedBeforeReservoir++;
      if(rows.length<maxRows){if(includeResearchFeatures&&row.flightDate<='2026-06-30')row.rich=richSchedule(raw);rows.push(row);}
      else {const ix=Math.floor(rng()*seen);if(ix<maxRows){if(includeResearchFeatures&&row.flightDate<='2026-06-30')row.rich=richSchedule(raw);rows[ix]=row;}}
    }
    if(!headers)throw Error('Empty BTS CSV '+path);
    const parsedSourceSha256=parsedSourceHash.digest('hex');
    if(parsedSourceSha256!==expectedSourceSha256)
      throw Error('BTS source bytes changed between manifest fingerprint and parsed training read: '+path);
    if(quality.invalidSchedule+quality.malformedRows+quality.wrongSourceMonth+quality.missingFlightNumber+quality.unknownLabel+quality.eligible!==fileLines)throw Error('Source accounting mismatch '+path);
    manifests.push({filename:path,sha256:parsedSourceSha256,rawRows:fileLines,expectedMonth,quality,...(includeResearchFeatures?{columnProbeRows,columns:headers.map((name,i)=>({name,classification:classifySourceColumn(name),nonblankInPrefix:columnProbeRows?nonblank[i]:null}))}:{})});
  }
  // This is sampled-row only, not full-population deduplication. For the
  // schedule-only cohort quarantine every repeated sampled identity without
  // comparing outcomes: target differences must not decide cohort membership.
  // Legacy composite-labelled mode retains its conflict-based policy.
  // Tombstones prevent later records from restoring a quarantined identity.
  const dedup=new Map();let conflictingIdentities=0,quarantinedSampledDuplicateIdentities=0;
  const signature=x=>JSON.stringify([x.tokens,x.label,x.cancelled,x.labelConflict,
    x.delay15,x.operatedDelayMinutes,x.extremeDelayMinutes,x.rich??null]);
  for(const row of rows){
    if(!dedup.has(row.identity)){dedup.set(row.identity,row);continue;}
    const prior=dedup.get(row.identity);
    if(scheduleOnly){
      if(prior!==null){dedup.set(row.identity,null);quarantinedSampledDuplicateIdentities++;}
      continue;
    }
    if(prior!==null&&signature(prior)!==signature(row)){
      dedup.set(row.identity,null);conflictingIdentities++;
    }
  }
  const sourceRepeats=scheduleOnly?await selectedIdentitySourceRepeats(manifests,rows):new Set();
  return {rows:[...dedup.values()].filter(Boolean).filter(r=>!sourceRepeats.has(r.identity)),
     audit:{parsed,excluded,unlabeled,missingFlightNumber,malformedRows,labelConflicts,wrongSourceMonth,
      selectionMode,
      originHubCensus:originHubTotals===null?null:{
        scope:'ALL_ORIGINAL_ELIGIBLE_SCHEDULE_IDENTITIES_BEFORE_RESERVOIR',
        countedBeforeSampling:true,sourceOutcomeSelectionPerformed:false,
        originHubs:[...originHubCensus.hubs],maxDistinct:originHubCensus.maxDistinct,
        byHub:originHubTotals,
        eligibleOriginalHubRows:Object.values(originHubTotals).reduce((n,b)=>n+b.eligibleOriginalRows,0),
        distinctOriginalHubIdentities:originHubSeen.size,
        repeatedOriginalHubRows:Object.values(originHubTotals).reduce((n,b)=>n+b.repeatedOriginalRows,0),
        sourceAsOfReceiptVerified:false,allProviderSourcesCovered:false
      },
      sourceOutcomeAudit:auditThrough===null?null:{
        scope:'UNSAMPLED_RAW_VALID_SCHEDULE_IDENTITIES_DEVELOPMENT_ONLY',
        auditedThrough:auditThrough,
        byServiceMonth:Object.fromEntries(Object.entries(sourceOutcomeByMonth).sort(([a],[b])=>a.localeCompare(b))),
        protectedHoldoutOutcomesAudited:false
      },
      eligibleWithObservedLabel:scheduleOnly?null:parsed-excluded-unlabeled,
      scheduleIdentityEligible:parsed-excluded-unlabeled,
      outcomeSelectionPerformed:!scheduleOnly,
      selectedBeforeReservoir:seen,sampledBeforeDedup:rows.length,
      deduplicationScope:scheduleOnly?'SELECTED_IDENTITIES_AGAINST_VALID_SOURCE_ROWS':'SAMPLED_ROWS_ONLY',fullPopulationDeduplicated:false,
      duplicatedSampledIdentities:rows.length-dedup.size,
      conflictingIdentities:scheduleOnly?null:conflictingIdentities,
      quarantinedSampledDuplicateIdentities:scheduleOnly?quarantinedSampledDuplicateIdentities:null,
      selectedIdentityAuditScope:scheduleOnly?'SELECTED_IDENTITIES_VS_ALL_VALID_SCHEDULE_SOURCE_ROWS':null,
      quarantinedSelectedIdentitiesWithFullSourceRepeat:scheduleOnly?sourceRepeats.size:null,
      deduplicationPolicy:scheduleOnly?'QUARANTINE_REPEATED_IDENTITY_OUTCOME_BLIND':'QUARANTINE_CONFLICTING_NORMALIZED_FIELDS'},
    sources:manifests};
}
