// Builds a later cycle (3 and up) from fixed rules, with nothing typed by hand:
//   dates  - the Cycle 2 date rules applied to a start a fixed gap after the
//            previous cycle's last service day
//   frame  - the airport frame read live for those dates, before any seed exists
//   seed   - a public randomness round published after the dates were frozen
//   plans  - the same compiler Cycle 2 used
// Two steps, because the seed must not exist when the dates are frozen:
//   node scripts/uv022-cycle-successor.mjs freeze <cycle> <previous stage-settings.json>
//   (commit, wait ten minutes)
//   node scripts/uv022-cycle-successor.mjs complete <cycle> <units remaining>
// It writes files only. It signs nothing, stages nothing and switches nothing on.
import {createHash} from "node:crypto";
import {existsSync,mkdirSync,readFileSync,writeFileSync} from "node:fs";
import {join,resolve} from "node:path";
import {pathToFileURL} from "node:url";
import {proposeP5RealCorrectedPairDateGeometry} from "../server/lib/disruption/phase5CorrectedPairDateGeometryProposal_v39.ts";
import {DRAND_DEFAULT_CHAIN,deriveCycleSeed,fetchAgreedBeacon,roundTimeMs,selectSeedRound,verifyBeaconAgreement} from "../server/collection/cycle-seed-beacon.mjs";
import {buildActualCycleTwoReviewCandidate} from "./uv022-cycle2-review-candidate.mjs";

// Signed private packets may be held 7 days after they are made, and switching
// cycles needs them gone, so the next cycle cannot start sooner than that.
export const GAP_DAYS=13;
export const PAIR_SELECTION="config/phase6b/pairs/owner-corrected-five-pair-selection.json";
const DAY=86400000;
const need=(v,c)=>{if(!v)throw Error("UV022_SUCCESSOR_"+c)};
const digest=x=>createHash("sha256").update(JSON.stringify(x)).digest("hex");
const sha256=b=>createHash("sha256").update(b).digest("hex");
const gitBlobSha1=b=>createHash("sha1").update("blob "+b.length+"\0").update(b).digest("hex");
export const cycleDirectory=cycle=>"config/phase6b/cycle-"+String(cycle).padStart(2,"0");

export function lastServiceEnd(geometry){
 const end=geometry.days.map(d=>d.conservativeEndUtc).sort().at(-1);
 need(Number.isFinite(Date.parse(end)),"PREVIOUS_GEOMETRY");
 return end;
}

export function successorGeometry({root,cycle,predecessorLastServiceEndUtc}){
 const end=Date.parse(predecessorLastServiceEndUtc);
 need(Number.isInteger(cycle)&&cycle>=3&&Number.isFinite(end),"GEOMETRY_INPUT");
 const pairs=readFileSync(join(root,PAIR_SELECTION));
 const firstRunDateUtc=new Date(end+GAP_DAYS*DAY).toISOString().slice(0,10);
 const solved=proposeP5RealCorrectedPairDateGeometry({ownerCorrectedReadback:JSON.parse(pairs),firstRunDateUtc});
 need(solved.status==="DATE_GEOMETRY_CANDIDATE_ONLY_NOT_SCIENCE_FREEZE"&&solved.days.length===31,"NO_DATES");
 // The schema and "cycle1..." names are the ones the unchanged compiler reads.
 return {schema:"travnr.phase6b.cycle2.original-date-geometry-review-candidate.v1",status:"PROPOSED_NOT_SIGNED_NOT_APPROVED_NO_GO",
  builder:"travnr.uv022.successor-geometry.v1",cycle,cycle1LastServiceEndUtc:predecessorLastServiceEndUtc,predecessorLastServiceEndUtc,
  firstRunDateUtc,lastRunDateUtc:solved.lastRunDateUtc,dateMapSha256:solved.dateMapSha256,basisOwnerPairBlobSha:gitBlobSha1(pairs),
  days:solved.days,skippedDatesByReason:solved.skippedDatesByReason,treatmentAssigned:false,paidGo:false};
}

