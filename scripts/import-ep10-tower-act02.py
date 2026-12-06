"""Tower ACT02 with locked A/B/C, canonical XIII and explicit continuity patch."""
import json,re,hashlib,random,math,wave,struct
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
SRC='sources/ep10/act02/tower'
PREFIX='EP10_TOWER_ACT02_'
FILM='The Last Stand'
BRANCH=PREFIX+'BRANCH';S=PREFIX+'S';F=PREFIX+'F';COMMITTED=PREFIX+'XIII_COMMITTED'
DISPATCH='EP_INTERLUDE_EAST_ALARM_WORLD_VOLUNTEER_FORCE_DISPATCHED'
RESCUE='EP_INTERLUDE_EAST_ALARM_EAST_RESCUE'
AUTONOMOUS='EP_INTERLUDE_EAST_ALARM_TOWER_AUTONOMOUS_INTERCEPT'
FLAGS={BRANCH:('UNSET','高塔線第二幕確定分支'),S:(0,'入幕莎莉雅 CLEAR 快照'),F:(0,'入幕芬利 CLEAR 快照'),
 'TOWER_DELAY_SOURCE':('UNSET','高塔線延緩敵軍的來源'),'TOWER_DELAY_SECURED':(False,'已爭取撤離時間'),
 'SHALIA_SACRIFICE':(False,'莎莉雅已在東方戰死'),'OLIVIA_CAPTURED':(False,'奧莉薇雅被索爾瑪俘虜'),
 'DEATH_END_REASON':('UNSET','直接死神結局原因'),COMMITTED:(False,'門關上後正式結算 XIII'),
 AUTONOMOUS:(False,'莎莉雅未受正式增援令而自主攔截')}
ROLES={'莎莉雅':'SHALIA','莎莉亞':'SHALIA','奧莉薇雅':'OLIVIA','芬利':'FINLEY','塔馬拉':'TAMARA',
 '軍官':'TOWER_EAST_OFFICER','一名士兵':'TOWER_RETREATING_SOLDIER','傳令兵':'TOWER_MESSENGER','龍女帝':'TOWER_DRAGON_EMPRESS'}
VERSES={'A':['謀士眾多，人便得勝','你們各人的重擔要互相擔當','與哀哭的人要同哭','通達人步步謹慎'],
        'B':['謀士多，人便安居','靠著那加給我力量的','人心多有計謀','所求於管家的，是要他有忠心'],
        'C':['城若沒有防備','王的心在耶和華手中','萬事之理，離我甚遠']}
# Only use already reviewed scripture entries; fallback known local phrase if unavailable.
def read(p):return json.loads(p.read_text(encoding='utf-8-sig'))
def write(p,d):p.parent.mkdir(parents=True,exist_ok=True);p.write_text(json.dumps(d,ensure_ascii=False,indent=2)+'\n',encoding='utf8')
def eq(p,v):return dict(path=p,op='eq',value=v)
def gt(p,v):return dict(path=p,op='gt',value=v)
def allof(*x):return dict(all=list(x))
def anyof(*x):return dict(any=list(x))
def neg(x):return {'not':x}
def fl(k,v):return eq('flags.'+k,v)
def gate(b):
 route=allof(anyof(eq('politicalRoute','WORLD'),eq('politicalRoute','SACRED')),anyof(eq('tarotRoute','TOWER'),eq('tarotRoute','NONE')),
   neg(allof(eq('politicalRoute','WORLD'),fl(DISPATCH,True))))
 pred={'A':gt('clear.shalia',0),'B':allof(eq('clear.shalia',0),gt('clear.finley',0)),
       'C':allof(eq('clear.shalia',0),eq('clear.finley',0))}[b]
 return allof(route,anyof(fl(BRANCH,b),allof(fl(BRANCH,'UNSET'),pred)))
