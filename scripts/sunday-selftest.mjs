#!/usr/bin/env node
// Reproducible pilot Sunday readiness on the LOCAL development machine.
// If 8800 is empty, temporarily launch ONLY our exact model service; verify
// browser HTTP and fictional agency workflow; stop ONLY the process we own.
// If an already-running verified pilot exists, reuse without restarting it.
// Never publish, touch production/DB, solicit credentials or acquire paid data.
import {spawn,spawnSync} from 'node:child_process';
import {setTimeout as systemTimeout,clearTimeout as clearSystemTimeout} from 'node:timers';
import {setTimeout as delay} from 'node:timers/promises';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {diagnosePort} from './diagnose-preview.mjs';
const root=fileURLToPath(new URL('../',import.meta.url));
const PORT=8800;
export function startupDecision(diagnosis){
 if(diagnosis?.port!==PORT)throw Error('Only pilot development port 8800 is supported');
 if(diagnosis.status==='NO_LOCAL_TCP_LISTENER')return 'START_TEMPORARY_PILOT';
 if(diagnosis.status==='CURRENT_PILOT_HEALTH_ENDPOINT'&&diagnosis.modelVerified===true)
  return 'REUSE_EXISTING_PILOT';
 throw Error('PORT_8800_UNVERIFIED_OR_OCCUPIED: '+String(diagnosis.status)+
  '. Inspect npm run preview:diagnose; do not kill or replace the listener.');
}
// A successful operator selftest must not report a stopped server until
// the exact child this command created acknowledges termination.
export function stopOnlyOwnedPreview(child,{timeoutMs=5000}={}){
 if(!child||typeof child.kill!=='function'||
    !Number.isSafeInteger(timeoutMs)||timeoutMs<100||timeoutMs>30000)
  throw Error('Bounded owned pilot child required for cleanup');
 if(child.exitCode!==null&&child.exitCode!==undefined||
    child.signalCode!==null&&child.signalCode!==undefined)
  return Promise.resolve();
 return new Promise((resolve,reject)=>{
  let timer=null;
  const cleanup=()=>{clearSystemTimeout(timer);child.removeListener('exit',onExit);};
  const onExit=()=>{cleanup();resolve();};
  child.once('exit',onExit);
  timer=systemTimeout(()=>{
   cleanup();reject(Error('Owned preview did not acknowledge SIGTERM; cannot claim STOPPED'));
  },timeoutMs);
  if(!child.kill('SIGTERM')){
   cleanup();reject(Error('Cannot signal only owned pilot preview; cannot claim STOPPED'));
  }
 });
}
function runCheck(label,script){
 const x=spawnSync(process.execPath,[script],{cwd:root,stdio:'inherit',timeout:35000});
 if(x.error)throw Error(label+': '+x.error.message);
 if(x.status!==0)throw Error(label+' failed (exit '+String(x.status)+')');
}
export async function sundaySelftest({probe=diagnosePort,run=runCheck,start=spawn}={}){
 const before=await probe(PORT);
 const decision=startupDecision(before);
 let child=null,ended=false,launchError=null,output='',result=null;
 try{
  if(decision==='START_TEMPORARY_PILOT'){
   child=start('bash',['scripts/start-demo.sh'],{
    cwd:root,stdio:['ignore','pipe','pipe'],env:{...process.env}
   });
   child.on('error',e=>{launchError=e});
   child.on('exit',()=>{ended=true});
   for(const channel of [child.stdout,child.stderr])
    channel?.on('data',chunk=>{output=(output+String(chunk)).slice(-3000)});
   let ready=false;
   for(let i=0;i<240;i++){
    if(launchError)throw Error('Pilot launch failed: '+launchError.message);
    const state=await probe(PORT);
    if(state.status==='CURRENT_PILOT_HEALTH_ENDPOINT'&&state.modelVerified===true){
     ready=true;break;
    }
    if(state.status!=='NO_LOCAL_TCP_LISTENER'&&state.status!=='UNRESPONSIVE_OR_NON_HTTP_LISTENER')
     throw Error('Unexpected listener during startup: '+state.status);
    if(ended)throw Error('Pilot startup exited before ready: '+output);
    await delay(250);
   }
   if(!ready)throw Error('Verified pilot did not become ready: '+output);
  }
  run('Preview HTTP/scoring','scripts/check-preview.mjs');
  run('Sunday synthetic booking','scripts/sunday-demo-check.mjs');
  result={status:'PILOT_SUNDAY_SELFTEST_PASS',
   listener:decision==='REUSE_EXISTING_PILOT'?'EXISTING_UNCHANGED':'TEMPORARY_OWNED_PROCESS',
   ownedProcessStoppedAfterChecks:false,
   realReplitBrowserVerified:false,liveData:false,customerReady:false,
   websiteRemainsRunningAfterCheck:decision==='REUSE_EXISTING_PILOT',
   browserRequiresPersistentServer:true,
   keepBrowserServerOpenWith:'npm run demo:public (dedicated Shell; leave command running)',
   separateShellAcceptance:'npm run preview:check && npm run sunday:check'};
 }finally{
  // No name-based process kills or port-kill utility. If this command spawned
  // the preview, waiting for its exit AND absence on 8800 is part of PASS.
  if(child){
   if(!ended)await stopOnlyOwnedPreview(child);
   const after=await probe(PORT);
   if(after.status!=='NO_LOCAL_TCP_LISTENER')
    throw Error('Owned server exit did not confirm free port 8800; refuse false PASS: '+after.status);
  }
 }
 if(!result)throw Error('Sunday selftest did not complete');
 result.ownedProcessStoppedAfterChecks=decision==='START_TEMPORARY_PILOT';
 console.log(JSON.stringify(result,null,2));
 return result;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 if(process.argv.length!==2){console.error('Usage: npm run sunday:selftest');process.exitCode=2;}
 else {
  try{await sundaySelftest()}
  catch(e){console.error('PILOT_SUNDAY_SELFTEST_FAIL: '+e.message);
   console.error('Port 8800 is not a verified current pilot. Run npm run preview:diagnose; to keep the web page open, run npm run demo:public in a dedicated Shell.');
   process.exitCode=1;}
 }
}
