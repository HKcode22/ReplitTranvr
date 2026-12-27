// Booking mailbox intake: itinerary emails that the agency BCCs to the travnr mailbox (agency@travnr.com for TravelPlex)
// become schedule-only trips in their own private file (pilot-private/mailbox-trips.json), in the
// schedule-only watchlist format the live feed already reads (set LIVE_WATCHLIST to that file). It changes
// no existing file or index. Read-only on the mailbox (EXAMINE + BODY.PEEK): nothing is marked read,
// moved, deleted or sent. Each flight keeps the same allowlisted fields as server/booking/store.mjs.
//
// What is kept: only the existing allowlisted schedule fields per flight. No names, emails, record locators,
// message IDs, subjects or body text are stored. Booking identity and replay protection use HMACs keyed with
// BOOKING_IMPORT_KEY, so the same booking (record locator) updates one trip, and the same email is used once.
//
//   Agency match: From, Reply-To or Sender is one of MAILBOX_AGENCY_SENDERS (domains or addresses), or the
//   email comes from Travelport ViewTrip and names the agency (MAILBOX_AGENCY_WORDS). BCC copies carry the
//   agency's original headers, so they match the same way; the mailbox address itself is never needed in To/Cc.
//   Sender check: From is easy to fake, so by default the receiving server's own (topmost) Authentication-
//   Results must show DMARC or DKIM passing for the agency's or Travelport's domain; anything else is held.
//   Changes: a newer email for the same record locator replaces the trip's upcoming flights; a cancellation
//   removes the trip; a ticket receipt only adds flights; an older email is ignored.
import { createHash, createHmac } from 'node:crypto';
import {mkdirSync,openSync,closeSync,unlinkSync,constants} from 'node:fs';
import { dirname, resolve } from 'node:path';
import {replaceBookingIndex} from '../booking-index-transaction.mjs';
import { parseMail } from './mime.mjs';
import { parseItinerary } from './itinerary.mjs';
import { ImapClient } from './imap.mjs';
import { parseBookingEmail } from '../parse-email.mjs';
import {readBoundedAuditFile,parseAuditJson} from '../../../scripts/read-bounded-audit-file.mjs';

export const SOURCE = 'booking-mailbox';
const TRAVELPORT = ['travelport.com', 'viewtrip.com'];
const DAY = 86_400_000;
const list = v => String(v ?? '').split(',').map(s => s.trim().toLowerCase().replace(/^@/, '')).filter(Boolean);
const wordList = v => String(v ?? '').split(',').map(s => s.trim()).filter(Boolean);

export function mailboxSettings(env = process.env) {
  const num = (v, d, min) => { const n = Number(v); return Number.isFinite(n) && n >= min ? n : d; };
  return {
    host: (env.MAILBOX_IMAP_HOST || 'imap.hostinger.com').trim(),
    port: num(env.MAILBOX_IMAP_PORT, 993, 1),
    user: (env.MAILBOX_IMAP_USER || 'agency@travnr.com').trim(),
    password: env.MAILBOX_IMAP_PASSWORD || '',
    mailbox: (env.MAILBOX_FOLDER || 'INBOX').trim(),
    senders: list(env.MAILBOX_AGENCY_SENDERS),
    words: wordList(env.MAILBOX_AGENCY_WORDS),
    lookbackDays: num(env.MAILBOX_LOOKBACK_DAYS, 3, 1),
    everyMinutes: num(env.MAILBOX_EVERY_MINUTES, 5, 1),
    requireVerifiedSender: (env.MAILBOX_REQUIRE_VERIFIED_SENDER || 'on').trim().toLowerCase() !== 'off',
    realMailboxAuthorized: env.PILOT_REAL_MAILBOX_AUTHORIZED === 'yes',
    authservId: (env.MAILBOX_AUTHSERV_ID || '').trim().toLowerCase(),
    secret: env.BOOKING_IMPORT_KEY || '',
    statePath: resolve(env.PILOT_MAILBOX_STATE || 'pilot-private/mailbox-state.json'),
    tripsPath: resolve(env.PILOT_MAILBOX_TRIPS || 'pilot-private/mailbox-trips.json'),
  };
}

