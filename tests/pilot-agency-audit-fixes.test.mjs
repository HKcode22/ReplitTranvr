// Fixes from the January 1 audit of the agency integration. All data is made up.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { upsertBooking, bookingReceiptCapacity, commitBookingRequest, completeBookingRequest } from '../server/integration/bookings.mjs';
import { createApiKey } from '../server/integration/api-keys.mjs';
import { readPrivateJson, writePrivateJson } from '../server/integration/private-file.mjs';
import { createBookingApi, integrationPaths } from '../server/integration/booking-api.mjs';
import { alertEvents, addEndpoint, queueEvent, bookingEvent, deliverDue, isPrivateAddress } from '../server/integration/webhooks.mjs';
import { writeJson, appendJsonl } from '../server/live/store.mjs';

const ID_KEY = 'k'.repeat(40), NOW = new Date('2027-01-10T12:00:00Z');
const setup = t => { const dir = mkdtempSync(join(tmpdir(), 'audit-')); t.after(() => rmSync(dir, { recursive: true, force: true })); return integrationPaths({ PILOT_INTEGRATION_DIR: dir }); };
const leg = { carrier: 'WN', flightNumber: '1234', date: '2027-01-12', origin: 'STL', dest: 'DEN', departureLocal: '09:00', arrivalLocal: '10:30' };
const body = { bookingId: 'B-1', recordLocator: 'ZZTEST', segments: [leg] };
const memory = () => { const m = new Map(); return { read: async k => m.get(k) ?? null, write: async (k, v) => { m.set(k, v); }, append: async (k, v) => { m.set(k, (m.get(k) ?? '') + v); }, list: async () => [...m.keys()] }; };

test('a full receipt store still accepts writes while it holds unreplayable receipts', async t => {
  const p = setup(t), k = createApiKey(p.keysPath, { agencyId: 'travelplex', now: NOW });
  const server = createBookingApi({ env: { PILOT_INTEGRATION_ID_KEY: ID_KEY }, paths: p, now: () => NOW });
  await new Promise(r => server.listen(0, '127.0.0.1', r)); t.after(() => server.close());
  const post = (input, extra = {}) => fetch(`http://127.0.0.1:${server.address().port}/v1/bookings`, { method: 'POST',
    headers: { authorization: 'Bearer ' + k.key, 'content-type': 'application/json', ...extra }, body: JSON.stringify(input) });
  assert.equal((await post(body)).status, 201);
  const data = readPrivateJson(p.bookingsPath, () => null), first = data.requestReceipts[0];
  assert.equal(first.anonymous, true);
  writePrivateJson(p.bookingsPath, { ...data, requestReceipts: [first, ...Array.from({ length: 127 }, (_, i) => ({ ...first, key: (i + 1).toString(16).padStart(64, '0') }))] });
  assert.equal((await post({ ...body, bookingId: 'B-2' })).status, 201);
  assert.equal((await post({ ...body, bookingId: 'K-1' }, { 'idempotency-key': 'keyed-write-1' })).status, 201);
  assert.equal(bookingReceiptCapacity(p.bookingsPath).used, 128);
  assert.equal((await post({ ...body, bookingId: 'K-1' }, { 'idempotency-key': 'keyed-write-1' })).headers.get('idempotent-replay'), 'true');
});

async function alerts(t, bookingChange, rowKey) {
  const p = setup(t), store = memory();
  const r = upsertBooking(p.bookingsPath, { agencyId: 'travelplex', idKey: ID_KEY, input: body, now: NOW });
  if (bookingChange) upsertBooking(p.bookingsPath, { agencyId: 'travelplex', idKey: ID_KEY, input: bookingChange, now: NOW });
  await writeJson(store, 'alerts/current.json', {});
  await appendJsonl(store, 'alerts/log/2027-01-10.jsonl', [{ at: NOW.getTime(), id: `${r.booking.tripId}:0:${rowKey}`, from: 'normal', to: 'act' }]);
  return alertEvents({ store, bookingsPath: p.bookingsPath, cursorPath: p.cursorPath }, { now: NOW });
}
test('an alert for the booked flight is sent, even if the feed names the operating airline', async t => {
  assert.equal((await alerts(t, null, 'WN1234|STL|2027-01-12')).events.length, 1);
  assert.equal((await alerts(t, null, 'OO1234|STL|2027-01-12')).events.length, 1);
});
test('no alert is sent for a cancelled booking', async t => {
  const a = await alerts(t, { bookingId: 'B-1', status: 'cancelled' }, 'WN1234|STL|2027-01-12');
  assert.equal(a.events.length, 0); assert.equal(a.skipped, 1);
});
test('an old alert is not attached to a replacement flight', async t => {
  const a = await alerts(t, { ...body, segments: [{ ...leg, flightNumber: '999' }] }, 'WN1234|STL|2027-01-12');
  assert.equal(a.events.length, 0); assert.equal(a.skipped, 1);
});

