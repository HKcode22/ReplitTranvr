// Dec 29: buildVerifiedList builds its registries packed (tail -> type index and year) to halve the
// start-up memory peak; every get() answer must match the row-object build.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildRegistry, buildPackedRegistry, compactRegistry, expandRegistry } from '../server/live/faa-registry.mjs';

const ACFTREF = 'CODE,MFR,MODEL,TYPE-ACFT,TYPE-ENG,AC-CAT,BUILD-CERT-IND,NO-ENG,NO-SEATS,AC-WEIGHT,SPEED,TC-DATA-SHEET,TC-DATA-HOLDER,\r\n' +
  '1384440,BOEING                        ,737-8H4            ,5,5,1,0,02,189,CLASS 3,0000,,,\r\n' +
  '2072704,EMBRAER S A                   ,ERJ 170-200 LR     ,5,5,1,0,02,088,CLASS 3,0000,,,\r\n' +
  '1384459,BOEING                        ,737-7H4            ,5,5,1,0,02,149,CLASS 3,0000,,,\r\n' +
  '1384460,BOEING                        ,737-7H4            ,5,5,1,0,02,149,CLASS 3,0000,,,\r\n';
const MASTER = '\uFEFFN-NUMBER,SERIAL NUMBER,MFR MDL CODE,ENG MFR MDL,YEAR MFR,TYPE REGISTRANT,NAME,\r\n' +
  '8815L,42531        ,1384440,52037,2021,3,SOUTHWEST AIRLINES CO,\r\n' +
  '401YX,17000434     ,2072704,41520,2013,3,REPUBLIC AIRWAYS INC,\r\n' +
  '700GS,1          ,1384459,52037,1998,3,SOUTHWEST AIRLINES CO,\r\n' +
  '701GS,1          ,1384460,52037,    ,3,SOUTHWEST AIRLINES CO,\r\n' +
  '900ZZ,1          ,9999999,52037,2001,3,NOBODY,\r\n' +
  '      ,1          ,1384440,52037,2001,3,NO NUMBER,\r\n' +
  '8815L,2          ,2072704,52037,1990,3,DUPLICATE,\r\n';
const DEREG = 'N-NUMBER,SERIAL-NUMBER,MFR-MDL-CODE,STATUS-CODE,NAME,YEAR-MFR,\r\n' +
  '777OLD,5          ,1384459,D,GONE,1997,\r\n8815L,9,2072704,D,EARLIER OWNER,1990,\r\n';

test('packed registries answer get() exactly as the row-object build, MASTER alone and with DEREG', () => {
  const p = buildPackedRegistry({ master: MASTER, acftref: ACFTREF, dereg: DEREG });
  for (const [packed, rows] of [[p.master, buildRegistry({ master: MASTER, acftref: ACFTREF })],
    [p.both, buildRegistry({ master: MASTER, acftref: ACFTREF, dereg: DEREG })]]) {
    assert.equal(packed.size, rows.size);
    for (const [tail, r] of rows) assert.deepEqual(packed.get(tail), r, tail);
    assert.equal(packed.get('N404NONE'), undefined);
    assert.deepEqual([...packed].map(([t]) => t), [...rows.keys()]);
    assert.deepEqual(compactRegistry(packed), compactRegistry(rows));
    const back = expandRegistry(compactRegistry(packed));
    for (const [tail, r] of rows) assert.deepEqual(back.get(tail), r);
  }
  assert.equal(p.master.has('N777OLD'), false);
  assert.equal(p.both.get('N777OLD').model, '737-7H4');
  assert.equal(p.both.get('N8815L').year, 2021);
  assert.equal(buildPackedRegistry({ master: MASTER, acftref: ACFTREF }).get('N900ZZ').mfr, null);
});
