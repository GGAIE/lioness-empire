"""Offline reference contract test, not game-engine execution."""
from pathlib import Path
import csv,json,itertools,copy
p=Path(__file__).parent
content=json.loads((p/'act05_content.json').read_text()); contract=json.loads((p/'scene_contract.json').read_text()); locks=json.loads((p/'character_reference/visual_locks.json').read_text())
rows=list(csv.DictReader((p/'cg_manifest.csv').open(encoding='utf-8-sig'))); ids={r['cg_id'] for r in rows}; scenes=content['scenes']; allnodes=[n for s in scenes for n in s['nodes']]; prefix='EP10_STAR_ACT05_'
assert len(scenes)==9 and len(ids)==len(rows)==36 and sum(r['origin']=='original_id' for r in rows)==27
assert [s['scene_id'] for s in scenes]==contract['scene_order']
assert [s['next'] for s in scenes]==[s['scene_id'] for s in scenes[1:]]+['EP11_HANDOFF']
assert [n['cg_id'] for n in allnodes if n['type']=='cg']==[r['cg_id'] for r in rows]
assert all(r['target']=='1920x1080' and r['aspect_ratio']=='16:9' and r['filename']==r['cg_id']+'.png' and r['prompt_en'] for r in rows)
assert len({r['prompt_en'] for r in rows})==36
assert all(r['status']=='REGENERATE_REFERENCE_REQUIRED' for r in rows if r['scene_id']==prefix+'SC06' and r['origin']=='original_id')
assert scenes[5]['title']=='還沒有時間悲傷'
assert '第六騎士團比我們更早收到消息' in ''.join(n.get('text','') for n in scenes[4]['nodes'])
assert '我今天不是來找第六騎士團團長的' in ''.join(n.get('text','') for n in scenes[5]['nodes'])
choices=[n for n in allnodes if n['type']=='choice']; assert len(choices)==4
assert all(n['kind']=='cosmetic' and n['owner']=='Olivia' and len(n['options'])==3 for n in choices)
for k,field in [('GERHARD_ACT05_LOCK','gerhard_lock_required'),('ALINDA_ACT05_LOCK','alinda_lock_required'),('DRAGON_THROAT_PROBE_LOCK','probe_lock_required')]:
 assert set(locks[k]['ids'])=={r['cg_id'] for r in rows if r[field]=='True'}
 assert locks[k]['anchor'] in locks[k]['ids']
 assert all(k in r['prompt_en'] for r in rows if r[field]=='True') if k!='ALINDA_ACT05_LOCK' else all('@ALINDA_ARMOR' in r['prompt_en'] for r in rows if r[field]=='True')
assert all('never silver hair' in r['prompt_en'] for r in rows if '芬利' in r['cast_reference'])
commits=[n for n in allnodes if n['type']=='commit']; keys=['DRAGON_THROAT_PROBE_TRANSFERRED','GERHARD_DEAD','NILS_FACTION_INVOLVED','NILS_EVENT_PENDING_EP11']; assert [next(iter(n['effects'])) for n in commits]==keys
for n in commits: assert n['idempotent'] and all(n[k]==0 for k in ['political_delta','unrest_delta','clear_delta'])
def tier(x):
 if type(x)!=int or not 0<=x<=7:return 'UNKNOWN'
 return next(k for k,(lo,hi) in contract['clear_tiers'].items() if lo<=x<=hi)
assert all(tier(x)=='UNKNOWN' for x in [-1,8,True,None,'0',1.5])
# Simulate only the approved node contract and verify every choice combination is inert.
count=0
for a,contact,fin,opts in itertools.product([*range(8),None],contract['intermediary_enum'],contract['resolution_enum'],itertools.product('ABC',repeat=4)):
 t=tier(a); env={'intermediary':contact,'alinda_tier':t,'finley_resolution':fin}; state={'ALINDA_CLEAR':a,'FINLEY_CLEAR':6,'TAMARA_CLEAR':2,'SHALIA_CLEAR':4,'political':31,'unrest':14,'FINLEY_SECRETARY_SEAL':fin in ['AUTO_EXISTING_SEAL','AUTO_NEW_SEAL'],'ACT04_NILS_INTERMEDIARY':contact,'STAR_EP10_FINLEY_RESOLUTION':fin,'ELVIR_ABDICATION_INTENT':True,'AIVIS_FUTURE_DOMAIN':'ISEIS','NILS_ELIGIBILITY_TEST_SENTINEL':False}; initial=copy.deepcopy(state); played=[]; selected=iter(opts)
 for n in allnodes:
  if n['type']=='cg':
   when=n.get('when','ALWAYS'); enabled={'ALWAYS':True,'INTERMEDIARY_SHALIA':contact=='SHALIA','INTERMEDIARY_TAMARA':contact=='TAMARA','ALINDA_STABLE_OR_CORE':t in ['STABLE','CORE']}[when]
   if enabled: played.append(n['cg_id'])
  elif n['type']=='variant': assert n['variants'][env[contract['variant_dispatch'][n['id']]]]
  elif n['type']=='choice':
   sel=next(selected); o=next(o for o in n['options'] if o['id']==sel); assert o['response'] and o['effect']=={} and all(o[k]==0 for k in ['political_delta','unrest_delta','clear_delta'])
  elif n['type']=='commit':
   k=next(iter(n['effects'])); idx=keys.index(k); assert all(state.get(x) is True for x in keys[:idx]); state.update(n['effects']); state.update(n['effects']) # idempotence
 assert all(state[k]==v for k,v in initial.items()) and set(state)-set(initial)==set(keys)
 assert len(played)==36-(2 if contact=='UNKNOWN' else 1)-(0 if t in ['STABLE','CORE'] else 1)
 assert not (prefix+'SC01_CG02' in played and prefix+'SC01_CG03' in played)
 count+=1
assert count==9*3*6*81
print(f'PASS: 9 SC, 36 CG, 27 original IDs, 4 cosmetic choices / 12 options; {count:,} reference combinations; fixed commits ordered; art locks mapped.')
