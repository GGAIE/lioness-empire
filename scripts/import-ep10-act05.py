"""EP10 ACT05 and the explicitly authorized manor correction to ACT04."""
import hashlib, json, re, runpy, csv
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1];C=ROOT/'content';BASE=C/'sources/ep10/act05'
VERSION='0.39.0-ep10-act05'
FILMS={'chariot':'The Descendants','star':'The Last Emperor','tower':'The Road'}
prev=runpy.run_path(str(ROOT/'scripts/import-ep10-act04.py'),run_name='act04_builder')
read,write,eq,cmp,f,every,either,neg,enum,flag,pts,settle=(prev[k] for k in ('read','write','eq','cmp','f','every','either','neg','enum','flag','pts','settle'))
BaseBuilder=prev['Builder'];ROLES=prev['ROLES']
ROLES.update({'米椰爾':'MIYER','神職人員':'EP10_CHARIOT_CHURCH_CLERIC','諾雷拉':'NORELA','格哈德':'GERHARD','信使':'EP10_STAR_ACT05_MESSENGER','第六團代表':'EP10_STAR_SIXTH_ORDER_REP','奧莉薇雅、芬利':'EP10_TOWER_OLIVIA_FINLEY'})
FLAGS={}
def declare(k,initial,desc):FLAGS[k]=dict(initial=initial,description=desc);return k
def pref(r):return 'EP10_'+r.upper()+'_ACT05_'
PUB=declare('CHURCH_PUBLIC_SUPPORT_OLIVIA',False,'戰車第五幕 CG08 已公開宣讀聖光會正式立場；非法定繼承結果。')
REWARD=declare('CHARIOT_EP10_REWARD_PAID',False,'公開支持成立後 CG18 固定政治資源 160 一次性收據。')
PROBE=declare('DRAGON_THROAT_PROBE_TRANSFERRED',False,'星星線格哈德生前實際交付龍喉探針。')
DEATH=declare('GERHARD_DEAD',False,'星星線已確認格哈德死亡；與高塔線既有歷史分開。')
FACTION=declare('NILS_FACTION_INVOLVED',False,'星星線初步證據僅指尼爾斯黨羽涉案，非尼爾斯本人定罪。')
PENDING=declare('NILS_EVENT_PENDING_EP11',False,'星星線尼爾斯事件留待第十一章，不代表入場資格或成功。')
ISNAP=declare('EP10_STAR_ACT05_INTERMEDIARY_SNAPSHOT','UNSET','入幕讀取既有 EP09 尼爾斯聯絡人紀錄。')
ASNAP=declare('EP10_STAR_ACT05_A_SNAPSHOT',-1,'入幕權威艾琳達 CLEAR，只供演出。')
RSNAP=declare('EP10_STAR_ACT05_RES_SNAPSHOT','UNSET','入幕核對前幕協調、印章與成功紀錄的只讀演出快照。')
RVALUES=['AUTO_EXISTING_SEAL','AUTO_NEW_SEAL','JOINT_SUCCESS','JOINT_FAILED','ROYAL_ONLY']
SEAL='FINLEY_SECRETARY_SEAL';IKEY='EP09_S4_NILS_INTERMEDIARY'
S_RES=[]
for v in RVALUES:
 success=v in ('AUTO_EXISTING_SEAL','AUTO_NEW_SEAL','JOINT_SUCCESS')
 S_RES.append(settle(every(f(RSNAP,'UNSET'),f('STAR_EP10_FINLEY_RESOLUTION',v),eq('historicalFlags.'+SEAL,v.startswith('AUTO_')),f('STAR_EP10_FINLEY_CLEAR',success),f('STAR_MAGIC_SEATS_RESOLVED',success)),flag(RSNAP,v)))
