"""Import Star ACT02 v1.2: ordered events, read-only advisory variants, approved balance."""
import hashlib
import itertools
import json
from pathlib import Path

ROOT=Path(__file__).resolve().parents[1]
SOURCE='sources/ep10/act02/star'
PREFIX='EP10_STAR_ACT02_'
ENTRY=PREFIX+'SC01'
FILM='The Great Gatsby'
VERSION='0.35.0-ep10-star-act02'
ROLES={'奧莉薇雅':'OLIVIA','芬利':'FINLEY','艾維斯':'AIVIS','塔馬拉':'TAMARA',
       '莎莉雅':'SHALIA','艾琳達':'ALINDA','米耶爾':'MIYER',
       '領主':'EP10_BANQUET_LORD','領主代表':'PARLIAMENT_LORD_DELEGATE'}
BGM=['BGM_DANCE','BGM_LEDGER','BGM_SIGIL','BGM_LEDGER','BGM_DANCE','BGM_MOTIF']
VERSES=['群臣按時吃喝','你們各人的重擔要互相擔當','我們行善，不可喪志',
        '都要按公義判斷','地的益處歸眾人','所求於管家的，是要他有忠心']
CLEAR={'A':'alinda','F':'finley','T':'tamara','S':'shalia'}
CONTACT='flags.EP09_S4_NILS_INTERMEDIARY'
SEAL='historicalFlags.FINLEY_SECRETARY_SEAL'
RESCUE='flags.EP_INTERLUDE_EAST_ALARM_EAST_RESCUE'


def read(p):return json.loads(p.read_text(encoding='utf-8-sig'))
def write(p,x):p.write_text(json.dumps(x,ensure_ascii=False,indent=2)+'\n',encoding='utf8')
def eq(p,v):return dict(path=p,op='eq',value=v)
def allof(*x):return dict(all=list(x)) if len(x)>1 else x[0]
def anyof(*x):return dict(any=list(x)) if len(x)>1 else x[0]
def neg(x):return {'not':x}


GATE=allof(eq('politicalRoute','SACRED'),anyof(eq('tarotRoute','STAR'),
    allof(eq('tarotRoute','NONE'),anyof(eq(RESCUE,'DISPATCHED'),eq(RESCUE,'UNSET')))))
CONDITIONS={
 'INTERMEDIARY_SHALIA':eq(CONTACT,'SHALIA'),
 'INTERMEDIARY_TAMARA':eq(CONTACT,'TAMARA'),
 'INTERMEDIARY_UNKNOWN':neg(anyof(eq(CONTACT,'SHALIA'),eq(CONTACT,'TAMARA'))),
 'SEAL_TRUE':eq(SEAL,True),'SEAL_FALSE':eq(SEAL,False),
 'SEAL_UNKNOWN':neg(anyof(eq(SEAL,True),eq(SEAL,False)))
}


