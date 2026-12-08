"""EP10 ACT04: actual screenplay, exact art IDs, and route-specific historical receipts."""
import csv, hashlib, itertools, json, re, runpy
from pathlib import Path

ROOT=Path(__file__).resolve().parents[1]
C=ROOT/'content'
BASE=C/'sources/ep10/act04'
VERSION='0.38.0-ep10-act04'
FILMS={'chariot':'The Two Popes','star':"The King's Choice",'tower':'Dunkirk'}
# Reuse the established menu, paragraph and convergent-response builder.
prev=runpy.run_path(str(ROOT/'scripts/import-ep10-act03.py'),run_name='act03_builder')
read,write,eq,cmp,f,every,either,neg,enum,flag,pts,settle=(prev[k] for k in ('read','write','eq','cmp','f','every','either','neg','enum','flag','pts','settle'))
BaseBuilder=prev['Builder']
ROLES=BaseBuilder.emit.__globals__['ROLES']
ROLES.update({'撒拉非尼亞':'SERAPHINIA','艾維斯':'AIVIS','艾爾維爾':'ELVIR','艾莉西亞':'ALYSSIA','龍女帝':'TOWER_DRAGON_EMPRESS','貴族甲':'EP10_TOWER_TRAITOR_NOBLE_A','護衛':'EP10_TOWER_ESCORT_GUARD'})
FLAGS={}
def declare(k,initial,desc):
 FLAGS[k]=dict(initial=initial,description=desc);return k
