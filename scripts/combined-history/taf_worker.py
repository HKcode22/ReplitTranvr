# Extra worker for Murtada's taf_fetch.py: same URL and output files, different order (reverse or middle-out). Skips files already present.
import os, subprocess, sys, time
import pandas as pd
wx, mode = sys.argv[1], sys.argv[2]
idmap = pd.read_csv(os.path.join(wx, "id_map.csv")).fillna("")
pairs = list(zip(idmap["bts"], idmap["archive"]))
if mode == "rev": pairs = pairs[::-1]
elif mode == "mid": h = len(pairs)//2; pairs = pairs[h:] + pairs[:h]
for bts, arch in pairs:
    path = os.path.join(wx, f"taf_{bts}.csv")
    if os.path.exists(path): continue
    st = arch if len(arch) == 4 else "K" + arch
    tmp = path + ".part"
    subprocess.run(["curl", "-s", "--max-time", "300", "-o", tmp,
        f"https://mesonet.agron.iastate.edu/cgi-bin/request/taf.py?station={st}&sts=2025-09-29T00:00Z&ets=2026-11-02T00:00Z&fmt=csv"])
    if os.path.exists(path): os.remove(tmp); continue
    os.rename(tmp, path); time.sleep(2)
print("done", mode)
