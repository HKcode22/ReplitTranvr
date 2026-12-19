// Training-only empirical operated gate-departure delay quantiles.
// Not quantile regression, a T-minus prediction, physical sensor gate-out,
// or a usable commercial alert. No validation/test delay is ever fitted.
import {parseFrozenScheduleTokens} from './schedule-tokens.mjs';
export const OPERATED_QUANTILE_SCHEMA='travnr-pilot-train-only-operated-quantiles-v1';
const TAUS=[0.10,0.50,0.90];
const MAX_DELAY=2880,MIN_DELAY=-1440;
function observedDelay(row){
 // Cancellation=1 is NEVER an operated flight. Unknown cancellation/delay
 // may not become early or zero-minute observations.
 if(row?.cancelled!==0||typeof row.operatedDelayMinutes!=='number'||
  !Number.isFinite(row.operatedDelayMinutes)||
  row.operatedDelayMinutes<MIN_DELAY||row.operatedDelayMinutes>MAX_DELAY)return null;
 return row.operatedDelayMinutes;
}
function nearestRank(sorted,tau){return sorted[Math.max(0,Math.ceil(tau*sorted.length)-1)];}
function summarize(a){
 a.sort((x,y)=>x-y);
 return {n:a.length,q10:nearestRank(a,TAUS[0]),median:nearestRank(a,TAUS[1]),
  q90:nearestRank(a,TAUS[2])};
}
function append(map,key,minutes){
 const values=map.get(key)||[];values.push(minutes);map.set(key,values);
}
export function fitTrainOnlyOperatedQuantiles(rows,{minimumCarrierRows=30,minimumRouteRows=20}={}){
 if(!Array.isArray(rows)||rows.length<25||!Number.isSafeInteger(minimumCarrierRows)||
   !Number.isSafeInteger(minimumRouteRows)||minimumCarrierRows<2||minimumRouteRows<2)
  throw Error('Bounded historical train rows and fixed support policy required');
 const all=[],byCarrier=new Map(),byRoute=new Map();
 let excludedCancelledOrUnknown=0;
 for(const row of rows){
  const f=parseFrozenScheduleTokens(row.tokens);
  const minutes=observedDelay(row);
  if(minutes===null){excludedCancelledOrUnknown++;continue;}
  all.push(minutes);
  append(byCarrier,f.carrier,minutes);
  append(byRoute,f.carrier+'|'+f.route,minutes);
 }
 if(all.length<25)throw Error('Too few observed operated-delay training outcomes');
 const supported=(map,min)=>Object.fromEntries([...map.entries()]
  .filter(([,a])=>a.length>=min).sort(([a],[b])=>a.localeCompare(b))
  .map(([name,rows])=>[name,summarize(rows)]));
 const global=summarize(all);
 return {schema:OPERATED_QUANTILE_SCHEMA,
  method:'EMPIRICAL_NEAREST_RANK_STATIC_SCHEDULE_REFERENCE',
  status:'TRAIN_ONLY_HISTORICAL_REFERENCE_NOT_QUANTILE_REGRESSION',
  trainingRows:rows.length,eligibleOperatedRows:all.length,
  excludedCancelledOrUnknown,
  trainingOnly:true,asOfTMinusQualified:false,customerReady:false,
  minimumSupport:{carrier:minimumCarrierRows,route:minimumRouteRows},
  global,carriers:supported(byCarrier,minimumCarrierRows),
  carrierRoutes:supported(byRoute,minimumRouteRows)};
}
export function scoreTrainOnlyOperatedQuantiles(model,tokens){
 if(model?.schema!==OPERATED_QUANTILE_SCHEMA||model.trainingOnly!==true||
  model.customerReady!==false||model.asOfTMinusQualified!==false||
  model.status!=='TRAIN_ONLY_HISTORICAL_REFERENCE_NOT_QUANTILE_REGRESSION'||
  !model.global||!model.carriers||!model.carrierRoutes)
  throw Error('Unapproved or incomplete operated-delay quantile reference');
 const f=parseFrozenScheduleTokens(tokens);
 const route=model.carrierRoutes[f.carrier+'|'+f.route],carrier=model.carriers[f.carrier];
 const level=route?'CARRIER_ROUTE_TRAIN_REFERENCE':carrier?'CARRIER_TRAIN_REFERENCE':'GLOBAL_TRAIN_REFERENCE';
 const selected=route||carrier||model.global;
 if(!Number.isSafeInteger(selected.n)||selected.n<1||!Number.isFinite(selected.q10)||
    !Number.isFinite(selected.median)||!Number.isFinite(selected.q90)||
    selected.q10>selected.median||selected.median>selected.q90)
  throw Error('Invalid ordered train-only reference quantiles');
 return {status:'HISTORICAL_QUANTILE_REFERENCE_ONLY',method:model.method,
  supportLevel:level,supportRows:selected.n,
  quantiles:{q10:selected.q10,median:selected.median,q90:selected.q90},
  trainedOnly:true,quantileRegressionFitted:false,asOfTMinusQualified:false,
  customerReady:false};
}
function pinball(y,q,tau){return y>=q?tau*(y-q):(1-tau)*(q-y);}
export function evaluateTrainOnlyOperatedQuantiles(model,rows){
 if(!Array.isArray(rows)||!rows.length)throw Error('Observed development cohort required');
 let accepted=0,excluded=0;
 const sums={q10:0,median:0,q90:0},globalSums={q10:0,median:0,q90:0};
 const empirical={q10:0,median:0,q90:0};
 const coverage={CARRIER_ROUTE_TRAIN_REFERENCE:0,CARRIER_TRAIN_REFERENCE:0,GLOBAL_TRAIN_REFERENCE:0};
 for(const row of rows){
  const f=parseFrozenScheduleTokens(row.tokens);
  const y=observedDelay(row);
  if(y===null){excluded++;continue;}
  accepted++;
  const s=scoreTrainOnlyOperatedQuantiles(model,row.tokens);
  coverage[s.supportLevel]++;
  for(const [key,tau] of [['q10',0.1],['median',0.5],['q90',0.9]]){
   const q=s.quantiles[key],g=model.global[key];
   sums[key]+=pinball(y,q,tau);globalSums[key]+=pinball(y,g,tau);
   empirical[key]+=Number(y<=q);
  }
 }
 if(!accepted)throw Error('No observed operated-delay outcomes for development quantile audit');
 const scale=obj=>Object.fromEntries(Object.entries(obj).map(([k,v])=>[k,v/accepted]));
 const observed=scale(sums),global=scale(globalSums);
 return {schema:'travnr-pilot-operated-quantile-audit-v1',
  status:'HISTORICAL_OPERATED_DELAY_DEVELOPMENT_ONLY',
  eligibleOperatedRows:accepted,excludedCancelledOrUnknown:excluded,
  conditionalOnKnownOperation:true,
  method:model.method,coverage,
  meanPinballLoss:observed,globalTrainReferencePinballLoss:global,
  pinballImprovementVersusGlobal:Object.fromEntries(
   Object.keys(observed).map(k=>[k,global[k]-observed[k]])),
  observedCumulativeCoverage:scale(empirical),
  note:'Retrospective validation of empirical train-only quantiles, not independent T-minus predictions or quantile regression; intervals do not promise calibrated future coverage.',
  holdoutEvaluated:false,customerReady:false,promotionAllowed:false};
}
