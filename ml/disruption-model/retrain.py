"""Monthly retrain of the disruption models.

Run it once a month, after the government (BTS) publishes a new month of
on-time data, usually 2 to 3 months after the month ends. It:

  1. finds the newest published month and downloads any month in the
     training window (the last 12 months) that isn't on disk yet;
  2. adds weather reports and airport forecasts for the new days to the
     weather folder (Iowa State Mesonet archive);
  3. trains a new model for each time window, testing on the newest month,
     which it does not train on;
  4. scores the newest month with the shipped model and the new one, on the
     same flights;
  5. replaces a shipped model only when the new one flags disrupted flights
     better (higher hit rate in the riskiest 10%, and an AUC no more than
     0.002 lower), keeping a copy of the old files;
  6. runs check_parity.ts and puts the old files back if it fails;
  7. writes a short report.

It never commits or pushes; look at the report and the diff, then commit.
A full run takes about two hours (the weather archive limits request speed,
so the weather top-up takes about an hour) and needs about 12 GB of memory
(one window at a time). Run from anywhere:

    python3 -I ml/disruption-model/retrain.py --bts-dir BTS_DIR --wx-dir WX_DIR --work WORK_DIR

Add --export-tracked to first export travnr's own tracked flights
(export_tracked.ts, from the published app's database when the
TRACKED_DATABASE_URL secret is set) and train on them too; if the export
fails, the retrain goes on without them.

Options: --dry-run (everything but replacing files), --skip-download (use
what is on disk), --test-month YYYY-MM (instead of the newest published),
--horizons 2,24 (only some windows). A run that stops part way can be started
again with the same --work folder; finished trainings are kept.
"""
from __future__ import annotations

import argparse
import glob
import json
import os
import shutil
import subprocess
import sys
import zipfile
from datetime import date, datetime, timezone

import re

import pandas as pd

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.abspath(os.path.join(HERE, "..", ".."))
MODELS = os.path.join(REPO, "server", "lib", "disruption", "trainedModel", "models")
NAMES = {0.5: "30min", 1.0: "1h", 2.0: "2h", 6.0: "6h", 24.0: "24h"}
BTS_URL = ("https://transtats.bts.gov/PREZIP/"
           "On_Time_Reporting_Carrier_On_Time_Performance_1987_present_{y}_{m}.zip")
CURL = ["curl", "-sS", "--http1.1", "--tlsv1.2"]
AUC_SLACK = 0.002
TRACKED_MIN = 1000      # tracked test flights needed before they can block a replacement
TRACKED_AUC_SLACK = 0.005


def log(*a):
    print(datetime.now().strftime("%H:%M:%S"), *a, flush=True)


# ---------- months and downloads ----------

def month_add(ym: tuple[int, int], k: int) -> tuple[int, int]:
    i = ym[0] * 12 + (ym[1] - 1) + k
    return i // 12, i % 12 + 1


def ym_str(ym) -> str:
    return f"{ym[0]}-{ym[1]:02d}"


def zip_path(bts_dir, ym) -> str:
    return os.path.join(bts_dir, f"{ym[0]}_{ym[1]}.zip")


def published(ym) -> bool:
    r = subprocess.run(CURL + ["-m", "60", "-r", "0-0", "-o", os.devnull, "-w", "%{http_code}",
                               BTS_URL.format(y=ym[0], m=ym[1])], capture_output=True, text=True)
    return r.stdout.strip() in ("200", "206")


def newest_published(today: date) -> tuple[int, int]:
    ym = (today.year, today.month)
    for _ in range(9):
        ym = month_add(ym, -1)
        if published(ym):
            return ym
    raise SystemExit("No BTS month published in the last 9 months; is transtats.bts.gov reachable?")


def download(bts_dir, ym):
    dest = zip_path(bts_dir, ym)
    if os.path.exists(dest) and zipfile.is_zipfile(dest):
        return
    tmp = dest + ".part"
    log("downloading", ym_str(ym))
    r = subprocess.run(CURL + ["-m", "1800", "-o", tmp, "-w", "%{http_code}", BTS_URL.format(y=ym[0], m=ym[1])],
                       capture_output=True, text=True)
    if r.stdout.strip() != "200" or not zipfile.is_zipfile(tmp):
        raise SystemExit(f"Download of {ym_str(ym)} failed (HTTP {r.stdout.strip()} {r.stderr.strip()})")
    os.replace(tmp, dest)


