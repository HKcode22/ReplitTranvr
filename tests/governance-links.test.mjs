import {test} from "node:test";
import assert from "node:assert/strict";
import {markdownHrefDestinations,maskMarkdownHrefDestinations} from "../scripts/uv022-governance-markdown.mjs";
test("UV022 governance: multiline Markdown link destinations cannot bypass integrity audit",()=>{
 const original=`The companion is [second retention / Phase 7 derived
release packet](old-relative.md) and [policy](#section).`;
 const repaired=original.replace("(old-relative.md)","(https://github.com/HKcode22/ReplitTranvr/blob/7c17d960b1188ae5ef48dc0cb3021007d9402016/data-collection/phase5/2026-11-19_PHASE6_SECOND_RETENTION_PHASE7_DERIVED_RELEASE_PACKET.md)");
 assert.deepEqual(markdownHrefDestinations(original),["old-relative.md","#section"]);
 assert.equal(maskMarkdownHrefDestinations(original),maskMarkdownHrefDestinations(repaired));
 assert.notEqual(maskMarkdownHrefDestinations(original),maskMarkdownHrefDestinations(original.replace("second retention","changed scientific meaning")));
});