def pref(r):return 'EP10_'+r.upper()+'_ACT04_'
def end(r):return dict(kind='end',completion=dict(title='第四幕完 · '+FILMS[r],scope='ACT',nextChapterId='EP10',policy='NO_SCORING',pendingLabel='第五幕 · 敬請期待'))
PICKS={q:declare('EP10_CHARIOT_'+q.replace('-','_')+'_PICK','UNSET','戰車第四幕已存活並支付之政治選擇 '+q) for q in ('M04-01','M04-02','M04-03')}
PAIDS=[enum(k,'ABC') for k in PICKS.values()]
ALL_PAID=every(*PAIDS)
SUPPORT=declare('HOLY_LIGHT_PUBLIC_SUPPORT_PROMISED',False,'戰車線撒拉非尼亞於聖安奴實際承諾正式公開支持，非公開表態已發生。')
MANOR=declare('ROYAL_MANOR_WILL_EXECUTION_STARTED',False,'王都莊園遺囑移交程序確定開始，未提前宣稱移交完成。')
OTD=declare('OTTEDAN_CHURCH_PROJECT_ALIGNED',False,'艾拉接手協調奧特丹聖光教堂建設案。')
SEVEN=declare('SEVEN_LANDS_NEGOTIATION_PENDING',False,'七領地商業與據點條件尚待協調，未完成法律讓渡。')
OUTCOME=declare('HEBE_SC09_OUTCOME','UNSET','戰車第四幕赫碧已實際回應的話語差分。')
GOOD=every(f(PICKS['M04-02'],'A'),f(PICKS['M04-03'],'A'))
WARN=either(f(PICKS['M04-02'],'C'),f(PICKS['M04-03'],'C'))
MIXED=every(neg(GOOD),neg(WARN))
HEBE_VARIANTS={'GOOD':GOOD,'MIXED':MIXED,'WARN':WARN}
RES=declare('EP10_STAR_ACT04_RES_SNAPSHOT','UNSET','星星第四幕入幕：核對秘書印而得出的前幕協調結果快照。')
CLEARS={'A':'alinda','F':'finley','T':'tamara','S':'shalia'}
CLEAR_SNAP={k:declare('EP10_STAR_ACT04_'+k+'_SNAPSHOT',-1,'星星第四幕入幕 '+v+' CLEAR，只供演出。') for k,v in CLEARS.items()}
FAMILY=declare('EP10_STAR_ACT04_FAMILY_COMMITTED',False,'父子與奧莉薇雅當面談妥未來安排的固定收據。')
FAMILY_FLAGS={
 'ELVIR_ABDICATION_INTENT':(False,True,'艾爾維爾表達未來退位意向，尚未正式退位。'),
 'AIVIS_ACCEPTS_OLIVIA_SUCCESSION':(False,True,'艾維斯同意未來由奧莉薇雅繼位。'),
 'AIVIS_FUTURE_DOMAIN':('UNSET','ISEIS','艾維斯未來計畫回西北王子封地伊賽斯。'),
 'AIVIS_DOMAIN_DEVELOPMENT_INTENT':(False,True,'艾維斯表示發展封地意向。'),
 'AIVIS_WIFE_DAUGHTERS_DEPARTED':(False,True,'艾維斯妻女已先行出發，未確認抵達。'),
 'AIVIS_DEPARTED_CAPITAL':(False,False,'艾維斯尚留王都，後續實際離開時才設真。'),
}
for k,(initial,_,desc) in FAMILY_FLAGS.items():declare(k,initial,desc)
TS=declare('EP10_TOWER_ACT04_T_SNAPSHOT',-1,'高塔第四幕黎明入場時塔馬拉 CLEAR 快照，分流不檢查芬利。')
BRANCH=declare('EP10_TOWER_ACT04_BRANCH','UNSET','高塔第四幕 T>0 的飛船撤離 A；T=0 的緊急傳送 B。')
AIR=declare('EP10_TOWER_ACT04_AIRSHIP_STATUS','UNSET','飛船實際接應、離開或遭封鎖的狀態。')
WOUND=declare('EP10_TOWER_ACT04_DRAGON_EMPRESS_LEFT_EYE_WOUNDED',False,'A 線龍女帝追擊時左眼受傷。')
ALINDA_LEFT=declare('EP10_TOWER_ACT04_ALINDA_LEFT_BEFORE_DAWN',False,'接應方為艾琳達時，在黎明前先行回領地。')
ESCAPE=declare('EP10_TOWER_ACT04_ESCAPE_METHOD','UNSET','高塔第四幕實際逃脫方式。')
DEST=declare('EP10_TOWER_ACT04_ESCAPE_DEST','UNSET','飛船航向或傳送抵達之地，不覆蓋前幕預定撤離點。')
ARRIVED=declare('EP10_TOWER_ACT04_OTTEDAN_ARRIVED',False,'B 線已實際安全抵達奧特丹。')
RECEIVER=declare('EP10_TOWER_ACT04_OTTEDAN_RECEIVER','UNSET','奧特丹接應者依原政治世界線。')
A_GATE=either(cmp('flags.'+TS,'gt',0),every(f(TS,-1),cmp('clear.tamara','gt',0)))
B_GATE=either(f(TS,0),every(f(TS,-1),eq('clear.tamara',0)))
ALINDA=f('TOWER_RECEPTION','ALINDA')
KAZ=f('TOWER_RECEPTION','KAZIMIR_LETTER')
SACRED=eq('politicalRoute','SACRED')
WORLD=eq('politicalRoute','WORLD')
SEAL='FINLEY_SECRETARY_SEAL'
RES_VALUES=['AUTO_EXISTING_SEAL','AUTO_NEW_SEAL','JOINT_SUCCESS','JOINT_FAILED','ROYAL_ONLY']
STAR_RES_SETTLES=[settle(every(f(RES,'UNSET'),f('STAR_EP10_FINLEY_RESOLUTION',v),eq('historicalFlags.'+SEAL,v.startswith('AUTO_'))),flag(RES,v)) for v in RES_VALUES]
STAR_RES_SETTLES.append(settle(f(RES,'UNSET'),flag(RES,'UNKNOWN')))
TOWER_BRANCH_SETTLES=[settle(every(f(BRANCH,'UNSET'),cmp('flags.'+TS,'gt',0)),flag(BRANCH,'A')),settle(every(f(BRANCH,'UNSET'),f(TS,0)),flag(BRANCH,'B'))]
BGM=['BGM_MOTIF','BGM_LEDGER','BGM_LEDGER','BGM_DANCE','BGM_MOTIF','BGM_DANCE','BGM_LEDGER','BGM_MOTIF','BGM_DANCE']

