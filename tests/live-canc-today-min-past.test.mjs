import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildInput } from '../server/live/inputs.mjs';
import { settings } from '../server/live/feed.mjs';

// Dec 30: the leak-fixed training counts a cancel in x_o/x_oc/x_d_canc_today only once its scheduled
// departure is 60+ min before T. LIVE_CANC_TODAY_MIN_PAST=60 makes live do the same; off by default.
const M = 60_000, T = Date.parse('2026-12-22T15:30:00Z');
const target = { key: 'WN999|STL|2026-12-22', flight: 'WN999', carrier: 'WN', origin: 'STL', dest: 'DEN', originTz: 'UTC', destTz: 'UTC',
  schedDep: T + 120 * M, schedArr: T + 225 * M, seenAt: T - 5 * M, status: 'Scheduled' };
const leg = (n, depMin, extra) => ({ ...target, key: `WN${n}|STL|2026-12-22`, flight: `WN${n}`, schedDep: T + depMin * M, schedArr: T + (depMin + 100) * M, seenAt: T - 2 * M, ...extra });
const network = [
  leg(1, -200, { status: 'Departed' }),
  leg(2, -90, { status: 'Canceled', cancelled: true }),  // 90 min before T: counts under both rules
  leg(3, -30, { status: 'Canceled', cancelled: true }),  // 30 min before T: only the original rule counts it
  leg(4, -20, { status: 'Departed' }),
];
const run = ctx => buildInput({ T, target, network, log: [], covered: () => true, ...ctx }).input.extra.x_o_canc_today;

test('off by default: both witnessed cancels count', () => {
  const a = run({}), b = run({ cancTodayMinPastMin: 0 });
  assert.equal(a, b);
});

test('at 60 min, a cancel 30 min before T counts as not cancelled, the denominator unchanged', () => {
  const off = run({}), on = run({ cancTodayMinPastMin: 60 });
  assert.ok(on < off, `${on} < ${off}`);
  const rc = (c, n) => (c + 0.2) / (n + 10);
  assert.ok(Math.abs(off - rc(2, 4)) < 1e-12, `off ${off}`);
  assert.ok(Math.abs(on - rc(1, 4)) < 1e-12, `on ${on}`);
});

test('the feed reads the switch and passes it to the inputs', () => {
  const src = readFileSync(new URL('../server/live/feed.mjs', import.meta.url), 'utf8');
  assert.match(src, /LIVE_CANC_TODAY_MIN_PAST/);
  assert.match(src, /cancTodayMinPastMin: cfg\.cancTodayMinPastMin/);
});

test('exact 60-minute past-departure boundary counts source-observed cancellation at -60 but not -59',()=>{
 const at60=leg(60,-60,{status:'Canceled',cancelled:true});
 const at59=leg(59,-59,{status:'Canceled',cancelled:true});
 const original=buildInput({T,target,network:[at60,at59],log:[],covered:()=>true}).input.extra;
 const strict=buildInput({T,target,network:[at60,at59],log:[],covered:()=>true,cancTodayMinPastMin:60}).input.extra;
 const rc=(c,n)=>(c+.2)/(n+10);
 assert.ok(Math.abs(original.x_o_canc_today-rc(2,2))<1e-12);
 assert.ok(Math.abs(strict.x_o_canc_today-rc(1,2))<1e-12);
 assert.ok(Math.abs(strict.x_oc_canc_today-rc(1,2))<1e-12);
 // No destination departures can be inferred from these origin-only legs.
 assert.ok(Math.abs(strict.x_d_canc_today-rc(0,0))<1e-12);
});

test('future receiver timestamp and uncertain cancellation never become earlier known source evidence',()=>{
 const witnessed=leg(61,-65,{status:'Canceled',cancelled:true,seenAt:T-1*M});
 const future=leg(62,-100,{status:'Canceled',cancelled:true,seenAt:T+M});
 const uncertain=leg(63,-100,{status:'CanceledUncertain',cancelled:true,cancelUncertain:true});
 const rc=(c,n)=>(c+.2)/(n+10);
 const actual=buildInput({T,target,network:[witnessed,future,uncertain],
   log:[],covered:()=>true,cancTodayMinPastMin:60}).input.extra;
 assert.ok(Math.abs(actual.x_o_canc_today-rc(1,1))<1e-12);
 assert.ok(Math.abs(actual.x_oc_canc_today-rc(1,1))<1e-12);
 const withoutWitness=buildInput({T,target,network:[future,uncertain],
   log:[],covered:()=>true,cancTodayMinPastMin:60}).input.extra;
 assert.ok(Math.abs(withoutWitness.x_o_canc_today-rc(0,0))<1e-12);
});

test('missing airport-board coverage stays unknown rather than synthetic zero-cancellation risk',()=>{
 const observed=leg(64,-90,{status:'Canceled',cancelled:true});
 const missing=buildInput({T,target,network:[observed],log:[],covered:()=>false,
   cancTodayMinPastMin:60});
 assert.equal(missing.input.extra.x_o_canc_today,null);
 assert.equal(missing.input.extra.x_oc_canc_today,null);
 assert.equal(missing.input.extra.x_d_canc_today,null);
 assert.ok(missing.missing.includes('origin board'));
 assert.ok(missing.missing.includes('destination departure board'));
});

test('new threshold is opt-in, rejects nonfinite/out-of-range values and cannot silently change default model feature semantics',()=>{
 assert.equal(settings({}).cancTodayMinPastMin,0);
 assert.equal(settings({LIVE_CANC_TODAY_MIN_PAST:'60'}).cancTodayMinPastMin,60);
 for(const unsafe of ['-1','601','Infinity','NaN','not-approved']){
  assert.equal(settings({LIVE_CANC_TODAY_MIN_PAST:unsafe}).cancTodayMinPastMin,0,unsafe);
 }
 assert.equal(settings({LIVE_CANC_TODAY_MIN_PAST:'59.8'}).cancTodayMinPastMin,59);
});
