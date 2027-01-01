// Renames the production branch in every place that needs the name written out.
// GitHub workflow files cannot read it from a file, so they are rewritten here
// and tests/uv022-release-branch.test.mjs fails if any of them disagrees.
//   node scripts/uv022-rename-release-branch.mjs phase6b/new-name
// History (checkpoints and governance records) keeps the name it had.
import {execFileSync} from "node:child_process";
import {readFileSync,writeFileSync} from "node:fs";
import {pathToFileURL} from "node:url";
import {RELEASE_BRANCH} from "./uv022-release-branch.mjs";

export const HISTORY=["checkpoints-progress/","CURRENT_GOVERNANCE/"];

export function renamed(text,from,to){
 const enc=encodeURIComponent;
 // The escaped form is how tests match the name inside a regular expression.
 const esc=x=>x.replaceAll("/","\\/");
 return text.replaceAll(from,to).replaceAll(enc(from),enc(to)).replaceAll(esc(from),esc(to));
}

function main(to){
 if(!/^phase6b\/[a-z0-9][a-z0-9-]{2,60}$/.test(to??"")||to===RELEASE_BRANCH)throw Error("UV022_RENAME_TARGET");
 const files=execFileSync("git",["ls-files"],{encoding:"utf8"}).split("\n")
  .filter(f=>f&&!HISTORY.some(h=>f.startsWith(h)));
 let changed=0;
 for(const f of files){
  let text;try{text=readFileSync(f,"utf8")}catch{continue}
  const next=renamed(text,RELEASE_BRANCH,to);
  if(next!==text){writeFileSync(f,next);changed++}
 }
 console.log(JSON.stringify({status:"UV022_RELEASE_BRANCH_RENAMED_IN_FILES",from:RELEASE_BRANCH,to,changed}));
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)main(process.argv[2]);