S_RES.append(settle(f(RSNAP,'UNSET'),flag(RSNAP,'UNKNOWN')))
IS=[settle(every(f(ISNAP,'UNSET'),eq('historicalFlags.'+IKEY,i)),flag(ISNAP,i)) for i in ['SHALIA','TAMARA']]+[settle(f(ISNAP,'UNSET'),flag(ISNAP,'UNKNOWN'))]
IC={'SHALIA':f(ISNAP,'SHALIA'),'TAMARA':f(ISNAP,'TAMARA'),'UNKNOWN':neg(enum(ISNAP,('SHALIA','TAMARA')))}
RC={v:f(RSNAP,v) for v in RVALUES};RC['UNKNOWN']=neg(either(*RC.values()))
ALINDA=f('EP10_TOWER_ACT04_ESCAPE_DEST','KABAGANDE')
KAZ=f('EP10_TOWER_ACT04_ESCAPE_DEST','KALADIN_DROG')
SACRED=eq('politicalRoute','SACRED');WORLD=eq('politicalRoute','WORLD')
A_GATE=every(f('EP10_TOWER_ACT04_BRANCH','A'),f('EP10_TOWER_ACT04_ESCAPE_METHOD','AIRSHIP'),f('EP10_TOWER_ACT04_AIRSHIP_STATUS','DEPARTED'),either(ALINDA,KAZ))
B_GATE=every(f('EP10_TOWER_ACT04_BRANCH','B'),f('EP10_TOWER_ACT04_ESCAPE_METHOD','TELEPORT'),f('EP10_TOWER_ACT04_OTTEDAN_ARRIVED',True),either(every(SACRED,f('EP10_TOWER_ACT04_OTTEDAN_RECEIVER','ALYSSIA')),every(WORLD,f('EP10_TOWER_ACT04_OTTEDAN_RECEIVER','ELLA'))))
BGM=['BGM_LEDGER','BGM_MOTIF','BGM_MOTIF','BGM_LEDGER','BGM_MOTIF','BGM_DANCE','BGM_MOTIF','BGM_LEDGER','BGM_MOTIF']
def end(r):
 if r=='chariot':return dict(kind='end',completion=dict(title='第五幕完 · '+FILMS[r],scope='ACT',nextChapterId='EP10',policy='NO_SCORING',pendingLabel='第六幕 · 瓦肯家族的黃昏 · 敬請期待'))
 return dict(kind='end',completion=dict(title='第十章完 · '+FILMS[r],scope='CHAPTER',nextChapterId='EP11',policy='NO_SCORING',pendingLabel='第十一章 · 敬請期待'))

class Builder(BaseBuilder):
 def __init__(self,route,gate):
  self.route=route;self.gate=gate;self.nodes=[];self.shots=[];self.held=None;self.pending=None
  self.audit=read(BASE/route/'asset-audit.json');self.images={x['id']:x for x in self.audit['images']}
  for p,sha in self.audit['sourceChecksums'].items():assert hashlib.sha256((BASE/route/p).read_bytes()).hexdigest()==sha,p
  for x in self.images.values():assert hashlib.sha256((ROOT/x['path']).read_bytes()).hexdigest()==x['sha256'],x
 def start(self,suffix='',req=None):
  self.pending=None
  sn=int(re.search(r'SC(\d+)',self.sc)[1])
  self.node=dict(id=self.sc+suffix,chapter='EP10',act='ACT05',sceneNumber=sn,title=self.title,
    pov='OLIVIA',cast=['OLIVIA'],kind='narrative',status='DRAFT',playback='READER',scoring='NONE',
    source='sources/ep10/act05/'+self.route+('/01_FULL_SCRIPT_ZH.md' if self.route=='tower' else '/01_FULL_SCRIPT.md'),
    version='1.0.0',planNodeId='EP10_ACT05',availableWhen=every(self.gate,*(self.req if req is None else req)),
    directoryVisibleWhenLocked=True,entryTarot=self.route.upper(),requirePositivePoliticalPoints=True,
    knowledge=dict(knows=['本場已知的前情及當時發生的事件。'],withheld=['未發生的續篇、未決事件與最終結局。']),
    segments=[],choices=[],bgm=BGM[sn-1],presentation=dict(fit='contain',focusX=50,focusY=50,zoom=1,panX=0,fadeMs=700))
  if self.held:self.node['cg']=self.held
  if self.route=='star':
   self.node['entryClearSnapshot']=dict(flag=ASNAP,character='alinda')
   self.node['entryFlagSettlements']=[*IS,*S_RES]
 def split(self,suffix,**fields):
  self.finish(next=self.sc+suffix,**fields);self.start(suffix)
 def shot_variant(self,cgs,cond,text):
  for cg,w in zip(cgs,cond):self.cue(cg);self.emit(text,w=w)
 def menu_with_conditional_reply(self,q,opts):
  self.menu(q,[dict(id=x['id'],label=x['label'],response=[r for r,w in x['response'] if w is None]) for x in opts])
  common=self.node
  for x in opts:
   self.node=next(n for n in self.nodes if n['id']==self.sc+'_'+q+'_'+x['id'])
   for row,w in x['response']:
    if w:self.raw(row,w)
  self.node=common

