// Read-only explicit-input versus numerical-coverage audit for genuine peer
// saved LightGBM features. DO NOT alter team original featureVector or weights.
// "Explicit" means supplied to this scorer, NOT original as-of verified.
const present=(o,k)=>Boolean(o&&Object.prototype.hasOwnProperty.call(o,k)&&
 o[k]!==null&&o[k]!==undefined);
const nonnegativeCount=(x)=>Number.isSafeInteger(x)&&x>=0;
const genuineRecent=(r)=>r&&nonnegativeCount(r.n)&&
 nonnegativeCount(r.disrupted)&&r.disrupted<=r.n;
// Flight-count blocks use "bad", unlike recent history's "disrupted".
// A missing numerator must NOT silently become the numeric prior.
const genuineCount=(c)=>c&&nonnegativeCount(c.n)&&
 nonnegativeCount(c.bad)&&c.bad<=c.n;
// These identify malformed but numerically encoded model inputs. They are NOT
// proofs of contemporaneous airline, weather, FAA or custody source receipts.
// Keep distinct from the old default census to preserve historical audit parity.
const COUNT_SIDES=new Set(['o_today','d_today','o_hour','d_hour','oc_today',
 'o_arr_today','o_arr_hour','d_arr_today','d_arr_hour','x_up_today','x_up_hour']);
const INBOUND_BUCKETS=new Set(['none_known','prev_cancelled','left_0',
 'left_1_15','left_15_30','left_30_60','left_60_120','left_120p',
 'late_0_15','late_15_30','late_30_60','late_60p','landed_0',
 'landed_1_15','landed_15_30','landed_30_60','landed_60p']);
const SLACK_BUCKETS=new Set(['unknown','lt_0','0_15','15_30','30_60','60p']);
const WEATHER_CATEGORIES=new Set(['UNKNOWN','VFR','MVFR','IFR','LIFR']);
const WEATHER_FLAGS=new Set(['ts','fz','windy','tts','tifr']);
function structurallyInvalid(field,input){
 if(field==='inbound_bucket')return present(input,'inboundBucket')&&
  !INBOUND_BUCKETS.has(input.inboundBucket);
 if(field==='slack_bucket')return present(input,'slackBucket')&&
  !SLACK_BUCKETS.has(input.slackBucket);
 const count=/^(.+)_(rate|log_n)$/.exec(field);
 if(count&&COUNT_SIDES.has(count[1])){
  const c=input.counts?.[count[1]];
  // Encoder silently defaults missing bad counts to zero and missing n to
  // zero. Explicit n=0,bad=0 is legitimate; n>0,bad missing is NOT.
  return count[2]==='rate'?!genuineCount(c):!nonnegativeCount(c?.n);
 }
 const weather=/^(wxo|wxd|wxfo|wxfd)_(cat|ts|fz|windy|tts|tifr)$/.exec(field);
 if(weather){
  const w=input.weather?.[weather[1]],kind=weather[2];
  if(kind==='cat')return !WEATHER_CATEGORIES.has(w?.cat);
  if(!WEATHER_FLAGS.has(kind)||!w||
     !Object.prototype.hasOwnProperty.call(w,kind))return false;
  // The original vector maps any truthy value to 1, and null to zero.
  // Neither a string nor null is a witnessed binary weather flag.
  return ![true,false,0,1].includes(w[kind]);
 }
 return false;
}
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
 const nonFiniteFeatureNames=meta.features.filter((name,i)=>!Number.isFinite(vector[i]));
 const nonFiniteFeatureCount=nonFiniteFeatureNames.length;
 const implicitDefaultNames=meta.features.filter((name,i)=>
   Number.isFinite(vector[i])&&defaulted(name,input));
 const implicitDefaulted=implicitDefaultNames.length;
 const implicit=new Set(implicitDefaultNames);
 const structuralWarningNames=meta.features.filter((name,i)=>
  Number.isFinite(vector[i])&&!implicit.has(name)&&structurallyInvalid(name,input));
 return {numericKnown,nonFiniteFeatureCount,nonFiniteFeatureNames,implicitDefaulted,
  structuralWarningCount:structuralWarningNames.length,
  structuralWarningNames,
  noIndependentOriginalSourceReceiptEstablished:true,
  explicitInputKnown:numericKnown-implicitDefaulted,
  numericShare:vector.length?numericKnown/vector.length:0,
  explicitInputShare:vector.length?(numericKnown-implicitDefaulted)/vector.length:0,
  implicitDefaultNames,assessedFeatureCount:vector.length,
  explicitlyProvidedIsNotAuthenticatedSourceReceipt:true,
  missingValueImputationIsNotProofOfOnTimeOperatingTail:true};
}
