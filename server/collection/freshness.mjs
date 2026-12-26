// G18 FRESH-1: collection-freshness decision (pure, offline). A relay ACK is NOT collection proof; this answers
// "did data actually land?" from read-only rows. No DB, provider or network here; the caller supplies rows read by
// an existing read-only actor. It only classifies: it never starts, retries or replays anything.
const need=(v,c)=>{if(!v)throw Error("UV022_FRESHNESS_"+c)};
const DAY=86400000;
export const FRESHNESS_SQL=Object.freeze(
 "SELECT q.run_day_index::int AS run_day_index, count(a.reservation_sha256)::int AS attempts, "+
 "to_char(max(a.committed_at_utc) AT TIME ZONE 'UTC','YYYY-MM-DD\"T\"HH24:MI:SS.MS\"Z\"') AS last_committed_at_utc "+
 "FROM clean.phase5_fids_allowed_query_v39 q LEFT JOIN clean.phase5_fids_physical_attempt_v39 a "+
 "ON a.query_digest=q.query_digest AND a.manifest_sha256=q.manifest_sha256 "+
 "WHERE q.manifest_sha256=$1 GROUP BY q.run_day_index ORDER BY q.run_day_index");
const isoMs=s=>{const n=Date.parse(s);return typeof s==="string"&&Number.isFinite(n)&&new Date(n).toISOString()===s?n:NaN};
/**
 * rows: [{run_day_index,attempts,last_committed_at_utc|null}] for the ACTIVE manifest only.
 * policy: {firstRunDayStartUtc, serviceEndUtc, minAttemptsPerDay, dayGraceHours, maxGapHours, maxConsecutiveMissedDays}
 */
export function evaluateFreshness({nowMs,rows,policy}){
 need(Number.isSafeInteger(nowMs)&&Array.isArray(rows)&&policy&&typeof policy==="object","INPUT");
 const first=isoMs(policy.firstRunDayStartUtc),end=isoMs(policy.serviceEndUtc);
 const {minAttemptsPerDay:minA,dayGraceHours:grace,maxGapHours:gap,maxConsecutiveMissedDays:maxMiss}=policy;
 need(Number.isFinite(first)&&Number.isFinite(end)&&end>first,"POLICY_WINDOW");
 need([minA,grace,gap,maxMiss].every(Number.isSafeInteger)&&minA>=1&&grace>=1&&grace<=48&&gap>=1&&gap<=240&&maxMiss>=1&&maxMiss<=14,"POLICY_BOUNDS");
 const seen=new Map();
 for(const r of rows){
  need(r&&Number.isSafeInteger(r.run_day_index)&&r.run_day_index>=0&&Number.isSafeInteger(r.attempts)&&r.attempts>=0&&!seen.has(r.run_day_index),"ROW_SHAPE");
  need(r.last_committed_at_utc===null||Number.isFinite(isoMs(r.last_committed_at_utc)),"ROW_TIME");
  seen.set(r.run_day_index,r);
 }
 const reasons=[],missedDays=[];
 const total=Math.ceil((end-first)/DAY);
 let run=0,worst=0,lastMs=null;
 for(let i=0;i<total;i++){
  const dayEnd=Math.min(first+(i+1)*DAY,end)+grace*3600000;
  const r=seen.get(i);
  if(r?.last_committed_at_utc){const t=isoMs(r.last_committed_at_utc);if(lastMs===null||t>lastMs)lastMs=t}
  if(dayEnd>nowMs)continue; // day not yet due for judgement
  if(!r||r.attempts<minA){missedDays.push(i);run++;worst=Math.max(worst,run)}else run=0;
 }
 const inService=nowMs>=first&&nowMs<end;
 if(worst>=maxMiss)reasons.push("CONSECUTIVE_MISSED_DAYS");
 else if(missedDays.length)reasons.push("MISSED_DAYS");
 if(inService&&nowMs-first>gap*3600000&&(lastMs===null||nowMs-lastMs>gap*3600000))reasons.push("NO_RECENT_COMMIT");
 const status=reasons.includes("CONSECUTIVE_MISSED_DAYS")||reasons.includes("NO_RECENT_COMMIT")?"STALE_ALERT":missedDays.length?"DEGRADED_WARN":"FRESH_OK";
 return Object.freeze({status,reasons:Object.freeze(reasons),missedDays:Object.freeze(missedDays),lastCommitUtc:lastMs===null?null:new Date(lastMs).toISOString(),daysJudged:Math.min(total,Math.max(0,Math.floor((nowMs-first-grace*3600000)/DAY)+1)),providerCalls:0,databaseWrites:0,paidGo:false});
}
