import test from 'node:test';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {resolve} from 'node:path';
import {auditCombinedV2Weights} from '../scripts/verify-combined-lightgbm-artifacts.mjs';
test('actual teammate v2 LightGBM nine compressed bundles have SHA-256, trees and aligned feature names',()=>{
 const dir=resolve(fileURLToPath(new URL('../models/combined/v2/',import.meta.url)));
 const r=auditCombinedV2Weights(dir);
 assert.equal(r.evidence.length,9);
 assert.equal(r.actualWeightFilesVerified,9);
 assert.deepEqual([...new Set(r.evidence.map(x=>x.horizonHours))],[2,6,24]);
 assert.equal(new Set(r.evidence.map(x=>x.compressedModelSha256)).size,9);
 assert.ok(r.evidence.every(x=>x.modelTreeCount>0&&x.modelFeatureCount>10));
 assert.ok(r.evidence.every(x=>/^[a-f0-9]{64}$/.test(x.compressedModelSha256)));
 assert.ok(r.evidence.every(x=>x.originalTrainingDurationSeconds===null&&!x.customerReady));
 assert.equal(r.originalPeerTrainingRunGitHubActionsIdKnown,false);
 assert.equal(r.materialAndCancelGradeAprilJuneStillUnverified,true);
});