const hooks = t => { const p = setup(t); addEndpoint(p.hooksPath, { agencyId: 'travelplex', url: 'https://hooks.example.com/travnr', now: NOW });
  queueEvent(p, bookingEvent(upsertBooking(p.bookingsPath, { agencyId: 'travelplex', idKey: ID_KEY, input: body, now: NOW }), NOW), NOW); return p; };
const authorized = { PILOT_WEBHOOK_SEND_AUTHORIZED: 'YES' };

test('a webhook name that points inside the network is not called', async t => {
  let calls = 0;
  const counts = await deliverDue(hooks(t), { mode: 'send', env: authorized, now: () => NOW,
    fetchImpl: async () => { calls++; return { status: 200 }; }, lookup: async () => [{ address: '10.1.2.3' }] });
  assert.equal(calls, 0); assert.equal(counts.delivered, 0);
  for (const a of ['127.0.0.1', '169.254.169.254', '::1', '::ffff:192.168.1.1', 'fd00::1']) assert.equal(isPrivateAddress(a), true, a);
  assert.equal(isPrivateAddress('93.184.216.34'), false);
});

test('two delivery runs cannot work one queue at the same time', async t => {
  const p = hooks(t); let release, calls = 0;
  const first = deliverDue(p, { mode: 'send', env: authorized, now: () => NOW, fetchImpl: () => { calls++; return new Promise(r => { release = r; }); } });
  await assert.rejects(() => deliverDue(p, { mode: 'send', env: authorized, now: () => NOW }), /already running/);
  while (!release) await new Promise(r => setImmediate(r));
  release({ status: 200 }); assert.equal((await first).delivered, 1); assert.equal(calls, 1);
});

test('repeated wrong keys are refused before the slow key check', async t => {
  const p = setup(t), server = createBookingApi({ env: { PILOT_INTEGRATION_ID_KEY: ID_KEY }, paths: p, now: () => NOW });
  await new Promise(r => server.listen(0, '127.0.0.1', r)); t.after(() => server.close());
  const guess = () => fetch(`http://127.0.0.1:${server.address().port}/v1/bookings/B-1`, { headers: { authorization: 'Bearer tvk_000000000000_' + 'x'.repeat(43) } });
  for (let i = 0; i < 20; i++) assert.equal((await guess()).status, 401);
  assert.equal((await guess()).status, 429);
});

test('a retry receipt past its window makes room, a recent one does not', async t => {
  const p = setup(t), digest = i => i.toString(16).padStart(64, '0');
  const write = (key, now, id) => commitBookingRequest(p.bookingsPath, { agencyId: 'travelplex', idKey: ID_KEY, input: { ...body, bookingId: id }, now }, { key, fingerprint: digest(9) });
  write(digest(1), NOW, 'B-1');
  completeBookingRequest(p.bookingsPath, { key: digest(1), fingerprint: digest(9), agencyId: 'travelplex', response: { status: 201, body: {} } });
  const data = readPrivateJson(p.bookingsPath, () => null), first = data.requestReceipts[0];
  writePrivateJson(p.bookingsPath, { ...data, requestReceipts: Array.from({ length: 128 }, (_, i) => ({ ...first, key: digest(i + 100) })) });
  assert.throws(() => write(digest(2), new Date(NOW.getTime() + 3_600_000), 'B-2'), /BOOKING_RECEIPT_CAPACITY/);
  write(digest(3), new Date(NOW.getTime() + 73 * 3_600_000), 'B-3');
  assert.equal(bookingReceiptCapacity(p.bookingsPath).used, 128);
});
