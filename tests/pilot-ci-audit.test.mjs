import test from 'node:test';
import assert from 'node:assert/strict';
import {auditWorkflowHistory,markdown} from '../scripts/pilot-ci-audit.mjs';
const t=n=>new Date(Date.parse('2026-12-20T00:00:00Z')+60000*n).toISOString();
const r=(id,name,status,conclusion,born,duration)=>({id,name,status,conclusion,
 head_sha:'a'.repeat(40),head_branch:'pilot',created_at:t(born),
 run_started_at:t(born),updated_at:t(born+duration)});
test('separate long failed, recovered, cancelled and running workflow states',()=>{
 const a=auditWorkflowHistory([r(1,'Original 34 month','completed','failure',1,104),
  r(2,'Original 34 month','completed','success',200,90),
  r(3,'Separate training','completed','failure',400,1),
  r(4,'Source builder','in_progress',null,410,0),
  r(5,'Cancelled model','completed','cancelled',420,2)],{totalCount:5});
 assert.deepEqual(a.counts,{success:1,failure:2,cancelled:1,active:1,other:0});
 assert.equal(a.long.length,2);assert.equal(a.long[0].lifecycleMin,104);
 assert.deepEqual(a.recovered[0].olderFailures,[1]);
 assert.equal(a.unresolved.length,2);assert.equal(a.active.length,1);
 assert.equal(a.originalPeerModelFitSecondsMeasured,false);
 assert.match(markdown(a),/not fitting CPU/i);
});
test('input order invariant; pagination remains partial and different workflows not healed',()=>{
 const rows=[r(3,'Other algorithm','completed','failure',1,1),
   r(4,'Research source','completed','success',2,1)];
 assert.deepEqual(auditWorkflowHistory(rows,{totalCount:600}),auditWorkflowHistory(rows.reverse(),{totalCount:600}));
 assert.equal(auditWorkflowHistory(rows,{totalCount:600}).partial,true);
 assert.equal(auditWorkflowHistory(rows).recovered.length,0);
});
test('bad source timestamps, duplicate runs, wrong branch, bad SHA, unknown conclusion fail closed',()=>{
 const a=r(1,'Research model','completed','success',1,2);
 for(const x of [[a,a],[{...a,head_branch:'main'}],[{...a,head_sha:'x'}],
  [{...a,status:'completed',conclusion:null}],[{...a,updated_at:t(0)}],[{...a,name:'bad\nname'}]])
  assert.throws(()=>auditWorkflowHistory(x),/PILOT_CI_AUDIT_REFUSED/);
});
