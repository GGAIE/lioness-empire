"""Import all 12 optional character events, exact branch matrices and 92 CGs."""
import json,re,hashlib
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
SRC=ROOT/'content/sources/random-acts'
CHAR={'A':'alinda','F':'finley','T':'tamara','S':'shalia'}
BGM={'A':'BGM_MOTIF','F':'BGM_LEDGER','T':'BGM_SIGIL','S':'BGM_DANCE'}
# Checked against actual main scene endings and the supplied contextual gates.
ANCHORS={
 'A-R01':['EP04_ACT03_SC02_COMMON','EP06_ACT02_SC04_COMMON'],
 'A-R02':['EP04_ACT03_SC02_COMMON','EP06_ACT02_SC05'],
 'A-R03':['EP07_ACT05_SC01_W_A','EP08_ACT03_SC05_W_F10_COMMON','EP09_ACT03_SC07_S_C_F12_COMMON'],
 'F-R01':['EP05_ACT04_SC02_C1_COMMON','EP08_ACT05_SC04_W_ACADEMY_F13_COMMON'],
 'F-R02':['EP08_ACT05_SC04_W_ACADEMY_F13_COMMON','EP08_ACT05_SC05_W_ACADEMY_F15_COMMON'],
 'F-R03':['EP07_ACT03_SC06_S_C09_COMMON','EP07_ACT03_SC07_W_W10_COMMON','EP08_ACT05_SC05_W_ACADEMY_F15_COMMON'],
 'F-R04':['EP06_ACT03_SC04_FLAVOR_06A_COMMON','EP08_ACT05_SC05_W_ACADEMY_F15_COMMON'],
 'T-R01':['EP04_ACT03_SC05','EP04_ACT04_SC05','EP06_ACT04_SC03_T2_A','EP06_ACT04_SC03_T2_B'],
 'T-R02':['EP04_ACT04_SC05','EP06_ACT04_SC03_T2_A','EP06_ACT04_SC03_T2_B'],
 'T-R03':['EP09_ACT03_SC04_S_A_F04_COMMON','EP09_ACT04_SC06_W_F25_COMMON'],
 'S-R01':['EP04_ACT04_SC04','EP05_ACT05_SC04_ACCEPT','EP06_ACT04_SC02_T_A','EP06_ACT04_SC02_F_A'],
 'S-R02':['EP04_ACT04_SC04','EP05_ACT05_SC04_ACCEPT','EP06_ACT04_SC02_T_A','EP06_ACT04_SC02_F_A'],
}
ROLES={'奧莉薇雅':'OLIVIA','艾琳達':'ALINDA','芬利':'FINLEY','塔馬拉':'TAMARA','莎莉亞':'SHALIA','莎莉雅':'SHALIA'}
VERSES=['通達人步步謹慎','謀士眾多，所謀乃成','你們各人的重擔要互相擔當','所求於管家的，是要他有忠心']
def read(p):return json.loads(p.read_text(encoding='utf-8-sig'))
def write(p,d):p.parent.mkdir(parents=True,exist_ok=True);p.write_text(json.dumps(d,ensure_ascii=False,indent=2)+'\n',encoding='utf8')
def eq(path,value):return dict(path=path,op='eq',value=value)
def flagkey(e,c):return 'RANDOM_'+e.replace('-','_')+'_'+c
def hashes(path,a):
 for n,h in a['sourceChecksums'].items():assert hashlib.sha256((path/n).read_bytes()).hexdigest()==h
 for item in a['images']:assert hashlib.sha256((ROOT/item['path']).read_bytes()).hexdigest()==item['sha256']
