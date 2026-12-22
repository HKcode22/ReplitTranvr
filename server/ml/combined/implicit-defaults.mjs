// Read-only explicit-input versus numerical-coverage audit for genuine peer
// saved LightGBM features. DO NOT alter team original featureVector or weights.
// "Explicit" means supplied to this scorer, NOT original as-of verified.
const present=(o,k)=>o&&Object.prototype.hasOwnProperty.call(o,k)&&o[k]!==null&&o[k]!==undefined;
const defaulted=(field,input)=>{
 switch(field){
  case 'log_distance':return !present(input,'distanceMiles');
  case 'recent_rate':case 'recent_log_n':return !present(input,'recent');
  case 'log_inbound_est':return !present(input,'inboundDelayMin');
  case 'inbound_bucket':return !present(input,'inboundBucket');
  case 'slack_bucket':return !present(input,'slackBucket');
  case 'log_chain_delay':return !present(input,'chainDelayMin');
  case 'chain_canc':return !present(input,'chainCancelled');
  default:{
   // The existing feature builder intentionally encodes UNKNOWN as -1.
   // Its numeric presence must not be presented as a received weather value.
   const wx=/^(wxo|wxd|wxfo|wxfd)_cat$/.exec(field);
   return Boolean(wx&&input.weather?.[wx[1]]?.cat==='UNKNOWN');
  }
 }
};
export function auditImplicitModelDefaults(meta,input,vector){
 if(!meta||!Array.isArray(meta.features)||!Array.isArray(vector)||
    meta.features.length!==vector.length||!input||typeof input!=='object')
  throw Error('PILOT_PEER_DEFAULT_AUDIT_INVALID_FEATURE_VECTOR');
 const numericKnown=vector.filter(Number.isFinite).length;
 const implicitDefaultNames=meta.features.filter((name,i)=>
   Number.isFinite(vector[i])&&defaulted(name,input));
 const implicitDefaulted=implicitDefaultNames.length;
 return {numericKnown,implicitDefaulted,
  explicitInputKnown:numericKnown-implicitDefaulted,
  numericShare:vector.length?numericKnown/vector.length:0,
  explicitInputShare:vector.length?(numericKnown-implicitDefaulted)/vector.length:0,
  implicitDefaultNames,assessedFeatureCount:vector.length,
  explicitlyProvidedIsNotAuthenticatedSourceReceipt:true,
  missingValueImputationIsNotProofOfOnTimeOperatingTail:true};
}
