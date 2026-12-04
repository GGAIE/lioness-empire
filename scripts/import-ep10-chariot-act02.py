"""Import the authored Chariot ACT02 v1.1 using the ordered event contract."""
import hashlib
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SOURCE = 'sources/ep10/act02/chariot'
PREFIX = 'EP10_CHARIOT_ACT02_'
ENTRY = PREFIX + 'SC01'
FILM = 'Elizabeth'
VERSION = '0.34.0-ep10-chariot-act02'
ROLES = {
    '奧莉薇雅': ('OLIVIA', '奧莉薇雅'), '芬利': ('FINLEY', '芬利'),
    '艾拉': ('ELLA', '艾拉'), '赫碧': ('HEBE', '赫碧'),
}
BGM = ['BGM_DANCE', 'BGM_LEDGER', 'BGM_DANCE', 'BGM_MOTIF',
       'BGM_LEDGER', 'BGM_MOTIF', 'BGM_DANCE']
VERSES = [
    '赴我所預備的筵席', '人心多有計謀', '謀士多，人便安居',
    '朋友誠實的勸教也是如此甘美', '先坐下算計花費',
    '謀士眾多，所謀乃成', '三股合成的繩子不容易折斷',
]
MONEY = {'M02-01': [5,8,10], 'M02-02': [5,8,10], 'M02-03': [5,10,15]}
MAGIC = 'EP10_CHARIOT_MAGIC_SUPPORT'
HEBE = 'EP10_CHARIOT_HEBE_FAMILY_INTERVENTION'


def read(path):
    return json.loads(path.read_text(encoding='utf-8-sig'))