class Builder(BaseBuilder):
 def __init__(self,route,gate):
  self.route=route;self.gate=gate;self.nodes=[];self.shots=[];self.held=None;self.pending=None
  self.audit=read(BASE/route/'asset-audit.json')
  self.images={x['id']:x for x in self.audit['images']}
  for p,sha in self.audit['sourceChecksums'].items():assert hashlib.sha256((BASE/route/p).read_bytes()).hexdigest()==sha,p
  for x in self.images.values():assert hashlib.sha256((ROOT/x['path']).read_bytes()).hexdigest()==x['sha256'],x['id']
 def start(self,suffix='',req=None):
  self.pending=None
  sn=int(re.search(r'SC(\d+)',self.sc)[1])
  self.node=dict(id=self.sc+suffix,chapter='EP10',act='ACT04',sceneNumber=sn,title=self.title,
    pov='OLIVIA',cast=['OLIVIA'],kind='narrative',status='DRAFT',playback='READER',scoring='NONE',
    source='sources/ep10/act04/'+self.route+('/01_FULL_SCRIPT_ZH.md' if self.route=='tower' else '/01_FULL_SCRIPT.md'),
    version='1.0.0' if self.route=='star' else '1.1.0',planNodeId='EP10_ACT04',
    availableWhen=every(self.gate,*(self.req if req is None else req)),directoryVisibleWhenLocked=True,
    entryTarot=self.route.upper(),requirePositivePoliticalPoints=True,
    knowledge=dict(knows=['本場已知的歷史與當下事件。'],withheld=['未發生的第五幕、最終結局及正式王位變更。']),
    segments=[],choices=[],bgm=BGM[sn-1],presentation=dict(fit='contain',focusX=50,focusY=50,zoom=1,panX=0,fadeMs=700))
  if self.held:self.node['cg']=self.held
  if self.route=='star':
   self.node['entryClearSnapshots']=[dict(flag=CLEAR_SNAP[k],character=v) for k,v in CLEARS.items()]
   self.node['entryFlagSettlements']=STAR_RES_SETTLES
  elif self.route=='tower':
   self.node['entryClearSnapshot']=dict(flag=TS,character='tamara')
   self.node['entryFlagSettlements']=TOWER_BRANCH_SETTLES
 def emit(self,txt,role=None,w=None,visual='SCENE',kind='narration',cg=None):
  if self.pending and w:
   # Conditional image is attached to the first actual paragraph of this branch.
   assert not cg
   cg=self.pending;self.pending=None
  super().emit(txt,role,w,visual,kind,cg)
 def entries(self):
  assert len(self.shots)==len(self.images)==len(set(self.shots)),(self.route,set(self.images)-set(self.shots),len(self.shots))
  return [dict(id=x['id'],type='cg',src=x['path'],label=x['title'],status='APPROVED',source=self.audit['archive']) for x in self.images.values()]

def chariot(gate):
 b=Builder('chariot',gate);src=read(BASE/'chariot/scenes.json');choices=read(BASE/'chariot/choices.json')
 md=(BASE/'chariot/01_FULL_SCRIPT.md').read_text(encoding='utf-8-sig')
 sections=re.split(r'^## SC(\d+)〈([^\n]+)〉\s*\n',md,flags=re.M)
 for idx,s in enumerate(src):
  num,title,body=sections[1+idx*3:4+idx*3];assert int(num)==idx+1 and title==s['title']
  req=PAIDS if idx==7 else [*PAIDS,f(SUPPORT,True)] if idx==8 else []
  b.begin(s['id'],title,req);w=None;shot26=None;cgNum=0;menuIds=[]
  for ln in body.splitlines():
   txt=ln.strip()
   if not txt or txt=='---' or txt.startswith(('**地點','**登場')) or txt=='共同收束：':continue
   if txt.startswith('### CG'):
    cgNum=int(re.match(r'### CG(\d+)',txt)[1]);beat=next(x for x in s['beats'] if x['cg']==cgNum);b.cue(beat['file'].removesuffix('.png'));w=None
    if cgNum==26:shot26=b.held
    continue
   if txt.startswith('#### '):
    tag=txt.split()[1];w=HEBE_VARIANTS.get(tag)
    if cgNum==26 and w:b.pending=shot26
    continue
   q=re.fullmatch(r'\*\*(F\d+|M04-\d+)\*\*',txt)
   if q:
    q=q[1];assert choices[q]['cg']==cgNum;menuIds.append(q);political=q in PICKS
    opts=[]
    for a in choices[q]['options']:
     assert a['clear_delta']==0 and a['unrest_delta']==0
     responses=a['dialogue'].splitlines()
     if political and a.get('result'):responses+=a['result'].splitlines()
     o=dict(id=a['id'],label=a['label'],response=responses,effects=[pts(-a['ps_cost'])] if political else [])
     if political:o.update(survival=[flag(PICKS[q],a['id'])],req=[f(PICKS[q],a['id'])])
     opts.append(o)
    b.menu(q,opts,political,political,echo=not political,commonReq=[enum(PICKS[q],'ABC')] if political else [])
    continue
   if txt=='*FADE OUT*':b.emit(' ',visual='BLACK',kind='caption');continue
   if txt.startswith(('**ACT04 END**','*NEXT ACT05')):continue
   assert not txt.startswith(('#','**','*')),txt
   b.raw(txt,w)
  assert menuIds==[x['choice'] for x in s['beats'] if 'choice' in x]
  if idx==7:
   # All costs survived and the promise has actually been spoken. Never
   # write any promised-success flags after a failed earlier debit.
   b.node['completionEffects']=settle(every(ALL_PAID,f(SUPPORT,False)),flag(SUPPORT,True),flag(MANOR,True),flag(OTD,True),flag(SEVEN,True))
  if idx==8:
   b.node['settlements']=[settle(every(f(OUTCOME,'UNSET'),w),flag(OUTCOME,key)) for key,w in HEBE_VARIANTS.items()]
   b.close(None,**end('chariot'))
  else:b.close(s['next'])
 return b