# ---------- weather ----------

def weather_end(wx_dir) -> pd.Timestamp | None:
    """Last weather report time on disk, read from a busy airport's file."""
    for code in ("ATL", "ORD", "DFW", "DEN"):
        path = os.path.join(wx_dir, f"metar_{code}.csv")
        if os.path.exists(path):
            w = pd.read_csv(path, usecols=["valid"])
            if len(w):
                return pd.Timestamp(w["valid"].max())
    return None


def merge_csv(old, new):
    if not os.path.exists(new) or os.path.getsize(new) < 200:
        return
    if not os.path.exists(old) or os.path.getsize(old) < 200:
        shutil.copyfile(new, old)
        return
    a = pd.read_csv(old, dtype=str, keep_default_na=False)
    b = pd.read_csv(new, dtype=str, keep_default_na=False)
    if list(a.columns) != list(b.columns):
        b = b.reindex(columns=a.columns, fill_value="")
    m = pd.concat([a, b], ignore_index=True).drop_duplicates().sort_values("valid", kind="stable")
    m.to_csv(old, index=False)


def update_weather(wx_dir, window_zips, through: tuple[int, int], pause: float):
    last_day = pd.Timestamp(month_add(through, 1)[0], month_add(through, 1)[1], 1)  # first day after the month
    end = weather_end(wx_dir)
    if end is not None and end >= last_day - pd.Timedelta(hours=1):
        log("weather already covers", ym_str(through))
        return
    start = (end - pd.Timedelta(days=1)).date() if end is not None else pd.Timestamp(*window_months_first(window_zips)).date()
    stop = (last_day + pd.Timedelta(days=2)).date()
    tmp = os.path.join(wx_dir, f"_new_{start}_{stop}")
    os.makedirs(tmp, exist_ok=True)
    if os.path.exists(os.path.join(wx_dir, "stations.csv")):
        shutil.copyfile(os.path.join(wx_dir, "stations.csv"), os.path.join(tmp, "stations.csv"))
    log(f"weather reports {start} to {stop}")
    links = os.path.join(tmp, "_bts")  # weather_fetch.py reads airports from every zip in a folder
    os.makedirs(links, exist_ok=True)
    for z in window_zips:
        if not os.path.exists(os.path.join(links, os.path.basename(z))):
            os.symlink(os.path.abspath(z), os.path.join(links, os.path.basename(z)))
    run([sys.executable, "-I", os.path.join(HERE, "weather_fetch.py"), "--bts", links, "--out", tmp,
         "--start", str(start), "--end", str(stop), "--pause", str(pause)])
    log(f"airport forecasts {start} to {stop}")
    run([sys.executable, "-I", os.path.join(HERE, "taf_fetch.py"), "--wx", tmp,
         "--start", str(start), "--end", str(stop), "--pause", str(pause)])
    for path in sorted(glob.glob(os.path.join(tmp, "metar_*.csv")) + glob.glob(os.path.join(tmp, "taf_*.csv"))):
        merge_csv(os.path.join(wx_dir, os.path.basename(path)), path)
    old_map = os.path.join(wx_dir, "id_map.csv")
    new_map = pd.read_csv(os.path.join(tmp, "id_map.csv"), dtype=str, keep_default_na=False)
    if os.path.exists(old_map):
        m = pd.read_csv(old_map, dtype=str, keep_default_na=False)
        new_map = pd.concat([m, new_map[~new_map["bts"].isin(m["bts"])]], ignore_index=True)
    new_map.to_csv(old_map, index=False)
    shutil.rmtree(tmp)
    log("weather now ends", weather_end(wx_dir))


def window_months_first(window_zips):
    y, m = os.path.basename(window_zips[0])[:-4].split("_")
    return int(y), int(m), 1


# ---------- training and comparing ----------

def env_for(h: float, wx_dir: str, tracked: str | None = None) -> dict:
    e = dict(os.environ, TRAVNR_TAF="1", TRAVNR_WEATHER=wx_dir, TRAVNR_LANDED="1", TRAVNR_EXPORT_GBM="1")
    for k in ("TRAVNR_ARRIVALS", "TRAVNR_CHAIN", "TRAVNR_TRACKED"):
        e.pop(k, None)
    if tracked:
        e["TRAVNR_TRACKED"] = os.path.abspath(tracked)
    if h < 24:
        e.update(TRAVNR_ARRIVALS="1", TRAVNR_CHAIN="1")
    return e


