// Current tier registers are the live evidence ledgers. Their immutable
// relocation seeds stay pinned under HISTORY; each current revision is pinned
// separately by MANIFEST.json. The Phase 6B core may carry only its separately
// pinned append-only proposal, enforced by uv022-verify-governance.mjs.
const canonicalBaselines=Object.freeze({
 "TIERS/RECOVERY_REGISTER.md":"HISTORY/ORIGINAL_SOURCE_TIERS_RECOVERY_REGISTER.md",
 "TIERS/WHY_HOW_CAUSAL_REGISTER.md":"HISTORY/ORIGINAL_SOURCE_TIERS_WHY_HOW_CAUSAL_REGISTER.md",
 "TIERS/SIMPLIFICATION_REGISTER.md":"HISTORY/ORIGINAL_SOURCE_TIERS_SIMPLIFICATION_REGISTER.md",
 "TIERS/REPAIR_RELEASE_REGISTER.md":"HISTORY/ORIGINAL_SOURCE_TIERS_REPAIR_RELEASE_REGISTER.md"
});
const sha=x=>typeof x==="string"&&/^[a-f0-9]{40}$/.test(x);

export function validateCanonicalRegisterBaseline(entry,files){
 const expected=canonicalBaselines[entry?.path];
 if(entry?.canonicalRegister===undefined){
  if(expected||entry?.canonicalBaselinePath!==undefined)throw Error("UV022_GOVERNANCE_MUTABLE_REGISTER_DECLARATION_"+(entry?.path??"UNKNOWN"));
  return null;
 }
 if(entry.canonicalRegister!==true||!expected||entry.canonicalBaselinePath!==expected||
  entry.role!=="REGISTER_OR_GUIDE"||entry.linkAdjustedFrom!==undefined||!sha(entry.originalSourceBlobSha1))
  throw Error("UV022_GOVERNANCE_MUTABLE_REGISTER_SCOPE_"+(entry.path??"UNKNOWN"));
 const matches=files.filter(x=>x?.path===expected);
 if(matches.length!==1||matches[0].role!=="HISTORICAL"||matches[0].blobSha1!==entry.originalSourceBlobSha1)
  throw Error("UV022_GOVERNANCE_MUTABLE_REGISTER_BASELINE_"+entry.path);
 return expected;
}