class Builder:
 def __init__(self,d,chars,sections):
  self.d=d;self.e=d['event_id'];self.title=d['title'];self.chars=chars;self.sections=sections
  self.prefix='RANDOM_'+self.e.replace('-','_')+'_';self.nodes=[];self.shots=[];self.menus=[]
  self.choices={x['id']:x for x in d['choices']};self.roles=dict(ROLES)
  # All explicit speaker prefixes in the supplied script/branch data are actual roles, not narration labels.
  self.root_title={}
 def start(self,i,title,suffix='',image=None):
  self.i=i;self.section_title=title;self.cg=image;self.pending=None
  self.node=dict(id=f'{self.prefix}SC{i:02}{suffix}',chapter='RANDOM_ACTS',act=self.e,sceneNumber=i,title=title,
    pov='OLIVIA',cast=['OLIVIA'],kind='narrative',status='DRAFT',playback='READER',scoring='NONE',
    randomActId=self.e,source=f'sources/random-acts/{CHAR[self.e[0]]}/{self.e}/01_FULL_SCRIPT.md',version='1.2.0',
    knowledge=dict(knows=['事件當下已知的委託和現場情況。'],withheld=['其他未完成事件的結果。']),segments=[],choices=[],
    bgm=BGM[self.e[0]],presentation=dict(fit='contain',focusX=50,focusY=50,zoom=1,panX=0,fadeMs=600))
  if image:self.node['cg']=image
 def who(self,role):
  if role in self.roles:return self.roles[role]
  # Generic guests have event-local IDs; no named canon character is invented.
  k=f'RANDOM_{self.e.replace("-","_")}_ROLE_{len(self.roles)-len(ROLES)+1:02}'
  self.roles[role]=k;self.chars.setdefault(k,role);return k
 def emit(self,text,role=None,when=None,kind='narration'):
  assert text
  row=dict(id=f'L{len(self.node["segments"])+1:03}',kind=kind,text=text,visual='SCENE')
  if role and role!='旁白':
   k=self.who(role);row.update(kind='dialogue',speaker=k,speakerLabel=role,text='「'+text+'」')
   if k not in self.node['cast']:self.node['cast'].append(k)
  if when:row['when']=when
  if self.pending:
   row['cg']=self.pending;self.pending=None
  self.node['segments'].append(row)
 def paragraph(self,text,when=None):
  text=re.sub(r'〔記錄：[^〕]+〕','',text).strip()
  # Preserve unprefixed narration before an inline attributed quote, and split every explicit reply.
  pieces=re.split(r'(?:(?<=。)|(?<=！)|(?<=？)|(?<=！)|(?<=\n)|^)\s*([^。！？；，、：「」\s｜]{1,12})｜',text)
  if pieces[0].strip():self.emit(pieces[0].strip(),when=when)
  for idx in range(1,len(pieces),2):
   self.emit(pieces[idx+1].strip(),pieces[idx],when)
 def cue(self,id):
  assert id not in self.shots and not self.pending;self.shots.append(id);self.cg=id;self.pending=id
  if not self.node.get('cg') and not self.node['segments']:self.node['cg']=id
 def finish(self,**fields):
  assert self.node['segments'] and self.pending is None,self.node['id']
  self.node.update(fields);self.nodes.append(self.node)
 def menu(self,key):
  q=self.choices[key];assert q['scene']==self.i
  self.emit(q['prompt'],kind='caption')
  base=self.prefix+f'SC{self.i:02}_{key}';image=self.cg
  opts=[dict(id=x['id'],text=x['text'],next=base+'_'+x['id'],
             effects=[dict(type='flag',key=flagkey(self.e,key),value=x['id'])]) for x in q['options']]
  self.finish(kind='choice',choiceMode='STORY',scoring='STORY_EFFECTS',choices=opts)
  for x in q['options']:
   self.start(self.i,self.section_title,'_'+key+'_'+x['id'],image)
   self.emit(x['text'],'奧莉薇雅')
   self.paragraph(x['reaction'])
   self.finish(next=base+'_COMMON')
  self.start(self.i,self.section_title,'_'+key+'_COMMON',image);self.menus.append(key)
 def ending(self,index,raw):
  e=self.d['endings'][index]
  assert raw==e['reaction'],(self.e,index,raw,e['reaction'])
  combos=[dict(all=[eq('flags.'+flagkey(self.e,'C01'),m['C01']),eq('flags.'+flagkey(self.e,'C02'),m['C02'])])
          for m in self.d['resolution_matrix'] if m['ending_id']==e['id']]
  when=combos[0] if len(combos)==1 else dict(any=combos)
  # The first result image is shared by *all* variants, not the first branch only.
  self.paragraph(raw,when)
 def build(self,txt):
  heads=list(re.finditer(r'^## SC(\d\d)〈([^〉]+)〉\s*$',txt,re.M));last=len(heads)
  assert last*2==len(self.d['cg_ids'])
  for j,h in enumerate(heads,1):
   assert int(h[1])==j
   self.start(j,h[2]);self.root_title[j]=h[2]
   key=f'RANDOM_ACTS_{self.e}_SC{j:02}'
   existing=next(v for a in self.sections.values() for v in a.values() if v['text']==VERSES[j-1])
   self.sections.setdefault(key,{})[h[2]]=existing
   block=txt[h.end():heads[j].start() if j<last else len(txt)]
   skip=False;result=0;resultCg=None
   for row in block.splitlines():
    row=row.strip()
    if not row:continue
    cg=re.fullmatch(r'\*\*〔CG_INSERT: ([^〕]+)〕\*\*',row)
    if cg:
     skip=False;self.cue(cg[1]);resultCg=None;continue
    menu=re.fullmatch(r'### (C\d\d)｜(.+)',row)
    if menu:
     self.menu(menu[1]);skip=True;continue
    outcome=re.fullmatch(r'\*\*〔結果演出｜[^〕]+〕\*\*\s*(.+)',row)
    if outcome:
     skip=False
     if resultCg is None:resultCg=self.pending or self.cg
     self.pending=resultCg
     self.ending(result,outcome[1]);result+=1;continue
    if skip:continue
    if row.startswith(('---','#','〔','**〔')):raise ValueError((self.e,row))
    self.paragraph(row)
   if result:assert result==len(self.d['endings'])
   if j<last:
    target=self.prefix+f'SC{j+1:02}'
    if not self.node['segments']:
     empty=self.node['id'];assert not self.pending
     for previous in self.nodes:
      if previous.get('next')==empty:previous['next']=target
    else:self.finish(next=target)
   else:self.finish(kind='end',randomActEnd=True)
  assert self.menus==['C01','C02'] and self.shots==self.d['cg_ids'],(self.e,self.shots,self.menus)
  return self.nodes

