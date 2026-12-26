import test from 'node:test';
import assert from 'node:assert/strict';
import {inventoryHostApproved,projectIndexInventory} from '../scripts/uv022-signed-index-inventory.mjs';

const head='a'.repeat(40);
const host={GITHUB_ACTIONS:'true',GITHUB_REPOSITORY:'HKcode22/ReplitTranvr',
 GITHUB_REF:'refs/heads/phase6b/uv022-clean-restart',
 GITHUB_WORKFLOW_REF:'HKcode22/ReplitTranvr/.github/workflows/phase6-private-transport-two-login-readonly-manual.yml@refs/heads/phase6b/uv022-clean-restart',
 GITHUB_JOB:'protected-signed-index-inventory-readonly',GITHUB_EVENT_NAME:'workflow_dispatch',
 GITHUB_RUN_ATTEMPT:'1',GITHUB_SHA:head,
 UV022_SIGNED_INDEX_INVENTORY_CONFIRM:'UV022_SIGNED_INDEX_INVENTORY_NO_PAID',
 ADB_AUTO_COLLECT:'0',V39_PHASE6_PROCESS_ARMED:'0'};
test('restricted branch-only host refuses paid credentials, drift and rerun',()=>{
 assert.equal(inventoryHostApproved(host,head),true);
 for(const [key,value] of [['GITHUB_REF','refs/heads/main'],['GITHUB_SHA','b'.repeat(40)],
  ['GITHUB_RUN_ATTEMPT','2'],['V39_PHASE6_PROCESS_ARMED','1'],['AERODATABOX_API_KEY','x'],
  ['DATABASE_URL','postgresql://x']])assert.equal(inventoryHostApproved({...host,[key]:value},head),false,key);
});
test('presence census distinguishes published, claimed and absent days without row contents',()=>{
 const r=projectIndexInventory([{run_day_index:2,revisions:3},{run_day_index:1,revisions:1}],
  [{run_day_index:2}]);
 assert.deepEqual(r.publishedDays,['D01','D02']);
 assert.deepEqual(r.claimedDays,['D02']);
 assert.equal(r.missingDays[0],'D03');assert.equal(r.missingDays.length,29);
 assert.equal(r.independentReviewVerified,false);assert.equal(r.databaseWrites,0);
 for(const bad of [[{run_day_index:1,revisions:1},{run_day_index:1,revisions:1}],
  [{run_day_index:32,revisions:1}],[{run_day_index:1,revisions:'1'}]])
  assert.throws(()=>projectIndexInventory(bad,[]),/HOLD_NO_GO/);
 assert.throws(()=>projectIndexInventory([], [{run_day_index:0}]),/HOLD_NO_GO/);
});
