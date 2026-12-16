// Offline UV022 governance integrity: byte-preserved source, one root hub, active links.
// This is not a scientific approval, paid GO, provider request or release test.
import {createHash} from "node:crypto";
import {readFileSync,readdirSync,statSync,existsSync} from "node:fs";
import {join,resolve,dirname} from "node:path";
import {markdownHrefDestinations,maskMarkdownHrefDestinations} from "./uv022-governance-markdown.mjs";
const root=resolve("CURRENT_GOVERNANCE");
const manifest=JSON.parse(readFileSync(join(root,"MANIFEST.json"),"utf8"));
if(manifest.schema!=="uv022.current-governance.frozen-blob-inventory.v1"||!Array.isArray(manifest.files)||manifest.files.length<55)
 throw Error("UV022_GOVERNANCE_INVALID_MANIFEST");
if(existsSync(resolve("data-collection/CURRENT_GOVERNANCE")))throw Error("UV022_GOVERNANCE_SECOND_ACTIVE_HUB");
const paths=new Set(), allowed=new Set(["README.md","MANIFEST.json","PROVENANCE.md","DOCUMENT_STATUS_MATRIX.md","CONFLICTS_AND_PRECEDENCE.md","SOURCE_CROSSWALK.md","TIERS/README.md","HISTORY/README.md","REFERENCE/README.md"]);
for(const e of manifest.files){
 if(!e||typeof e.path!=="string"||!(/^[A-Za-z0-9_./-]+\.(md|json)$/).test(e.path)||e.path.includes("..")||typeof e.source!=="string"||!(/^[a-f0-9]{40}$/).test(e.blobSha1))
  throw Error("UV022_GOVERNANCE_BAD_PIN");
 if(paths.has(e.path)||allowed.has(e.path))throw Error("UV022_GOVERNANCE_DUPLICATE_PIN_"+e.path);
 const segments=e.path.split("/");
 if(segments.length>2||(segments.length===2&&!["TIERS","HISTORY","REFERENCE"].includes(segments[0])))
  throw Error("UV022_GOVERNANCE_BAD_FOLDER_"+e.path);
 const bytes=readFileSync(join(root,e.path));
 const sha=createHash("sha1").update("blob "+bytes.length+"\0").update(bytes).digest("hex");
 if(sha!==e.blobSha1)throw Error("UV022_GOVERNANCE_BLOB_DRIFT_"+e.path);
 if(e.linkAdjustedFrom){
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
function list(p,prefix=""){const result=[];for(const n of readdirSync(p)){const st=statSync(join(p,n)),key=prefix+n;if(st.isDirectory()){if(prefix||!["TIERS","HISTORY","REFERENCE"].includes(n))throw Error("UV022_GOVERNANCE_FOLDER_DRIFT_"+key);result.push(...list(join(p,n),key+"/"));}else if(st.isFile())result.push(key);else throw Error("UV022_GOVERNANCE_UNEXPECTED_TYPE_"+key);}return result;}
for(const path of list(root))if(!allowed.has(path)&&!paths.has(path))throw Error("UV022_GOVERNANCE_UNLISTED_"+path);
if(list(root).length!==allowed.size+paths.size)throw Error("UV022_GOVERNANCE_MISSING_FILES");
for(const essential of ["V3.9_F8_FULL_PLAN.md","V3.9_CURRENT_EXECUTION.md","PHASE_5B.md","PHASE_6B.md","PHASE_7B.md","C_PLUS_D_ARCHITECTURE.md","AMENDMENT_E_CANONICAL.md","AMENDMENT_E_PAIRED_OBSERVABILITY.md","PACKET_A_SOURCE_CUSTODY_DESIGN.md","PACKET_B_DERIVED_RELEASE.md","TIERS/RECOVERY_REGISTER.md","TIERS/WHY_HOW_CAUSAL_REGISTER.md","TIERS/SIMPLIFICATION_REGISTER.md","TIERS/CLOSURE_MATRIX.json","TIERS/REPAIR_RELEASE_REGISTER.md"]){if(!paths.has(essential))throw Error("UV022_GOVERNANCE_MISSING_ESSENTIAL_"+essential);}
for(const n of ["AMENDMENT_A.md","AMENDMENT_B.md","AMENDMENT_C.md","AMENDMENT_D1_TARGET.md","AMENDMENT_D2_SAMPLING.md"]){if(paths.has(n)||!paths.has("HISTORY/"+n))throw Error("UV022_GOVERNANCE_HISTORICAL_AUTHORITY_CONFUSION_"+n);}
for(const page of ["README.md","GOVERNANCE.md","AGENTS.md","CURRENT_GOVERNANCE/README.md","CURRENT_GOVERNANCE/PROVENANCE.md","CURRENT_GOVERNANCE/DOCUMENT_STATUS_MATRIX.md","CURRENT_GOVERNANCE/CONFLICTS_AND_PRECEDENCE.md","CURRENT_GOVERNANCE/SOURCE_CROSSWALK.md","CURRENT_GOVERNANCE/TIERS/README.md","CURRENT_GOVERNANCE/HISTORY/README.md","CURRENT_GOVERNANCE/REFERENCE/README.md", "CURRENT_GOVERNANCE/AMENDMENT_E_CANONICAL.md", "CURRENT_GOVERNANCE/C_PLUS_D_ARCHITECTURE.md", "CURRENT_GOVERNANCE/PHASE_5B.md", "CURRENT_GOVERNANCE/PHASE_6B.md", "CURRENT_GOVERNANCE/PHASE_7B.md", "CURRENT_GOVERNANCE/PHASE6B_FLEXIBILITY_DECISION.md", "CURRENT_GOVERNANCE/SCIENTIFIC_RECOVERY_GOAL.md", "CURRENT_GOVERNANCE/V3.9_CURRENT_EXECUTION.md", "CURRENT_GOVERNANCE/V3.9_F8_FULL_PLAN.md", "CURRENT_GOVERNANCE/PACKET_A_SOURCE_CUSTODY_DESIGN.md", "CURRENT_GOVERNANCE/PACKET_B_DERIVED_RELEASE.md", "CURRENT_GOVERNANCE/AMENDMENT_E_PAIRED_OBSERVABILITY.md", "CURRENT_GOVERNANCE/TIERS/TIERS_OVERVIEW.md", "CURRENT_GOVERNANCE/TIERS/TIER_C_COMPONENTS.md", "CURRENT_GOVERNANCE/TIERS/TIER_F_FAILURES.md", "CURRENT_GOVERNANCE/TIERS/TIER_I_IMPLEMENTATIONS.md", "CURRENT_GOVERNANCE/TIERS/TIER_S_SIMPLIFICATIONS.md", "CURRENT_GOVERNANCE/TIERS/TIER_T_REGRESSIONS.md", "CURRENT_GOVERNANCE/REFERENCE/OWNER_DAILY_READONLY_AUDIT.md", "CURRENT_GOVERNANCE/REFERENCE/OWNER_DATABASE_AND_PHASE7B_DATA_GUIDE.md", "CURRENT_GOVERNANCE/REFERENCE/PHASE5B_CAUSAL_SIMPLIFICATION_DIRECTIVE_2026-12-13.md", "CURRENT_GOVERNANCE/REFERENCE/PHASE5B_PHASE6_AUTHORITY_INDEX.md", "CURRENT_GOVERNANCE/TIERS/RECOVERY_REGISTER.md", "CURRENT_GOVERNANCE/TIERS/WHY_HOW_CAUSAL_REGISTER.md", "CURRENT_GOVERNANCE/TIERS/SIMPLIFICATION_REGISTER.md", "CURRENT_GOVERNANCE/TIERS/REPAIR_RELEASE_REGISTER.md"]){
 const text=readFileSync(resolve(page),"utf8");
 for(const link of markdownHrefDestinations(text)){
  const raw=link.trim().split(/\s+"/)[0].split("#")[0].split("?")[0];
  if(!raw||raw.startsWith("//")||/^[a-z][a-z0-9+.-]*:/i.test(raw))continue;
  const full=resolve(dirname(resolve(page)),decodeURIComponent(raw));
  if(!existsSync(full))throw Error("UV022_GOVERNANCE_BROKEN_LINK_"+page+"_"+raw);
 }
}
console.log("UV022_GOVERNANCE_ROOT_PINNED_PASS "+paths.size);
