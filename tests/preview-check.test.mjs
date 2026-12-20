import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {spawn,execFileSync} from 'node:child_process';
import {once} from 'node:events';
import {mkdtempSync,writeFileSync,rmSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {MODEL_SCHEMA} from '../server/ml/model.mjs';
test('pilot Replit config is a simple Node demo, never legacy tsx or production deployment',()=>{
 const cfg=readFileSync(new URL('../.replit',import.meta.url),'utf8');
 assert.match(cfg,/^modules = \["nodejs-22"\]$/m);
 assert.match(cfg,/^run = "npm run demo:public"$/m);
 assert.match(cfg,/^localPort = 8800$/m);
 assert.match(cfg,/^externalPort = 80$/m);
 assert.doesNotMatch(cfg,/^\s*(?:run|build|entrypoint)\s*=.*tsx|^\[deployment\]/m);
 const pkg=JSON.parse(readFileSync(new URL('../package.json',import.meta.url),'utf8'));
 assert.equal(pkg.scripts['demo:public'],'bash scripts/start-demo.sh');
 assert.equal(pkg.scripts['preview:check'],'node scripts/check-preview.mjs');
 assert.equal(pkg.scripts['preview:diagnose'],'node scripts/diagnose-preview.mjs');
 assert.equal(pkg.scripts['demo:alternate'],'bash scripts/start-demo.sh 8800');
 assert.equal(pkg.scripts['pilot:sync'],'bash scripts/sync-pilot-workspace.sh');
 for(const cmd of ['scripts/recover-pilot-workspace.sh','scripts/sync-pilot-workspace.sh','scripts/start-demo.sh']){
  execFileSync('bash',['-n',cmd],{stdio:'ignore'});
 }
});
test('actual HTTP preview checker verifies health, anonymous score, assets and synthetic agency page',async()=>{
 const root=mkdtempSync(join(tmpdir(),'pilot-check-smoke-'));
 const modelPath=join(root,'model.json');
 writeFileSync(modelPath,JSON.stringify({schema:MODEL_SCHEMA,dimensions:8192,weights:Array(8192).fill(0)}));
 const child=spawn(process.execPath,['server/demo-server.mjs','--model',modelPath,'--host','127.0.0.1','--port','0','--public-demo'],{stdio:['ignore','pipe','pipe']});
 let timer;
 try{
  const port=await new Promise((resolve,reject)=>{
    let buf='';timer=setTimeout(()=>reject(Error('preview startup timed out')),10000);
    child.on('error',reject);child.on('exit',c=>reject(Error('preview exited '+c)));
    child.stdout.on('data',chunk=>{buf+=chunk;const m=buf.match(/http:\/\/127\.0\.0\.1:(\d+)/);if(m)resolve(m[1]);});
  });
  const checker=spawn(process.execPath,['scripts/check-preview.mjs','http://127.0.0.1:'+port],{stdio:['ignore','pipe','pipe']});
  let stdout='',stderr='';checker.stdout.on('data',b=>stdout+=b);checker.stderr.on('data',b=>stderr+=b);
  const [code]=await once(checker,'exit');
  assert.equal(code,0,stderr);assert.match(stdout,/PILOT_PREVIEW_PASS/);
  assert.match(stdout,/"modelVerified": false/);
 }finally{clearTimeout(timer);child.kill();rmSync(root,{recursive:true,force:true});}
});
