// Offline UV022 governance integrity: byte-preserved source, one root hub, active links.
// This is not a scientific approval, paid GO, provider request or release test.
import {createHash} from "node:crypto";
import {readFileSync,readdirSync,statSync,existsSync} from "node:fs";
import {join,resolve,dirname} from "node:path";
import {markdownHrefDestinations,maskMarkdownHrefDestinations,governanceLinkAuditPages,missingRestoredSourceLinks,verifyAppendOnlyAmendment} from "./uv022-governance-markdown.mjs";
import {validateCanonicalRegisterBaseline} from "./uv022-governance-register-baseline.mjs";
import {FEATURE_NAMES,PRE_FEATURE_SOURCES} from "../server/collection/pre.mjs";
import {runtimeLaneNames} from "../server/collection/runtime.mjs";
const root=resolve("CURRENT_GOVERNANCE");
const manifest=JSON.parse(readFileSync(join(root,"MANIFEST.json"),"utf8"));
if(manifest.schema!=="uv022.current-governance.frozen-blob-inventory.v1"||!Array.isArray(manifest.files)||manifest.files.length<55)
 throw Error("UV022_GOVERNANCE_INVALID_MANIFEST");
if(existsSync(resolve("data-collection/CURRENT_GOVERNANCE")))throw Error("UV022_GOVERNANCE_SECOND_ACTIVE_HUB");
// S110: the ONE living owner-requested release-closure register is intentionally
// not part of the byte-frozen historical/scientific source manifest.
// Preserve exact pins for every original governing source; do not permit any
// additional arbitrary mutable governing pages.
const paths=new Set(), allowed=new Set(["README.md","MANIFEST.json","PROVENANCE.md","DOCUMENT_STATUS_MATRIX.md","CONFLICTS_AND_PRECEDENCE.md","SOURCE_CROSSWALK.md","UV022_FINAL_PREDEPLOYMENT_CLOSURE.md","TIERS/README.md","HISTORY/README.md","REFERENCE/README.md","SOURCE_LIBRARY/README.md"]);
for(const e of manifest.files){
 if(!e||typeof e.path!=="string"||!(/^[A-Za-z0-9_./-]+\.(md|json)$/).test(e.path)||e.path.includes("..")||typeof e.source!=="string"||!(/^[a-f0-9]{40}$/).test(e.blobSha1))
  throw Error("UV022_GOVERNANCE_BAD_PIN");
 if(paths.has(e.path)||allowed.has(e.path))throw Error("UV022_GOVERNANCE_DUPLICATE_PIN_"+e.path);
 const segments=e.path.split("/");
 if(segments.length>2||(segments.length===2&&!["TIERS","HISTORY","REFERENCE","SOURCE_LIBRARY"].includes(segments[0])))
  throw Error("UV022_GOVERNANCE_BAD_FOLDER_"+e.path);
 if(segments[0]==="SOURCE_LIBRARY"&&(e.role!=="MAIN_SOURCE_REFERENCE"||!(/^[a-f0-9]{40}$/).test(e.sourceCommit??"")||e.linkAdjustedFrom))throw Error("UV022_GOVERNANCE_SOURCE_LIBRARY_SCOPE_"+e.path);
 if(e.sourceCommit!==undefined&&!(/^[a-f0-9]{40}$/).test(e.sourceCommit))throw Error("UV022_GOVERNANCE_BAD_SOURCE_COMMIT_"+e.path);
 const bytes=readFileSync(join(root,e.path));
 const sha=createHash("sha1").update("blob "+bytes.length+"\0").update(bytes).digest("hex");
 if(sha!==e.blobSha1)throw Error("UV022_GOVERNANCE_BLOB_DRIFT_"+e.path);
 validateCanonicalRegisterBaseline(e,manifest.files);
 if(e.appendOnlyAmendment!==undefined){
  const a=e.appendOnlyAmendment;
  if(e.path!=="PHASE_6B.md"||e.linkAdjustedFrom!=="HISTORY/ORIGINAL_SOURCE_PHASE_6B.md"||
     !a||typeof a!=="object"||Array.isArray(a)||Object.keys(a).sort().join("|")!=="marker|sha256"||
     typeof a.marker!=="string"||!(/^[a-f0-9]{64}$/).test(a.sha256??""))
   throw Error("UV022_GOVERNANCE_APPEND_ONLY_AMENDMENT_SCOPE_"+e.path);
  const source=manifest.files.find(x=>x.path===e.linkAdjustedFrom);
  if(!source||source.role!=="HISTORICAL"||source.blobSha1!==e.originalSourceBlobSha1)
   throw Error("UV022_GOVERNANCE_ORIGINAL_SOURCE_MISSING_"+e.path);
  const original=readFileSync(join(root,e.linkAdjustedFrom),"utf8");
  if(!verifyAppendOnlyAmendment({sourceText:original,currentText:bytes.toString("utf8"),marker:a.marker,sha256:a.sha256}))
   throw Error("UV022_GOVERNANCE_APPEND_ONLY_AMENDMENT_DRIFT_"+e.path);
 }else if(e.linkAdjustedFrom){
  const source=manifest.files.find(x=>x.path===e.linkAdjustedFrom);
  if(!source||source.role!=="HISTORICAL"||source.blobSha1!==e.originalSourceBlobSha1)
   throw Error("UV022_GOVERNANCE_ORIGINAL_SOURCE_MISSING_"+e.path);
  const withoutHrefs=maskMarkdownHrefDestinations;
  const verbatim=readFileSync(join(root,e.linkAdjustedFrom),"utf8");
  if(withoutHrefs(verbatim)!==withoutHrefs(bytes.toString("utf8")))
   throw Error("UV022_GOVERNANCE_NON_LINK_TEXT_CHANGED_"+e.path);
 }
 paths.add(e.path);
}
function list(p,prefix=""){const result=[];for(const n of readdirSync(p)){const st=statSync(join(p,n)),key=prefix+n;if(st.isDirectory()){if(prefix||!["TIERS","HISTORY","REFERENCE","SOURCE_LIBRARY"].includes(n))throw Error("UV022_GOVERNANCE_FOLDER_DRIFT_"+key);result.push(...list(join(p,n),key+"/"));}else if(st.isFile())result.push(key);else throw Error("UV022_GOVERNANCE_UNEXPECTED_TYPE_"+key);}return result;}
for(const path of list(root))if(!allowed.has(path)&&!paths.has(path))throw Error("UV022_GOVERNANCE_UNLISTED_"+path);
if(list(root).length!==allowed.size+paths.size)throw Error("UV022_GOVERNANCE_MISSING_FILES");
for(const essential of ["V3.9_F8_FULL_PLAN.md","V3.9_CURRENT_EXECUTION.md","PHASE_5B.md","PHASE_6B.md","PHASE_7B.md","C_PLUS_D_ARCHITECTURE.md","AMENDMENT_E_CANONICAL.md","AMENDMENT_E_PAIRED_OBSERVABILITY.md","PACKET_A_SOURCE_CUSTODY_DESIGN.md","PACKET_B_DERIVED_RELEASE.md","REFERENCE/PACKET_AB_FIELD_PRESERVATION_CORRECTION.md","SOURCE_LIBRARY/SQL_RETENTION_SURFACES_AND_CLASSIFICATION_REPAIR.md","SOURCE_LIBRARY/PHASE5_DATABASE_ATLAS_SQL_TABLES_AND_RELATIONSHIPS.md","SOURCE_LIBRARY/PHASE5B_PHASE6_RECOVERY_MAP.md","SOURCE_LIBRARY/MAIN_GOVERNING_DOCUMENTS_INDEX.md","TIERS/RECOVERY_REGISTER.md","TIERS/WHY_HOW_CAUSAL_REGISTER.md","TIERS/SIMPLIFICATION_REGISTER.md","TIERS/CLOSURE_MATRIX.json","TIERS/REPAIR_RELEASE_REGISTER.md"]){if(!paths.has(essential))throw Error("UV022_GOVERNANCE_MISSING_ESSENTIAL_"+essential);}
for(const n of ["AMENDMENT_A.md","AMENDMENT_B.md","AMENDMENT_C.md","AMENDMENT_D1_TARGET.md","AMENDMENT_D2_SAMPLING.md"]){if(paths.has(n)||!paths.has("HISTORY/"+n))throw Error("UV022_GOVERNANCE_HISTORICAL_AUTHORITY_CONFUSION_"+n);}
const missingIndex=missingRestoredSourceLinks(manifest.files,readFileSync(join(root,"SOURCE_LIBRARY/README.md"),"utf8"));
if(missingIndex.length)throw Error("UV022_GOVERNANCE_SOURCE_INDEX_MISSING_"+missingIndex[0].path+"_"+missingIndex[0].href);
for(const page of governanceLinkAuditPages(list(root))){
 const text=readFileSync(resolve(page),"utf8");
 for(const link of markdownHrefDestinations(text)){
  const raw=link.trim().split(/\s+"/)[0].split("#")[0].split("?")[0];
  if(!raw||raw.startsWith("//")||/^[a-z][a-z0-9+.-]*:/i.test(raw))continue;
  const full=resolve(dirname(resolve(page)),decodeURIComponent(raw));
  if(!existsSync(full))throw Error("UV022_GOVERNANCE_BROKEN_LINK_"+page+"_"+raw);
 }
}
// Assert the current engineering navigation names real checked-in executable
// components, not aspirational scripts. Current signed governing file contents
// and their preserved source pins remain unchanged by this crosswalk check.
const engineeringPaths=Object.freeze([
 "server/collection/source.mjs","server/collection/signed-day.mjs",
 "server/collection/production.mjs","server/collection/pre-queue.mjs",
 "server/collection/pre.mjs","server/collection/post.mjs",
 "server/collection/packet.mjs","server/collection/association.mjs",
 "server/collection/research-expiry.mjs","server/collection/roles.mjs",
 "server/collection/protected-runtime.mjs","server/collection/one-wake.mjs",
 "server/collection/worker.mjs","server/collection/receipt.mjs",
 "server/collection/noaa-original.mjs",
 "server/collection/noaa-weather-tick.mjs","server/collection/noaa-metar.mjs",
 "server/collection/noaa-taf.mjs","server/collection/adsb-original.mjs",
 "server/collection/adsb-pre.mjs","server/collection/historic-pre.mjs",
 "server/collection/supplemental-pg16-fixture.mjs",
 "server/collection/supplemental-expiry-fixture.mjs",
 "scripts/uv022-integration-plan.sh","scripts/uv022-source-runtime.mjs",
 "scripts/uv022-prepare-runtime.mjs","scripts/uv022-retention-runtime.mjs",
 "scripts/uv022-scientific-role-runtime.mjs","scripts/uv022-one-wake-runtime.mjs",
 "scripts/uv022-supplemental-runtime.mjs","scripts/uv022-research-qa.mjs",
 "scripts/uv022-operator-audit.mjs","scripts/uv022-ci-audit.mjs",
 "scripts/uv022-cancel-stale-ci.mjs","tests/uv022-cancel-stale-ci.test.mjs",
 "tests/uv022-ci-audit.test.mjs",".github/workflows/uv022-offline.yml",
 "migrations/disposable/uv022_schema.sql",
 "migrations/disposable/uv022_supplemental.sql",
 "tests/pg16.sh","tests/pg16-supplemental.sh",
 ".github/workflows/uv022-focused.yml",
 "tests/pg16-supplemental.mjs","tests/supplemental-sql-contract.test.mjs",
 "tests/supplemental-pg16-fixture.test.mjs",
 "tests/supplemental-expiry-fixture.test.mjs",
 "tests/production-contract-pg16.sh"
]);
for(const p of engineeringPaths)if(!existsSync(resolve(p))||!statSync(resolve(p)).isFile())
 throw Error("UV022_GOVERNANCE_MISSING_ENGINEERING_PATH_"+p);
// Structural 16-field wiring is NOT authenticated feature-parity, rights,
// operating-leg binding or Phase 7 release certification. It does prevent a
// seemingly green code cleanup from silently deleting an expected adapter.
if(FEATURE_NAMES.length!==16||new Set(FEATURE_NAMES).size!==16||
  Object.keys(PRE_FEATURE_SOURCES).length!==16||
  FEATURE_NAMES.some(n=>!Object.hasOwn(PRE_FEATURE_SOURCES,n)))
 throw Error("UV022_GOVERNANCE_PRE_16_SLOT_DRIFT");
const sourceCounts=Object.fromEntries(
 Object.values(PRE_FEATURE_SOURCES).reduce((a,s)=>a.set(s,(a.get(s)??0)+1),new Map())
);
const expectedSources={
 AERODATABOX_FIDS:6,NOAA_METAR:2,NOAA_TAF:2,ADSB_LOL:2,
 REVIEWED_HISTORIC_CONTEXT:4
};
if(Object.keys(sourceCounts).length!==5||
 Object.entries(expectedSources).some(([s,n])=>sourceCounts[s]!==n))
 throw Error("UV022_GOVERNANCE_FEATURE_SOURCE_FAMILY_DRIFT");
const lanes=["SOURCE","PREPARE","PRE","POST_ACQUIRE","POST_RECOVER",
 "POST_SETTLE","PRIMARY_RETENTION","PRIVATE_RETENTION",
 "RESEARCH_RETENTION","WEATHER","ADS_B"];
if(lanes.some(name=>!runtimeLaneNames.includes(name))||
 new Set(runtimeLaneNames).size!==runtimeLaneNames.length)
 throw Error("UV022_GOVERNANCE_C_D_LANE_DRIFT");
console.log("UV022_GOVERNANCE_PRE_16_SOURCE_SLOTS_WIRED_NOT_PROVED "+FEATURE_NAMES.length);
console.log("UV022_GOVERNANCE_ENGINEERING_CROSSWALK_PASS "+engineeringPaths.length);
console.log("UV022_GOVERNANCE_ROOT_PINNED_PASS "+paths.size);
console.log("UV022_GOVERNANCE_LINK_PAGES_PASS "+governanceLinkAuditPages(list(root)).length);
console.log("UV022_GOVERNANCE_RESTORED_SOURCE_INDEX_PASS "+manifest.files.filter(e=>e.role==="MAIN_SOURCE_REFERENCE"||e.path==="REFERENCE/PACKET_AB_FIELD_PRESERVATION_CORRECTION.md").length);
