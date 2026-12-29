#!/usr/bin/env node
// Operator commands for the agency integration (API keys, booking API, webhooks).
// Everything is stored in pilot-private/integration (git-ignored, owner-only).
//
//   node scripts/agency-integration.mjs key:create <agencyId> [label]   prints the key once
//   node scripts/agency-integration.mjs key:list
//   node scripts/agency-integration.mjs key:revoke <keyId>
//   node scripts/agency-integration.mjs webhook:add <agencyId> <https url> [event,event]   prints the signing secret once
//   node scripts/agency-integration.mjs webhook:list
//   node scripts/agency-integration.mjs webhook:disable <endpointId>
//   node scripts/agency-integration.mjs serve                 booking API on 127.0.0.1:8803
//   node scripts/agency-integration.mjs watchlist             rewrite the live feed watchlist
//   node scripts/agency-integration.mjs webhooks:run [--send] read new alert changes, work the queue once
//   node scripts/agency-integration.mjs webhooks:release      put held deliveries back on the queue
//   node scripts/agency-integration.mjs status
import { createApiKey, listApiKeys, revokeApiKey } from '../server/integration/api-keys.mjs';
import { addEndpoint, listEndpoints, disableEndpoint, alertEvents, queueEvent, deliverDue, releaseHeld, EVENT_TYPES } from '../server/integration/webhooks.mjs';
import { createBookingApi, integrationPaths, recoverPendingBookingRequests } from '../server/integration/booking-api.mjs';
import { readBookings, writeWatchlist, bookingReceiptCapacity, bookingMonitoring } from '../server/integration/bookings.mjs';
import { writePrivateJson, readPrivateJson } from '../server/integration/private-file.mjs';
import { fsStore } from '../server/live/store.mjs';

const [cmd, ...args] = process.argv.slice(2);
const paths = integrationPaths();
const out = v => console.log(typeof v === 'string' ? v : JSON.stringify(v, null, 2));

async function main() {
  switch (cmd) {
    case 'key:create': {
      if (!args[0]) throw Error('Usage: key:create <agencyId> [label]');
      const k = createApiKey(paths.keysPath, { agencyId: args[0], label: args.slice(1).join(' ') });
      out(`API key for ${k.agencyId} (id ${k.id}). Shown once; give it to the agency over a private channel:\n${k.key}`);
      return;
    }
    case 'key:list': return out(listApiKeys(paths.keysPath));
    case 'key:revoke': return out(revokeApiKey(paths.keysPath, args[0]) ? 'Revoked.' : 'No key with that id.');
    case 'webhook:add': {
      if (!args[0] || !args[1]) throw Error('Usage: webhook:add <agencyId> <https url> [event,event]');
      const e = addEndpoint(paths.hooksPath, { agencyId: args[0], url: args[1], events: args[2] ? args[2].split(',') : EVENT_TYPES });
      out(`Endpoint ${e.id} for ${e.agencyId}: ${e.url}\nEvents: ${e.events.join(', ')}\nSigning secret (shown once; the agency checks the Travnr-Signature header with it):\n${e.secret}`);
      return;
    }
    case 'webhook:list': return out(listEndpoints(paths.hooksPath));
    case 'webhook:disable': return out(disableEndpoint(paths.hooksPath, args[0]) ? 'Disabled.' : 'No endpoint with that id.');
    case 'serve': {
      const host = process.env.BOOKING_API_HOST || '127.0.0.1', port = Number(process.env.BOOKING_API_PORT || 8803);
      createBookingApi().listen(port, host, () => out(`Agency booking API on http://${host}:${port} (keys in ${paths.keysPath})`));
      return;
    }
    case 'bookings:recover': return out(recoverPendingBookingRequests(paths));
    case 'watchlist': return out(writeWatchlist(paths.watchlistPath, { bookingsPath: paths.bookingsPath, mailboxTripsPath: paths.mailboxTripsPath }));
    case 'webhooks:run': {
      const store = fsStore();
      const { events, skipped, cursor } = await alertEvents({ store, bookingsPath: paths.bookingsPath, cursorPath: paths.cursorPath });
      let queued = 0; for (const e of events) queued += queueEvent(paths, e);
      writePrivateJson(paths.cursorPath, cursor);
      const counts = await deliverDue(paths, { mode: args.includes('--send') ? 'send' : 'shadow' });
      return out({ alertChanges: events.length, notFromApiBookings: skipped, queued, ...counts });
    }
    case 'webhooks:release': return out({ released: releaseHeld(paths) });
    case 'status': {
      const q = readPrivateJson(paths.queuePath, () => ({ deliveries: [] })).deliveries;
      const by = s => q.filter(d => d.status === s).length;
      const b = readBookings(paths.bookingsPath);
      return out({ apiKeys: listApiKeys(paths.keysPath).filter(k => !k.revokedUtc).length, bookings: b.length,
        confirmedBookings: b.filter(x => x.status === 'confirmed').length, watching: b.filter(x => bookingMonitoring(x, {...paths}).projected).length, bookingReceipts: bookingReceiptCapacity(paths.bookingsPath), endpoints: listEndpoints(paths.hooksPath).filter(e => !e.disabledUtc).length,
        deliveries: { pending: by('pending'), held: by('held'), delivered: by('delivered'), failed: by('failed') } });
    }
    default:
      out('Commands: key:create key:list key:revoke webhook:add webhook:list webhook:disable serve bookings:recover watchlist webhooks:run webhooks:release status');
      process.exitCode = cmd ? 1 : 0;
  }
}
main().catch(e => { console.error(e.message); process.exitCode = 1; });
