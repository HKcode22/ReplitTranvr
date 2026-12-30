// Stages one cycle's 31-day calendar and cost ceilings, disabled and unpaid.
//   node --import tsx scripts/uv022-cycle-stage.mjs <config/phase6b/cycle-NN/stage-settings.json>
// UV022_STAGE_MODE:
//   preview            offline; prints the two digests the owner approves
//   check-logins       read-only; proves both existing restricted logins still work
//   calendar | cost    one commit each, only for the exact approved digest
//   readback-calendar | readback   independent read-only comparison
//   check-turnover     read-only; shows the cycle now in the day-numbered tables
//   turnover           moves a finished cycle into history; approved by its manifest
//   turnover-restore   puts it back
//   check-preservation read-only; is this cycle's preservation-rule row there
//   preservation       adds that row once; approved by the manifest digest
//   check-enable       read-only; reports everything switching on would check
//   enable             switches the staged cycle on; needs the calendar signature
//                      and the preservation row
//   disable            switches off whatever is on (the stop; needs no package)
//   check-research-writer  writes each research table and rolls it all back
//   frame-readback     read-only; are the paired airports of the next calendar
//                      (settings.nextGeometry) still eligible
// Once a calendar is staged, later steps rebuild the package with the commit
// stored in that row, so a code fix does not force a new stage and the approved
// digest stays the same. A changed package still has another digest.
// No provider key, no retry. The writers themselves refuse any state that is
// not empty or exactly disabled.
import pg from "pg";
import {createHash} from "node:crypto";
import {execFileSync} from "node:child_process";
import {readFileSync} from "node:fs";
import {resolve} from "node:path";
import {pathToFileURL} from "node:url";
import {buildActualCycleTwoReviewCandidate} from "./uv022-cycle2-review-candidate.mjs";
import {inspectCycleTwoFrame} from "./uv022-cycle2-frame-readonly.mjs";
import {writerClient,checkWriter} from "./uv022-notes-publish.mjs";
import {readContentReport} from "./uv022-content-report.mjs";
import {P5_TWO_STAGE_ROLES,verifyP5TwoStageOneLiveSession} from "./v39_phase5_two_stage_logins_independent_live_readonly_once.mjs";
import {completeCycleStageInput} from "../server/collection/cycle-stage-input.mjs";
import {inspectSwitchOn,switchCycleOn,switchCycleOff,verifyCalendarApproval} from "../server/collection/cycle-switch.mjs";
import {runTurnoverStep} from "./uv022-cycle-turnover.mjs";
import {preservationRow,inspectPreservationRow,installPreservationRow} from "../server/collection/preservation-row.mjs";
import {compileP5InertB0062UtcStagePacket,commitP5InertB0062UtcStageOnce} from "../server/lib/disruption/phase5B0062InertCalendarUtcBudgetStage_v39.mjs";
import {buildP5V0082UnknownAirportSevenCostOnlyDraft} from "../server/lib/disruption/phase5V0082UnknownAirportSevenCostOnlyDraft_v39.mjs";
import {compileP5V0093CostOnlySevenRestReview,commitP5V0093CostOnlySevenRestOnce} from "../server/lib/disruption/phase5V0093CostOnlySevenRestFreezeWriter_v39.mjs";
import {inspectP5B0062IndependentCalendarStage,inspectP5V0093IndependentExactPostStage} from "../server/lib/disruption/phase5V0093IndependentPostStageReadback_v39.mjs";

import {lastServiceEnd,verifyBeaconSeed} from "./uv022-cycle-successor.mjs";
import {computeGeneratorSha256} from "./uv022-standing-generator-digest.mjs";

const HEX=/^[0-9a-f]{64}$/;
const need=(v,c)=>{if(!v)throw Error("UV022_CYCLE_STAGE_"+c)};
const digest=x=>createHash("sha256").update(JSON.stringify(x)).digest("hex");
export const STAGE_MODES=Object.freeze(["preview","check-logins","content-report","calendar","cost","readback-calendar","readback","check-turnover","turnover","turnover-restore","check-preservation","preservation","check-enable","enable","disable","frame-readback","check-research-writer"]);
const [CALENDAR_ROLE,COST_ROLE]=P5_TWO_STAGE_ROLES;

