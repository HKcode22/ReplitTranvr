#!/usr/bin/env node
// Strictly read-only localhost HTTP classification: no process kills, credentials, DB, publishing or port writes.
// A process that responds on 8799 may be a stale version or an unrelated service.
import {pathToFileURL} from 'node:url';
export async function diagnosePort(port,{request=fetch,timeoutMs=1800}={}){
 if(!Number.isInteger(port)||port<1024||port>65535)throw Error('Local port required');
 const origin='http://127.0.0.1:'+port;
 const abort=new AbortController(),timer=setTimeout(()=>abort.abort(),timeoutMs);
 try{
  const response=await request(origin+'/healthz',{signal:abort.signal,redirect:'manual'});
  if(response.status===404)return {port,status:'HTTP_LISTENER_WITHOUT_CURRENT_HEALTH_ROUTE',
    assessment:'Possibly an older pilot or other HTTP service; identity and PID NOT verified'};
  if(response.status!==200)return {port,status:'OTHER_OR_UNHEALTHY_HTTP_LISTENER',
    httpStatus:response.status,assessment:'Do not kill or assume it belongs to pilot'};
  let value;
  try{value=await response.json()}catch{return {port,status:'OTHER_OR_UNHEALTHY_HTTP_LISTENER',
     assessment:'HTTP 200 with non-JSON health'};}
  if(value?.service==='travnr-independent-pilot'&&value?.mode==='RESEARCH_ONLY_NO_LIVE_ALERTS')
   return {port,status:'CURRENT_PILOT_HEALTH_ENDPOINT',modelVerified:value.modelVerified===true,
    assessment:'Run npm run preview:check for actual model, assets, agency page and scoring'};
  return {port,status:'OTHER_OR_UNHEALTHY_HTTP_LISTENER',
   assessment:'Unexpected application health identity; do not kill or override'};
 }catch(e){
  if(e?.cause?.code==='ECONNREFUSED'||e?.code==='ECONNREFUSED')
   return {port,status:'NO_LOCAL_TCP_LISTENER',assessment:'Likely free; verify launch result'};
  return {port,status:'UNRESPONSIVE_OR_NON_HTTP_LISTENER',assessment:'Port availability unverified; do not kill a process'};
 }finally{clearTimeout(timer);}
}
async function main(){
 const arg=process.argv.slice(2);
 if(arg.length>1||arg.some(x=>!/^([1-9][0-9]{3,4})$/.test(x)))throw Error('Usage: node scripts/diagnose-preview.mjs [PORT]');
 const ports=arg.length?[Number(arg[0])]:[8799,8800];
 const readings=[];
 for(const port of ports)readings.push(await diagnosePort(port));
 const actions={
  safe:'No processes stopped; no .replit file, provider, secret, production app or database touched',
  inspect:'ss -ltnp or lsof -nP -iTCP:8799 -sTCP:LISTEN (inspect identity, do not blindly kill)',
  whenVacant:'Port 8800 has no listener: npm run demo:public in a dedicated pilot Shell; keep that process alive, then run npm run preview:check and npm run sunday:check in a second Shell',
  independentSelftest:'npm run sunday:selftest starts a temporary verified pilot only if port 8800 is vacant, runs both HTTP proofs and stops only its own process',
  replit:'The tracked pilot .replit maps local port 8800 to external port 80. Select Run Replit App (not the stale Start application tsx workflow) to use it; never Publish hamza-live',
  caution:'Your existing Replit app may modify tracked .replit when installing Node tools. Back it up or stash it before the next pull; do not reset unrelated local files.'
 };
 console.log(JSON.stringify({status:'READ_ONLY_PORT_DIAGNOSIS',readings,actions},null,2));
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 main().catch(e=>{console.error('PREVIEW_DIAGNOSIS_FAILED: '+e.message);process.exitCode=1;});
}
