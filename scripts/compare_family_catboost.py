#!/usr/bin/env python3
"""Same-cleaned-source, six-head CatBoost study. Strictly retrospective.
Jan 2024 fit / Feb intercept-only calibration / March comparison / April SEALED.
No model promotion, live flight alerts, new provider or traveler data.
"""
import argparse,hashlib,json
from collections import defaultdict
from datetime import date as civil_date
from pathlib import Path
import numpy as np
from catboost import CatBoostClassifier
from scipy.special import expit,logit
from sklearn.metrics import roc_auc_score,average_precision_score

HEADS=("cancellation","operated_15","operated_30","operated_60","operated_120","material_60")
FIELDS=("carrier","origin","dest","route","month","dow","hour","hourbin","distancebin")
PARAMS=dict(iterations=240,depth=6,learning_rate=0.06,l2_leaf_reg=6,
  loss_function="Logloss",thread_count=2,random_seed=20261219,verbose=False,
  allow_writing_files=False)
def require(ok,reason):
 if not ok: raise ValueError("CATBOOST_COHORT_REFUSED: "+reason)
def binary_labels(values):
 y=np.asarray(values)
 # Validate BEFORE narrowing: 0.9, 256 and other invalid values can
 # become apparently legitimate 0/1 labels in an int8 cast.
 require(y.ndim==1 and y.size>0 and y.dtype.kind in "biuf" and
         np.isin(y,[0,1]).all(),"unknown labels")
 return y.astype(np.int8,copy=False)

def probability_vector(values):
 p=np.asarray(values)
 require(p.ndim==1 and p.size>0 and p.dtype.kind in "biuf" and
         np.isfinite(p).all() and ((p>=0)&(p<=1)).all(),"invalid scores")
 return p.astype(float,copy=False)

def matched_binary_scores(y,p):
 y=binary_labels(y);p=probability_vector(p)
 require(p.shape==y.shape,"unmatched scores and labels")
 return y,p

def metrics(y,p):
 y,p=matched_binary_scores(y,p)
 # Only logarithms require clipping; Brier, ranking and reliability
 # should retain exact probabilities, including legitimate 0 and 1.
 logp=np.clip(p,1e-8,1-1e-8)
 n=len(y);count=int(y.sum());ece=0.0;bins=[]
 for k in range(10):
  mask=(p>=k/10)&(p<(k+1)/10) if k<9 else (p>=k/10)&(p<=1)
  m=int(mask.sum())
  if m:
   predicted=float(p[mask].mean());observed=float(y[mask].mean())
   ece+=(m/n)*abs(predicted-observed)
   bins.append(dict(bin=k,rows=m,predicted=predicted,observed=observed))
 return dict(rows=n,positives=count,prevalence=count/n,
  brier=float(np.mean((p-y)**2)),
  logLoss=float(np.mean(-y*np.log(logp)-(1-y)*np.log1p(-logp))),
  rocAuc=float(roc_auc_score(y,p)) if 0<count<n else None,
  averagePrecision=float(average_precision_score(y,p)) if count else None,
  ece=float(ece),reliabilityBins=bins)
def calibrate(calprob,caly,comparisonprob):
 y,cp=matched_binary_scores(caly,calprob)
 dp=probability_vector(comparisonprob)
 cp=np.clip(cp,1e-6,1-1e-6);dp=np.clip(dp,1e-6,1-1e-6)
 # Native Python sum(np.int8) can overflow at 128 events: use an int64 accumulator.
 require(len(y)>=10 and 0<int(np.sum(y,dtype=np.int64))<len(y),
  "calibration classes missing")
 logs=logit(cp);target=float(np.mean(y))
 lo,hi=-20.,20.
 for _ in range(64):
  m=(lo+hi)/2.
  if float(expit(logs+m).mean())<target:lo=m
  else:hi=m
 shift=(lo+hi)/2.
 return expit(logit(dp)+shift),float(shift)
def review(dates,identities,labels,node,cat):
 dates=np.asarray(dates);ids=np.asarray(identities)
 y,node=matched_binary_scores(labels,node);_,cat=matched_binary_scores(y,cat)
 require(dates.shape==ids.shape==y.shape and len(set(ids.tolist()))==len(y),"ranking vectors unmatched or duplicated")
 outcome=[]
 for frac in (.05,.1,.2):
  reviewed=captured_node=captured_cat=0;expected=0.;days=0
  for date in sorted(set(dates.tolist())):
   ix=np.flatnonzero(dates==date);k=int(np.ceil(len(ix)*frac))
   order_node=sorted(ix,key=lambda i:(-float(node[i]),str(ids[i])))
   order_cat=sorted(ix,key=lambda i:(-float(cat[i]),str(ids[i])))
   captured_node+=int(y[order_node[:k]].sum())
   captured_cat+=int(y[order_cat[:k]].sum())
   reviewed+=k;expected+=k*float(y[ix].mean());days+=1
  outcome.append(dict(capacityFraction=frac,comparisonRows=len(y),materialEvents=int(y.sum()),
   calendarDays=days,reviewed=reviewed,nodeCaptured=captured_node,catboostCaptured=captured_cat,
   nodeRecall=captured_node/int(y.sum()) if y.sum() else None,
   catboostRecall=captured_cat/int(y.sum()) if y.sum() else None,
   catboostFalseReviews=reviewed-captured_cat,uniformRandomExpectedCaptured=expected,
   noPromotion=True))
 return outcome
