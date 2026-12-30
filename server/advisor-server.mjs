#!/usr/bin/env node
// Advisor alert screen for the live feed (private, token required). Shows watched flights that look risky,
// why, what to do, and hands the flight to the rebooking rules check with the disruption already filled in.
// Advisor-only: it never contacts a traveler and never books or changes a ticket.
//   ADVISOR_TOKEN   required, 24+ characters (Basic auth, user "advisor")
//   ADVISOR_PORT    default 8810;  ADVISOR_HOST default 127.0.0.1 (set 0.0.0.0 only behind Replit's HTTPS)
import { createServer } from 'node:http';
import { timingSafeEqual } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { openStore, readJson } from './live/store.mjs';
import { verifyChain } from './live/scoring.mjs';
import { LEVELS, researchOnlyAdvisorCard, advisorReadbackCard } from './live/alerts.mjs';
import { readTrips } from './booking/store.mjs';
import {resolveAdvisorTrip} from './booking/advisor-trip-lookup.mjs';
import {matchesAdvisorSchedule,matchesAdvisorReview,matchesAdvisorPostRead,uniqueAdvisorAlert,parseAdvisorReviewBody,advisorReviewContext,advisorTicketScope} from './booking/advisor-schedule-binding.mjs';
import { rulesCheck, ENGINE_VERSION } from './booking/rules-engine.mjs';
import { publicResult } from './booking/rules-routes.mjs';
import { advisorRebookingOptions } from './booking/advisor-options.mjs';
import { advisorCheckHints } from './booking/advisor-check-errors.mjs';
import { boardAlternatives, boardPathsFor, matchingBoardOptionIds } from './live/board-alternatives.mjs';

const token = process.env.ADVISOR_TOKEN || '';
if (token.length < 24) throw Error('ADVISOR_TOKEN must be at least 24 characters (add it in Replit Secrets)');
const port = Number(process.env.ADVISOR_PORT || 8810);
const host = process.env.ADVISOR_HOST || '127.0.0.1';
const root = join(dirname(fileURLToPath(import.meta.url)), 'live');
const files = {
  '/': ['text/html; charset=utf-8', 'advisor.html'], '/advisor.js': ['text/javascript; charset=utf-8', 'advisor.js'],
  '/advisor.css': ['text/css; charset=utf-8', 'advisor.css'],
};
const common = { 'x-content-type-options': 'nosniff', 'cache-control': 'no-store', 'referrer-policy': 'no-referrer',
  'content-security-policy': "default-src 'none'; style-src 'self'; script-src 'self'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'" };
const reply = (res, status, type, body) => { res.writeHead(status, { ...common, 'content-type': type }); res.end(body); };
const json = (res, status, v) => reply(res, status, 'application/json; charset=utf-8', JSON.stringify(v));

function authorized(req) {
  const h = String(req.headers.authorization || '');
  if (!h.startsWith('Basic ')) return false;
  const [user, ...pw] = Buffer.from(h.slice(6), 'base64').toString('utf8').split(':');
  const a = Buffer.from(pw.join(':')), b = Buffer.from(token);
  return user === 'advisor' && a.length === b.length && timingSafeEqual(a, b);
}

const store = await openStore();

/** Advisor screen data: alerts sorted by level, then departure. */
export async function alertList() {
  const cur = await readJson(store, 'alerts/current.json', {});
  // Historical cached cards can predate the safe source-cause contract.
  // Sanitize on READ, not just when the card was originally constructed.
  // Freshness is evaluated on EACH read, not just when the feed last ran.
  // Stored scores are immutable and remain available to scientific audit.
  return Object.values(cur).map(card => advisorReadbackCard(card, Date.now()))
    .sort((a, b) => LEVELS[b.level] - LEVELS[a.level] || a.schedDep - b.schedDep);
}

