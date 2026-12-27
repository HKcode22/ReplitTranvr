// Independent local readback. Integrity is not source authentication or flight eligibility.
import { constants, openSync, closeSync, fstatSync, readSync, lstatSync, opendirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { createHash } from 'node:crypto';
const MAX_BODY=8*1024*1024, MAX_MANIFEST=16384, MAX_ENTRIES=2048;
const FLAGS=['independentlyAuthenticatedProvider','commercialRightsVerifiedByWriter','operatingFlightAssociationVerified','qualifiedTMinusPrediction','customerReady'];
const FIELDS=['schema','provider','kind','requestPath','httpStatus','requestedAtUtc','receivedAtUtc','bodyDurableReadbackUtc','originalBytes','originalSha256',...FLAGS].sort().join(',');
const sha=b=>createHash('sha256').update(b).digest('hex');
function privateDirectory(p){
 try{const s=lstatSync(p);if(!s.isDirectory()||s.isSymbolicLink()||(s.mode&0o077)!==0)throw Error('UNSAFE_DIRECTORY');return true}
 catch(e){if(e.code==='ENOENT')return false;throw e}
}
function boundedFile(p,max){
 const fd=openSync(p,constants.O_RDONLY|constants.O_NOFOLLOW|constants.O_NONBLOCK);
 try{
  const st=fstatSync(fd);if(!st.isFile()||st.nlink!==1||(st.mode&0o077)!==0||st.size>max)throw Error('UNSAFE_OR_OVERSIZE_FILE');
  const b=Buffer.alloc(st.size+1);let n=0;
  while(n<b.length){const k=readSync(fd,b,n,b.length-n,null);if(k===0)break;n+=k}
  const after=fstatSync(fd);
  if(n!==st.size||after.size!==st.size||after.mtimeMs!==st.mtimeMs||after.ctimeMs!==st.ctimeMs||after.nlink!==1||!after.isFile()||(after.mode&0o077)!==0)throw Error('FILE_CHANGED_DURING_READ');
  return b.subarray(0,n);
 }finally{closeSync(fd)}
}
function canonicalClock(s){if(typeof s!=='string')return NaN;const n=Date.parse(s);return Number.isFinite(n)&&new Date(n).toISOString()===s?n:NaN}
function inspectEntry(p,at){
 if(!privateDirectory(p))return {status:'INCOMPLETE'};
 let m,b;
 try{m=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(boundedFile(join(p,'receipt.json'),MAX_MANIFEST)));b=boundedFile(join(p,'body.bin'),MAX_BODY)}
 catch(e){return {status:e.code==='ENOENT'?'INCOMPLETE':'INVALID'}}
 if(!m||typeof m!=='object'||Array.isArray(m)||Object.keys(m).sort().join(',')!==FIELDS||
  m.schema!=='travnr-pilot-adb-original-v1'||!['apimarket','rapidapi'].includes(m.provider)||
  !['board','flight','reg','airport','aircraft','history'].includes(m.kind)||
  typeof m.requestPath!=='string'||m.requestPath.length>2048||!/^\/(flights|airports|aircrafts)\//.test(m.requestPath)||/[\r\n]/.test(m.requestPath)||
  !Number.isInteger(m.httpStatus)||m.httpStatus<100||m.httpStatus>599||
  FLAGS.some(k=>m[k]!==false)||!Number.isSafeInteger(m.originalBytes)||m.originalBytes!==b.length||m.originalSha256!==sha(b))return {status:'INVALID'};
 const a=canonicalClock(m.requestedAtUtc),r=canonicalClock(m.receivedAtUtc),d=canonicalClock(m.bodyDurableReadbackUtc);
 if(![a,r,d].every(Number.isFinite)||a<0||a>r||r>d||d>at)return {status:'INVALID'};
 return {status:'VERIFIED',manifest:m,body:b};
}
// Deliberately not a public endpoint: one explicit local receipt, reverified from bytes.
export function readVerifiedOriginalReceipt(root,receiptId,{at=Date.now()}={}){
 if(!Number.isSafeInteger(at)||at<0||typeof receiptId!=='string'||!/^receipt-[A-Za-z0-9]{6}$/.test(receiptId))
  throw Error('Invalid local receipt reference');
 const base=resolve(root),dir=join(base,'provider-originals');
 if(!privateDirectory(base)||!privateDirectory(dir))throw Error('Local original receipt unavailable');
 const r=inspectEntry(join(dir,receiptId),at);
 if(r.status!=='VERIFIED')throw Error('Local original receipt integrity HOLD');
 return {manifest:r.manifest,body:r.body};
}
export function auditOriginalReceipts(root,{at=Date.now()}={}){
 if(!Number.isSafeInteger(at)||at<0)throw Error('Invalid audit clock');
 const out={status:'NO_LOCAL_PROVIDER_ORIGINALS',entries:0,verified:0,incomplete:0,invalid:0,inventoryComplete:true,qualifiedTMinusPredictions:0,customerReady:false};
 const base=resolve(root);if(!privateDirectory(base))return out;
 const dir=join(base,'provider-originals');if(!privateDirectory(dir))return out;
 const handle=opendirSync(dir);
 try{for(let entry;(entry=handle.readSync())!==null;){
  if(out.entries>=MAX_ENTRIES){out.inventoryComplete=false;break}
  out.entries++;
  if(!entry.isDirectory()||!/^receipt-[A-Za-z0-9]{6}$/.test(entry.name)){out.invalid++;continue}
  let result;try{result=inspectEntry(join(dir,entry.name),at).status}catch{result='INVALID'}
  if(result==='VERIFIED')out.verified++;else if(result==='INCOMPLETE')out.incomplete++;else out.invalid++;
 }}finally{handle.closeSync()}
 if(!out.inventoryComplete)out.status='PROVIDER_ORIGINAL_INVENTORY_LIMIT';
 else if(out.incomplete||out.invalid)out.status='PROVIDER_ORIGINAL_INTEGRITY_HOLD';
 else if(out.verified)out.status='LOCAL_PROVIDER_ORIGINAL_INTEGRITY_VERIFIED_ONLY';
 return out;
}
