// G11/G16: deterministic, disabled successor migration bundle. No DB client,
 // activation, new authority or signing. Existing reviewed builders are the
 // sole DDL source. Approval must bind the exact candidate separately.
import {createHash} from "node:crypto";
import {buildCycleEpochNamespaceCandidate} from "./uv022-cycle-epoch-namespace.mjs";
import {buildCycleCalendarDrawNamespaceCandidate} from "./uv022-cycle-calendar-draw-namespace.mjs";
import {buildCycleAuthorityHistoryCandidate} from "./uv022-cycle-authority-history.mjs";
import {buildCycleAuthorityRolloverCandidate} from "./uv022-cycle-authority-rollover.mjs";
import {buildCycleRetentionCandidate} from "./uv022-cycle-retention-candidate.mjs";
const hash=x=>createHash("sha256").update(x).digest("hex");
const need=(x,c)=>{if(!x)throw Error("UV022_SUCCESSOR_BUNDLE_"+c)};
const exact=(x,ks)=>x&&Object.getPrototypeOf(x)===Object.prototype&&Object.keys(x).sort().join("|")===ks.slice().sort().join("|");
const sha=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x);
export function compileDisabledSuccessorMigration({predecessor,successor,rollover,retentionBytes}){
 need(exact(predecessor,["manifestSha256","calendarSha256"])&&exact(successor,["manifestSha256","calendarSha256"])&&[predecessor,successor].every(x=>sha(x.manifestSha256)&&sha(x.calendarSha256)),"SCOPE");
 const groups=[
  ["authorizationHistory",buildCycleAuthorityHistoryCandidate(predecessor,successor)],
  ["privateEpoch",buildCycleEpochNamespaceCandidate(predecessor.manifestSha256,successor.manifestSha256)],
  ["calendarDraw",buildCycleCalendarDrawNamespaceCandidate(predecessor.calendarSha256,successor.calendarSha256)],
  ["retention",buildCycleRetentionCandidate(predecessor,successor,retentionBytes)],
  ["disabledRollover",buildCycleAuthorityRolloverCandidate(predecessor,successor,rollover)]
 ];
 // Explicit owner guard BEFORE any DDL; underlying rollover repeats it.
 // Every builder remains candidate-only and must execute in this one
 // transaction or not at all. No auto-activation or partial migration.
 const guard=groups.at(-1)[1][0];
 const statements=[guard,...groups.flatMap(([name,rows])=>name==="disabledRollover"?rows.slice(1):rows)];
 const sql=["BEGIN","SET LOCAL lock_timeout='1500ms'","SET LOCAL statement_timeout='60000ms'",...statements,"COMMIT"].map(x=>x.replace(/;\s*$/,"")+";").join("\n")+"\n";
 const scope={predecessor:structuredClone(predecessor),successor:structuredClone(successor),groups:groups.map(([name,rows])=>({name,statements:rows.length,sha256:hash(JSON.stringify(rows))})),sqlSha256:hash(sql)};
 const out={status:"DISABLED_SUCCESSOR_MIGRATION_CANDIDATE_NOT_AUTHORIZED",...scope,scopeSha256:hash(JSON.stringify(scope)),providerCalls:0,databaseWrites:0,paidGo:false,commissioned:false};
 return Object.freeze(Object.defineProperty(out,"privateSql",{value:sql,enumerable:false}));
}
export function verifyDisabledSuccessorMigration(input,expectedScopeSha256,expectedSqlSha256){
 need(sha(expectedScopeSha256)&&sha(expectedSqlSha256),"REVIEW_COMMITMENTS");
 const result=compileDisabledSuccessorMigration(input);
 need(result.scopeSha256===expectedScopeSha256&&result.sqlSha256===expectedSqlSha256,"REVIEW_BYTES_DRIFT");
 // Digest equality is NOT an independent signature, execution or approval.
 return result;
}
