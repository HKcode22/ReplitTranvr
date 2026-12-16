// Shared tiny Markdown-link matcher for frozen governing-document integrity.
// Labels may span lines; no network resolution or rendered/semantic rewriting.
const markdownLink=/\[([^\]]*)\]\(([^)\n]+)\)/gs;
export const markdownHrefDestinations=text=>[...text.matchAll(markdownLink)].map(x=>x[2]);
export const maskMarkdownHrefDestinations=text=>text.replace(markdownLink,(_link,label)=>"["+label+"](URL)");
