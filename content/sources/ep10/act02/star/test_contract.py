import json,csv,itertools
from pathlib import Path
p=Path(__file__).parent
D=json.loads((p/'act02_content.json').read_text());R=json.loads((p/'character_clear_check.json').read_text());M=list(csv.DictReader((p/'cg_manifest.csv').open(encoding='utf-8-sig')))
ids={x['cg_id'] for x in M}; assert len(M)==len(ids)==29
assert len(D['scenes'])==6 and len(D['choices'])==6
assert [sum(x['scene_id']==s['scene_id'] for x in M) for s in D['scenes']]==[4,6,4,6,4,5]
assert sum(x['origin']=='BASE_ID' for x in M)==18
assert all(x['filename']==x['cg_id']+'.png' and x['prompt_en'] for x in M)
assert {n['cg_id'] for s in D['scenes'] for n in s['nodes'] if n['type']=='cg'}==ids
assert len([c for c in D['choices'] if c['type']=='COSMETIC'])==3
assert len([c for c in D['choices'] if c['type']=='POLITICAL_DRAFT'])==3
for c in D['choices']:
 assert c['owner']=='Olivia' and c['merge']=='next_node' and len(c['options'])==3
 for o in c['options']:
  e=o['effects']; assert e['clear_delta']==0 and e['permanent_flags']==[] and o['response']
  assert (e['political_delta'],e['unrest_delta'])==((0,0) if c['type']=='COSMETIC' else (None,None))
for i,s in enumerate(D['scenes']): assert s['next']==(D['scenes'][i+1]['scene_id'] if i<5 else D['exit'])
assert R['writes']==[]
roles='AFTS'; limits=[7,10,6,6]
def tier(k,v):
 if type(v)!=int or v<0 or v>R['mapping_required'][k][1]:return 'UNKNOWN'
 return next(t for t,(lo,hi) in R['tiers'][k].items() if lo<=v<=hi)
def summary(v,seal):
 ts={k:tier(k,v[i]) for i,k in enumerate(roles)};z=[k for k in roles if ts[k]=='ZERO'];w=[k for k in roles if ts[k]=='WEAK'];unk='UNKNOWN' in ts.values()
 ag='UNKNOWN' if unk else 'MULTI_ZERO' if len(z)>=2 else 'SINGLE_ZERO' if len(z)==1 else 'ALL_WEAK' if len(w)==4 else 'SOME_WEAK' if w else 'STABLE'
 rev=not unk and len(z)==1 and z[0] in 'ATS' and v[1]>=6 and seal is True
 return ag,rev
count=0
for v in itertools.product(*[list(range(m+1))+[None] for m in limits]):
 for seal in [True,False,None]:
  a,rev=summary(v,seal);count+=1
  if None in v:assert a=='UNKNOWN' and not rev
  elif v.count(0)>=2:assert a=='MULTI_ZERO' and not rev
  elif rev:assert v.count(0)==1 and v[1]>=6 and seal is True
for k,m in zip(roles,limits):
 for v in range(m+1): assert tier(k,v) in R['variants'][k]
 assert tier(k,None)=='UNKNOWN' and tier(k,-1)=='UNKNOWN' and tier(k,m+1)=='UNKNOWN'
for branch,n in [('INTERMEDIARY_SHALIA',28),('INTERMEDIARY_TAMARA',28),('INTERMEDIARY_UNKNOWN',27)]:assert sum(a['condition'] in ('COMMON',branch) for a in M)==n
assert summary((0,6,3,3),True)==('SINGLE_ZERO',True)
assert summary((0,6,3,3),False)==('SINGLE_ZERO',False)
assert summary((0,0,3,3),True)==('MULTI_ZERO',False)
assert summary((2,2,2,2),True)==('ALL_WEAK',False)
assert summary((4,6,3,3),True)==('STABLE',False)
print(f'PASS: 6 scenes, 29 CGs (18 preserved IDs), 18 choices, 4x5 CLEAR variants; {count} CLEAR/seal combinations, exclusive intermediary paths 28/28/27 assets.')
import hashlib
ref=json.loads((p/'character_reference/reference_manifest.json').read_text())
assert ref['image_included'] is True and not ref['blocked_cg_ids']
assert set(ref['required_for_cg_ids'])=={x['cg_id'] for x in M if 'Miyer' in x['characters'].split(';')}
assert len(ref['required_for_cg_ids'])==4
assert hashlib.sha256((p/ref['image_path']).read_bytes()).hexdigest()==ref['sha256']
assert all(ref['image_path'] in x['prompt_en'] for x in M if x['cg_id'] in ref['required_for_cg_ids'])
assert all(x['prompt_en'] in (p/'02_CG_PROMPTS_EN.md').read_text() for x in M)
print('PASS: Miyer reference file, SHA-256, four CG mappings and prompt consistency.')
print('NOT TESTED: actual game repository, approved political balance, rendered event CGs.')
