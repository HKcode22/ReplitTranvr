import test from 'node:test';
import assert from 'node:assert/strict';
import {normalizeFlight} from '../server/ml/model.mjs';
import {seasonalTrainingRow,SEASON_MONTHS} from '../scripts/export-seasonal-training.mjs';
const sample=(date,cancel='0',delay='60')=>normalizeFlight({
 FlightDate:date,Reporting_Airline:'AA',Flight_Number_Reporting_Airline:'51',
 Origin:'STL',Dest:'BOS',CRSDepTime:'0615',Cancelled:cancel,
 DepDelay:delay,DepDel15:cancel==='0'?'1':''
});
test('precutoff monthly seasons are fixed, sorted and contain never April 2024',()=>{
 assert.deepEqual(SEASON_MONTHS,['2023-02','2023-05','2023-08','2023-11']);
 for(const month of SEASON_MONTHS){
  const x=seasonalTrainingRow(sample(month+'-15'));
  assert.equal(x.split,'seasonal_train');
  assert.equal(x.labels.material_60,1);
  assert.equal('nodeReference' in x,false);
 }
});
test('seasonal train refuses future, April and out-of-period or attacker fields',()=>{
 for(const date of ['2024-04-15','2024-05-15','2024-01-15','2023-12-15']){
  assert.throws(()=>seasonalTrainingRow(sample(date)),/Only 2023 pre-cutoff/);
 }
 const x=sample('2023-05-15');
 assert.throws(()=>seasonalTrainingRow({...x,tokens:[...x.tokens,'Tail_Number:N99']}),/nine-token/);
});