export function settingsProblems(s) {
  const out = [];
  if (s.secret.length < 32) out.push('BOOKING_IMPORT_KEY must be at least 32 characters');
  if (!s.password) out.push('MAILBOX_IMAP_PASSWORD is not set');
  if (!s.senders.length && !s.words.length) out.push('MAILBOX_AGENCY_SENDERS (for example travelplex.com) is not set');
  return out;
}

const domainOf = e => e.slice(e.lastIndexOf('@') + 1).toLowerCase();
const within = (d, root) => d === root || d.endsWith('.' + root);
const isTravelport = e => TRAVELPORT.some(t => within(domainOf(e), t));
function senderMatches(email, senders) {
  const e = email.toLowerCase();
  return senders.some(s => (s.includes('@') ? s === e : within(domainOf(e), s)));
}

/** Whether the email comes from the agency (headers only, unless it comes from Travelport). */
export function fromAgency(mail, s) {
  const addrs = [...mail.from, ...mail.replyTo, ...mail.sender].map(a => a.email);
  if (addrs.some(a => senderMatches(a, s.senders))) return true;
  if (!addrs.some(isTravelport) || !s.words.length) return false;
  const hay = `${mail.subject}\n${mail.text}`.toLowerCase();
  return s.words.some(w => hay.includes(w.toLowerCase()));
}

/** Header-only pre-check used before a whole message is fetched. */
export function mightBeAgency(mail, s) {
  // Refuse unverified agency claims BEFORE fetching the whole private message.
  if (s.requireVerifiedSender && !senderVerified(mail, s).ok) return false;
  const addrs = [...mail.from, ...mail.replyTo, ...mail.sender].map(a => a.email);
  return addrs.some(a => senderMatches(a, s.senders)) || (s.words.length > 0 && addrs.some(isTravelport));
}

/** The receiving server's verdict (topmost Authentication-Results) for the agency's or Travelport's domain. */
export function senderVerified(mail, s) {
  const ar = (mail.headers.get('authentication-results') ?? [])[0];
  if (!ar) return { ok: false, why: 'no sender check from the receiving mail server' };
  const text = ar.toLowerCase();
  const claimedAuthservId = text.split(';', 1)[0].trim();
  if (s.authservId && claimedAuthservId !== s.authservId) return { ok: false, why: 'sender check is not from the receiving mail server' };
  const allowed = [...s.senders.map(x => (x.includes('@') ? domainOf(x) : x)), ...TRAVELPORT];
  if (mail.from.length !== 1 || !allowed.some(a => within(domainOf(mail.from[0].email), a)) ||
      !(senderMatches(mail.from[0].email,s.senders) || (isTravelport(mail.from[0].email)&&s.words.length>0)))
    return { ok: false, why: 'untrusted or ambiguous From address' };
  // An independently allowlisted signer is not proof of this From identity.
  // Require exact aligned domain (deliberately conservative; no guessed PSL).
  // header.i alone does not establish the DKIM signing domain.
  const fromDomain = domainOf(mail.from[0].email);
  for (const segment of text.split(';').slice(1)) {
    const method=segment.trim();
    const dmarc=/^dmarc=pass(?:\s|$)/.test(method);
    const dkim=/^dkim=pass(?:\s|$)/.test(method);
    if (!dmarc&&!dkim) continue;
    const field=dmarc?/\bheader\.from=([a-z0-9.-]+)(?=\s|$)/g:/\bheader\.d=([a-z0-9.-]+)(?=\s|$)/g;
    const matches=[...method.matchAll(field)];
    if(matches.length===1&&matches[0][1]===fromDomain)
      return {ok:true,why:dmarc?'dmarc':'dkim'};
  }
  return { ok: false, why: 'sender not verified for the agency or Travelport' };
}

const hmac = (secret, label, value) => createHmac('sha256', secret).update(label + '|' + value).digest('hex');

export function messageKey(mail, raw, secret) {
  const id = mail.messageId ? mail.messageId.toLowerCase() : 'sha256:' + createHash('sha256').update(raw).digest('hex');
  return hmac(secret, 'mailbox-message', id).slice(0, 32);
}

