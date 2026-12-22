#!/usr/bin/env python3
"""Cache BTS delay-cause minutes and cancellation codes for every month, keyed like raw_all. History inputs only (lagged)."""
import zipfile, glob, numpy as np, pandas as pd
use = ["FlightDate", "Reporting_Airline", "Flight_Number_Reporting_Airline", "Origin", "Dest", "CRSDepTime",
       "CancellationCode", "CarrierDelay", "WeatherDelay", "NASDelay", "LateAircraftDelay"]
parts = []
for f in sorted(glob.glob('data/bts_early/*.zip') + glob.glob('data/bts/*.zip')):
    z = zipfile.ZipFile(f); n = [x for x in z.namelist() if x.endswith('.csv')][0]
    b = pd.read_csv(z.open(n), usecols=use, low_memory=False, dtype={"CancellationCode": str})
    t = b.CRSDepTime.astype(int)
    p = pd.DataFrame({"flight_date": pd.to_datetime(b.FlightDate), "carrier": b.Reporting_Airline.astype(str), "flight_num": b.Flight_Number_Reporting_Airline.astype(np.int64),
                      "origin": b.Origin.astype(str), "dest": b.Dest.astype(str), "dep_min": ((t // 100) * 60 + t % 100).astype(np.int64),
                      "ccode": b.CancellationCode.fillna("").astype(str)})
    for c in ["CarrierDelay", "WeatherDelay", "NASDelay", "LateAircraftDelay"]: p[c] = b[c].astype(np.float32)
    parts.append(p); print(f, len(p), flush=True)
C = pd.concat(parts, ignore_index=True).drop_duplicates(["flight_date", "carrier", "flight_num", "origin", "dest", "dep_min"], keep=False)
C.to_parquet('data/causes.parquet', index=False); print('WROTE', len(C))
