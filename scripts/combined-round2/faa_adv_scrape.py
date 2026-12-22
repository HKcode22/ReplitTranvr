# Scrape FAA ATCSCC advisory archive (ground stops + ground delay programs) per UTC day.
# Saves raw advisory text per day as jsonl: data/faa_adv/YYYY-MM-DD.jsonl
import sys, re, html, json, os, time, datetime as dt, urllib.request
from concurrent.futures import ThreadPoolExecutor
UA={'User-Agent':'Mozilla/5.0'}
BASE='https://www.fly.faa.gov'
SKIP=re.compile(r'VOLCANIC|OCEANIC|NATOTS|HOTLINE|TCA/|SWAP|CDRS|ROUTE RQD|FCA RQD|REROUTE|EXTENDED FLIGHT PLAN|NRP|OUTLOOK|ROUTE CLOSURE|ROUTE RQD|ROUTE FYI|CTP|SPACE|LAUNCH|RVSM|TEST')
def get(url, tries=5):
    for k in range(tries):
        try:
            with urllib.request.urlopen(urllib.request.Request(url,headers=UA),timeout=60) as r: return r.read().decode('utf-8','replace')
        except Exception as e:
            time.sleep(2*(k+1))
    return None
def text(h):
    t=html.unescape(re.sub(r'<[^>]+>','\n',h)).replace('\xa0',' ')
    return [l.strip() for l in t.split('\n') if l.strip()]
def day(d):
    out=f'data/faa_adv/{d}.jsonl'
    if os.path.exists(out): return d,'skip'
    url=f'{BASE}/adv/adv_list?whichAdvisories=ATCSCC&advisoryCategory=All&date={d}'
    h=get(url)
    if h is None: return d,'listfail'
    rows=re.findall(r'href="(/adv/adv_otherdis\?adv_date=\d+&(?:amp;)?advn=\d+)"[^>]*>\s*\d+\s*</a>(.*?)</tr>', h, re.S)
    links=[]
    for l,rest in rows:
        t=' '.join(html.unescape(re.sub(r'<[^>]+>',' ',rest)).replace('\xa0',' ').split())
        if SKIP.search(t): continue
        links.append(l)
    links=sorted(set(links))
    recs=[]
    for l in links:
        l=l.replace('&amp;','&'); dh=get(BASE+l)
        if dh is None: recs.append({'url':l,'fail':1}); continue
        ls=text(dh)
        i=next((k for k,x in enumerate(ls) if 'ADVZY' in x),None)
        body=ls[i:] if i is not None else ls
        j=next((k for k,x in enumerate(body) if x.startswith('FAA.gov Home')),len(body))
        recs.append({'url':l,'lines':body[:j]})
    tmp=out+'.tmp'
    with open(tmp,'w') as f:
        for r in recs: f.write(json.dumps(r)+'\n')
    os.replace(tmp,out)
    return d,len(recs)
if __name__=='__main__':
    a,b=sys.argv[1],sys.argv[2]; n=int(sys.argv[3]) if len(sys.argv)>3 else 4
    d0=dt.date.fromisoformat(a); d1=dt.date.fromisoformat(b)
    days=[(d0+dt.timedelta(k)).isoformat() for k in range((d1-d0).days+1)]
    with ThreadPoolExecutor(n) as ex:
        for d,r in ex.map(day,days): print(d,r,flush=True)
