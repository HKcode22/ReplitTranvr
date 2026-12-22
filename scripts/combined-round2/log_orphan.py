import json,sys,os
o,i,h,p,desc,env=sys.argv[1:]
if not os.path.exists(o+'/result.json'): print('FAILED',o); sys.exit()
r=json.load(open(o+'/result.json'))['heads']['dot']
for m,v in r.items():
    if m=='importance': continue
    c=v['calibrated']
    open('out/tries/TRY_LOG.tsv','a').write('\t'.join(map(str,[i,h,p,m,round(c['top10_precision'],4),round(c['top10_recall'],4),round(c['auc'],4),round(c['brier_skill'],4),desc,env]))+'\n')
print('logged',o)
