// Agency integration foundation: API keys, booking API, change handling, the live
// feed watchlist hand-off and signed outbound webhooks. Invented data only; no
// network except a loopback test server; no real agency, traveler or CRM.
import test from 'node:test';
import { execFileSync } from 'node:child_process';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createApiKey, verifyApiKey, revokeApiKey, listApiKeys } from '../server/integration/api-keys.mjs';
import { checkBookingInput, upsertBooking, readBookings, writeWatchlist, tripIdFor, BookingInputError, bookingMonitoring, bookingReceiptCapacity } from '../server/integration/bookings.mjs';
import { addEndpoint, queueEvent, deliverDue, releaseHeld, bookingEvent, signPayload, verifySignature, alertEvents, crmActivity, checkEndpointUrl } from '../server/integration/webhooks.mjs';
import { createBookingApi, integrationPaths, recoverPendingBookingRequests } from '../server/integration/booking-api.mjs';
import { readPrivateJson, writePrivateJson } from '../server/integration/private-file.mjs';
import {resolveAdvisorTrip} from '../server/booking/advisor-trip-lookup.mjs';
import {advisorScheduleBinding,matchesAdvisorSchedule,advisorReviewContext} from '../server/booking/advisor-schedule-binding.mjs';
import { loadWatchlist } from '../server/live/feed.mjs';
import { memoryStore, writeJson, appendJsonl } from '../server/live/store.mjs';

const ID_KEY = 'k'.repeat(40);
const NOW = new Date('2027-01-10T15:00:00Z');
const sample = () => JSON.parse(readFileSync(new URL('../examples/integration/booking-synthetic.json', import.meta.url)));
function setup() {
  const dir = mkdtempSync(join(tmpdir(), 'agency-int-'));
  return integrationPaths({ PILOT_INTEGRATION_DIR: dir });
}

test('API keys: shown once, hashed at rest, scoped to an agency, revocable', () => {
  const p = setup();
  const k = createApiKey(p.keysPath, { agencyId: 'travelplex', label: 'test', now: NOW });
  assert.match(k.key, /^tvk_[0-9a-f]{12}_[A-Za-z0-9_-]{43}$/);
  assert.ok(!readFileSync(p.keysPath, 'utf8').includes(k.key.match(/^tvk_[0-9a-f]{12}_(.+)$/)[1]));
  assert.equal(statSync(p.keysPath).mode & 0o077, 0);
  assert.deepEqual(verifyApiKey(p.keysPath, k.key), { keyId: k.id, agencyId: 'travelplex', scopes: ['bookings:write', 'bookings:read'] });
  assert.equal(verifyApiKey(p.keysPath, k.key.slice(0, -1) + (k.key.endsWith('A') ? 'B' : 'A')), null);
  assert.equal(verifyApiKey(p.keysPath, 'tvk_000000000000_' + 'a'.repeat(43)), null);
  assert.equal(verifyApiKey(p.keysPath, 'not a key'), null);
  assert.equal(listApiKeys(p.keysPath)[0].hash, undefined);
  assert.equal(revokeApiKey(p.keysPath, k.id, NOW), true);
  assert.equal(verifyApiKey(p.keysPath, k.key), null);
  assert.throws(() => createApiKey(p.keysPath, { agencyId: 'Bad Agency!' }));
});

test('booking input refuses traveler details and malformed segments', () => {
  const ok = checkBookingInput(sample());
  assert.equal(ok.segments.length, 2);
  for (const extra of [{ travelerName: 'A Person' }, { email: 'a@b.c' }, { phone: '555' }, { ticketNumber: '0011' }])
    assert.throws(() => checkBookingInput({ ...sample(), ...extra }), e => e instanceof BookingInputError && e.code === 'UNSUPPORTED_FIELD');
  const seg = s => ({ ...sample(), segments: [{ ...sample().segments[0], ...s }] });
  assert.throws(() => checkBookingInput(seg({ origin: 'STL', dest: 'STL' })));
  assert.throws(() => checkBookingInput(seg({ date: '2027-02-30' })));
  assert.throws(() => checkBookingInput(seg({ departureLocal: '25:00' })));
  assert.throws(() => checkBookingInput(seg({ name: 'x' })));
  assert.throws(() => checkBookingInput({ ...sample(), recordLocator: 'ab' }));
  assert.equal(checkBookingInput(seg({ flightNumber: '0042', carrier: 'wn' })).segments[0].flightNumber, '42');
});

test('change handling: create, replay, update, out-of-order, cancel', () => {
  const p = setup();
  const up = (input, now = NOW) => upsertBooking(p.bookingsPath, { agencyId: 'travelplex', idKey: ID_KEY, input, now });
  const a = up(sample());
  assert.equal(a.change, 'created'); assert.equal(a.booking.tripId, tripIdFor(ID_KEY, 'travelplex', 'SYNTH-1001'));
  assert.equal(up(sample()).change, 'unchanged');
  const changed = { ...sample(), revision: 2, segments: [sample().segments[0], { ...sample().segments[1], flightNumber: '999' }] };
  const b = up(changed);
  assert.equal(b.change, 'updated'); assert.equal(b.added.length, 1); assert.equal(b.removed.length, 1);
  assert.equal(up({ ...sample(), revision: 1 }).change, 'stale');
  assert.equal(up({ ...changed, segments: [sample().segments[0]] }).change, 'stale'); // same revision, different content
  const c = up({ bookingId: 'SYNTH-1001', status: 'cancelled', revision: 3, source: 'travelport' });
  assert.equal(c.change, 'cancelled'); assert.equal(c.booking.segments.length, 2);
  assert.equal(up({ bookingId: 'NOPE-1', status: 'cancelled' }).change, 'unknown_cancel');
  const other = upsertBooking(p.bookingsPath, { agencyId: 'other-agency', idKey: ID_KEY, input: sample(), now: NOW });
  assert.equal(other.change, 'created'); assert.notEqual(other.booking.tripId, a.booking.tripId);
  assert.equal(readBookings(p.bookingsPath).length, 2);
});

