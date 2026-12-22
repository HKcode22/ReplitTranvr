import test from 'node:test';
import assert from 'node:assert/strict';
import {buildAlert,deliveries,emailText,reasons,suggestedCause} from '../server/live/alerts.mjs';
const leg={key:'fake-leg',flight:'EX123',carrier:'EX',marketing:'EX',
 origin:'STL',dest:'ATL',schedDep:Date.parse('2026-12-23T20:00:00Z')};
const base={dot:.2,material:.1,cancel:.02,horizonHours:6};
const alert=(score=base,input=null)=>buildAlert({trip:null,flightIndex:0,leg,
 score,input,scoredAt:Date.parse('2026-12-23T14:00:00Z')});

test('NORMAL with unqualified source data never says no action is required',()=>{
 const s={...base,coverageByHead:Object.fromEntries(['dot','material','cancel'].map(k=>[
 k,{share:1,explicitInputShare:.95,implicitDefaultNames:['inbound_bucket']}]))};
 const a=alert(s);
 assert.equal(a.level,'normal');assert.equal(a.lowData,true);
 assert.ok(a.actions.some(t=>/verify current airline status manually/i.test(t)));
 assert.ok(!a.actions.includes('No action needed now.'));
 assert.equal(a.researchOnly,true);
 assert.equal(a.qualifiedLivePrediction,false);
});
test('ALERT_EMAIL_MODE send cannot dispatch unqualified historical probability',()=>{
 const a=alert({...base,dot:.9,material:.6,cancel:.3});
 assert.equal(a.level,'act');
 const d=deliveries(null,a,{mode:'send',now:100000});
 assert.deepEqual(d.map(x=>[x.channel,x.send]),[['screen',undefined],['email',false]]);
 assert.match(d[1].heldReason,/NO_SOURCE_OR_PARTNER_RIGHTS/);
 assert.match(emailText(a).text,/Historical research only/);
 assert.equal(deliveries({level:'act',emailedAt:99999},a,{mode:'send',now:100000}).length,1);
});
test('FAA weather and predecessor facts are suggestions, not confirmed operational data',()=>{
 const input={origin:'STL',dest:'ATL',inboundBucket:'prev_cancelled',
  extra:{z_o_gs:1,z_o_nws_winter:3},weather:{wxfo:{ts:true}},counts:{}};
 const a=alert({...base,dot:.9,material:.6,cancel:.2},input);
 assert.ok(a.reasons.some(x=>x.includes('winter weather')));
 assert.ok(a.reasons.every(x=>x.startsWith('Unverified historical source: ')));
 assert.ok(a.reasons.every(x=>x.includes('Confirm with current airline')));
 assert.ok(!a.reasons.some(x=>x.startsWith('FAA ground stop in effect')));
 assert.equal(suggestedCause(input),'weather');
 assert.equal(a.rulesCheck,null);
});
test('invalid denominator or predecessor minutes cannot create NaN reason or false fact',()=>{
 const input={origin:'STL',dest:'ATL',inboundBucket:'left_60_120',inboundDelayMin:NaN,
  counts:{o_today:{n:20,bad:21}},extra:{z_o_gs:'1'}};
 assert.deepEqual(reasons(input),[]);
 assert.deepEqual(reasons({...input,counts:{o_today:{n:20}},inboundDelayMin:Infinity}),[]);
 const ok=reasons({...input,inboundDelayMin:72,counts:{o_today:{n:20,bad:8}},extra:{}});
 assert.ok(ok.some(x=>x.includes('72 minutes')));
 assert.ok(ok.some(x=>x.includes('40%')));
 assert.ok(!JSON.stringify(ok).includes('NaN'));
});
