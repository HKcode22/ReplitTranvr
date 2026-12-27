// Turns one signed cycle package into the exact calendar-staging input.
// Cycle-independent: every cycle fact arrives in the arguments (signed package,
// geometry file, pair file, stage settings). Pure and offline.
// The hub/region rotation is the unchanged Cycle 1 rule. Its four rotation
// seeds and the 31 daily draw seeds are derived from the witnessed cycle seed,
// so nobody chooses them and anyone can recompute them.
import {createHash} from "node:crypto";
import {proposeP5OrdinaryHubRegionRotation} from "../lib/disruption/phase5ProspectiveOrdinaryHubRegionRotation_v39.ts";
import {inspectP5B0062InertCalendarOnlyRows} from "../lib/disruption/phase5B0062InertCalendarUtcBudgetStage_v39.mjs";

const SLOTS=["HUB","MID_A","MID_B","REGIONAL"];
const HEX=/^[0-9a-f]{64}$/;
const need=(v,c)=>{if(!v)throw Error("UV022_CYCLE_STAGE_INPUT_"+c)};
const sha256=x=>createHash("sha256").update(typeof x==="string"||Buffer.isBuffer(x)?x:JSON.stringify(x)).digest("hex");
export const gitBlobSha1=bytes=>createHash("sha1").update("blob "+bytes.length+"\0").update(bytes).digest("hex");

/** Domain-separated, so one witnessed seed yields independent values per purpose and day. */
export function deriveStageSeed({crossoverSeed,calendarSha256,frameSha256,purpose}){
 need(HEX.test(crossoverSeed??"")&&HEX.test(calendarSha256??"")&&HEX.test(frameSha256??"")&&typeof purpose==="string"&&purpose,"SEED_INPUT");
 return sha256({schema:"travnr.uv022.derived-stage-seed.v1",crossoverSeed,calendarSha256,frameSha256,purpose});
}

export function completeCycleStageInput({base,geometry,pairSelectionBytes,crossoverSeed,settings,codeSha40}){
 need(/^[0-9a-f]{40}$/.test(codeSha40??""),"CODE_SHA");
 need(settings?.schema==="travnr.uv022.cycle-stage-settings.v1"&&Number.isInteger(settings.cycle)&&settings.cycle>0,"SETTINGS");
 need(base&&[base.manifestSha256,base.calendarSha256,base.configSha256,base.frameSha256].every(x=>HEX.test(x??""))&&
  Array.isArray(base.calendarDays)&&base.calendarDays.length===31,"PACKAGE");
 need(base.manifestSha256===settings.signedManifestSha256,"NOT_THE_SIGNED_MANIFEST");
 need(base.calendarSha256===settings.signedCalendarSha256,"NOT_THE_SIGNED_CALENDAR");
 // The signed geometry names its pair-airport source by git blob; refuse any other bytes.
 need(Buffer.isBuffer(pairSelectionBytes)&&gitBlobSha1(pairSelectionBytes)===geometry?.basisOwnerPairBlobSha,"PAIR_SELECTION_NOT_THE_SIGNED_BASIS");
 const pairSelection=JSON.parse(pairSelectionBytes.toString("utf8"));
 const seed=purpose=>deriveStageSeed({crossoverSeed,calendarSha256:base.calendarSha256,frameSha256:base.frameSha256,purpose});
 const rotation=proposeP5OrdinaryHubRegionRotation({
  ownerCorrectedReadback:pairSelection,firstRunDateUtc:geometry.firstRunDateUtc,
  claimedRotationSeeds:Object.fromEntries(SLOTS.map(s=>[s,seed("ROTATION_"+s)]))
 });
 // The rotation re-derives the dates itself; they must be the signed ones.
 need(rotation.dateMapSha256===geometry.dateMapSha256,"ROTATION_DATES_DIFFER_FROM_SIGNED_GEOMETRY");
 const pairs=new Map(pairSelection.candidatePairAirportSets.map(p=>[p.pairId,p.airports]));
 const calendarDays=base.calendarDays.map((d,i)=>{
  const n=i+1,signed=geometry.days[i],slot=rotation.all31SlotMetadata[i];
  need(d.runDayIndex===n&&signed.runDayIndex===n&&slot.runDayIndex===n&&d.startUtc===signed.conservativeStartUtc,"DAY_ORDER_OR_START");
  let pairAirportSet=null;
  if(d.pairId!==null){
   const source=pairs.get(signed.pairId);
   need(source&&SLOTS.every(s=>source[s]?.icao===d.pairAirportSet?.[s]?.icao),"PAIR_AIRPORTS_DIFFER");
   pairAirportSet=Object.fromEntries(SLOTS.map(s=>[s,{icao:source[s].icao,region:source[s].region}]));
  }
  const slotRegions=pairAirportSet?Object.fromEntries(SLOTS.map(s=>[s,pairAirportSet[s].region])):{...slot.slotRegions};
  return {
   runDayIndex:n,
   budgetDayId:settings.budgetDayIdPrefix+d.startUtc.slice(0,10).replace(/-/g,"")+"-"+String(n).padStart(2,"0"),
   startUtc:d.startUtc,utcSlot:d.utcSlot,timeClass:d.timeClass,windowShape:d.windowShape,partition:d.partition,
   pairId:d.pairId,crossoverPeriod:d.crossoverPeriod,pairRole:d.pairRole,drawType:d.drawType,
   slotRegions,anchorIcao:pairAirportSet?pairAirportSet.HUB.icao:slot.anchorIcao,pairAirportSet,
   frozenDrawSeed:seed("DAY_DRAW_"+String(n).padStart(2,"0"))
  };
 });
 inspectP5B0062InertCalendarOnlyRows(calendarDays);
 const c=String(settings.cycle).padStart(2,"0");
 return {
  schema:"v39.phase5.b0062-inert-utc-stage-input.v1",
  manifestSha256:base.manifestSha256,calendarSha256:base.calendarSha256,
  configSha256:base.configSha256,frameSha256:base.frameSha256,codeSha40,
  phase6AuthorizationId:"AUTH-UV022-C"+c+"-"+base.manifestSha256.slice(0,16),
  phase6StartDateUtc:calendarDays[0].startUtc.slice(0,10),
  predecessorEvidenceIds:[
   "uv022.manifest:"+base.manifestSha256.slice(0,32),
   "uv022.geometry:"+sha256(geometry).slice(0,32),
   "uv022.pair-blob:"+geometry.basisOwnerPairBlobSha,
   "uv022.cycle-seed:"+sha256(crossoverSeed).slice(0,32)
  ],
  calendarDays,expectedSignedCalendarRowsSha256:sha256(calendarDays),
  alertSafety:{...settings.alertSafety},
  slotBudgetInput:base.slotBudgetInput,
  expectedSignedSlotEnvelopeSha256:base.expectedSignedSlotEnvelopeSha256
 };
}
