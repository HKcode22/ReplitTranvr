// The one database row each cycle needs before anything can be preserved. The
// protected PRE writer reads it by the cycle's manifest and refuses to store a
// record without it. Every column comes from the stored field rules and their
// review for that cycle; this module decides nothing about what may be kept.
import {loadPacketBPolicy,researchDigest} from "./packet.mjs";

const TABLE="phase7_private.pre_preservation_policy_v39";
const need=(ok,code)=>{if(!ok)throw Error("UV022_PRESERVATION_ROW_"+code)};
const DAY=86400000;
const limits=fields=>Object.fromEntries(fields.map(x=>[x.name,x.bucketCount]));
const COLUMNS=["manifest_sha256","contract_sha256","profile_sha256","rights_sha256","policy_review_sha256",
 "valid_from_utc","valid_until_utc","feature_dictionary_sha256","contract_version","feature_bucket_limits",
 "label_bucket_limits","mapping_hours","research_expiry_utc"];

/** The row for one cycle. `publication` is the cycle's own settings block that
 * says how long before the first day and after the last day records are made. */
export function preservationRow({storedPolicyBase64,cycleReviewBase64,manifestSha256,firstStartUtc,lastStartUtc,publication}){
 const stored=JSON.parse(Buffer.from(storedPolicyBase64??"","base64").toString("utf8"));
 const review=cycleReviewBase64?JSON.parse(Buffer.from(cycleReviewBase64,"base64").toString("utf8")):stored.review;
 const reviewSha256=researchDigest(review);
 const policy=loadPacketBPolicy({...stored,review,reviewSha256},reviewSha256);
 need(review.manifestSha256===manifestSha256,"REVIEW_IS_FOR_ANOTHER_CYCLE");
 const before=publication?.validDaysBeforeFirstStart,after=publication?.validDaysAfterLastStart;
 const first=Date.parse(firstStartUtc),last=Date.parse(lastStartUtc),research=Date.parse(review.researchExpiryUtc);
 need(Number.isSafeInteger(before)&&before>=0&&Number.isSafeInteger(after)&&after>=1&&
  Number.isFinite(first)&&Number.isFinite(last)&&last>=first&&Number.isFinite(research),"CYCLE_WINDOW");
 const until=last+after*DAY;
 need(research>=until,"RESEARCH_RETENTION_ENDS_BEFORE_THE_CYCLE");
 return Object.freeze({manifest_sha256:manifestSha256,contract_sha256:review.contractSha256,profile_sha256:review.profileSha256,
  rights_sha256:review.rightsSha256,policy_review_sha256:reviewSha256,
  valid_from_utc:new Date(first-before*DAY).toISOString(),valid_until_utc:new Date(until).toISOString(),
  feature_dictionary_sha256:policy.contract.featureDictionarySha256,contract_version:policy.contract.version,
  feature_bucket_limits:limits(policy.contract.features),label_bucket_limits:limits(policy.contract.labels),
  mapping_hours:review.mappingHours,research_expiry_utc:review.researchExpiryUtc});
}

const sorted=x=>JSON.stringify(Object.keys(x??{}).sort().map(k=>[k,x[k]]));
const same=(column,stored,wanted)=>column.endsWith("_utc")?new Date(stored).getTime()===Date.parse(wanted):
 column.endsWith("_limits")?sorted(stored)===sorted(wanted):stored===wanted;

/** ABSENT, MATCH or DIFFERENT, without changing anything. */
export async function inspectPreservationRow(client,row){
 const q=await client.query("SELECT "+COLUMNS.join(",")+" FROM "+TABLE+" WHERE manifest_sha256=$1",[row.manifest_sha256]);
 if(q.rows.length===0)return {status:"ABSENT",differs:[]};
 need(q.rows.length===1,"MORE_THAN_ONE_ROW");
 const differs=COLUMNS.filter(c=>!same(c,q.rows[0][c],row[c]));
 return {status:differs.length?"DIFFERENT":"MATCH",differs};
}

/** Inserts the row once. An existing row is never changed: a different one is
 * refused and left for a person to look at. */
export async function installPreservationRow(client,row){
 const q=await client.query("INSERT INTO "+TABLE+"("+COLUMNS.join(",")+") VALUES("+
  COLUMNS.map((c,i)=>"$"+(i+1)+(c.endsWith("_limits")?"::jsonb":"")).join(",")+") ON CONFLICT (manifest_sha256) DO NOTHING",
  COLUMNS.map(c=>c.endsWith("_limits")?JSON.stringify(row[c]):row[c]));
 const after=await inspectPreservationRow(client,row);
 need(after.status==="MATCH","A_DIFFERENT_ROW_EXISTS");
 return {status:after.status,inserted:q.rowCount===1};
}
