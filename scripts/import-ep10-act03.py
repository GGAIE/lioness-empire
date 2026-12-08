"""EP10 ACT03: import exact source beats for three independent routes."""
import csv, hashlib, json, re
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
C=ROOT/'content'
BASE=C/'sources/ep10/act03'
VERSION='0.37.0-ep10-act03'
FILMS={'chariot':'The Godfather','star':'The Negotiator','tower':'Downfall'}
def read(p): return json.loads(p.read_text(encoding='utf-8-sig'))
def write(p,d): p.write_text(json.dumps(d,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
def eq(p,v): return dict(path=p,op='eq',value=v)
def cmp(p,op,v): return dict(path=p,op=op,value=v)
def f(k,v): return eq('flags.'+k,v)
def every(*c): return dict(all=list(c)) if len(c)>1 else c[0]
def either(*c): return dict(any=list(c)) if len(c)>1 else c[0]
def neg(c): return {'not':c}
def enum(k,vs): return either(*(f(k,v) for v in vs))
def flag(k,v): return dict(type='flag',key=k,value=v)
def clear(k,v): return dict(type='clear',key=k,delta=v)
def pts(v):return dict(type='points',delta=v)
def unrest(v):return dict(type='unrest',delta=v,clamp=True)
def settle(w,*e):return dict(when=w,effects=list(e))
def prefix(route):return 'EP10_'+route.upper()+'_ACT03_'
def end(route):return dict(kind='end',completion=dict(title='第三幕完 · '+FILMS[route],scope='ACT',nextChapterId='EP10',policy='NO_SCORING',pendingLabel='第四幕 · 敬請期待'))
FLAGS={}
def declare(key,initial,desc):
    FLAGS[key]=dict(initial=initial,description=desc)
    return key
P=prefix('chariot')
PICKS={q:declare('EP10_CHARIOT_'+q.replace('-','_')+'_PICK','UNSET','戰車線第三幕已存活的談判選擇 '+q) for q in ('M03-01','M03-02','M03-03')}
PAID=[enum(k,'ABC') for k in PICKS.values()]
PLEDGE=declare('EP10_CHARIOT_ANTI_CENTRALIZATION_PLEDGE',False,'第三幕奧莉薇雅與四位大領主實際議定維持地方治理。')
SUPPORT=declare('EP10_CHARIOT_GREAT_LORDS_SUPPORT',False,'四位大領主有條件政治支持，非全國效忠。')
RES=declare('STAR_EP10_FINLEY_RESOLUTION','UNSET','星星線第三幕芬利協調結果。')
GRANTED=declare('STAR_EP10_FINLEY_CLEAR',False,'星星線第三幕協調成功的一次性 CLEAR 收據。')
RESOLVED=declare('STAR_MAGIC_SEATS_RESOLVED',False,'星星線第三幕協調實際完結。')
SNAP=declare('EP10_STAR_ACT03_F_SNAPSHOT',-1,'星星線第三幕入幕芬利 CLEAR 快照。')
PARTS={k:declare('EP10_STAR_ACT03_'+k.upper(),'UNSET','第三幕各學派實際協調狀態：'+k) for k in ('gravitz','hebi','other')}
JOINT=('JOINT_PENDING','JOINT_SUCCESS','JOINT_FAILED')
FINAL=('AUTO_EXISTING_SEAL','AUTO_NEW_SEAL','JOINT_SUCCESS','JOINT_FAILED','ROYAL_ONLY')
SEAL='FINLEY_SECRETARY_SEAL'
SEAL_TRUE=eq('historicalFlags.'+SEAL,True)
SEAL_FALSE=eq('historicalFlags.'+SEAL,False)
KNOWN=either(SEAL_TRUE,SEAL_FALSE)
ACCEPTED=every(*(f(k,'ACCEPTED') for k in PARTS.values()))
A_SNAP=declare('EP10_TOWER_ACT03_A_SNAPSHOT',-1,'高塔線第三幕 SC03 完成時艾琳達 CLEAR 快照。')
RECEPTION=declare('TOWER_RECEPTION','UNSET','高塔線第三幕接應安排。')
DEST=declare('TOWER_PLANNED_DEST','UNSET','高塔線預定撤離地點，未代表抵達。')
DEAD=declare('EP10_TOWER_GERHARD_DEAD',False,'高塔線已收到格哈德死訊。')
ELVIR=declare('EP10_TOWER_ACT03_ELVIR_REMAINS_KING',False,'高塔線父王仍在位，未傳位。')
REGENT=declare('EP10_TOWER_ACT03_OLIVIA_REMAINS_REGENT',False,'高塔線奧莉薇雅仍為攝政。')
AIR=declare('EP10_TOWER_ACT03_AIRSHIP_EXPECTED','UNSET','高塔線飛船預定抵達時間，尚未抵達。')
ROLES={'奧莉薇雅':'OLIVIA','芬利':'FINLEY','艾拉':'ELLA','赫碧':'HEBE','莎莉雅':'SHALIA','塔馬拉':'TAMARA','艾琳達':'ALINDA','卡拉':'KARA','艾爾維爾':'ELVIR','傳令官':'PALACE_MESSENGER','學派代表甲':'EP10_STAR_SCHOOL_REP_A','學派代表乙':'EP10_STAR_SCHOOL_REP_B'}
BGMS=['BGM_DANCE','BGM_LEDGER','BGM_MOTIF','BGM_LEDGER','BGM_MOTIF','BGM_DANCE','BGM_LEDGER','BGM_MOTIF']
class Builder:
    def __init__(self,route,gate):
        self.route=route;self.gate=gate;self.nodes=[];self.shots=[];self.held=None;self.pending=None
        self.audit=read(BASE/route/'asset-audit.json')
        self.images={x['id']:x for x in self.audit['images']}
        if route=='star':
            with (BASE/route/'cg_manifest.csv').open(encoding='utf-8-sig') as stream:
                labels={x['cg_id']:x['shot_brief'] for x in csv.DictReader(stream)}
            assert set(labels)==set(self.images)
            for k,v in labels.items():self.images[k]['title']=v
        for path,sha in self.audit['sourceChecksums'].items():assert hashlib.sha256((BASE/route/path).read_bytes()).hexdigest()==sha,path
        for x in self.images.values():assert hashlib.sha256((ROOT/x['path']).read_bytes()).hexdigest()==x['sha256']
    def begin(self,sc,title,req=()):
        self.sc=sc;self.title=title;self.req=list(req);self.held=None
        self.start()
    def start(self,suffix='',req=None):
        self.pending=None
        sn=int(re.search(r'SC(\d+)',self.sc)[1])
        self.node=dict(id=self.sc+suffix,chapter='EP10',act='ACT03',sceneNumber=sn,title=self.title,
            pov='OLIVIA',cast=['OLIVIA'],kind='narrative',status='DRAFT',playback='READER',scoring='NONE',
            source='sources/ep10/act03/'+self.route+('/01_FULL_SCRIPT_ZH.md' if self.route=='tower' else '/01_FULL_SCRIPT.md'),
            version='1.1.0' if self.route=='chariot' else '1.0.0',planNodeId='EP10_ACT03',
            availableWhen=every(self.gate,*(self.req if req is None else req)),directoryVisibleWhenLocked=True,
            entryTarot=self.route.upper(),knowledge=dict(knows=['本場已知的前情與當下事件。'],withheld=['後續未發生的事件及結局。']),
            segments=[],choices=[],bgm=BGMS[sn-1],presentation=dict(fit='contain',focusX=50,focusY=50,zoom=1,panX=0,fadeMs=700))
        if self.held:self.node['cg']=self.held
        if self.route=='star':self.node['entryClearSnapshot']=dict(flag=SNAP,character='finley')
    def cue(self,cg):
        assert cg in self.images and cg not in self.shots and not self.pending,(self.sc,cg,self.pending)
        self.shots.append(cg);self.held=cg;self.pending=cg
        if not self.node.get('cg') and not self.node['segments']:self.node['cg']=cg
    def emit(self,txt,role=None,w=None,visual='SCENE',kind='narration',cg=None):
        row=dict(id=f'L{len(self.node["segments"])+1:03}',kind=kind,text=txt,visual=visual)
        if role and role!='旁白':
            label=role;who=ROLES[role.replace('（室內）','')]
            row.update(kind='dialogue',speaker=who,speakerLabel=label.replace('（室內）',''))
            if who not in self.node['cast']:self.node['cast'].append(who)
        if w:row['when']=w
        if self.pending:
            assert not w,(self.sc,txt)
            row['cg']=self.pending;self.pending=None
        if cg:row['cg']=cg
        self.node['segments'].append(row)
    def raw(self,txt,w=None):
        if re.fullmatch(r'【淡出.*】',txt):self.emit(' ',visual='BLACK',kind='caption');return
        m=re.fullmatch(r'([^：]+)：(「.*」)',txt)
        if m:self.emit(m[2],m[1],w)
        else:self.emit(txt,w=w)
    def spoken(self,row,w=None,cg=None):
        speaker=row['speaker'];txt=row['text']
        self.emit('「'+txt+'」' if speaker!='旁白' else txt,speaker,w,cg=cg)
    def finish(self,**fields):
        assert not self.pending,(self.sc,self.pending)
        assert self.node['segments'],self.node['id']
        self.node.update(fields);self.nodes.append(self.node)
    def menu(self,q,options,effective=False,policy=False,echo=True,after=None,commonReq=()):
        prefix_id=self.sc+'_'+q.replace('-','_');common=prefix_id+'_COMMON'
        if self.pending:self.emit(' ',kind='caption')
        # Source may place a choice directly after the preceding question. No
        # extra prose is injected; the existing last line remains on-screen.
        if not self.node['segments']:self.emit(' ',kind='caption')
        req=list(self.req)
        opts=[]
        for a in options:
            obj=dict(id=a['id'],text=a['label'],next=prefix_id+'_'+a['id'],effects=a.get('effects',[]))
            if a.get('survival'):obj['survivalEffects']=a['survival']
            if policy:obj['pointCostPolicy']='ALLOW_EXHAUSTION'
            opts.append(obj)
        self.finish(kind='choice',choiceMode='STORY' if effective else 'DIALOGUE_FLAVOR',scoring='STORY_EFFECTS' if effective else 'NONE',choices=opts)
        for a in options:
            self.start('_'+q.replace('-','_')+'_'+a['id'],req+list(a.get('req',[])))
            if echo:self.emit('「'+a['label']+'」','奧莉薇雅')
            for row in a['response']:
                if isinstance(row,str):self.raw(row)
                else:self.spoken(row)
            self.finish(next=a.get('next',after or common))
        self.req=req+list(commonReq)
        self.start('_'+q.replace('-','_')+'_COMMON')
    def close(self,nxt,**fields):
        # If the scene ended exactly at a menu, its reply branches directly
        # reach the next scene. Retain no invented extra paragraph.
        if not self.node['segments']:
            assert not self.pending and nxt and not fields
            for n in self.nodes:
                if n.get('next')==self.node['id']:n['next']=nxt
        else:
            if nxt:fields['next']=nxt
            self.finish(**fields)
    def entries(self):
        assert len(self.shots)==len(self.images)==len(set(self.shots)),self.route
        return [dict(id=x['id'],type='cg',src=x['path'],label=x['title'] if not x['title'].endswith('.png') else next(n['title'] for n in self.nodes if n['id']==x['id'].rsplit('_CG',1)[0]),status='APPROVED',source=self.audit['archive']) for x in self.images.values()]

def chariot(gate):
    b=Builder('chariot',gate);scenes=read(BASE/'chariot/scenes.json');choices=read(BASE/'chariot/choices.json')
    for i,s in enumerate(scenes,1):
        req=PAID if i==6 else [*PAID,f(PLEDGE,True),f(SUPPORT,True)] if i==7 else []
        b.begin(s['id'],s['title'],req)
        for beat in s['beats']:
            b.cue(beat['file'].removesuffix('.png'))
            for x in beat['blocks']:
                if x['type']=='line':b.raw(x['text'])
                elif x['type']=='result':
                    q=x['id']
                    for a in choices[q]['options']:b.raw(a['result'],f(PICKS[q],a['id']))
                elif x['type']=='choice':
                    q=x['id'];political=q in PICKS
                    if q=='F05':
                        # Actual verbal pledge has occurred on CG17.
                        b.finish(next=s['id']+'_F05_MENU',completionEffects=settle(every(*PAID,f(PLEDGE,False)),flag(PLEDGE,True),flag(SUPPORT,True)))
                        b.start('_F05_MENU')
                        # Keep the already-visible CG and provide an obvious choice.
                    opts=[]
                    for a in choices[q]['options']:
                        a=dict(id=a['id'],label=a['label'],response=a['dialogue'].splitlines(),effects=[pts(-a['ps_cost'])] if political else [])
                        if political:a.update(survival=[flag(PICKS[q],a['id'])],req=[f(PICKS[q],a['id'])])
                        opts.append(a)
                    b.menu(q,opts,political,political,echo=not political,commonReq=[PAID[list(PICKS).index(q)]] if political else [])
                else:raise ValueError(x)
        if i==7:b.close(None,**end('chariot'))
        else:b.close(s['next'])
    return b

def star(gate):
    b=Builder('star',gate);src=read(BASE/'star/act03_content.json');contract=read(BASE/'star/scene_contract.json')
    balance=read(BASE/'star/approved-balance.json')['options'];P=prefix('star')
    for s in src['scenes']:
        sid=s['scene_id'];tag=sid.removeprefix(P);req=[]
        if tag=='SC03A':req=[SEAL_TRUE,enum(RES,('UNSET','AUTO_NEW_SEAL','AUTO_EXISTING_SEAL'))]
        elif tag=='SC03B':req=[KNOWN,either(SEAL_FALSE,f(RES,'AUTO_NEW_SEAL'))]
        elif tag in ('SC04B','SC05B','SC06B','SC07B'):
            req=[enum(RES,JOINT)]
            for i,k in enumerate(PARTS.values()):
                if i<['SC04B','SC05B','SC06B','SC07B'].index(tag):req.append(neg(f(k,'UNSET')))
        elif tag=='SC08':req=[KNOWN,enum(RES,FINAL)]
        b.begin(sid,s['title'],req)
        for x in s['nodes']:
            typ=x['type']
            if typ=='cg':b.cue(x['cg_id'])
            elif typ=='line':b.spoken(x)
            elif typ=='transition':
                # Conditional black timing card; the next CG first appears with
                # the actual newly authorized negotiation, not during the fade.
                b.emit(' ',w=f(RES,'AUTO_NEW_SEAL'),visual='BLACK',kind='caption')
            elif typ=='variant':
                key=x['id'];variants=x['variants'];conds={}
                if key=='ENTRY_F_TIER':
                    for name,limits in contract['clear_tiers'].items():
                        if name!='UNKNOWN':conds[name]=every(cmp('flags.'+SNAP,'gte',limits[0]),cmp('flags.'+SNAP,'lte',limits[1]))
                elif key=='AUTO_TIMING':
                    conds={'AUTO_EXISTING_SEAL':enum(RES,('UNSET','AUTO_EXISTING_SEAL')),'AUTO_NEW_SEAL':f(RES,'AUTO_NEW_SEAL')}
                elif key=='JOINT_RESULT':conds={'JOINT_SUCCESS':ACCEPTED,'JOINT_FAILED':neg(ACCEPTED)}
                elif key=='UNRESOLVED_PARTY_NOTES':
                    for name in variants:
                        if name!='NONE':
                            party,status=name.split('_',1);conds[name]=f(PARTS[party.lower()],status)
                elif key=='RESOLUTION_RECAP':conds={name:f(RES,name) for name in variants}
                elif key=='EXIT_RELATION':
                    for rel,mn,mx in [('CORE',6,10),('LOW',1,5),('ZERO',0,0)]:
                        for seal,sc in [('WITH_SEAL',SEAL_TRUE),('NO_SEAL',SEAL_FALSE)]:
                            conds[rel+'_'+seal]=every(cmp('clear.finley','gte',mn),cmp('clear.finley','lte',mx),sc)
                else:raise ValueError(x)
                if 'UNKNOWN' in variants:conds['UNKNOWN']=neg(either(*conds.values()))
                held=b.pending;b.pending=None
                for name,lines in variants.items():
                    if name=='NONE':continue
                    for i,row in enumerate(lines):
                        # Source's new-seal temporal narration appears before CG.
                        if key=='AUTO_TIMING' and name=='AUTO_NEW_SEAL' and i==0:
                            b.emit(row['text'],w=conds[name],visual='BLACK')
                        else:b.spoken(row,conds[name],cg=held if i==0 or (key=='AUTO_TIMING' and name=='AUTO_NEW_SEAL' and i==1) else None)
            elif typ=='choice':
                q=x['id'];effective=x['kind']=='political';opts=[]
                for a in x['options']:
                    o=dict(id=a['id'],label=a['label'],response=a['response'])
                    if effective:
                        p,u=balance[q][a['id']];o['effects']=[pts(p)]+([unrest(u)] if u else [])
                        eff=a['effect'];survival=[]
                        if q=='M03_01':
                            survival=[flag(RES,eff['resolution'])]
                            if eff.get('set_seal_true'):survival.append(flag(SEAL,True))
                            o['next']=eff['next']
                        else:
                            k,v=next(iter(eff.items()));survival=[flag(PARTS[k],v)]
                        o['survival']=survival
                    opts.append(o)
                # SC03B reply is no longer a no-seal scene when A grants it.
                b.menu(q,opts,effective,echo=not effective)
            elif typ=='settle':
                if tag=='SC03A':
                    b.node['settlements']=[settle(every(f(GRANTED,False),f(RES,v)),clear('finley',1),flag(GRANTED,True),flag(RESOLVED,True),flag(RES,out)) for v,out in [('UNSET','AUTO_EXISTING_SEAL'),('AUTO_NEW_SEAL','AUTO_NEW_SEAL')]]
                else:b.node['settlements']=[settle(every(f(RES,'JOINT_PENDING'),ACCEPTED,f(GRANTED,False)),clear('finley',1),flag(GRANTED,True),flag(RESOLVED,True),flag(RES,'JOINT_SUCCESS')),settle(every(f(RES,'JOINT_PENDING'),neg(ACCEPTED)),flag(RES,'JOINT_FAILED'))]
            else:raise ValueError(x)
        if tag=='SC02':
            b.close(P+'SC03B',nextWhen=KNOWN,nextBlockedLabel='秘書印的歷史紀錄尚未確認。請載入具有完整紀錄的存檔，再繼續閱讀。',conditionalNext=dict(when=every(SEAL_TRUE,enum(RES,('UNSET','AUTO_EXISTING_SEAL'))),next=P+'SC03A'))
        elif tag=='SC03B':b.close(P+'SC08') # already explicitly routed per answer
        elif tag=='SC08':b.close(None,**end('star'))
        else:b.close(s['next'])
    return b

def tower(gate):
    b=Builder('tower',gate);pth=BASE/'tower';ct=read(pth/'scene_contract.json')
    threshold=read(pth/'approved-threshold.json')['ALINDA_CLEAR_MIN'];P=prefix('tower')
    md=(pth/'01_FULL_SCRIPT_ZH.md').read_text(encoding='utf-8-sig')
    sections=re.split(r'^## (EP10_TOWER_ACT03_\w+)｜([^\n]+)\n',md,flags=re.M)
    for idx,s in enumerate(ct['scenes']):
        sid,title,body=sections[1+idx*3:4+idx*3];assert sid==s['scene_id']
        req= [f(RECEPTION,'ALINDA')] if '_A_SC04' in sid else [f(RECEPTION,'KAZIMIR_LETTER')] if '_B_SC04' in sid else [enum(RECEPTION,('ALINDA','KAZIMIR_LETTER'))] if sid.endswith('SC05') else []
        b.begin(sid,title,req);w=None
        for txt in body.split('### 選項')[0].splitlines():
            txt=txt.strip()
            if not txt or txt.startswith('POV:') or txt.startswith('ACT03 END'):continue
            m=re.fullmatch(r'【CG(\d+)】',txt)
            if m:b.cue(s['cg_ids'][int(m[1])-1]);continue
            m=re.fullmatch(r'【CHOICE (\w+)】',txt)
            if m:
                q=next(x for x in s['choices'] if x['id']==m[1])
                b.menu(q['id'],[dict(id=chr(65+i),label=a['text'],response=[a['response']]) for i,a in enumerate(q['options'])])
                continue
            if txt.startswith('【JOIN'):continue
            if txt.startswith('【FADE OUT'):b.emit(' ',visual='BLACK',kind='caption');continue
            if txt.startswith('〔唯讀差分'):w=f('TOWER_DELAY_SOURCE',txt.split('=')[1].rstrip('〕'));continue
            if txt=='〔A 達標〕':w=f(RECEPTION,'ALINDA');continue
            if txt=='〔A 未達標〕':w=f(RECEPTION,'KAZIMIR_LETTER');continue
            if txt=='〔匯合〕':w=None;continue
            if txt.startswith('〔結果插鏡'):
                txt=txt.split('〕',1)[1].replace('不得藉畫面透露艾琳達所在位置。','')
            elif txt.startswith('〔'):continue
            # A CG can precede a read-only pair of alternatives. Give both
            # variants the same shot, never expose a hidden branch to the player.
            if b.pending and w:
                b.pending=None
                # retain CG on first line of every conditional group and its
                # following unconditional text. scene.cg remains fallback.
                b.node['segments'].append(dict(id=f'L{len(b.node["segments"])+1:03}',kind='caption',text=' ',visual='SCENE',cg=b.held))
            b.raw(txt,w)
        if sid.endswith('SC02'):b.node['completionFlags']={ELVIR:True,REGENT:True}
        if sid.endswith('SC03'):
            b.node['completionFlags']={DEAD:True}
            b.node['settlements']=[settle(every(f(A_SNAP,-1),eq('clear.alinda',a)),flag(A_SNAP,a),flag(RECEPTION,'ALINDA' if a>=threshold else 'KAZIMIR_LETTER'),flag(DEST,'KABAGANDE' if a>=threshold else 'KALADIN_DROG')) for a in range(8)]
            b.close(P+'B_SC04',conditionalNext=dict(when=either(f(RECEPTION,'ALINDA'),every(f(A_SNAP,-1),cmp('clear.alinda','gte',threshold))),next=P+'A_SC04'))
        elif sid.endswith('SC05'):
            b.node['completionFlags']={AIR:'NEXT_MORNING'}
            b.close(None,**end('tower'))
        else:b.close(s['next_scene_id'])
    return b

def main():
    p=C/'episodes/ep10/chapter.json';pack=read(p);old=[s for s in pack['scenes'] if not re.match(r'EP10_(CHARIOT|STAR|TOWER)_ACT03_',s['id'])]
    find=lambda id:next(s for s in old if s['id']==id)
    gates=[find('EP10_CHARIOT_ACT02_SC01')['availableWhen'],find('EP10_STAR_ACT02_SC01')['availableWhen'],every(eq('tarotRoute','TOWER'),f('TOWER_DELAY_SECURED',True),enum('TOWER_DELAY_SOURCE',('SHALIA','FINLEY')),f('EP10_TOWER_ACT02_XIII_COMMITTED',False))]
    bs=[chariot(gates[0]),star(gates[1]),tower(gates[2])]
    for b in bs:
        for suffix in (['SC07'] if b.route=='chariot' else ['SC06_COMMON'] if b.route=='star' else ['A_SC04_COMMON','B_SC04_COMMON']):
            comp=find('EP10_'+b.route.upper()+'_ACT02_'+suffix)['completion']
            comp.update(nextSceneId=prefix(b.route)+'SC01',nextLabel='第三幕〈'+FILMS[b.route]+'〉',continueLabel='進入第三幕');comp.pop('pendingLabel',None)
    pack['scenes']=old+[n for b in bs for n in b.nodes];pack['source']='第十章戰車、星星、高塔線第一至第三幕完整劇本，及相應分歧。';write(p,pack)
    p=C/'manifests/story.json';m=read(p);m['version']=VERSION
    for k,v in FLAGS.items():
        assert k not in m['flags'] or m['flags'][k]['initial']==v['initial']
        m['flags'][k]=v
    write(p,m)
    p=C/'manifests/assets.json';a=[a for a in read(p) if not re.match(r'(?:LE_CG_)?EP10_(CHARIOT|STAR|TOWER)_ACT03_',a['id'])]
    a.extend(x for b in bs for x in b.entries());write(p,a)
    p=C/'characters/index.json';d=read(p)
    for label in ('學派代表甲','學派代表乙'):d[ROLES[label]]=label
    write(p,d)
    p=ROOT/'packages/narrative-core/act-titles.json';d=read(p)
    for r,key in [('chariot','WORLD'),('star','SACRED'),('tower','TOWER')]:d['EP10_ACT03_'+key]=FILMS[r]
    write(p,d)
    p=ROOT/'packages/narrative-core/scene-scriptures.json';d=read(p);sections=d['sections'];allverses={v['text']:v for a in sections.values() for v in a.values()}
    verses={'chariot':['赴我所預備的筵席','人心多有計謀','將事察清乃君王的榮耀','通達人步步謹慎','先坐下算計花費','謀士眾多，所謀乃成','謀士多，人便安居'],
        'star':['謀士多，人便安居','將事察清乃君王的榮耀','所求於管家的，是要他有忠心','地的益處歸眾人','人心多有計謀','三股合成的繩子不容易折斷','謀士眾多，所謀乃成','朋友誠實的勸教也是如此甘美'],
        'tower':['要聽你父親的訓誨','你們各人的重擔要互相擔當','因這信，仍舊說話','通達人步步謹慎','勝於守夜的，等候天亮']}
    # Use only phrases already present in the game's verified scripture catalog.
    fallback=['人心多有計謀','朋友誠實的勸教也是如此甘美','謀士多，人便安居','三股合成的繩子不容易折斷','通達人步步謹慎']
    for b in bs:
        for n in b.nodes:
            i=n['sceneNumber'];v=verses[b.route][i-1]
            if b.route=='tower' and '_B_SC04' in n['id']:v='忠信的使者叫差他的人心裏舒暢'
            v=v if v in allverses else next(x for x in fallback if x in allverses)
            sections.setdefault(f'EP10_ACT03_SC{i:02}',{})[n['title']]=allverses[v]
    write(p,d)
    for b in bs:print(b.route,len(b.nodes),'nodes',sum(len(n['segments']) for n in b.nodes),'segments',sum(len(n['choices']) for n in b.nodes),'options',len(b.shots),'CG')
if __name__=='__main__':
    main()
    if (ROOT/'content/sources/ep10/act04/tower/asset-audit.json').exists():
        import runpy
        runpy.run_path(str(ROOT/'scripts/import-ep10-act04.py'),run_name='__main__')