def star(gate):
 b=Builder('star',gate);src=read(BASE/'star/act04_content.json');ct=read(BASE/'star/scene_contract.json')
 tiers={}
 for k,v in ct['clear_tiers'].items():
  key='flags.'+CLEAR_SNAP[k]
  conditions={label:every(cmp(key,'gte',lo),cmp(key,'lte',hi)) for label,(lo,hi) in v.items()}
  conditions['UNKNOWN']=neg(either(*conditions.values()))
  tiers[k]=conditions
 known=neg(either(*(tiers[k]['UNKNOWN'] for k in CLEARS)))
 multi=either(*(every(tiers[a]['ZERO'],tiers[c]['ZERO']) for a,c in itertools.combinations(CLEARS,2)))
 anyzero=either(*(tiers[k]['ZERO'] for k in CLEARS))
 anyweak=either(*(tiers[k]['WEAK'] for k in CLEARS))
 summary={'UNKNOWN':neg(known),'MULTI_ZERO':every(known,multi),'SINGLE_ZERO':every(known,anyzero,neg(multi)),'SOME_WEAK':every(known,neg(anyzero),anyweak),'STABLE':every(known,neg(anyzero),neg(anyweak))}
 resolutions={v:f(RES,v) for v in RES_VALUES}
 resolutions['UNKNOWN']=neg(either(*resolutions.values()))
 for idx,s in enumerate(src['scenes']):
  b.begin(s['scene_id'],s['title'])
  for x in s['nodes']:
   t=x['type']
   if t=='line':b.spoken(x)
   elif t=='cg':b.cue(x['cg_id'])
   elif t=='choice':
    assert x['kind']=='cosmetic' and all(not a['effect'] and not a['political_delta'] and not a['unrest_delta'] and not a['clear_delta'] for a in x['options'])
    b.menu(x['id'],[dict(id=a['id'],label=a['label'],response=a['response']) for a in x['options']])
   elif t=='variant':
    key=x['id'];conds=resolutions if key.startswith('ACT03_') else summary if key=='CLEAR_SUMMARY' else tiers[key[-1]]
    assert set(conds)==set(x['variants']),key
    held=b.pending;b.pending=None
    for name,rows in x['variants'].items():
     for i,row in enumerate(rows):b.spoken(row,conds[name],cg=held if i==0 else None)
   elif t=='commit':
    assert x['id']=='ACT04_FAMILY_DECISION'
    # The 'departed capital' flag starts false; never write it false on
    # re-entry, which would undo a subsequent authored departure.
    b.node['completionEffects']=settle(f(FAMILY,False),flag(FAMILY,True),*(flag(k,v) for k,(_,v,_) in FAMILY_FLAGS.items() if k!='AIVIS_DEPARTED_CAPITAL'))
   else:raise ValueError(x)
  if idx==4:b.close(None,**end('star'))
  else:b.close(s['next'])
 return b