// A later cycle adds a source here (or emits a package file); the stage rules above do not change.
const PACKAGE_SOURCES={
 "cycle2-review-candidate":(root,settings,read)=>{
  const w=JSON.parse(read(settings.seedWitness)).witness;
  const rights=createHash("sha256").update(read(settings.providerRights)).digest("hex");
  const x=buildActualCycleTwoReviewCandidate(root,
   {witnessPublicKeyPem:w.witnessPublicKeyPem,witnessSignatureBase64:w.signatureBase64,excludedSignerFingerprints:w.excludedSignerFingerprints},
   rights,undefined,settings.apiUnitsRemainingAtReview,undefined,
   {geometry:settings.geometry,frame:settings.frame,seed:settings.seed});
  need(x.receipt.independentSeedWitnessVerified===true&&x.receipt.providerRightsVerified===true,"SEED_WITNESS_OR_RIGHTS_NOT_VERIFIED");
  return {base:x.stage,files:x.files,crossoverSeed:JSON.parse(read(settings.seed)).crossoverSeed};
 },
 // Cycle 3 and later: the seed is a public randomness round, checked here from
 // the record itself, so no person witnesses it.
 "successor-beacon":(root,settings,read)=>{
  const geometry=JSON.parse(read(settings.geometry)),frame=JSON.parse(read(settings.frame));
  const seed=verifyBeaconSeed({geometry,frameSha256:frame.frameSha256,seed:JSON.parse(read(settings.seed))});
  const rightsSha256=createHash("sha256").update(read(settings.providerRights)).digest("hex");
  const x=buildActualCycleTwoReviewCandidate(root,undefined,rightsSha256,undefined,settings.apiUnitsRemainingAtReview,undefined,
   {geometry:settings.geometry,frame:settings.frame,seed:settings.seed});
  need(x.receipt.providerRightsVerified===true,"RIGHTS_REVIEW_NOT_VERIFIED");
  // What a standing approval is checked against.
  const standing={cycleNumber:settings.cycle,plannedUnits:x.receipt.historicalBudgetUnits,
   remainingProviderUnits:settings.apiUnitsRemainingAtReview,rightsReviewSha256:rightsSha256,
   successorStartUtc:geometry.days[0].conservativeStartUtc,successorEndUtc:lastServiceEnd(geometry),
   predecessor:{lastServiceEndUtc:geometry.predecessorLastServiceEndUtc,authorityEnabled:false},
   generatorSha256:computeGeneratorSha256(root)};
  return {base:x.stage,files:x.files,crossoverSeed:seed.crossoverSeed,standing};
 }
};

export function buildStage({root,settingsPath,codeSha40,settings:given}){
 const read=p=>readFileSync(resolve(root,p));
 const settings=given??JSON.parse(read(settingsPath));
 const source=PACKAGE_SOURCES[settings.packageSource];
 need(source,"UNKNOWN_PACKAGE_SOURCE");
 const {base,crossoverSeed,files,standing}=source(root,settings,read);
 const input=completeCycleStageInput({base,geometry:JSON.parse(read(settings.geometry)),
  pairSelectionBytes:read(settings.pairSelection),crossoverSeed,settings,codeSha40});
 const stageSha256=digest(input);
 const costSha256=buildP5V0082UnknownAirportSevenCostOnlyDraft({schema:"v39.phase5.v0082-cost-only-from-slot-input.v1",
  slotBudgetInput:input.slotBudgetInput,expectedReviewerSlotEnvelopeSha256:input.expectedSignedSlotEnvelopeSha256}).costOnlyCategoryDraftSha256;
 return {settings,input,stageSha256,costSha256,files,standing};
}

// The writers take these review statements. They are true for a commit only
// after the dispatched approval digest matched; otherwise they are comparison context.
const reviewFor=stageSha256=>({expectedSignedStagePacketSha256:stageSha256,expectedExactWriterRole:CALENDAR_ROLE.role,
 independentCalendarTreatmentReviewApproved:true,independentProviderAccountAndRestBudgetReviewApproved:true,narrowPrelaunchOwnerApproved:true});
const freezeFor=(stageSha256,costSha256)=>({expectedStagedB0062PacketSha256:stageSha256,
 expectedSignedSevenCategoryCostSha256:costSha256,expectedExactBudgetWriterRole:COST_ROLE.role,
 independentProspectiveCalendarAndTreatmentApproved:true,independentRealProviderRangeAndRestBudgetApproved:true,
 independentSourceContentsRightsForIntendedUseApproved:false,sourceUseDeferredToPhase6Activation:true,
 exactRestrictedNoProviderBudgetFreezeApproved:true});