def paired_day_ci(dates,y,node,cat,replicates=320):
 y,node=matched_binary_scores(y,node);_,cat=matched_binary_scores(y,cat)
 dates=np.asarray(dates)
 require(dates.shape==y.shape and type(replicates) is int and replicates>0,
         "paired date blocks unmatched or invalid replicates")
 # A malformed value must not create an apparent independent service day.
 for value in dates:
  require(isinstance(value,str),"invalid service date block")
  try: parsed=civil_date.fromisoformat(value)
  except ValueError: raise ValueError("CATBOOST_COHORT_REFUSED: invalid service date block") from None
  require(parsed.isoformat()==value,"invalid service date block")
 # Do not let zip silently truncate a candidate or date vector.
 blocks=defaultdict(lambda:[0,0.0])
 for date,t,p,q in zip(dates,y,node,cat):
  v=blocks[date];v[0]+=1;v[1]+=(float(q)-t)**2-(float(p)-t)**2
 require(len(blocks)>=7,"fewer than seven comparison service dates")
 daylist=[blocks[k] for k in sorted(blocks)]
 random=np.random.default_rng(20261219);estimates=[]
 for _ in range(replicates):
  inds=random.integers(len(daylist),size=len(daylist))
  n=sum(daylist[i][0] for i in inds);loss=sum(daylist[i][1] for i in inds)
  estimates.append(loss/n)
 return dict(status="PAIRED_DEVELOPMENT_DAY_BOOTSTRAP_DESCRIPTIVE",
  dateBlocks=len(blocks),replicates=replicates,catboostMinusNodeBrierPoint=
    float(np.mean((np.asarray(cat)-np.asarray(y))**2-(np.asarray(node)-np.asarray(y))**2)),
  interval95=[float(np.percentile(estimates,2.5)),float(np.percentile(estimates,97.5))],
  notProspective=True,noPromotion=True)
