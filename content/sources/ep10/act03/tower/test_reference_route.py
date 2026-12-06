from reference_route import reception, act04_after_intrusion
import json,csv
from pathlib import Path
p=Path(__file__).parent
n=0
for k in range(1,8):
 for a in range(8):
  for s in range(7):
   for f in range(11):
    alive=s>0 or f>0
    r=reception(a,k,alive,not alive)
    assert r==('BLOCKED' if not alive else 'ALINDA' if a>=k else 'KAZIMIR_LETTER')
    for t in range(7):
     if alive: assert act04_after_intrusion(r,t,True)==('FORCED' if t==0 else 'COUNTEROFFENSIVE' if a>=k else 'SOUTHERN_DEFENSE')
     n+=1
for call in [lambda:reception(4,None,True),lambda:act04_after_intrusion('ALINDA',2,False)]:
 try: call()
 except ValueError: pass
 else: raise AssertionError('missing guard')
c=json.loads((p/'scene_contract.json').read_text());rows=list(csv.DictReader((p/'cg_manifest.csv').open(encoding='utf-8-sig')))
ids=[i for s in c['scenes'] for i in s['cg_ids']];assert len(ids)==len(set(ids))==len(rows)==18
assert set(ids)=={r['cg_id'] for r in rows}
assert all(i in (p/'02_CG_PROMPTS_EN.md').read_text() for i in ids)
assert sum(len(s['choices']) for s in c['scenes'])==3
assert all(o['effects']=={} for s in c['scenes'] for ch in s['choices'] for o in ch['options'])
print(f'PASS: {n} parameter combinations; threshold and intrusion guards; 6 scenes, 18 unique CG IDs, 3 zero-effect choices. Reference only; no live engine test.')
