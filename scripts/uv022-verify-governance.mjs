// UV022 read-only documentation identity guard; never creates approval or edits files.
import {createHash} from "node:crypto";
import {readFileSync,readdirSync,statSync,existsSync} from "node:fs";
import {join,resolve,dirname} from "node:path";
const root=resolve("data-collection/CURRENT_GOVERNANCE");
const manifest=readFileSync(join(root,"PROVENANCE.md"),"utf8");
const rows=[...manifest.matchAll(/^\| `([A-Za-z0-9_.-]+\.md)` \| `([a-f0-9]{40})` \| \[`([^\n]+)`\]\(([^\n]+)\) \|/gm)];
if(rows.length!==25)throw Error("UV022_GOVERNANCE_PIN_COUNT_DRIFT");
const permitted=new Set(["README.md","CONFLICTS_AND_PRECEDENCE.md","DOCUMENT_STATUS_MATRIX.md","SOURCE_CROSSWALK.md","PROVENANCE.md"]),sourcePaths=new Set();
for(const [,name,sha,source] of rows){
 if(permitted.has(name)||sourcePaths.has(source)||!source.startsWith("AGENTS.md")&&!source.startsWith("data-collection/"))throw Error("UV022_GOVERNANCE_DUPLICATE_OR_SCOPE");
 sourcePaths.add(source);permitted.add(name);
 const bytes=readFileSync(join(root,name));
 const got=createHash("sha1").update("blob "+bytes.length+String.fromCharCode(0)).update(bytes).digest("hex");
 if(got!==sha)throw Error("UV022_GOVERNANCE_MIRROR_DRIFT_"+name);
 // Detect divergence of the same existing source on this checkout without
 // interpreting rights, signatures, version precedence, or runtime admission.
 const original=readFileSync(resolve(source));
 if(!original.equals(bytes))throw Error("UV022_GOVERNANCE_SOURCE_DRIFT_"+name);
}
const found=readdirSync(root);
if(found.length!==permitted.size||found.some(name=>!permitted.has(name)||!statSync(join(root,name)).isFile()))
 throw Error("UV022_GOVERNANCE_ACTIVE_FOLDER_NOT_FLAT");
// Resolve active front-door links; historical originals and mirrors can legitimately
// point at archived paths outside this deliberately slim clean worktree.
const entrypoints=["README.md","GOVERNANCE.md","data-collection/governingDocuments/README.md",
 "data-collection/CURRENT_GOVERNANCE/README.md",
 "data-collection/CURRENT_GOVERNANCE/DOCUMENT_STATUS_MATRIX.md",
 "data-collection/CURRENT_GOVERNANCE/CONFLICTS_AND_PRECEDENCE.md",
 "data-collection/CURRENT_GOVERNANCE/SOURCE_CROSSWALK.md",
 "data-collection/CURRENT_GOVERNANCE/PROVENANCE.md"];
for(const page of entrypoints){
 const text=readFileSync(resolve(page),"utf8");
 for(const [,link] of text.matchAll(/\\[[^\\]\\n]*\\]\\(([^)\\n]+)\\)/g)){
  const path=link.trim().split(/\\s+"/)[0].split("#")[0].split("?")[0];
  if(!path||/^[a-z][a-z0-9+.-]*:/i.test(path)||path.startsWith("//"))continue;
  if(!existsSync(resolve(dirname(resolve(page)),decodeURIComponent(path))))
   throw Error("UV022_GOVERNANCE_BROKEN_ENTRYPOINT_LINK_"+page+"_"+path);
 }
}
console.log("UV022_GOVERNANCE_PINNED_FLAT_READONLY_PASS "+rows.length);