def main():
 ap=argparse.ArgumentParser();ap.add_argument("cohort",type=Path)
 ap.add_argument("node_report",type=Path);args=ap.parse_args()
 root=args.cohort
 manifest=json.loads((root/"cohort.json").read_text())
 base=json.loads(args.node_report.read_text())
 require(manifest.get("status")=="DEVELOPMENT_SOURCE_COHORT_ONLY","source cohort missing")
 require(manifest.get("holdoutOutcomes")=="SEALED" and manifest.get("holdoutExported") is False,
  "protected April outcomes included")
 require(base["cohort"].get("holdout",{}).get("outcomes")=="SEALED" and
  base.get("featureVariant")=="BASELINE_9","baseline is not frozen")
 require(manifest["sourceSha256"]==base["sourceSha256"] and
  manifest["sourceAudit"]==base["sourceAudit"],"source SHA or cleaning audit differs")
 require(manifest["cohort"]["train"]==base["cohort"]["train"] and
  manifest["cohort"]["calibration"]==base["cohort"]["calibration"] and
  manifest["cohort"]["comparison"]==base["cohort"]["comparison"] and
  manifest["cohort"]["sealed"]==base["cohort"]["holdout"]["rows"],"split mismatch")
 counts=defaultdict(int);X=[];split=[];dates=[];ids=[];labels={k:[] for k in HEADS}
 node={k:[] for k in HEADS}
 for line in (root/"development.jsonl").open():
  r=json.loads(line)
  part=r.get("split");date=r.get("date")
  require(part in ["train","calibration","comparison"],"bad partition")
  require((part=="train" and "2024-01-01"<=date<="2024-01-31") or
    (part=="calibration" and "2024-02-01"<=date<="2024-02-29") or
    (part=="comparison" and "2024-03-01"<=date<="2024-03-31"),"bad chronological date")
  f=r.get("fields",{})
  require(set(f)==set(FIELDS) and f["route"]==f["origin"]+"-"+f["dest"],"forbidden schedule column")
  q=r.get("labels",{})
  require(set(q)==set(HEADS) and all(v is None or type(v)==int and v in (0,1) for v in q.values()),
   "bad known-label family eligibility")
  s=r.get("nodeReference")
  require((part=="comparison")==(s is not None),"scores outside March or missing")
  if s is not None:
   require(set(s)==set(HEADS) and all(type(v) in (int,float) and np.isfinite(v) and 0<=v<=1 for v in s.values()),
     "invalid exact same-cohort Node reference")
  X.append([str(f[k]) for k in FIELDS]);split.append(part)
  dates.append(date);ids.append(r.get("identity"));counts[part]+=1
  for k in HEADS:
   labels[k].append(q[k]);node[k].append(s[k] if s else None)
 require(all(counts[k]==manifest["cohort"][k] for k in ("train","calibration","comparison")),
  "manifest rows not matched")
 require(len(ids)==len(set(ids)),"same service repeated across partitions")
 X=np.asarray(X,dtype=object);split=np.asarray(split);dates=np.asarray(dates)
 results={};materialNode=materialCat=materialY=materialDates=materialIds=None
 (root/"models").mkdir(exist_ok=True)
 for k in HEADS:
  y=np.asarray(labels[k],dtype=object)
  train=(split=="train")&np.fromiter((v is not None for v in y),dtype=bool)
  cal=(split=="calibration")&np.fromiter((v is not None for v in y),dtype=bool)
  dev=(split=="comparison")&np.fromiter((v is not None for v in y),dtype=bool)
  yt=np.asarray(y[train],dtype=np.int8);yc=np.asarray(y[cal],dtype=np.int8)
  ye=np.asarray(y[dev],dtype=np.int8)
  ref=np.asarray([v for v,isdev in zip(node[k],dev) if isdev],dtype=float)
  expected=base["targets"][k]
  eligibility=manifest["familyEligibility"][k]
  require(len(yt)==expected["trainedOn"]==eligibility["train"] and
    len(yc)==eligibility["calibration"] and
    len(ye)==expected["comparedOn"]==eligibility["comparison"] and
    int(ye.sum())==expected["comparisonPositives"],"target denominator mismatch "+k)
  require(0<yt.sum()<len(yt) and 0<yc.sum()<len(yc) and 0<ye.sum()<len(ye),
   "both classes required "+k)
  nodeMetrics=metrics(ye,ref)
  require(abs(nodeMetrics["brier"]-expected["model"]["brier"])<1e-8,
   "Node baseline score parity failed "+k)
  model=CatBoostClassifier(**PARAMS)
  model.fit(X[train],yt,cat_features=list(range(len(FIELDS))))
  pcal=model.predict_proba(X[cal])[:,1]
  praw=model.predict_proba(X[dev])[:,1]
  scored,shift=calibrate(pcal,yc,praw)
  catMetrics=metrics(ye,scored)
  path=root/"models"/(k+".cbm")
  model.save_model(str(path))
  hashvalue=hashlib.sha256(path.read_bytes()).hexdigest()
  metricsD=dict(node=nodeMetrics,catboost=catMetrics,
    deltaBrierCatboostMinusNode=catMetrics["brier"]-nodeMetrics["brier"],
    catboostMinusTrainConstantBrier=catMetrics["brier"]-expected["trainOnlyConstant"]["brier"],
    pairedDateBrierDifference=paired_day_ci(dates[dev],ye,ref,scored),
    trainRows=len(yt),calibrationRows=len(yc),developmentRows=len(ye),
    calibrationInterceptShift=shift,modelSha256=hashvalue,
    method="Fixed CatBoost 240xdepth6 Jan train; Feb intercept-only calibration; March evaluation",
    customerReady=False)
  results[k]=metricsD
  if k=="material_60":
   materialNode=ref;materialCat=scored;materialY=ye;materialDates=dates[dev];materialIds=np.asarray(ids)[dev]
 cap=review(materialDates,materialIds,materialY,materialNode,materialCat)
 result=dict(status="AUTHENTIC_BTS_SAME_COHORT_CATBOOST_DEVELOPMENT_ONLY",
  sourceSha256=manifest["sourceSha256"],
  cohort=manifest["cohort"],sourceAudit=manifest["sourceAudit"],
  modelParameters=PARAMS,sixFamilies=results,materialReview=cap,
  holdoutOutcomesEvaluated=False,modelServingChanged=False,
  independentTMinusQualified=False,customerReady=False,automaticPromotionAllowed=False,
  limitations=["BTS retrospective schedule is not a genuine T-minus snapshot",
   "Only Jan fit and Feb calibration, March is exposed development",
   "April outcomes SEALED, no future generalization claim",
   "CatBoost categorical statistics fit only on Jan; Feb labels fit intercept only",
   "No approved fare, waiver, booking or live provider integration"])
 (root/"catboost-report.json").write_text(json.dumps(result,indent=2)+"\n")
 print("CATBOOST_2024_SIX_HEAD_SAME_COHORT_RESEARCH_PASS")
 for name,v in results.items():print(name,"Node Brier",round(v["node"]["brier"],6),
  "CatBoost Brier",round(v["catboost"]["brier"],6),
  "CatBoost AUC",round(v["catboost"]["rocAuc"],5))
 print("MATERIAL_REVIEW",json.dumps(cap))
if __name__=="__main__":main()
