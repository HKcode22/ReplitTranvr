import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync,readFileSync,statSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {mailboxSettings,intakeMessage,readState,readMailboxTrips,writeMailboxTrips} from '../server/booking/mailbox/intake.mjs';
import {rulesCheck} from '../server/booking/rules-engine.mjs';
import {publicResult} from '../server/booking/rules-routes.mjs';

// Integration is strictly fictional; never calls IMAP or an airline API.
test('Raya synthetic Travelport itinerary safely reaches Mahid advisor rules and back to agency-only confirmation',()=>{
 const root=mkdtempSync(join(tmpdir(),'pilot-team-mailbox-rules-'));
 try {
  const path=join(root,'fake-mailbox-trips.json');
  const cfg=mailboxSettings({BOOKING_IMPORT_KEY:'T'.repeat(50),
   MAILBOX_AGENCY_SENDERS:'agency.example',MAILBOX_AGENCY_WORDS:'Example Agency',
   PILOT_MAILBOX_TRIPS:path,PILOT_MAILBOX_STATE:join(root,'state.json')});
  assert.equal(cfg.realMailboxAuthorized,false);
  let trips=readMailboxTrips(cfg.tripsPath);
  const io={now:Date.parse('2026-12-19T18:00:00Z'),state:readState(cfg.statePath),
   readTrips:()=>trips,writeTrips:next=>{trips=next;writeMailboxTrips(cfg.tripsPath,next);}};
  const sample=readFileSync(new URL('../examples/mailbox/04-smartpoint-terminal.synthetic.eml',import.meta.url));
  const imported=intakeMessage(sample,cfg,io);
  assert.equal(imported.status,'imported');
  assert.equal(imported.flights,3);
  const onDisk=readFileSync(path,'utf8');
  for(const secret of ['XYZ789','Alex Sample','River','jordan@','Ticket number','BOOKING_IMPORT_KEY']){
   assert.ok(!onDisk.includes(secret),'Disallow traveler/booking source value '+secret);
  }
  assert.equal(statSync(path).mode & 0o777,0o600);
  const trip=readMailboxTrips(cfg.tripsPath)[0];
  assert.equal(trip.flights[0].source,'booking-mailbox');
  assert.equal(trip.flights[0].scheduleVersion,'EMAIL_AT_IMPORT_NOT_ORIGINAL_T_MINUS');
  assert.equal(trip.flights[0].status,'UNVERIFIED');
  // Entirely invented policy inputs. No real inventory, refund, PNR or waiver.
  const check={
   affectedFlight:0,
   disruption:{kind:'predicted_disruption',status:'predicted',cause:'weather'},
   ticket:{validatingCarrier:'DL',ticketStock:'006',issueDate:'2026-12-01',
    fareBrand:'Main Cabin',cabin:'economy',ticketType:'published',totalPaidUsd:320,merchantOfRecord:'airline'},
   client:'washu',agency:'travelplex',
   options:[{id:'FAKE-OPTION',priceUsd:450,segments:[{
    carrier:'DL',flightNumber:'2046',date:'2026-12-23',
    origin:'EWR',dest:'ATL',departureLocal:'06:00',arrivalLocal:'08:35'}]}]
  };
  const response=rulesCheck(trip,check,'2026-12-19T18:00:00Z');
  assert.equal(response.ok,true,JSON.stringify(response.errors??[]));
  assert.equal(response.status,'ADVISOR_ONLY_AGENT_VERIFIES');
  const shown=publicResult(response.result);
  assert.equal(shown.federal.refundRight,'agent_must_verify');
  assert.equal(shown.options.length,1);
  assert.equal(shown.options[0].verdict,'agent_must_verify');
  assert.equal(shown.options[0].money.costToCompanyUsd,null);
  assert.deepEqual(shown.matchedWaiverIds,[]);
  assert.deepEqual(shown.options[0].pnrNotes,[]);
  assert.equal(readFileSync(path,'utf8'),onDisk,'Advisor policy never mutates the source trip');
  const canceled=readFileSync(new URL('../examples/mailbox/03-viewtrip-cancelled.synthetic.eml',import.meta.url));
  assert.equal(intakeMessage(canceled,cfg,io).status,'cancelled');
  assert.equal(readMailboxTrips(cfg.tripsPath).length,0);
 } finally {rmSync(root,{recursive:true,force:true});}
});