export function beaconSeed({geometry,frameSha256,freezeUtc,agreed}){
 need(agreed.round===selectSeedRound({freezeUtc}),"NOT_THE_FIRST_ROUND_AFTER_THE_FREEZE");
 const derived=deriveCycleSeed({geometrySha256:digest(geometry),frameSha256,agreed});
 return {schema:"travnr.phase6b.cycle2.prospective-seed-proposal.v1",status:"PROPOSED_NOT_INDEPENDENTLY_WITNESSED_NO_GO",
  frozenGeometrySha256:digest(geometry),frameSha256,asOfUtc:new Date(roundTimeMs(agreed.round)).toISOString(),
  crossoverSeed:derived.crossoverSeed,method:derived.method,independentSeedWitnessVerified:false,selectedUsingOutcomeOrCost:false,paidGo:false,
  beacon:{chainHash:derived.chainHash,freezeUtc,round:agreed.round,randomness:agreed.randomness,signature:agreed.signature,relays:agreed.relays}};
}

/** Recomputes the seed record from its own beacon values; any difference refuses. */
export function verifyBeaconSeed({geometry,frameSha256,seed}){
 const b=seed?.beacon;
 need(b&&b.chainHash===DRAND_DEFAULT_CHAIN.chainHash&&Array.isArray(b.relays),"SEED_WITHOUT_A_BEACON");
 const agreed=verifyBeaconAgreement({round:b.round,responses:b.relays.map(relay=>({relay,round:b.round,randomness:b.randomness,signature:b.signature}))});
 need(JSON.stringify(beaconSeed({geometry,frameSha256,freezeUtc:b.freezeUtc,agreed}))===JSON.stringify(seed),"SEED_DOES_NOT_REPRODUCE");
 return seed;
}

const read=(root,path)=>JSON.parse(readFileSync(resolve(root,path),"utf8"));
const write=(root,path,value)=>writeFileSync(join(root,path),Buffer.isBuffer(value)?value:JSON.stringify(value,null,1)+"\n",{flag:"wx"});

/** readFrame(geometry) is the read-only airport frame check, run before the seed exists. */
export async function freeze({root,cycle,previousSettingsPath,readFrame,nowMs=Date.now()}){
 const previous=read(root,previousSettingsPath);
 need(previous.cycle===cycle-1,"PREVIOUS_SETTINGS_ARE_NOT_THE_CYCLE_BEFORE");
 const dir=cycleDirectory(cycle),geometry=successorGeometry({root,cycle,predecessorLastServiceEndUtc:lastServiceEnd(read(root,previous.geometry))});
 need(!existsSync(join(root,dir,"freeze.json")),"ALREADY_FROZEN");
 const frame=await readFrame(geometry);
 need(frame?.status==="CYCLE2_FRAME_PAIR_ELIGIBILITY_MATCH_REVIEW_REQUIRED"&&frame.geometrySha256===digest(geometry),"FRAME_CHECK_FAILED");
 // One study, one airport frame: a changed frame is a new study decision.
 need(frame.frameSha256===read(root,previous.frame).frameSha256,"AIRPORT_FRAME_CHANGED");
 need(Date.parse(frame.observedAtUtc)<=nowMs+60000,"FRAME_CLOCK");
 mkdirSync(join(root,dir),{recursive:true});
 const freezeUtc=new Date(nowMs).toISOString();
 write(root,dir+"/date-geometry.json",geometry);
 write(root,dir+"/frame-readback.json",frame);
 write(root,dir+"/freeze.json",{schema:"travnr.uv022.successor-freeze.v1",cycle,freezeUtc,geometrySha256:digest(geometry),
  previousSettings:previousSettingsPath,seedRound:selectSeedRound({freezeUtc})});
 return {status:"DATES_FROZEN_WAIT_FOR_THE_SEED_ROUND",firstRunDateUtc:geometry.firstRunDateUtc,lastRunDateUtc:geometry.lastRunDateUtc,
  seedRound:selectSeedRound({freezeUtc}),seedAvailableUtc:new Date(roundTimeMs(selectSeedRound({freezeUtc}))).toISOString()};
}