def run(cmd, env=None, log_to=None):
    if log_to:
        with open(log_to, "a") as fh:
            r = subprocess.run(cmd, env=env, stdout=fh, stderr=subprocess.STDOUT)
    else:
        r = subprocess.run(cmd, env=env)
    if r.returncode != 0:
        raise SystemExit(f"Step failed ({r.returncode}): {' '.join(cmd[:3])} …" + (f" see {log_to}" if log_to else ""))


def train(h, window_zips, test, wx_dir, work, max_fit_rows, tracked=None):
    out = os.path.join(work, f"new_{NAMES[h]}")
    if os.path.exists(os.path.join(out, "gbm.json")) and os.path.exists(os.path.join(out, "metrics.json")):
        log(f"{NAMES[h]}: already trained, reusing")
        return out
    log(f"{NAMES[h]}: training (about 10 minutes)")
    run([sys.executable, "-u", os.path.join(HERE, "train_horizon_v3.py"), "--data", *window_zips, "--out", out,
         "--horizon-hours", f"{h:g}", "--test-month", ym_str(test), "--max-fit-rows", str(max_fit_rows)],
        env=env_for(h, wx_dir, tracked), log_to=os.path.join(work, "logs", f"train_{NAMES[h]}.log"))
    return out


def compare(h, test_zips, test, wx_dir, work, new_dir, tracked=None):
    n = NAMES[h]
    res_path = os.path.join(work, f"compare_{n}.json")
    if os.path.exists(res_path):
        return json.load(open(res_path))
    log(f"{n}: scoring {ym_str(test)} with the shipped and new models")
    cmd = [sys.executable, "-I", os.path.join(HERE, "compare_models.py"), "--data", *test_zips,
           "--month", ym_str(test), "--horizon-hours", f"{h:g}", "--models",
           f"gbm_now={os.path.join(MODELS, f'gbm-{n}.json')}", f"gbm_new={os.path.join(new_dir, 'gbm.json')}",
           f"logreg_now={os.path.join(MODELS, 'logreg', f'{n}.json')}", f"logreg_new={os.path.join(new_dir, 'model.json')}"]
    if tracked:
        cmd += ["--tracked", os.path.abspath(tracked)]
    r = subprocess.run(cmd, env=env_for(h, wx_dir), capture_output=True, text=True)
    with open(os.path.join(work, "logs", f"compare_{n}.log"), "w") as fh:
        fh.write(r.stdout + r.stderr)
    if r.returncode != 0:
        raise SystemExit(f"Scoring {n} failed; see {work}/logs/compare_{n}.log")
    res = json.loads(r.stdout.strip().splitlines()[-1])
    json.dump(res, open(res_path, "w"), indent=1)
    return res


def tracked_ok(res: dict, fam: str) -> tuple[bool, str]:
    """travnr's own flights can only block a replacement once there are enough of them."""
    t = res.get("tracked")
    if not t:
        return True, ""
    now, new = t["models"].get(f"{fam}_now"), t["models"].get(f"{fam}_new")
    if not now or not new:
        return True, f"; {t['flights']} tracked flights, too few to score"
    d = new["auc"] - now["auc"]
    note = f"; on {t['flights']} tracked flights hit rate {(new['top10Precision'] - now['top10Precision']) * 100:+.1f} points, AUC {d:+.3f}"
    if t["flights"] >= TRACKED_MIN and d < -TRACKED_AUC_SLACK:
        return False, note + " (worse there, so kept)"
    return True, note


def better(new: dict, now: dict) -> tuple[bool, str]:
    if not new.get("comparable"):
        return False, "new model's inputs don't match the trainer (not expected; check the code)"
    if not now.get("comparable"):
        return False, "shipped model uses different inputs, so it couldn't be scored; replace it by hand if wanted"
    d_top, d_auc = new["top10Precision"] - now["top10Precision"], new["auc"] - now["auc"]
    if d_top > 0 and d_auc >= -AUC_SLACK:
        return True, f"hit rate {d_top * 100:+.1f} points, AUC {d_auc:+.3f}"
    return False, f"not better (hit rate {d_top * 100:+.1f} points, AUC {d_auc:+.3f})"


