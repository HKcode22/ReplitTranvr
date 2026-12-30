"""Dec 30: operations-plan UNTIL lines -> data/faa_plans_until.parquet (sig, apt, lvl, end).
Companion to faa_adv_parse.py, which is a preserved team original and stays unchanged: it reads only
TERMINAL PLANNED lines starting with AFTER. This script reads the same data/faa_adv/*.jsonl with the same
header and signature rules and keeps only UNTIL lines (a program possible or in force now, until HHMM UTC).
Live twin: server/live/faa.mjs with LIVE_FAA_UNTIL=on. Inputs: build_plan_now.py."""
import json, glob, re, datetime as dt, pandas as pd
HDR = re.compile(r'ADVZY\s+(\d+)\s+(\S+)\s+(\d\d)/(\d\d)/(\d{2,4})\s+(.*)')
SIG = re.compile(r'(\d\d)/(\d\d)/(\d\d)\s+(\d\d):(\d\d)')
PROG = r'(GROUND STOP|DELAY PROGRAM|GROUND DELAY|GS|GDP|AFP|CTOP)'
def until_time(sig, hhmm):
    h, m = divmod(hhmm, 100)
    if not (0 <= h <= 24 and 0 <= m <= 59): return None
    t = dt.datetime(sig.year, sig.month, sig.day) + dt.timedelta(minutes=h * 60 + m)
    return t if t >= sig else t + dt.timedelta(days=1)
def signature(L):
    sig = None
    for i, x in enumerate(L):
        if x.startswith('SIGNATURE') and i + 1 < len(L):
            s = SIG.search(L[i + 1])
            if s: yy, mo, dd, hh, mi = map(int, s.groups()); sig = dt.datetime(2000 + yy, mo, dd, hh, mi)
    if sig is None:
        for x in reversed(L[-3:]):
            s = SIG.match(x)
            if s: yy, mo, dd, hh, mi = map(int, s.groups()); return dt.datetime(2000 + yy, mo, dd, hh, mi)
    return sig
def parse(L):
    """One advisory's lines -> [(sig, apt, lvl, end)] for its UNTIL planned-program lines."""
    L = [x for x in L if x != 'ATCSCC Advisory']
    if not L or not HDR.search(L[0]) or 'OPERATIONS PLAN' not in HDR.search(L[0]).group(6).upper(): return []
    sig = signature(L)
    if sig is None: return []
    out, on = [], False
    for x in L:
        X = x.upper()
        if X.startswith('TERMINAL PLANNED'): on = True; continue
        if on and (X.startswith('EN ROUTE') or X.startswith('ENROUTE')): break
        if not on: continue
        u = re.match(r'UNTIL\s+(\d{4})\s*-?\s*([A-Z0-9/ ]+?)\s+' + PROG + r'(.*)', X)
        if not u: continue
        lvl = 2 if re.search(r'EXPECTED|PROBABLE|LIKELY', X) else 1
        end = until_time(sig, int(u.group(1)))
        if end is None: continue
        out += [(sig, a, lvl, end) for a in re.split(r'[/ ]+', u.group(2).strip()) if re.fullmatch(r'[A-Z]{3}', a)]
    return out
if __name__ == '__main__':
    rows = []
    for f in sorted(glob.glob('data/faa_adv/*.jsonl')):
        for line in open(f):
            r = json.loads(line)
            if 'lines' in r: rows += parse(r['lines'])
    U = pd.DataFrame(rows, columns=['sig', 'apt', 'lvl', 'end'])
    U.to_parquet('data/faa_plans_until.parquet', index=False); print('until plans', U.shape, U.groupby('lvl').size().to_dict())
