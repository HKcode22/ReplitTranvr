import test from 'node:test';
import assert from 'node:assert/strict';
import { mergeLegs, depStateAt, arrStateAt, outcomeOf } from '../server/live/normalize.mjs';
import { inboundState } from '../server/live/inputs.mjs';

const M=60_000, T=Date.parse('2026-12-22T16:10:00Z');
const schedule=T-80*M;
const leg={key:'WN901|STL|2026-12-22',flight:'WN901',carrier:'WN',
  origin:'STL',dest:'DEN',originTz:'UTC',destTz:'UTC',
  schedDep:schedule,schedArr:schedule+45*M,
  status:'Scheduled',cancelled:false,diverted:false,
  actDep:null,actArr:null,seenAt:schedule-10*M};
const target={...leg,key:'WN902|DEN|2026-12-22',flight:'WN902',
  origin:'DEN',dest:'STL',schedDep:T+100*M,schedArr:T+215*M,seenAt:T};

test('a future actual in early provider response cannot be laundered by a later blank board',()=>{
  const event=schedule+25*M;
  const premature={...leg,actDep:event,taxiOutMin:20,seenAt:schedule-10*M};
  const later={...leg,actDep:null,status:'Departed',seenAt:schedule+45*M};
  for(const pair of [[premature,later],[later,premature]]){
    const z=mergeLegs(pair)[0];
    assert.equal(z.actDep,null);
    assert.equal(z.taxiOutMin,null);
    assert.equal(z.seenAt,later.seenAt);
    assert.equal(depStateAt(z,T).unknown,true);
  }
  const x=inboundState(target,[...mergeLegs([premature,later]),target],T);
  assert.equal(x.inboundDelayMin,0);
  assert.equal(x.sourceUncertain,true);
});

test('later independently re-reported departure actual becomes valid evidence',()=>{
  const event=schedule+25*M;
  const early={...leg,actDep:event,seenAt:schedule-5*M};
  const valid={...leg,actDep:event,status:'Departed',seenAt:event+M};
  const z=mergeLegs([early,valid])[0];
  assert.equal(z.actDep,event);
  assert.equal(depStateAt(z,T).bad,1);
  assert.equal(z.seenAt,valid.seenAt);
  const laterNull={...leg,actDep:null,status:'Departed',seenAt:event+2*M};
  const carried=mergeLegs([valid,laterNull])[0];
  assert.equal(carried.actDep,event);
  assert.equal(depStateAt(carried,T).bad,1);
});

test('arrival event cannot move backwards in source time through same-identity board merge',()=>{
  const arrEvent=leg.schedArr+20*M;
  const early={...leg,actArr:arrEvent,status:'Arrived',seenAt:leg.schedArr-5*M};
  const late={...leg,actArr:null,status:'Arrived',seenAt:arrEvent+5*M};
  const z=mergeLegs([early,late])[0];
  assert.equal(z.actArr,null);
  assert.equal(arrStateAt(z,T).unknown,true);
  assert.equal(outcomeOf(z),null);
  const verified=mergeLegs([early,{...late,actArr:arrEvent}])[0];
  assert.equal(verified.actArr,arrEvent);
  assert.equal(arrStateAt(verified,T).bad,1);
  assert.equal(outcomeOf(verified).dot,1);
});

test('source documents and invalid raw legs are not modified when merged',()=>{
  const raw={...leg,actDep:leg.schedDep+30*M,taxiOutMin:15,
    seenAt:leg.schedDep-20*M};
  const before=JSON.stringify(raw);
  const z=mergeLegs([raw])[0];
  assert.equal(JSON.stringify(raw),before);
  assert.equal(z.actDep,null);
  assert.equal(z.taxiOutMin,null);
});

test('real prior actual after its own receipt is carried only for same route and schedule',()=>{
  const event=schedule+16*M;
  const observed={...leg,actDep:event,seenAt:event+M};
  const newer={...leg,actDep:null,status:'Departed',seenAt:event+2*M};
  assert.equal(mergeLegs([observed,newer])[0].actDep,event);
  const revised={...newer,schedDep:newer.schedDep+M};
  const z=mergeLegs([observed,revised])[0];
  assert.equal(z.identityConflict,true);
  assert.equal(z.actDep,null);
  assert.equal(outcomeOf(z),null);
});
