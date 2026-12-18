// Portable research candidate scoring. Not installed into the existing reference demo.
const keys=['carrier','origin','dest','route','month','dow','hour','hourbin','distancebin'];
export function candidateProbability(model,tokens,{allowUnsupported=false}={}){
 if(model?.schema!=='travnr-sparse-logistic-candidate-v1'||model.status!=='RESEARCH_ONLY_NOT_PROMOTED'||
  !Number.isFinite(model.intercept)||!model.coefficients||!model.support||!model.minimumSupport)throw Error('Bad candidate');
 const f=Object.fromEntries(tokens.map(t=>{const p=t.indexOf(':');if(p<1)throw Error('Bad token');return [t.slice(0,p),t.slice(p+1)];}));
 if(tokens.length!==keys.length||Object.keys(f).length!==keys.length||keys.some(k=>typeof f[k]!=='string'||!f[k]))throw Error('Unexpected feature contract');
 const unsupported=['carrier','origin','dest','route'].filter(k=>{
  const count=model.support[k]?.[f[k]];
  const minimum=model.minimumSupport[k];if(!Number.isFinite(minimum)||minimum<1)throw Error('Invalid support policy');
  return !Number.isFinite(count)||count<minimum;
 });
 if(unsupported.length&&!allowUnsupported)return {probability:null,unsupported,status:'INSUFFICIENT_TRAINING_SUPPORT'};
 const x={...f,carrier_route:f.carrier+':'+f.route,origin_hour:f.origin+':'+f.hourbin,carrier_month:f.carrier+':'+f.month};
 let z=model.intercept;
 for(const [k,v] of Object.entries(x)){const w=model.coefficients[k+'='+v]??0;if(!Number.isFinite(w))throw Error('Invalid coefficient');z+=w;}
 return {probability:1/(1+Math.exp(-z)),unsupported,status:'RESEARCH_ONLY_NOT_PROMOTED'};
}
