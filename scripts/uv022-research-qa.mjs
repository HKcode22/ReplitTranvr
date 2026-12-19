// Offline P7-0 audit, only for already rights-cleared derived input.
// No database, provider, release, raw-data export or model fitting.
import {openSync,closeSync,fstatSync,readSync,constants} from "node:fs";
import {createHash} from "node:crypto";
import {loadPacketBPolicy,auditCanonicalResearch,previewOfflineConditionalResearchCandidate} from "../server/collection/packet.mjs";
const need=x=>{if(!x)throw Error("UV022_RESEARCH_QA_REFUSED")};
const sha=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x);
try{
 const [mode,path,fileSha,reviewSha,targetSha]=process.argv.slice(2);
 need(process.argv.length===7&&["--offline","--candidate-preview"].includes(mode)&&path&&[fileSha,reviewSha,targetSha].every(sha));
 need(!Object.entries(process.env).some(([k,v])=>v&&(["DATABASE_URL","V39_DATABASE_RUNTIME_URL","AERODATABOX_API_KEY","RAPIDAPI_KEY","AERODATABOX_WEBHOOK_SECRET","UV022_PROTECTED_ROLE_PLAN_BASE64","UV022_PROTECTED_ROLE_PLAN_SHA256","PGPASSWORD"].includes(k)||(/^(?:UV022_|P6_|V39_).*(?:DATABASE_URL|_DSN|_PRIVATE_KEY_BASE64)$/.test(k)))));
 const fd=openSync(path,constants.O_RDONLY|constants.O_NOFOLLOW|constants.O_NONBLOCK);
 let bytes;
 try{
  const s=fstatSync(fd);need(s.isFile()&&s.size>=2&&s.size<=16777216);
  bytes=Buffer.alloc(s.size);let n=0;
  while(n<bytes.length){const m=readSync(fd,bytes,n,bytes.length-n,null);need(m>0);n+=m}
  need(readSync(fd,Buffer.alloc(1),0,1,null)===0);
 }finally{closeSync(fd)}
 need(createHash("sha256").update(bytes).digest("hex")===fileSha);
 const x=JSON.parse(bytes);
 const normal=mode==="--offline";
 need(x&&Object.keys(x).sort().join("|")===(normal?"bundles|fragments|policy|schema":"entries|policy|schema")&&x.schema===(normal?"v39.uv022.p7-offline-qa-input.v1":"v39.uv022.p7-offline-candidate-input.v1"));
 const policy=loadPacketBPolicy(x.policy,reviewSha),observedAtUtc=new Date().toISOString();
 const result=normal?auditCanonicalResearch({policy,fragments:x.fragments,bundles:x.bundles,conditionalPolicySha256:targetSha,observedAtUtc}):previewOfflineConditionalResearchCandidate({policy,entries:x.entries,conditionalPolicySha256:targetSha,observedAtUtc});
 console.log(JSON.stringify({...result,offlineOnly:true,storageReadbackVerified:false}));
}catch{console.error("UV022_RESEARCH_QA_REFUSED_NO_RELEASE");process.exitCode=2}
