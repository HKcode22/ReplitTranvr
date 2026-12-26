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
 const visited = new Set(), held = new Set(), attemptedByDay = new Map(), shardsPerDay = new Map();
 const unresolvedDays = new Set();
 let pages = 0, examined = 0, issued = 0, heldReads = 0, activeDays = null, stopped = null, changingScope = false;
 const note = (s, failed = false) => {
  if (!s) { changingScope = true; return; }
  if (Number.isSafeInteger(s.activeDays) && s.activeDays >= 0) {
   if (activeDays !== null && activeDays !== s.activeDays) changingScope = true;
   activeDays = activeDays === null ? s.activeDays : Math.max(activeDays,s.activeDays);
  } else changingScope = true;
  if (s.deferredDays > 0) changingScope = true;
  if (!Number.isSafeInteger(s.runDayIndex)) return;
  const day=s.runDayIndex;
  if (s.heldShards > 0 || s.conflictingMembers > 0 || s.rejected > 0 || s.unavailableDays > 0)
   unresolvedDays.add(day);
  if (Number.isSafeInteger(s.shardIndex)) {
   const key=shardKey(day,s.shardIndex);
   if (!attemptedByDay.has(day)) attemptedByDay.set(day,new Set());
   attemptedByDay.get(day).add(s.shardIndex);
   if (failed) held.add(key);
   else if (!(s.deferredMembers > 0)) visited.add(key);
   if (Number.isSafeInteger(s.deferredShards) && s.deferredShards >= 0) {
    const n=1+s.deferredShards;
    if (shardsPerDay.has(day)&&shardsPerDay.get(day)!==n) changingScope=true;
    shardsPerDay.set(day,Math.max(shardsPerDay.get(day)??0,n));
   }
  } else if (!failed && s.status==="SIGNED_LATER_PRE_ROSTER_VERIFIED_NO_GO" && s.deferredShards===0) {
   // An authenticated empty day is not an empty multi-day calendar.
   if (shardsPerDay.has(day)&&shardsPerDay.get(day)!==0) changingScope=true;
   shardsPerDay.set(day,shardsPerDay.get(day)??0);
  } else unresolvedDays.add(day);
 };
 const heldShards = () => [...held].filter((k) => !visited.has(k)).length;
 const coveredAll = () => {
  if (activeDays === null || shardsPerDay.size !== activeDays) return false;
  return [...shardsPerDay].every(([day,n]) => (attemptedByDay.get(day)?.size??0) >= n);
 };
 const coveredStop = () => {
  const expected=[...shardsPerDay.values()].reduce((a,b)=>a+b,0);
  return heldShards()>0 || unresolvedDays.size>0 || changingScope || visited.size!==expected
   ? "COVERED_INCOMPLETE" : "COVERED";
 };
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
  if (signal.aborted) { stopped = "ABORTED"; break; }
  if (s?.deferredMembers > 0) { stopped = "EXAMINE_BOUND"; break; }
  if (!Number.isSafeInteger(s?.shardIndex)) {
   if (activeDays===0 && !changingScope) { stopped="NO_SHARD"; break; }
   if (!Number.isSafeInteger(s?.runDayIndex)) { stopped="PAGE_UNAVAILABLE"; break; }
  }
  if (coveredAll()) { stopped = coveredStop(); break; }
 }
 // Complete coverage: every eligible shard was read, or a wake with no active
 // day reads nothing. Anything else that issued nothing is partial, never idle.
 const coverageComplete = stopped === "COVERED" || (stopped === "NO_SHARD" && activeDays === 0);
 return Object.freeze({stopped, pages, examined, issued, heldReads, heldShards: heldShards(), coverageComplete,
  visitedShards: visited.size, activeDays});
}

 // Hold this process-local fence until the complete asynchronous sweep settles.
 // Cross-process exclusion remains the protected workflow/SQL responsibility.
 export function createDetachedPreSweepFence(run) {
  need(typeof run==="function","SWEEP_FENCE");
  let running=false;
  return async (...args)=>{
   need(!running,"DETACHED_PRE_SWEEP_OVERLAP");
   running=true;
   try{return await run(...args)}finally{running=false}
  };
 }