/** Same-route nonstops from the saved origin boards. Reads files only; no provider call. */
// Always re-resolve the exact current private itinerary, not a saved alert's
// cached booking reference. The API-origin branch refuses agency revisions
// newer than the score even when its public operating schedule is identical.
function currentAdvisorTrip(alert){
 return resolveAdvisorTrip(alert.rulesCheck.tripId,{
  operatorTrips:readTrips(),
  mailboxPath:process.env.PILOT_ADVISOR_MAILBOX_TRIPS||null,
  agencyBookingsPath:process.env.PILOT_ADVISOR_AGENCY_BOOKINGS||null,
  agencyWatchlistPath:process.env.PILOT_ADVISOR_AGENCY_WATCHLIST||null,
  scoredAt:alert.scoredAt
 });
}

async function savedBoardAlternatives(alert) {
  const boards = [];
  for (const p of boardPathsFor(alert)) { const r = await readJson(store, p, null); if (r) boards.push(r); }
  return boardAlternatives(alert, boards, { now: Date.now() });
}

const server = createServer(async (req, res) => {
  if (!authorized(req)) { res.writeHead(401, { ...common, 'www-authenticate': 'Basic realm="Travnr advisor alerts", charset="UTF-8"' }); res.end(); return; }
  const url = String(req.url || '').split('?')[0];
  try {
    if (req.method === 'GET' && files[url]) { const [type, name] = files[url]; reply(res, 200, type, readFileSync(join(root, name))); return; }
    if (req.method === 'GET' && url === '/api/alerts') { json(res, 200, { status: 'ADVISOR_ONLY_SHADOW_PILOT', alerts: await alertList() }); return; }
    if (req.method === 'GET' && url === '/api/status') {
      const last = await readJson(store, 'status/last-cycle.json', null);
      const day = new Date().toISOString().slice(0, 10);
      json(res, 200, { lastCycle: last, unitsToday: (await readJson(store, `ledger/units-${day}.json`, { units: 0 })).units,
        grades: await readJson(store, 'grades/summary.json', null), chain: await verifyChain(store), rulesEngine: ENGINE_VERSION });
      return;
    }
    if (req.method === 'GET' && url === '/api/board-alternatives') {
      // Read-only: same-route nonstops from the departures boards the feed already saved. No provider call.
      if (req.headers['x-travnr-local'] !== '1') { json(res, 403, { error: 'Same-page request required' }); return; }
      const q = new URL(String(req.url), 'http://advisor.local').searchParams;
      const alert = uniqueAdvisorAlert(await alertList(), q.get('alertId'));
      if (!alert?.rulesCheck) { json(res, 404, { error: 'No rules check for this alert' }); return; }
      if (!matchesAdvisorReview(alert, { alertId: q.get('alertId'), expectedScheduleBinding: q.get('scheduleBinding'), expectedScoredAt: Number(q.get('scoredAt')) })) {
        json(res, 409, { error: 'Alert changed; refresh and reopen the rules check' }); return; }
      // A saved board is not an independent agency booking revision witness.
      // Refuse options derived from the old alert after ANY booked itinerary
      // change, including metadata-only revisions that leave flight IDs intact.
      const trip=currentAdvisorTrip(alert);
      if(!trip||!matchesAdvisorSchedule(alert,trip)){
        json(res,409,{error:'Itinerary or booking revision changed; refresh the watched flight before viewing alternatives'});return;
      }
      const alternatives=await savedBoardAlternatives(alert);
      // A saved board read spans asynchronous I/O. Re-check the exact current
      // alert and private itinerary before returning earlier recommendations.
      const latest=uniqueAdvisorAlert(await alertList(),alert.id);
      const latestTrip=latest?.rulesCheck?currentAdvisorTrip(latest):null;
      if(!matchesAdvisorPostRead(alert,trip,latest,latestTrip,{
        alertId:q.get('alertId'),expectedScheduleBinding:q.get('scheduleBinding'),
        expectedScoredAt:Number(q.get('scoredAt'))})){
        json(res,409,{error:'Alert or private booking changed while reading board; refresh and reopen'});return;
      }
      json(res,200,{alertId:alert.id,scoredAt:alert.scoredAt,scheduleBinding:alert.rulesCheck.scheduleBinding,...alternatives});
      return;
    }
    if (req.method === 'POST' && ['/api/rules-check','/api/review-context'].includes(url)) {
      if (req.headers['x-travnr-local'] !== '1' || String(req.headers['content-type'] || '').split(';')[0].trim().toLowerCase()!=='application/json') { json(res, 403, { error: 'Same-page JSON request required' }); return; }
      let size = 0; const chunks = [];
      for await (const c of req) { size += c.length; if (size > 65536) throw Error('Request exceeds 64 KiB'); chunks.push(c); }
      const body = parseAdvisorReviewBody(Buffer.concat(chunks));
      if (!body) { json(res, 400, { error: 'Invalid rules-check request envelope' }); return; }
      const alert = uniqueAdvisorAlert(await alertList(),body.alertId);
      if (!alert?.rulesCheck) { json(res, 404, { error: 'No rules check for this alert' }); return; }
      if (!matchesAdvisorReview(alert,body)) { json(res, 409, { error: 'Alert changed or review snapshot missing; refresh and reopen the rules check' }); return; }
      // Dormant by default. Only operator-provided 0600 local mailbox schedule
      // may join an already-authenticated advisor alert; never opens IMAP.
      const trip=currentAdvisorTrip(alert);
      if (!trip) { json(res, 404, { error: 'Trip is not in the private booking index' }); return; }
      if (!matchesAdvisorSchedule(alert,trip)) { json(res, 409, { error: 'Itinerary changed or alert lacks exact schedule binding; refresh the watched flight before checking ticket rules' }); return; }
      const context=advisorReviewContext(alert,trip);
      if(!context){json(res,409,{error:'Itinerary changed; reopen review'});return;}
      if(url==='/api/review-context'){
        if(Object.keys(body).some(k=>!['alertId','expectedScheduleBinding','expectedScoredAt'].includes(k))){json(res,400,{error:'Context accepts only the displayed alert snapshot'});return;}
        json(res,200,context);return;
      }
      const sameTicketFlights=advisorTicketScope(context,body.sameTicketFlights);
      if(!sameTicketFlights){json(res,422,{error:'Select distinct itinerary segments including the affected flight'});return;}
      // Harden the actual private POST boundary as well. A cached alert's
      // prior weather/FAA hint or poisoned confirmed status cannot silently
      // become booking-policy authority, even on a legacy score snapshot.
      const checkedAlert = researchOnlyAdvisorCard(alert);
      const check = { ...checkedAlert.rulesCheck.check, sameTicketFlights, ticket: body.ticket, client: body.client || null, agency: body.agency || 'travelplex', options: body.options };
      const out = rulesCheck(trip, check);
      if (!out.ok) { json(res, 422, { error: 'Check refused', details: [...advisorCheckHints(out.errors), 'Verify the permitted ticket, option and client fields. Do not enter traveler identifiers.'] }); return; }
      const safeResult=publicResult(out.result);
      const alternatives=await savedBoardAlternatives(alert);
      const latest=uniqueAdvisorAlert(await alertList(),alert.id);
      const latestTrip=latest?.rulesCheck?currentAdvisorTrip(latest):null;
      // Rules were evaluated on the opening trip. Never return that outcome
      // if a private booking or alert changed during the board read.
      if(!matchesAdvisorPostRead(alert,trip,latest,latestTrip,body)){
        json(res,409,{error:'Alert or private booking changed during rules check; refresh and reopen'});return;
      }
      json(res,200,{status:out.status,engineVersion:ENGINE_VERSION,result:safeResult,
        reviewSnapshot:{alertId:alert.id,scoredAt:alert.scoredAt,scheduleBinding:alert.rulesCheck.scheduleBinding},
        rebookingOptions:advisorRebookingOptions(safeResult,check.options,{boardOptionIds:matchingBoardOptionIds(check.options,alternatives)}),
        sameTicketFlights,ticketMembershipVerified:false,inventoryVerified:false,bookingActionAuthorized:false});
      return;
    }
    json(res, 404, { error: 'Not found' });
  } catch { json(res, 422, { error: 'Request could not be processed; verify the current flight and permitted inputs' }); }
});
server.listen(port, host, () => console.log(`Travnr advisor alerts on http://${host}:${server.address().port} (token required; advisor-only)`));