def main():
 manifest=read(ROOT/'content/manifests/story.json');characters=read(ROOT/'content/characters/index.json')
 scripture=read(ROOT/'packages/narrative-core/scene-scriptures.json');titles=read(ROOT/'packages/narrative-core/act-titles.json')
 assets=[a for a in read(ROOT/'content/manifests/assets.json') if not re.fullmatch(r'[AFTS]-R\d{2}-SC\d{2}-CG\d{2}',a['id'])]
 mainScenes={s['id']:s for p in (ROOT/'content/episodes').glob('ep*/chapter.json') for s in read(p)['scenes']}
 nodes=[];entries=[]
 for name in CHAR.values():
  folder=SRC/name;audit=read(folder/'asset-audit.json');hashes(folder,audit)
  for p in sorted(folder.glob('*/04_BRANCH_DATA.json')):
   d=read(p);b=Builder(d,characters,scripture['sections']);nodes.extend(b.build((p.parent/'01_FULL_SCRIPT.md').read_text(encoding='utf8')))
   eid=d['event_id'];ids=ANCHORS[eid]
   assert len(d['resolution_matrix'])==9
   for anchor in ids:assert anchor in mainScenes,(eid,anchor)
   for q in d['choices']:manifest['flags'].setdefault(flagkey(eid,q['id']),dict(initial='UNSET',description=f'{eid} 事件內部選擇。'))
   entries.append(dict(id=eid,title=d['title'],character=CHAR[eid[0]],entry=b.nodes[0]['id'],end=b.nodes[-1]['id'],
      anchors=ids,choices=[flagkey(eid,'C01'),flagkey(eid,'C02')],outcomes=[
      dict(first=m['C01'],second=m['C02'],ending=m['ending_id'],success=m['result']=='成功') for m in d['resolution_matrix']]))
   titles['RANDOM_ACTS_'+eid]=d['title']
   for x in audit['images']:
    if x['event']==eid:assets.append(dict(id=x['id'],type='cg',src=x['path'],label=b.root_title[int(x['id'].split('-SC')[1][:2])],status='APPROVED',source=audit['archive']))
 manifest['chapters']=[c for c in manifest['chapters'] if c['id']!='RANDOM_ACTS']+[dict(id='RANDOM_ACTS',title='角色隨機事件',libraryOnly=True,status='DRAFT_AVAILABLE',file='episodes/random-acts/chapter.json')]
 manifest['randomActs']=entries
 write(ROOT/'content/episodes/random-acts/chapter.json',dict(schemaVersion=1,id='RANDOM_ACTS',version='1.2.0',status='DRAFT',source='四位角色隨機 ACT v1.2 完整劇本。',scenes=nodes))
 for p,d in [('content/manifests/story.json',manifest),('content/manifests/assets.json',assets),('content/characters/index.json',characters),('packages/narrative-core/scene-scriptures.json',scripture),('packages/narrative-core/act-titles.json',titles)]:write(ROOT/p,d)
 print(len(entries),'events',len(nodes),'nodes',sum(len(s['segments']) for s in nodes),'segments',sum(len(s['choices']) for s in nodes),'choices',sum(1 for a in assets if re.fullmatch(r'[AFTS]-R\d{2}-SC\d{2}-CG\d{2}',a['id'])),'images')
if __name__=='__main__':main()
