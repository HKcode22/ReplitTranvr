// Owner-side structural preflight ONLY. Never creates scientific approval,
// reads production data, uploads secrets, changes pins or prints package bytes.
import {createHash} from "node:crypto";
import {openSync,readFileSync,fstatSync,closeSync,constants} from "node:fs";
import {pathToFileURL} from "node:url";
import {loadPacketBPolicy} from "../server/collection/packet.mjs";
import {createDetachedSettlementAuthority} from "../server/collection/association.mjs";
export const postConfigNames=Object.freeze([
 "UV022_POST_REVIEWED_ROUTE_BASE64","UV022_POST_REVIEWED_ROUTE_SHA256",
 "UV022_POST_SETTLEMENT_SCOPE_BASE64","UV022_POST_SETTLEMENT_SCOPE_SHA256",
 "UV022_POST_SETTLEMENT_POLICY_REVIEW_SHA256","UV022_POST_ASSOCIATION_POLICY_SHA256",
 "V39_P5_POST_APPROVED_CODE_SHA"
]);
const need=(v,tag)=>{if(!v)throw Error("UV022_POST_CONFIG_"+tag)};
const sha=(v,n)=>typeof v==="string"&&v.length===n&&/^[a-f0-9]+$/.test(v);
const hash=b=>createHash("sha256").update(b).digest("hex");
export const settlementConfigNames=Object.freeze(postConfigNames.filter(k=>!k.startsWith("UV022_POST_REVIEWED_ROUTE_")));
function parseConfig(text,names){
 need(typeof text==="string"&&text.length<=110000,"FILE_SIZE");
 const out=Object.create(null);
 for(const raw of text.split(/\r?\n/)){
  if(!raw.trim()||raw.startsWith("#"))continue;
  const i=raw.indexOf("="),k=raw.slice(0,i),v=raw.slice(i+1);
  need(i>0&&names.includes(k)&&!Object.hasOwn(out,k),"UNEXPECTED_OR_DUPLICATE_NAME");
  need(v.length>0&&v.length<=48000&&/^[A-Za-z0-9+/=]+$/.test(v),"VALUE_FORMAT");
  out[k]=v;
 }
 need(names.every(k=>Object.hasOwn(out,k)),"REQUIRED_NAMES_MISSING");
 return Object.freeze(out);
}
export function parsePostConfig(text){return parseConfig(text,postConfigNames)}
function bytes(v,max){
 const b=Buffer.from(v,"base64");
 need(b.length>=24&&b.length<=max&&b.toString("base64")===v,"BASE64");
 return b;
}
function json(b){try{return JSON.parse(b.toString("utf8"))}catch{throw Error("UV022_POST_CONFIG_JSON")}}
export function validatePostConfig(text,expectedCode){
 const e=parsePostConfig(text);
 need(sha(expectedCode,40)&&e.V39_P5_POST_APPROVED_CODE_SHA===expectedCode,"CODE_PIN");
 for(const k of postConfigNames.filter(k=>k.endsWith("SHA256")))need(sha(e[k],64),"DIGEST_FORMAT");
 const route=bytes(e.UV022_POST_REVIEWED_ROUTE_BASE64,36000),scope=bytes(e.UV022_POST_SETTLEMENT_SCOPE_BASE64,36000);
 need(hash(route)===e.UV022_POST_REVIEWED_ROUTE_SHA256&&hash(scope)===e.UV022_POST_SETTLEMENT_SCOPE_SHA256,"PACKAGE_DIGEST");
 const r=json(route),s=json(scope);
 const inventory=r?.schema==="v39.uv022.detached-post-route-inventory.v1";
 const entries=inventory?r.entries:[r];
 need(Array.isArray(entries)&&entries.length>=1&&entries.length<=12,"ROUTE_COUNT");
 need(s?.schema==="v39.uv022.detached-post-settlement-owner.v1"&&s.reviewedCodeSha===expectedCode&&sha(s.manifestSha256,64)&&sha(s.rightsSha256,64),"SETTLEMENT_SCOPE");
 const seen=new Set();
 for(const p of entries){
  need(p?.schema==="v39.uv022.detached-post-current-run-review.v1"&&p.reviewedCodeSha===expectedCode&&p.manifestSha256===s.manifestSha256&&p.rightsSha256===s.rightsSha256&&p.expectedPublisherSessionLogin===s.expectedPublisherSessionLogin&&sha(p.route?.requestSha256,64)&&p.route.requestSha256===p.wire?.review?.requestSha256&&!seen.has(p.route.requestSha256),"ROUTE_SCOPE");
  seen.add(p.route.requestSha256);
 }
 const a=bytes(s.associationPolicyBase64,16000);
 need(hash(a)===e.UV022_POST_ASSOCIATION_POLICY_SHA256,"ASSOCIATION_DIGEST");
 const p=json(a);
 need(p?.schema==="v39.phase6.detached-conditional-association-policy.v1"&&p.reviewedCodeSha===expectedCode&&p.manifestSha256===s.manifestSha256&&p.rightsSha256===s.rightsSha256&&p.packetBReviewSha256===e.UV022_POST_SETTLEMENT_POLICY_REVIEW_SHA256,"ASSOCIATION_SCOPE");
 return Object.freeze({status:"POST_CONFIGURATION_STRUCTURE_MATCH_NOT_AUTHORITY_NOT_INSTALLED",names:postConfigNames.length,routeCount:entries.length,inventory,providerCalls:0,databaseWrites:0,paidGo:false});
}

 // Settlement and detached PRE share the same policy, but do not require
 // a paid POST route to validate it. Use the real runtime policy loader and
 // authority constructor, never infer review from a digest or key name.
 export function validateSettlementOnlyConfig(text,expectedCode,observedAtUtc){
  const e=parseConfig(text,settlementConfigNames);
  need(sha(expectedCode,40)&&e.V39_P5_POST_APPROVED_CODE_SHA===expectedCode,"CODE_PIN");
  for(const k of settlementConfigNames.filter(k=>k.endsWith("SHA256")))need(sha(e[k],64),"DIGEST_FORMAT");
  const scopeBytes=bytes(e.UV022_POST_SETTLEMENT_SCOPE_BASE64,36000);
  need(hash(scopeBytes)===e.UV022_POST_SETTLEMENT_SCOPE_SHA256,"PACKAGE_DIGEST");
  const s=json(scopeBytes);
  need(s&&Object.getPrototypeOf(s)===Object.prototype&&Object.keys(s).sort().join("|")==="associationPolicyBase64|expectedPublisherSessionLogin|forbiddenSignerFingerprints|manifestSha256|packetPolicyInput|postReviewerPublicKeyPem|preReviewerPublicKeyPem|reviewedCodeSha|rightsSha256|schema"&&
   s.schema==="v39.uv022.detached-post-settlement-owner.v1"&&s.reviewedCodeSha===expectedCode&&sha(s.manifestSha256,64)&&sha(s.rightsSha256,64)&&/^phase6_private_publisher_login_[a-z0-9_]{6,50}$/.test(s.expectedPublisherSessionLogin??""),"SETTLEMENT_SCOPE");
  const association=bytes(s.associationPolicyBase64,16000);
  need(hash(association)===e.UV022_POST_ASSOCIATION_POLICY_SHA256,"ASSOCIATION_DIGEST");
  const packetPolicy=loadPacketBPolicy(s.packetPolicyInput,e.UV022_POST_SETTLEMENT_POLICY_REVIEW_SHA256);
  need(packetPolicy.review.manifestSha256===s.manifestSha256&&packetPolicy.review.rightsSha256===s.rightsSha256,"PACKET_SCOPE");
  const authority=createDetachedSettlementAuthority({packetPolicy,policyBytes:association,expectedPolicySha256:e.UV022_POST_ASSOCIATION_POLICY_SHA256,preReviewerPublicKeyPem:s.preReviewerPublicKeyPem,postReviewerPublicKeyPem:s.postReviewerPublicKeyPem,forbiddenSignerFingerprints:s.forbiddenSignerFingerprints});
  const a=authority.scope;
  need(a.reviewedCodeSha===expectedCode,"ASSOCIATION_CODE_PIN");
  const now=Date.parse(observedAtUtc);
  need(Number.isFinite(now)&&new Date(now).toISOString()===observedAtUtc,"OBSERVED_CLOCK");
  need(now<Date.parse(a.projectionAccessNotAfterUtc)&&now<Date.parse(a.validUntilUtc),"ASSOCIATION_EXPIRED");
  return Object.freeze({status:"SETTLEMENT_POLICY_AND_PUBLIC_KEYS_MATCH_NOT_AUTHORITY_NOT_INSTALLED",
   names:settlementConfigNames.length,routeRequired:false,preReviewerFingerprintSha256:a.preReviewerFingerprintSha256,postReviewerFingerprintSha256:a.postReviewerFingerprintSha256,
   policyEffectiveNow:now>=Date.parse(a.effectiveUtc),originalTrustReadbackVerified:false,privateSignerMatchVerified:false,independentReviewVerified:false,providerCalls:0,databaseWrites:0,paidGo:false});
 }

if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
 let fd;
 try{
  const settlementOnly=process.argv[2]==="--settlement-only";
  need(process.argv.length===(settlementOnly?5:4),"USAGE");
  const file=process.argv[settlementOnly?3:2],code=process.argv[settlementOnly?4:3];
  fd=openSync(file,constants.O_RDONLY|constants.O_NOFOLLOW|constants.O_NONBLOCK);
  const st=fstatSync(fd);
  need(st.isFile()&&st.nlink===1&&(st.mode&0o777)===0o600&&st.size<=110000&&st.uid===process.getuid(),"FILE_PERMISSIONS");
  const content=readFileSync(fd,"utf8");
  console.log(JSON.stringify(settlementOnly?validateSettlementOnlyConfig(content,code,new Date().toISOString()):validatePostConfig(content,code)));
 }catch(e){console.error(/^UV022_POST_CONFIG_[A-Z_]+$/.test(e?.message??"")?e.message:"UV022_POST_CONFIG_HOLD");process.exitCode=2}
 finally{if(fd!==undefined)closeSync(fd)}
}