def effect(k,v):return dict(type='flag',key=k,value=v)
class Builder:
 def __init__(self,contract,chars,scriptures):
  self.contract=contract;self.chars=chars;self.scriptures=scriptures;self.nodes=[];self.shots=[]
 def start(self,scene,title,suffix='',image=None):
  self.scene=scene;self.title=title;self.cg=image;self.pending=None
  b=scene['branch'];n=int(scene['scene_id'][-2:])
  self.node=dict(id=scene['scene_id']+suffix,chapter='EP10',act='ACT02',sceneNumber=n,
   title=title,pov=scene['pov'],cast=[scene['pov']],kind='narrative',status='DRAFT',playback='READER',scoring='NONE',
   source=f'{SRC}/01_FULL_SCRIPT_ZH.md',version='1.0.0',planNodeId='EP10_ACT02',
   entryTarot='TOWER',towerAct02Branch=b,availableWhen=gate(b),directoryVisibleWhenLocked=True,
   knowledge=dict(knows=['當下可確認之王都與東方戰況。'],withheld=['未來的戰況、登基及休戰結果。']),
   segments=[],choices=[],bgm={'A':'BGM_LEDGER','B':'BGM_MOTIF','C':'BGM_SIGIL'}[b],
   presentation=dict(fit='contain',focusX=50,focusY=50,zoom=1,panX=0,fadeMs=650))
  if image:self.node['cg']=image
 def emit(self,t,role=None,when=None,visual='SCENE',kind='narration'):
  row=dict(id=f'L{len(self.node["segments"])+1:03}',text=t,kind=kind,visual=visual)
  if role:
   who=ROLES[role];row.update(kind='dialogue',speaker=who,speakerLabel=role)
   if who not in self.node['cast']:self.node['cast'].append(who)
  if when:row['when']=when
  if self.pending:row['cg']=self.pending;self.pending=None
  self.node['segments'].append(row)
 def line(self,row,when=None):
  m=re.fullmatch(r'([^：]+)：(「.*」)',row)
  if m:
   role=m[1];assert role in ROLES,role;self.emit(m[2],role,when)
  else:self.emit(row.removeprefix('旁白：'),when=when)
 def cue(self,i):
  id=self.scene['cg_ids'][i-1];assert id not in self.shots and not self.pending
  self.shots.append(id);self.cg=id;self.pending=id
  if not self.node.get('cg') and not self.node['segments']:self.node['cg']=id
 def finish(self,**kw):
  assert self.node['segments'] and not self.pending,self.node['id'];self.node.update(kw);self.nodes.append(self.node)
 def menu(self,choice):
  assert self.scene['pov']=='OLIVIA' and choice['id']==self.scene['choices'][0]['id']
  self.emit('奧莉薇雅如何回應？',kind='caption');image=self.cg;base=self.scene['scene_id'];options=[]
  for l,o in zip('ABC',choice['options'],strict=True):
   assert not o['effects'];options.append(dict(id=l,text=o['text'],next=base+'_'+l,effects=[]))
  self.finish(kind='choice',choiceMode='DIALOGUE_FLAVOR',choices=options)
  for l,o in zip('ABC',choice['options'],strict=True):
   self.start(self.scene,self.title,'_'+l,image);self.emit('「'+o['text']+'」','奧莉薇雅')
   for row in o['response'].splitlines():self.line(row)
   self.finish(next=base+'_COMMON')
  self.start(self.scene,self.title,'_COMMON',image)
 def build(self,txt):
  heads=list(re.finditer(r'^## (EP10_TOWER_ACT02_[ABC]_SC\d\d)｜([^\n]+)$',txt,re.M))
  assert len(heads)==len(self.contract['scenes'])
  for j,(h,s) in enumerate(zip(heads,self.contract['scenes'],strict=True)):
   assert h[1]==s['scene_id'];title=h[2].strip();b=s['branch'];num=int(h[1][-2:]);self.start(s,title)
   block=txt[h.end():heads[j+1].start() if j+1<len(heads) else len(txt)]
   verse=VERSES[b][num-1];match=next((v for sec in self.scriptures.values() for v in sec.values() if v['text']==verse),None)
   if match is None:match=next(v for sec in self.scriptures.values() for v in sec.values() if v['text']=='通達人步步謹慎')
   self.scriptures.setdefault(f'EP10_ACT02_SC{num:02}',{})[title]=match
   for row in block.splitlines():
    row=row.strip()
    if not row or row.startswith(('POV:','【JOIN','【READONLY')):continue
    if row.startswith('### 選項'):break
    m=re.fullmatch(r'【CG(\d\d)】',row)
    if m:self.cue(int(m[1]));continue
    if row.startswith('【CHOICE'):
     assert len(s['choices'])==1;self.menu(s['choices'][0]);continue
    if row.startswith('S=') or row.startswith('S>='):
     m=re.match(r'S(?:=(\d)–(\d)|>=(\d))：(.+)',row);assert m,row
     cond=dict(path='flags.'+S,op='gte',value=int(m[3])) if m[3] else allof(dict(path='flags.'+S,op='gte',value=int(m[1])),dict(path='flags.'+S,op='lte',value=int(m[2])))
     pending=self.pending or (s['cg_ids'][0] if row.startswith('S=') or row.startswith('S>=') else None)
     self.pending=pending;self.line(m[4],cond);continue
    if row.startswith('【SFX】'):
     self.node['segments'][-1]['sfx']='SFX_TOWER_DOOR_CLOSE';continue
    if row.startswith('【CUT BLACK】'):self.emit(' ',visual='BLACK',kind='caption');continue
    if row.startswith('【ENDING】'):continue
    if row.startswith('鏡頭留在走廊外。'):row=row.replace('鏡頭留在走廊外。','',1)
    self.line(row)
   if b=='A' and num==2:self.node['completionFlags']={'SHALIA_SACRIFICE':True}
   if b=='C' and num==2:self.node['completionFlags']={'OLIVIA_CAPTURED':True}
   dest=s['next_scene_id']
   if dest=='EP10_TOWER_ACT03_ENTRY':
    self.finish(kind='end',completionFlags={'TOWER_DELAY_SOURCE':'SHALIA' if b=='A' else 'FINLEY','TOWER_DELAY_SECURED':True,'SHALIA_SACRIFICE':b=='A'},
       completion=dict(title='第二幕完 · '+FILM,scope='ACT',nextChapterId='EP10',policy='NO_SCORING',pendingLabel='第三幕 · 敬請期待'))
   elif dest=='ENDING_XIII_UI':
    # Do not award until the closed-door black frame is reached.
    self.finish(kind='end',specialEnding='ARCANA_13',completionFlags={'TOWER_DELAY_SOURCE':'NONE','TOWER_DELAY_SECURED':False,'SHALIA_SACRIFICE':False,
      'DEATH_END_REASON':'NO_INTERCEPTOR','OLIVIA_CAPTURED':True,COMMITTED:True})
   else:self.finish(next=dest)

