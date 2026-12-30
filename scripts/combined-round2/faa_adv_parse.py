"""Parse scraped FAA ATCSCC advisories into airport-level events with their send time (UTC).
Only the send time is used as the moment a live system would know the advisory."""
import json, glob, re, datetime as dt, pandas as pd, numpy as np
HDR = re.compile(r'ADVZY\s+(\d+)\s+(\S+)\s+(\d\d)/(\d\d)/(\d{2,4})\s+(.*)')
SIG = re.compile(r'(\d\d)/(\d\d)/(\d\d)\s+(\d\d):(\d\d)')
def ddhhmm(tok, ref):
    m = re.match(r'(\d\d)/(\d\d)(\d\d)', tok)
    if not m: return None
    day, hh, mm = map(int, m.groups())
    base = ref.replace(hour=0, minute=0, second=0)
    for off in (0, 1, -1):  # month rollover
        y, mo = base.year, base.month + off
        if mo == 13: y, mo = y + 1, 1
        if mo == 0: y, mo = y - 1, 12
        try: cand = dt.datetime(y, mo, day, hh % 24, mm)
        except ValueError: continue
        if abs((cand - ref).total_seconds()) < 20 * 86400: return cand
    return None
def period(lines, keys, ref):
    for k in keys:
        for l in lines:
            if l.startswith(k):
                toks = re.findall(r'\d\d/\d{4}', l)
                if toks:
                    a = ddhhmm(toks[0], ref); b = ddhhmm(toks[1], ref) if len(toks) > 1 else None
                    return a, b
    return None, None
def num(lines, k):
    for l in lines:
        if l.startswith(k):
            m = re.findall(r'\d+', l.split(':', 1)[1]) if ':' in l else []
            if m: return m
    return None
# Dec 30: FAA_UNTIL=1 also writes data/faa_plans_until.parquet from TERMINAL PLANNED lines that start
# with UNTIL (program possible or in force now, until HHMM UTC). faa_plans.parquet and faa_events.parquet
# are written exactly as before either way. Live twin: server/live/faa.mjs with LIVE_FAA_UNTIL=on.
import os
UNTIL_ON = os.environ.get('FAA_UNTIL') == '1'
def until_time(sig, hhmm):
    h, m = divmod(hhmm, 100)
    if not (0 <= h <= 24 and 0 <= m <= 59): return None
    t = dt.datetime(sig.year, sig.month, sig.day) + dt.timedelta(minutes=h * 60 + m)
    return t if t >= sig else t + dt.timedelta(days=1)
