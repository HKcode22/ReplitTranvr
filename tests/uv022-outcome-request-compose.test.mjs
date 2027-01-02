import test from "node:test";
import assert from "node:assert/strict";
import {createHash,generateKeyPairSync} from "node:crypto";
import {execFileSync} from "node:child_process";
import {mkdirSync,mkdtempSync,readdirSync,readFileSync,writeFileSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {composeOutcomeDraft,dispatchWindow,outcomeReviewSha256,outcomeSettings,selectOutcomeDay,OUTCOME_REVIEW_APPROVAL,OUTCOME_SETTINGS_PATH,stagedBudgetSha256} from "../scripts/uv022-outcome-request-compose.mjs";
import {issueApprovedDetachedPostInventory} from "../scripts/uv022-post-draft-issuer.mjs";
import {compileDetachedPostSupply} from "../server/collection/signed-day.mjs";

const h=x=>createHash("sha256").update(x).digest("hex"),iso=x=>new Date(x).toISOString();
const code="a".repeat(40),keys=generateKeyPairSync("ed25519");
const reviewerTrust={independentPostReviewerPinsApproved:true,postReviewerFingerprintSha256:h(keys.publicKey.export({type:"spki",format:"der"})),
 postReviewerPublicKeyPem:keys.publicKey.export({type:"spki",format:"pem"}).toString()};
const trust={independentStudyTrustPinsApproved:true,reviewedCodeSha:code,manifestSha256:h("manifest"),rightsSha256:h("rights"),
 dayReviewerFingerprintSha256:h("day"),queryReviewerFingerprintSha256:h("query")};
const day=Date.parse("2027-01-02T00:00:00.000Z"),hour=3600000;
const rows=["OMAA","OMSJ","SPJC","KDEC"].flatMap((airport,i)=>[0,3].map(start=>({airport_icao:airport,
 airport_iana_timezone:["Asia/Dubai","Asia/Dubai","America/Lima","America/Chicago"][i],
 service_window_start_utc:new Date(day+start*hour),service_window_end_utc:new Date(day+(start+2)*hour),provider_contract_sha256:h("contract")})));
const base=(over={})=>({env:{[OUTCOME_REVIEW_APPROVAL]:outcomeReviewSha256(),P6_CONDITIONAL_SERVICE_PROTOCOL_SHA256:h("protocol")},
 rows,runDayIndex:1,code,trust,postReviewerTrust:reviewerTrust,publisherLogin:"phase6_private_publisher_login_compose",
 rightsNotAfterUtc:"2027-02-14T06:00:00.000Z",categoryBudgetSha256:h("budget"),observedAtUtc:iso(day-hour),...over});

test("nothing is drafted without the owner's approval of the review file",()=>{
 assert.throws(()=>composeOutcomeDraft(base({env:{}})),/REVIEW_NOT_APPROVED_BY_OWNER/);
 assert.throws(()=>composeOutcomeDraft(base({categoryBudgetSha256:undefined})),/CATEGORY_BUDGET/);
});
test("a published day becomes one request per airport and window part, accepted by the existing signer",()=>{
 const a=composeOutcomeDraft(base()),b=composeOutcomeDraft(base({observedAtUtc:iso(day)}));
 assert.equal(a.count,16);
 // The same bytes later, so every job can rebuild the draft it was approved as.
 assert.equal(a.draftSha256,b.draftSha256);
 const signed=issueApprovedDetachedPostInventory({draftBytes:a.draftBytes,expectedDraftSha256:a.draftSha256,sourceTrust:trust,
  postReviewerTrust:reviewerTrust,postReviewerKey:keys.privateKey,reviewedCodeSha:code,githubRunId:"123456789",observedAtUtc:iso(day)});
 assert.deepEqual([signed.status,signed.issued],["APPROVED_DRAFT_SIGNED_INVENTORY_VERIFIED_NO_GO",16]);
});
test("the draft does not change once send times arrive, and the signer skips the passed ones",()=>{
 const first=composeOutcomeDraft(base()),late=composeOutcomeDraft(base({observedAtUtc:iso(day+3*hour)}));
 assert.equal(late.draftSha256,first.draftSha256);
 const signed=issueApprovedDetachedPostInventory({draftBytes:late.draftBytes,expectedDraftSha256:late.draftSha256,sourceTrust:trust,
  postReviewerTrust:reviewerTrust,postReviewerKey:keys.privateKey,reviewedCodeSha:code,githubRunId:"123456789",observedAtUtc:iso(day+3*hour),skipElapsed:true});
 assert.deepEqual([signed.issued,signed.elapsed],[8,8]);
});
test("a day is drafted whole or not at all, and never beyond the provider rights",()=>{
 const early=composeOutcomeDraft(base({observedAtUtc:iso(day-48*hour)}));
 assert.deepEqual([early.count,early.draftBytes],[0,null]);
 const none=composeOutcomeDraft(base({rightsNotAfterUtc:iso(day)}));
 assert.deepEqual([none.count,none.draftBytes,none.skipped.beyondRights],[0,null,16]);
});
test("a dispatch window never crosses UTC midnight or sits against it",()=>{
 const s=outcomeSettings();
 for(const end of [20*hour+45*60000,21*hour,22*hour,24*hour-60000]){
  const w=dispatchWindow(day+end,s),clear=s.utcMidnightClearMinutes*60000;
  assert.equal(iso(w.start).slice(0,10),iso(w.end).slice(0,10));
  assert.ok(w.start%86400000>=clear&&w.end%86400000<=86400000-clear,iso(w.start));
  assert.ok(w.start>=day+end+s.minutesAfterWindowEnd*60000);
 }
});

test("a job picks the same day while asking, sending and settling, then moves on",()=>{
 const s=outcomeSettings();
 const all=[1,2].flatMap(d=>rows.map(r=>({...r,run_day_index:d,
  service_window_start_utc:new Date(r.service_window_start_utc.getTime()+(d-1)*24*hour),
  service_window_end_utc:new Date(r.service_window_end_utc.getTime()+(d-1)*24*hour)})));
 const at=h=>selectOutcomeDay(all,day+h*hour,s)?.runDayIndex??null;
 assert.equal(at(-24),null);
 assert.deepEqual([at(0),at(5),at(8),at(11)],[1,1,1,1]);
 assert.equal(at(13),null);
 assert.equal(at(20),2);
 assert.equal(at(96),null);
 assert.equal(selectOutcomeDay(all,day+8*hour,s).rows.length,8);
});

test("every collection window of every configured cycle can be asked for",()=>{
 const limit=outcomeSettings().maxRangeMinutes,lengths=[];
 const walk=x=>{
  if(!x||typeof x!=="object")return;
  if(x.startUtc&&x.endUtc)lengths.push((Date.parse(x.endUtc)-Date.parse(x.startUtc))/60000);
  for(const v of Object.values(x))walk(v);
 };
 for(const cycle of readdirSync("config/phase6b").filter(n=>n.startsWith("cycle-")))
  for(const file of readdirSync("config/phase6b/"+cycle).filter(n=>n.startsWith("phase6-source-day-")))
   walk(JSON.parse(readFileSync("config/phase6b/"+cycle+"/"+file,"utf8")));
 assert.ok(lengths.length>0,"no window was found to check");
 assert.ok(Math.max(...lengths)<=limit,"a window of "+Math.max(...lengths)+" minutes is longer than "+limit);
});

test("a request carries the budget its cycle was staged with, as the database requires",async t=>{
 if(import.meta.url.includes("/.uv022-main/"))return t.skip("complete-main overlay: no staging package");
 // The staging package imports TypeScript libraries, so it is built under tsx.
 const built=path=>execFileSync(process.execPath,["--import","tsx","--input-type=module","-e",
  'const {buildStage}=await import("./scripts/uv022-cycle-stage.mjs");process.stdout.write(buildStage({root:process.cwd(),settingsPath:process.argv[1],codeSha40:"a".repeat(40)}).costSha256)',
  path],{encoding:"utf8",stdio:["ignore","pipe","ignore"]});
 for(const cycle of readdirSync("config/phase6b").filter(n=>/^cycle-\d+$/.test(n)&&readdirSync("config/phase6b/"+n).includes("stage-settings.json"))){
  const settingsPath="config/phase6b/"+cycle+"/stage-settings.json";
  const settings=JSON.parse(readFileSync(settingsPath,"utf8"));
  assert.equal(stagedBudgetSha256(process.cwd(),settings.signedManifestSha256),settings.signedCostSha256);
  assert.equal(built(settingsPath),settings.signedCostSha256,cycle+" names a budget it does not build");
 }
});

// The longest days: a four-hour window and a two-hour one at each airport.
const longDay=["OMAA","OMSJ","SPJC","KDEC"].flatMap((airport,i)=>[[0,4],[5,7]].map(([a,b])=>({...rows[i*2],airport_icao:airport,
 service_window_start_utc:new Date(day+a*hour),service_window_end_utc:new Date(day+b*hour)})));

test("every part is asked for while its flights can still be labelled, and the answer stays usable",()=>{
 const out=composeOutcomeDraft(base({rows:longDay}));
 assert.equal(out.count,20);
 assert.ok(out.draftBytes.length<=80000,String(out.draftBytes.length));
 assert.ok(out.draftBytes.toString("base64").length<=110000,"too big for one job variable");
 for(const {route,wire} of JSON.parse(out.draftBytes).entries){
  const from=Date.parse(route.plannedSourceFromUtc),to=Date.parse(route.plannedSourceToUtc),sent=Date.parse(route.postDispatchEarliestUtc);
  assert.ok(to-from<=80*60000);
  // Still in time when it is sent 40 minutes late.
  assert.ok(sent+40*60000<=from+2*hour,route.plannedSourceFromUtc);
  // Never before a flight it asks about, never more than two hours after one.
  assert.ok(sent>=to&&sent<=from+2*hour,route.plannedSourceFromUtc);
  // Matching happens when the last flight of the part is two hours gone.
  assert.ok(Date.parse(wire.review.validUntilUtc)>=to+2*hour+hour,"the request expires before its answer can be matched");
 }
 const signed=issueApprovedDetachedPostInventory({draftBytes:out.draftBytes,expectedDraftSha256:out.draftSha256,sourceTrust:trust,
  postReviewerTrust:reviewerTrust,postReviewerKey:keys.privateKey,reviewedCodeSha:code,githubRunId:"123456789",observedAtUtc:iso(day)});
 assert.equal(signed.issued,20);
});

test("no signed request is ever valid for more than a day",()=>{
 const out=composeOutcomeDraft(base({rows:longDay}));
 for(const {wire} of JSON.parse(out.draftBytes).entries)
  assert.ok(Date.parse(wire.review.validUntilUtc)-Date.parse(wire.review.reviewedAtUtc)<=24*hour);
 const root=mkdtempSync(join(tmpdir(),"uv022-lead-"));
 mkdirSync(join(root,"config/phase6b"),{recursive:true});
 writeFileSync(join(root,OUTCOME_SETTINGS_PATH),JSON.stringify({...outcomeSettings(),reviewLeadHours:18}));
 assert.throws(()=>outcomeSettings(root),/SETTINGS/);
});

// On the first outcome day the signer took 16 requests and the publisher and
// purchase check took at most 12, so nothing was ever bought.
test("every request a day can draft is accepted by the publisher and the purchase check, not only the signer",()=>{
 for(const [draft,count] of [[composeOutcomeDraft(base()),16],[composeOutcomeDraft(base({rows:longDay})),20]]){
  const signed=issueApprovedDetachedPostInventory({draftBytes:draft.draftBytes,expectedDraftSha256:draft.draftSha256,sourceTrust:trust,
   postReviewerTrust:reviewerTrust,postReviewerKey:keys.privateKey,reviewedCodeSha:code,githubRunId:"123456789",observedAtUtc:iso(day)});
  const dayKeys=generateKeyPairSync("ed25519");
  const dayTrust={...trust,expectedReaderSessionLogin:"phase6_private_reader_login_compose",expectedPublisherSessionLogin:"phase6_private_publisher_login_compose",calendarSha256:h("calendar"),releaseSha256:h("release"),
   dayReviewerPublicKeyPem:dayKeys.publicKey.export({type:"spki",format:"pem"}).toString(),
   dayReviewerFingerprintSha256:h(dayKeys.publicKey.export({type:"spki",format:"der"}))};
  const supply=compileDetachedPostSupply({trust:dayTrust,draftBytes:draft.draftBytes,expectedDraftSha256:draft.draftSha256,
   postReviewerTrust:reviewerTrust,githubRunId:"123456789",prospectiveOnly:true});
  assert.equal(supply.entries.length,count);
  const wires=JSON.parse(signed.privateInventoryBytes).entries,byId=new Map(supply.entries.map(x=>[x.requestSha256,x]));
  assert.equal(wires.length,count);
  assert.ok(signed.privateInventoryBytes.length<=80000,String(signed.privateInventoryBytes.length));
  for(const w of wires)supply.authenticate("DETACHED_POST_PROSPECTIVE_SUPPLY",byId.get(w.route.requestSha256),w,day);
 }
});