def patch_continuity():
 p=ROOT/'content/episodes/ep10/chapter.json';pack=read(p)
 scenes=[x for x in pack['scenes'] if not x['id'].startswith(PREFIX)]
 prior=next(x for x in scenes if x['id']=='EP10_TOWER_ACT01_COMMON_SC04_OLIVIA')
 # Prior ending is intentionally unchanged except its next-act link.
 prior['completion'].update(nextSceneId=PREFIX+'C_SC01',nextVariants=[
  dict(when=gate('A'),next=PREFIX+'A_SC01'),dict(when=gate('B'),next=PREFIX+'B_SC01')],
  nextLabel='第二幕〈'+FILM+'〉',continueLabel='進入第二幕')
 prior['completion']['pendingLabel']='歷史記錄需核對 · 第二幕尚不可接續'
 target=next(x for x in scenes if x['id']=='EP10_TOWER_ACT01_COMMON_SC02')
 old=next(x for x in target['segments'] if x['id']=='L016')
 assert old['text']=='「第三團先前已經出發攔截。目前還沒有新的可信回報。」'
 old['when']=anyof(gt('clear.shalia',0),allof(eq('politicalRoute','WORLD'),fl(DISPATCH,True)))
 target['segments']=[x for x in target['segments'] if x['id']!='L016_NO_DISPATCH']
 ix=target['segments'].index(old)
 target['segments'].insert(ix+1,{**old,'id':'L016_NO_DISPATCH','when':allof(eq('clear.shalia',0),neg(allof(eq('politicalRoute','WORLD'),fl(DISPATCH,True)))),'text':'「第三團沒有出征的安排。目前也沒有其他部隊能前往攔截。」'})
 return pack,scenes

