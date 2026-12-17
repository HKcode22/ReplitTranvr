#!/usr/bin/env node
// Offline SHA registry verification. Does not connect to Postgres or external providers.
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
function fail(message){console.error('MODEL_VERIFY_FAIL: '+message);process.exitCode=1;}
const [run,modelFile,manifestFile]=process.argv.slice(2);
if(!run||!modelFile||!manifestFile)throw new Error('Usage: node scripts/verify-model.mjs RUN_ID MODEL_JSON MANIFEST_JSON');
const registry=JSON.parse(readFileSync('models/REGISTRY.json','utf8'));
const release=registry.releases.find(x=>String(x.githubRunId)===run);
if(!release)throw new Error('Unknown research artifact run ID '+run);
const sha=path=>createHash('sha256').update(readFileSync(path)).digest('hex');
const modelSha=sha(modelFile),manifestSha=sha(manifestFile);
const manifest=JSON.parse(readFileSync(manifestFile,'utf8'));
if(modelSha!==release.modelSha256)fail('Model SHA-256 mismatch (wrong run or altered weights)');
if(manifestSha!==release.manifestSha256)fail('Manifest SHA-256 mismatch (wrong run or altered provenance)');
if(manifest.modelCodeSha!==release.modelCodeSha)fail('Model code commit mismatch');
if(manifest.schema!==release.modelSchema)fail('Model schema mismatch');
if(manifest.sealedTest!==true)fail('Registered sealed test was not preserved');
if(process.exitCode!==1){
 console.log('MODEL_VERIFY_PASS: '+release.id);
 console.log('MODEL_SHA256='+modelSha);
 console.log('MANIFEST_SHA256='+manifestSha);
 console.log('RESEARCH_ONLY_NO_LIVE_ALERT');
}