def tower(gate):
 b=Builder('tower',gate);md=(BASE/'tower/01_FULL_SCRIPT_ZH.md').read_text(encoding='utf-8-sig')
 parts=re.split(r'^## (EP10_TOWER_ACT04_[AB]_SC\d+)｜([^\n]+)\s*\n',md,flags=re.M)
 for idx in range(8):
  sid,title,body=parts[1+idx*3:4+idx*3];A='_A_' in sid;sc=int(sid[-2:])
  b.begin(sid,title,[A_GATE if A else B_GATE]);w=None
  def shot(num,suffix=''):
   return f'LE_CG_{sid}_IMG{num:02}{suffix}_v1.0'
  for ln in body.split('### 選項 A1')[0].splitlines():
   txt=ln.strip()
   if not txt or txt.startswith(('條件：','POV:','ACT04-A END','- 為什麼')):continue
   if txt.startswith('〔唯讀差分：'):
    tag=txt.split('：',1)[1].removesuffix('〕');w={'A 達標':ALINDA,'A 未達標':KAZ,'ROUTE_06=SACRED':SACRED,'ROUTE_06=WORLD':WORLD}[tag];continue
   if txt=='〔匯合〕':w=None;continue
   m=re.fullmatch(r'【CG(\d+)(?:-([SW]))?】',txt)
   if m:
    num=int(m[1]);suffix='_'+m[2] if m[2] else ''
    if not A and sc==4 and num==4:
     # The actual asset package has two final CGs, not one.
     for letter,cond in [('S',SACRED),('W',WORLD)]:
      b.cue(shot(4,'_'+letter));b.emit('奧莉薇雅與芬利平安抵達奧特丹，終於能暫時安頓下來。',w=cond)
    else:b.cue(shot(num,suffix))
    continue
   if txt=='【CHOICE A1】':
    # The answer is authored immediately after the join at CG03.
    b.menu('A1',[dict(id='A',label='為什麼不叫他們打敗對手就好？',response=[])])
    continue
   if txt=='【JOIN A1】':continue
   if txt.startswith('ACT04-B 以奧特丹'):continue
   if txt.startswith('飛船越升越高。〔唯讀差分'):
    b.emit('飛船越升越高。')
    b.emit('航向卡巴剛得。',w=ALINDA);b.emit('航向卡拉丁・德羅格。',w=KAZ)
    b.emit('燃燒的王都在晨霧與煙塵中逐漸遠去。')
    continue
   if txt.startswith('房門被推開。艾莉西亞出現在門口。'):txt='房門被推開。艾莉西亞出現在門口。'
   if txt=='房門被推開。Ayla “Ella” Gravitz 出現在門口。':txt='房門被推開。艾拉出現在門口。'
   assert not txt.startswith(('【','〔','ACT04')),txt
   b.raw(txt,w)
  # These are factual, idempotent receipts only; no character or resource effects.
  settlements=[]
  if sc==1:
   settlements.append(settle(every(ALINDA,f(ALINDA_LEFT,False)),flag(ALINDA_LEFT,True)))
   if not A:settlements.append(settle(f(AIR,'UNSET'),flag(AIR,'BLOCKED')))
  if A and sc==2:settlements.append(settle(f(WOUND,False),flag(WOUND,True)))
  if A and sc==3:settlements.append(settle(f(AIR,'UNSET'),flag(AIR,'BOARDED')))
  if A and sc==4:
   for k,cond in [('KABAGANDE',ALINDA),('KALADIN_DROG',KAZ)]:
    settlements.append(settle(every(f(ESCAPE,'UNSET'),cond),flag(AIR,'DEPARTED'),flag(ESCAPE,'AIRSHIP'),flag(DEST,k)))
  if not A and sc==3:settlements.append(settle(f(ESCAPE,'UNSET'),flag(ESCAPE,'TELEPORT'),flag(DEST,'OTTEDAN')))
  if not A and sc==4:
   for who,cond in [('ALYSSIA',SACRED),('ELLA',WORLD)]:
    settlements.append(settle(every(f(RECEIVER,'UNSET'),cond),flag(ARRIVED,True),flag(RECEIVER,who)))
  if settlements:b.node['settlements']=settlements
  if sc==4:b.close(None,**end('tower'))
  else:b.close(sid[:-2]+f'{sc+1:02}')
 return b

