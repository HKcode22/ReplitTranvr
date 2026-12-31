// G17 exact-release refresh: reuse previously accepted actor contracts
// only if every other field of a new protected candidate is unchanged.
// No private key, credential value, new approval or DB access.
import {createHash} from "node:crypto";
import {isDeepStrictEqual} from "node:util";
import {existsSync,readFileSync,readdirSync,openSync,closeSync,fstatSync,constants} from "node:fs";
import {join,resolve} from "node:path";
import {pathToFileURL} from "node:url";
const hash=x=>createHash("sha256").update(x).digest("hex");
const sha=x=>typeof x==="string"&&/^[a-f0-9]{40}$/.test(x);
const need=(v,c)=>{if(!v)throw Error("UV022_ROLE_REFRESH_"+c)};
export const baseline=Object.freeze({code:"092645a539313dffb33a0c2c3a85ec248671a084",run:"52026157707",planSha256:"0bb8336aa3f6aa87951e765eaca0e75f42c13d5fc31abc257b0eb7c818e58b61",acceptedReadbackRun:"52026329841",rightsRebase:Object.freeze({from:"2026-12-27T04:00:00.000Z",to:"2027-02-14T06:00:00.000Z"}),
 // V0132, applied by the owner on 2026-12-30 (Pacific), replaced one reader's
 // body. Exactly that change of fingerprint is accepted.
 bodyRebase:Object.freeze({role:"POST_SCOPED",from:"2a9707d70939a7798c6157f7a1a200ec424c807a72a3b6a09eef59ede4d24c3b",to:"21df865338c333c4a5ec842c43e05560835e4110f3cfa3d49ffcb7401ebf9685"})});
export function compareRoleRefresh(oldBytes,newBytes,evidence,expectedCode,accepted=baseline,now=Date.now()){
 need(Buffer.isBuffer(oldBytes)&&Buffer.isBuffer(newBytes)&&oldBytes.length<=262144&&newBytes.length<=262144&&hash(oldBytes)===accepted.planSha256&&sha(expectedCode)&&sha(accepted.code),"BASELINE_PIN");
 const old=JSON.parse(oldBytes),fresh=JSON.parse(newBytes);
 need(old.schema==="v39.uv022.protected-role-plan.v1"&&fresh.schema===old.schema&&old.reviewedCodeSha===accepted.code&&fresh.reviewedCodeSha===expectedCode,"CODE_SCOPE");
 need(Object.keys(old).sort().join("|")==="reviewedCodeSha|roles|schema|sourceLimits"&&Object.keys(fresh).sort().join("|")===Object.keys(old).sort().join("|")&&Object.keys(old.roles).length===15&&Object.keys(fresh.roles).length===15,"PLAN_SCOPE");
 // S275: the ONLY permitted difference besides the code SHA is the SOURCE rights end moving from
 // the abandoned Cycle 1 end to Cycle 2's end (exact values pinned in baseline.rightsRebase).
 const r=accepted.rightsRebase,oldEnd=old.sourceLimits?.rightsNotAfterUtc,newEnd=fresh.sourceLimits?.rightsNotAfterUtc;
 // A later cycle may also end access at its own last service end, read from its
 // committed calendar. Access that ends before the cycle does is refused.
 const cycleEnd=accepted.cycleSourceEnds?.[fresh.sourceLimits?.manifestSha256];
 need(cycleEnd===undefined||Date.parse(newEnd)>=Date.parse(cycleEnd),"SOURCE_ACCESS_ENDS_BEFORE_THE_CYCLE");
 need(newEnd===oldEnd||(r&&oldEnd===r.from&&newEnd===r.to)||(cycleEnd!==undefined&&newEnd===cycleEnd),"RIGHTS_REBASE_SCOPE");
 // A new cycle moves the manifest digest, and nothing else: only to a manifest
 // that a committed cycle settings file names.
 const manifest=fresh.sourceLimits?.manifestSha256,oldManifest=old.sourceLimits?.manifestSha256;
 const limits={...fresh.sourceLimits,rightsNotAfterUtc:oldEnd};
 // The source access period may differ only when it equals the value committed
 // in config/phase6b/pre-capture.json.
 if(accepted.sourceAccessSeconds!==undefined&&fresh.sourceLimits?.sourceAccessSeconds===accepted.sourceAccessSeconds&&Object.hasOwn(old.sourceLimits??{},"sourceAccessSeconds"))
  limits.sourceAccessSeconds=old.sourceLimits.sourceAccessSeconds;
 if(manifest!==oldManifest&&(accepted.cycleManifests??[]).includes(manifest))limits.manifestSha256=oldManifest;
 let roles=fresh.roles;
 const b=accepted.bodyRebase,was=b&&old.roles[b.role]?.functions,is=b&&fresh.roles[b.role]?.functions;
 if(was?.length===1&&is?.length===1&&was[0].bodySha256===b.from&&is[0].bodySha256===b.to)
  roles={...roles,[b.role]:{...roles[b.role],functions:[{...is[0],bodySha256:b.from}]}};
 need(old.roles.WITNESS?.actor==="WITNESS"&&isDeepStrictEqual({...fresh,roles,reviewedCodeSha:accepted.code,sourceLimits:limits},old),"MATERIAL_CONTRACT_DRIFT");
 need(evidence?.schema==="uv022.role-plan-candidate-review-evidence.v1"&&evidence.releaseSha===expectedCode&&evidence.reviewCandidateUsable===true&&evidence.lanes?.all===true&&evidence.providerCalls===0&&evidence.databaseWrites===0&&evidence.ownerApprovalGranted===false&&evidence.independentCatalogReviewerApproval===false&&evidence.secretValuesPrinted===false&&evidence.sourceAccessNotAfter===fresh.sourceLimits.rightsNotAfterUtc,"EVIDENCE_SCOPE");
 need(isDeepStrictEqual(Object.keys(evidence.actorEvidence??{}).sort(),Object.keys(fresh.roles).sort())&&Object.values(evidence.actorEvidence).every(x=>x.reviewCandidateUsable===true),"ACTOR_EVIDENCE");
 need(Number.isFinite(Date.parse(fresh.sourceLimits.rightsNotAfterUtc))&&Number.isFinite(now)&&Date.parse(fresh.sourceLimits.rightsNotAfterUtc)>now,"EXPIRED_EXISTING_SCOPE");
 return Object.freeze({status:"ROLE_REFRESH_IDENTICAL_CONTRACTS_REVIEWED_BASELINE_MATCH_NO_GO",reviewedCodeSha:expectedCode,planSha256:hash(newBytes),roles:15,sourceAccessNotAfter:fresh.sourceLimits.rightsNotAfterUtc,providerCalls:0,databaseWrites:0,paidGo:false});
}
export function committedSourceAccessSeconds(root){
 return JSON.parse(readFileSync(join(root,"config/phase6b/pre-capture.json"),"utf8")).sourceAccessSeconds;
}
export function committedCycleManifests(root){
 const base=join(root,"config/phase6b");
 return readdirSync(base).filter(n=>/^cycle-\d{2}$/.test(n)).map(n=>join(base,n,"stage-settings.json")).filter(p=>existsSync(p))
  .map(p=>JSON.parse(readFileSync(p,"utf8")).signedManifestSha256).filter(x=>/^[a-f0-9]{64}$/.test(x??""));
}
// Outcomes are asked for and matched after the last flights have left, so access
// runs on past the calendar by this much. Each response keeps its own limit.
export const OUTCOME_TAIL_MS=72*3600000;
/** Each committed cycle's source access end, by its signed manifest: the last
 * service end plus the outcome tail. */
