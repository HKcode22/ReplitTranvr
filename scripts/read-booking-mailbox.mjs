#!/usr/bin/env node
// Reads the booking mailbox (agency@travnr.com by default for TravelPlex) that the agency BCCs on its itinerary emails and
// adds schedule-only trips to pilot-private/mailbox-trips.json. Point the live feed at it with
// LIVE_WATCHLIST=pilot-private/mailbox-trips.json. Read-only on the mailbox; changes no other file.
//   node scripts/read-booking-mailbox.mjs check-config     local-only configuration readiness, no mailbox access
//   node scripts/read-booking-mailbox.mjs check            logs in, counts agency emails; opens and stores nothing
//   node scripts/read-booking-mailbox.mjs once [--dry-run] one pass (dry run: shows results, writes nothing)
//   node scripts/read-booking-mailbox.mjs loop             a pass every MAILBOX_EVERY_MINUTES (default 5)
//   node scripts/read-booking-mailbox.mjs file AUTHORIZED_EMAIL.eml [--dry-run]   one saved email
// Secrets: BOOKING_IMPORT_KEY, MAILBOX_IMAP_PASSWORD, MAILBOX_AGENCY_SENDERS (e.g. travelplex.com),
// optional MAILBOX_AGENCY_WORDS (e.g. TravelPlex), MAILBOX_IMAP_USER, MAILBOX_IMAP_HOST (imap.hostinger.com),
// MAILBOX_REQUIRE_VERIFIED_SENDER (on). Output holds counts only, never traveler or booking details.
import { readFileSync } from 'node:fs';
import { parseMail } from '../server/booking/mailbox/mime.mjs';
import { ImapClient } from '../server/booking/mailbox/imap.mjs';
import { mailboxSettings, settingsProblems, mightBeAgency, senderVerified, intakeMessage, pollMailbox, readState, writeState, readMailboxTrips, writeMailboxTrips, describe } from '../server/booking/mailbox/intake.mjs';

const [cmd, arg] = process.argv.slice(2);
const dryRun = process.argv.includes('--dry-run');
const s = mailboxSettings();
const stamp = () => new Date().toISOString();

async function main() {
  if(cmd==='check-config'){
    const problems=settingsProblems(s);
    if(s.user.toLowerCase()!=='agency@travnr.com')problems.push('TravelPlex intake expects MAILBOX_IMAP_USER=agency@travnr.com (or separately reviewed routing)');
    if(!s.realMailboxAuthorized)problems.push('PILOT_REAL_MAILBOX_AUTHORIZED is not yes');
    if(!s.requireVerifiedSender||!s.authservId)problems.push('Strict sender verification and receiving MAILBOX_AUTHSERV_ID required');
    console.log(JSON.stringify({mode:'LOCAL_CONFIGURATION_ONLY',mailbox:s.user,expectedTravelPlexMailbox:'agency@travnr.com',passwordConfigured:Boolean(s.password),importKeyConfigured:s.secret.length>=32,senderConfigured:s.senders.length>0,strictSender:s.requireVerifiedSender,receivingAuthservConfigured:Boolean(s.authservId),mailboxAccessed:false,realBookingImported:false,ready:problems.length===0,problems},null,2));
    process.exitCode=problems.length?1:0;return;
  }
  if (cmd === 'file' && arg && !arg.startsWith('-')) {
    if (s.secret.length < 32) throw Error('BOOKING_IMPORT_KEY must be at least 32 characters');
    if (!dryRun && !s.realMailboxAuthorized) throw Error('Non-synthetic booking email import not authorized');
    const state = readState(s.statePath);
    let trips = readMailboxTrips(s.tripsPath);
    const r = intakeMessage(readFileSync(arg), s, { now: Date.now(), state, readTrips: () => trips, writeTrips: t => { trips = t; if (!dryRun) writeMailboxTrips(s.tripsPath, t); } });
    if (!dryRun) writeState(s.statePath, state, Date.now());
    console.log((dryRun ? '(dry run) ' : '') + describe(r));
    return;
  }
  if (!s.realMailboxAuthorized || !s.requireVerifiedSender || !s.authservId) {
    console.log('Real mailbox disabled until TravelPlex authorized source + pinned MAILBOX_AUTHSERV_ID + strict sender verification');
    process.exitCode = 1; return;
  }
  const problems = settingsProblems(s);
  if (problems.length) { console.log('Not ready: ' + problems.join('; ')); process.exitCode = 1; return; }
  if (cmd === 'check') {
    const imap = new ImapClient({ host: s.host, port: s.port, user: s.user, password: s.password });
    await imap.connect();
    try {
      await imap.examine(s.mailbox);
      const uids = await imap.searchSince(new Date(Date.now() - s.lookbackDays * 86_400_000));
      const heads = await imap.fetchHeaders(uids);
      let agency = 0, verified = 0;
      for (const head of heads.values()) {
        const m = parseMail(Buffer.concat([head, Buffer.from('\r\n')]));
        if (!mightBeAgency(m, s)) continue;
        agency++;
        if (senderVerified(m, s).ok) verified++;
      }
      console.log(`Logged in to ${s.user} on ${s.host}. ${uids.length} emails in the last ${s.lookbackDays} days; ${agency} from the agency or Travelport (by headers).`);
      console.log(`Sender check: ${verified} of ${agency} verified by the receiving mail server.${s.requireVerifiedSender ? ' Unverified ones are held, not imported.' : ''}`);
      const held = readState(s.statePath).held;
      if (held.length) console.log(`Held so far: ${held.length} (latest: ${held[held.length - 1].reason}).`);
    } finally { await imap.logout(); }
    return;
  }
  if (cmd === 'once') {
    const out = await pollMailbox(s, { dryRun, log: m => console.log((dryRun ? '(dry run) ' : '') + m) });
    console.log(`${stamp()} looked at ${out.looked} emails, ${out.fromAgency} from the agency.`);
    return;
  }
  if (cmd === 'loop') {
    console.log(`Reading ${s.user} every ${s.everyMinutes} min. Stop with Ctrl+C.`);
    for (;;) {
      try {
        const out = await pollMailbox(s, { log: m => console.log(m) });
        console.log(`${stamp()} looked at ${out.looked} emails, ${out.fromAgency} from the agency.`);
      } catch (e) { console.error(`${stamp()} mailbox pass failed: ${e?.message ?? e}`); }
      await new Promise(r => setTimeout(r, s.everyMinutes * 60_000));
    }
  }
  console.log('Usage: node scripts/read-booking-mailbox.mjs check | once [--dry-run] | loop | file EMAIL.eml [--dry-run]');
  process.exitCode = 1;
}

main().catch(e => { console.error(`Failed: ${e?.message ?? e}`); process.exitCode = 1; });
