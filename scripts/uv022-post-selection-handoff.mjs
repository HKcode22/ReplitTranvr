// Same-run selection handoff contains ONLY the bounded index and package
// commitment, never a route, signer, credential or source/member payload.
import {openSync,closeSync,writeFileSync,readFileSync,fstatSync,constants} from "node:fs";
import {join,isAbsolute} from "node:path";
import {inspectReviewedPostRouteInventory,readCurrentRunSignedPostReview} from "./uv022-branch-post-current-run-review.mjs";
const need=(v,c)=>{if(!v)throw Error("UV022_POST_SELECTION_"+c)};
const sha=(x,n)=>typeof x==="string"&&x.length===n&&/^[a-f0-9]+$/.test(x);
function path(e){
 need(typeof e.RUNNER_TEMP==="string"&&isAbsolute(e.RUNNER_TEMP)&&/^[1-9][0-9]{4,24}$/.test(e.GITHUB_RUN_ID??""),"PATH");
 return join(e.RUNNER_TEMP,"uv022-post-selection-"+e.GITHUB_RUN_ID+".json");
}
export function makePostSelection(e,code,candidate){
 need(e.UV022_POST_SAME_RUN_LIFECYCLE==="1"&&e.GITHUB_SHA===code&&sha(code,40)&&sha(e.UV022_POST_REVIEWED_ROUTE_SHA256,64)&&Number.isInteger(candidate?.index)&&candidate.index>=0&&candidate.index<12&&sha(candidate.reviewedPackageSha256,64),"SCOPE");
 return Object.freeze({schema:"v39.uv022.post-selection.v1",runId:e.GITHUB_RUN_ID,code,inventorySha256:e.UV022_POST_REVIEWED_ROUTE_SHA256,index:candidate.index,memberSha256:candidate.reviewedPackageSha256});
}
export function writePostSelection(e,code,candidate){
 const x=makePostSelection(e,code,candidate),fd=openSync(path(e),constants.O_WRONLY|constants.O_CREAT|constants.O_EXCL|constants.O_NOFOLLOW,0o600);
 try{writeFileSync(fd,JSON.stringify(x),{encoding:"utf8"})}finally{closeSync(fd)}
}
export function readSelectedPostReview(e,code,trust,observedAtUtc=new Date().toISOString()){
 if(e.UV022_POST_SAME_RUN_LIFECYCLE!=="1")return readCurrentRunSignedPostReview(e,code,trust,observedAtUtc);
 const fd=openSync(path(e),constants.O_RDONLY|constants.O_NOFOLLOW|constants.O_NONBLOCK);
 let x;
 try{const st=fstatSync(fd);need(st.isFile()&&st.uid===process.getuid()&&st.nlink===1&&(st.mode&0o777)===0o600&&st.size>0&&st.size<=2048,"FILE");x=JSON.parse(readFileSync(fd,"utf8"))}finally{closeSync(fd)}
 need(x&&Object.keys(x).sort().join("|")==="code|index|inventorySha256|memberSha256|runId|schema"&&x.schema==="v39.uv022.post-selection.v1"&&x.runId===e.GITHUB_RUN_ID&&x.code===code&&x.inventorySha256===e.UV022_POST_REVIEWED_ROUTE_SHA256&&sha(x.memberSha256,64)&&Number.isInteger(x.index),"HANDOFF");
 const page=inspectReviewedPostRouteInventory(e,code,trust,observedAtUtc);
 const matches=page.privateDue.filter(p=>p.index===x.index&&p.reviewedPackageSha256===x.memberSha256);
 need(matches.length===1,"NO_LONGER_DUE_OR_VERIFIED");
 return matches[0];
}
