// Exact branch-native SQL contract pins for the two owner-installed readers.
// No credential, DB call, role grant, review signature or approval.
import {createHash} from "node:crypto";
import {readFileSync} from "node:fs";
import {productionActors} from "../server/collection/roles.mjs";
import {buildDetachedPostCustodyCensusCandidate,detachedPostCustodyCensusSignature} from "./uv022-post-custody-census.mjs";
const h=x=>createHash("sha256").update(x).digest("hex");
const norm=s=>typeof s==="string"?s.replace(/timestamp with time zone/g,"timestamptz").replace(/, +/g,","):"";
export const detachedPreCommitSignature="phase7_private.read_detached_t6_pre_commit_v39(text,text,text,text,integer,text,text,text,text)";
function body(sql,tag){
 const pieces=sql.split("$"+tag+"$");
 if(pieces.length!==3||!pieces[1].trim())throw Error("UV022_SCIENTIFIC_READER_BODY");
 return pieces[1];
}
export function installedScientificReaderBodies(){
 return Object.freeze({
  POST_CENSUS:body(buildDetachedPostCustodyCensusCandidate()[0],"census"),
  POST_SCOPED:body(readFileSync(new URL("../migrations/staged/V0131__phase7_detached_t6_pre_attestation_read_v39.sql",import.meta.url),"utf8"),"read")
 });
}
export function installedScientificReaderPins(){
 const b=installedScientificReaderBodies();
 return Object.freeze({POST_CENSUS:Object.freeze({signature:detachedPostCustodyCensusSignature,bodySha256:h(b.POST_CENSUS)}),POST_SCOPED:Object.freeze({signature:detachedPreCommitSignature,bodySha256:h(b.POST_SCOPED)})});
}
export function scientificReaderPlanMatches(plan,alias){
 const p=installedScientificReaderPins()[alias],a=plan?.roles?.[alias];
 const expected=alias==="POST_CENSUS"?["SOURCE","V39_P5_SOURCE_DATABASE_URL",productionActors.SOURCE.login]:alias==="POST_SCOPED"?["POST_SCOPED","P6_PHASE7_POST_SCOPED_DATABASE_URL",productionActors.POST_SCOPED.login]:null;
 return !!p&&!!expected&&a?.actor===expected[0]&&a.databaseUrlEnv===expected[1]&&a.expectedLogin===expected[2]&&Array.isArray(a.functions)&&a.functions.filter(f=>norm(f.signature)===p.signature).length===1&&a.functions.some(f=>norm(f.signature)===p.signature&&f.bodySha256===p.bodySha256&&f.execute===true&&f.securityDefiner===true);
}
