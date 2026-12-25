// G11/G16 candidate-only cycle-aware retention. Preserve exact V0108
// classifier, STOP locks, bounded deletion, receipt and ACL. No live installer.
// Requires the separately reviewed namespace and authority-history migrations.
import {createHash} from "node:crypto";
import {readFileSync} from "node:fs";
export const originalRetentionPath="migrations/staged/V0108__phase6_private_operational_metadata_expiry_class_v39.sql";
const originalBlob="ee626ee1ad90b6c7e281565ade5a79930eeeb74b";
const sha=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x);
const need=(x,c)=>{if(!x)throw Error("UV022_CYCLE_RETENTION_"+c)};
const exact=x=>x&&Object.getPrototypeOf(x)===Object.prototype&&Object.keys(x).sort().join("|")==="calendarSha256|manifestSha256"&&sha(x.calendarSha256)&&sha(x.manifestSha256);
function once(s,from,to){need(s.split(from).length===2,"ORIGINAL_BODY_DRIFT");return s.replace(from,to)}
export function buildCycleRetentionCandidate(c1,c2,bytes=readFileSync(originalRetentionPath)){
 need(exact(c1)&&exact(c2)&&c1.manifestSha256!==c2.manifestSha256&&c1.calendarSha256!==c2.calendarSha256,"DISTINCT_SCOPE");
 need(Buffer.isBuffer(bytes)&&createHash("sha1").update(Buffer.from("blob "+bytes.length+"\0")).update(bytes).digest("hex")===originalBlob,"ORIGINAL_BLOB");
 const original=bytes.toString("utf8"),start=original.indexOf("CREATE OR REPLACE FUNCTION clean.phase6_private_epoch_expiry_status_v39(p_manifest text)"),middle=original.indexOf("CREATE OR REPLACE FUNCTION clean.phase6_private_epoch_expiry_sweep_v39(p_manifest text,p_limit integer)",start),end=original.indexOf("END $sweep$;",middle);
 need(start>=0&&middle>start&&end>middle,"BODY_BOUNDARY");
 let status=original.slice(start,middle).trim(),sweep=original.slice(middle,end+"END $sweep$;".length);
 const pair=(alias,c,n)=>alias+".cycle_namespace="+n+" AND "+alias+".manifest_sha256='"+c.manifestSha256+"' AND "+alias+".calendar_hash='"+c.calendarSha256+"'";
 const active="EXISTS(SELECT 1 FROM clean.adb_phase6_authorization a WHERE a.singleton_key AND a.manifest_sha256=p_manifest AND (("+pair("a",c1,1)+") OR ("+pair("a",c2,2)+")))";
 const historical="(p_manifest='"+c1.manifestSha256+"' AND EXISTS(SELECT 1 FROM clean.adb_phase6_authorization a WHERE a.singleton_key AND "+pair("a",c2,2)+") AND EXISTS(SELECT 1 FROM clean.uv022_cycle_authority_history_v39 h WHERE "+pair("h",c1,1)+" AND h.revoked_at_utc<=clock_timestamp() AND h.archived_at_utc>=h.revoked_at_utc AND h.archived_at_utc<=clock_timestamp() AND h.authority_snapshot->>'enabled'='false' AND h.authority_snapshot->>'manifest_sha256'=h.manifest_sha256 AND h.authority_snapshot->>'calendar_hash'=h.calendar_hash AND h.authority_snapshot->>'authorization_id'=h.authorization_id AND h.authority_snapshot->>'cycle_namespace'='1' AND (h.authority_snapshot->>'revoked_at_utc')::timestamptz=h.revoked_at_utc))";
 const admitted="("+active+" OR "+historical+")";
 status=once(status,"NOT EXISTS(SELECT 1 FROM clean.adb_phase6_authorization WHERE singleton_key AND manifest_sha256=p_manifest)","NOT "+admitted);
 sweep=once(sweep,"PERFORM 1 FROM clean.adb_phase6_authorization\n WHERE singleton_key AND manifest_sha256=p_manifest FOR SHARE NOWAIT;\n IF NOT FOUND THEN RAISE EXCEPTION 'P6_PRIVATE_EXPIRY_MANIFEST_MISMATCH'; END IF;","PERFORM 1 FROM clean.adb_phase6_authorization WHERE singleton_key FOR SHARE NOWAIT;\n IF NOT FOUND OR NOT "+admitted+" THEN RAISE EXCEPTION 'P6_PRIVATE_EXPIRY_MANIFEST_MISMATCH'; END IF;");
 // The index namespace guard pins each manifest; packet paths already
 // carry immutable manifest identity. Claims are content-free ordinals.
 sweep=once(sweep,"LEFT JOIN phase6_private.signed_run_day_epoch_claim_v39 c USING(run_day_index)","LEFT JOIN phase6_private.signed_run_day_epoch_claim_v39 c USING(cycle_namespace,run_day_index)");
 sweep=once(sweep,"WHERE x.run_day_index=q.run_day_index AND x.manifest_sha256<>p_manifest","WHERE x.cycle_namespace=q.cycle_namespace AND x.run_day_index=q.run_day_index AND x.manifest_sha256<>p_manifest");
 sweep=once(sweep,"WHERE x.run_day_index=q.run_day_index AND x.revision=q.revision-1","WHERE x.cycle_namespace=q.cycle_namespace AND x.run_day_index=q.run_day_index AND x.manifest_sha256=q.manifest_sha256 AND x.revision=q.revision-1");
 sweep=once(sweep,"WHERE h.retention_not_after_utc>v_at AND q.retention_not_after_utc<=v_at","WHERE q.manifest_sha256=p_manifest AND h.retention_not_after_utc>v_at AND q.retention_not_after_utc<=v_at");
 // All actual DELETEs retain the original manifest and deadline predicates.
 // Preserve original function owners and ACLs: CREATE OR REPLACE only.
 need(status.endsWith("END $status$;")&&sweep.endsWith("END $sweep$;"),"BODY_END");
 return Object.freeze([status,sweep]);
}
