"""Frozen historical scheduled-service network, never a live aircraft graph.

All counts and distinct-group statistics are computed from the earlier fitting
schedules. No outcomes, forecast revisions, final tails, external labels,
comparison flight population, or actual arrival/departure times are accepted.
"""
import numpy as np
import pandas as pd
from schedule_bank_features import FIELDS,safe

def need(ok,msg):
 if not ok:raise ValueError('SCHEDULE_NETWORK_REFUSED: '+msg)
def group_lookup(source,target,keys,distinct=None):
 columns=list(keys)
 if distinct:
  statistic=source.groupby(columns,sort=False)[distinct].nunique()
 else:
  statistic=source.groupby(columns,sort=False).size()
 index=target[columns[0]] if len(columns)==1 else pd.MultiIndex.from_frame(target[columns])
 return statistic.reindex(index,fill_value=0).to_numpy(dtype='float64')

def train_only_schedule_network(train,frame):
 fit,tfit=safe(train);target,ttarget=safe(frame)
 need(len(fit)>=1 and tfit.min()>=pd.Timestamp('2024-09-01') and
  tfit.max()<=pd.Timestamp('2025-12-31'),'training protected or missing')
 need(ttarget.min()>=pd.Timestamp('2024-09-01') and
  ttarget.max()<=pd.Timestamp('2026-06-30'),'comparison protected or missing')
 def c(*keys):return group_lookup(fit,target,keys)
 def u(keys,unique):return group_lookup(fit,target,keys,unique)
 origin=c('origin');dest=c('dest');carrier=c('carrier');route=c('route')
 carrier_origin=c('carrier','origin');carrier_dest=c('carrier','dest')
 carrier_route=c('carrier','route')
 out=pd.DataFrame(index=frame.index)
 for name,values in [
  ('net_origin_distinct_dest',u(('origin',),'dest')),
  ('net_dest_distinct_origin',u(('dest',),'origin')),
  ('net_origin_distinct_carrier',u(('origin',),'carrier')),
  ('net_dest_distinct_carrier',u(('dest',),'carrier')),
  ('net_route_distinct_carrier',u(('route',),'carrier'))]:
  out[name]=np.log1p(values).astype('float32')
 for name,num,den in [
  ('net_carrier_origin_share',carrier_origin,origin),
  ('net_carrier_destination_share',carrier_dest,dest),
  ('net_carrier_route_of_carrier_share',carrier_route,carrier),
  ('net_route_of_origin_share',route,origin),
  ('net_carrier_route_market_share',carrier_route,route),
  ('net_origin_of_carrier_share',carrier_origin,carrier)]:
  out[name]=((num+1)/(den+2)).astype('float32')
 need(len(out.columns)==11 and out.notna().all().all() and
  np.isfinite(out.to_numpy()).all(),'invalid network features')
 return out
