// Portable research candidate scoring. Not installed into the existing reference demo.
const keys=['carrier','origin','dest','route','month','dow','hour','hourbin','distancebin'];
function scheduleTokens(tokens){
 if(!Array.isArray(tokens)||tokens.length!==keys.length)throw Error('Unexpected feature contract');
 const f={};
 for(const token of tokens){
  if(typeof token!=='string'||token.length>150)throw Error('Unexpected feature contract');
  const p=token.indexOf(':'),key=token.slice(0,p),v=token.slice(p+1);
  if(p<1||!keys.includes(key)||!v||Object.hasOwn(f,key))throw Error('Unexpected feature contract');
  f[key]=v;
 }
 if(keys.some(k=>!Object.hasOwn(f,k))||
  !/^[A-Z0-9]{2,3}$/.test(f.carrier)||
  !/^[A-Z]{3}$/.test(f.origin)||! /^[A-Z]{3}$/.test(f.dest)||f.origin===f.dest||
  f.route!==f.origin+'-'+f.dest||
  !/^(?:[1-9]|1[0-2])$/.test(f.month)||! /^[0-6]$/.test(f.dow)||
  !/^(?:[0-9]|1[0-9]|2[0-3])$/.test(f.hour)||
  !/^[0-5]$/.test(f.hourbin)||Number(f.hourbin)!==Math.floor(Number(f.hour)/4)||
  !/^(?:0|[1-9][0-9]*|missing)$/.test(f.distancebin))
  throw Error('Inconsistent normalized schedule feature contract');
 return f;
}
export function candidateProbability(model,tokens,{allowUnsupported=false}={}){
 if(model?.schema!=='travnr-sparse-logistic-candidate-v1'||model.status!=='RESEARCH_ONLY_NOT_PROMOTED'||
  !Number.isFinite(model.intercept)||!model.coefficients||!model.support||!model.minimumSupport)throw Error('Bad candidate');
 const f=scheduleTokens(tokens);
 const unsupported=['carrier','origin','dest','route'].filter(k=>{
  const count=model.support[k]?.[f[k]];
  const minimum=model.minimumSupport[k];if(!Number.isFinite(minimum)||minimum<1)throw Error('Invalid support policy');
  return !Number.isFinite(count)||count<minimum;
 });
 if(unsupported.length&&!allowUnsupported)return {probability:null,unsupported,status:'INSUFFICIENT_TRAINING_SUPPORT'};
 const x={...f,carrier_route:f.carrier+':'+f.route,origin_hour:f.origin+':'+f.hourbin,carrier_month:f.carrier+':'+f.month};
 let z=model.intercept;
 for(const [k,v] of Object.entries(x)){const w=model.coefficients[k+'='+v]??0;if(!Number.isFinite(w))throw Error('Invalid coefficient');z+=w;}
 return {probability:1/(1+Math.exp(-z)),unsupported,
  status:unsupported.length?'RESEARCH_ONLY_UNSUPPORTED_OVERRIDE':'RESEARCH_ONLY_NOT_PROMOTED'};
}
