// G11-6: one-command final Cycle 2 review package assembly.
//   node scripts/uv022-owner-cycle2-final-assemble.mjs <apiUnitsRemaining> [signer-output.json]
// Step 1 (no signature): prints which flags are true and the exact
//   calendarDraftSha256 + manifestSha256 the owner must sign LAST.
// Step 2 (with the signer's output JSON): verifies and prints the final receipt.
// Reads only committed files plus the argument values. The clock reading is the
// real current time; the predecessor authority end is Cycle 1's own calendar end.
// No provider call, no database access, no write, never a GO.
import {createHash} from "node:crypto";
import {readFileSync,writeFileSync} from "node:fs";
import {buildActualCycleTwoReviewCandidate} from "./uv022-cycle2-review-candidate.mjs";
const digest=x=>createHash("sha256").update(JSON.stringify(x)).digest("hex");
const root=process.cwd();
const w=JSON.parse(readFileSync(root+"/checkpoints-progress/2026-12-26/2026-12-26_S261_G11_FIRST_OWNER_SIGNED_SEED_WITNESS.json","utf8")).witness;
const witness={witnessPublicKeyPem:w.witnessPublicKeyPem,witnessSignatureBase64:w.signatureBase64,excludedSignerFingerprints:w.excludedSignerFingerprints};
const rights=createHash("sha256").update(readFileSync(root+"/CURRENT_GOVERNANCE/REFERENCE/PROVIDER_RIGHTS_REVIEW.md")).digest("hex");
const units=Number(process.argv[2]);
if(!Number.isInteger(units)){console.error("usage: <apiUnitsRemaining> [signer-output.json]");process.exit(2)}
const geometry=JSON.parse(readFileSync(root+"/config/phase6b/cycle-02/unsigned-date-geometry.json","utf8"));
const tail={observedAtUtc:new Date().toISOString(),activeAuthorityUntilUtc:geometry.cycle1LastServiceEndUtc};
// Owner amendment S275 (Cycle 1 abandoned): pass the value you read from the table, e.g. CYCLE1_ENABLED=f
if(process.env.CYCLE1_ENABLED==="f"){tail.cycle1AuthorityEnabledRead=false;tail.ownerAbandonmentDeclaredAtUtc="2026-12-26T00:00:00.000Z";}
let cal;
if(process.argv[3]){
 const {calendarDraftSha256,manifestSha256}=JSON.parse(readFileSync("/tmp/uv022-c2-final-digests.json","utf8"));
 const wire=JSON.parse(readFileSync(process.argv[3],"utf8")).wire;
 cal={calendarDraftSha256,manifestSha256,signatureBase64:wire.signatureBase64,signerPublicKeyPem:wire.signerPublicKeyPem,excludedSignerFingerprints:w.excludedSignerFingerprints};
}
const x=buildActualCycleTwoReviewCandidate(root,witness,rights,cal,units,tail);
const out={status:"CYCLE2_FINAL_PACKAGE_ASSEMBLED_NO_GO",flags:{independentSeedWitnessVerified:x.receipt.independentSeedWitnessVerified,providerRightsVerified:x.receipt.providerRightsVerified,currentQuotaVerified:x.receipt.currentQuotaVerified,predecessorAuthorityTailVerified:x.receipt.predecessorAuthorityTailVerified,calendarSigned:x.receipt.calendarSigned},apiUnitsRemaining:units,historicalBudgetUnits:x.receipt.historicalBudgetUnits,tailObservedAtUtc:tail.observedAtUtc,calendarDraftSha256:digest(x.calendarDraft),manifestSha256:digest(x.manifestDraft),providerCalls:0,databaseWrites:0,paidGo:false};
console.log(JSON.stringify(out,null,1));
if(!cal){
 writeFileSync("/tmp/uv022-c2-final-digests.json",JSON.stringify({calendarDraftSha256:out.calendarDraftSha256,manifestSha256:out.manifestSha256}));
 console.log("\nSIGN THESE LAST: node scripts/uv022-owner-calendar-sign.mjs <config> with the two digests above.");
}