// ---- private trips file: the live feed's schedule-only watchlist format ----
const MAX_TRIPS = 200;
const IATA = /^[A-Z]{3}$/, CLOCK = /^(?:[01][0-9]|2[0-3]):[0-5][0-9]$/, DATE = /^\d{4}-\d{2}-\d{2}$/;
const FLIGHT_KEYS = ['carrier', 'flightNumber', 'date', 'origin', 'dest', 'departureLocal', 'arrivalLocal', 'arrivalDateKnown', 'scheduleVersion', 'status', 'source'];
function validDate(s){
 if(typeof s!=='string'||!DATE.test(s))return false;
 const d=new Date(s+'T00:00:00Z');return Number.isFinite(d.getTime())&&d.toISOString().slice(0,10)===s;
}
function checkFlight(f) {
  if (!f || typeof f !== 'object' || Array.isArray(f) ||
      !['carrier','flightNumber','date','origin','dest','departureLocal','arrivalLocal'].every(k=>typeof f[k]==='string') ||
      !/^[A-Z0-9]{2,3}$/.test(f.carrier) || !/^[0-9]{1,4}$/.test(f.flightNumber) || Number(f.flightNumber)===0 || !validDate(f.date) ||
      !IATA.test(f.origin) || !IATA.test(f.dest) || f.origin === f.dest || !CLOCK.test(f.departureLocal) || !CLOCK.test(f.arrivalLocal) ||
      f.arrivalDateKnown !== false || f.scheduleVersion !== 'EMAIL_AT_IMPORT_NOT_ORIGINAL_T_MINUS' || f.status !== 'UNVERIFIED' || f.source !== SOURCE)
    throw Error('Malformed or privacy-unsafe mailbox flight');
  return Object.fromEntries(FLIGHT_KEYS.map(k => [k, f[k]]));
}
function checkTrip(t) {
  if (!t || typeof t !== 'object' || Array.isArray(t) || typeof t.id !== 'string' || !/^[0-9a-f]{24}$/.test(t.id) || !Array.isArray(t.flights) ||
      t.flights.length < 1 || t.flights.length > 12 || typeof t.importedUtc !== 'string' || !Number.isFinite(Date.parse(t.importedUtc)) || new Date(t.importedUtc).toISOString()!==t.importedUtc)
    throw Error('Malformed mailbox trip');
  return { id: t.id, importedUtc: t.importedUtc, flights: t.flights.map(checkFlight) };
}
function checkedTrips(trips){
  if(!Array.isArray(trips)||trips.length>MAX_TRIPS)throw Error('Unsupported mailbox trips file');
  const checked=trips.map(checkTrip);
  if(new Set(checked.map(t=>t.id)).size!==checked.length)throw Error('Duplicate private mailbox trip identity');
  return checked;
}
// Also used by the live feed after the same bounded private descriptor read.
export function validateMailboxTripIndex(data){
  if(data?.schema!=='travnr-mailbox-trips-v1')throw Error('Unsupported mailbox trips file');
  return checkedTrips(data.trips);
}
export function readMailboxTrips(path) {
  let bytes;
  try{bytes=readBoundedAuditFile(path,4*1024*1024,{privateOnly:true})}
  catch(e){if(e.code==='ENOENT')return [];throw Error('Refusing symlink or non-private mailbox trips file or invalid bounded input')}
  return validateMailboxTripIndex(parseAuditJson(bytes));
}
export function writeMailboxTrips(path, trips) {
  privateWrite(path,{schema:'travnr-mailbox-trips-v1',trips:checkedTrips(trips)});
}
function privateWrite(path,data) {
  mkdirSync(dirname(path),{recursive:true,mode:0o700});
  const bytes=JSON.stringify(data,null,2)+'\n';
  if(Buffer.byteLength(bytes)>4*1024*1024)throw Error('Mailbox private state size limit');
  replaceBookingIndex(path,bytes);
}