def install(h, family, new_dir, through, backup_dir):
    n = NAMES[h]
    if family == "gbm":
        src, dst = os.path.join(new_dir, "gbm.json"), os.path.join(MODELS, f"gbm-{n}.json")
        par_src, par_dst = os.path.join(new_dir, "gbm-parity.json"), os.path.join(HERE, "parity", f"gbm-{n}.json")
    else:
        src, dst = os.path.join(new_dir, "model.json"), os.path.join(MODELS, "logreg", f"{n}.json")
        par_src, par_dst = os.path.join(new_dir, "parity.json"), os.path.join(HERE, "parity", f"logreg-{n}.json")
    os.makedirs(backup_dir, exist_ok=True)
    pairs = [(src, dst), (par_src, par_dst)]
    if family == "gbm":
        pairs.append((os.path.join(new_dir, "report.md"), os.path.join(HERE, f"report-{n}.md")))
    for s, d in pairs:
        if os.path.exists(d):
            shutil.copyfile(d, os.path.join(backup_dir, os.path.relpath(d, REPO).replace(os.sep, "__")))
    model = json.load(open(src))
    model["version"] = re.sub(r"-r\d{4}-\d{2}$", "", model["version"]) + f"-r{ym_str(through)}"  # data through this month
    with open(dst, "w") as fh:
        json.dump(model, fh)
    for s, d in pairs[1:]:
        shutil.copyfile(s, d)
    return model["version"]


def restore(backup_dir):
    for f in os.listdir(backup_dir):
        shutil.copyfile(os.path.join(backup_dir, f), os.path.join(REPO, f.replace("__", os.sep)))


# ---------- travnr's own tracked flights ----------

def export_tracked(work: str, first_month) -> str | None:
    """Runs export_tracked.ts into WORK/tracked.jsonl; returns the file, or None."""
    repo = os.path.abspath(os.path.join(HERE, "..", ".."))
    out = os.path.join(os.path.abspath(work), "tracked.jsonl")
    since = f"{first_month[0]:04d}-{first_month[1]:02d}-01"
    cmd = ["npx", "tsx", os.path.join("ml", "disruption-model", "export_tracked.ts"), out, "--since", since]
    log("exporting tracked flights since", since)
    try:
        r = subprocess.run(cmd, cwd=repo, stdout=open(os.path.join(work, "logs", "export_tracked.log"), "w"),
                           stderr=subprocess.STDOUT, timeout=3600)
    except (OSError, subprocess.TimeoutExpired) as e:
        log("tracked export failed, going on without it:", type(e).__name__)
        return None
    if r.returncode != 0 or not os.path.exists(out):
        log("tracked export failed (see logs/export_tracked.log), going on without it")
        return None
    with open(out) as fh:
        n = sum(1 for line in fh if line.strip())
    log(f"tracked export: {n} scored rows with a known outcome")
    return out if n else None


# ---------- main ----------

