// S199: the protected detached PRE attestation walks the later-PRE reader's
// (day, shard) pages inside one wake. The reader keeps its rotation cursor in
// process memory, and every protected wake is a fresh process. A sweep that
// reads one page per process re-reads the same first shard in every wake; when
// that shard is already attested, no later shard is reached until its members
// expire. This walk keeps the reader's own in-process rotation for the length
// of one wake only. It stores nothing: attestation state lives in the database,
// so a restarted process derives the same walk from the same rows.
//
// Budgets are explicit and reported. Attested members consume the examine
// budget but never the issue budget (the handoff carries at most 96 wires).
// A wake whose attested members exceed the examine budget stops with
// EXAMINE_BOUND. That residual is recorded in the S199 audit, not hidden.
// Production PRE and enrollment do not use this module.

export const DETACHED_PRE_WALK = Object.freeze({
 // Shard reads per wake. Each read hydrates one signed shard.
 pageLimit: 24,
 // Members examined per wake, attested members included. The reader's
 // per-call ceiling is 384.
 examineLimit: 384,
 // Clean stop before the 180 s in-job timer. The handoff accepts only a
 // BATCH_NO_GO batch, so a timer abort would drop every wire of the wake.
 // A soft stop keeps the wires already issued and accounts the rest as
 // not evaluated; it is not an admission hold.
 softBudgetMs: 150000
});

// The evidence reader refuses every horizon except T-6h on this path
// (OUTSIDE_T6_CONDITIONAL_STANDALONE_PATH). T-90m members in the same later
// roster would be re-read and refused in every wake, consuming the examine
// budget. The sweep scopes its roster to the attested horizon instead.
export const DETACHED_PRE_ATTESTATION_HORIZONS = Object.freeze(["T-6h"]);

const need = (ok, code) => {
 if (!ok) throw Error("UV022_PRE_WALK_" + code);
};
const shardKey = (day, shard) => day + ":" + shard;

// Returns a frozen stop record. Only a first-page failure that did not advance
// the reader's rotation is rethrown, so the caller keeps its existing
// selection-unavailable hold. Any later failure stops the walk and keeps the
// wires already issued, which remain valid on their own.
export async function walkLaterPreInputPages({input, signal, issueLimit, examineLimit, maxPages, processPage, softDeadlineMs = Infinity}) {
 need(input && typeof input.readReviewedEntries === "function" && typeof input.selectionSummary === "function", "INPUT");
 need(typeof signal?.aborted === "boolean" && typeof processPage === "function", "SCOPE");
 need(Number.isSafeInteger(issueLimit) && issueLimit >= 1 && issueLimit <= 96, "ISSUE_LIMIT");
 need(Number.isSafeInteger(examineLimit) && examineLimit >= issueLimit && examineLimit <= 384, "EXAMINE_LIMIT");
 need(Number.isSafeInteger(maxPages) && maxPages >= 1 && maxPages <= 64, "PAGE_LIMIT");
 need(softDeadlineMs === Infinity || Number.isFinite(softDeadlineMs), "SOFT_DEADLINE");
 // S201: a shard whose read failed after selection is HELD, not visited. Held
 // shards count as attempted (so the walk still terminates) but never as covered.
 const visited = new Set(), held = new Set(), shardsPerDay = new Map();
 let pages = 0, examined = 0, issued = 0, heldReads = 0, activeDays = null, stopped = null;
 const note = (s, failed = false) => {
  if (!s) return;
  if (Number.isSafeInteger(s.activeDays)) activeDays = s.activeDays;
  if (Number.isSafeInteger(s.runDayIndex) && Number.isSafeInteger(s.shardIndex)) (failed ? held : visited).add(shardKey(s.runDayIndex, s.shardIndex));
  if (Number.isSafeInteger(s.runDayIndex) && Number.isSafeInteger(s.deferredShards)) shardsPerDay.set(s.runDayIndex, 1 + s.deferredShards);
 };
 // Shards that never produced a successful read in this wake.
 const heldShards = () => [...held].filter((k) => !visited.has(k)).length;
 // Every eligible shard of every active day has been attempted once in this wake.
 const coveredAll = () => {
  if (activeDays === null || shardsPerDay.size < activeDays) return false;
  let expected = 0;
  for (const n of shardsPerDay.values()) expected += n;
  return new Set([...visited, ...held]).size >= expected;
 };
 // COVERED is complete coverage only. An attempted-but-held shard is not covered.
 const coveredStop = () => (heldShards() > 0 ? "COVERED_INCOMPLETE" : "COVERED");
 for (;;) {
  if (signal.aborted) { stopped = "ABORTED"; break; }
  if (Date.now() >= softDeadlineMs) { stopped = "SOFT_DEADLINE"; break; }
  if (pages >= maxPages) { stopped = "PAGE_BOUND"; break; }
  if (examined >= examineLimit) { stopped = "EXAMINE_BOUND"; break; }
  if (issued >= issueLimit) { stopped = "ISSUE_BOUND"; break; }
  let entries;
  try {
   entries = await input.readReviewedEntries({limit: Math.min(examineLimit - examined, 384), signal});
  } catch (error) {
   const s = input.selectionSummary();
   // The reader clears its summary at the start of each call. A summary that
   // names a shard therefore means this call selected one and advanced the
   // rotation before it failed (a held read, or a selected shard with no
   // selectable member). Continue past it. A failure before selection has no
   // such summary and keeps the rules above.
   if (Number.isSafeInteger(s?.runDayIndex) && Number.isSafeInteger(s?.shardIndex)) {
    pages++;
    heldReads++;
    note(s, true);
    if (coveredAll()) { stopped = coveredStop(); break; }
    continue;
   }
   if (pages === 0) throw error;
   stopped = "PAGE_UNAVAILABLE";
   break;
  }
  pages++;
  const s = input.selectionSummary();
  note(s);
  examined += entries.length;
  const page = await processPage(entries);
  issued += page.issued;
  // S200: a page that spent the issue budget mid-page reports it, even when the
// same page also completes the last shard. Otherwise the stop reads as COVERED.
  if (page.issueBound) { stopped = "ISSUE_BOUND"; break; }
  if (page.softDeadline) { stopped = "SOFT_DEADLINE"; break; }
  if (page.stop) { stopped = "MEMBER_STOP"; break; }
  if (!Number.isSafeInteger(s?.shardIndex)) { stopped = "NO_SHARD"; break; }
  if (coveredAll()) { stopped = coveredStop(); break; }
 }
 // Complete coverage: every eligible shard was read, or a wake with no active
 // day reads nothing. Anything else that issued nothing is partial, never idle.
 const coverageComplete = stopped === "COVERED" || (stopped === "NO_SHARD" && activeDays === 0);
 return Object.freeze({stopped, pages, examined, issued, heldReads, heldShards: heldShards(), coverageComplete,
  visitedShards: visited.size, activeDays});
}