export function committedCycleSourceEnds(root){
 const base=join(root,"config/phase6b"),ends={};
 for(const name of readdirSync(base).filter(n=>/^cycle-\d{2}$/.test(n))){
  const path=join(base,name,"stage-settings.json");
  if(!existsSync(path))continue;
  const settings=JSON.parse(readFileSync(path,"utf8"));
  if(!/^[a-f0-9]{64}$/.test(settings.signedManifestSha256??""))continue;
  const days=JSON.parse(readFileSync(join(root,settings.geometry),"utf8")).days;
  ends[settings.signedManifestSha256]=new Date(Date.parse(days.map(d=>d.conservativeEndUtc).sort().at(-1))+OUTCOME_TAIL_MS).toISOString();
 }
 return ends;
}
function readPrivate(path){
 let fd;
 try{
  fd=openSync(path,constants.O_RDONLY|constants.O_NOFOLLOW|constants.O_NONBLOCK);
  const st=fstatSync(fd);need(st.isFile()&&st.nlink===1&&st.uid===process.getuid()&&st.size<=262144&&st.size>=100&&(st.mode&0o077)===0,"FILE_SCOPE");
  const b=readFileSync(fd);need(b.length===st.size,"FILE_CHANGED");return b;
 }finally{if(fd!==undefined)closeSync(fd)}
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url){
 try{
  need(process.argv.length===6,"USAGE");
  const [old,fresh,evidence,code]=process.argv.slice(2);
  const root=resolve(new URL("..",import.meta.url).pathname);
  console.log(JSON.stringify(compareRoleRefresh(readPrivate(old),readPrivate(fresh),JSON.parse(readPrivate(evidence)),code,
   {...baseline,cycleManifests:committedCycleManifests(root),cycleSourceEnds:committedCycleSourceEnds(root),sourceAccessSeconds:committedSourceAccessSeconds(root)})));
 }catch(e){console.error(/^UV022_ROLE_REFRESH_[A-Z_]+$/.test(e?.message??"")?e.message:"UV022_ROLE_REFRESH_HOLD");process.exitCode=2}
}
