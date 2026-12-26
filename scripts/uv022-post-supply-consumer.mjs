// Independently approved draft -> restricted durable signed supply -> existing
// inventory. No new signature, reservation, publication or paid authority.
// Preserve missing peer slots as unverified, not a fabricated no-due result.
import {createHash} from "node:crypto";
import {compileDetachedPostSupply,createProductionDetachedPostSupplyReader} from "../server/collection/signed-day.mjs";
import {inspectReviewedPostRouteInventory} from "./uv022-branch-post-current-run-review.mjs";
const need=(v,c)=>{if(!v)throw Error("UV022_POST_SUPPLY_CONSUMER_"+c)};
const hash=b=>createHash("sha256").update(b).digest("hex");
const sha=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x);
const draftSchema="v39.uv022.detached-post-route-draft-inventory.v1";
const signedSchema="v39.uv022.detached-post-route-inventory.v1";
function bytes(s,max){need(typeof s==="string"&&s.length>=32&&s.length<=Math.ceil(max*4/3)+4,"BYTES");const b=Buffer.from(s,"base64");need(b.length>=24&&b.length<=max&&b.toString("base64")===s,"ENCODING");return b}
function input(e){
 const enc=e.UV022_POST_REVIEWED_ROUTE_BASE64,pin=e.UV022_POST_REVIEWED_ROUTE_SHA256;
 if(enc===undefined&&pin===undefined)return null;
 const raw=bytes(enc,36000);need(sha(pin)&&hash(raw)===pin,"PIN");
 return {raw,d:JSON.parse(raw.toString("utf8")),pin};
}
export function usesApprovedPostDraft(e){return input(e)?.d?.schema===draftSchema}
export async function resolveReviewedPostInventory({env,code,trust,pool,signal,assertCommissioned,observedAtUtc=new Date().toISOString(),readSupply=createProductionDetachedPostSupplyReader}){
 const parsed=input(env);
 if(parsed?.d?.schema!==draftSchema)return env;
 need(typeof assertCommissioned==="function"&&typeof signal?.aborted==="boolean"&&env.GITHUB_SHA===code&&env.V39_P5_POST_APPROVED_CODE_SHA===code&&trust?.reviewedCodeSha===code&&typeof readSupply==="function","SCOPE");
 const admitted=async()=>!signal.aborted&&await assertCommissioned()===true&&!signal.aborted;
 need(await admitted(),"ROLE_HOLD");
 const postReviewerTrust=JSON.parse(bytes(env.P6_PRIVATE_POST_REVIEWER_TRUST_BASE64,6000).toString("utf8"));
 const login=parsed.d.entries?.[0]?.expectedPublisherSessionLogin;
 need(typeof login==="string"&&/^phase6_private_publisher_login_[a-z0-9_]{6,50}$/.test(login)&&login!==trust.expectedReaderSessionLogin,"PUBLISHER");
 const cfg={trust:{...trust,expectedPublisherSessionLogin:login},draftBytes:parsed.raw,expectedDraftSha256:parsed.pin,postReviewerTrust,githubRunId:env.GITHUB_RUN_ID};
 const compiled=compileDetachedPostSupply(cfg),read=readSupply({...cfg,pool,signal}),receipt=await read();
 need(await admitted(),"READBACK_HOLD");
 need(receipt&&["POST_SUPPLY_READBACK_VERIFIED_NO_GO","POST_SUPPLY_READBACK_PARTIAL_HOLD"].includes(receipt.status)&&receipt.selected===compiled.entries.length&&Number.isInteger(receipt.verified)&&receipt.verified>=0&&receipt.verified<=receipt.selected&&receipt.unverified===receipt.selected-receipt.verified&&receipt.providerCalls===0&&receipt.databaseWrites===0&&receipt.paidGo===false&&Object.getOwnPropertyDescriptor(receipt,"privateInventoryBytes")?.enumerable===false&&Buffer.isBuffer(receipt.privateInventoryBytes)&&receipt.privateInventoryBytes.length<=36000,"READBACK");
 need((receipt.status==="POST_SUPPLY_READBACK_VERIFIED_NO_GO")===(receipt.unverified===0),"READBACK_STATUS");
 const d=JSON.parse(receipt.privateInventoryBytes.toString("utf8"));
 need(d?.schema===signedSchema&&Object.keys(d).length===2&&Array.isArray(d.entries)&&d.entries.length===receipt.verified,"READBACK_ENTRIES");
 const byId=new Map(compiled.entries.map(x=>[x.requestSha256,x])),seen=new Map(),now=Date.parse(observedAtUtc);
 need(Number.isFinite(now)&&new Date(now).toISOString()===observedAtUtc,"CLOCK");
 for(const w of d.entries){
  const id=w?.route?.requestSha256,p=byId.get(id);
  need(p&&!seen.has(id),"READBACK_IDENTITY");
  compiled.authenticate("DETACHED_POST_PROSPECTIVE_SUPPLY",p,w,now);
  seen.set(id,w);
 }
 const entries=compiled.entries.map(p=>seen.get(p.requestSha256)??null);
 const raw=Buffer.from(JSON.stringify({schema:signedSchema,entries}));need(raw.length<=36000,"OUTPUT_SIZE");
 // Derived byte commitment is NOT the independent draft approval digest.
 const resolved={...env,UV022_POST_REVIEWED_ROUTE_BASE64:raw.toString("base64"),UV022_POST_REVIEWED_ROUTE_SHA256:hash(raw)};
 const inspected=inspectReviewedPostRouteInventory(resolved,code,trust,observedAtUtc);
 need(inspected.selected===receipt.selected&&inspected.unverified>=receipt.unverified,"CONSUMER_ACCOUNTING");
 return Object.freeze(resolved);
}
