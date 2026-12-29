import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync,readdirSync} from "node:fs";
import {outcomeSettings,dispatchWindow} from "../scripts/uv022-outcome-request-compose.mjs";
import {committedCycleSourceEnds} from "../scripts/uv022-owner-identical-role-refresh.mjs";
import {resolveSourceEndUtc} from "../scripts/uv022-protected-sql-plan-candidate-readonly.mjs";

// Found Dec 29: access ended at the last service end, so the composer skipped
// every outcome request of the final day.
test("every outcome request of Cycle 2 fits inside the source access window",()=>{
 const settings=outcomeSettings(process.cwd()),dir="config/phase6b/cycle-02";
 const ends=readdirSync(dir).filter(n=>/^phase6-source-day-\d{2}\.json$/.test(n))
  .flatMap(n=>JSON.parse(readFileSync(dir+"/"+n,"utf8")).templates.map(t=>Date.parse(t.serviceWindowEndUtc)));
 const manifest=JSON.parse(readFileSync(dir+"/stage-settings.json","utf8")).signedManifestSha256;
 const access=committedCycleSourceEnds(process.cwd())[manifest];
 assert.equal(access,resolveSourceEndUtc({}));
 // The same sum the composer uses before it drops a request.
 const needed=dispatchWindow(Math.max(...ends),settings).end+settings.timeoutMs+60000+86400000+60000;
 assert.ok(needed<=Date.parse(access),new Date(needed).toISOString()+" is past "+access);
});