def write(path, data):
    path.write_text(json.dumps(data, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')


def eq(path, value): return dict(path=path, op='eq', value=value)
def every(*cs): return dict(all=list(cs))
def either(*cs): return dict(any=list(cs))
def key(choice): return 'EP10_CHARIOT_' + choice.replace('-', '_') + '_PICK'
def pick(choice, letter): return eq('flags.'+key(choice), letter)
def paid(choice): return either(*(pick(choice, a) for a in 'ABC'))
def flag(name, value): return dict(type='flag', key=name, value=value)
# A direct free-reading entry with the eligible World origin still applies the
# existing chapter positioning effect; a new third political route is forbidden.
GATE = every(eq('politicalRoute','WORLD'), either(eq('tarotRoute','CHARIOT'),
    every(eq('tarotRoute','NONE'),dict(path='clear.shalia',op='gte',value=1))))
ALL_PAID = every(*(paid(q) for q in MONEY))


class Builder:
    def __init__(self, choices, images):
        self.choices = choices
        self.images = images
        self.nodes = []
        self.shots = []
        self.menus = []
        self.results = []
        self.commit = False
        self.held = None
        self.pending = None

    def start(self, scene, suffix='', image=None, requirements=()):
        self.scene = scene
        self.held = image
        self.pending = None
        num = int(scene['scene_id'][-2:])
        self.node = dict(
            id=scene['scene_id']+suffix, chapter='EP10', act='ACT02', sceneNumber=num,
            title=scene['title'], pov='OLIVIA', cast=['OLIVIA'], kind='narrative',
            status='DRAFT', playback='READER', scoring='NONE',
            source=f'{SOURCE}/01_FULL_SCRIPT.md', version='1.1.0', planNodeId='EP10_ACT02',
            availableWhen=every(GATE,*requirements) if requirements else GATE,
            directoryVisibleWhenLocked=True,
            knowledge=dict(knows=['本場已知政治協調與已選前情。'],withheld=[
                '尚未取得全國王位支持、教會公開支持、正式削藩計畫或新法令。']),
            segments=[], choices=[], directions=[], bgm=BGM[num-1],
            presentation=dict(fit='contain',focusX=50,focusY=50,zoom=1,panX=0,fadeMs=700))
        if image:self.node['cg']=image
        if not suffix:self.node['directions'].append(dict(beforeSegment=0,cue='原稿演出',text=scene['direction']))

    def finish(self, **fields):
        assert self.node['segments'] and self.pending is None
        self.node.update(fields)
        self.nodes.append(self.node)

    def emit(self,text,role=None,when=None,kind='narration',visual='SCENE'):
        row=dict(id=f'L{len(self.node["segments"])+1:03}',kind=kind,text=text,visual=visual)
        if role:
            who,label=ROLES[role]
            row.update(kind='dialogue',speaker=who,speakerLabel=label)
            if who not in self.node['cast']: self.node['cast'].append(who)
        if when:row['when']=when
        if self.pending:
            # Every new CG is attached to the first authored paragraph, not a UI instruction.
            assert not when
            row['cg']=self.pending;self.pending=None
        self.node['segments'].append(row)

    def cue(self,cg):
        assert cg in self.images and self.images[cg]['scene']==self.scene['scene_id']
        assert cg not in self.shots and not self.pending
        self.shots.append(cg);self.pending=cg;self.held=cg
        if not self.node.get('cg') and not self.node['segments']:self.node['cg']=cg

    def line(self,text,when=None):
        m=re.fullmatch(r'([^：]+)：(「.*」)',text)
        assert m and m[1] in ROLES,text
        self.emit(m[2],role=m[1],when=when)

    def prior_paid(self,q):
        if q not in MONEY:return []
        return [paid(prev) for prev in list(MONEY)[:list(MONEY).index(q)]]

    def menu(self,q):
        c=self.choices[q]
        assert c['owner']=='OLIVIA' and c['scene_id']==self.scene['scene_id']
        assert c['cg_id']==self.held and q not in self.menus and len(c['options'])==3
        assert c['persist_selection']==(q in MONEY)
        assert [a['id'] for a in c['options']]==list('ABC')
        assert [a['political_cost'] for a in c['options']]==MONEY.get(q,[0,0,0])
        root=self.scene['scene_id']; image=self.held
        # Keep the choice IDs A/B/C and give each of the three consecutive
        # effective menus its own stable node, so the existing decision log is a transaction receipt.
        prefix=root+'_'+q.replace('-','_')
        self.emit(c['title'],kind='caption')
        options=[]
        for a in c['options']:
            assert a['turbulence_delta']==0 and not a['clear_delta'] and not a['flag_effects']
            obj=dict(id=a['id'],text=a['label'],next=prefix+'_'+a['id'],effects=[])
            if q in MONEY:
                obj.update(effects=[dict(type='points',delta=-a['political_cost'])],pointCostPolicy='ALLOW_EXHAUSTION')
            options.append(obj)
        self.finish(kind='choice',choiceMode='STORY' if q in MONEY else 'DIALOGUE_FLAVOR',
                    scoring='STORY_EFFECTS' if q in MONEY else 'NONE',choices=options)
        for a in c['options']:
            self.start(self.scene,'_'+q.replace('-','_')+'_'+a['id'],image,self.prior_paid(q))
            # Flavor label is directly echoed. Political labels are spoken only
            # if the alternative's first actual sentence doesn't already announce the decision.
            if q not in MONEY or not a['reply_lines'][0].startswith('奧莉薇雅：'):
                self.emit('「'+a['label']+'」',role='奧莉薇雅')
            for row in a['reply_lines']:self.line(row)
            fields={}
            if q in MONEY:
                # No flags are written on a failed debit. The committed choice
                # is persisted atomically by the engine; record the survived
                # answer at the end of its response, before the next question.
                fields['completionFlags']={key(q):a['id']}
            self.finish(next=prefix+'_COMMON',**fields)
        req=self.prior_paid(q)+([paid(q)] if q in MONEY else [])
        self.start(self.scene,'_'+q.replace('-','_')+'_COMMON',image,req)
        self.menus.append(q)

    def read(self,scenes):
        for i,scene in enumerate(scenes,1):
            assert scene['scene_id']==f'{PREFIX}SC{i:02}' and scene['pov']=='OLIVIA'
            req=[ALL_PAID] if i==6 else [ALL_PAID,eq('flags.'+MAGIC,True)] if i==7 else []
            self.start(scene,requirements=req)
            for event in scene['events']:
                kind=event['type']
                if kind=='cg':self.cue(event['id'])
                elif kind=='dialogue':
                    assert event['speaker'] in ROLES
                    self.emit('「'+event['text']+'」',role=event['speaker'])
                elif kind=='narration':self.emit(event['text'])
                elif kind=='choice':self.menu(event['id'])
                elif kind=='result':
                    q=event['id'];assert i==6 and q in MONEY and not self.pending
                    for a in self.choices[q]['options']:
                        for row in a['result_lines']:self.line(row,pick(q,a['id']))
                    self.results.append(q)
                elif kind=='commit':
                    assert i==6 and event['id']=='MAGIC_SUPPORT' and not self.commit
                    assert self.held==scene['cg_ids'][2] and self.results==list(MONEY)
                    self.node['completionEffects']={
                        'when':every(ALL_PAID,eq('flags.'+MAGIC,False)),
                        'effects':[flag(MAGIC,True)]}
                    self.node['settlements']=[{
                        'when':every(ALL_PAID,pick('M02-01','A'),eq('flags.'+HEBE,False)),
                        'effects':[flag(HEBE,True)]}]
                    self.commit=True
                elif kind=='fade_out':self.emit(' ',kind='caption',visual='BLACK')
                else:raise ValueError(event)
            if i<7:
                assert scene['next_scene_id']==f'{PREFIX}SC{i+1:02}'
                self.finish(next=scene['next_scene_id'])
            else:
                assert scene['next_scene_id']=='EP10_CHARIOT_ACT03_SC01'
                self.finish(kind='end',completion=dict(title='第二幕完 · '+FILM,scope='ACT',
                    nextChapterId='EP10',policy='NO_SCORING',pendingLabel='第三幕 · 敬請期待'))
        assert self.menus==['F01','F02','F03','F04',*MONEY]
        assert self.results==list(MONEY) and self.commit


def main():
    directory=ROOT/'content'/SOURCE
    audit=read(directory/'asset-audit.json')
    for name,sha in audit['sourceChecksums'].items():
        assert hashlib.sha256((directory/name).read_bytes()).hexdigest()==sha
    for a in audit['images']:
        assert hashlib.sha256((ROOT/a['path']).read_bytes()).hexdigest()==a['sha256']
    scenes=read(directory/'scenes.json');choices={x['id']:x for x in read(directory/'choices.json')}
    contract=read(directory/'scene_contract.json')
    assert contract['entry']=={'route06':'WORLD','tarotRoute':'CHARIOT','opening_cost_already_applied':True}
    assert contract['political_choices']==list(MONEY) and contract['act02_reward']==0
    assert contract['effects']['turbulence_delta']==0 and not contract['effects']['clear_delta']
    assert len(scenes)==7 and len(choices)==7 and len(audit['images'])==21
    b=Builder(choices,{x['id']:x for x in audit['images']});b.read(scenes)
    assert b.shots==[x['id'] for x in audit['images']]
    path=ROOT/'content/episodes/ep10/chapter.json';pack=read(path)
    others=[s for s in pack['scenes'] if not s['id'].startswith(PREFIX)]
    prior=next(s for s in others if s['id']=='EP10_CHARIOT_ACT01_SC06_COMMON')
    prior['completion'].update(nextSceneId=ENTRY,nextLabel='第二幕〈Elizabeth〉',continueLabel='進入第二幕')
    prior['completion'].pop('pendingLabel',None)
    pack.update(source='戰車、星星與高塔線第一幕及戰車線第二幕完整劇本；共73張CG。',scenes=others+b.nodes)
    write(path,pack)
    path=ROOT/'content/manifests/story.json';manifest=read(path)
    manifest['version']=VERSION
    for q in MONEY:
        manifest['flags'].setdefault(key(q),dict(initial='UNSET',description='戰車線第二幕已存活完成的政治選擇 '+q+'。'))
    manifest['flags'].setdefault(MAGIC,dict(initial=False,description='戰車線第二幕實際完成魔法學派協調。'))
    manifest['flags'].setdefault(HEBE,dict(initial=False,description='赫碧已透過家族出面完成協調。'))
    write(path,manifest)
    path=ROOT/'content/manifests/assets.json';assets=[a for a in read(path) if not a['id'].startswith(PREFIX)]
    assets.extend(dict(id=a['id'],type='cg',src=a['path'],label=a['label'],status='APPROVED',source=audit['archive']) for a in audit['images']);write(path,assets)
    path=ROOT/'packages/narrative-core/act-titles.json'; titles=read(path);titles['EP10_ACT02_WORLD']=FILM;write(path,titles)
    path=ROOT/'packages/narrative-core/scene-scriptures.json'; data=read(path); sections=data['sections']
    for i, (s,verse) in enumerate(zip(scenes,VERSES),1):
        match=next(v for section in sections.values() for v in section.values() if v['text']==verse)
        sections.setdefault(f'EP10_ACT02_SC{i:02}',{})[s['title']]=match
    write(path,data)
    print(len(b.nodes),'nodes',sum(len(n['segments']) for n in b.nodes),'segments',
          sum(len(n['choices']) for n in b.nodes),'options',len(b.shots),'CG')


if __name__=='__main__':
    main()
    if (ROOT/'content/sources/ep10/act02/star/approved-balance.json').exists():
        import runpy
        runpy.run_path(str(ROOT/'scripts/import-ep10-star-act02.py'),run_name='__main__')
