// Shared tiny Markdown-link matcher for frozen governing-document integrity.
// Labels may span lines; no network resolution or rendered/semantic rewriting.
const markdownLink=/\[([^\]]*)\]\(([^)\n]+)\)/gs;
export const markdownHrefDestinations=text=>[...text.matchAll(markdownLink)].map(x=>x[2]);
export const maskMarkdownHrefDestinations=text=>text.replace(markdownLink,(_link,label)=>"["+label+"](URL)");

// Audit every current Markdown page, including all scoped references and tiers.
// Historical and exact main source bytes preserve old relative paths; their
// navigation README is current and must still be checked.
export const governanceLinkAuditPages=paths=>[
 "README.md","GOVERNANCE.md","AGENTS.md",
 ...paths.filter(p=>p.endsWith(".md")&&(!p.startsWith("HISTORY/")||p==="HISTORY/README.md")&&(!p.startsWith("SOURCE_LIBRARY/")||p==="SOURCE_LIBRARY/README.md")).sort().map(p=>"CURRENT_GOVERNANCE/"+p)
];

// Every restored source must be discoverable through both local and immutable original links.
export function missingRestoredSourceLinks(entries,index){
 const links=new Set(markdownHrefDestinations(index).map(x=>x.trim()));
 return entries.filter(e=>e.role==="MAIN_SOURCE_REFERENCE"||e.path==="REFERENCE/PACKET_AB_FIELD_PRESERVATION_CORRECTION.md").flatMap(e=>{
  const local=e.path.startsWith("SOURCE_LIBRARY/")?e.path.slice("SOURCE_LIBRARY/".length):"../"+e.path;
  const original="https://github.com/HKcode22/ReplitTranvr/blob/"+e.sourceCommit+"/"+e.source.split("/").map(encodeURIComponent).join("/");
  return [local,original].filter(href=>!links.has(href)).map(href=>({path:e.path,href}));
 });
}