// ---- private state: HMAC keys and canonical timestamps only ----
const EMPTY=()=>({schema:'travnr-mailbox-state-v1',seen:{},bookings:{},held:[]});
const canonicalUtc=v=>typeof v==='string'&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString()===v;
function checkedState(s){
  if(!s||s.schema!=='travnr-mailbox-state-v1'||Object.keys(s).sort().join(',')!=='bookings,held,schema,seen'||
      !Array.isArray(s.held)||s.held.length>200)
    throw Error('Malformed private mailbox replay state');
  const map=(v,re)=>{
    if(!v||typeof v!=='object'||Array.isArray(v)||Object.keys(v).length>50000||
       Object.entries(v).some(([k,t])=>!re.test(k)||!canonicalUtc(t)))
      throw Error('Malformed private mailbox replay state');
    return {...v};
  };
  const held=s.held.map(h=>{
    if(!h||Object.keys(h).sort().join(',')!=='atUtc,key,reason'||!(/^[a-f0-9]{32}$/.test(h.key||''))||
       !canonicalUtc(h.atUtc)||typeof h.reason!=='string'||h.reason.length>200)
      throw Error('Malformed private mailbox held receipt');
    return {key:h.key,reason:h.reason,atUtc:h.atUtc};
  });
  return {schema:s.schema,seen:map(s.seen,/^[a-f0-9]{32}$/),bookings:map(s.bookings,/^[a-f0-9]{24}$/),held};
}
export function readState(path){
  let bytes;
  try{bytes=readBoundedAuditFile(path,4*1024*1024,{privateOnly:true})}
  catch(e){if(e.code==='ENOENT')return EMPTY();throw Error('Refusing unsafe or non-private mailbox replay state')}
  return checkedState(parseAuditJson(bytes));
}
export function writeState(path,state,now){
  const cutoff=now-60*DAY;
  const keep=o=>Object.fromEntries(Object.entries(o).filter(([,v])=>Date.parse(v)>=cutoff));
  privateWrite(path,checkedState({schema:'travnr-mailbox-state-v1',seen:keep(state.seen),
    bookings:keep(state.bookings),held:state.held.filter(h=>Date.parse(h.atUtc)>=cutoff).slice(-200)}));
}

// Serialize the entire async read/network/write pass across both configured
// files. Acquire both in deterministic order; no automatic stale lock deletion.
// This is a same-filesystem lease, not a two-file atomic commit or distributed lock.
async function withMailboxPollLease(settings,fn){
  const state=resolve(settings.statePath),trips=resolve(settings.tripsPath);
  if(state===trips)throw Error('Mailbox state and trip paths must be distinct');
  const locks=[state+'.lock',trips+'.lock'].sort(),owned=[];
  if(locks.includes(state)||locks.includes(trips))throw Error('Mailbox data path conflicts with a poll lease');
  try{
    for(const lock of locks){
      mkdirSync(dirname(lock),{recursive:true,mode:0o700});
      let fd;
      try{fd=openSync(lock,constants.O_WRONLY|constants.O_CREAT|constants.O_EXCL|constants.O_NOFOLLOW,0o600)}
      catch(e){if(e.code==='EEXIST')throw Error('MAILBOX_POLL_BUSY: another pass or retained lock exists');throw e}
      owned.push({lock,fd});
    }
    return await fn();
  }finally{
    for(const {lock,fd} of owned.reverse()){
      try{closeSync(fd)}finally{unlinkSync(lock)}
    }
  }
}

/** Segments the index can keep: both airports and both local times known. */
export function toPilotFlights(segments) {
  const flights = [], dropped = [];
  for (const g of segments) {
    const f = { carrier: g.carrierIata, flightNumber: g.flightNumber.slice(2), date: g.departureDate, origin: g.originIata, dest: g.destinationIata,
      departureLocal: g.departureTime, arrivalLocal: g.arrivalTime, arrivalDateKnown: false,
      scheduleVersion: 'EMAIL_AT_IMPORT_NOT_ORIGINAL_T_MINUS', status: 'UNVERIFIED', source: SOURCE };
    if (!f.origin || !f.dest || f.origin === f.dest || !f.departureLocal || !f.arrivalLocal || !/^[0-9]{1,4}$/.test(f.flightNumber)) dropped.push(g);
    else flights.push(f);
  }
  return { flights, dropped };
}

const flightKey = f => [f.carrier, f.flightNumber, f.date].join('/');
const byTime = (a, b) => (a.date + a.departureLocal).localeCompare(b.date + b.departureLocal);

/**
 * Handles one raw email. Returns a result with counts only (no traveler or booking details).
 * io: { readTrips, writeTrips, state, now } — state is changed in place; the caller saves it.
 */