class Builder:
 def __init__(self,d,c,assets,balance):
  self.choices={q['id']:q for q in d['choices']};self.rules=c;self.assets=assets
  self.balance=balance;self.nodes=[];self.shots=[];self.menus=[]
  self.tiers={}
  for k in CLEAR:
   p='clear.'+CLEAR[k]
   t={name:anyof(*(eq(p,i) for i in range(lo,hi+1))) for name,(lo,hi) in c['tiers'][k].items()}
   t['UNKNOWN']=neg(anyof(*t.values()));self.tiers[k]=t
 def start(self,s,suffix='',cg=None):
  self.scene=s;self.held=cg;self.pending=None
  n=int(s['scene_id'][-2:])
  self.node=dict(id=s['scene_id']+suffix,chapter='EP10',act='ACT02',sceneNumber=n,
   title=s['title'],pov='OLIVIA',cast=['OLIVIA'],kind='narrative',status='DRAFT',playback='READER',
   scoring='NONE',source=f'{SOURCE}/01_FULL_SCRIPT.md',version='1.2.0',planNodeId='EP10_ACT02',
   availableWhen=GATE,entryTarot='STAR',knowledge=dict(knows=['宴會、既有政治協調與歷史合作紀錄。'],
    withheld=['正式登基、尼爾斯事件結果、未核定的新席次與授權。']),
   segments=[],choices=[],directions=[],bgm=BGM[n-1],
   presentation=dict(fit='contain',focusX=50,focusY=50,zoom=1,panX=0,fadeMs=700))
  if cg:self.node['cg']=cg
  if not suffix:self.node['directions'].append(dict(beforeSegment=0,cue='配樂方向',text=s['bgm_cue']))
 def emit(self,text,role='旁白',when=None,kind='narration'):
  p=dict(id=f'L{len(self.node["segments"])+1:03}',kind=kind,text=text,visual='SCENE')
  if role!='旁白':
   who=ROLES[role];p.update(kind='dialogue',speaker=who,speakerLabel=role,text='「'+text+'」')
   if who not in self.node['cast']:self.node['cast'].append(who)
  if when:p['when']=when
  if self.pending:
   image,cond=self.pending
   assert when==cond,(image,when,cond)
   p['cg']=image;self.pending=None
  self.node['segments'].append(p)
 def line(self,r,when=None):self.emit(r['text'],r['speaker'],when)
 def listed(self,lines,when=None):
  if isinstance(lines,str):lines=lines.splitlines()
  for row in lines:
   role,text=row.split('｜',1);self.emit(text,role,when)
 def cue(self,n):
  ident=n['cg_id'];assert ident in self.assets and ident not in self.shots and self.pending is None
  assert self.assets[ident]['condition']==n['condition']
  cond=None if n['condition']=='COMMON' else CONDITIONS[n['condition']]
  self.shots.append(ident);self.pending=(ident,cond);self.held=ident
  if not self.node.get('cg') and not self.node['segments']:
   assert not cond;self.node['cg']=ident
 def finish(self,**x):
  assert self.node['segments'] and self.pending is None
  self.node.update(x);self.nodes.append(self.node)
 def menu(self,ident):
  q=self.choices[ident];assert q['owner']=='Olivia' and q['scene_id']==self.scene['scene_id']
  assert len(q['options'])==3 and ident not in self.menus
  political=q['type']=='POLITICAL_DRAFT'
  self.emit(q['prompt'],kind='caption')
  base=self.scene['scene_id'];image=self.held;options=[]
  for a in q['options']:
   letter=a['id'][-1];eff=a['effects']
   assert eff['clear_delta']==0 and not eff['permanent_flags']
   if political:
    assert eff['political_delta'] is None and eff['unrest_delta'] is None
    v=self.balance['choices'][ident][letter]
    effects=[dict(type='points',delta=v['political']),dict(type='unrest',delta=v['unrest'],clamp=True)]
    effects=[e for e in effects if e['delta']]
   else:
    assert eff['political_delta']==eff['unrest_delta']==0;effects=[]
   options.append(dict(id=letter,text=a['label'],next=base+'_'+letter,effects=effects))
  self.finish(kind='choice',choiceMode='STORY' if political else 'DIALOGUE_FLAVOR',
              scoring='STORY_EFFECTS' if political else 'NONE',choices=options)
  for a in q['options']:
   self.start(self.scene,'_'+a['id'][-1],image)
   if not political or a['response'][0]['speaker']!='奧莉薇雅':
    self.emit(a['label'],'奧莉薇雅')
   for r in a['response']:self.line(r)
   self.finish(next=base+'_COMMON')
  self.start(self.scene,'_COMMON',image);self.menus.append(ident)
 def summary(self):
  r=self.rules['summary'];t=self.tiers
  self.listed(r['intro'])
  zeros=[t[k]['ZERO'] for k in CLEAR];weaks=[t[k]['WEAK'] for k in CLEAR]
  known=allof(*(neg(t[k]['UNKNOWN']) for k in CLEAR))
  multi=anyof(*(allof(a,b) for a,b in itertools.combinations(zeros,2)))
  one=allof(anyof(*zeros),neg(multi));nozero=neg(anyof(*zeros));allweak=allof(*weaks)
  for k in CLEAR:
   # Source order A,F,T,S. Each known shortfall is emitted exactly once.
   self.listed(r['per_zero'][k],t[k]['ZERO'])
   self.listed(r['per_weak'][k],t[k]['WEAK'])
  cases={
    'MULTI_ZERO':allof(known,multi),'SINGLE_ZERO':allof(known,one),
    'ALL_WEAK':allof(known,allweak),
    'SOME_WEAK':allof(known,nozero,anyof(*weaks),neg(allweak)),
    'STABLE':allof(known,nozero,neg(anyof(*weaks))),
    'UNKNOWN':neg(known)}
  for k,lines in r['aggregate'].items():self.listed(lines,cases[k])
  reverse=allof(known,one,t['F']['CORE'],anyof(t['A']['ZERO'],t['T']['ZERO'],t['S']['ZERO']))
  self.listed(r['reverse_hint'],allof(reverse,CONDITIONS['SEAL_TRUE']))
  self.listed(r['seal_missing_hint'],allof(reverse,CONDITIONS['SEAL_FALSE']))
  self.listed(r['close'])
 def build(self,scenes):
  for i,s in enumerate(scenes,1):
   assert s['scene_id']==f'{PREFIX}SC{i:02}' and s['pov']=='Olivia'
   self.start(s)
   for n in s['nodes']:
    typ=n['type']
    if typ=='cg':self.cue(n)
    elif typ=='line':self.line(n)
    elif typ=='choice':self.menu(n['choice_id'])
    elif typ=='clear_variant':
     k=n['character'];assert n['variants_ref']==k
     shot=self.pending
     if shot:assert shot[1] is None
     for level,lines in self.rules['variants'][k].items():
      when=self.tiers[k][level]
      if shot:self.pending=(shot[0],when)
      self.listed(lines,when)
    elif typ=='conditional_lines':self.listed(n['lines'],CONDITIONS[n['condition']])
    elif typ=='history_variant':
     # EP09 only records that Vellmont sought Kara, NOT outcome. Neither
     # success nor failure can be inferred; the author's UNKNOWN is the fallback.
     assert n['key']=='VILMONT_OUTCOME';self.listed(n['cases']['UNKNOWN'])
    elif typ=='clear_summary':
     assert n['placement']=='SC06-EX' and self.held==n['reuse_cg'];self.summary()
    else:raise ValueError(n)
   if i<6:
    assert s['next']==f'{PREFIX}SC{i+1:02}';self.finish(next=s['next'])
   else:
    assert s['next']=='EP10_STAR_ACT03_SC01'
    self.finish(kind='end',completion=dict(title='第二幕完 · '+FILM,scope='ACT',
                 nextChapterId='EP10',policy='NO_SCORING',pendingLabel='第三幕 · 敬請期待'))
  assert self.menus==['C02_01','P02_01','P02_02','P02_03','C02_02','C02_03']


