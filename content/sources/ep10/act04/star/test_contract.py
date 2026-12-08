from pathlib import Path
import json,csv,itertools
p=Path(__file__).parent
def load(n):return json.loads((p/n).read_text(encoding='utf-8'))
c=load('act04_content.json');k=load('scene_contract.json');lock=load('character_reference/elvir_lock.json')
rows=list(csv.DictReader((p/'cg_manifest.csv').open(encoding='utf-8-sig'))); scenes=c['scenes'];nodes=[n for s in scenes for n in s['nodes']]
assert len(scenes)==5 and len(rows)==20 and len({r['cg_id'] for r in rows})==20
assert [sum(n['type']=='cg' for n in s['nodes']) for s in scenes]==[4,3,3,6,4]
assert [n['cg_id'] for n in nodes if n['type']=='cg']==[r['cg_id'] for r in rows]
assert all(s['next']==scenes[i+1]['scene_id'] for i,s in enumerate(scenes[:-1])) and scenes[-1]['next']==c['exit']
choices=[n for n in nodes if n['type']=='choice'];assert len(choices)==4 and sum(len(n['options']) for n in choices)==12
assert all(n['owner']=='Olivia' and n['kind']=='cosmetic' and len(n['options'])==3 for n in choices)
assert all(o['effect']=={} and o['political_delta']==o['unrest_delta']==o['clear_delta']==0 and o['response'] for n in choices for o in n['options'])
assert len(k['migration']['old_cg_to_new'])==8 and len(k['migration']['old_scene_to_new'])==4
assert len(set(k['migration']['old_cg_to_new'].values()))==8
assert set(lock['required_cg_ids'])=={r['cg_id'] for r in rows if r['elvir_lock_required']=='True'}
assert all('SAME approved Elvir' in r['prompt_en'] and lock['anchor_cg_id'] in r['prompt_en'] for r in rows if r['elvir_lock_required']=='True')
assert lock['anchor_cg_id'] in lock['required_cg_ids']
assert sum(n['type']=='commit' for n in nodes)==1
assert k['fixed_commit']['effects']['AIVIS_WIFE_DAUGHTERS_DEPARTED'] is True and k['fixed_commit']['effects']['AIVIS_DEPARTED_CAPITAL'] is False
assert all(k['fixed_commit'][x]==0 for x in ['political_delta','unrest_delta','clear_delta'])
v={n['id']:n['variants'] for n in nodes if n['type']=='variant'}
assert set(v['ACT03_MORNING'])==set(v['ACT03_FAMILY'])==set(k['resolution_enum'])
def tier(role,val):
 if type(val) is not int:return 'UNKNOWN'
 for name,(lo,hi) in k['clear_tiers'][role].items():
  if lo<=val<=hi:return name
 return 'UNKNOWN'
def summary(t):
 if 'UNKNOWN' in t:return 'UNKNOWN'
 z=t.count('ZERO')
 return 'MULTI_ZERO' if z>=2 else 'SINGLE_ZERO' if z==1 else 'SOME_WEAK' if 'WEAK' in t else 'STABLE'
count=0
for vals in itertools.product(*(list(range(k['clear_mapping'][r][1]+1))+[None] for r in 'AFTS')):
 ts=[tier(r,x) for r,x in zip('AFTS',vals)]
 assert all(v['CLEAR_'+r][t] for r,t in zip('AFTS',ts))
 assert v['CLEAR_SUMMARY'][summary(ts)]
 if None in vals:assert summary(ts)=='UNKNOWN'
 else:assert summary(ts)==('MULTI_ZERO' if vals.count(0)>=2 else 'SINGLE_ZERO' if vals.count(0)==1 else 'SOME_WEAK' if any(x in (1,2) for x in vals) else 'STABLE')
 for resolution in k['resolution_enum']:
  assert v['ACT03_MORNING'][resolution] and v['ACT03_FAMILY'][resolution]
  count+=1
for role in 'AFTS':
 for bad in [-1,True,1.5,'0',999]:assert tier(role,bad)=='UNKNOWN'
assert all(x in ''.join(n.get('text','') for n in nodes) for x in ['起床了，大公主。','你老爸找你。','西北方','諾雷拉跟女兒已經先出發了。'])
print(f'PASS: {count:,} resolution × CLEAR combinations; 5 scenes, 20 CG, 4 cosmetic groups / 12 options, 8 legacy CG mappings; {len(lock["required_cg_ids"])} Elvir lock shots. Reference data tests only.')
