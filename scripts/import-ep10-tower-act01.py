"""Import Tower ACT01 verbatim from the supplied script/contract and nine CGs."""
import csv
import hashlib
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SOURCE = 'sources/ep10/act01/tower'
PREFIX = 'EP10_TOWER_ACT01_COMMON_'
ENTRY = PREFIX + 'SC01'
PREVIOUS = 'EP_INTERLUDE_EAST_ALARM'
RESCUE = PREVIOUS + '_EAST_RESCUE'
FILM = 'Children of Men'

def read(path):
    return json.loads(path.read_text(encoding='utf-8-sig'))

def write(path, data):
    path.write_text(json.dumps(data, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')

def eq(path, value): return dict(path=path, op='eq', value=value)
def every(*conditions): return {'all': list(conditions)}
def either(*conditions): return {'any': list(conditions)}
def flag(value): return eq('flags.' + RESCUE, value)
NONE, TOWER = eq('tarotRoute', 'NONE'), eq('tarotRoute', 'TOWER')
WORLD = eq('politicalRoute', 'WORLD')
SACRED = eq('politicalRoute', 'SACRED')
# The opening reads the historical gates; no tarot resolver is executed here.
WORLD_TOWER = every(WORLD, eq('clear.shalia', 0), either(NONE, TOWER))
SACRED_TOWER = every(SACRED, either(
    every(NONE, either(flag('HELD'), flag('NO_OFFER'))),
    every(TOWER, either(flag('HELD'), flag('NO_OFFER'), flag('UNSET')))))
TOWER_GATE = either(WORLD_TOWER, SACRED_TOWER)
ROLES = {
    '奧莉薇雅': ('OLIVIA', '奧莉薇雅'), '芬利': ('FINLEY', '芬利'),
    '塔馬拉': ('TAMARA', '塔瑪拉'), '艾琳達': ('ALINDA', '艾琳達'),
    '格哈德': ('GERHARD', '格哈德'),
    '婦人': ('TOWER_REFUGEE_MOTHER', '婦人'), '孩子': ('TOWER_REFUGEE_CHILD', '孩子'),
    '民兵': ('TOWER_MILITIA', '民兵'), '傷兵': ('TOWER_INJURED_SOLDIER', '傷兵'),
    '登記官': ('TOWER_REGISTRAR', '登記官')
}
TITLE_VERSES = [
    ('EP04_ACT03_SC04','那地上的窮人永不斷絕'),
    ('EP03_ACT01_SC04','通達人步步謹慎'),
    ('EP09_ACT03_SC05','你們各人的重擔要互相擔當'),
    ('EP02_ACT05_SC04','要聽你父親的訓誨')
]
# Reuse established project soundtrack, not nonexistent asset IDs.
BGM = ['BGM_LEDGER','BGM_LEDGER','BGM_LEDGER','BGM_MOTIF']

class Builder:
    def __init__(self, contract):
        self.contract = contract
        self.nodes = []
        self.shots = []
        self.menus = []
        self.cg = None

    def start(self, section, title, suffix='', pov='OLIVIA', image=None):
        self.section, self.title = section, title
        self.cg = image
        self.node = dict(
            id=f'{PREFIX}SC{section:02}{suffix}', chapter='EP10', act='ACT01', sceneNumber=section,
            title=title, pov=pov, cast=[pov], kind='narrative', status='DRAFT',
            playback='READER', scoring='NONE', source=f'{SOURCE}/01_FULL_SCRIPT_ZH.md',
            version='1.0.0', planNodeId='EP10_ACT01', availableWhen=TOWER_GATE,
            knowledge=dict(knows=['以劇本當下可確認的東方回報與角色所知為準。'],
                           withheld=['艾維斯及莎莉雅生死尚未確認；龍喉探針交付不等於遺物或事件結算。']),
            segments=[], choices=[], directions=[],
            bgm=BGM[section-1], presentation=dict(fit='contain',focusX=50,focusY=50,zoom=1,panX=0,fadeMs=700))
        if image: self.node['cg']=image
        self.pending=None

    def finish(self, **kwargs):
        assert self.node['segments'] and not self.pending, self.node['id']
        self.node.update(kwargs)
        self.nodes.append(self.node)

    def emit(self, text, role=None, when=None, kind='narration', visual='SCENE'):
        t=dict(id=f'L{len(self.node["segments"])+1:03}',kind=kind,text=text,visual=visual)
        if role:
            who,label=ROLES[role]
            t.update(kind='dialogue',speaker=who,speakerLabel=label)
            if who not in self.node['cast']:self.node['cast'].append(who)
        if when:t['when']=when
        if self.pending:
            assert not when
            t['cg']=self.pending
            self.pending=None
        self.node['segments'].append(t)

    def cue(self, shot):
        cg=f'LE_{PREFIX}SC{self.section:02}_CG{shot:02}'
        assert cg not in self.shots and self.pending is None
        self.shots.append(cg); self.cg=cg; self.pending=cg
        if not self.node.get('cg') and not self.node['segments']: self.node['cg']=cg

    def paragraph(self, row, when=None):
        # An attributed inline speech is split into a narrative action and the spoken paragraph.
        s=re.fullmatch(r'([^：]+)：(「.+」)',row)
        if s and s[1] in ROLES:self.emit(s[2],role=s[1],when=when)
        elif s and s[1]=='奧莉薇雅對登記官說':
            self.emit('奧莉薇雅對登記官說。',when=when);self.emit(s[2],role='奧莉薇雅',when=when)
        else:
            assert not s, row
            self.emit(row,when=when)

    def menu(self, key):
        m=self.contract['choices'][key]
        assert m['owner']=='OLIVIA' and len(m['options'])==2
        assert self.node['pov']=='OLIVIA'
        self.emit(m['prompt'],kind='caption')
        root=f'{PREFIX}SC{self.section:02}'
        held=self.cg
        opts=[]
        for x in m['options']:
            assert not x['effects'] and x['next']=='local_merge'
            opts.append(dict(id=x['id'],text=x['label'],next=f"{root}_{x['id']}",effects=[]))
        self.finish(kind='choice',choiceMode='DIALOGUE_FLAVOR',choices=opts)
        for x in m['options']:
            self.start(self.section,self.title,'_'+x['id'],image=held)
            self.emit('「'+x['label']+'」',role='奧莉薇雅')
            self.paragraph(x['reply'])
            self.finish(next=root+'_MERGE')
        self.start(self.section,self.title,'_MERGE',image=held)
        self.menus.append(key)

    def read_script(self, text):
        sections=list(re.finditer(r'^## (EP10_TOWER_ACT01_COMMON_SC\d{2})｜([^\n]+)$',text,re.M))
        assert len(sections)==4
        for i,head in enumerate(sections,1):
            title=head[2].strip(); assert head[1]==f'{PREFIX}SC{i:02}'
            root=f'{PREFIX}SC{i:02}'
            self.start(i,title,pov='TOWER_REFUGEE_MOTHER' if i==1 else 'ALINDA' if i==4 else 'OLIVIA')
            end=sections[i].start() if i<len(sections) else len(text)
            skipping_choice=False
            for row in text[head.end():end].splitlines():
                row=row.strip()
                if not row or row.startswith('POV：'): continue
                if row.startswith('**無影響選項'):
                    m=re.search(r' C(\d\d)：',row);assert m
                    self.menu('C'+m[1]);skipping_choice=True;continue
                if skipping_choice:
                    if row.startswith('（兩項立即合流'):skipping_choice=False
                    continue
                if row=='**唯讀 T 差分（擇一）**':
                    continue
                if row.startswith('- T='):
                    m=re.fullmatch(r'- (T=[^：]+)：(.+)',row);assert m
                    k=m[1];assert self.contract['read_only_T'][k]==m[2]
                    bounds=k[2:].split('–');low=int(bounds[0]);high=int(bounds[-1])
                    cond=eq('clear.tamara',0) if low==high else every(dict(path='clear.tamara',op='gte',value=low),dict(path='clear.tamara',op='lte',value=high))
                    self.paragraph(m[2],cond);continue
                if row.startswith('**交付接口：'):
                    self.node['directions'].append(dict(beforeSegment=len(self.node['segments']),cue='SOURCE_REQUIRED',text=row))
                    continue
                if row.startswith('ACT01 END'): continue
                if row=='畫面轉回東北塔。': continue
                if row=='畫面漸暗。':
                    self.emit(' ',kind='caption',visual='BLACK');continue
                cg=re.fullmatch(r'【CG(\d\d)】',row)
                if cg:
                    shot=int(cg[1])
                    if i==1 and shot==2:
                        self.finish(next=root+'_OLIVIA');self.start(i,title,'_OLIVIA')
                    if i==4 and shot==3:
                        self.finish(next=root+'_OLIVIA');self.start(i,title,'_OLIVIA')
                    self.cue(shot);continue
                self.paragraph(row)
            if i<4:self.finish(next=f'{PREFIX}SC{i+1:02}')
            else:self.finish(kind='end',completion=dict(title='第一幕完 · '+FILM,scope='ACT',policy='NO_SCORING',
                  nextChapterId='EP10',pendingLabel='第二幕 · 第三騎士團的終末 · 敬請期待'))
        assert self.menus==['C01','C02','C03']

def connect():
    path=ROOT/'content/episodes/east-alarm/chapter.json'; pack=read(path)
    for s in pack['scenes']:
        if s.get('completion',{}).get('scope')!='CHAPTER':continue
        if s['id'].endswith('_S_F15_T_COMMON'):
            s['completion'].update(nextSceneId=ENTRY,nextLabel='第十章〈Viva La Vida〉',continueLabel='進入第十章')
        elif s['id'].endswith('_W_N22_COMMON'):
            # Preserve the authored Chariot target; select Tower only when the explicit zero-CLEAR gate holds.
            s['completion']['alternateNext']={'when':WORLD_TOWER,'next':ENTRY}
    write(path,pack)

def main():
    directory=ROOT/'content'/SOURCE
    audit=read(directory/'asset-audit.json');contract=read(directory/'scene_contract.json')
    for name,sha in audit['sourceChecksums'].items():assert hashlib.sha256((directory/name).read_bytes()).hexdigest()==sha
    for a in audit['images']:assert hashlib.sha256((ROOT/a['path']).read_bytes()).hexdigest()==a['sha256']
    assert contract['state_writes']==[] and contract['no_route_resolution'] is True
    b=Builder(contract);b.read_script((directory/'01_FULL_SCRIPT_ZH.md').read_text(encoding='utf-8-sig'))
    assert b.shots==[x['id'] for x in audit['images']]
    path=ROOT/'content/episodes/ep10/chapter.json';pack=read(path)
    others=[s for s in pack['scenes'] if not s['id'].startswith(PREFIX)]
    pack.update(source='戰車、星星與高塔線第一幕完整劇本及 52 張 CG。',scenes=others+b.nodes)
    write(path,pack);connect()
    path=ROOT/'content/manifests/story.json';manifest=read(path)
    manifest['version']='0.33.0-ep10-tower-act01'
    ch=next(x for x in manifest['chapters'] if x['id']=='EP10')
    # 2 previous entries are retained exactly; append the newly authored shared Tower gate.
    gates=ch['entryWhen']['any']
    if TOWER_GATE not in gates:gates.append(TOWER_GATE)
    ch['entryEffects']['when']=every(WORLD,dict(path='clear.shalia',op='gte',value=1),NONE)
    write(path,manifest)
    path=ROOT/'content/manifests/assets.json'; assets=[x for x in read(path) if not x['id'].startswith('LE_'+PREFIX)]
    assets += [dict(id=a['id'],type='cg',src=a['path'],label=a['label'],status='APPROVED',source=audit['archive']) for a in audit['images']]
    write(path,assets)
    path=ROOT/'content/characters/index.json';chars=read(path)
    for n,label in ROLES.values():chars.setdefault(n,label)
    write(path,chars)
    path=ROOT/'packages/narrative-core/act-titles.json';titles=read(path);titles['EP10_ACT01_TOWER']=FILM;write(path,titles)
    path=ROOT/'packages/narrative-core/scene-scriptures.json';scriptures=read(path);sections=scriptures['sections']
    for i,(_,verse) in enumerate(TITLE_VERSES,1):
        match=next(v for section in sections.values() for v in section.values() if v['text']==verse)
        sections[f'EP10_ACT01_SC{i:02}'][contract['scenes'][i-1]['title']]=match
    write(path,scriptures)
    print(len(b.nodes),'nodes',sum(len(n['segments']) for n in b.nodes),'segments',sum(len(n['choices']) for n in b.nodes),'options',len(b.shots),'CG')

if __name__=='__main__':
    main()
    if (ROOT/'content/sources/ep10/act02/chariot/asset-audit.json').exists():
        import runpy
        runpy.run_path(str(ROOT/'scripts/import-ep10-chariot-act02.py'),run_name='__main__')
