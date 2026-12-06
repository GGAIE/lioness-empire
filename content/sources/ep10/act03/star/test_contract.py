from pathlib import Path
import json,csv,itertools
p=Path(__file__).parent
c=json.loads((p/'act03_content.json').read_text());k=json.loads((p/'scene_contract.json').read_text());s=c['scenes']; ids={x['scene_id'] for x in s}; prefix='EP10_STAR_ACT03_'
r=list(csv.DictReader((p/'cg_manifest.csv').open(encoding='utf-8-sig'))); rid={x['cg_id'] for x in r}
assert len(s)==len(ids)==9 and len(r)==len(rid)==32
assert sum(x['origin']=='original_id' for x in r)==27
assert sum(x['origin']=='expanded' for x in r)==5
nodes=[n for x in s for n in x['nodes']]; cg=[n['cg_id'] for n in nodes if n['type']=='cg']; assert len(cg)==32 and set(cg)==rid
choices=[n for n in nodes if n['type']=='choice']; assert len(choices)==6 and sum(n['kind']=='political' for n in choices)==4
for n in choices:
 assert n['owner']=='Olivia' and len(n['options'])==3
 for o in n['options']:
  assert o['response']
  if n['kind']=='cosmetic': assert o['effect']=={} and o['political_delta']==o['unrest_delta']==o['clear_delta']==0
  else: assert o['political_delta'] is None and o['unrest_delta'] is None
for x in s: assert x['next'] in ids|{'SEAL_GATE','CHOICE_GATE',c['exit']}
for o in next(n for n in choices if n['id']=='M03_01')['options']: assert o['effect']['next'] in ids
joint=[next(n for n in choices if n['id']==i)['options'] for i in ['M03_02','M03_03','M03_04']]
combos=[]
for opts in itertools.product(*joint):
 state={key:val for o in opts for key,val in o['effect'].items()}; ok=state==k['joint_success_rule']; combos.append(ok)
 assert ok==(tuple(o['id'] for o in opts)==('A','A','A'))
assert len(combos)==27 and sum(combos)==1
# Reference model only: committed results are immutable on replay; first completion is idempotent.
checks=0
for f,oldseal,completed,method in itertools.product(range(11),[False,True],[False,True],['grant','success','fail','alone']):
 mode='AUTO_EXISTING_SEAL' if oldseal else {'grant':'AUTO_NEW_SEAL','success':'JOINT_SUCCESS','fail':'JOINT_FAILED','alone':'ROYAL_ONLY'}[method]
 success=mode in ['AUTO_EXISTING_SEAL','AUTO_NEW_SEAL','JOINT_SUCCESS']; seal=oldseal or mode=='AUTO_NEW_SEAL'; delta=int(success and not completed and f<10); result=f+delta; done=completed or success
 assert f<=result<=10 and (not success or done) and (not oldseal or seal)
 assert seal==(oldseal or method=='grant')
 assert result+int(success and not done and result<10)==result
 assert (not success or delta in [0,1]) and (success or delta==0)
 checks+=1
# All four paths use the planned number of assets.
counts={x['scene_id'].split('_')[-1]:sum(n['type']=='cg' for n in x['nodes']) for x in s}
for path,total in [(['SC01','SC02','SC03A','SC08'],13),(['SC01','SC02','SC03B','SC03A','SC08'],17),(['SC01','SC02','SC03B','SC04B','SC05B','SC06B','SC07B','SC08'],29),(['SC01','SC02','SC03B','SC08'],14)]: assert sum(counts[x] for x in path)==total
print(f'PASS: 9 scenes, 32 CG IDs, 6 choice groups / 18 options, 27 joint combinations, {checks} reference state combinations, 4 route counts. No engine test.')
