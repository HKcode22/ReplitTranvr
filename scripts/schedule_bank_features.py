"""Leakage-controlled scheduled-bank and calendar research features.
Fit schedule-frequency maps on earlier TRAIN schedules only. No outcomes,
comparison membership or hindsight source field is inspected.
BTS final schedules do NOT prove any real as-of T-minus schedule availability.
"""
import numpy as np
import pandas as pd

FIELDS=('carrier','origin','dest','route','month','dow','hour','hourbin','distancebin')
INPUT=('date',*FIELDS)
GROUPS=(('origin',),('origin','hour'),('origin','dow','hourbin'),
 ('carrier','origin','hour'),('carrier','origin','month'),
 ('dest','hour'),('route','hourbin'),('route','dow'),('route','month'),
 ('carrier','route','hourbin'))
def need(ok,why):
 if not ok:raise ValueError('FROZEN_SCHEDULE_BANK_REFUSED: '+why)
def safe(frame):
 need(isinstance(frame,pd.DataFrame) and set(INPUT)<=set(frame.columns),
  'schedule feature allowlist missing')
 f=frame[list(INPUT)].copy()
 need(f.notna().all().all(),'missing schedule fields')
 dates=pd.to_datetime(f.date,format='%Y-%m-%d',errors='coerce')
 need(dates.notna().all() and f.date.eq(dates.dt.strftime('%Y-%m-%d')).all(),
  'invalid service date')
 need(f[list(FIELDS)].apply(lambda x:x.map(lambda v:isinstance(v,str) and bool(v))).all().all(),
  'invalid normalized schedule tokens')
 need(f.route.eq(f.origin+'-'+f.dest).all(),'route identity mismatch')
 for field,lo,hi in [('month',1,12),('dow',0,6),('hour',0,23),('hourbin',0,5)]:
  v=pd.to_numeric(f[field],errors='coerce')
  need(v.notna().all() and v.between(lo,hi).all(),'invalid '+field)
 need(pd.to_numeric(f.month).eq(dates.dt.month).all(),'wrong month')
 # Original BTS normalizeFlight uses JavaScript UTC getUTCDay(): Sunday=0,
 # Monday=1, ... Saturday=6. pandas dt.dayofweek instead uses Monday=0.
 need(pd.to_numeric(f.dow).eq((dates.dt.dayofweek+1)%7).all(),
  'wrong weekday: JS Sunday-zero source encoding required')
 return f,dates

def train_only_schedule_bank(train,frame):
 fit,fit_date=safe(train)
 target,date=safe(frame)
 need(len(fit)>0,'empty training schedules')
 need(fit_date.min()>=pd.Timestamp('2024-09-01') and
  fit_date.max()<=pd.Timestamp('2025-12-31'),'training role crossed protected calendar')
 need(date.min()>=pd.Timestamp('2024-09-01') and
  date.max()<=pd.Timestamp('2026-06-30'),'comparison crossed protected calendar')
 out=pd.DataFrame(index=frame.index)
 for group in GROUPS:
  keys=list(group);code='_'.join(group)
  counts=fit.groupby(keys,sort=False).size()
  # One-column groupby produces a scalar Index; a MultiIndex of
  # one-tuples does NOT match and would silently zero the real counts.
  dest=target[keys[0]] if len(keys)==1 else pd.MultiIndex.from_frame(target[keys])
  values=counts.reindex(dest,fill_value=0).to_numpy(dtype='float32')
  out['bank_'+code+'_log_count']=np.log1p(values)
 origin=np.expm1(out['bank_origin_log_count'].to_numpy(dtype=np.float64))
 hour=np.expm1(out['bank_origin_hour_log_count'].to_numpy(dtype=np.float64))
 route=np.expm1(out['bank_route_hourbin_log_count'].to_numpy(dtype=np.float64))
 out['bank_origin_hour_share']=((hour+1)/(origin+24)).astype('float32')
 out['bank_route_peak_share']=((route+1)/(origin+6)).astype('float32')
 day=date.dt.dayofyear.to_numpy(dtype=np.float64)
 out['calendar_day_of_month']=date.dt.day.to_numpy(dtype='float32')
 out['calendar_year_sin']=np.sin(2*np.pi*day/365.25).astype('float32')
 out['calendar_year_cos']=np.cos(2*np.pi*day/365.25).astype('float32')
 out['calendar_iso_week']=date.dt.isocalendar().week.to_numpy(dtype='float32')
 need(len(out.columns)==16 and out.notna().all().all() and
  np.isfinite(out.to_numpy()).all(),'broken frozen schedule-only bank output')
 return out
