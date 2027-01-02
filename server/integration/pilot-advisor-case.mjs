// One advisor case from pieces built separately: the agency booking (Raya Media's
// format), the pilot research scores (scripts/pilot_booking_adapter.py), the
// departures boards the live feed already saved (Mahid's feed, Raya's option
// reader) and, optionally, the signed webhooks. Read-only apart from queueing a
// shadow event. No paid call, no fare or seat, nothing sent to a traveler.
import { createHash } from 'node:crypto';
import { checkBookingInput, watchedFlight } from './bookings.mjs';
import { boardAlternatives } from '../live/board-alternatives.mjs';

const LEVELS = ['act', 'watch'];
const nameOf = w => `${w.carrier} ${w.flightNumber} ${w.origin}-${w.dest}`;

function checkLines(lines) {
  if (lines === null) return null;
  const { watch, act } = lines;
  if (!(watch > 0 && watch <= act && act <= 1)) throw Error('Alert lines need 0 < watch <= act <= 1');
  return { watch, act };
}

/**
 * booking: agency booking body. scores: the adapter's JSON output.
 * boards: {IATA: [{pulledAt, legs}]}. lines: {watch, act} on the serious-delay
 * score, or null while none have been chosen (then no level is given).
 */
export function advisorCase({ booking, scores, boards = {}, lines = null, now = Date.now() }) {
  const b = checkBookingInput(booking);
  const chosen = checkLines(lines);
  const results = new Map((scores?.results ?? []).map(r => [r.flight, r.score]));
  const refused = new Map((scores?.notScorable ?? []).map(r => [r.flight, r.reason]));
  const legs = b.segments.map((segment, index) => {
    const w = watchedFlight(segment), name = nameOf(w), s = results.get(name);
    const serious = s?.status === 'SCORED' ? s.targets?.material_60 : null;
    const p = Number.isFinite(serious?.probability) && serious.probability >= 0 && serious.probability <= 1 ? serious.probability : null;
    const departure = segment.departureUtc ? Date.parse(segment.departureUtc) : null;
    const options = departure === null ? null : boardAlternatives({ id: `case:${index}:`, origin: w.origin, dest: w.dest, schedDep: departure,
      flight: w.carrier + w.flightNumber, marketing: w.carrier + w.flightNumber }, boards[w.origin] ?? [], { now });
    return {
      index, flight: name, date: segment.date, departureLocal: segment.departureLocal, codeshare: segment.codeshare,
      scored: p !== null,
      notScoredBecause: p !== null ? null : s?.reason ?? refused.get(name) ?? 'no score was produced for this flight',
      seriousDelayScore: p,
      usedLiveStatus: p === null ? false : s.liveStatusUsed === true,
      level: p === null || !chosen ? null : p >= chosen.act ? 'act' : p >= chosen.watch ? 'watch' : 'normal',
      reasons: p === null ? [] : (serious.reasons ?? []).slice(0, 4),
      rebooking: options === null ? { options: [], reason: 'DEPARTURE_TIME_UNKNOWN' }
        : { options: options.details, reason: options.reason, source: options.source, priceVerified: false, inventoryVerified: false },
    };
  });
  // Review order: scored legs by score; a leg that could not be scored needs a person first.
  const order = [...legs].sort((a, b) => Number(a.scored) - Number(b.scored) || (b.seriousDelayScore ?? 0) - (a.seriousDelayScore ?? 0) || a.index - b.index).map(l => l.index);
  return {
    schema: 'travnr-pilot-advisor-case-v1', madeUtc: new Date(now).toISOString(), researchOnly: true, qualifiedLivePrediction: false,
    bookingId: b.bookingId, status: b.status, reviewOrder: order, legs,
    connections: (scores?.connections ?? []).map(c => ({ airport: c.airport, layoverMinutes: c.layoverMinutes,
      missChance: c.risk?.status === 'ESTIMATE' ? c.risk.probability : null, basedOnFlights: c.risk?.flights ?? null })),
    notChecked: ['ticket and fare rules', 'airline waivers', 'seat availability', 'the airline\'s current status'],
  };
}

/** Webhook events for legs at watch or act level. Never a score, name or contact. */
export function caseEvents(booking, result, { agencyId }) {
  const b = checkBookingInput(booking);
  if (b.status !== 'confirmed') return [];
  return result.legs.filter(l => LEVELS.includes(l.level)).map(l => ({
    id: 'evt_' + createHash('sha256').update([agencyId, b.bookingId, l.flight, l.date, l.level].join('\n')).digest('hex').slice(0, 24),
    type: 'alert.level_changed', createdUtc: result.madeUtc, agencyId,
    data: { booking: { bookingId: b.bookingId, recordLocator: b.recordLocator, clientId: b.clientId, source: b.source },
      segmentIndex: l.index, flight: b.segments[l.index], fromLevel: null, toLevel: l.level, changedUtc: result.madeUtc,
      researchOnly: true, qualifiedLivePrediction: false,
      headline: 'Research model suggests reviewing this flight. Confirm the airline status.',
      reasons: [], actions: ['Check the airline status.', 'Review rebooking options in the booking system.'] },
  }));
}

const esc = v => String(v ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export function casePage(result) {
  const pct = p => p === null ? 'not scored' : p < 0.005 ? 'under 1%' : `${Math.round(p * 100)}%`;
  const rows = result.reviewOrder.map(i => {
    const l = result.legs[i];
    const options = l.rebooking.options.map(o => `<li>${esc(o.flight)} (${o.sameAirline ? 'same airline' : 'other airline'}), status ${esc(o.boardStatus)}</li>`).join('');
    return `<section><h2>${esc(l.flight)} on ${esc(l.date)} at ${esc(l.departureLocal)}</h2>
<p>Serious delay: <b>${esc(pct(l.seriousDelayScore))}</b>${l.level ? ` (${esc(l.level)})` : ''}. ${l.scored ? (l.usedLiveStatus ? 'Used current flight status.' : 'No flight status: timetable and history only.') : esc(l.notScoredBecause)}</p>
${l.reasons.length ? `<ul>${l.reasons.map(r => `<li>${esc(typeof r === 'string' ? r : r.text ?? r.reason ?? JSON.stringify(r))}</li>`).join('')}</ul>` : ''}
<h3>Later nonstop flights (unverified)</h3>${options ? `<ul>${options}</ul>` : `<p>None from saved boards (${esc(l.rebooking.reason)}).</p>`}</section>`;
  }).join('');
  const connections = result.connections.map(c => `<li>${esc(c.airport)}: ${c.layoverMinutes} minutes, historical miss rate ${esc(pct(c.missChance))}</li>`).join('');
  return `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Advisor case ${esc(result.bookingId)}</title>
<style>body{font:16px system-ui;max-width:44rem;margin:1rem auto;padding:0 1rem}section{border-top:1px solid #ccc}</style>
<h1>Booking ${esc(result.bookingId)}</h1><p><b>Research preview. Not a validated live prediction.</b> Not checked: ${esc(result.notChecked.join(', '))}.</p>
${rows}${connections ? `<h2>Connections</h2><ul>${connections}</ul>` : ''}`;
}
