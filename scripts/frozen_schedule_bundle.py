"""Frozen, source-agnostic *research* feature maps for CatBoost portability.

Exports sufficient frozen aggregate counts for historical-rate, schedule-bank
and network features. Raw flights, identifiers, outcome rows and source tokens
are never exported. Does NOT authorize deployed T-minus flight inference,
airline-source rights, booking or model promotion.
"""
import json,hashlib
from pathlib import Path
import numpy as np
import pandas as pd
from compare_large_priority import GROUPS as HIST_GROUPS,FIELDS
from schedule_bank_features import GROUPS as BANK_GROUPS,safe
from schedule_holiday_features import lookup as calendar_features
from schedule_network_features import train_only_schedule_network

COUNTS={
 'origin':('origin',),'dest':('dest',),'carrier':('carrier',),
 'route':('route',),'carrier_origin':('carrier','origin'),
 'carrier_dest':('carrier','dest'),'carrier_route':('carrier','route')}
DISTINCT={
 'origin_dest':(('origin',),'dest'),
 'dest_origin':(('dest',),'origin'),
 'origin_carrier':(('origin',),'carrier'),
 'dest_carrier':(('dest',),'carrier'),
 'route_carrier':(('route',),'carrier')}
SCHEMA='travnr-pilot-frozen-schedule-aggregate-research-v1'
def require(ok,msg):
 if not ok:raise ValueError('FROZEN_BUNDLE_REFUSED: '+msg)
def key(parts):
 return json.dumps([str(v) for v in parts],ensure_ascii=True,separators=(',',':'))
def field_key(row,columns):
 return key([row[c] for c in columns])
def records(series):
 result={}
 for k,value in series.items():
  parts=k if isinstance(k,tuple) else (k,)
  name=key(parts)
  require(name not in result and np.isfinite(value) and value>=0,
   'duplicate/negative/non-finite original aggregate')
  result[name]=int(value)
 return result
def collect_counts(source,columns,distinct=None):
 group=source.groupby(list(columns),sort=False,dropna=False)
 return records(group[distinct].nunique() if distinct else group.size())
def freeze_bundle(ref,train,head,manifest):
 require(head in ('cancellation','material_60'),'unapproved head')
 require(isinstance(manifest,dict) and
  manifest.get('status')=='PILOT_EXPANDED_2024_SEASON_MATERIAL_CANCEL_RESEARCH_ONLY'
  and manifest.get('holdoutExported') is False and
  manifest.get('protectedApril2024Excluded') is True and
  manifest.get('julyOctober2026Excluded') is True,'source/protected cohort')
 # The group counts MUST come from historical train rows; per-head
 # cancellation/material rate counts MUST come from older reference rows.
 # This role distinction is a scientific contract, not interchangeable.
 source,ta=safe(train);a,tref=safe(ref)
 require(ta.min()>=pd.Timestamp('2024-09-01') and ta.max()<=pd.Timestamp('2025-12-31')
  and tref.min()>=pd.Timestamp('2024-01-01') and tref.max()<=pd.Timestamp('2024-03-31'),
  'reference or fitting calendar')
 require(ref.index.is_unique and train.index.is_unique,'duplicate source row indexes')
 require(head in ref.columns,'reference labels absent')
 label=pd.to_numeric(ref[head],errors='coerce')
 require(label.notna().any() and label.dropna().isin([0,1]).all(),'invalid reference labels')
 labeled=a.loc[label.notna()].copy()
 labeled[head]=label.loc[label.notna()].astype(int).to_numpy()
 prior=float(labeled[head].mean())
 require(0<prior<1,'two-class reference required')
 history={}
 for group in HIST_GROUPS:
  tag='_'.join(group)
  stats=labeled.groupby(list(group),sort=False)[head].agg(['size','sum'])
  history[tag]={'columns':list(group),'size':records(stats['size']),
    'positives':records(stats['sum'])}
 banks={'_'.join(g):{'columns':list(g),'count':collect_counts(source,g)}
   for g in BANK_GROUPS}
 counts={name:collect_counts(source,g) for name,g in COUNTS.items()}
 unique={name:collect_counts(source,g,u) for name,(g,u) in DISTINCT.items()}
 return {'schema':SCHEMA,'status':'FROZEN_AGGREGATES_HISTORICAL_RESEARCH_NO_LIVE_FORECAST',
  'head':head,'staticFields':list(FIELDS),'sourceCodeSha':manifest['codeSha'],
  'sourceMonthHashes':[{'month':s['month'],'sha256':s['sha256']}
    for s in manifest['sources']],
  'referenceRows':int(len(a)),'trainSchedules':int(len(source)),
  'referenceThrough':'2024-03-31','trainedThrough':'2025-12-31',
  'prior':prior,'history':history,'bank':banks,
  'networkCounts':counts,'networkDistinct':unique,
  'outcomeRowsExported':False,'futureSourceUsedForMaps':False,
  'customerReady':False,'asOfQualified':False,'promotionAllowed':False}