export function intakeMessage(raw, s, io) {
  const now = io.now ?? Date.now();
  if(!Number.isSafeInteger(now)||now<0)throw Error('Invalid mailbox observation clock');
  const mail = parseMail(raw);
  if (!fromAgency(mail, s)) return { status: 'not_from_agency' };
  const key = messageKey(mail, raw, s.secret);
  if (io.state.seen[key]) return { status: 'duplicate' };
  const at = new Date(now).toISOString();
  const done = (status, extra = {}) => {
    io.state.seen[key] = at;
    if (status === 'held') io.state.held.push({ key, reason: extra.reason, atUtc: at });
    return { status, ...extra };
  };
  if (s.requireVerifiedSender) {
    const v = senderVerified(mail, s);
    if (!v.ok) return done('held', { reason: v.why });
  }
  // A sender Date is only a chronology candidate, never independent receipt
  // evidence. Do not allow a future/duplicate Date to poison a booking clock.
  const dateHeaders=mail.headers.get('date')??[];
  if(dateHeaders.length>1||(dateHeaders.length===1&&!mail.date)||
      (mail.date&&mail.date.getTime()>now))
    return done('held',{reason:'invalid or future message version clock'});
  if(s.realMailboxAuthorized&&!mail.date)
    return done('held',{reason:'missing message version clock'});
  const itin = parseItinerary(mail.text, mail.subject, mail.date ?? new Date(now));
  if(itin.conflictingRecordLocatorCount)
    return done('held',{reason:'ambiguous booking locator; no booking mutation'});
  if(itin.conflictingSegmentCount)
    return done('held',{reason:'ambiguous flight segment route or schedule; prior booking retained'});
  if(s.realMailboxAuthorized&&!itin.recordLocator)
    return done('held',{reason:'no unique booking locator for authorized mailbox intake'});
  if (!itin.segments.length) {
    // The pilot's own strict formats (explicit FLIGHT: lines, ViewTrip-like text) as a fallback.
    try {
      const strict = parseBookingEmail(raw, { secret: s.secret, source: SOURCE });
      itin.segments = strict.flights.map(f => ({ carrierIata: f.carrier, flightNumber: f.carrier + f.flightNumber, departureDate: f.date,
        departureTime: f.departureLocal, arrivalTime: f.arrivalLocal, originIata: f.origin, destinationIata: f.dest, status: 'confirmed' }));
      itin.linkOnly = false;
    } catch { /* not one of those formats either */ }
  }
  const tripId = itin.recordLocator ? hmac(s.secret, 'mailbox-booking', itin.recordLocator).slice(0, 24) : null;
  const emailAt = (mail.date ?? new Date(now)).toISOString();
  const priorClock=tripId?io.state.bookings[tripId]:null;
  if(priorClock){
    if(!mail.date)return done('held',{reason:'missing message version clock; prior booking retained'});
    if(Date.parse(emailAt)<Date.parse(priorClock))return done('older');
    if(emailAt===priorClock)return done('held',{reason:'ambiguous equal message version clock; prior booking retained'});
  }

  const trips = io.readTrips();
  const today = new Date(now).toISOString().slice(0, 10);
  const yesterday = new Date(now - DAY).toISOString().slice(0, 10);
  const existing = tripId ? trips.find(t => t.id === tripId) : null;
  // A retained trip without replay metadata cannot establish chronological
  // precedence. This can occur after interrupted writes or state expiry.
  if(existing&&!priorClock)return done('held',{reason:'missing prior booking version clock; prior schedule retained'});
  const others = trips.filter(t => t !== existing);

  // A non-cancellation message that cannot describe its schedule must not delete
  // an existing watch. An empty/partial parser result is not airline evidence.
  if (itin.kind === 'cancellation') {
    if (!existing) return done('held', { reason: 'cancellation for a booking that was not imported' });
    io.writeTrips(others);
    io.state.bookings[tripId] = emailAt;
    return done('cancelled', { removed: existing.flights.length });
  }

  const live = itin.segments.filter(g => g.status !== 'cancelled' && g.departureDate >= yesterday);
  const { flights: fresh, dropped } = toPilotFlights(live);
  if(existing&&(!fresh.length||dropped.length))
    return done('held',{reason:'incomplete itinerary update; prior schedule retained'});
  if(existing&&itin.kind==='ticket'&&fresh.some(n=>existing.flights.some(e=>
      flightKey(n)===flightKey(e)&&['origin','dest','departureLocal','arrivalLocal'].some(k=>n[k]!==e[k]))))
    return done('held',{reason:'ambiguous ticket segment identity; prior booking retained'});
  let flights;
  if (!existing) flights = fresh;
  else if (itin.kind === 'ticket') flights = [...existing.flights, ...fresh.filter(f => !existing.flights.some(e => flightKey(e) === flightKey(f)))];
  else flights = [...existing.flights.filter(f => f.date < today && !fresh.some(n => flightKey(n) === flightKey(f))), ...fresh];
  flights.sort(byTime);
  if (flights.length > 12) flights = flights.filter(f => f.date >= today).slice(0, 12);
  const reasonDropped = dropped.length ? `${dropped.length} flight(s) without both airports and times` : null;
  if (!flights.length) {
    if (existing) return done('held',{reason:'empty itinerary update; prior schedule retained'});
    return done('held', { reason: itin.linkOnly ? 'only a ViewTrip link, no flights in the email' : reasonDropped ?? 'no flights found in the email' });
  }
  const id = tripId ?? hmac(s.secret, 'mailbox-schedule', flights.map(flightKey).join('||')).slice(0, 24);
  const prior = existing ?? others.find(t => t.id === id);
  const trip = { id, importedUtc: at, flights };
  io.writeTrips([trip, ...others.filter(t => t.id !== id)]);
  if (tripId) io.state.bookings[tripId] = emailAt;
  const before = new Set((prior?.flights ?? []).map(flightKey));
  const after = new Set(flights.map(flightKey));
  return done(prior ? 'updated' : 'imported', {
    flights: flights.length, added: [...after].filter(k => !before.has(k)).length, removed: [...before].filter(k => !after.has(k)).length,
    ...(reasonDropped ? { reason: reasonDropped } : {}),
  });
}