def chariot(gate):
 b=Builder('chariot',gate);data=read(BASE/'chariot/scenes.json');choices=read(BASE/'chariot/choices.json')
 for i,s in enumerate(data,1):
  req=[f(PUB,True)] if i>=4 else []
  if i>=7:req.append(f(REWARD,True))
  b.begin(s['id'],s['title'],req)
  if i==1:b.node.update(pov='MIYER',cast=['MIYER'])
  for beat in s['beats']:
   cg=beat['cg']
   if i==5 and cg==13:b.node.update(pov='AIVIS',cast=['AIVIS'])
   if i==5 and cg==14:b.split('_OLIVIA')
   b.cue(beat['file'].removesuffix('.png'))
   for x in beat['blocks']:
    t=x['type']
    if t=='line':
     if x['text']=='【FADE OUT】':b.emit(' ',visual='BLACK',kind='caption')
     elif x['text'].startswith('【ACT05 END'):continue
     else:b.raw(x['text'])
    elif t=='choice':
     q=choices[x['id']];assert q['type']=='flavor' and q['cg']==cg
     b.menu(q['id'],[dict(id=a['id'],label=a['label'],response=a['dialogue'].splitlines()) for a in q['options']])
    elif t=='event':
     if x['id']=='CHURCH_PUBLIC_SUPPORT':
      assert cg==8
      b.split('_AFTER_PUBLIC',completionEffects=settle(f(PUB,False),flag(PUB,True)))
      b.req.append(f(PUB,True));b.node['availableWhen']=every(b.gate,*b.req)
     elif x['id']=='CHARIOT_EP10_REWARD':
      assert cg==18
      b.split('_F03_MENU',completionEffects=settle(every(f(PUB,True),f(REWARD,False)),pts(160),flag(REWARD,True)))
      b.req.append(f(REWARD,True));b.node['availableWhen']=every(b.gate,*b.req)
     else:raise ValueError(x)
    else:raise ValueError(x)
  if i==7:b.close(None,**end('chariot'))
  else:b.close(s['next'])
 return b

def star(gate):
 b=Builder('star',gate);data=read(BASE/'star/act05_content.json');ct=read(BASE/'star/scene_contract.json')
 tiers={label:every(cmp('flags.'+ASNAP,'gte',lo),cmp('flags.'+ASNAP,'lte',hi)) for label,(lo,hi) in ct['clear_tiers'].items()}
 tiers['UNKNOWN']=neg(either(*tiers.values()));stable=either(tiers['STABLE'],tiers['CORE'])
 cm={'INTERMEDIARY_SHALIA':IC['SHALIA'],'INTERMEDIARY_TAMARA':IC['TAMARA'],'ALINDA_STABLE_OR_CORE':stable}
 commit_keys={'ACT05_PROBE_HANDOVER':PROBE,'ACT05_GERHARD_DEATH_REPORT':DEATH,'ACT05_FACTION_PRELIMINARY':FACTION,'ACT05_EP11_HANDOFF':PENDING}
 seen=[]
 for i,s in enumerate(data['scenes'],1):
  req=([f(PROBE,True)] if i>=4 else [])+([f(DEATH,True)] if i>=6 else [])+([f(FACTION,True)] if i>=8 else [])
  b.begin(s['scene_id'],s['title'],req);branch_cgs={};conditional_next=None
  for x in s['nodes']:
   t=x['type']
   if t=='cg':
    if x.get('when'):
     b.cue(x['cg_id']);b.pending=None
     if x['when'].startswith('INTERMEDIARY_'):branch_cgs[x['when'].removeprefix('INTERMEDIARY_')]=x['cg_id']
     else:conditional_next=(cm[x['when']],x['cg_id'])
    else:b.cue(x['cg_id'])
   elif t=='line':
    if conditional_next:
     w,cg=conditional_next;conditional_next=None
     b.spoken(x,w,cg);b.spoken(x,neg(w))
    else:b.spoken(x)
   elif t=='variant':
    k=x['id'];co=IC if k in ['NILS_CONTACT','CONTACT_FOLLOWUP'] else RC if k=='ACT03_CLOSING' else tiers
    assert set(co)==set(x['variants'])
    held=b.pending;b.pending=None
    for v,rows in x['variants'].items():
     image=branch_cgs.get(v) or held
     for j,row in enumerate(rows):b.spoken(row,co[v],image if j==0 else None)
    branch_cgs={}
   elif t=='choice':
    assert x['kind']=='cosmetic'
    b.menu(x['id'],[dict(id=a['id'],label=a['label'],response=a['response']) for a in x['options']])
   elif t=='commit':
    key=commit_keys[x['id']];seen.append(x['id'])
    assert x['effects']=={key:True} and x['clear_delta']==x['political_delta']==x['unrest_delta']==0
    effect=settle(f(key,False),flag(key,True))
    if i==9:b.node['completionEffects']=effect
    else:
     b.split('_AFTER_'+{PROBE:'PROBE',DEATH:'DEATH',FACTION:'FACTION'}[key],completionEffects=effect)
     b.req.append(f(key,True));b.node['availableWhen']=every(b.gate,*b.req)
   elif t=='transition':assert i==9 and x['target']=='EP11_HANDOFF'
   else:raise ValueError(x)
  assert not branch_cgs and not conditional_next
  if i==9:b.close(None,**end('star'))
  else:b.close(s['next'])
 assert seen==list(commit_keys)
 return b