def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--bts-dir", required=True)
    ap.add_argument("--wx-dir", required=True)
    ap.add_argument("--work", required=True)
    ap.add_argument("--months", type=int, default=12, help="training window including the test month")
    ap.add_argument("--horizons", default="0.5,1,2,6,24")
    ap.add_argument("--test-month", help="YYYY-MM; default the newest published month")
    ap.add_argument("--skip-download", action="store_true")
    ap.add_argument("--dry-run", action="store_true")
    ap.add_argument("--max-fit-rows", type=int, default=1_500_000)
    ap.add_argument("--pause", type=float, default=6.0, help="seconds between weather archive requests")
    ap.add_argument("--tracked", help="export_tracked.ts file of travnr's own scored flights, added to training")
    ap.add_argument("--export-tracked", action="store_true",
                    help="run export_tracked.ts first and use its file as --tracked")
    a = ap.parse_args()
    os.makedirs(os.path.join(a.work, "logs"), exist_ok=True)
    os.makedirs(a.bts_dir, exist_ok=True)

    if a.test_month:
        y, m = a.test_month.split("-"); test = (int(y), int(m))
    elif a.skip_download:
        have = sorted(tuple(int(x) for x in os.path.basename(p)[:-4].split("_"))
                      for p in glob.glob(os.path.join(a.bts_dir, "*_*.zip")))
        test = have[-1]
    else:
        test = newest_published(date.today())
    log("test month", ym_str(test))
    window = [month_add(test, -k) for k in range(a.months - 1, -1, -1)]
    if not a.skip_download:
        for ym in window:
            download(a.bts_dir, ym)
    missing = [ym_str(ym) for ym in window if not os.path.exists(zip_path(a.bts_dir, ym))]
    if missing:
        raise SystemExit(f"Missing BTS months: {', '.join(missing)}")
    window_zips = [zip_path(a.bts_dir, ym) for ym in window]
    if not a.skip_download:
        update_weather(a.wx_dir, window_zips, test, a.pause)

    if a.export_tracked and not a.tracked:
        a.tracked = export_tracked(a.work, window[0])

    horizons = [float(x) for x in a.horizons.split(",")]
    backup_dir = os.path.join(a.work, "backup-" + datetime.now().strftime("%Y%m%d-%H%M%S"))
    through = month_add(test, -1)  # new models are trained on months up to the one before the test month
    rows, changed, first = [], [], None
    for h in horizons:
        new_dir = train(h, window_zips, test, a.wx_dir, a.work, a.max_fit_rows, a.tracked)
        res = compare(h, window_zips[-2:], test, a.wx_dir, a.work, new_dir, a.tracked)
        first = first or res
        for fam in ("gbm", "logreg"):
            now, new = res["models"][f"{fam}_now"], res["models"][f"{fam}_new"]
            ok, why = better(new, now)
            ok_t, why_t = tracked_ok(res, fam)
            ok, why = ok and ok_t, why + why_t
            action = "kept"
            if ok and not a.dry_run:
                action = "replaced, now " + install(h, fam, new_dir, through, backup_dir)
                changed.append(f"{NAMES[h]} {fam}")
            elif ok:
                action = "would replace (dry run)"
            rows.append((NAMES[h], fam, now, new, why, action))
            log(f"{NAMES[h]} {fam}: {action}; {why}")

    parity = "not run (nothing replaced)"
    if changed:
        node = shutil.which("node")
        if node:
            r = subprocess.run([node, "--experimental-strip-types", os.path.join(HERE, "check_parity.ts")],
                               cwd=REPO, capture_output=True, text=True)
            parity = "passed" if r.returncode == 0 else "FAILED, old files put back"
            if r.returncode != 0:
                restore(backup_dir)
                changed = []
            with open(os.path.join(a.work, "logs", "check_parity.log"), "w") as fh:
                fh.write(r.stdout + r.stderr)
        else:
            parity = "not run (node not found); run check_parity.ts before committing"

    pct = lambda d, k: f"{d[k] * 100:.1f}%" if d.get("comparable") else "n/a"
    auc = lambda d: f"{d['auc']:.3f}" if d.get("comparable") else "n/a"
    lines = [f"# Monthly retrain, {datetime.now(timezone.utc):%Y-%m-%d}", "",
             f"Tested on {ym_str(test)} ({first['flights']:,} flights, "
             f"{first['disruptionRate']:.1%} disrupted). New models trained on {ym_str(window[0])} to {ym_str(through)}" +
             (f", plus travnr's tracked flights from {a.tracked}." if a.tracked else "."),
             "", "| Window | Model | Hit rate now | Hit rate new | AUC now | AUC new | Result |",
             "|---|---|---|---|---|---|---|"]
    for n, fam, now, new, why, action in rows:
        lines.append(f"| {n} | {fam} | {pct(now, 'top10Precision')} | {pct(new, 'top10Precision')} | "
                     f"{auc(now)} | {auc(new)} | {action}; {why} |")
    lines += ["", f"Parity check: {parity}.",
              f"Replaced: {', '.join(changed) if changed else 'nothing'}." +
              (f" Old files are in {backup_dir}." if changed else ""),
              "Hit rate = share of the riskiest 10% of flights that were disrupted."]
    report = os.path.join(a.work, f"retrain-report-{ym_str(test)}.md")
    with open(report, "w") as fh:
        fh.write("\n".join(lines) + "\n")
    print("\n".join(lines))
    log("report written to", report)


if __name__ == "__main__":
    main()
