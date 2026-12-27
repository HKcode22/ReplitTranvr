# Cache the BTS columns needed for round-2 add-on inputs (history only; outcomes used strictly as of earlier days).
import pandas as pd, glob, zipfile, io, numpy as np
C=['FlightDate','Reporting_Airline','Tail_Number','Flight_Number_Reporting_Airline','Origin','Dest','CRSDepTime','CRSArrTime',
   'CRSElapsedTime','ActualElapsedTime','DepDelay','ArrDelay','ArrDel15','Cancelled','Diverted','TaxiOut','TaxiIn']
parts=[]
for z in sorted(glob.glob('data/bts_early/*.zip')):
    with zipfile.ZipFile(z) as zf:
        n=[x for x in zf.namelist() if x.endswith('.csv')][0]
        parts.append(pd.read_csv(zf.open(n),usecols=C,dtype={'Tail_Number':str},low_memory=False))
for f in sorted(glob.glob('data/csv/bts_*.csv')):
    parts.append(pd.read_csv(f,usecols=C,dtype={'Tail_Number':str},low_memory=False))
d=pd.concat(parts,ignore_index=True); del parts
d=d.rename(columns=dict(zip(C,['flight_date','carrier','tail','flight_num','origin','dest','crs_dep_time','crs_arr_time','crs_elapsed','act_elapsed',
           'dep_delay','arr_delay','arr15','cancelled','diverted','taxi_out','taxi_in'])))
d['flight_date']=pd.to_datetime(d.flight_date)
for c in ['crs_elapsed','act_elapsed','dep_delay','arr_delay','arr15','cancelled','diverted','taxi_out','taxi_in']: d[c]=d[c].astype('float32')
d['dis']=((d.cancelled>0)|(d.diverted>0)|(d.arr15>0)).astype('int8')
for c in ['carrier','tail','origin','dest']: d[c]=d[c].astype('category')
d.to_parquet('data/raw_all.parquet',index=False); print(d.shape, d.flight_date.min(), d.flight_date.max())
