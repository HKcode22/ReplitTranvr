#!/usr/bin/env node
// Public-source diagnostic only. No flight identity, paid source or model inference.
import {mkdirSync,writeFileSync,readFileSync,lstatSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {fetchAdvisories,inspectAdvisoryDetailOriginal} from '../server/live/faa.mjs';
const sha=b=>createHash('sha256').update(b).digest('hex');
const MAX_BYTES=512*1024,MAX_REQUESTS=32;
const utc=t=>new Date(t).toISOString();
const failureCode=(e,phase)=>{
 const message=e instanceof Error?e.message:'';
 if(message==='FAA_BODY_LIMIT')return 'BODY_LIMIT';
 if(message==='FAA_HTTP_OR_BODY_UNAVAILABLE')return 'HTTP_OR_BODY_UNAVAILABLE';
 if(message==='FAA_ABORTED'||e?.name==='AbortError')return 'ABORTED';
 if(message==='FAA_INVALID_CHUNK'||message==='FAA_CLOCK_OR_EMPTY_BODY')return 'INVALID_BODY_OR_CLOCK';
 if(e?.name==='TypeError'&&phase==='BODY_STREAM')return 'BODY_STREAM';
 if(e?.name==='TypeError'&&phase==='TEXT_DECODE')return 'TEXT_DECODE';
 if(e?.name==='TypeError'&&['LOCAL_WRITE','READBACK'].includes(phase))return 'LOCAL_IO';
 if(e?.name==='TypeError')return 'TRANSPORT_OR_DECODE';
 return 'OTHER';
};
function scoped(url){
 const u=new URL(url);
 if(u.origin!=='https://www.fly.faa.gov'||u.username||u.password||u.hash)throw Error('FAA_SOURCE_SCOPE_REFUSED');
 const q=u.searchParams;
 if(u.pathname==='/adv/adv_list'&&[...q.keys()].join(',')==='whichAdvisories,advisoryCategory,date'&&
  q.get('whichAdvisories')==='ATCSCC'&&q.get('advisoryCategory')==='All'&&/^\d{4}-\d{2}-\d{2}$/.test(q.get('date')))return u;
 if(u.pathname==='/adv/adv_otherdis'&&[...q.keys()].join(',')==='adv_date,advn'&&
  /^\d{8}$/.test(q.get('adv_date'))&&/^\d{1,3}$/.test(q.get('advn')))return u;
 throw Error('FAA_SOURCE_SCOPE_REFUSED');
}
export async function captureCurrentFaa(dir,{transport=globalThis.fetch,clock=Date.now,collect=fetchAdvisories}={}){
 const root=resolve(dir);mkdirSync(root,{mode:0o700});
 const started=clock(),attempts=[];
 let requests=0;
 const fetch=async(url,options={})=>{
  const u=scoped(url);
  if(requests>=MAX_REQUESTS)throw Error('FAA_REQUEST_CAP');
  const n=++requests,begin=clock();
  const entry={request:n,url:u.href,startedUtc:utc(begin),phase:'REQUEST',status:'SOURCE_UNAVAILABLE',httpStatus:null,bodyFile:null,bodySha256:null,originalBytes:0};
  attempts.push(entry);
  try{
   const response=await transport(u.href,{...options,redirect:'error'});
   entry.phase='HTTP_RESPONSE';
   entry.httpStatus=response.status;
   if(!response.ok||response.status!==200||!response.body)throw Error('FAA_HTTP_OR_BODY_UNAVAILABLE');
   entry.phase='BODY_STREAM';
   const reader=response.body.getReader(),chunks=[];let total=0;
   try{for(;;){
    const {done,value}=await reader.read();
    if(options.signal?.aborted)throw Error('FAA_ABORTED');
    if(done)break;
    if(!(value instanceof Uint8Array))throw Error('FAA_INVALID_CHUNK');
    total+=value.byteLength;if(total>MAX_BYTES)throw Error('FAA_BODY_LIMIT');
    chunks.push(Buffer.from(value));
   }}finally{if(options.signal?.aborted||total>MAX_BYTES)void reader.cancel().catch(()=>{});reader.releaseLock();}
   entry.phase='TEXT_DECODE';
   const body=Buffer.concat(chunks,total),ended=clock();
   if(ended<begin||options.signal?.aborted||!body.length)throw Error('FAA_CLOCK_OR_EMPTY_BODY');
   // FAA's legacy HTML can contain Windows-1252 bytes. Never discard the
   // original just because UTF-8 decoding fails; preserve the exact response
   // and expose the fallback separately from provider/source authentication.
   let content,encoding='utf-8';
   try{content=new TextDecoder('utf-8',{fatal:true}).decode(body);}
   catch(e){
    if(!(e instanceof TypeError))throw e;
    content=new TextDecoder('windows-1252',{fatal:true}).decode(body);
    encoding='windows-1252-fallback';
   }
   entry.phase='LOCAL_WRITE';
   const filename='response-'+String(n).padStart(3,'0')+'.html';
   writeFileSync(join(root,filename),body,{flag:'wx',mode:0o600});
   entry.phase='READBACK';
   const check=readFileSync(join(root,filename));
   if(!check.equals(body))throw Error('FAA_ORIGINAL_READBACK_MISMATCH');
   Object.assign(entry,{phase:'ORIGINAL_RETAINED',status:'ORIGINAL_RETAINED',bodyFile:filename,bodySha256:sha(body),originalBytes:total,textEncoding:encoding,finishedUtc:utc(ended)});
   return {ok:true,status:200,text:async()=>content};
  }catch(e){
   entry.finishedUtc=utc(clock());entry.errorCode=failureCode(e,entry.phase);entry.failurePhase=entry.phase;
   throw e;
  }
 };
 const parsed=await collect(started,{fetch,maxPages:24,collectionDeadlineMs:45000,requestDeadlineMs:6000,receivedAt:clock});
 const finished=clock();if(finished<started)throw Error('FAA_COLLECTION_CLOCK_REVERSED');
 // A timeout may leave a transport promise in flight. Snapshot completed
 // attempts only; mark unfinished requests explicitly, never certify coverage.
 const stable=attempts.map(a=>({...a,finishedUtc:a.finishedUtc??null}));
 // Classify every retained detail original from its exact bytes. The
 // aggregate makes partial FAA parser failures inspectable without storing
 // advisory content in a GitHub progress report or relaxing identity guards.
 const detailIdentity={};
 for(const a of stable){
  if(a.status!=='ORIGINAL_RETAINED')continue;
  const u=new URL(a.url);
  if(u.pathname!=='/adv/adv_otherdis')continue;
  const date=u.searchParams.get('adv_date');
  const expectedDay=date.slice(4,8)+'-'+date.slice(0,2)+'-'+date.slice(2,4);
  const original=readFileSync(join(root,a.bodyFile));
  const encoding=a.textEncoding==='windows-1252-fallback'?'windows-1252':'utf-8';
  const html=new TextDecoder(encoding,{fatal:true}).decode(original);
  const state=inspectAdvisoryDetailOriginal(html,expectedDay,Number(u.searchParams.get('advn')));
  detailIdentity[state]=(detailIdentity[state]??0)+1;
 }
 const detailIdentityCounts=Object.fromEntries(Object.entries(detailIdentity).sort());
 const incomplete=stable.some(a=>a.status!=='ORIGINAL_RETAINED');
 const failureCounts=Object.fromEntries([...new Set(stable.filter(a=>a.status!=='ORIGINAL_RETAINED')
  .map(a=>a.errorCode??'UNFINISHED'))].sort().map(code=>[code,stable.filter(a=>a.status!=='ORIGINAL_RETAINED'&&
   (a.errorCode??'UNFINISHED')===code).length]));
 const report={schema:'travnr-pilot-current-faa-originals-v1',startedUtc:utc(started),finishedUtc:utc(finished),
  requests,requestCap:MAX_REQUESTS,detailPageCap:24,attempts:stable,
  retainedOriginals:stable.filter(a=>a.status==='ORIGINAL_RETAINED').length,
  originalBytes:stable.reduce((s,a)=>s+a.originalBytes,0),
  failureCounts,
  parser:{complete:parsed.complete&&!incomplete,pagesFetched:parsed.pagesFetched,failed:parsed.failed,truncated:parsed.truncated,
   detailIdentityCounts,
   eventRows:parsed.events.length,planRows:parsed.plans.length,
   futureSignatureRows:[...parsed.events,...parsed.plans].filter(x=>!Number.isFinite(x.sig)||x.sig>finished).length},
  actualFlights:0,modelInferencePerformed:false,paidProviderCalls:0,customerReady:false,
  sourceRightsCommercialVerified:false,independentlyAuthenticatedProvider:false,
  note:'Source diagnostic only. Incomplete source cannot be interpreted as zero disruptions. No flight join or historical backfill.'};
 writeFileSync(join(root,'manifest.json'),JSON.stringify(report,null,2)+'\n',{flag:'wx',mode:0o600});
 verifyCurrentFaa(root);return report;
}
export function verifyCurrentFaa(dir){
 const root=resolve(dir),m=JSON.parse(readFileSync(join(root,'manifest.json'),'utf8'));
 if(m.schema!=='travnr-pilot-current-faa-originals-v1'||!Array.isArray(m.attempts)||m.attempts.length!==m.requests||m.requests>MAX_REQUESTS||
    m.requestCap!==MAX_REQUESTS||m.detailPageCap!==24||!Number.isSafeInteger(m.requests)||m.requests<0||
    !Number.isFinite(Date.parse(m.startedUtc))||!Number.isFinite(Date.parse(m.finishedUtc))||m.finishedUtc<m.startedUtc||
    m.actualFlights!==0||m.modelInferencePerformed!==false||m.paidProviderCalls!==0||m.customerReady!==false||
    m.sourceRightsCommercialVerified!==false||m.independentlyAuthenticatedProvider!==false)throw Error('FAA_MANIFEST_REFUSED');
 let count=0,bytes=0;const failureCounts={},detailIdentity={};
 for(const [i,a] of m.attempts.entries()){
  scoped(a.url);
  if(a.request!==i+1||!Number.isFinite(Date.parse(a.startedUtc))||a.startedUtc<m.startedUtc||
     (a.finishedUtc!==null&&(!Number.isFinite(Date.parse(a.finishedUtc))||a.finishedUtc<a.startedUtc||a.finishedUtc>m.finishedUtc)))throw Error('FAA_ATTEMPT_CLOCK_REFUSED');
  if(a.status==='ORIGINAL_RETAINED'){
   const expected='response-'+String(i+1).padStart(3,'0')+'.html';
   if(a.bodyFile!==expected||a.httpStatus!==200||a.finishedUtc===null||!['utf-8','windows-1252-fallback'].includes(a.textEncoding))throw Error('FAA_RECEIPT_REFUSED');
   const p=join(root,expected),st=lstatSync(p);
   if(!st.isFile()||st.isSymbolicLink()||st.size>MAX_BYTES||st.size!==a.originalBytes)throw Error('FAA_ORIGINAL_FILE_REFUSED');
   const b=readFileSync(p);if(sha(b)!==a.bodySha256)throw Error('FAA_ORIGINAL_SHA_REFUSED');
   // The receipt is not an authority for its own encoding claim. Verify
   // against the exact retained original bytes, including valid-enum swaps.
   let actualEncoding='utf-8';
   try{new TextDecoder('utf-8',{fatal:true}).decode(b);}
   catch(e){
    if(!(e instanceof TypeError))throw e;
    new TextDecoder('windows-1252',{fatal:true}).decode(b);
    actualEncoding='windows-1252-fallback';
   }
   if(a.textEncoding!==actualEncoding)throw Error('FAA_RECEIPT_ENCODING_REFUSED');
   const u=new URL(a.url);
   if(u.pathname==='/adv/adv_otherdis'){
    const date=u.searchParams.get('adv_date');
    const day=date.slice(4,8)+'-'+date.slice(0,2)+'-'+date.slice(2,4);
    const enc=actualEncoding==='windows-1252-fallback'?'windows-1252':'utf-8';
    const state=inspectAdvisoryDetailOriginal(new TextDecoder(enc,{fatal:true}).decode(b),
      day,Number(u.searchParams.get('advn')));
    detailIdentity[state]=(detailIdentity[state]??0)+1;
   }
   count++;bytes+=b.length;
  }else if(a.status!=='SOURCE_UNAVAILABLE'||a.bodyFile!==null||a.bodySha256!==null||a.originalBytes!==0)throw Error('FAA_MISSING_SOURCE_REFUSED');
  if(a.status==='SOURCE_UNAVAILABLE'){
   const code=a.errorCode??'UNFINISHED';
   if(!['BODY_LIMIT','HTTP_OR_BODY_UNAVAILABLE','ABORTED','INVALID_BODY_OR_CLOCK','BODY_STREAM','TEXT_DECODE','LOCAL_IO','TRANSPORT_OR_DECODE','OTHER','UNFINISHED'].includes(code)||
      (code==='UNFINISHED')!==(a.finishedUtc===null))throw Error('FAA_FAILURE_CODE_REFUSED');
   if(!['REQUEST','HTTP_RESPONSE','BODY_STREAM','TEXT_DECODE','LOCAL_WRITE','READBACK'].includes(a.failurePhase??a.phase)||
      (code!=='UNFINISHED'&&a.failurePhase!==a.phase))throw Error('FAA_FAILURE_PHASE_REFUSED');
   failureCounts[code]=(failureCounts[code]??0)+1;
  }
 }
 if(count!==m.retainedOriginals||bytes!==m.originalBytes||
    JSON.stringify(Object.fromEntries(Object.entries(failureCounts).sort()))!==JSON.stringify(m.failureCounts)||
    JSON.stringify(Object.fromEntries(Object.entries(detailIdentity).sort()))!==JSON.stringify(m.parser.detailIdentityCounts)||
    (m.parser.complete&&(count!==m.requests||m.parser.failed!==0||m.parser.truncated!==false||
      Object.entries(detailIdentity).some(([state,n])=>state!=='IDENTITY_MATCH'&&n>0))))throw Error('FAA_AGGREGATE_REFUSED');
 return m;
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 if(process.argv.length!==3)throw Error('Usage: node scripts/capture-current-faa-originals.mjs NEW_OUTPUT_DIR');
 const m=await captureCurrentFaa(process.argv[2]);
 console.log('REAL_FAA_CURRENT_ORIGINAL_RECEIPT',JSON.stringify({startedUtc:m.startedUtc,finishedUtc:m.finishedUtc,requests:m.requests,
  retainedOriginals:m.retainedOriginals,originalBytes:m.originalBytes,failureCounts:m.failureCounts,
  httpStatuses:m.attempts.reduce((o,a)=>{const key=String(a.httpStatus??'NO_RESPONSE');o[key]=(o[key]??0)+1;return o},{}),
  parser:m.parser,actualFlights:0,paidProviderCalls:0,customerReady:false}));
}