/** One read-only pass over the mailbox. */
export async function pollMailbox(s, { client, now = Date.now(), dryRun = false, log = () => {} } = {}) {
  // A real network connection is disabled unless independently authorized.
  // Injected fake IMAP in unit tests is not live mail access.
  if (!client && (!s.realMailboxAuthorized || !s.requireVerifiedSender || !s.authservId))
    throw Error('Live booking mailbox disabled pending partner authorization and pinned receiver authentication');
  return withMailboxPollLease(s,async()=>{
  const imap = client ?? new ImapClient({ host: s.host, port: s.port, user: s.user, password: s.password });
  const state = readState(s.statePath);
  let trips = readMailboxTrips(s.tripsPath);
  const io = { now, state, readTrips: () => trips, writeTrips: t => { if (!dryRun) writeMailboxTrips(s.tripsPath, t); trips = t; } };
  const summary = { looked: 0, fromAgency: 0, results: [] };
  await imap.connect();
  try {
    await imap.examine(s.mailbox);
    const uids = await imap.searchSince(new Date(now - s.lookbackDays * DAY));
    summary.looked = uids.length;
    const heads = await imap.fetchHeaders(uids);
    const wanted = [];
    for (const [uid, head] of heads) {
      const mail = parseMail(Buffer.concat([head, Buffer.from('\r\n')]));
      if (!mightBeAgency(mail, s)) continue;
      if (mail.messageId && state.seen[messageKey(mail, head, s.secret)]) continue;
      wanted.push(uid);
    }
    for (let i = 0; i < wanted.length; i += 10) {
      const bodies = await imap.fetchMessages(wanted.slice(i, i + 10));
      for (const [uid, raw] of bodies) {
        try {
          const r = intakeMessage(raw, s, io);
          if (r.status !== 'not_from_agency') { summary.fromAgency++; summary.results.push(r); log(describe(r)); }
        } catch (e) { log(`[mailbox] message ${uid} failed: ${e?.message ?? e}`); }
      }
    }
  } finally {
    await imap.logout();
  }
  if (!dryRun) writeState(s.statePath, state, now);
  return summary;
  });
}

export function describe(r) {
  const parts = [`[mailbox] ${r.status}`];
  if (r.flights !== undefined) parts.push(`${r.flights} flight(s) on the trip, ${r.added} new, ${r.removed} dropped`);
  if (r.removed !== undefined && r.flights === undefined) parts.push(`${r.removed} flight(s) removed`);
  if (r.reason) parts.push(r.reason);
  return parts.join(' | ');
}