export async function complete({root,cycle,remainingUnits,fetchJson,nowMs=Date.now()}){
 need(Number.isInteger(remainingUnits)&&remainingUnits>=0,"REMAINING_UNITS");
 const dir=cycleDirectory(cycle),frozen=read(root,dir+"/freeze.json"),previous=read(root,frozen.previousSettings);
 const geometry=read(root,dir+"/date-geometry.json");
 need(digest(geometry)===frozen.geometrySha256,"DATES_CHANGED_AFTER_THE_FREEZE");
 const agreed=await fetchAgreedBeacon({round:frozen.seedRound,fetchJson,nowMs});
 const frame=read(root,dir+"/frame-readback.json");
 const seed=beaconSeed({geometry,frameSha256:frame.frameSha256,freezeUtc:frozen.freezeUtc,agreed});
 const paths={geometry:dir+"/date-geometry.json",frame:dir+"/frame-readback.json",seed:dir+"/prospective-seed.json"};
 write(root,paths.seed,seed);
 const x=buildActualCycleTwoReviewCandidate(root,undefined,sha256(readFileSync(resolve(root,previous.providerRights))),undefined,remainingUnits,undefined,paths);
 need(x.receipt.providerRightsVerified===true,"RIGHTS_REVIEW_NOT_MATCHED");
 for(const f of x.files)write(root,dir+"/phase6-source-day-"+String(f.runDayIndex).padStart(2,"0")+".json",Buffer.from(f.bytes));
 const {seedWitness,next,nextGeometry,...carried}=previous;
 const settings={...carried,...paths,cycle,packageSource:"successor-beacon",previousSettings:frozen.previousSettings,
  signedManifestSha256:x.stage.manifestSha256,signedCalendarSha256:x.stage.calendarSha256,apiUnitsRemainingAtReview:remainingUnits};
 const {buildStage}=await import("./uv022-cycle-stage.mjs");
 settings.signedCostSha256=buildStage({root,settings,codeSha40:"0".repeat(40)}).costSha256;
 write(root,dir+"/stage-settings.json",settings);
 return {status:"CYCLE_FILES_WRITTEN_NOTHING_SIGNED_OR_STAGED",cycle,firstRunDateUtc:geometry.firstRunDateUtc,
  lastRunDateUtc:geometry.lastRunDateUtc,plannedUnits:x.receipt.historicalBudgetUnits,manifestSha256:settings.signedManifestSha256};
}

if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url){
 const root=resolve(new URL("..",import.meta.url).pathname),[,,mode,cycle,third]=process.argv;
 const readFrame=async geometry=>{
  const {inspectCycleTwoFrame}=await import("./uv022-cycle2-frame-readonly.mjs");
  const {admitDatabaseUrl}=await import("./uv022-cycle-stage.mjs");
  const {default:pg}=await import("pg");
  const pool=new pg.Pool({connectionString:admitDatabaseUrl(process.env.UV022_READBACK_DATABASE_URL,null),max:1,connectionTimeoutMillis:8000,
   query_timeout:40000,options:"-c default_transaction_read_only=on"});
  try{return await inspectCycleTwoFrame({pool,geometry,expectedGeometrySha256:digest(geometry)});}finally{await pool.end().catch(()=>{});}
 };
 try{
  need(mode==="freeze"||mode==="complete","USAGE_FREEZE_OR_COMPLETE");
  const fetchJson=async url=>{const r=await fetch(url,{signal:AbortSignal.timeout(10000)});need(r.ok,"BEACON_RELAY_HTTP");return r.json()};
  console.log(JSON.stringify(mode==="freeze"?await freeze({root,cycle:Number(cycle),previousSettingsPath:third,readFrame}):
   await complete({root,cycle:Number(cycle),remainingUnits:Number(third),fetchJson})));
 }catch(e){console.error(/^UV022_[A-Za-z0-9_]+$/.test(e?.message??"")?e.message:"UV022_SUCCESSOR_FAILED "+(e?.code??e?.message??""));process.exitCode=2}
}