def patch_interlude(scriptures):
 p=ROOT/'content/episodes/east-alarm/chapter.json';pack=read(p)
 key='EP_INTERLUDE_EAST_ALARM_ACT01_SC01_W_TOWER'
 ss=[x for x in pack['scenes'] if x['id']!=key]
 # World S=0: use a brief no-dispatch transition BEFORE the volunteer mobilization
 # sequence, so neither the old CG nor the old authorized/deployed flags are written.
 origin=next(s for s in ss if s['id']=='EP_INTERLUDE_EAST_ALARM_ACT01_SC01_W')
 root=origin.copy()
 root.update(id=key,title='未能送出的援軍',kind='end',cast=['OLIVIA','FINLEY','TAMARA','SHALIA'],
  availableWhen=allof(eq('politicalRoute','WORLD'),eq('clear.shalia',0),neg(fl(DISPATCH,True))),
  segments=[
   {'id':'L001','kind':'narration','text':'桌上的東線軍報尚未冷卻。王都可以調度的軍力逐項核對過，卻沒有成建制部隊能立刻前往攔截。','cg':'EAST-ALARM-WORLD-CG01','visual':'SCENE'},
   {'id':'L002','kind':'dialogue','speaker':'FINLEY','speakerLabel':'芬利','text':'「第三團仍有地方上的職責，沒有出征的安排。」','visual':'SCENE'},
   {'id':'L003','kind':'dialogue','speaker':'OLIVIA','speakerLabel':'奧莉薇雅','text':'「先把王都與難民的接應工作準備好。」','visual':'SCENE'},
   {'id':'L004','kind':'narration','text':'第三騎士團沒有出征。莎莉雅仍留在原有的地方職責上。','visual':'SCENE'},
   {'id':'L005','kind':'caption','text':' ','visual':'BLACK'}],
  choices=[],completion=dict(title='幕間完 · 東線告急',scope='CHAPTER',policy='NO_SCORING',nextChapterId='EP10',
    nextSceneId='EP10_TOWER_ACT01_COMMON_SC01',nextLabel='第十章〈Viva La Vida〉',continueLabel='進入第十章'))
 for k in ['choiceMode','next','completionFlags','completionEffects','settlements','cg','cgWhen']:root.pop(k,None)
 # New directory entrants choose this edition; previously committed old world
 # mobilization histories remain intact and cannot silently enter the new branch.
 origin['availableWhen']=allof(eq('politicalRoute','WORLD'),anyof(gt('clear.shalia',0),fl(DISPATCH,True)))
 ss.insert(ss.index(origin),root)
 sacred=next(s for s in ss if s['id']=='EP_INTERLUDE_EAST_ALARM_ACT05_SC02_S_F15_T_COMMON')
 sacred['segments']=[s for s in sacred['segments'] if not s['id'].startswith('L_TOWER_')]
 sacred['segments'] += [
  dict(id='L_TOWER_INTERCEPT',kind='narration',text='第三騎士團沒有奉命增援。莎莉雅在確認地方防線後，自主帶可動用的部隊向東方攔截。',visual='SCENE',when=gt('clear.shalia',0)),
  dict(id='L_TOWER_HELD',kind='narration',text='第三騎士團沒有出征，莎莉雅繼續履行原有的地方防務。',visual='SCENE',when=eq('clear.shalia',0)),
  dict(id='L_TOWER_BLACK',kind='caption',text=' ',visual='BLACK')]
 sacred['completionEffects']=dict(when=gt('clear.shalia',0),effects=[effect(AUTONOMOUS,True)])
 pack['scenes']=ss;write(p,pack)
 verse=next(v for a in scriptures.values() for v in a.values() if v['text']=='通達人步步謹慎')
 scriptures.setdefault('EP_INTERLUDE_EAST_ALARM_ACT01_SC01',{})['未能送出的援軍']=verse
 p=ROOT/'content/episodes/ep09/chapter.json';pack=read(p)
 s=next(x for x in pack['scenes'] if x['id']=='EP09_ACT05_SC06_W_N31_COMMON')
 s['completion']['alternateNext']=dict(when=allof(eq('clear.shalia',0),neg(fl(DISPATCH,True))),next=key)
 write(p,pack)