def tower(gate):
 b=Builder('tower',gate);md=(BASE/'tower/01_FULL_SCRIPT_ZH.md').read_text(encoding='utf-8-sig')
 parts=re.split(r'^## (EP10_TOWER_ACT05_[AB]_SC\d+)｜([^\n]+)\s*\n',md,flags=re.M)
 for idx in range(6):
  sid,title,body=parts[1+idx*3:4+idx*3];A='_A_' in sid;sc=int(sid[-2:]);b.begin(sid,title,[A_GATE if A else B_GATE])
  def shot(num,suffix=''):return f'LE_CG_{sid}_IMG{num:02}{suffix}_v1.0'
  w=None;num=0;shared_pending=None
  for txt in body.splitlines():
   txt=txt.strip()
   if not txt or txt.startswith(('條件：','POV:','ACT05-','- ')):continue
   if txt.startswith('〔唯讀差分：'):
    tag=txt.split('：')[1].removesuffix('〕');w={'A 達標／目的地=卡巴剛得':ALINDA,'A 未達標／目的地=卡拉丁・德羅格':KAZ,'ROUTE_06=SACRED':SACRED,'ROUTE_06=WORLD':WORLD}[tag]
    if A and sc==1 and num==2 and shared_pending:b.pending=shared_pending
    if not A and sc==1 and num==2 and shared_pending:b.pending=shared_pending
    continue
   if txt in ('〔SACRED〕','〔WORLD〕'):
    w=SACRED if txt=='〔SACRED〕' else WORLD
    if not A and sc==1 and num==2 and shared_pending:b.pending=shared_pending
    continue
   if txt=='〔匯合〕':w=None;continue
   m=re.fullmatch(r'【CG(\d+)】',txt)
   if m:
    num=int(m[1]);shared_pending=None
    if A or (not A and sc==3 and num==1):
     b.cue(shot(num))
     if A and sc==1 and num==2:shared_pending=b.held
    elif sc in (1,2) and num==1:
     # Attach route-specific opening CGs to common narration, once per origin.
     shared_pending='ROUTE_OPEN'
    elif sc==1 and num==2:b.cue(shot(2));shared_pending=b.held
    elif sc==2 and num==2:b.cue(shot(2,'_S'))
    elif sc==2 and num==3:b.cue(shot(2,'_W'))
    elif sc==2 and num==4:b.cue(shot(4))
    elif sc==3 and num==2:shared_pending='ROUTE_CLOSE'
    else:raise ValueError((sid,txt))
    continue
   if txt.startswith('【CHOICE'):
    q='A1' if A else 'B1'
    if A:opts=[dict(id='A',label='妳們先討論，我晚點再聽。',response=['芬利：「這句話從妳嘴裡說出來，真稀奇。」']),dict(id='B',label='今天先讓我當個普通乘客吧。',response=['塔馬拉：「行，今天先放妳一天假。」'])]
    else:opts=[dict(id='A',label='其他事明天再說。',response=[('艾莉西亞：「可以，反正皇城也不會今晚自己爆炸。」',SACRED),('艾拉：「可以，反正情報也不會因為少睡一晚就自己整理好。」',WORLD)]),dict(id='B',label='我現在連思考都覺得累。',response=[('芬利：「恭喜，妳終於像個正常人了。」',None)])]
    if A:b.menu(q,opts)
    else:b.menu_with_conditional_reply(q,opts)
    continue
   if txt.startswith('【JOIN'):continue
   if shared_pending=='ROUTE_OPEN':
    opening=[shot(1,'_S'),shot(1,'_W')]
    for cg in opening:
     assert cg in b.images and cg not in b.shots; b.shots.append(cg)
    b.node['cgWhen']=[dict(when=cond,cg=cg) for cond,cg in zip([SACRED,WORLD],opening)]
    b.emit(txt);shared_pending=None;continue
   if not A and sc==3 and num==2 and txt.startswith(('〔SACRED〕','〔WORLD〕')):
    origin='S' if txt.startswith('〔SACRED〕') else 'W';cond=SACRED if origin=='S' else WORLD
    txt=txt.split('〕',1)[1].split('她的外觀必須')[0]
    b.cue(shot(2,'_'+origin));b.raw(txt,cond);continue
   if txt=='窗外是奧特丹安靜的街景。EP10 至此結束。':
    b.cue(shot(4));b.raw('窗外是奧特丹安靜的街景。');continue
   # SC02 World opening already holds CG01_W via its first shared conditional line.
   b.raw(txt,w)
  if sc==3:b.close(None,**end('tower'))
  else:b.close(sid[:-2]+f'{sc+1:02}')
 return b

