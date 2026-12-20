import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {mkdtempSync,writeFileSync,chmodSync,rmSync,mkdirSync,copyFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';

const root=fileURLToPath(new URL('../',import.meta.url));

test('failed GitHub model and candidate fetches cannot print signed storage URLs',()=>{
 const sandbox=mkdtempSync(join(tmpdir(),'pilot-download-test-'));
  const fake=join(sandbox,'bin');
  mkdirSync(fake); mkdirSync(join(sandbox,'scripts'));
  for(const name of ['download-model.sh','download-candidate.sh']) copyFileSync(join(root,'scripts',name),join(sandbox,'scripts',name));
 try{
  const gh=join(fake,'gh');
  writeFileSync(gh,'#!/bin/sh\nif [ "$2" = "view" ]; then echo success; exit 0; fi\necho "https://storage.invalid/archive?sig=PRIVATE_TEST_SIGNATURE" >&2\nexit 1\n');
  chmodSync(gh,0o700);
  for(const [script,args,message] of [
   ['scripts/download-model.sh',['99999999','research-fixture'],/Artifact download failed for successful run 99999999/],
   ['scripts/download-candidate.sh',[],/Candidate artifact download failed/],
  ]){
   const result=spawnSync('bash',[script,...args],{
    cwd:sandbox,encoding:'utf8',env:{...process.env,PATH:fake+':'+process.env.PATH}
   });
   assert.equal(result.status,1,script);
   assert.match(result.stderr,message);
   assert.doesNotMatch(result.stdout+result.stderr,/PRIVATE_TEST_SIGNATURE|storage\.invalid|sig=/);
  }
 }finally{rmSync(sandbox,{recursive:true,force:true});}
});
