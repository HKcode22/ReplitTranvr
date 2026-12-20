import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,mkdirSync,writeFileSync,readFileSync,readlinkSync,symlinkSync,rmSync,existsSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,basename} from 'node:path';
import {publishArtifact} from '../scripts/publish-artifact.mjs';
test('publish is atomic, no-clobber, and rejects unsafe stages',async()=>{
  const d=mkdtempSync(join(tmpdir(),'pilot-publish-'));
  try{
    const a=join(d,'.a'),b=join(d,'.b'),out=join(d,'out');
    mkdirSync(a); mkdirSync(b); writeFileSync(join(a,'model'),'a'); writeFileSync(join(b,'model'),'b');
    const results=await Promise.all([publishArtifact(a,out),publishArtifact(b,out)]);
    assert.deepEqual(results.sort(),['existing','published']);
    assert.ok([basename(a),basename(b)].includes(readlinkSync(out)));
    assert.ok(['a','b'].includes(readFileSync(join(out,'model'),'utf8')));
    for(const name of ['dir','file','dangling']){
      const dest=join(d,name);
      if(name==='dir'){mkdirSync(dest);writeFileSync(join(dest,'original'),'keep');}
      else if(name==='file')writeFileSync(dest,'keep');
      else symlinkSync('missing',dest);
      assert.equal(await publishArtifact(a,dest),'existing');
      if(name==='dir'){assert.equal(readFileSync(join(dest,'original'),'utf8'),'keep');assert.equal(existsSync(join(dest,basename(a))),false);}
      if(name==='file')assert.equal(readFileSync(dest,'utf8'),'keep');
      if(name==='dangling')assert.equal(readlinkSync(dest),'missing');
    }
    await assert.rejects(()=>publishArtifact(join(d,'file'),join(d,'bad')),/directory/);
    await assert.rejects(()=>publishArtifact(a,join(d,'dir','bad')),/same parent/);
  }finally{rmSync(d,{recursive:true,force:true});}
});
