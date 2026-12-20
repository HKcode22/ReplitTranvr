// Replay only an immutable, previously fitted calibration challenger.
// No outcome input, model selection, promotion or live inference.
import {SHRINKAGE_SCHEMA,SHRINKAGE_ALPHAS} from './calibration-shrinkage.mjs';
import {FAMILY_NAMES} from './family-training.mjs';
import {reconcileResearchTargets} from './target-family-contract.mjs';
const prob=x=>typeof x==='number'&&Number.isFinite(x)&&x>=0&&x<=1;
const near=(a,b)=>Number.isFinite(a)&&Number.isFinite(b)&&Math.abs(a-b)<=1e-9;
const refuse=()=>{throw Error('Frozen shrinkage research metadata mismatch')};
export function verifyFrozenShrinkageReport(model,report){
 const present=FAMILY_NAMES.filter(n=>report.targets[n].frozenCalibrationShrinkage!==undefined||
  report.targets[n].shrinkageDevelopment!==undefined);
 if(!present.length)return null; // archived pre-shrinkage reports remain readable
 if(present.length!==FAMILY_NAMES.length||!model.calibrationStart)refuse();
 const verified={};
 for(const name of FAMILY_NAMES){
  const target=report.targets[name],fit=target.frozenCalibrationShrinkage,
   audit=target.shrinkageDevelopment;
  if(!fit||!audit||fit.schema!==SHRINKAGE_SCHEMA||
   fit.status!=='FROZEN_CALIBRATION_ONLY_RESEARCH_CHALLENGER'||
   fit.method!=='FIXED_GRID_BRIER_BLEND_TO_PRIOR_AFTER_INTERCEPT_CALIBRATION'||
   fit.customerReady!==false||fit.promotionAllowed!==false||fit.holdoutEvaluated!==false||
   fit.selectionMadeWithoutDevelopmentLabels!==true||fit.calibrationFitNotIndependentValidation!==true||
   fit.calibrationThrough!==model.trainThrough||
   !Number.isSafeInteger(fit.calibrationRows)||fit.calibrationRows<25||
   fit.calibrationRows>model.calibrationRows||
   !Number.isSafeInteger(fit.calibrationPositives)||fit.calibrationPositives<=0||
   fit.calibrationPositives>=fit.calibrationRows||
   !prob(fit.trainPrevalence)||fit.trainPrevalence<=0||fit.trainPrevalence>=1||
   !near(fit.trainPrevalence,target.trainPositives/target.trainedOn)||
   !SHRINKAGE_ALPHAS.includes(fit.selectedAlpha)||
   audit.schema!=='travnr-pilot-shrinkage-matched-development-audit-v1'||
   audit.status!=='RETROSPECTIVE_DEVELOPMENT_COMPARISON_NO_PROMOTION'||
   audit.rows!==target.comparedOn||audit.selectedAlphaFromCalibration!==fit.selectedAlpha||
   audit.calibrationThrough!==fit.calibrationThrough||audit.chosenOnLaterDevelopment!==false||
   audit.comparisonSameObservedRows!==true||audit.calibrationFitNotIndependentValidation!==true||
   audit.customerReady!==false||audit.promotionAllowed!==false||audit.holdoutEvaluated!==false||
   !near(audit.originalCalibratedModel?.brier,target.model.brier)||
   !near(audit.trainOnlyConstant?.brier,target.trainOnlyConstant.brier))refuse();
  const grid=fit.calibrationFitBrierByAlpha;
  if(!Array.isArray(grid)||grid.length!==SHRINKAGE_ALPHAS.length||
   grid.some((g,i)=>g?.alpha!==SHRINKAGE_ALPHAS[i]||!prob(g.brier)))refuse();
  let best=grid[0];
  for(const g of grid.slice(1))if(g.brier<best.brier-1e-12)best=g;
  if(best.alpha!==fit.selectedAlpha)refuse();
  verified[name]={alpha:fit.selectedAlpha,prior:fit.trainPrevalence};
 }
 return verified;
}
export function replayFrozenShrinkage(verified,scored){
 if(verified===null||scored.status==='ABSTAIN_TRAINING_SUPPORT')return null;
 const raw={cancellation:scored.cancelProbability,material_60:scored.directMaterialProbability,
  ...Object.fromEntries([15,30,60,120].map(n=>['operated_'+n,scored.rawOperatedExceedance?.[n]]))};
 const p={};
 for(const name of FAMILY_NAMES){
  const {alpha,prior}=verified[name]||{};
  if(!prob(raw[name])||!prob(prior)||!SHRINKAGE_ALPHAS.includes(alpha))refuse();
  p[name]=prior+alpha*(raw[name]-prior);
 }
 // Report the actual independently calibrated heads separately from the
 // monotone projection. The projected composition has NOT been validated.
 const levels=[15,30,60,120],v=levels.map(n=>p['operated_'+n]);
 const risk=reconcileResearchTargets({cancelProbability:p.cancellation,
  operatedDelayExceedance:Object.fromEntries(levels.map((n,i)=>[n,Math.min(...v.slice(0,i+1))])),
  directMaterialProbability:p.material_60});
 return {status:'FROZEN_CALIBRATION_REPLAY_RESEARCH_ONLY',rawShrinkageHeads:p,
  calibrationParameters:verified,projectedOperatedExceedance:Object.fromEntries(
   levels.map((n,i)=>[n,Math.min(...v.slice(0,i+1))])),
  projectedComposition:risk,projectionIndependentlyValidated:false,
  modelSelected:false,customerReady:false,liveForecast:false,holdoutEvaluated:false};
}
