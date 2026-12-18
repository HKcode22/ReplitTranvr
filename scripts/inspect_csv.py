#!/usr/bin/env python3
"""Read-only preview of a local BTS CSV. Does not download or train."""
import argparse
import csv
from pathlib import Path
p=argparse.ArgumentParser(description=__doc__)
p.add_argument("csv_file",type=Path)
p.add_argument("--rows",type=int,default=5)
a=p.parse_args()
if not 1<=a.rows<=20:p.error("--rows must be 1..20")
features=["FlightDate","Reporting_Airline","Origin","Dest","CRSDepTime","Distance"]
labels=["Cancelled","DepDelay","DepDel15"]
post=["Tail_Number","DepTime","WheelsOff","WheelsOn","AirTime","ArrDelay"]
with a.csv_file.open(newline="",encoding="utf-8-sig") as f:
    reader=csv.DictReader(f)
    print("File:",a.csv_file)
    print("Column count:",len(reader.fieldnames or []))
    print("All columns:",", ".join(x for x in (reader.fieldnames or []) if x))
    selected=features+labels+post
    writer=csv.writer(__import__("sys").stdout)
    print("Selected fields: first 6 are schedule inputs; remaining are retrospective evidence, NOT predictors.")
    writer.writerow(selected)
    for i,row in enumerate(reader):
        if i>=a.rows:break
        writer.writerow([row.get(k,"[COLUMN ABSENT]") for k in selected])
