// Dec 31: an unsigned FEA/FCA route advisory (no SIGNATURE, no DCCOPS footer) no longer marks the
// whole FAA feed incomplete when LIVE_FAA_UNSIGNED_FEA=on. Every other unsigned page still fails closed.
import test from 'node:test';
import assert from 'node:assert/strict';
import { unsignedFeaPage, faaUnsignedFeaOn, fetchAdvisories } from '../server/live/faa.mjs';

const fea = ['ATCSCC ADVZY 015 DCC 12/31/2026 FEA RMD', 'RAW TEXT:', 'NAME: MTEG_SOUTH_LIMITED:ZMA_TO_MTEG_LIMITED_RQD',
  'CONSTRAINED AREA: ZMA', 'VALID: FEA ENTRY TIME FROM 311400 TO 312100', 'ZFP RUMFO JUELE'];

test('an unsigned FEA page of that day and number with no program qualifies', () => {
  assert.equal(unsignedFeaPage(fea, '2026-12-31', 15), true);
  assert.equal(unsignedFeaPage(fea, '2026-12-30', 15), false);
  assert.equal(unsignedFeaPage(fea, '2026-12-31', 16), false);
});

test('a signed page, a non-FEA page or a page naming a program does not qualify', () => {
  assert.equal(unsignedFeaPage([...fea, 'SIGNATURE: 26/12/31 06:12'], '2026-12-31', 15), false);
  assert.equal(unsignedFeaPage(['ATCSCC ADVZY 015 ORD/ZAU 12/31/2026 CDM GROUND STOP', 'CTL ELEMENT: ORD'], '2026-12-31', 15), false);
});

test('the switch is off by default', () => {
  assert.equal(faaUnsignedFeaOn({}), false);
  assert.equal(faaUnsignedFeaOn({ LIVE_FAA_UNSIGNED_FEA: 'on' }), true);
});

const list = day => `<html>ATCSCC ADVISORIES FOR ${day}<table><tr><td><a href="/adv/adv_otherdis?adv_date=12312026&advn=15">15</a></td><td>FEA</td></tr></table></html>`;
const page = `<pre>${fea.join('\n')}</pre>`;
const fakeFetch = async url => ({ ok: true, status: 200, headers: new Map(), text: async () => /adv_list/.test(url) ? (/2026-12-31/.test(url) ? list('2026-12-31') : '') : page });

test('end to end: off fails the feed, on reads it complete', async () => {
  const T = Date.parse('2026-12-31T07:30:00Z');
  const off = await fetchAdvisories(T, { fetch: fakeFetch, receivedAt: () => T, unsignedFea: false });
  const on = await fetchAdvisories(T, { fetch: fakeFetch, receivedAt: () => T, unsignedFea: true });
  assert.ok(off.failed >= 1);
  assert.equal(on.unsignedFeaSkipped, 1);
  assert.equal(on.failed, off.failed - 1);
});