test('cancellation preserves original agency source even when cancellation omits it',()=>{
 const p=setup(),up=input=>upsertBooking(p.bookingsPath,{agencyId:'travelplex',idKey:ID_KEY,input,now:NOW});
 const created=up({...sample(),bookingId:'SOURCE-CANCEL',source:'sabre',revision:1});
 assert.equal(created.change,'created');assert.equal(created.booking.source,'sabre');
 const cancelled=up({bookingId:'SOURCE-CANCEL',status:'cancelled',revision:2});
 assert.equal(cancelled.change,'cancelled');assert.equal(cancelled.booking.source,'sabre');
 assert.equal(cancelled.booking.status,'cancelled');
 assert.deepEqual(cancelled.booking.segments,created.booking.segments);
 assert.equal(readBookings(p.bookingsPath)[0].source,'sabre');
 assert.equal(up({bookingId:'SOURCE-CANCEL',status:'cancelled',revision:2}).change,'unchanged');
 assert.equal(up({bookingId:'SOURCE-CANCEL',status:'cancelled',revision:1}).change,'stale');
});

test('watchlist hand-off is read by the live feed as is', async () => {
  const p = setup();
  upsertBooking(p.bookingsPath, { agencyId: 'travelplex', idKey: ID_KEY, input: sample(), now: NOW });
  upsertBooking(p.bookingsPath, { agencyId: 'travelplex', idKey: ID_KEY, now: NOW,
    input: { ...sample(), bookingId: 'OLD-1', segments: [{ ...sample().segments[0], date: '2026-12-01', arrivalDate: '2026-12-01' }] } });
  const r = writeWatchlist(p.watchlistPath, { bookingsPath: p.bookingsPath, today: NOW });
  assert.equal(r.written, 1);
  assert.equal(statSync(p.watchlistPath).mode & 0o077, 0);
  const text = readFileSync(p.watchlistPath, 'utf8');
  for (const secret of ['ZZTEST', 'crm-contact-0001', 'SYNTH-1001']) assert.ok(!text.includes(secret));
  const watch = await loadWatchlist({ watchlistFile: p.watchlistPath });
  assert.equal(watch.length, 2);
  assert.equal(watch[0].trip.id, tripIdFor(ID_KEY, 'travelplex', 'SYNTH-1001'));
  assert.deepEqual(watch[1].f, sample().segments[1]);
});

async function withServer(p, fn) {
  const env = { PILOT_INTEGRATION_ID_KEY: ID_KEY };
  const server = createBookingApi({ env, paths: p, now: () => NOW });
  await new Promise(ok => server.listen(0, '127.0.0.1', ok));
  const base = `http://127.0.0.1:${server.address().port}`;
  try { await fn(base); } finally { await new Promise(ok => server.close(ok)); }
}

