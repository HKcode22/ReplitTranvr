// Local derived grade-pointer recovery, not independent provider truth.
import {isDeepStrictEqual} from 'node:util';
import {modelArtifactIdentity} from './grading.mjs';

export function recoverGradeReceipts(frozen,receipts,statuses,at,hashConflicts=new Set()){
 if(!Array.isArray(frozen)||!Array.isArray(receipts)||!statuses||typeof statuses!=='object'||Array.isArray(statuses)||
    !Number.isSafeInteger(at))throw Error('PILOT_GRADE_RECOVERY_INVALID_INPUT');
 const byHash=new Map(),gradeByHash=new Map(),held=new Set(hashConflicts);
 for(const s of frozen)if(typeof s?.hash==='string'&&s.hash&&!byHash.has(s.hash))byHash.set(s.hash,s);
 for(const g of receipts)if(typeof g?.hash==='string'&&g.hash){
  if(!gradeByHash.has(g.hash))gradeByHash.set(g.hash,[]);
  gradeByHash.get(g.hash).push(g);
 }
 const next=Object.assign(Object.create(null),statuses),recovered=[];
 const matching=(s,g)=>s.flightKey===g.flightKey&&s.horizon===g.horizon&&s.departure===g.departure&&
  Number.isFinite(s.scoredAt)&&s.scoredAt===g.scoredAt&&
  (s.modelVersion??null)===(g.modelVersion??null)&&modelArtifactIdentity(s)!==null&&
  modelArtifactIdentity(s)===modelArtifactIdentity(g)&&isDeepStrictEqual(s.score,g.score)&&
  Number.isSafeInteger(g.gradedAt)&&g.gradedAt>=s.scoredAt&&g.gradedAt<=at&&
  g.outcome&&typeof g.outcome==='object'&&['dot','cancel','material'].every(k=>[0,1,null,undefined].includes(g.outcome[k]))&&
  ['dot','cancel','material'].some(k=>[0,1].includes(g.outcome[k]));
 for(const [hash,gs] of gradeByHash){
  const s=byHash.get(hash),status=Object.hasOwn(next,hash)?next[hash]:undefined;
  if(held.has(hash)||!s||!gs.every(g=>matching(s,g))||
     !gs.every(g=>isDeepStrictEqual(g.outcome,gs[0].outcome))||
     (status!==undefined&&status!=='graded')){
   held.add(hash);continue;
  }
  if(status===undefined){next[hash]='graded';recovered.push(hash);}
 }
 // A mutable pointer with no retained grade cannot establish an outcome.
 for(const hash of Object.keys(next))if(next[hash]==='graded'&&!gradeByHash.has(hash))held.add(hash);
 // Preserve original status values on hold, but withhold derived coverage.
 const coverageStatuses=Object.assign(Object.create(null),next);
 for(const hash of held)delete coverageStatuses[hash];
 return {statuses:next,coverageStatuses,recovered,held};
}