def main():
 folder=ROOT/'content'/SOURCE
 audit=read(folder/'asset-audit.json')
 for k,sha in audit['sourceChecksums'].items():assert hashlib.sha256((folder/k).read_bytes()).hexdigest()==sha,k
 for a in audit['images']:assert hashlib.sha256((ROOT/a['path']).read_bytes()).hexdigest()==a['sha256'],a['id']
 d=read(folder/'act02_content.json');c=read(folder/'character_clear_check.json');balance=read(folder/'approved-balance.json')
 assert d['route_gate']=={'ROUTE_06':'SACRED','TAROT_ROUTE':'STAR'} and d['entry']==ENTRY
 assert d['exit']=='EP10_STAR_ACT03_SC01' and d['guards']['political_effects_pending']
 assert balance['approved'] and set(balance['choices'])=={'P02_01','P02_02','P02_03'}
 assert len(audit['images'])==29 and len(d['scenes'])==len(d['choices'])==6
 b=Builder(d,c,{a['id']:a for a in audit['images']},balance);b.build(d['scenes'])
 assert b.shots==[a['id'] for a in audit['images']]
 path=ROOT/'content/episodes/ep10/chapter.json';p=read(path)
 others=[s for s in p['scenes'] if not s['id'].startswith(PREFIX)]
 prior=next(s for s in others if s['id']=='EP10_STAR_ACT01_SC07')
 prior['completion'].update(nextSceneId=ENTRY,nextLabel='第二幕〈'+FILM+'〉',continueLabel='進入第二幕')
 prior['completion'].pop('pendingLabel',None)
 p.update(source='戰車、星星與高塔線第一幕及戰車、星星線第二幕完整劇本；共102張CG。',scenes=others+b.nodes);write(path,p)
 path=ROOT/'content/manifests/story.json';p=read(path);p['version']=VERSION;write(path,p)
 path=ROOT/'content/manifests/assets.json';a=[x for x in read(path) if not x['id'].startswith(PREFIX)]
 a.extend(dict(id=r['id'],type='cg',src=r['path'],label=r['label'],status='APPROVED',source=audit['archive']) for r in audit['images']);write(path,a)
 path=ROOT/'content/characters/index.json';p=read(path);p.setdefault('EP10_BANQUET_LORD','領主');write(path,p)
 path=ROOT/'packages/narrative-core/act-titles.json';p=read(path);p['EP10_ACT02_SACRED']=FILM;write(path,p)
 path=ROOT/'packages/narrative-core/scene-scriptures.json';p=read(path);sections=p['sections']
 for i,(s,verse) in enumerate(zip(d['scenes'],VERSES),1):
  match=next(v for a in sections.values() for v in a.values() if v['text']==verse)
  sections.setdefault(f'EP10_ACT02_SC{i:02}',{})[s['title']]=match
 write(path,p)
 print(len(b.nodes),'nodes',sum(len(n['segments']) for n in b.nodes),'segments',sum(len(n['choices']) for n in b.nodes),'options',len(b.shots),'CG')


if __name__=='__main__':
    main()
    if (ROOT/'content/sources/ep10/act02/tower/asset-audit.json').exists():
        import runpy
        if (ROOT/'content/sources/random-acts/alinda/asset-audit.json').exists():
            runpy.run_path(str(ROOT/'scripts/import-random-acts.py'),run_name='__main__')
        runpy.run_path(str(ROOT/'scripts/import-ep10-tower-act02.py'),run_name='__main__')
    if (ROOT/'content/sources/ep10/act03/tower/approved-threshold.json').exists():
        import runpy
        runpy.run_path(str(ROOT/'scripts/import-ep10-act03.py'),run_name='__main__')
