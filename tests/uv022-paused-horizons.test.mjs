import assert from "node:assert/strict";
import {mkdtempSync,writeFileSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import test from "node:test";
import {loadPausedHorizons} from "../server/collection/paused-horizons.mjs";

const file=paused=>{const f=join(mkdtempSync(join(tmpdir(),"uv022-pause-")),"p.json");
 writeFileSync(f,JSON.stringify({schema:"travnr.uv022.paused-horizons.v1",paused}));return f};

test("a missing file pauses nothing",()=>assert.deepEqual(loadPausedHorizons("/nonexistent/uv022"),[]));
test("named horizons are paused, never all of them",()=>{
 assert.deepEqual(loadPausedHorizons(file(["T-24h"])),["T-24h"]);
 assert.deepEqual(loadPausedHorizons(file([])),[]);
 for(const bad of [["T-24h","T-6h","T-90m"],["T-48h"],["T-6h","T-6h"]])assert.throws(()=>loadPausedHorizons(file(bad)),/SETTINGS/);
});