def patch_manor(scenes):
 """Authorized source correction in place; retain CGs, choice IDs/effects and stable old segment IDs."""
 patch=read(BASE/'chariot/patches/ACT04_MANOR_CANON_PATCH.json')
 assert patch['source_archive_sha256']=='8b8b1c7a49acf4d5dab3718de414e75e3893f5fba161a27a222bccafdd389706'
 by={s['id']:s for s in scenes}
 def row(txt,id,cg=None):
  m=re.fullmatch(r'([^：]+)：(「.*」)',txt)
  v=dict(id=id,kind='dialogue' if m else 'narration',text=m[2] if m else txt,visual='SCENE')
  if m:v.update(speaker=ROLES[m[1]],speakerLabel=m[1])
  if cg:v['cg']=cg
  return v
 def mapped():
  return {x['cg']:x['blocks'] for x in patch['beats']}
 blocks=mapped();s=by['EP10_CHARIOT_ACT04_SC03'];rs=[]
 ids={7:['L001','L002','L003','L003_MANOR_04','L003_MANOR_05'],8:['L004','L005','L006','L007'],9:['L008','L009','L010','L012']}
 for n in [7,8,9]:
  cg=f'EP10_CHARIOT_ACT04_SC03_CG{n:02}'
  rs.extend(row(b['text'],id,cg if i==0 else None) for i,(b,id) in enumerate(zip(blocks[n],ids[n],strict=True)))
 s['segments']=rs
 s=by['EP10_CHARIOT_ACT04_SC07'];old=s['choices']
 s['segments']=[row(b['text'],id,'EP10_CHARIOT_ACT04_SC07_CG19' if i==0 else None) for i,(b,id) in enumerate(zip(blocks[19][:2],['L001','L001_MANOR_02'],strict=True))]
 for p in s['segments']:
  if p.get('speaker') and p['speaker'] not in s['cast']:s['cast'].append(p['speaker'])
 for v,opt in zip(old,patch['choice_replacement']['options'],strict=True):
  assert v['id']==opt['id'] and v['effects']==[pts(-opt['ps_cost'])]
  v['text']=opt['label']
  r=by[v['next']];text=opt['dialogue'].splitlines()+opt['result'].splitlines()
  assert len(r['segments'])==len(text)
  r['segments']=[row(txt,seg['id'],seg.get('cg')) for txt,seg in zip(text,r['segments'],strict=True)]
 end=by['EP10_CHARIOT_ACT04_SC07_M04_01_COMMON']
 for i,b in enumerate(blocks[19][-2:]):end['segments'][i]=row(b['text'],end['segments'][i]['id'])
 # Cast changes only where the supplied revised authored dialogue requires them.
 for s in [by['EP10_CHARIOT_ACT04_SC03'],by['EP10_CHARIOT_ACT04_SC07'],end,*[by[x['next']] for x in old]]:
  for p in s['segments']:
   if p.get('speaker') and p['speaker'] not in s['cast']:s['cast'].append(p['speaker'])