test('booking API: key required, create, read back, idempotent replay, cancel, queued webhooks', async () => {
  const p = setup();
  const k = createApiKey(p.keysPath, { agencyId: 'travelplex', now: NOW });
  addEndpoint(p.hooksPath, { agencyId: 'travelplex', url: 'https://hooks.example.com/travnr', now: NOW });
  await withServer(p, async base => {
    const h = { authorization: `Bearer ${k.key}`, 'content-type': 'application/json' };
    assert.equal((await fetch(base + '/v1/health')).status, 200);
    assert.equal((await fetch(base + '/v1/bookings', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' })).status, 401);
    assert.equal((await fetch(base + '/v1/bookings', { method: 'POST', headers: { ...h, 'content-type': 'text/plain' }, body: '{}' })).status, 415);
    const bad = await fetch(base + '/v1/bookings', { method: 'POST', headers: h, body: JSON.stringify({ ...sample(), email: 'x@y.z' }) });
    assert.equal(bad.status, 400); assert.deepEqual(await bad.json(), { error: 'UNSUPPORTED_FIELD' });
    const post = () => fetch(base + '/v1/bookings', { method: 'POST', headers: { ...h, 'idempotency-key': 'req-0001-abc' }, body: JSON.stringify(sample()) });
    const r1 = await post(); const j1 = await r1.json();
    assert.equal(r1.status, 201); assert.equal(j1.change, 'created'); assert.equal(j1.webhooksQueued, 1); assert.equal(j1.watchlistTrips, 1);
    const r2 = await post(); assert.equal(r2.status, 201); assert.equal(r2.headers.get('idempotent-replay'), 'true');
    const g = await fetch(base + '/v1/bookings/SYNTH-1001', { headers: h });
    assert.equal(g.status, 200); assert.equal((await g.json()).booking.recordLocator, 'ZZTEST');
    assert.equal((await fetch(base + '/v1/bookings/UNKNOWN-9', { headers: h })).status, 404);
    const stale = await fetch(base + '/v1/bookings', { method: 'POST', headers: h, body: JSON.stringify({ ...sample(), revision: 0 }) });
    assert.equal(stale.status, 400);
    const cancel = await fetch(base + '/v1/bookings/SYNTH-1001/cancel', { method: 'POST', headers: h, body: JSON.stringify({ revision: 2 }) });
    assert.equal(cancel.status, 200); assert.equal((await cancel.json()).watching, false);
    assert.deepEqual(JSON.parse(readFileSync(p.watchlistPath, 'utf8')), { trips: [] });
    const q = readPrivateJson(p.queuePath, () => null).deliveries;
    assert.deepEqual(q.map(d => d.event.type), ['booking.created', 'booking.cancelled']);
  });
});

test('booking API: another agency cannot read a booking', async () => {
  const p = setup();
  const a = createApiKey(p.keysPath, { agencyId: 'travelplex', now: NOW });
  const b = createApiKey(p.keysPath, { agencyId: 'other-agency', scopes: ['bookings:read'], now: NOW });
  await withServer(p, async base => {
    await fetch(base + '/v1/bookings', { method: 'POST', headers: { authorization: `Bearer ${a.key}`, 'content-type': 'application/json' }, body: JSON.stringify(sample()) });
    assert.equal((await fetch(base + '/v1/bookings/SYNTH-1001', { headers: { authorization: `Bearer ${b.key}` } })).status, 404);
    const w = await fetch(base + '/v1/bookings', { method: 'POST', headers: { authorization: `Bearer ${b.key}`, 'content-type': 'application/json' }, body: JSON.stringify(sample()) });
    assert.equal(w.status, 403);
  });
});

test('webhooks: shadow holds, send needs approval, signed delivery, retry and give up', async () => {
  const p = setup();
  const e = addEndpoint(p.hooksPath, { agencyId: 'travelplex', url: 'https://hooks.example.com/x', now: NOW });
  const r = upsertBooking(p.bookingsPath, { agencyId: 'travelplex', idKey: ID_KEY, input: sample(), now: NOW });
  const ev = bookingEvent(r, NOW);
  assert.equal(queueEvent(p, ev, NOW), 1);
  assert.equal(queueEvent(p, ev, NOW), 0); // same event never queued twice
  const shadow = await deliverDue(p, { now: () => NOW, fetchImpl: () => { throw Error('must not send'); } });
  assert.equal(shadow.held, 1);
  await assert.rejects(deliverDue(p, { mode: 'send', env: {}, now: () => NOW }), /not authorized/);
  assert.equal(releaseHeld(p, NOW), 1);
  const seen = [];
  const env = { PILOT_WEBHOOK_SEND_AUTHORIZED: 'YES' };
  let status = 500;
  const fetchImpl = async (url, opt) => { seen.push({ url, opt }); return { status }; };
  assert.equal((await deliverDue(p, { mode: 'send', env, fetchImpl, now: () => NOW })).retrying, 1);
  assert.equal((await deliverDue(p, { mode: 'send', env, fetchImpl, now: () => NOW })).due, 0); // waits a minute
  status = 204;
  const later = new Date(NOW.getTime() + 61_000);
  assert.equal((await deliverDue(p, { mode: 'send', env, fetchImpl, now: () => later })).delivered, 1);
  const last = seen.at(-1);
  assert.equal(last.url, 'https://hooks.example.com/x');
  assert.equal(last.opt.redirect, 'manual');
  const secret = JSON.parse(readFileSync(p.hooksPath, 'utf8')).endpoints[0].secret;
  assert.ok(verifySignature(secret, last.opt.body, last.opt.headers['travnr-signature'], Math.floor(later.getTime() / 1000)));
  assert.ok(!verifySignature(secret, last.opt.body + ' ', last.opt.headers['travnr-signature'], Math.floor(later.getTime() / 1000)));
  assert.ok(!verifySignature(secret, last.opt.body, last.opt.headers['travnr-signature'], Math.floor(later.getTime() / 1000) + 3600));
  const payload = JSON.parse(last.opt.body);
  assert.equal(payload.type, 'booking.created'); assert.equal(payload.crm.externalIds.recordLocator, 'ZZTEST');
  // a 400 from the receiver is not retried
  const r2 = upsertBooking(p.bookingsPath, { agencyId: 'travelplex', idKey: ID_KEY, now: NOW, input: { ...sample(), revision: 2, segments: [sample().segments[0]] } });
  queueEvent(p, bookingEvent(r2, NOW), NOW); status = 400;
  assert.equal((await deliverDue(p, { mode: 'send', env, fetchImpl, now: () => later })).failed, 1);
  assert.equal(e.id.startsWith('whe_'), true);
  assert.throws(() => checkEndpointUrl('http://hooks.example.com/x'));
  assert.throws(() => checkEndpointUrl('https://127.0.0.1/x'));
  assert.throws(() => checkEndpointUrl('https://user:pw@hooks.example.com/x'));
  assert.throws(() => checkEndpointUrl('https://localhost/x'));
  assert.ok(signPayload('s', 'b', 1).startsWith('t=1,v1='));
});

test('alert level changes on API bookings become alert events, others are only counted', async () => {
  const p = setup();
  const r = upsertBooking(p.bookingsPath, { agencyId: 'travelplex', idKey: ID_KEY, input: sample(), now: NOW });
  const store = memoryStore();
  const trip = r.booking.tripId;
  await writeJson(store, 'alerts/current.json', { [`${trip}:0`]: { headline: 'Historical research model scores only', reasons: ['Inbound plane late'], actions: ['Check the airline status.'] } });
  await appendJsonl(store, 'alerts/log/2027-01-10.jsonl', [
    { at: NOW.getTime(), id: `${trip}:0:WN1234`, from: 'normal', to: 'act', dot: 0.9 },
    { at: NOW.getTime(), id: `${'f'.repeat(24)}:0:AA1`, from: null, to: 'watch' },
  ]);
  const a = await alertEvents({ store, bookingsPath: p.bookingsPath, cursorPath: p.cursorPath }, { now: NOW });
  assert.equal(a.events.length, 1); assert.equal(a.skipped, 1);
  const ev = a.events[0];
  assert.equal(ev.type, 'alert.level_changed'); assert.equal(ev.data.toLevel, 'act');
  assert.equal(ev.data.researchOnly, true); assert.equal(ev.data.dot, undefined);
  assert.equal(ev.data.booking.recordLocator, 'ZZTEST');
  const crm = crmActivity(ev);
  assert.equal(crm.kind, 'task'); assert.match(crm.subject, /Act now: WN1234 STL-DEN 2027-01-12/);
  assert.match(crm.body, /Research-only/);
  const { writePrivateJson } = await import('../server/integration/private-file.mjs');
  writePrivateJson(p.cursorPath, a.cursor);
  const again = await alertEvents({ store, bookingsPath: p.bookingsPath, cursorPath: p.cursorPath }, { now: NOW });
  assert.equal(again.events.length, 0);
});

test('flight identity: codeshare operating flight, airport time zones, arrival date and schedule version', async () => {
  const base = { carrier: 'AA', flightNumber: '0100', date: '2027-03-14', origin: 'JFK', dest: 'LAX', departureLocal: '09:00', arrivalLocal: '12:15' };
  const full = { ...base, operatingCarrier: 'B6', operatingFlightNumber: '9100', originTimeZone: 'America/New_York',
    destTimeZone: 'America/Los_Angeles', arrivalDate: '2027-03-14', scheduleVersion: 'TP-v3' };
  const b = checkBookingInput({ bookingId: 'CS-1', segments: [full] }).segments[0];
  assert.equal(b.codeshare, true);
  assert.equal(b.departureUtc, '2027-03-14T13:00:00.000Z'); // first day of US daylight time
  assert.equal(b.arrivalUtc, '2027-03-14T19:15:00.000Z');
  assert.equal(b.arrivalDateKnown, true);
  assert.match(b.scheduleHash, /^[0-9a-f]{16}$/);
  // No arrival instant is invented without the agency's arrival date.
  const noDate = checkBookingInput({ bookingId: 'CS-2', segments: [{ ...full, arrivalDate: undefined }] }).segments[0];
  assert.equal(noDate.arrivalUtc, null); assert.equal(noDate.arrivalDateKnown, false);
  // Same marketing and operating flight is not a codeshare.
  assert.equal(checkBookingInput({ bookingId: 'CS-3', segments: [{ ...base, operatingCarrier: 'AA', operatingFlightNumber: '100' }] }).segments[0].codeshare, false);
  const code = f => { try { checkBookingInput({ bookingId: 'X-1', segments: [f] }); return 'ok'; } catch (e) { return e.code; } };
  assert.equal(code({ ...base, operatingCarrier: 'B6' }), 'OPERATING_FLIGHT');
  assert.equal(code({ ...base, originTimeZone: 'Mars/Olympus' }), 'TIME_ZONE');
  assert.equal(code({ ...base, originTimeZone: 'EST' }), 'TIME_ZONE');
  assert.equal(code({ ...base, departureLocal: '02:30', originTimeZone: 'America/New_York' }), 'LOCAL_TIME_DOES_NOT_EXIST');
  assert.equal(code({ ...full, arrivalDate: '2027-03-13' }), 'ARRIVAL_DATE');
  assert.equal(code({ ...full, arrivalLocal: '05:00' }), 'ARRIVAL_BEFORE_DEPARTURE');
  assert.equal(code({ ...full, scheduleVersion: 'bad version!' }), 'SCHEDULE_VERSION');
  // The live feed watches the operating flight; a schedule version change alone is an update.
  const p = setup();
  const up = input => upsertBooking(p.bookingsPath, { agencyId: 'travelplex', idKey: ID_KEY, input, now: NOW });
  assert.equal(up({ bookingId: 'CS-1', source: 'sabre', segments: [full] }).change, 'created');
  assert.equal(up({ bookingId: 'CS-1', source: 'sabre', segments: [full] }).change, 'unchanged');
  assert.equal(up({ bookingId: 'CS-1', source: 'sabre', segments: [{ ...full, scheduleVersion: 'TP-v4' }] }).change, 'updated');
  writeWatchlist(p.watchlistPath, { bookingsPath: p.bookingsPath, today: NOW });
  const watch = await loadWatchlist({ watchlistFile: p.watchlistPath });
  assert.deepEqual(watch[0].f, { carrier: 'B6', flightNumber: '9100', date: '2027-03-14', origin: 'JFK', dest: 'LAX', departureLocal: '09:00', arrivalLocal: '12:15' });
  assert.equal(readBookings(p.bookingsPath)[0].segments[0].scheduleVersion, 'TP-v4');
});


test('agency leg chronology uses UTC only when fully known and versions sequence changes',()=>{
 const p=setup(),up=input=>upsertBooking(p.bookingsPath,{agencyId:'travelplex',idKey:ID_KEY,input,now:NOW});
 const east={carrier:'AA',flightNumber:'101',date:'2027-01-12',origin:'JFK',dest:'BOS',
   departureLocal:'08:00',arrivalLocal:'10:00',originTimeZone:'America/New_York',
   destTimeZone:'America/New_York',arrivalDate:'2027-01-12'};
 const west={carrier:'UA',flightNumber:'202',date:'2027-01-12',origin:'LAX',dest:'SFO',
   departureLocal:'07:00',arrivalLocal:'08:30',originTimeZone:'America/Los_Angeles',
   destTimeZone:'America/Los_Angeles',arrivalDate:'2027-01-12'};
 const input=(bookingId,segments,revision=1)=>({bookingId,revision,segments});
 const known=checkBookingInput(input('ORDER-UTC',[west,east]));
 assert.deepEqual(known.segments.map(s=>[s.flightNumber,s.departureUtc]),
   [['101','2027-01-12T13:00:00.000Z'],['202','2027-01-12T15:00:00.000Z']]);
 assert.equal(up(input('ORDER-UTC',[west,east])).change,'created');
 assert.equal(up(input('ORDER-UTC',[east,west],2)).change,'unchanged');
 assert.equal(readBookings(p.bookingsPath)[0].revision,2);
 writeWatchlist(p.watchlistPath,{bookingsPath:p.bookingsPath,today:NOW});
 assert.deepEqual(readPrivateJson(p.watchlistPath,()=>null).trips[0].flights.map(s=>s.flightNumber),['101','202']);
 const unknown={...west,originTimeZone:undefined};
 const partial=checkBookingInput(input('ORDER-PARTIAL',[unknown,east]));
 assert.equal(partial.segments[0].departureUtc,null);
 assert.deepEqual(partial.segments.map(s=>s.flightNumber),['202','101']);
 assert.equal(up(input('ORDER-PARTIAL',[unknown,east])).change,'created');
 const stale=up(input('ORDER-PARTIAL',[east,unknown]));
 assert.equal(stale.change,'stale');assert.equal(stale.booking.revision,1);
 const updated=up(input('ORDER-PARTIAL',[east,unknown],2));
 assert.equal(updated.change,'updated');assert.deepEqual(updated.added,[]);
 assert.deepEqual(updated.removed,[]);
 assert.equal(bookingEvent(updated,NOW)?.type,'booking.updated');
 assert.equal(readBookings(p.bookingsPath).find(b=>b.bookingId==='ORDER-PARTIAL').segments[0].flightNumber,'101');
 writeWatchlist(p.watchlistPath,{bookingsPath:p.bookingsPath,today:NOW});
 const trip=readPrivateJson(p.watchlistPath,()=>null).trips.find(t=>t.id===updated.booking.tripId);
 assert.deepEqual(trip.flights.map(s=>s.flightNumber),['101','202']);
 assert.equal(up(input('ORDER-PARTIAL',[east,unknown],2)).change,'unchanged');
});

test('higher unchanged booking revision advances ordering watermark without duplicate event', () => {
  const p = setup();
  const up = input => upsertBooking(p.bookingsPath, { agencyId: 'travelplex', idKey: ID_KEY, input, now: NOW });
  assert.equal(up(sample()).change, 'created');
  const same = up({ ...sample(), revision: 5 });
  assert.equal(same.change, 'unchanged'); assert.equal(same.booking.revision, 5);
  assert.equal(bookingEvent(same, NOW), null);
  assert.equal(readBookings(p.bookingsPath)[0].revision, 5);
  assert.equal(up({ ...sample(), revision: 4, segments: [sample().segments[0]] }).change, 'stale');
  assert.equal(up({ bookingId: 'SYNTH-1001', source: 'travelport', status: 'cancelled', revision: 4 }).change, 'stale');
  assert.equal(up({ ...sample(), revision: 6, segments: [sample().segments[0]] }).change, 'updated');
});
test('booking API idempotency key binds exact route and request bytes', async () => {
  const p = setup(), k = createApiKey(p.keysPath, { agencyId: 'travelplex', now: NOW });
  await withServer(p, async base => {
    const h = { authorization: 'Bearer '+k.key, 'content-type': 'application/json', 'idempotency-key': 'req-bound-0001' };
    const call = (route, body) => fetch(base+route,{method:'POST',headers:h,body:JSON.stringify(body)});
    assert.equal((await call('/v1/bookings',sample())).status,201);
    const changed = await call('/v1/bookings',{...sample(), revision:2});
    assert.equal(changed.status,409);assert.deepEqual(await changed.json(),{error:'IDEMPOTENCY_CONFLICT'});
    const cancel = await call('/v1/bookings/SYNTH-1001/cancel',{revision:2});
    assert.equal(cancel.status,409);assert.deepEqual(await cancel.json(),{error:'IDEMPOTENCY_CONFLICT'});
    assert.equal(readBookings(p.bookingsPath)[0].status,'confirmed');
    assert.equal((await call('/v1/bookings',sample())).headers.get('idempotent-replay'),'true');
    const malformed=await fetch(base+'/v1/bookings/%ZZ',{headers:h});
    assert.equal(malformed.status,400);assert.deepEqual(await malformed.json(),{error:'BOOKING_ID'});
  });
});


test('agency idempotent response survives server restart, conflict remains refused',async()=>{
 const p=setup(),k=createApiKey(p.keysPath,{agencyId:'travelplex',now:NOW});
 addEndpoint(p.hooksPath,{agencyId:'travelplex',url:'https://hooks.example.com/travnr',now:NOW});
 const h={authorization:'Bearer '+k.key,'content-type':'application/json','idempotency-key':'restart-0001'};
 const post=(base,input)=>fetch(base+'/v1/bookings',{method:'POST',headers:h,body:JSON.stringify(input)});
 let first;
 await withServer(p,async base=>{const r=await post(base,sample());assert.equal(r.status,201);first=await r.json()});
 await withServer(p,async base=>{
  const r=await post(base,sample());assert.equal(r.status,201);assert.equal(r.headers.get('idempotent-replay'),'true');assert.deepEqual(await r.json(),first);
  assert.equal((await post(base,{...sample(),revision:2})).status,409);
 });
 assert.equal(readBookings(p.bookingsPath)[0].revision,1);
 assert.equal(readPrivateJson(p.queuePath,()=>null).deliveries.length,1);
 assert.ok(!readFileSync(p.bookingsPath,'utf8').includes('restart-0001'));
});
test('atomic booking receipt survives failed watchlist write and retry recovers without duplicate event',async()=>{
 const p=setup(),k=createApiKey(p.keysPath,{agencyId:'travelplex',now:NOW});
 addEndpoint(p.hooksPath,{agencyId:'travelplex',url:'https://hooks.example.com/travnr',now:NOW});
 // A directory at the target path makes atomic replacement fail after queueing.
 const {mkdirSync,rmdirSync}=await import('node:fs');mkdirSync(p.watchlistPath);
 const h={authorization:'Bearer '+k.key,'content-type':'application/json','idempotency-key':'recover-0001'};
 const post=base=>fetch(base+'/v1/bookings',{method:'POST',headers:h,body:JSON.stringify(sample())});
 await withServer(p,async base=>assert.equal((await post(base)).status,500));
 const saved=readPrivateJson(p.bookingsPath,()=>null);assert.equal(saved.bookings[0].revision,1);
 assert.equal(saved.requestReceipts.length,1);assert.equal(saved.requestReceipts[0].response,null);
 assert.equal(readPrivateJson(p.queuePath,()=>null).deliveries.length,1);
 rmdirSync(p.watchlistPath);
 await withServer(p,async base=>{const r=await post(base);assert.equal(r.status,201);assert.equal(r.headers.get('idempotent-replay'),'true');assert.equal((await r.json()).watchlistTrips,1)});
 assert.equal(readPrivateJson(p.queuePath,()=>null).deliveries.length,1);
 assert.equal(readPrivateJson(p.bookingsPath,()=>null).requestReceipts[0].response.status,201);
});


test('operator drain recovers pending receipt without client retry and returns only aggregate counts',async()=>{
 const p=setup(),k=createApiKey(p.keysPath,{agencyId:'travelplex',now:NOW});
 addEndpoint(p.hooksPath,{agencyId:'travelplex',url:'https://hooks.example.com/travnr',now:NOW});
 const {mkdirSync,rmdirSync}=await import('node:fs');mkdirSync(p.watchlistPath);
 const h={authorization:'Bearer '+k.key,'content-type':'application/json','idempotency-key':'drain-0001'};
 const post=base=>fetch(base+'/v1/bookings',{method:'POST',headers:h,body:JSON.stringify(sample())});
 await withServer(p,async base=>assert.equal((await post(base)).status,500));
 assert.throws(()=>recoverPendingBookingRequests(p,{now:()=>NOW}));
 rmdirSync(p.watchlistPath);
 assert.deepEqual(recoverPendingBookingRequests(p,{now:()=>NOW}),{pendingBefore:1,recovered:1,pendingAfter:0,networkCalls:0});
 assert.deepEqual(recoverPendingBookingRequests(p,{now:()=>NOW}),{pendingBefore:0,recovered:0,pendingAfter:0,networkCalls:0});
 assert.equal(readPrivateJson(p.queuePath,()=>null).deliveries.length,1);
 await withServer(p,async base=>{const r=await post(base);assert.equal(r.status,201);assert.equal(r.headers.get('idempotent-replay'),'true')});
});
test('new request cannot overtake broken pending effects; after repair drains before next revision',async()=>{
 const p=setup(),k=createApiKey(p.keysPath,{agencyId:'travelplex',now:NOW});
 addEndpoint(p.hooksPath,{agencyId:'travelplex',url:'https://hooks.example.com/travnr',now:NOW});
 const {mkdirSync,rmdirSync}=await import('node:fs');mkdirSync(p.watchlistPath);
 const post=(base,key,input)=>fetch(base+'/v1/bookings',{method:'POST',headers:{authorization:'Bearer '+k.key,'content-type':'application/json','idempotency-key':key},body:JSON.stringify(input)});
 const revised={...sample(),revision:2,segments:[sample().segments[0]]};
 await withServer(p,async base=>{
  assert.equal((await post(base,'prior-0001',sample())).status,500);
  const blocked=await post(base,'later-0002',revised);assert.equal(blocked.status,503);assert.deepEqual(await blocked.json(),{error:'PENDING_EFFECTS_HOLD'});
  assert.equal(readBookings(p.bookingsPath)[0].revision,1);
  rmdirSync(p.watchlistPath);
  assert.equal((await post(base,'later-0002',revised)).status,200);
 });
 assert.equal(readBookings(p.bookingsPath)[0].revision,2);
 const store=readPrivateJson(p.bookingsPath,()=>null);
 assert.equal(store.requestReceipts.length,2);assert.ok(store.requestReceipts.every(r=>r.response!==null));
 assert.deepEqual(readPrivateJson(p.queuePath,()=>null).deliveries.map(q=>q.event.type),['booking.created','booking.updated']);
});


test('oversized booking body refuses before mutation with explicit 413',async()=>{
 const p=setup(),k=createApiKey(p.keysPath,{agencyId:'travelplex',now:NOW});
 await withServer(p,async base=>{
  const r=await fetch(base+'/v1/bookings',{method:'POST',headers:{authorization:'Bearer '+k.key,'content-type':'application/json'},body:'x'.repeat(65537)});
  assert.equal(r.status,413);assert.deepEqual(await r.json(),{error:'TOO_LARGE'});
 });
 assert.equal(readBookings(p.bookingsPath).length,0);
});
test('revoked key during streaming body cannot commit booking or replay',async()=>{
 const {request}=await import('node:http');
 const p=setup(),k=createApiKey(p.keysPath,{agencyId:'travelplex',now:NOW});
 const server=createBookingApi({env:{PILOT_INTEGRATION_ID_KEY:ID_KEY},paths:p,now:()=>NOW});
 let received;
 const headersSeen=new Promise(ok=>{received=ok});
 // The API begins authentication and awaits the remaining body before this
 // listener runs; no sleeps or timing race are needed.
 server.on('request',()=>received());
 await new Promise(ok=>server.listen(0,'127.0.0.1',ok));
 try{
  const body=JSON.stringify(sample());
  const result=new Promise((ok,fail)=>{
   const req=request({hostname:'127.0.0.1',port:server.address().port,path:'/v1/bookings',method:'POST',headers:{
    authorization:'Bearer '+k.key,'content-type':'application/json','content-length':Buffer.byteLength(body),'idempotency-key':'revoke-stream-1'}},res=>{
    const chunks=[];res.on('data',v=>chunks.push(v));res.on('end',()=>ok({status:res.statusCode,body:JSON.parse(Buffer.concat(chunks))}));
   });req.on('error',fail);req.write(body.slice(0,1));
   headersSeen.then(()=>{revokeApiKey(p.keysPath,k.id,NOW);req.end(body.slice(1));},fail);
  });
  assert.deepEqual(await result,{status:401,body:{error:'UNAUTHORIZED'}});
  assert.equal(readBookings(p.bookingsPath).length,0);
 }finally{await new Promise(ok=>server.close(ok))}
});


test('booking projection reports capacity hold, outside-window and stale removal without claiming feed ingestion',async()=>{
 const p=setup(),k=createApiKey(p.keysPath,{agencyId:'travelplex',now:NOW});
 const up=input=>upsertBooking(p.bookingsPath,{agencyId:'travelplex',idKey:ID_KEY,input,now:NOW});
 // Seed exactly 200 earlier-date trips. Use a single validated snapshot write
 // to avoid hundreds of filesystem round trips in this synthetic test.
 const template=up({...sample(),bookingId:'CAP-SEED',segments:[{...sample().segments[0],date:'2027-01-09',arrivalDate:'2027-01-09'}]}).booking;
 const bookings=Array.from({length:200},(_,i)=>{
  const bookingId='CAP-'+i;
  return {...template,bookingId,tripId:tripIdFor(ID_KEY,'travelplex',bookingId)};
 });
 const store=readPrivateJson(p.bookingsPath,()=>null);
 writePrivateJson(p.bookingsPath,{...store,bookings});
 await withServer(p,async base=>{
  const h={authorization:'Bearer '+k.key,'content-type':'application/json'};
  const post=input=>fetch(base+'/v1/bookings',{method:'POST',headers:h,body:JSON.stringify(input)});
  const held=await post({...sample(),bookingId:'CAP-LATE',segments:[{...sample().segments[0],date:'2027-01-20',arrivalDate:'2027-01-20'}]});
  assert.equal(held.status,201);const v=await held.json();assert.equal(v.watching,false);assert.equal(v.monitoring.status,'CAPACITY_HOLD');
  assert.equal(v.monitoring.feedIngestionVerified,false);
  const current=await fetch(base+'/v1/bookings/CAP-LATE',{headers:h});
  assert.equal((await current.json()).monitoring.status,'CAPACITY_HOLD');
  const old=await post({...sample(),bookingId:'OLD-2',segments:[{...sample().segments[0],date:'2026-12-01',arrivalDate:'2026-12-01'}]});
  assert.equal((await old.json()).monitoring.status,'OUTSIDE_WINDOW');
 });
 const b=readBookings(p.bookingsPath).find(v=>v.bookingId==='CAP-0');
 assert.equal(bookingMonitoring(b,{...p,today:NOW}).status,'PROJECTED');
 up({bookingId:b.bookingId,status:'cancelled',revision:2});
 assert.equal(bookingMonitoring(readBookings(p.bookingsPath).find(v=>v.bookingId===b.bookingId),{...p,today:NOW}).status,'REMOVAL_PENDING');
});
test('opt-in agency advisor bridge binds projected operating itinerary, refuses stale or cancelled trip',()=>{
 const p=setup(),up=input=>upsertBooking(p.bookingsPath,{agencyId:'travelplex',idKey:ID_KEY,input,now:NOW});
 const x=sample();x.segments[0]={...x.segments[0],operatingCarrier:'UA',operatingFlightNumber:'456'};
 const b=up(x).booking,id=b.tripId;
 const options={operatorTrips:[],agencyBookingsPath:p.bookingsPath,agencyWatchlistPath:p.watchlistPath,now:()=>NOW};
 assert.equal(resolveAdvisorTrip(id,{operatorTrips:[]}),null);
 assert.equal(resolveAdvisorTrip(id,options),null);
 assert.throws(()=>resolveAdvisorTrip(id,{...options,agencyWatchlistPath:null}),/Both private agency paths/);
 writeWatchlist(p.watchlistPath,{...p,today:NOW});
 const trip=resolveAdvisorTrip(id,options);
 assert.equal(trip.flights[0].carrier,'UA');assert.equal(trip.flights[0].flightNumber,'456');
 const watch=readPrivateJson(p.watchlistPath,()=>null).trips[0];
 assert.deepEqual(trip,watch);assert.ok(!JSON.stringify(trip).includes(x.recordLocator));
 const alert={id:'synthetic-alert',tripId:id,flightIndex:0,scoredAt:NOW.getTime(),rulesCheck:{tripId:id,check:{affectedFlight:0},scheduleBinding:advisorScheduleBinding(watch,0)}};
 assert.equal(matchesAdvisorSchedule(alert,trip),true);
 const context=advisorReviewContext(alert,trip);
 assert.equal(context.ticketMembershipVerified,false);assert.equal(context.scheduleSourceVerified,false);assert.equal(context.bookingActionAuthorized,false);
 assert.throws(()=>resolveAdvisorTrip(id,{...options,operatorTrips:[trip]}),/Ambiguous/);
 up({...x,revision:2,segments:[{...x.segments[0],flightNumber:'222',operatingFlightNumber:'789'}]});
 assert.equal(resolveAdvisorTrip(id,options),null);
 writeWatchlist(p.watchlistPath,{...p,today:NOW});
 assert.equal(matchesAdvisorSchedule(alert,resolveAdvisorTrip(id,options)),false);
 up({bookingId:x.bookingId,status:'cancelled',revision:3});
 assert.equal(resolveAdvisorTrip(id,options),null);
});

test('unkeyed booking mutation records pending effects and recovers before later requests',async()=>{
 const p=setup(),k=createApiKey(p.keysPath,{agencyId:'travelplex',now:NOW});
 addEndpoint(p.hooksPath,{agencyId:'travelplex',url:'https://hooks.example.com/travnr',now:NOW});
 const {mkdirSync,rmdirSync}=await import('node:fs');mkdirSync(p.watchlistPath);
 const post=(base,input)=>fetch(base+'/v1/bookings',{method:'POST',headers:{authorization:'Bearer '+k.key,'content-type':'application/json'},body:JSON.stringify(input)});
 await withServer(p,async base=>{
  assert.equal((await post(base,sample())).status,500);
  const saved=readPrivateJson(p.bookingsPath,()=>null);assert.equal(saved.requestReceipts.length,1);assert.equal(saved.requestReceipts[0].response,null);
  const revised={...sample(),revision:2,segments:[sample().segments[0]]};
  assert.equal((await post(base,revised)).status,503);assert.equal(readBookings(p.bookingsPath)[0].revision,1);
  rmdirSync(p.watchlistPath);
  const r=await post(base,revised);assert.equal(r.status,200);assert.equal(r.headers.get('idempotent-replay'),null);
 });
 const saved=readPrivateJson(p.bookingsPath,()=>null);assert.equal(saved.requestReceipts.length,2);assert.ok(saved.requestReceipts.every(r=>r.response));
 assert.deepEqual(readPrivateJson(p.queuePath,()=>null).deliveries.map(q=>q.event.type),['booking.created','booking.updated']);
});


test('booking receipt capacity reports only aggregate pending and remaining counts', async()=>{
 const p=setup(),k=createApiKey(p.keysPath,{agencyId:'travelplex',now:NOW});
 assert.deepEqual(bookingReceiptCapacity(p.bookingsPath),{limit:128,used:0,pending:0,completed:0,remaining:128,atCapacity:false});
 const {mkdirSync,rmdirSync}=await import('node:fs');mkdirSync(p.watchlistPath);
 await withServer(p,async base=>{
  const r=await fetch(base+'/v1/bookings',{method:'POST',headers:{authorization:'Bearer '+k.key,'content-type':'application/json'},body:JSON.stringify(sample())});
  assert.equal(r.status,500);
 });
 assert.deepEqual(bookingReceiptCapacity(p.bookingsPath),{limit:128,used:1,pending:1,completed:0,remaining:127,atCapacity:false});
 rmdirSync(p.watchlistPath);recoverPendingBookingRequests(p,{now:()=>NOW});
 assert.deepEqual(bookingReceiptCapacity(p.bookingsPath),{limit:128,used:1,pending:0,completed:1,remaining:127,atCapacity:false});
});

test('agency intake refuses ambiguous fall-back departure or arrival clocks', () => {
  const base = {carrier:'AA',flightNumber:'100',date:'2027-11-07',origin:'JFK',dest:'LAX',
    departureLocal:'01:30',arrivalLocal:'09:00',originTimeZone:'America/New_York',
    destTimeZone:'America/Los_Angeles',arrivalDate:'2027-11-07'};
  const check = segment => checkBookingInput({bookingId:'DST-FOLD',segments:[segment]}).segments[0];
  assert.throws(() => check(base), {code:'LOCAL_TIME_AMBIGUOUS'});
  const arrival = {...base, date:'2027-11-06',departureLocal:'22:00',arrivalLocal:'01:30'};
  assert.throws(() => check(arrival), {code:'LOCAL_TIME_AMBIGUOUS'});
  assert.equal(check({...base,departureLocal:'00:30'}).departureUtc,'2027-11-07T04:30:00.000Z');
  assert.equal(check({...base,departureLocal:'02:30'}).departureUtc,'2027-11-07T07:30:00.000Z');
});
test('operator status distinguishes confirmed booking from projected watchlist',()=>{
 const p=setup();upsertBooking(p.bookingsPath,{agencyId:'travelplex',idKey:ID_KEY,input:sample(),now:NOW});
 const run=()=>JSON.parse(execFileSync(process.execPath,['scripts/agency-integration.mjs','status'],{env:{...process.env,PILOT_INTEGRATION_DIR:p.keysPath.replace(/\/api-keys\.json$/,'')},encoding:'utf8'}));
 assert.equal(run().confirmedBookings,1);assert.equal(run().watching,0);
 writeWatchlist(p.watchlistPath,{bookingsPath:p.bookingsPath,today:NOW});
 assert.equal(run().watching,1);
});

test('receipt capacity holds new requests without losing completed keyed replay', async()=>{
 const p=setup(),k=createApiKey(p.keysPath,{agencyId:'travelplex',now:NOW});
 const headers={authorization:'Bearer '+k.key,'content-type':'application/json','idempotency-key':'capacity-replay-1'};
 const post=(base,input,h=headers)=>fetch(base+'/v1/bookings',{method:'POST',headers:h,body:JSON.stringify(input)});
 await withServer(p,async base=>{
  const initial=await post(base,sample());
  assert.equal(initial.status,201);const body=await initial.json();
  const data=readPrivateJson(p.bookingsPath,()=>null),receipt=data.requestReceipts[0];
  assert.ok(receipt.response);
  const fillers=Array.from({length:127},(_,i)=>({...receipt,key:(i+1).toString(16).padStart(64,'0')}));
  assert.equal(new Set([receipt.key,...fillers.map(r=>r.key)]).size,128);
  writePrivateJson(p.bookingsPath,{...data,requestReceipts:[receipt,...fillers]});
  assert.deepEqual(bookingReceiptCapacity(p.bookingsPath),{limit:128,used:128,pending:0,completed:128,remaining:0,atCapacity:true});
  const replay=await post(base,sample());assert.equal(replay.status,201);
  assert.equal(replay.headers.get('idempotent-replay'),'true');assert.deepEqual(await replay.json(),body);
  const next=await post(base,{...sample(),revision:2,segments:[sample().segments[0]]},{...headers,'idempotency-key':'capacity-new-2'});
  assert.equal(next.status,503);assert.deepEqual(await next.json(),{error:'RECEIPT_CAPACITY_HOLD'});
  assert.equal(readBookings(p.bookingsPath)[0].revision,1);
  assert.equal(readPrivateJson(p.bookingsPath,()=>null).requestReceipts.length,128);
 });
});
