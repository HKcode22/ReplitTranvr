# Averages frozen prediction files (same flights) into one file; hashes the result.
import sys, hashlib, pandas as pd
out, files = sys.argv[1], sys.argv[2:]
K = ["flight_date", "carrier", "flight", "origin", "dest", "dep_min"]
b = None
for i, f in enumerate(files):
    d = pd.read_parquet(f)[K + ["p"]].rename(columns={"p": f"p{i}"})
    b = d if b is None else b.merge(d, on=K, how="inner")
b["p"] = b[[f"p{i}" for i in range(len(files))]].mean(axis=1)
b[K + ["p"]].to_parquet(out, index=False)
print(hashlib.sha256(open(out, "rb").read()).hexdigest(), out, len(b))
