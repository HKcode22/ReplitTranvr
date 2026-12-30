// Six-hour candidate evidence, not an independent source, rights or promotion attestation.
const HEADS=['dot','cancel','material'];
const SHA=/^[a-f0-9]{64}$/;
const probability=v=>Number.isFinite(v)&&v>=0&&v<=1;
export function exactShadow6Horizon(bundle){
 const found=bundle?.horizons?.filter(h=>h?.hours===6);
 if(!Array.isArray(found)||found.length!==1)throw Error('PILOT_SHADOW_6H_EXACT_HORIZON_REQUIRED');
 const heads=found[0].heads;
 if(!heads||Object.keys(heads).length!==3||HEADS.some(k=>!Array.isArray(heads[k])||!heads[k].length||
    heads[k].some(c=>!Array.isArray(c?.meta?.features)||!c.meta.features.length||
      c.meta.features.some(n=>typeof n!=='string'||!n))))throw Error('PILOT_SHADOW_6H_THREE_HEADS_REQUIRED');
 return found[0];
}
export function shadow6Binding(bundle,identity){
 exactShadow6Horizon(bundle);
 if(typeof bundle.manifest?.version!=='string'||!bundle.manifest.version||
    identity?.version!==bundle.manifest.version||typeof identity.artifactSetSha256!=='string'||
    !SHA.test(identity.artifactSetSha256))throw Error('PILOT_SHADOW_6H_ARTIFACT_IDENTITY_REQUIRED');
 return {evidenceVersion:'travnr-shadow-6h-artifact-v1',horizonHours:6,
  modelArtifactSetSha256:identity.artifactSetSha256,model:identity.version,
  independentlyQualified:false,promotionAllowed:false};
}
export function shadow6ScoreState(score,gaps){
 if(!Array.isArray(gaps)||gaps.some(g=>typeof g!=='string'))throw Error('PILOT_SHADOW_6H_GAPS_INVALID');
 if(gaps.length)return {scoreStatus:'INCOMPLETE_SOURCE_INPUTS',abstain:true};
 if(score?.horizonHours!==6||typeof score.abstain!=='boolean'||!HEADS.every(h=>probability(score[h])))
    throw Error('PILOT_SHADOW_6H_INVALID_SCORE');
 return {scoreStatus:score.abstain?'ABSTAINED_RESEARCH_ONLY':'SCORED_RESEARCH_ONLY',
  p:Object.fromEntries(HEADS.map(k=>[k,score[k]])),abstain:score.abstain};
}
// Refuse legacy unbound records, missing/invalid scores and explicit abstentions.
// A valid record is still only retrospective/prospective research evidence.
export function gradeableShadow6(rec){
 return rec?.schema==='travnr-shadow-6h-score-v1'&&rec.evidenceVersion==='travnr-shadow-6h-artifact-v1'&&
   rec.horizonHours===6&&typeof rec.model==='string'&&rec.model.length>0&&
   typeof rec.modelArtifactSetSha256==='string'&&SHA.test(rec.modelArtifactSetSha256)&&
   rec.independentlyQualified===false&&rec.promotionAllowed===false&&rec.scoreStatus==='SCORED_RESEARCH_ONLY'&&
   rec.abstain===false&&Array.isArray(rec.gaps)&&rec.gaps.length===0&&
   rec.p&&Object.keys(rec.p).length===3&&HEADS.every(h=>probability(rec.p[h]))&&
   Number.isSafeInteger(rec.scoredAt)&&Number.isSafeInteger(rec.departure)&&
   rec.departure>rec.scoredAt&&Number.isFinite(rec.hoursLeft)&&rec.hoursLeft>5.75&&rec.hoursLeft<=6&&
   Math.abs((rec.departure-rec.scoredAt)/3600000-rec.hoursLeft)<1e-7&&
   Number.isSafeInteger(rec.scheduledArrival)&&rec.scheduledArrival>rec.departure;
}