export function checkStage(stage){
 const review=reviewFor(stage.stageSha256),freeze=freezeFor(stage.stageSha256,stage.costSha256);
 const packet=compileP5InertB0062UtcStagePacket(stage.input,review);
 compileP5V0093CostOnlySevenRestReview(stage.input,review,freeze);
 return {review,freeze,packet};
}

/** This cycle's row, from the stored field rules and this cycle's review. */
export const preservationRowFor=(env,stage)=>preservationRow({storedPolicyBase64:env.P6_PHASE7_PRE_POLICY_BASE64,
 cycleReviewBase64:env.P6_PHASE7_PRE_CYCLE_REVIEW_BASE64,manifestSha256:stage.input.manifestSha256,
 firstStartUtc:stage.input.calendarDays[0].startUtc,lastStartUtc:stage.input.calendarDays.at(-1).startUtc,
 publication:stage.settings.publication});

export function admitStageEnvironment(env,mode){
 need(STAGE_MODES.includes(mode),"MODE");
 need(![env.AERODATABOX_API_KEY,env.AERODATABOX_WEBHOOK_SECRET,env.RAPIDAPI_KEY].some(Boolean),"PROVIDER_KEY_PRESENT");
 need(env.NODE_TLS_REJECT_UNAUTHORIZED!=="0"&&(env.ADB_AUTO_COLLECT??"0")==="0","UNSAFE_ENVIRONMENT");
 if(["calendar","cost","enable","preservation","turnover","turnover-restore"].includes(mode))
  need(/^[0-9a-f]{40}$/.test(env.UV022_STAGE_CODE_SHA??"")&&env.UV022_STAGE_CODE_SHA===env.UV022_RELEASE_CODE_SHA,"CODE_IS_NOT_THE_APPROVED_RELEASE");
}

export function admitDatabaseUrl(raw,role){
 let u;try{u=new URL(raw);}catch{need(false,"DATABASE_URL_MISSING");}
 need(["postgresql:","postgres:"].includes(u.protocol)&&u.username&&u.password&&u.pathname==="/neondb"&&!u.hash&&
  u.hostname.endsWith(".neon.tech")&&["","5432"].includes(u.port)&&["require","verify-full"].includes(u.searchParams.get("sslmode"))&&
  [...u.searchParams.keys()].every(k=>["sslmode","channel_binding"].includes(k)),"DATABASE_URL_NOT_TLS_NEONDB");
 if(role)need(decodeURIComponent(u.username)===role,"WRONG_LOGIN_FOR_THIS_STEP");
 else need(!P5_TWO_STAGE_ROLES.some(r=>r.role===decodeURIComponent(u.username)),"READBACK_NEEDS_A_DIFFERENT_LOGIN");
 return raw;
}

export async function readStagedCodeSha(pool){
 const row=(await pool.query("SELECT code_sha FROM clean.adb_phase6_authorization WHERE singleton_key=true")).rows[0];
 need(/^[0-9a-f]{40}$/.test(row?.code_sha??""),"NOTHING_IS_STAGED");
 return row.code_sha;
}

/** The commit the package is rebuilt with: the running one until a calendar is staged. */
export const packageCodeShaFor=async(mode,runningCodeSha40,readStaged)=>{
 if(["preview","calendar"].includes(mode))return runningCodeSha40;
 try{return await readStaged();}catch(e){
  // The readiness check also runs before anything is staged, to show blockers early.
  if(mode==="check-enable"&&e?.message==="UV022_CYCLE_STAGE_NOTHING_IS_STAGED")return runningCodeSha40;
  throw e;
 }
};

async function withPool(url,readOnly,fn){
 const pool=new pg.Pool({connectionString:url,max:1,connectionTimeoutMillis:8000,query_timeout:40000,
  application_name:"uv022_cycle_stage",...(readOnly?{options:"-c default_transaction_read_only=on"}:{})});
 try{return await fn(pool);}finally{await pool.end().catch(()=>{});}
}

/** Every database login with an end date. None listed means none expires. */
export async function readLoginExpiries(pool){
 const out=await pool.query("SELECT rolname,rolvaliduntil FROM pg_roles WHERE rolcanlogin AND rolvaliduntil IS NOT NULL AND isfinite(rolvaliduntil) ORDER BY rolvaliduntil,rolname");
 return out.rows.map(r=>({role:r.rolname,expiresUtc:new Date(r.rolvaliduntil).toISOString()}));
}

