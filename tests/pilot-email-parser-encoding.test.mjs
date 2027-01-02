// Audit: quoted-printable emails with non-ASCII characters. Made-up itinerary.
import test from 'node:test';
import assert from 'node:assert/strict';
import { parseBookingEmail } from '../server/booking/parse-email.mjs';

const SECRET = 's'.repeat(40);
const text = ['TUE, JAN 12, 2027 - Saint Louis (STL) to Denver (DEN) - Confirmed', 'Southwest Airlines (WN) 1234', 'DEPART: 9:00 AM — STL', 'ARRIVE: 10:30 AM — DEN'].join('\r\n');
const quoted = s => [...Buffer.from(s, 'utf8')].map(b => b === 13 || b === 10 || (b >= 32 && b < 127 && b !== 61) ? String.fromCharCode(b) : '=' + b.toString(16).toUpperCase().padStart(2, '0')).join('');
const email = (encoding, body) => `Content-Type: text/plain; charset=utf-8\r\nContent-Transfer-Encoding: ${encoding}\r\n\r\n${body}\r\n`;

for (const [encoding, body] of [['8bit', text], ['base64', Buffer.from(text).toString('base64')], ['quoted-printable', quoted(text)]])
  test(`an itinerary with a long dash is read when sent as ${encoding}`, () => {
    const out = parseBookingEmail(email(encoding, body), { secret: SECRET });
    assert.equal(out.flights[0].departureLocal, '09:00'); assert.equal(out.flights[0].origin, 'STL');
  });

test('a broken byte sequence is still refused', () => {
  assert.throws(() => parseBookingEmail(email('quoted-printable', quoted(text).replace('=E2=80=94', '=E2=28')), { secret: SECRET }), /Invalid UTF-8|ambiguous/);
});
