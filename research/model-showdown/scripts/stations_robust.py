# Builds data/wx/stations.csv exactly as Murtada's weather_fetch.stations() does, with retries on slow/truncated downloads.
import json, os, subprocess, sys, time
import pandas as pd
out = sys.argv[1]
NETS = ("AK AL AR AZ CA CO CT DE FL GA GU HI IA ID IL IN KS KY LA MA MD ME MI MN MO MS MT NC ND NE NH "
        "NJ NM NV NY OH OK OR PA PR RI SC SD TN TX UT VA VI VT WA WI WV WY").split()
rows = []
for net in NETS:
    for t in range(6):
        r = subprocess.run(["curl", "-sS", "-m", "240", f"https://mesonet.agron.iastate.edu/geojson/network/{net}_ASOS.geojson"], capture_output=True)
        try:
            feats = json.loads(r.stdout).get("features", []); break
        except Exception:
            time.sleep(10 * (t + 1))
    else:
        print("FAILED", net, flush=True); continue
    for f in feats:
        pr = f.get("properties", {})
        rows.append({"sid": pr.get("sid") or f.get("id"), "tzname": pr.get("tzname"), "network": net})
    print(net, len(feats), flush=True)
df = pd.DataFrame(rows).dropna().drop_duplicates("sid")
df.to_csv(os.path.join(out, "stations.csv"), index=False); print("stations", len(df))
