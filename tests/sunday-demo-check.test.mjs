import test from 'node:test';
import assert from 'node:assert/strict';
import {sundayProof} from '../scripts/sunday-demo-check.mjs';
test('Sunday proof never accepts a remote hostname or different port',async()=>{
 await assert.rejects(()=>sundayProof({origin:'https://unknown.example'}),/only accepts local/);
 await assert.rejects(()=>sundayProof({origin:'http://127.0.0.1:8799'}),/only accepts local/);
});
test('Sunday proof rejects a synthetic fake model and never claims customer readiness',async()=>{
 const mock=async(url)=>({ok:true,json:async()=>url.endsWith('/healthz')?
  {service:'travnr-independent-pilot',modelVerified:false,customerReady:false}:{verified:false}});
 await assert.rejects(()=>sundayProof({fetcher:mock}),/unverified/);
});