ev, plans, until_plans = [], [], []
for f in sorted(glob.glob('data/faa_adv/*.jsonl')):
    for line in open(f):
        r = json.loads(line)
        if 'lines' not in r: continue
        L = [x for x in r['lines'] if x != 'ATCSCC Advisory']
        if not L: continue
        h = HDR.search(L[0])
        if not h: continue
        elem, title = h.group(2), h.group(6).strip()
        sig = None
        for i, x in enumerate(L):
            if x.startswith('SIGNATURE') and i + 1 < len(L):
                s = SIG.search(L[i + 1])
                if s:
                    yy, mo, dd, hh, mi = map(int, s.groups()); sig = dt.datetime(2000 + yy, mo, dd, hh, mi)
        if sig is None:
            for x in reversed(L[-3:]):
                s = SIG.match(x)
                if s:
                    yy, mo, dd, hh, mi = map(int, s.groups()); sig = dt.datetime(2000 + yy, mo, dd, hh, mi); break
        if sig is None: continue
        apt = elem.split('/')[0]
        T = title.upper(); txt = ' '.join(L).upper()
        if 'OPERATIONS PLAN' in T:
            on = False
            for x in L:
                X = x.upper()
                if X.startswith('TERMINAL PLANNED'): on = True; continue
                if on and (X.startswith('EN ROUTE') or X.startswith('ENROUTE')): break
                if on:
                    m = re.match(r'AFTER\s+(\d{4})\s*-?\s*([A-Z0-9/ ]+?)\s+(GROUND STOP|DELAY PROGRAM|GROUND DELAY|GS|GDP|AFP|CTOP)(.*)', X)
                    if m:
                        lvl = 2 if re.search(r'EXPECTED|PROBABLE|LIKELY', X) else 1
                        for a in re.split(r'[/ ]+', m.group(2).strip()):
                            if re.fullmatch(r'[A-Z]{3}', a): plans.append((sig, a, lvl, int(m.group(1))))
                        continue
                    u = re.match(r'UNTIL\s+(\d{4})\s*-?\s*([A-Z0-9/ ]+?)\s+(GROUND STOP|DELAY PROGRAM|GROUND DELAY|GS|GDP|AFP|CTOP)(.*)', X) if UNTIL_ON else None
                    if u:
                        lvl = 2 if re.search(r'EXPECTED|PROBABLE|LIKELY', X) else 1
                        end = until_time(sig, int(u.group(1)))
                        if end is not None:
                            for a in re.split(r'[/ ]+', u.group(2).strip()):
                                if re.fullmatch(r'[A-Z]{3}', a): until_plans.append((sig, a, lvl, end))
            # airports named under terminal constraints
            on = False
            for x in L:
                X = x.upper()
                if X.startswith('TERMINAL CONSTRAINTS'): on = True; continue
                if on and X.startswith('TERMINAL ACTIVE'): break
                if on and ' - ' in X:
                    for a in re.split(r'[/ ]+', X.split(' - ')[0].strip()):
                        if re.fullmatch(r'[A-Z]{3}', a): plans.append((sig, a, 0, -1))
            continue
        if not re.fullmatch(r'[A-Z0-9]{3}', apt): continue
        cnx = ('CNX' in T) or ('CANCEL' in T)
        if 'GROUND STOP' in T: fam = 'GS'; a, b = period(L, ['GROUND STOP PERIOD', 'EVENT TIME', 'GS CNX PERIOD'], sig)
        elif 'GROUND DELAY' in T: fam = 'GDP'; a, b = period(L, ['GDP CNX PERIOD', 'CUMULATIVE PROGRAM PERIOD', 'ANTICIPATED CUMULATIVE', 'ARRIVALS ESTIMATED FOR'], sig)
        elif 'ARRIVAL DELAYS' in T: fam = 'ARR'; a, b = period(L, ['EVENT TIME'], sig)
        elif 'SCHEDULING DELAYS' in T: fam = 'SCH'; a, b = period(L, ['EVENT TIME'], sig)
        elif 'AIRSPACE FLOW' in T or 'AFP' in T: fam = 'AFP'; a, b = period(L, ['CUMULATIVE PROGRAM PERIOD', 'ARRIVALS ESTIMATED FOR', 'EVENT TIME'], sig)
        elif 'DIVERSION' in T: fam = 'DIV'; a, b = period(L, ['EVENT TIME'], sig)
        elif 'CTOP' in T: fam = 'CTOP'; a, b = period(L, ['EVENT TIME', 'CUMULATIVE PROGRAM PERIOD'], sig)
        else: continue
        kind = 'cnx' if cnx else ('prop' if 'PROPOSED' in T else 'on')
        md = num(L, 'NEW TOTAL, MAXIMUM, AVERAGE') or num(L, 'MAXIMUM DELAY') or num(L, 'ANTICIPATED MAXIMUM DELAY')
        av = num(L, 'AVERAGE DELAY') or num(L, 'ANTICIPATED AVERAGE DELAY')
        mx = avg = np.nan
        if md and len(md) >= 3: mx, avg = float(md[1]), float(md[2])
        else:
            if md: mx = float(md[0])
            if av: avg = float(av[0])
        if fam in ('ARR', 'SCH'):
            m = re.search(r'(?:UP TO|OF)\s+(\d+)(?:\s+TO\s+(\d+))?\s+MINUTES', txt)
            if m: avg = float(m.group(2) or m.group(1))
        ev.append(dict(apt=apt, fam=fam, kind=kind, sig=sig, start=a, end=b, avg=avg, mx=mx,
                       staff=int('STAFFING' in txt), wx=int('WEATHER' in txt or 'TSTM' in txt or 'THUNDER' in txt or 'SNOW' in txt or 'WIND' in txt or 'CIG' in txt or 'FOG' in txt),
                       vol=int('VOLUME' in txt)))
E = pd.DataFrame(ev); P = pd.DataFrame(plans, columns=['sig', 'apt', 'lvl', 'after'])
E.to_parquet('data/faa_events.parquet', index=False); P.to_parquet('data/faa_plans.parquet', index=False)
print(E.shape, P.shape); print(E.groupby(['fam', 'kind']).size()); print(E[['start', 'end']].isna().mean())
print(E.apt.value_counts().head(20).to_dict()); print(P.groupby('lvl').size())
if UNTIL_ON:
    U = pd.DataFrame(until_plans, columns=['sig', 'apt', 'lvl', 'end'])
    U.to_parquet('data/faa_plans_until.parquet', index=False); print('until plans', U.shape, U.groupby('lvl').size().to_dict())
