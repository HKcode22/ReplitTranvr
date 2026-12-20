# usage: try ID HORIZON PERIOD "description" [ENV=val ...] -- extra trainer args
cd /home/user/work
try(){
  id=$1; h=$2; per=$3; desc=$4; shift 4
  envs=(); while [ $# -gt 0 ] && [ "$1" != "--" ]; do envs+=("$1"); shift; done; [ "$1" == "--" ] && shift
  case $per in
    sep) A="feat/wx2_${h}h.parquet --train 2025-10:2026-07 --calib 2026-08 --eval 2026-09";;
    jul) A="feat/early_${h}h.parquet --train 2025-01:2025-05 --calib 2025-06 --eval 2025-07";;
    jan) A="feat/early_${h}h.parquet,feat/wx2_${h}h.parquet --train 2025-01:2025-11 --calib 2025-12 --eval 2026-01";;
  esac
  [ "$h" == "24" ] && A=${A//wx2_24h/wx_24h}
  o=out/tries/${id}_${h}h_${per}
  [ -f $o/result.json ] && { echo "skip $o"; return; }
  echo "== $id $h $per $(date -u +%H:%M) :: $desc :: ${envs[*]}"
  env "${envs[@]}" python3 -I scripts/train_combined.py $A --heads dot --max-fit-rows 3000000 --features combined --learner lgbm --save-preds --out $o "$@" 2>&1 | grep -v Warn | grep -E "^(dot|extra|Traceback|.*Error)"
  python3 - "$o" "$id" "$h" "$per" "$desc" "${envs[*]}" <<'PY'
import json,sys,os
o,i,h,p,desc,env=sys.argv[1:]
if not os.path.exists(o+'/result.json'): print('FAILED',o); sys.exit()
r=json.load(open(o+'/result.json'))['heads']['dot']
for m,v in r.items():
    if m=='importance': continue
    c=v['calibrated']
    open('out/tries/TRY_LOG.tsv','a').write('\t'.join(map(str,[i,h,p,m,round(c['top10_precision'],4),round(c['top10_recall'],4),round(c['auc'],4),round(c['brier_skill'],4),desc,env]))+'\n')
PY
}