export async function runCycleStage(env,{root,settingsPath,codeSha40}){
 const mode=env.UV022_STAGE_MODE||"preview";
 admitStageEnvironment(env,mode);
 if(mode==="check-logins"){
  const results=[];
  for(const spec of P5_TWO_STAGE_ROLES)
   results.push(await withPool(admitDatabaseUrl(env[spec.key],spec.role),true,p=>verifyP5TwoStageOneLiveSession(p,spec)));
  // A login that expires inside the cycle stops its job on that day.
  const first=P5_TWO_STAGE_ROLES[0];
  const loginExpiries=await withPool(admitDatabaseUrl(env[first.key],first.role),true,readLoginExpiries);
  return {status:"BOTH_STAGE_LOGINS_VERIFIED_READ_ONLY",results,loginExpiries};
 }
 if(["check-turnover","turnover","turnover-restore"].includes(mode))
  return withPool(admitDatabaseUrl(env.UV022_OWNER_DATABASE_URL,null),mode==="check-turnover",async pool=>{
   const client=await pool.connect();
   try{return {mode,...await runTurnoverStep(client,{step:mode,approvedManifestSha256:env.UV022_APPROVED_STAGE_SHA256,
    abandonUnfinished:env.UV022_ABANDON_UNFINISHED_CYCLE==="1"})};}
   finally{client.release();}
  });
 if(mode==="content-report"){
  const client=await writerClient(env.UV022_NOTES_DB);
  try{
   await client.query("SET default_transaction_read_only=on");
   return {mode,...await readContentReport(client,new Date(Date.now()-7*86400000).toISOString())};
  }finally{await client.end();}
 }
 if(mode==="check-research-writer"){
  const client=await writerClient(env.UV022_NOTES_DB);
  try{return {mode,...await checkWriter(client)};}finally{await client.end();}
 }
 if(mode==="frame-readback"){
  const settings=JSON.parse(readFileSync(resolve(root,settingsPath)));
  const geometry=JSON.parse(readFileSync(resolve(root,settings.nextGeometry??settings.geometry)));
  return withPool(admitDatabaseUrl(env.UV022_READBACK_DATABASE_URL,null),true,async pool=>
   ({mode,...await inspectCycleTwoFrame({pool,geometry,expectedGeometrySha256:digest(geometry)})}));
 }
 if(mode==="disable")
  return withPool(admitDatabaseUrl(env.UV022_OWNER_DATABASE_URL,null),false,async pool=>({mode,...await switchCycleOff(pool)}));
 // Manifest, calendar and cost digests do not depend on the commit, so a wrong
 // cost digest or a missing signature is refused before any connection.
 if(mode==="cost"||mode==="enable"){
  const local=buildStage({root,settingsPath,codeSha40});
  if(mode==="cost")need(env.UV022_APPROVED_COST_SHA256===local.costSha256,"COST_DIGEST_NOT_APPROVED");
  else verifyCalendarApproval(env.UV022_CALENDAR_SIGNATURE,local.input,local.settings.calendarSignerFingerprintSha256,local.standing);
 }
 const packageCodeSha40=await packageCodeShaFor(mode,codeSha40,()=>withPool(
  mode==="cost"?admitDatabaseUrl(env[COST_ROLE.key],COST_ROLE.role):
  admitDatabaseUrl(env[mode.startsWith("readback")?"UV022_READBACK_DATABASE_URL":"UV022_OWNER_DATABASE_URL"],null),true,readStagedCodeSha));
 const stage=buildStage({root,settingsPath,codeSha40:packageCodeSha40}),{review,freeze,packet}=checkStage(stage);
 const facts={cycle:stage.settings.cycle,codeSha40:packageCodeSha40,releaseCodeSha40:codeSha40,firstServiceStartUtc:stage.input.calendarDays[0].startUtc,
  // Day 1's T-24h request has to be preparable, so the writers refuse a later stage.
  stageBeforeUtc:new Date(Date.parse(stage.input.calendarDays[0].startUtc)-(24*60+50)*60000).toISOString(),
  stageSha256:stage.stageSha256,costSha256:stage.costSha256,cycleApiCeiling:packet.budget.cycleRestCeilingUnits};
 if(mode==="preview")return {status:"CYCLE_STAGE_PREVIEW_NOTHING_WRITTEN",...facts};
 if(mode==="calendar"||mode==="cost"){
  need(HEX.test(env.UV022_APPROVED_STAGE_SHA256??"")&&env.UV022_APPROVED_STAGE_SHA256===stage.stageSha256,"STAGE_DIGEST_NOT_APPROVED");
  const spec=mode==="calendar"?CALENDAR_ROLE:COST_ROLE;
  return withPool(admitDatabaseUrl(env[spec.key],spec.role),false,async pool=>{
   await verifyP5TwoStageOneLiveSession(pool,spec);
   const out=mode==="calendar"?await commitP5InertB0062UtcStageOnce(pool,stage.input,review):
    await commitP5V0093CostOnlySevenRestOnce(pool,stage.input,review,freeze);
   return {...facts,mode,status:out.status,independentReadbackStillRequired:true};
  });
 }
 if(mode==="check-preservation"||mode==="preservation"){
  if(mode==="preservation")need(env.UV022_APPROVED_STAGE_SHA256===stage.input.manifestSha256,"MANIFEST_NOT_APPROVED");
  const row=preservationRowFor(env,stage);
  return withPool(admitDatabaseUrl(env.UV022_OWNER_DATABASE_URL,null),mode==="check-preservation",async pool=>{
   const out=mode==="preservation"?await installPreservationRow(pool,row):await inspectPreservationRow(pool,row);
   return {cycle:stage.settings.cycle,mode,manifestSha256:row.manifest_sha256,validFromUtc:row.valid_from_utc,
    validUntilUtc:row.valid_until_utc,...out};
  });
 }
 if(mode==="check-enable"||mode==="enable"){
  if(mode==="enable")need(HEX.test(env.UV022_APPROVED_STAGE_SHA256??"")&&env.UV022_APPROVED_STAGE_SHA256===stage.stageSha256,"STAGE_DIGEST_NOT_APPROVED");
  const url=admitDatabaseUrl(env.UV022_OWNER_DATABASE_URL,null);
  return withPool(url,true,async reader=>{
   const readback=async()=>{
    const out=await inspectP5V0093IndependentExactPostStage(reader,stage.input,review,freeze);
    need(out.status==="INDEPENDENT_EXACT_B0062_V0093_POST_STAGE_READONLY_MATCH_NO_GO","READBACK_DOES_NOT_MATCH");
   };
   // Switching on without this row would collect flights and keep none.
   const preservation=env.P6_PHASE7_PRE_POLICY_BASE64?
    (await inspectPreservationRow(reader,preservationRowFor(env,stage))).status:"NOT_CHECKED";
   if(mode==="check-enable")return {...facts,mode,preservationRow:preservation,...await inspectSwitchOn(reader,{input:stage.input,readback})};
   need(preservation==="MATCH","PRESERVATION_ROW_"+preservation);
   return withPool(url,false,async writer=>({...facts,mode,...await switchCycleOn(writer,{input:stage.input,stageSha256:stage.stageSha256,
    signature:env.UV022_CALENDAR_SIGNATURE,signerFingerprintSha256:stage.settings.calendarSignerFingerprintSha256,releaseCodeSha40:codeSha40,readback,
    standing:stage.standing})}));
  });
 }
 return withPool(admitDatabaseUrl(env.UV022_READBACK_DATABASE_URL,null),true,async pool=>{
  const out=mode==="readback-calendar"?
   await inspectP5B0062IndependentCalendarStage(pool,stage.input,review,COST_ROLE.role):
   await inspectP5V0093IndependentExactPostStage(pool,stage.input,review,freeze);
  return {...facts,mode,status:out.status};
 });
}

if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
 try{
  const root=resolve(new URL("..",import.meta.url).pathname);
  const codeSha40=execFileSync("git",["rev-parse","HEAD"],{cwd:root,encoding:"utf8"}).trim();
  if(process.env.UV022_STAGE_CODE_SHA&&process.env.UV022_STAGE_CODE_SHA!==codeSha40)need(false,"CHECKOUT_IS_NOT_THE_STATED_CODE");
  need(process.argv[2],"SETTINGS_PATH_REQUIRED");
  console.log(JSON.stringify(await runCycleStage(process.env,{root,settingsPath:process.argv[2],codeSha40}),null,1));
 }catch(e){
  const s=String(e?.message??"");
  console.error(/^(UV022|HOLD_UV022|REFUSED_P5|HOLD_P5|REFUSED)_[A-Z0-9_]+$/.test(s)?s:"UV022_CYCLE_STAGE_UNKNOWN_FAILURE_READ_BACK_BEFORE_ANY_RETRY "+(e?.code??""));
  process.exitCode=1;
 }
}
