#!/usr/bin/env python3
"""Fail before expensive downloads if preserved teammate FAA inputs or workflow paths drift."""
import hashlib,json
from pathlib import Path
import pandas as pd
from pilot_original_faa_census import audit_frame
ROOT=Path(__file__).resolve().parents[1]
EXPECTED={'events':('data/faa_events.parquet','58af2761e94322f2451fea270a840d766cb24926',25225),
          'plans':('data/faa_plans.parquet','6361be1793da93e2391e7acbb7c07d509094e36c',59555)}
def verify(root=ROOT):
    manifest=json.loads((root/'governance/PILOT_RESEARCH_RELOCATION_MANIFEST.json').read_text())
    out={}
    for role,(rel,blob,n) in EXPECTED.items():
        records=[r for r in manifest['relocations'] if r.get('to')==rel and r.get('sha')==blob]
        if len(records)!=1:raise ValueError('FAA relocation manifest mismatch: '+rel)
        path=root/rel
        if not path.is_file():raise FileNotFoundError('Preserved original FAA file missing: '+rel)
        b=path.read_bytes()
        git_blob=hashlib.sha1(f'blob {len(b)}\0'.encode()+b).hexdigest()
        if git_blob!=blob:raise ValueError('Preserved FAA blob mismatch: '+rel)
        frame=pd.read_parquet(path)
        _,audit=audit_frame(frame,role)
        if len(frame)!=n or audit['acceptedSignatureRows']==0:raise ValueError('FAA original row census mismatch: '+rel)
        out[role]={'path':rel,'gitBlob':blob,'sha256':hashlib.sha256(b).hexdigest(),'rows':n}
    for path in (root/'.github/workflows').glob('pilot*.yml'):
        source=path.read_text()
        if any(r['from'] in source for r in manifest['relocations'] if r.get('to') in [v[0] for v in EXPECTED.values()]):
            raise ValueError('Stale FAA source path in '+str(path.relative_to(root)))
    return out
if __name__=='__main__':print('PILOT_ORIGINAL_TEAM_FAA_PREFLIGHT_PASS',json.dumps(verify(),sort_keys=True))
