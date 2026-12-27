// Booking mailbox intake: invented BCC copies in examples/mailbox (no real traveler data).
import test from 'node:test';
import assert from 'node:assert/strict';
import net from 'node:net';
import { readFileSync, mkdtempSync, statSync, writeFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { parseMail, htmlToText } from '../server/booking/mailbox/mime.mjs';
import { parseItinerary, findDate } from '../server/booking/mailbox/itinerary.mjs';
import { ImapClient, quote } from '../server/booking/mailbox/imap.mjs';
import { mailboxSettings, settingsProblems, fromAgency, senderVerified, mightBeAgency, intakeMessage, pollMailbox, readState, readMailboxTrips, writeMailboxTrips } from '../server/booking/mailbox/intake.mjs';
import { loadWatchlist } from '../server/live/feed.mjs';

const dir = new URL('../examples/mailbox/', import.meta.url);
const raw = name => readFileSync(new URL(name, dir));
const NOW = Date.parse('2026-12-19T18:00:00Z');
const SECRET = 'x'.repeat(40);

function setup(extra = {}) {
  const tmp = mkdtempSync(join(tmpdir(), 'mailbox-'));
  const s = mailboxSettings({ BOOKING_IMPORT_KEY: SECRET, MAILBOX_IMAP_PASSWORD: 'pw', MAILBOX_AGENCY_SENDERS: 'agency.example',
    MAILBOX_AGENCY_WORDS: 'Example Agency', PILOT_MAILBOX_STATE: join(tmp, 'state.json'), PILOT_MAILBOX_TRIPS: join(tmp, 'mailbox-trips.json'), ...extra });
  const index = s.tripsPath;
  const state = readState(s.statePath);
  const io = { now: NOW, state, readTrips: () => readMailboxTrips(index), writeTrips: t => writeMailboxTrips(index, t) };
  const run = (name, now = NOW) => intakeMessage(raw(name), s, { ...io, now });
  const schedule = () => readMailboxTrips(index).flatMap(t => t.flights.map(f => `${f.carrier}${f.flightNumber} ${f.date} ${f.origin}-${f.dest} ${f.departureLocal}`)).sort();
  return { s, index, io, run, schedule };
}

test('reads BCC copies: HTML, encodings and forwarded messages', () => {
  const m = parseMail(raw('01-viewtrip-itinerary.synthetic.eml'));
  assert.equal(m.subject, 'Itinerary for Jane Sample – ABC123');
  assert.match(m.text, /Chicago O'Hare Intl \(ORD\)/);
  assert.ok(![...m.to, ...m.cc].some(a => a.email === 'hello@travnr.com'));
  assert.match(parseMail(raw('05-eticket-receipt.synthetic.eml')).text, /Confirmed – Ticketed/);
  assert.match(parseMail(raw('07-forwarded-as-attachment.synthetic.eml')).text, /Reservation code: LMN321/);
  assert.equal(htmlToText('<table><tr><td>Depart:</td><td>7:00&nbsp;AM</td></tr><tr><td>Arrive:</td><td>9:00 AM</td></tr></table>'), 'Depart: 7:00 AM\nArrive: 9:00 AM');
});

test('genuinely encoded windows-1252 dash decodes correctly without false UTF-8 file label', () => {
  const sample = Buffer.concat([Buffer.from('From: Test <agent@agency.example>\r\nContent-Type: text/plain; charset=windows-1252\r\n\r\nStatus: Confirmed '),Buffer.from([0x96]),Buffer.from(' Ticketed')]);
  assert.match(parseMail(sample).text, /Confirmed – Ticketed/);
});

test('finds flights in ViewTrip, terminal-line, classic and table layouts', () => {
  const seg = name => { const m = parseMail(raw(name)); return parseItinerary(m.text, m.subject, m.date); };
  const v = seg('01-viewtrip-itinerary.synthetic.eml');
  assert.equal(v.recordLocator, 'ABC123');
  assert.deepEqual(v.segments.map(g => `${g.flightNumber} ${g.departureDate} ${g.departureTime} ${g.originIata}-${g.destinationIata}`),
    ['UA1234 2026-12-21 07:00 EWR-ORD', 'UA567 2026-12-27 17:15 ORD-EWR']);
  assert.deepEqual(seg('04-smartpoint-terminal.synthetic.eml').segments.map(g => `${g.flightNumber} ${g.departureDate} ${g.departureTime}`),
    ['DL2045 2026-12-22 06:00', 'DL1120 2026-12-26 16:10', 'AA100 2026-12-29 09:00']);
  assert.deepEqual(seg('09-noreply-viewtrip-name-match.synthetic.eml').segments.map(g => g.flightNumber), ['B6623', 'B6624']);
  assert.equal(seg('10-viewtrip-classic-layout.synthetic.eml').segments.length, 1);
  assert.equal(seg('10-viewtrip-classic-layout.synthetic.eml').recordLocator, 'GHJ852');
  assert.deepEqual(seg('11-table-rows.synthetic.eml').segments.map(g => g.departureDate), ['2026-12-24', '2027-01-03']);
  assert.equal(seg('03-viewtrip-cancelled.synthetic.eml').kind, 'cancellation');
  assert.equal(seg('05-eticket-receipt.synthetic.eml').kind, 'ticket');
  assert.equal(findDate('Sat 2 Jan', new Date('2026-12-19T00:00:00Z')).date, '2027-01-02');
});

test('matches the agency by sender, or by name only on Travelport mail, and checks the sender', () => {
  const { s } = setup();
  assert.equal(fromAgency(parseMail(raw('01-viewtrip-itinerary.synthetic.eml')), s), true);
  assert.equal(fromAgency(parseMail(raw('04-smartpoint-terminal.synthetic.eml')), s), true);
  assert.equal(fromAgency(parseMail(raw('09-noreply-viewtrip-name-match.synthetic.eml')), s), true);
  assert.equal(fromAgency(parseMail(raw('08-unrelated-contact.synthetic.eml')), s), false);
  const fake = parseMail(Buffer.from('From: x@elsewhere.example\r\nSubject: Example Agency\r\n\r\nExample Agency'));
  assert.equal(fromAgency(fake, s), false);
  assert.equal(senderVerified(parseMail(raw('01-viewtrip-itinerary.synthetic.eml')), s).ok, true);
  // Only the topmost (receiving server's) result counts; a sender can't add its own.
  const forged = Buffer.concat([Buffer.from('Authentication-Results: mx1.hostinger.example; dkim=fail header.d=agency.example; dmarc=fail header.from=agency.example\n'), raw('04-smartpoint-terminal.synthetic.eml')]);
  assert.equal(senderVerified(parseMail(forged), s).ok, false);
});

test('independent allowed domains cannot authenticate a different From identity',()=>{
  const {s}=setup({MAILBOX_AUTHSERV_ID:'mx1.hostinger.example'});
  const message=(verdict)=>parseMail(Buffer.from('Authentication-Results: mx1.hostinger.example; '+verdict+'\r\nFrom: agent@agency.example\r\nSubject: Test\r\n\r\nTest'));
  for(const verdict of ['dkim=pass header.d=travelport.com','dmarc=pass header.from=travelport.com',
    'dkim=pass header.i=agent@agency.example','dkim=pass header.d=agency.example.evil',
    'dkim=pass header.d=agency.example header.d=travelport.com','spf=pass comment=dkim=pass header.d=agency.example'])
    assert.equal(senderVerified(message(verdict),s).ok,false,verdict);
  assert.equal(senderVerified(message('dkim=pass header.d=agency.example'),s).ok,true);
  assert.equal(senderVerified(message('dmarc=pass header.from=agency.example'),s).ok,true);
});

test('imports a BCC copy once, schedule only, owner-only file', () => {
  const { run, schedule, index, io } = setup();
  assert.deepEqual(run('01-viewtrip-itinerary.synthetic.eml'), { status: 'imported', flights: 2, added: 2, removed: 0 });
  assert.deepEqual(run('01-viewtrip-itinerary.synthetic.eml'), { status: 'duplicate' });
  assert.deepEqual(schedule(), ['UA1234 2026-12-21 EWR-ORD 07:00', 'UA567 2026-12-27 ORD-EWR 17:15']);
  const stored = readFileSync(index, 'utf8');
  for (const secret of ['Jane', 'Sample', 'ABC123', 'jane.sample', 'vt-0001', 'agency.example', 'K7QX2P']) assert.ok(!stored.includes(secret), secret);
  assert.equal(statSync(index).mode & 0o777, 0o600);
  assert.deepEqual(Object.keys(readMailboxTrips(index)[0]), ['id', 'importedUtc', 'flights']);
  assert.ok(!JSON.stringify(io.state).includes('ABC123'));
});

test('the live feed reads the mailbox file as its watchlist', async () => {
  const { run, index } = setup();
  run('04-smartpoint-terminal.synthetic.eml');
  const watched = await loadWatchlist({ readTrips: null, watchlistFile: index });
  assert.deepEqual(watched.map(w => `${w.f.carrier}${w.f.flightNumber} ${w.f.date} ${w.f.origin}-${w.f.dest}`),
    ['DL2045 2026-12-22 EWR-ATL', 'DL1120 2026-12-26 ATL-EWR', 'AA100 2026-12-29 JFK-LAX']);
});

test('applies a changed itinerary, ignores an older copy, and removes a cancelled booking', () => {
  const { run, schedule } = setup();
  run('01-viewtrip-itinerary.synthetic.eml');
  assert.deepEqual(run('02-viewtrip-changed.synthetic.eml'), { status: 'updated', flights: 2, added: 1, removed: 1 });
  assert.deepEqual(schedule(), ['UA1234 2026-12-21 EWR-ORD 09:10', 'UA890 2026-12-28 ORD-EWR 18:05']);
  const older = Buffer.from(raw('01-viewtrip-itinerary.synthetic.eml').toString('latin1').replace('<vt-0001@', '<vt-0001b@'), 'latin1');
  const { s, io } = setup();
  intakeMessage(raw('02-viewtrip-changed.synthetic.eml'), s, io);
  assert.equal(intakeMessage(older, s, io).status, 'older');
  assert.deepEqual(run('03-viewtrip-cancelled.synthetic.eml'), { status: 'cancelled', removed: 2 });
  assert.deepEqual(schedule(), []);
});

test('newer link-only message for existing booking cannot cancel its watch',()=>{
  const {run,schedule,s,io}=setup();
  run('01-viewtrip-itinerary.synthetic.eml');
  const before=schedule();
  const clock=Object.values(io.state.bookings)[0];
  const link=Buffer.from(raw('06-viewtrip-link-only.synthetic.eml').toString('utf8').replace('QWE456','ABC123'));
  assert.deepEqual(intakeMessage(link,s,io),{status:'held',reason:'incomplete itinerary update; prior schedule retained'});
  assert.deepEqual(schedule(),before);
  assert.equal(Object.values(io.state.bookings)[0],clock);
});

test('a ticket receipt only adds; a link-only email and an unknown cancellation are held', () => {
  const { run, schedule, io } = setup();
  assert.equal(run('04-smartpoint-terminal.synthetic.eml').flights, 3);
  assert.deepEqual(run('05-eticket-receipt.synthetic.eml'), { status: 'updated', flights: 3, added: 0, removed: 0 });
  assert.equal(schedule().length, 3);
  assert.deepEqual(run('06-viewtrip-link-only.synthetic.eml'), { status: 'held', reason: 'only a ViewTrip link, no flights in the email' });
  assert.equal(run('08-unrelated-contact.synthetic.eml').status, 'not_from_agency');
  assert.equal(io.state.held.length, 1);
});

test('holds mail the receiving server did not verify, unless that check is turned off', () => {
  const plain = Buffer.from(raw('04-smartpoint-terminal.synthetic.eml').toString('latin1').split(/\r?\n/).filter(l => !/^Authentication-Results:/i.test(l)).join('\n'), 'latin1');
  const strict = setup();
  assert.deepEqual(intakeMessage(plain, strict.s, strict.io), { status: 'held', reason: 'no sender check from the receiving mail server' });
  const loose = setup({ MAILBOX_REQUIRE_VERIFIED_SENDER: 'off' });
  assert.equal(intakeMessage(plain, loose.s, loose.io).status, 'imported');
});

test('skips flights that already left; imports forwarded and table itineraries', () => {
  const { run, schedule } = setup();
  assert.equal(run('01-viewtrip-itinerary.synthetic.eml', Date.parse('2026-12-24T12:00:00Z')).flights, 1);
  assert.equal(run('07-forwarded-as-attachment.synthetic.eml').flights, 2);
  assert.equal(run('11-table-rows.synthetic.eml').flights, 2);
  assert.equal(schedule().length, 5);
});

test('a cancellation for a booking never imported is held', () => {
  const { run } = setup();
  assert.deepEqual(run('03-viewtrip-cancelled.synthetic.eml'), { status: 'held', reason: 'cancellation for a booking that was not imported' });
});

test('still accepts the pilot\'s own synthetic formats', () => {
  const { s, io } = setup({ MAILBOX_AGENCY_SENDERS: 'example.invalid', MAILBOX_REQUIRE_VERIFIED_SENDER: 'off' });
  const own = name => readFileSync(new URL(`../examples/${name}`, import.meta.url));
  assert.equal(intakeMessage(own('itinerary-viewtrip-synthetic.eml'), s, { ...io, now: Date.parse('2026-12-18T12:00:00Z') }).flights, 1);
  const r = intakeMessage(own('itinerary-synthetic.eml'), s, { ...io, now: Date.parse('2026-12-01T12:00:00Z') });
  assert.equal(r.status, 'imported');
  assert.ok(!readFileSync(s.tripsPath, 'utf8').includes('FAKE'));
});

test('network access is disabled by default and mail-issuer spoof is refused', async () => {
  const { s } = setup();
  await assert.rejects(() => pollMailbox(s), /disabled pending partner authorization/);
  const pinned = setup({ PILOT_REAL_MAILBOX_AUTHORIZED: 'yes', MAILBOX_AUTHSERV_ID: 'mx1.hostinger.example' });
  const valid = raw('04-smartpoint-terminal.synthetic.eml');
  assert.equal(senderVerified(parseMail(valid), pinned.s).ok, true);
  const spoof = Buffer.from(valid.toString('latin1').replace(
    'mx1.hostinger.example;', 'mx1.hostinger.example.evil;'), 'latin1');
  assert.equal(senderVerified(parseMail(spoof), pinned.s).ok, false);
  const badFrom = Buffer.from(valid.toString('latin1').replace(
    /From:[^\n]+/, 'From: unknown@untrusted.example'), 'latin1');
  assert.equal(senderVerified(parseMail(badFrom), pinned.s).ok, false);
  assert.equal(mightBeAgency(parseMail(badFrom), pinned.s), false);
});

test('settings and quoting', () => {
  assert.equal(mailboxSettings({}).user, 'agency@travnr.com');
  assert.equal(mailboxSettings({MAILBOX_IMAP_USER:'hello@travnr.com'}).user,'hello@travnr.com');
  assert.equal(settingsProblems(mailboxSettings({})).length, 3);
  assert.equal(quote('pa"ss\\word'), '"pa\\"ss\\\\word"');
  assert.throws(() => quote('a\r\nb'));
});

test('mailbox pass is read-only and fetches only agency mail', async () => {
  const messages = new Map([[7, raw('08-unrelated-contact.synthetic.eml')], [8, raw('01-viewtrip-itinerary.synthetic.eml')], [9, raw('04-smartpoint-terminal.synthetic.eml')]]);
  const commands = [];
  const server = net.createServer(sock => {
    sock.write('* OK IMAP ready\r\n');
    let buf = '';
    sock.on('data', d => {
      buf += d.toString();
      let i;
      while ((i = buf.indexOf('\r\n')) >= 0) {
        const line = buf.slice(0, i); buf = buf.slice(i + 2);
        const [tag, ...rest] = line.split(' '); const cmd = rest.join(' ');
        commands.push(cmd);
        if (/^LOGIN /.test(cmd)) sock.write(`${tag} OK logged in\r\n`);
        else if (/^EXAMINE /.test(cmd)) sock.write(`* OK [UIDVALIDITY 42] ok\r\n${tag} OK [READ-ONLY] done\r\n`);
        else if (/^UID SEARCH SINCE /.test(cmd)) sock.write(`* SEARCH 7 8 9\r\n${tag} OK done\r\n`);
        else if (/^UID FETCH /.test(cmd)) {
          const headersOnly = cmd.includes('HEADER.FIELDS');
          for (const u of cmd.split(' ')[2].split(',').map(Number)) {
            const full = messages.get(u); const end = /\r?\n\r?\n/.exec(full.toString('latin1')); const part = headersOnly ? full.subarray(0, end.index + end[0].length) : full;
            sock.write(`* ${u} FETCH (UID ${u} BODY[] {${part.length}}\r\n`); sock.write(part); sock.write(')\r\n');
          }
          sock.write(`${tag} OK done\r\n`);
        } else if (cmd === 'LOGOUT') { sock.write(`* BYE\r\n${tag} OK bye\r\n`); sock.end(); }
        else sock.write(`${tag} BAD unknown\r\n`);
      }
    });
  });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const port = server.address().port;
  const { s, index } = setup();
  const client = new ImapClient({ host: 'x', port, user: s.user, password: 'pw', connect: () => net.connect(port, '127.0.0.1') });
  const out = await pollMailbox(s, { client, now: NOW });
  server.close();
  assert.equal(out.looked, 3);
  assert.equal(out.fromAgency, 2);
  assert.equal(readMailboxTrips(index).length, 2);
  assert.ok(!commands.some(c => /^SELECT|STORE|EXPUNGE|COPY|MOVE|DELETE/.test(c)));
  assert.deepEqual(commands.filter(c => c.includes('BODY.PEEK[]')), ['UID FETCH 8,9 (UID BODY.PEEK[])']);
  assert.equal(Object.keys(readState(s.statePath).seen).length, 2);
});

test('mailbox poll lease refuses concurrent access before connection and releases on error',async()=>{
  const {s}=setup();
  let start,finish;
  const connected=new Promise(r=>{start=r});
  const release=new Promise(r=>{finish=r});
  const client={connect:async()=>{start();await release},examine:async()=>{},
    searchSince:async()=>[],fetchHeaders:async()=>new Map(),logout:async()=>{}};
  const first=pollMailbox(s,{client,now:NOW,dryRun:true});
  await connected;
  let attempts=0;
  try{
    await assert.rejects(()=>pollMailbox(s,{client:{connect:async()=>{attempts++}},now:NOW}),/MAILBOX_POLL_BUSY/);
    assert.equal(attempts,0);
  }finally{finish();await first;}
  assert.equal(existsSync(s.statePath+'.lock'),false);
  assert.equal(existsSync(s.tripsPath+'.lock'),false);
  await assert.rejects(()=>pollMailbox(s,{client:{connect:async()=>{throw Error('test connection refusal')}},now:NOW}),/test connection refusal/);
  assert.equal(existsSync(s.statePath+'.lock'),false);
  assert.equal(existsSync(s.tripsPath+'.lock'),false);
  await assert.rejects(()=>pollMailbox({...s,tripsPath:s.statePath},{client,now:NOW}),/distinct/);
});
test('mailbox replay state rejects malformed keys, clocks and invalid bytes before network',async()=>{
  const {s}=setup();let connected=0;
  const client={connect:async()=>{connected++}};
  for(const state of [
    {schema:'travnr-mailbox-state-v1',seen:{unexpected:'2026-12-19T18:00:00.000Z'},bookings:{},held:[]},
    {schema:'travnr-mailbox-state-v1',seen:{['a'.repeat(32)]:'bad'},bookings:{},held:[]}
  ]){
    writeFileSync(s.statePath,JSON.stringify(state),{mode:0o600});
    await assert.rejects(()=>pollMailbox(s,{client,now:NOW}),/Malformed private mailbox replay state/);
  }
  writeFileSync(s.statePath,Buffer.from([0xff]),{mode:0o600});
  await assert.rejects(()=>pollMailbox(s,{client,now:NOW}),/UTF-8/);
  assert.equal(connected,0);
  assert.equal(existsSync(s.statePath+'.lock'),false);
});

test('equal, missing, invalid and future message clocks cannot overwrite or cancel a retained watch',()=>{
  const {run,s,io,schedule}=setup();
  run('01-viewtrip-itinerary.synthetic.eml');
  const before=schedule(),clock=Object.values(io.state.bookings)[0];
  const update=raw('02-viewtrip-changed.synthetic.eml').toString('latin1');
  const cancel=raw('03-viewtrip-cancelled.synthetic.eml').toString('latin1');
  const patch=(msg,date)=>Buffer.from((date===null?msg.replace(/^Date:.*\r?\n/m,''):msg.replace(/^Date:.*$/m,'Date: '+date)),'latin1');
  for(const [msg,date,why] of [
    [update,'Fri, 18 Dec 2026 15:02:11 +0000','ambiguous equal message version clock; prior booking retained'],
    [cancel,'Fri, 18 Dec 2026 15:02:11 +0000','ambiguous equal message version clock; prior booking retained'],
    [update,null,'missing message version clock; prior booking retained'],
    [update,'unparseable','invalid or future message version clock'],
    [update,'Sun, 20 Dec 2026 15:02:11 +0000','invalid or future message version clock'],
    [update,'Sat, 19 Dec 2026 09:30:00 -0500\nDate: Fri, 18 Dec 2026 15:02:11 +0000','invalid or future message version clock']
  ].map((x,i)=>[x[0].replace(/Message-ID: <([^>]+)>/,'Message-ID: <$1-v'+i+'>'),x[1],x[2]])){
    assert.deepEqual(intakeMessage(patch(msg,date),s,io),{status:'held',reason:why});
    assert.deepEqual(schedule(),before);assert.equal(Object.values(io.state.bookings)[0],clock);
  }
  assert.equal(run('02-viewtrip-changed.synthetic.eml').status,'updated');
  assert.equal(run('03-viewtrip-cancelled.synthetic.eml').status,'cancelled');
  assert.deepEqual(schedule(),[]);
  const tombstone=Object.values(io.state.bookings)[0];
  const equal=patch(update.replace('<vt-0002@','<vt-0002-equal@'),'Sat, 19 Dec 2026 16:00:00 +0000');
  assert.equal(intakeMessage(equal,s,io).status,'held');
  assert.deepEqual(schedule(),[]);assert.equal(Object.values(io.state.bookings)[0],tombstone);
});
test('prior trip without version metadata and authorized mail without Date fail closed',()=>{
  const {run,s,io,schedule}=setup();run('01-viewtrip-itinerary.synthetic.eml');
  const before=schedule();io.state.bookings={};
  assert.deepEqual(run('02-viewtrip-changed.synthetic.eml'),{status:'held',reason:'missing prior booking version clock; prior schedule retained'});
  assert.deepEqual(schedule(),before);
  const other=setup({PILOT_REAL_MAILBOX_AUTHORIZED:'yes',MAILBOX_AUTHSERV_ID:'mx1.hostinger.example'});
  const undated=Buffer.from(raw('04-smartpoint-terminal.synthetic.eml').toString('latin1').replace(/^Date:.*\n/m,''),'latin1');
  assert.deepEqual(intakeMessage(undated,other.s,other.io),{status:'held',reason:'missing message version clock'});
  assert.deepEqual(other.schedule(),[]);
});

test('same flight/date with incompatible complete routes or clocks is held without mutation',()=>{
 const {run,s,io,schedule}=setup();run('04-smartpoint-terminal.synthetic.eml');
 const before=schedule(),clock=Object.values(io.state.bookings)[0];
 const head='Authentication-Results: mx1.hostinger.example; dkim=pass header.d=agency.example\nFrom: agent@agency.example\nSubject: Trip update\nDate: Sat, 19 Dec 2026 16:30:00 +0000\nContent-Type: text/plain; charset=utf-8\n';
 const row='1. DL 2045 Y 22DEC EWRATL HK2 600A 835A';
 for(const [i,other] of ['2. DL 2045 Y 22DEC ATLDEN HK2 1000A 1200P','2. DL 2045 Y 22DEC EWRATL HK2 700A 935A'].entries()){
  const body='RECORD LOCATOR: XYZ789\n'+row+'\n'+other+'\n';
  const result=intakeMessage(Buffer.from(head+'Message-ID: <ambiguous-'+i+'@agency.example>\n\n'+body),s,io);
  assert.equal(result.status,'held');assert.match(result.reason,/ambiguous flight segment/);
  assert.deepEqual(schedule(),before);assert.equal(Object.values(io.state.bookings)[0],clock);
 }
 const parsed=parseItinerary('RECORD LOCATOR: XYZ789\n'+row+'\n'+row,'Trip',new Date(NOW));
 assert.equal(parsed.conflictingSegmentCount,0);assert.equal(parsed.segments.length,1);
 const ticket=Buffer.from(head.replace('Trip update','E-ticket receipt')+'Message-ID: <ticket-conflict@agency.example>\n\nRECORD LOCATOR: XYZ789\n1. DL 2045 Y 22DEC ATLDEN HK2 1000A 1200P\n');
 const result=intakeMessage(ticket,s,io);
 assert.deepEqual(result,{status:'held',reason:'ambiguous ticket segment identity; prior booking retained'});
 assert.deepEqual(schedule(),before);assert.equal(Object.values(io.state.bookings)[0],clock);
});

test('distinct booking locators hold before update or cancellation, while repeated identical locator corroborates',()=>{
 const {run,s,io,schedule}=setup();run('04-smartpoint-terminal.synthetic.eml');
 const prior=schedule(),clock=Object.values(io.state.bookings)[0];
 const head='Authentication-Results: mx1.hostinger.example; dkim=pass header.d=agency.example\nFrom: agent@agency.example\nDate: Sat, 19 Dec 2026 16:30:00 +0000\nContent-Type: text/plain; charset=utf-8\n';
 const rows='1. DL 2045 Y 22DEC EWRATL HK2 600A 835A\n';
 for(const [i,subject,body] of [
  [0,'Trip update','Record Locator: XYZ789\nBooking Reference: ABC123\n'+rows],
  [1,'Reservation cancelled','Record Locator: XYZ789\nBooking Reference: ABC123\nYour reservation has been cancelled.'],
  [2,'Booking Reference: ABC123','Record Locator: XYZ789\n'+rows]
 ]){
  const r=intakeMessage(Buffer.from(head+'Subject: '+subject+'\nMessage-ID: <loc-'+i+'@agency.example>\n\n'+body),s,io);
  assert.deepEqual(r,{status:'held',reason:'ambiguous booking locator; no booking mutation'});
  assert.deepEqual(schedule(),prior);assert.equal(Object.values(io.state.bookings)[0],clock);
 }
 const q=parseItinerary('Record Locator: XYZ789\nBooking Reference: XYZ789\nUnited Airlines Confirmation Number: ABC123\n'+rows,'Trip',new Date(NOW));
 assert.equal(q.recordLocator,'XYZ789');assert.equal(q.conflictingRecordLocatorCount,0);
 assert.ok(!JSON.stringify(io.state).includes('XYZ789'));assert.ok(!JSON.stringify(io.state).includes('ABC123'));
 const real=setup({PILOT_REAL_MAILBOX_AUTHORIZED:'yes',MAILBOX_AUTHSERV_ID:'mx1.hostinger.example'});
 const noLocator=intakeMessage(Buffer.from(head+'Subject: Trip\nMessage-ID: <no-locator@agency.example>\n\n'+rows),real.s,real.io);
 assert.deepEqual(noLocator,{status:'held',reason:'no unique booking locator for authorized mailbox intake'});
 assert.deepEqual(real.schedule(),[]);
});

test('Sabre-style verified agency copy imports only schedule; no locator or traveler survives',()=>{
 const {s,run,index,schedule}=setup({MAILBOX_AUTHSERV_ID:'mx.agency.test'});
 assert.equal(s.user,'agency@travnr.com');
 const parsed=parseMail(raw('12-sabre-agency-copy.synthetic.eml'));
 assert.equal(senderVerified(parsed,s).ok,true);
 const result=run('12-sabre-agency-copy.synthetic.eml');
 assert.equal(result.status,'imported');assert.equal(result.flights,2);
 assert.deepEqual(schedule(),['AA1234 2026-12-22 STL-ORD 07:00','AA2345 2026-12-28 ORD-STL 09:15']);
 const data=readFileSync(index,'utf8');
 for(const x of ['XYZ456','Sample Person','test@example.invalid'])assert.ok(!data.includes(x));
});

test('exact-address agency allowlist cannot be borrowed through Reply-To or Sender',()=>{
 const {s}=setup({MAILBOX_AGENCY_SENDERS:'approved@agency.example',MAILBOX_AUTHSERV_ID:'mx1.hostinger.example'});
 const message=(from,extra='')=>parseMail(Buffer.from('Authentication-Results: mx1.hostinger.example; dkim=pass header.d=agency.example\r\nFrom: '+from+'\r\n'+extra+'Subject: Test\r\n\r\nTest'));
 const unapproved=message('other@agency.example','Reply-To: approved@agency.example\r\nSender: approved@agency.example\r\n');
 assert.equal(senderVerified(unapproved,s).ok,false);assert.equal(mightBeAgency(unapproved,s),false);
 assert.equal(senderVerified(message('approved@agency.example'),s).ok,true);
 assert.equal(mightBeAgency(message('approved@agency.example'),s),true);
});
