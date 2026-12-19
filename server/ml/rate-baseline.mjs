// Train-only hierarchical, smoothed schedule-rate comparator, NOT an alert model.
// Before inspecting development data, fix group levels and smoothing strengths.
// No cancellation/delay outcomes, revised schedule, final tail, weather or POST
// fields are read from scoring inputs: only frozen historical schedule tokens.
const CARRIER_STRENGTH=200;
const CARRIER_ROUTE_STRENGTH=75;
const keys=['carrier','origin','dest','route','month','dow','hour','hourbin','distancebin'];
function fields(tokens){
 if(!Array.isArray(tokens)||tokens.length!==keys.length)throw Error('Frozen schedule tokens required');
 const data={};
 for(const token of tokens){
  if(typeof token!=='string')throw Error('Invalid schedule token');
  const at=token.indexOf(':'),k=token.slice(0,at);
  if(at<1||!keys.includes(k)||Object.hasOwn(data,k)||!token.slice(at+1))
   throw Error('Unknown or repeated schedule feature');
  data[k]=token.slice(at+1);
 }
 if(keys.some(k=>!Object.hasOwn(data,k))||data.route!==data.origin+'-'+data.dest)
  throw Error('Incomplete or mismatched schedule input');
 return data;
}
function add(groups,key,label){
 const item=groups.get(key)||{n:0,positives:0};
 item.n++;item.positives+=label;groups.set(key,item);
}
function bayesRate(item,prior,strength){
 return ((item?.positives||0)+strength*prior)/((item?.n||0)+strength);
}
export function fitTrainOnlyScheduleRates(rows){
 if(!Array.isArray(rows)||rows.length<25)throw Error('Insufficient training-only eligible rows');
 let positives=0;
 const carrier=new Map(),carrierRoute=new Map();
 for(const row of rows){
  if(row?.label!==0&&row?.label!==1)throw Error('Only observed train labels permitted');
  const f=fields(row.tokens);
  positives+=row.label;
  add(carrier,f.carrier,row.label);
  add(carrierRoute,f.carrier+'|'+f.route,row.label);
 }
 if(positives===0||positives===rows.length)throw Error('Training needs both event classes');
 return {status:'TRAIN_ONLY_SMOOTHED_RATE_COMPARATOR',method:'Carrier then carrier-route with fixed train-only Beta smoothing',
  trainRows:rows.length,trainEvents:positives,trainPrevalence:positives/rows.length,
  carrier,carrierRoute,carrierStrength:CARRIER_STRENGTH,carrierRouteStrength:CARRIER_ROUTE_STRENGTH,
  trainedOnly:true,customerReady:false};
}
export function scheduleRatePrediction(model,tokens){
 if(model?.status!=='TRAIN_ONLY_SMOOTHED_RATE_COMPARATOR'||model.trainedOnly!==true||
    model.customerReady!==false)throw Error('Unsupported or promoted research comparator');
 const f=fields(tokens);
 const key=f.carrier+'|'+f.route;
 const c=model.carrier.get(f.carrier),route=model.carrierRoute.get(key);
 const pCarrier=bayesRate(c,model.trainPrevalence,CARRIER_STRENGTH);
 const p=bayesRate(route,pCarrier,CARRIER_ROUTE_STRENGTH);
 return {score:p,level:route?'CARRIER_ROUTE_TRAIN_SUPPORT':c?'CARRIER_TRAIN_SUPPORT':'GLOBAL_TRAIN_PREVALENCE'};
}
export function evaluateTrainOnlyScheduleRates(model,development){
 if(!Array.isArray(development)||!development.length)throw Error('Development comparison required');
 let positives=0,brier=0,logLoss=0;
 const coverage={CARRIER_ROUTE_TRAIN_SUPPORT:0,CARRIER_TRAIN_SUPPORT:0,GLOBAL_TRAIN_PREVALENCE:0};
 for(const row of development){
  if(row?.label!==0&&row?.label!==1)throw Error('Observed development labels only');
  const pred=scheduleRatePrediction(model,row.tokens),p=pred.score;
  brier+=(p-row.label)**2;
  logLoss-=row.label*Math.log(p)+(1-row.label)*Math.log(1-p);
  positives+=row.label;
  coverage[pred.level]++;
 }
 return {method:model.method,source:'TRAIN_ONLY_SCHEDULE_FIELDS',
  comparedOn:development.length,positives,trainPrevalence:model.trainPrevalence,
  carrierStrength:CARRIER_STRENGTH,carrierRouteStrength:CARRIER_ROUTE_STRENGTH,
  brier:brier/development.length,logLoss:logLoss/development.length,
  coverage,calibrated:false,holdoutEvaluated:false,customerReady:false};
}
