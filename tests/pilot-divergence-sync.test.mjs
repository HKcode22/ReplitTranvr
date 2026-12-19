import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {mkdtempSync,mkdirSync,readFileSync,rmSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';

function cmd(cwd,tool,args,env){
 const r=spawnSync(tool,args,{cwd,env,encoding:'utf8',timeout:10000});
 if(r.error)throw r.error;
 return r;
}
function must(cwd,tool,args,env){
 const r=cmd(cwd,tool,args,env);
 assert.equal(r.status,0,[tool,...args].join(' ')+'\n'+r.stderr+'\n'+r.stdout);
 return r.stdout.trim();
}
test('diverged local Replit-only commit is preserved in backup and pilot FFs without reset',()=>{
 const root=mkdtempSync(join(tmpdir(),'pilot-diverge-')),home=join(root,'home'),bare=join(root,'remote.git'),
  seed=join(root,'seed'),local=join(root,'local'),env={...process.env,HOME:home};
 mkdirSync(home);
 try{
  must(root,'git',['init','--bare',bare],env);
  must(root,'git',['init','-b','pilot',seed],env);
  writeFileSync(join(seed,'package.json'),'{"name":"travnr-independent-pilot"}\n');
  writeFileSync(join(seed,'.replit'),'run = "npm run demo:public"\n');
  writeFileSync(join(seed,'a.txt'),'base\n');
  for(const dir of [seed]){must(dir,'git',['config','user.email','fixture@example.invalid'],env);
    must(dir,'git',['config','user.name','Fixture'],env);}
  must(seed,'git',['add','.'],env);must(seed,'git',['commit','-m','base'],env);
  must(seed,'git',['remote','add','origin',bare],env);must(seed,'git',['push','-u','origin','pilot'],env);
  must(root,'git',['clone','-b','pilot',bare,local],env);
  must(local,'git',['config','user.email','fixture@example.invalid'],env);
  must(local,'git',['config','user.name','Fixture'],env);
  // User's Replit local-only generated commit.
  writeFileSync(join(local,'.replit'),'run = "npm run demo:public"\n# Replit auto edit\n');
  must(local,'git',['add','.replit'],env);must(local,'git',['commit','-m','replit local'],env);
  const localHead=must(local,'git',['rev-parse','HEAD'],env);
  // Remote engineering independently advanced.
  writeFileSync(join(seed,'a.txt'),'base\nremote-new\n');
  must(seed,'git',['add','a.txt'],env);must(seed,'git',['commit','-m','remote feature'],env);
  must(seed,'git',['push','origin','pilot'],env);
  writeFileSync(join(local,'scripts-sync-test.sh'),readFileSync(new URL('../scripts/sync-pilot-workspace.sh',import.meta.url)));
  const result=must(local,'bash',['scripts-sync-test.sh'],env);
  const remoteHead=must(seed,'git',['rev-parse','HEAD'],env);
  assert.equal(must(local,'git',['rev-parse','HEAD'],env),remoteHead);
  assert.match(result,/PRESERVED_DIVERGED_BRANCH=pilot-local-replit-backup-/);
  const backup=result.match(/PRESERVED_DIVERGED_BRANCH=(\S+)/)[1];
  assert.equal(must(local,'git',['rev-parse',backup],env),localHead);
  assert.match(readFileSync(join(local,'a.txt'),'utf8'),/remote-new/);
  assert.ok(!readFileSync(join(local,'.replit'),'utf8').includes('auto edit'));
 }finally{rmSync(root,{recursive:true,force:true})}
});
test('diverged local real code commits refuse automatic replacement',()=>{
 const root=mkdtempSync(join(tmpdir(),'pilot-code-')),home=join(root,'home'),bare=join(root,'r.git'),
   seed=join(root,'seed'),local=join(root,'local'),env={...process.env,HOME:home};
 mkdirSync(home);
 try{
  must(root,'git',['init','--bare',bare],env);must(root,'git',['init','-b','pilot',seed],env);
  writeFileSync(join(seed,'package.json'),'{"name":"travnr-independent-pilot"}');
  writeFileSync(join(seed,'.replit'),'run = "npm run demo:public"\n');
  writeFileSync(join(seed,'code.txt'),'baseline');
  must(seed,'git',['add','.'],env);must(seed,'git',['-c','user.name=Test','-c','user.email=t@example.invalid','commit','-m','base'],env);
  must(seed,'git',['remote','add','origin',bare],env);must(seed,'git',['push','-u','origin','pilot'],env);
  must(root,'git',['clone','-b','pilot',bare,local],env);
  writeFileSync(join(local,'code.txt'),'LOCAL CHANGED');
  must(local,'git',['add','code.txt'],env);
  must(local,'git',['-c','user.name=Test','-c','user.email=t@example.invalid','commit','-m','local code'],env);
  const before=must(local,'git',['rev-parse','HEAD'],env);
  writeFileSync(join(seed,'code.txt'),'REMOTE CHANGED');
  must(seed,'git',['add','code.txt'],env);
  must(seed,'git',['-c','user.name=Test','-c','user.email=t@example.invalid','commit','-m','remote code'],env);
  must(seed,'git',['push','origin','pilot'],env);
  writeFileSync(join(local,'scripts-sync-test.sh'),readFileSync(new URL('../scripts/sync-pilot-workspace.sh',import.meta.url)));
  const result=cmd(local,'bash',['scripts-sync-test.sh'],env);
  assert.equal(result.status,3,result.stdout+result.stderr);
  assert.match(result.stderr,/SYNC_REFUSED_DIVERGED_CODE/);
  assert.equal(must(local,'git',['rev-parse','HEAD'],env),before);
  assert.equal(readFileSync(join(local,'code.txt'),'utf8'),'LOCAL CHANGED');
 }finally{rmSync(root,{recursive:true,force:true})}
});
