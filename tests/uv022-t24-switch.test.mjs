import test from "node:test";
import {publishT24Packets,t24RecordsOk} from "../server/collection/t24-publish.mjs";
import {laterLeadMs} from "../server/collection/later-producer.mjs";
import assert from "node:assert/strict";
import {T24_WORDINGS,isT24WordingPair,isT24Class} from "../server/collection/t24-wording.mjs";

test("each wording is accepted only as a pair",()=>{
 const [off,on]=T24_WORDINGS;
 for(const w of T24_WORDINGS){assert.ok(isT24WordingPair(w.schema,w.missingT24Class));assert.ok(isT24Class(w.missingT24Class))}
 assert.equal(isT24WordingPair(off.schema,on.missingT24Class),false);
 assert.equal(isT24WordingPair(on.schema,off.missingT24Class),false);
 assert.equal(isT24Class("PRESENT"),false);
});

test("with 24-hour records off the publish step opens no database and publishes nothing",async()=>{
 const untouched=new Proxy({},{get(){throw Error("a pool was used")}});
 const report=await publishT24Packets({facts:{t24Records:false},pools:untouched,signal:new AbortController().signal});
 assert.equal(report.published,0);assert.equal(report.shards,0);assert.equal(report.sourceResponses,0);
 assert.equal(t24RecordsOk(report),true);
 assert.equal(t24RecordsOk({...report,failedShards:1}),false);
});

test("a policy without its own 24-hour lead uses the 6-hour one, never no lead at all",()=>{
 const facts={leadSeconds:{"T-6h":300,"T-90m":300}};
 assert.equal(laterLeadMs(facts,"T-24h",false),laterLeadMs(facts,"T-6h",false));
 assert.ok(Number.isFinite(laterLeadMs(facts,"T-24h",true)));
});
