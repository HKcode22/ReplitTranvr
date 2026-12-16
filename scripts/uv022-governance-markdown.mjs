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
