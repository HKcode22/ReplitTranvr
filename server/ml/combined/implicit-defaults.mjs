// Read-only explicit-input versus numerical-coverage audit for genuine peer
// saved LightGBM features. DO NOT alter team original featureVector or weights.
// "Explicit" means supplied to this scorer, NOT original as-of verified.
const present=(o,k)=>Boolean(o&&Object.prototype.hasOwnProperty.call(o,k)&&
 o[k]!==null&&o[k]!==undefined);
const nonnegativeCount=(x)=>Number.isSafeInteger(x)&&x>=0;
const genuineRecent=(r)=>r&&nonnegativeCount(r.n)&&
 nonnegativeCount(r.disrupted)&&r.disrupted<=r.n;
const defaulted=(field,input)=>{
 switch(field){
  case 'log_distance':return !Number.isFinite(input.distanceMiles);
  case 'recent_rate':return !genuineRecent(input.recent);
  case 'recent_log_n':return !nonnegativeCount(input.recent?.n);
  case 'log_inbound_est':return !Number.isFinite(input.inboundDelayMin);
  case 'inbound_bucket':return !present(input,'inboundBucket')||
   input.inboundBucket==='none_known';
  case 'slack_bucket':return !present(input,'slackBucket')||
   input.slackBucket==='unknown';
  case 'log_chain_delay':return !Number.isFinite(input.chainDelayMin);
  case 'chain_canc':return typeof input.chainCancelled!=='boolean';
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
