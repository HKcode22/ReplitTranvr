// Owner-only assembly of existing reviewed bytes; never signs, installs,
// accesses a database, changes an executable pin or authorizes collection.
import {createHash} from 'node:crypto';
import {openSync,closeSync,readFileSync,writeFileSync,fstatSync,lstatSync,constants} from 'node:fs';
import {dirname,isAbsolute} from 'node:path';
import {pathToFileURL} from 'node:url';
import {researchDigest} from '../server/collection/packet.mjs';
import {validatePostConfig,validateSettlementOnlyConfig} from './uv022-owner-post-config-preflight.mjs';
const need=(v,tag)=>{if(!v)throw Error('UV022_POST_ASSEMBLY_'+tag)};
const hash=b=>createHash('sha256').update(b).digest('hex');
function parse(b){
 need(Buffer.isBuffer(b)&&b.length>=24&&b.length<=36000,'INPUT_SIZE');
 try{return JSON.parse(b.toString('utf8'))}catch{throw Error('UV022_POST_ASSEMBLY_JSON')}
}
const envText=e=>Object.entries(e).map(([k,v])=>k+'='+v).join('\n')+'\n';
export function assembleReviewedPostConfig({settlementBytes,routeBytes,reviewedCodeSha,observedAtUtc}){
 const s=parse(settlementBytes);
 need(typeof reviewedCodeSha==='string'&&/^[a-f0-9]{40}$/.test(reviewedCodeSha)&&s?.reviewedCodeSha===reviewedCodeSha,'REVIEWED_CODE');
 need(typeof s.associationPolicyBase64==='string'&&s.packetPolicyInput?.review,'POLICY_INPUT');
 const a=Buffer.from(s.associationPolicyBase64,'base64');
 need(a.length>=24&&a.length<=16000&&a.toString('base64')===s.associationPolicyBase64,'ASSOCIATION_BYTES');
 const env={
  UV022_POST_SETTLEMENT_SCOPE_BASE64:settlementBytes.toString('base64'),
  UV022_POST_SETTLEMENT_SCOPE_SHA256:hash(settlementBytes),
  UV022_POST_SETTLEMENT_POLICY_REVIEW_SHA256:researchDigest(s.packetPolicyInput.review),
  UV022_POST_ASSOCIATION_POLICY_SHA256:hash(a),
  V39_P5_POST_APPROVED_CODE_SHA:reviewedCodeSha
 };
 const settlement=validateSettlementOnlyConfig(envText(env),reviewedCodeSha,observedAtUtc);
 let full=null;
 if(routeBytes!==undefined){
  parse(routeBytes);
  env.UV022_POST_REVIEWED_ROUTE_BASE64=routeBytes.toString('base64');
  env.UV022_POST_REVIEWED_ROUTE_SHA256=hash(routeBytes);
  full=validatePostConfig(envText(env),reviewedCodeSha);
 }
 return {configText:envText(env),receipt:Object.freeze({
  status:'REVIEW_BYTES_ASSEMBLED_NOT_AUTHORIZED_NOT_INSTALLED',
  names:Object.keys(env).length,routeIncluded:full!==null,
  policyEffectiveNow:settlement.policyEffectiveNow,
  independentReviewVerified:false,routeSignatureVerified:false,
  originalTrustReadbackVerified:false,privateSignerMatchVerified:false,
  providerCalls:0,databaseWrites:0,paidGo:false
 })};
}
function readPrivate(path){
 need(isAbsolute(path),'ABSOLUTE_PATH_REQUIRED');
 let fd;
 try{
  fd=openSync(path,constants.O_RDONLY|constants.O_NOFOLLOW|constants.O_NONBLOCK);
  const st=fstatSync(fd);
  need(st.isFile()&&st.nlink===1&&st.uid===process.getuid()&&(st.mode&0o777)===0o600&&st.size<=36000,'INPUT_PERMISSIONS');
  return readFileSync(fd);
 }finally{if(fd!==undefined)closeSync(fd)}
}
function writeNewPrivate(path,content){
 need(isAbsolute(path),'ABSOLUTE_PATH_REQUIRED');
 const st=lstatSync(dirname(path));
 need(st.isDirectory()&&st.uid===process.getuid()&&(st.mode&0o077)===0,'OUTPUT_DIRECTORY_PERMISSIONS');
 const fd=openSync(path,constants.O_WRONLY|constants.O_CREAT|constants.O_EXCL|constants.O_NOFOLLOW,0o600);
 try{writeFileSync(fd,content,'utf8')}finally{closeSync(fd)}
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
 try{
  const [mode,code,scope,output,route]=process.argv.slice(2);
  need((mode==='--settlement-only'&&process.argv.length===6)||(mode==='--full'&&process.argv.length===7),'USAGE');
  const result=assembleReviewedPostConfig({settlementBytes:readPrivate(scope),routeBytes:route===undefined?undefined:readPrivate(route),reviewedCodeSha:code,observedAtUtc:new Date().toISOString()});
  writeNewPrivate(output,result.configText);
  console.log(JSON.stringify(result.receipt));
 }catch(e){console.error(/^UV022_POST_(ASSEMBLY|CONFIG)_[A-Z_]+$/.test(e?.message??'')?e.message:'UV022_POST_ASSEMBLY_HOLD');process.exitCode=2}
}
