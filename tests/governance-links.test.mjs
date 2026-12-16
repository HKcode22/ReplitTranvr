import {test} from "node:test";
import assert from "node:assert/strict";
import {markdownHrefDestinations,maskMarkdownHrefDestinations,governanceLinkAuditPages} from "../scripts/uv022-governance-markdown.mjs";
test("UV022 governance: multiline Markdown link destinations cannot bypass integrity audit",()=>{
 const original=`The companion is [second retention / Phase 7 derived
release packet](old-relative.md) and [policy](#section).`;
 const repaired=original.replace("(old-relative.md)","(https://github.com/HKcode22/ReplitTranvr/blob/7c17d960b1188ae5ef48dc0cb3021007d9402016/data-collection/phase5/2026-11-19_PHASE6_SECOND_RETENTION_PHASE7_DERIVED_RELEASE_PACKET.md)");
 assert.deepEqual(markdownHrefDestinations(original),["old-relative.md","#section"]);
 assert.equal(maskMarkdownHrefDestinations(original),maskMarkdownHrefDestinations(repaired));
 assert.notEqual(maskMarkdownHrefDestinations(original),maskMarkdownHrefDestinations(original.replace("second retention","changed scientific meaning")));
});

test("UV022 governance: all current reference and tier Markdown pages enter link audit, without rewriting historical originals",()=>{
 const pages=governanceLinkAuditPages(["REFERENCE/PROVIDER_RIGHTS_REVIEW.md","REFERENCE/NEW_GUIDE.md","TIERS/NEW_REGISTER.md","NEW_CURRENT_PLAN.md","HISTORY/ORIGINAL_SOURCE_PLAN.md","HISTORY/README.md","MANIFEST.json","TIERS/CLOSURE_MATRIX.json"]);
 assert.deepEqual(pages,["README.md","GOVERNANCE.md","AGENTS.md","CURRENT_GOVERNANCE/HISTORY/README.md","CURRENT_GOVERNANCE/NEW_CURRENT_PLAN.md","CURRENT_GOVERNANCE/REFERENCE/NEW_GUIDE.md","CURRENT_GOVERNANCE/REFERENCE/PROVIDER_RIGHTS_REVIEW.md","CURRENT_GOVERNANCE/TIERS/NEW_REGISTER.md"]);
});

 test("UV022 governance: restored exact main source files stay byte-pinned and only their current navigation is link-audited",()=>{
 const pages=governanceLinkAuditPages(["SOURCE_LIBRARY/README.md","SOURCE_LIBRARY/MAIN_PHASE_6B_GOVERNING_DOCUMENT.md","REFERENCE/PACKET_AB_FIELD_PRESERVATION_CORRECTION.md"]);
 assert.deepEqual(pages,["README.md","GOVERNANCE.md","AGENTS.md","CURRENT_GOVERNANCE/REFERENCE/PACKET_AB_FIELD_PRESERVATION_CORRECTION.md","CURRENT_GOVERNANCE/SOURCE_LIBRARY/README.md"]);
 });
