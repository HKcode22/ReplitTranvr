import test from 'node:test';
import assert from 'node:assert/strict';
import {memoryStore,readJson,writeJson,appendJsonl} from '../server/live/store.mjs';
import {reconcileFrozenChainHead,freeze,verifyChain} from '../server/live/scoring.mjs';
import {canonical,sha256} from '../server/live/util.mjs';
const T=Date.parse('2026-12-22T12:00:00Z');
const basic=(flightKey,horizon,offset=0)=>({flightKey,horizon,scoredAt:T+offset,
 departure:T+36*3600000,score:{dot:.2,cancel:.1,material:.15}});
test('resumes verified append-before-head crash without rewriting or deleting a frozen score',async()=>{
 const store=memoryStore();
 const a=await freeze(store,basic('A',24));
 const oldHead=await readJson(store,'scores/head.json');
 const body={...basic('B',6,60000),prevHash:a.hash};
 const hash=sha256(canonical(body));
 await appendJsonl(store,'scores/2026-12-22.jsonl',[{...body,hash}]);
 const oldLog=await store.read('scores/2026-12-22.jsonl');
 const recovery=await reconcileFrozenChainHead(store);
 assert.equal(recovery.recovered,true);
 assert.equal(recovery.previousHeadCount,1);
 assert.equal(recovery.count,2);
 assert.equal(await store.read('scores/2026-12-22.jsonl'),oldLog);
 assert.deepEqual(await verifyChain(store),{ok:true,count:2});
 const c=await freeze(store,basic('C',2,2*60000));
 assert.equal(c.prevHash,hash);
 assert.deepEqual(await verifyChain(store),{ok:true,count:3});
 assert.notDeepEqual(oldHead,await readJson(store,'scores/head.json'));
});
test('empty chain does not manufacture a receipt or materialize an unnecessary head',async()=>{
 const store=memoryStore();
 assert.deepEqual(await reconcileFrozenChainHead(store),{recovered:false,count:0,headHash:'genesis'});
 assert.equal(await store.read('scores/head.json'),null);
});
test('tampered rows always refuse head recovery and preserve existing files',async()=>{
 const store=memoryStore();
 await freeze(store,basic('A',24));
 const log=await store.read('scores/2026-12-22.jsonl');
 store.files.set('scores/2026-12-22.jsonl',log.replace('"dot":0.2','"dot":0.9'));
 const preserved=await store.read('scores/2026-12-22.jsonl');
 await assert.rejects(()=>reconcileFrozenChainHead(store),/PILOT_FROZEN_CHAIN_INTEGRITY_REFUSED/);
 assert.equal(await store.read('scores/2026-12-22.jsonl'),preserved);
});
test('head ahead of log and unrelated head hash cannot be treated as recoverable crash',async()=>{
 const store=memoryStore();
 const a=await freeze(store,basic('A',24));
 for(const fake of [{hash:a.hash,count:2},{hash:'f'.repeat(64),count:1},
                   {hash:'genesis',count:1},{hash:'f'.repeat(64),count:0}]){
   await writeJson(store,'scores/head.json',fake);
   await assert.rejects(()=>reconcileFrozenChainHead(store),
     /PILOT_FROZEN_CHAIN_HEAD_NOT_PREFIX_OF_VERIFIED_LOG/);
 }
});
test('missing head after valid append recovers precisely verified score chain without replay',async()=>{
 const store=memoryStore();const a=await freeze(store,basic('A',24));
 store.files.delete('scores/head.json');
 const recovered=await reconcileFrozenChainHead(store);
 assert.equal(recovered.recovered,true);
 assert.equal(recovered.previousHeadCount,0);
 assert.equal((await readJson(store,'scores/head.json')).hash,a.hash);
 assert.deepEqual(await verifyChain(store),{ok:true,count:1});
});