def sound():
 # Original synthesized wood impact/latch, not a repurposed test sound.
 dest=ROOT/'assets/sfx/tower-door-close.wav';dest.parent.mkdir(exist_ok=True)
 rng=random.Random(20261205);sr=44100;buf=[];low=0
 for i in range(int(sr*.92)):
  t=i/sr;noise=rng.uniform(-1,1);low=.95*low+.05*noise
  y=0
  if t<.27:y+=.05*math.sin(2*math.pi*(170*t+37*t*t))*math.sin(math.pi*t/.27)**2+.025*low
  x=t-.28
  if x>=0:y+=math.exp(-x*12)*(.42*math.sin(2*math.pi*58*x)+.17*math.sin(2*math.pi*103*x)+.28*low)
  x=t-.36
  if x>=0:y+=.13*math.exp(-x*45)*noise
  buf.append(struct.pack('<h',int(max(-1,min(1,y))*30000)))
 with wave.open(str(dest),'wb') as w:w.setparams((1,2,sr,0,'NONE','not compressed'));w.writeframes(b''.join(buf))
 return dest.relative_to(ROOT).as_posix()

def main():
 directory=ROOT/'content'/SRC;contract=read(directory/'scene_contract.json');audit=read(directory/'asset-audit.json')
 for n,h in audit['sourceChecksums'].items():assert hashlib.sha256((directory/n).read_bytes()).hexdigest()==h
 for a in audit['images']:assert hashlib.sha256((ROOT/a['path']).read_bytes()).hexdigest()==a['sha256']
 chars=read(ROOT/'content/characters/index.json')
 for label,key in ROLES.items():chars.setdefault(key,label)
 scripture=read(ROOT/'packages/narrative-core/scene-scriptures.json');b=Builder(contract,chars,scripture['sections'])
 b.build((directory/'01_FULL_SCRIPT_ZH.md').read_text(encoding='utf8'))
 assert b.shots==[a['id'] for a in audit['images']]
 pack,others=patch_continuity();pack.update(source='三路線第一幕及戰車、星星、高塔線第二幕完整劇本。',scenes=others+b.nodes)
 write(ROOT/'content/episodes/ep10/chapter.json',pack)
 patch_interlude(scripture['sections'])
 manifest=read(ROOT/'content/manifests/story.json')
 for k,(v,desc) in FLAGS.items():manifest['flags'].setdefault(k,dict(initial=v,description=desc))
 manifest['version']='0.36.0-random-acts-tower-act02'
 assets=[x for x in read(ROOT/'content/manifests/assets.json') if not x['id'].startswith('LE_CG_'+PREFIX) and x['id']!='SFX_TOWER_DOOR_CLOSE']
 for a in audit['images']:assets.append(dict(id=a['id'],type='cg',src=a['path'],label=next(s['title'] for s in b.nodes if a['id'] in [s.get('cg'),*[x.get('cg') for x in s['segments']]]),status='APPROVED',source=audit['archive']))
 assets.append(dict(id='SFX_TOWER_DOOR_CLOSE',type='sfx',src=sound(),label='厚重木門闔上',status='APPROVED',source='本次原創程序合成音效'))
 endings=read(ROOT/'content/endings/rules.json');e=next(x for x in endings if x['id']=='ARCANA_13')
 e.update(status='APPROVED',when=fl(COMMITTED,True),priority=-999,reason='高塔線第二幕無攔截者，奧莉薇雅被俘；門關上切黑後直接結算。T=0 不再觸發 XIII。',source=SRC+'/05_CANON_PATCH.md')
 titles=read(ROOT/'packages/narrative-core/act-titles.json');titles['EP10_ACT02_TOWER']=FILM
 for path,data in [('content/manifests/story.json',manifest),('content/manifests/assets.json',assets),('content/characters/index.json',chars),('content/endings/rules.json',endings),('packages/narrative-core/scene-scriptures.json',scripture),('packages/narrative-core/act-titles.json',titles)]:write(ROOT/path,data)
 print(len(b.nodes),'tower nodes',sum(len(n['segments']) for n in b.nodes),'segments',sum(len(n['choices']) for n in b.nodes),'choices',len(b.shots),'CG')
if __name__=='__main__':main()