def main():
 p=C/'episodes/ep10/chapter.json';pack=read(p)
 old=[s for s in pack['scenes'] if not re.match(r'EP10_(CHARIOT|STAR|TOWER)_ACT04_',s['id'])]
 find=lambda id:next(s for s in old if s['id']==id)
 # ACT03 ends prove the actual formal path; free reading can start a new
 # Chariot/Star act without falsifying the actual historical receipts.
 gates=[find('EP10_CHARIOT_ACT03_SC01')['availableWhen'],find('EP10_STAR_ACT03_SC01')['availableWhen'],find('EP10_TOWER_ACT03_SC05')['availableWhen']]
 bs=[chariot(gates[0]),star(gates[1]),tower(gates[2])]
 priorId={'chariot':'EP10_CHARIOT_ACT03_SC07','star':'EP10_STAR_ACT03_SC08_D03_02_COMMON','tower':'EP10_TOWER_ACT03_SC05'}
 for b in bs:
  comp=find(priorId[b.route])['completion'];entry=pref(b.route)+('B_SC01' if b.route=='tower' else 'SC01')
  comp.update(nextSceneId=entry,nextLabel='第四幕〈'+FILMS[b.route]+'〉',continueLabel='進入第四幕')
  comp.pop('pendingLabel',None)
  if b.route=='tower':comp['nextVariants']=[dict(when=A_GATE,next=pref('tower')+'A_SC01')]
 pack['scenes']=old+[n for b in bs for n in b.nodes];pack['source']='第十章戰車、星星、高塔線第一至第四幕完整劇本及相應分歧。';write(p,pack)
 p=C/'manifests/story.json';m=read(p);m['version']=VERSION
 for k,v in FLAGS.items():
  assert k not in m['flags'] or m['flags'][k]['initial']==v['initial']
  m['flags'][k]=v
 write(p,m)
 p=C/'manifests/assets.json';a=[x for x in read(p) if not re.match(r'(?:LE_CG_)?EP10_(CHARIOT|STAR|TOWER)_ACT04_',x['id'])]
 a.extend(x for b in bs for x in b.entries());write(p,a)
 p=C/'characters/index.json';d=read(p);d['EP10_TOWER_ESCORT_GUARD']='護衛';d['EP10_TOWER_TRAITOR_NOBLE_A']='貴族甲';write(p,d)
 p=ROOT/'packages/narrative-core/act-titles.json';d=read(p)
 for r,key in [('chariot','WORLD'),('star','SACRED'),('tower','TOWER')]:d['EP10_ACT04_'+key]=FILMS[r]
 write(p,d)
 p=ROOT/'packages/narrative-core/scene-scriptures.json';d=read(p);sections=d['sections'];allverses={v['text']:v for a in sections.values() for v in a.values()}
 verses={
  'chariot':['行路來到那裏','先訴情由的，似乎有理','因這信，仍舊說話','建造的人就枉然勞力','我們起來建造吧','各人要隨本心所酌定的','先坐下算計花費','總要在行為和誠實上','不先商議，所謀無效'],
  'star':['你何時睡醒呢','你兒女圍繞你的桌子','爭戰有時，和好有時','使父親的心轉向兒女','喜樂的心乃是良藥'],
  'tower':['你這睡着的人當醒過來','我在你城上設立守望的','願他從聖所救助你','就起了錨']}
 towerB=['其實沒有平安','用嘴粉飾，心裏卻藏着詭詐','凡動刀的，必死在刀下','將飄流的窮人接到你家中']
 for b in bs:
  for n in b.nodes:
   i=n['sceneNumber'];v=(towerB if b.route=='tower' and '_B_SC' in n['id'] else verses[b.route])[i-1]
   assert v in allverses,v
   sections.setdefault(f'EP10_ACT04_SC{i:02}',{})[n['title']]=allverses[v]
 write(p,d)
 for b in bs:print(b.route,len(b.nodes),'nodes',sum(len(n['segments']) for n in b.nodes),'segments',sum(len(n['choices']) for n in b.nodes),'options',len(b.shots),'CG')
if __name__=='__main__':
    main()
    if (ROOT/'content/sources/ep10/act05/tower/asset-audit.json').exists():
        import runpy
        runpy.run_path(str(ROOT/'scripts/import-ep10-act05.py'),run_name='__main__')