def materialize(bundle,flight,variant):
 require(bundle.get('schema')==SCHEMA and bundle.get('status')==
  'FROZEN_AGGREGATES_HISTORICAL_RESEARCH_NO_LIVE_FORECAST' and
  bundle.get('customerReady') is False and bundle.get('asOfQualified') is False,
  'unsafe/unauthorized bundle')
 require(variant in ('history','bank','network','holiday'),'unsupported feature variant')
 require(isinstance(flight,dict) and set(flight)=={'date',*FIELDS},
  'explicit anonymous schedule input required')
 frame=pd.DataFrame([flight]);f,t=safe(frame);row=flight
 require(t.min()>=pd.Timestamp('2024-09-01') and
  t.max()<=pd.Timestamp('2026-06-30'),'source study calendar only, no real flight')
 features={k:str(row[k]) for k in FIELDS}
 prior=bundle['prior']
 for group in HIST_GROUPS:
  tag='_'.join(group);g=bundle['history'][tag];k=field_key(row,g['columns'])
  n=g['size'].get(k,0);pos=g['positives'].get(k,0)
  require(isinstance(n,int) and isinstance(pos,int) and 0<=pos<=n,
   'invalid frozen history count')
  features['hist_'+tag+'_log_n']=np.float32(np.log1p(n))
  features['hist_'+tag+'_risk']=np.float32((pos+50*prior)/(n+50))
 if variant!='history':
  def bank(group):
   name='_'.join(group);g=bundle['bank'][name]
   n=g['count'].get(field_key(row,g['columns']),0)
   require(isinstance(n,int) and n>=0,'invalid bank count')
   return n
  for group in BANK_GROUPS:
   features['bank_'+'_'.join(group)+'_log_count']=np.log1p(np.float32(bank(group)))
  origin=np.expm1(np.float64(features['bank_origin_log_count']))
  hour=np.expm1(np.float64(features['bank_origin_hour_log_count']))
  route=np.expm1(np.float64(features['bank_route_hourbin_log_count']))
  features['bank_origin_hour_share']=np.float32((hour+1)/(origin+24))
  features['bank_route_peak_share']=np.float32((route+1)/(origin+6))
  d=t.iloc[0]
  features['calendar_day_of_month']=np.float32(d.day)
  ordinal=d.dayofyear
  features['calendar_year_sin']=np.float32(np.sin(2*np.pi*ordinal/365.25))
  features['calendar_year_cos']=np.float32(np.cos(2*np.pi*ordinal/365.25))
  features['calendar_iso_week']=np.float32(d.isocalendar().week)
 if variant in ('network','holiday'):
  def ncount(name):
   value=bundle['networkCounts'][name].get(field_key(row,COUNTS[name]),0)
   require(isinstance(value,int) and value>=0,'invalid network count')
   return value
  def distinct(name):
   g,_=DISTINCT[name]
   value=bundle['networkDistinct'][name].get(field_key(row,g),0)
   require(isinstance(value,int) and value>=0,'invalid distinct count')
   return value
  for name,dkey in [('origin_distinct_dest','origin_dest'),
   ('dest_distinct_origin','dest_origin'),('origin_distinct_carrier','origin_carrier'),
   ('dest_distinct_carrier','dest_carrier'),('route_distinct_carrier','route_carrier')]:
   features['net_'+name]=np.float32(np.log1p(distinct(dkey)))
  o=ncount('origin');d=ncount('dest');c=ncount('carrier')
  co=ncount('carrier_origin');cd=ncount('carrier_dest');cr=ncount('carrier_route');r=ncount('route')
  for name,num,den in [('carrier_origin_share',co,o),('carrier_destination_share',cd,d),
   ('carrier_route_of_carrier_share',cr,c),('route_of_origin_share',r,o),
   ('carrier_route_market_share',cr,r),('origin_of_carrier_share',co,c)]:
   features['net_'+name]=np.float32((num+1)/(den+2))
 if variant=='holiday':
  h=calendar_features(frame).iloc[0]
  for name,value in h.items():features[name]=np.float32(value)
 cols=list(FIELDS)+[
  v for g in HIST_GROUPS for v in ('hist_'+'_'.join(g)+'_log_n','hist_'+'_'.join(g)+'_risk')]
 if variant!='history':
  cols+=['bank_'+'_'.join(g)+'_log_count' for g in BANK_GROUPS]
  cols+=['bank_origin_hour_share','bank_route_peak_share','calendar_day_of_month',
   'calendar_year_sin','calendar_year_cos','calendar_iso_week']
 if variant in ('network','holiday'):
  cols+=['net_origin_distinct_dest','net_dest_distinct_origin',
   'net_origin_distinct_carrier','net_dest_distinct_carrier','net_route_distinct_carrier',
   'net_carrier_origin_share','net_carrier_destination_share',
   'net_carrier_route_of_carrier_share','net_route_of_origin_share',
   'net_carrier_route_market_share','net_origin_of_carrier_share']
 if variant=='holiday':cols+=list(calendar_features(frame).columns)
 require(set(cols)==set(features) and len(cols)==len(features),
  'frozen materialized feature names differ from trained candidate')
 return pd.DataFrame([[features[k] for k in cols]],columns=cols)
def write_bundle(path,object):
 raw=json.dumps(object,sort_keys=True,separators=(',',':'),allow_nan=False)+'\n'
 Path(path).write_text(raw)
 return hashlib.sha256(raw.encode()).hexdigest()
