"""Public-calendar-only holiday proximity research for US BTS flights.

A holiday's date is knowable before flight departure. Only the original
scheduled service date is accepted; no actual departure, weather, flight
performance, customer itinerary, future review population or source label.
Retrospective BTS schedule availability at T-minus is still unverified.
"""
from datetime import date,timedelta
from bisect import bisect_left,bisect_right
import calendar
import numpy as np
import pandas as pd
from pandas.tseries.holiday import USFederalHolidayCalendar
from schedule_bank_features import safe

COLUMNS=('cal_federal_today','cal_federal_within_three_days',
 'cal_days_to_next_federal_30','cal_days_since_previous_federal_30',
 'cal_day_after_federal','cal_thanksgiving_signed_window',
 'cal_thanksgiving_return_sunday','cal_christmas_distance_14',
 'cal_new_year_distance_14','cal_independence_distance_14',
 'cal_memorial_labor_distance_14')
def thanksgiving(year):
 thursdays=[week[calendar.THURSDAY] for week in calendar.monthcalendar(year,11)
   if week[calendar.THURSDAY]]
 return date(year,11,thursdays[3])
def weekday_in_month(year,month,weekday,first):
 days=[week[weekday] for week in calendar.monthcalendar(year,month) if week[weekday]]
 return date(year,month,days[0] if first else days[-1])
def nearest_day(d,years,month,day):
 return min(abs((d-date(y,month,day)).days) for y in years)
def lookup(frame):
 _,dates=safe(frame)
 if dates.empty or dates.min()<pd.Timestamp('2024-09-01') or    dates.max()>pd.Timestamp('2026-06-30'):
  raise ValueError('HOLIDAY_SCHEDULE_REFUSED: unapproved comparison calendar')
 years=range(dates.min().year-1,dates.max().year+2)
 federal=sorted({x.date() for x in USFederalHolidayCalendar().holidays(
  start=f'{dates.min().year-1}-01-01',end=f'{dates.max().year+1}-12-31')})
 fed=set(federal)
 def one(d):
  i=bisect_left(federal,d)
  j=bisect_right(federal,d)
  before=(d-federal[j-1]).days if j else 30
  after=(federal[i]-d).days if i<len(federal) else 30
  nearest=min(abs((d-federal[max(0,i-1)]).days),
    abs((d-federal[min(i,len(federal)-1)]).days))
  thanks=min((d-thanksgiving(y)).days for y in years
    if abs((d-thanksgiving(y)).days)<=7) if any(
      abs((d-thanksgiving(y)).days)<=7 for y in years) else 8
  return (
   int(d in fed),int(nearest<=3),min(30,after),min(30,before),
   int(d-timedelta(days=1) in fed),
   thanks,
   int(any(d==thanksgiving(y)+timedelta(days=3) for y in years)),
   min(14,nearest_day(d,years,12,25)),
   min(14,nearest_day(d,years,1,1)),
   min(14,nearest_day(d,years,7,4)),
   min(14,min(
    min(abs((d-weekday_in_month(y,5,calendar.MONDAY,False)).days),
     abs((d-weekday_in_month(y,9,calendar.MONDAY,True)).days))
    for y in years)))
 datestr=frame.date.to_numpy()
 mapping={d:one(date.fromisoformat(d)) for d in set(datestr)}
 m=pd.DataFrame.from_dict(mapping,orient='index',columns=COLUMNS,dtype='float32')
 values=m.reindex(datestr).to_numpy(dtype='float32')
 out=pd.DataFrame(values,columns=COLUMNS,index=frame.index)
 if out.shape!=(len(frame),len(COLUMNS)) or not np.isfinite(values).all():
  raise ValueError('HOLIDAY_SCHEDULE_REFUSED: incomplete public calendar')
 return out
