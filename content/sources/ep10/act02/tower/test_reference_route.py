import unittest,json,csv,itertools
from pathlib import Path
from reference_route import act02,next_route
P=Path(__file__).parent
class Test(unittest.TestCase):
 def test_gate(self):
  for s,f,t,a in itertools.product(range(7),range(11),range(7),range(8)):
   expected='XIII' if s==f==0 else 'FORCED' if t==0 else 'COUNTEROFFENSIVE' if a>=4 else 'SOUTHERN_DEFENSE'
   self.assertEqual(next_route(s,f,t,a,4),expected)
   self.assertEqual(act02(s,f),'A' if s else 'B' if f else 'C')
 def test_contract(self):
  c=json.loads((P/'scene_contract.json').read_text()); ss=c['scenes']; self.assertEqual(len(ss),11)
  ids=[i for s in ss for i in s['cg_ids']]; self.assertEqual(len(ids),30); self.assertEqual(len(set(ids)),30)
  with (P/'cg_manifest.csv').open(encoding='utf-8-sig') as f: self.assertEqual(set(ids),{r['cg_id'] for r in csv.DictReader(f)})
  script=(P/'01_FULL_SCRIPT_ZH.md').read_text(); prompts=(P/'02_CG_PROMPTS_EN.md').read_text()
  for s in ss:
   self.assertIn(s['scene_id'],script)
   if s['pov']!='OLIVIA': self.assertFalse(s['choices'])
   for ch in s['choices']:
    self.assertIn('【CHOICE '+ch['id']+'】',script)
    for o in ch['options']: self.assertEqual(o['effects'],{})
  for i in ids: self.assertIn(i,prompts)
  self.assertEqual(ss[-1]['next_scene_id'],'ENDING_XIII_UI')
  self.assertEqual(sum(len(s['choices']) for s in ss),4)
 def test_pending_threshold(self):
  self.assertEqual(next_route(0,0,6,7,None),'XIII')
  self.assertEqual(next_route(1,0,0,7,None),'FORCED')
  with self.assertRaises(ValueError): next_route(1,0,1,7,None)
if __name__=='__main__': unittest.main(verbosity=2)
