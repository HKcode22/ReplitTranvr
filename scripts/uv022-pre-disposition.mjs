export const PRE_DISPOSITION_SQL=`SELECT horizon,state,
 CASE WHEN prediction_cutoff_utc<=$2::timestamptz THEN 'DUE' ELSE 'NOT_YET_DUE' END AS cutoff,
 CASE WHEN first_write_started_at_utc IS NULL THEN 'NO_WRITE_CLOCK' ELSE 'WRITE_CLOCK_PRESENT' END AS write_evidence,
 CASE WHEN verified_receipt_sha256 IS NULL THEN 'NO_RECEIPT' ELSE 'RECEIPT_PRESENT' END AS receipt_evidence,
 count(*)::int AS n
 FROM clean.phase5_cd_pre_task_v39 WHERE manifest_sha256=$1
 GROUP BY 1,2,3,4,5 ORDER BY 1,2,3,4,5`;
const STATES=new Set(['READY','CLAIMED','WRITE_STARTED_UNKNOWN','VERIFIED_ON_TIME','MISSED','QUARANTINED']);
const HORIZONS=new Set(['T-24h','T-6h','T-90m']);
export function summarizePreDisposition(rows){
 const totals={enrolled:0,preserved:0,missed:0,quarantined:0,overdue:0,notYetDue:0};
 const seen=new Set();
 for(const row of rows){
  const {horizon,state,cutoff,write_evidence,receipt_evidence,n}=row;
  if(!HORIZONS.has(horizon)||!STATES.has(state)||!['DUE','NOT_YET_DUE'].includes(cutoff)||!['NO_WRITE_CLOCK','WRITE_CLOCK_PRESENT'].includes(write_evidence)||!['NO_RECEIPT','RECEIPT_PRESENT'].includes(receipt_evidence)||!Number.isSafeInteger(n)||n<=0)throw Error('UV022_PRE_DISPOSITION_INVALID');
  const key=[horizon,state,cutoff,write_evidence,receipt_evidence].join('|');
  if(seen.has(key))throw Error('UV022_PRE_DISPOSITION_DUPLICATE');
  seen.add(key);totals.enrolled+=n;
  const bucket=state==='VERIFIED_ON_TIME'?'preserved':state==='MISSED'?'missed':state==='QUARANTINED'?'quarantined':cutoff==='DUE'?'overdue':'notYetDue';
  totals[bucket]+=n;
  if(!Number.isSafeInteger(totals.enrolled))throw Error('UV022_PRE_DISPOSITION_INVALID');
 }
 return totals;
}
export async function readPreDisposition(client,manifestSha256,asOfUtc){
 if(!/^[a-f0-9]{64}$/.test(manifestSha256)||typeof asOfUtc!=='string'||!Number.isFinite(Date.parse(asOfUtc)))throw Error('UV022_PRE_DISPOSITION_SCOPE');
 const {rows}=await client.query(PRE_DISPOSITION_SQL,[manifestSha256,asOfUtc]);
 return {asOfUtc,totals:summarizePreDisposition(rows),groups:rows.map(({horizon,state,cutoff,write_evidence,receipt_evidence,n})=>({horizon,state,cutoff,write_evidence,receipt_evidence,n}))};
}
