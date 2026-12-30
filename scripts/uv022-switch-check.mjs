// Are the approval switches the collection jobs need actually on?
// The paid and outcome jobs read them only when work is due, so a wrong one
// used to show first on the day it lost data. Prints names, never values.
import {pathToFileURL} from "node:url";
import {clockRules} from "./uv022-clock-rules.mjs";
export const REQUIRED=Object.freeze({
 V39_P5_SOURCE_OWNER_APPROVED:"1",V39_PHASE5_FREEZE_SIGNED:"1",V39_PHASE5_SOURCE_RIGHTS_APPROVED:"1",
 V39_P5_SEVEN_REST_BUDGET_SIGNED:"1",V39_P5_REST_UNIT_PRICE_APPROVED:"1",V39_P5_SOURCE_DB_ROLE_REVIEWED:"1",
 V39_PHASE6_PROCESS_ARMED:"1",P6_PRIVATE_SOURCE_STORED_REVIEW_APPROVED:"1",P6_PRIVATE_SOURCE_TRANSPORT_APPROVED:"1",
 P6_PRIVATE_POST_STORED_REVIEW_APPROVED:"1",P6_PHASE7_PRIVATE_REVIEW_TRANSPORT_APPROVED:"1",
 P6_PHASE7_POST_RECOVERY_APPROVED:"1",V39_P5_POST_OWNER_APPROVED:"1",V39_P5_POST_INDEPENDENT_REST_ROLES_APPROVED:"1",
 P5_CD_GH_PREPARE_ARMED:"1",P5_CD_GH_PREPARE_PRIVATE_DAY_APPROVED:"1",P5_CD_GH_PRE_ARMED:"1",P5_CD_GH_PRE_STOP:"0"});
// Only the 24-hour records use these. Reported, never a failure.
export const PAUSED=Object.freeze(["P6_T24_CUSTODY_APPROVED","P5_CD_GH_T24_PREPARE_APPROVED","P5_CD_GH_T24_WITNESS_APPROVED"]);
export function switchCheck(env){
 const notMet=Object.entries(REQUIRED).filter(([k,v])=>env[k]!==v).map(([k])=>k);
 return {status:notMet.length?"UV022_SWITCH_NOT_MET":"UV022_SWITCHES_OK",checked:Object.keys(REQUIRED).length,notMet,
  pausedOnlyNotMet:PAUSED.filter(k=>env[k]!=="1")};
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
 const r=switchCheck(process.env);
 console.log(JSON.stringify(r));
 // Local times in requests are only right if this Node has current rules.
 const c=clockRules();
 console.log(JSON.stringify(c));
 if(r.notMet.length||c.outdated.length)process.exitCode=2;
}