def main():
 p=C/'episodes/ep10/chapter.json';pack=read(p)
 old=[s for s in pack['scenes'] if not re.match(r'EP10_(CHARIOT|STAR|TOWER)_ACT05_',s['id'])]
 patch_manor(old)
 find=lambda id:next(s for s in old if s['id']==id)
 chariotGate=every(find('EP10_CHARIOT_ACT04_SC01')['availableWhen'],f('HOLY_LIGHT_PUBLIC_SUPPORT_PROMISED',True),enum('HEBE_SC09_OUTCOME',('GOOD','MIXED','WARN')),*(enum('EP10_CHARIOT_M04_'+i+'_PICK','ABC') for i in ('01','02','03')))
 starGate=every(find('EP10_STAR_ACT04_SC01')['availableWhen'],f('ELVIR_ABDICATION_INTENT',True),f('EP10_STAR_ACT04_FAMILY_COMMITTED',True))
 towerGate=every(eq('tarotRoute','TOWER'),f('TOWER_DELAY_SECURED',True),f('EP10_TOWER_ACT02_XIII_COMMITTED',False))
 bs=[chariot(chariotGate),star(starGate),tower(towerGate)]
 priors=[('chariot','EP10_CHARIOT_ACT04_SC09','SC01'),('star','EP10_STAR_ACT04_SC05_D04_04_COMMON','SC01'),('tower','EP10_TOWER_ACT04_A_SC04_A1_COMMON','A_SC01'),('tower','EP10_TOWER_ACT04_B_SC04','B_SC01')]
 for r,id,tail in priors:
  comp=find(id)['completion'];comp.update(nextSceneId=pref(r)+tail,nextLabel='第五幕〈'+FILMS[r]+'〉',continueLabel='進入第五幕');comp.pop('pendingLabel',None)
 pack['scenes']=old+[n for b in bs for n in b.nodes];pack['source']='第十章三條路線第一至第五幕完整劇本；戰車線第四幕莊園修正。';write(p,pack)
 p=C/'manifests/story.json';m=read(p);m['version']=VERSION
 for k,v in FLAGS.items():
  assert k not in m['flags'] or m['flags'][k]['initial']==v['initial'];m['flags'][k]=v
 write(p,m)
 p=C/'manifests/assets.json';a=[x for x in read(p) if not re.match(r'(?:LE_CG_)?EP10_(CHARIOT|STAR|TOWER)_ACT05_',x['id'])]
 a.extend(x for b in bs for x in b.entries());write(p,a)
 p=C/'characters/index.json';d=read(p)
 for label in ['神職人員','信使','第六團代表','奧莉薇雅、芬利']:d[ROLES[label]]=label
 write(p,d)
 p=ROOT/'packages/narrative-core/act-titles.json';d=read(p)
 for r,k in [('chariot','WORLD'),('star','SACRED'),('tower','TOWER')]:d['EP10_ACT05_'+k]=FILMS[r]
 write(p,d)
 p=ROOT/'packages/narrative-core/scene-scriptures.json';d=read(p);sections=d['sections'];vs={v['text']:v for a in sections.values() for v in a.values()}
 verses={'chariot':['忠信的使臣乃醫人的良藥','所求於管家的，是要他有忠心','要發起大聲，歡呼歌頌','王的心在耶和華手中','你要回你祖、你父之地','先坐下算計花費','事情的終局強如事情的起頭'],
 'star':['忠信的使者叫差他的人心裏舒暢','父親是兒女的榮耀','因這信，仍舊說話','人心多有計謀','耶和華靠近傷心的人','這人可以扶起他的同伴','將事察清乃君王的榮耀','你們各人的重擔要互相擔當','王藉公平，使國堅定'],
 'tower':['你躺臥，睡得香甜','謀士眾多，人便得勝','喜樂的心乃是良藥']}
 towerB=['將飄流的窮人接到你家中','凡動刀的，必死在刀下','勝於守夜的，等候天亮']
 for b in bs:
  for n in b.nodes:
   vr=(towerB if b.route=='tower' and '_B_SC' in n['id'] else verses[b.route])[n['sceneNumber']-1]
   assert vr in vs,vr;sections.setdefault('EP10_ACT05_SC'+str(n['sceneNumber']).zfill(2),{})[n['title']]=vs[vr]
 write(p,d)
 for b in bs:print(b.route,len(b.nodes),'nodes',sum(len(n['segments']) for n in b.nodes),'segments',sum(len(n['choices']) for n in b.nodes),'options',len(b.shots),'CG')
 if (C/'sources/endings/v4.6/ending_contract.json').is_file():
  runpy.run_path(str(ROOT/'scripts/import-ending-v46.py'),run_name='__main__')
if __name__=='__main__':main()
