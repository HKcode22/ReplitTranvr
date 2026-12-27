import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync,mkdirSync,writeFileSync,rmSync,symlinkSync,chmodSync,linkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { auditOriginalReceipts } from '../server/live/source-receipt-audit.mjs';
const T=Date.parse('2026-12-24T07:00:00Z');
const body=Buffer.from('{ "x": 1 }\n');
function local(fn){const root=mkdtempSync(join(tmpdir(),'pilot-receipt-audit-'));try{fn(root)}finally{rmSync(root,{recursive:true,force:true})}}
function entry(root,patch={},name='receipt-ABC123'){
 const base=join(root,'provider-originals'),p=join(base,name);mkdirSync(p,{recursive:true,mode:0o700});
 const m={schema:'travnr-pilot-adb-original-v1',provider:'rapidapi',kind:'flight',requestPath:'/flights/number/TEST/2026-12-24',httpStatus:200,requestedAtUtc:new Date(T).toISOString(),receivedAtUtc:new Date(T+1).toISOString(),bodyDurableReadbackUtc:new Date(T+2).toISOString(),originalBytes:body.length,originalSha256:createHash('sha256').update(body).digest('hex'),independentlyAuthenticatedProvider:false,commercialRightsVerifiedByWriter:false,operatingFlightAssociationVerified:false,qualifiedTMinusPrediction:false,customerReady:false,...patch};
 writeFileSync(join(p,'body.bin'),body,{mode:0o600});writeFileSync(join(p,'receipt.json'),JSON.stringify(m),{mode:0o600});return p;
}
const audit=root=>auditOriginalReceipts(root,{at:T+3});
test('no local evidence is not a positive integrity or readiness result',()=>local(root=>{const a=audit(root);assert.equal(a.status,'NO_LOCAL_PROVIDER_ORIGINALS');assert.equal(a.verified,0);assert.equal(a.customerReady,false)}));
test('verify exact response bytes but do not grant source or customer acceptance',()=>local(root=>{entry(root);const a=audit(root);assert.equal(a.status,'LOCAL_PROVIDER_ORIGINAL_INTEGRITY_VERIFIED_ONLY');assert.equal(a.verified,1);assert.equal(a.qualifiedTMinusPredictions,0);assert.equal(a.customerReady,false)}));
test('changed body and incomplete original hold integrity',()=>local(root=>{const p=entry(root);writeFileSync(join(p,'body.bin'),'altered');const q=entry(root,{},'receipt-DEF456');rmSync(join(q,'receipt.json'));const a=audit(root);assert.equal(a.invalid,1);assert.equal(a.incomplete,1);assert.equal(a.status,'PROVIDER_ORIGINAL_INTEGRITY_HOLD')}));
test('future or reversed clocks, forged acceptance and unknown fields are rejected',()=>local(root=>{entry(root,{bodyDurableReadbackUtc:new Date(T+4).toISOString()});entry(root,{receivedAtUtc:new Date(T-1).toISOString()},'receipt-DEF456');entry(root,{customerReady:true},'receipt-GHI789');entry(root,{apiKey:'must-not-leak'},'receipt-JKL012');const a=audit(root);assert.equal(a.invalid,4);assert.ok(!JSON.stringify(a).includes('must-not-leak'))}));
test('private storage refuses symlinks and permissive evidence',()=>local(root=>{const p=entry(root);chmodSync(join(p,'body.bin'),0o644);symlinkSync(p,join(root,'provider-originals','receipt-XYZ789'));assert.equal(audit(root).invalid,2);chmodSync(root,0o755);assert.throws(()=>audit(root),/UNSAFE_DIRECTORY/)}));

test('receipt audit rejects hard-linked original or manifest even with unchanged private bytes',()=>local(root=>{
 const a=entry(root),b=entry(root,{},'receipt-DEF456'),c=entry(root,{},'receipt-GHI789');
 linkSync(join(a,'body.bin'),join(root,'body-alias.bin'));
 linkSync(join(b,'receipt.json'),join(root,'manifest-alias.json'));
 const r=audit(root);
 assert.equal(r.invalid,2);assert.equal(r.verified,1);assert.equal(r.entries,3);
 assert.equal(r.status,'PROVIDER_ORIGINAL_INTEGRITY_HOLD');
 assert.equal(r.customerReady,false);assert.equal(r.qualifiedTMinusPredictions,0);
 rmSync(join(root,'body-alias.bin'));rmSync(join(root,'manifest-alias.json'));
 assert.equal(audit(root).verified,3);
}));
