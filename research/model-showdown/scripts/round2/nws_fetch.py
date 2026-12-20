import json,urllib.request,time,os,sys
from concurrent.futures import ThreadPoolExecutor
c=json.load(open('data/ref/coords.json'))
def get(u):
    for k in range(5):
        try: return json.load(urllib.request.urlopen(u,timeout=120))
        except Exception: time.sleep(3*(k+1))
    return None
def one(a):
    lat,lon=c[a]; out=f'data/nws/{a}.json'
    if os.path.exists(out): return a,'skip'
    r={}
    for day in (1,2,3):
        d=get(f'https://mesonet.agron.iastate.edu/json/spcoutlook.py?lat={lat}&lon={lon}&last=0&day={day}&cat=categorical')
        r[f'spc{day}']=d['outlooks'] if d else None
    d=get(f'https://mesonet.agron.iastate.edu/json/vtec_events_bypoint.py?lat={lat}&lon={lon}&sdate=2024-12-01&edate=2026-12-20')
    r['vtec']=d['events'] if d else None
    json.dump(r,open(out+'.tmp','w')); os.replace(out+'.tmp',out)
    return a,{k:(len(v) if v is not None else 'FAIL') for k,v in r.items()}
with ThreadPoolExecutor(4) as ex:
    for a,s in ex.map(one,sorted(c)): print(a,s,flush=True)
