"""Import the authored EP11 second acts, keeping each ACT01 history on its own path."""
import hashlib
import re
import runpy
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
CONTENT = ROOT / 'content'
BASE = CONTENT / 'sources/ep11/act02'
VERSION = '0.43.0-ep11-act02'
FILMS = {'chariot': "The King's Daughter", 'star': 'Elizabeth: The Golden Age',
         'tower': 'The Longest Day'}
WORLDLINES = {'chariot': 'WORLD', 'star': 'SACRED'}
ARCHIVES = {
    'chariot': 'Lioness_Empire_EP11_Chariot_ACT02_18CG_1080p_v1.0.zip',
    'star': 'Lioness_Empire_EP11_Star_ACT02_27CG_1080p_v1.0.zip',
    'tower': 'Lioness_Empire_EP11_Tower_ACT02_42CG_1080p_compact_v1.0.zip',
}
VERSES = {
    'chariot': ['各樣事務成就都有時候和定理', '父親是兒女的榮耀', '王藉公平，使國堅定',
                '忠信的使者叫差他的人心裏舒暢', '先坐下算計花費', '凡事盼望，凡事忍耐'],
    'star': ['滿了一把，得享安靜', '你的朋友和父親的朋友，你都不可離棄',
             '謀士眾多，所謀乃成', '設立審判的寶座', '喜樂的心乃是良藥'],
    'A': ['謀士多，人便安居', '萬事之理，離我甚遠', '各樣事務成就都有時候和定理',
          '你們各人的重擔要互相擔當', '智慧人的耳求知識'],
    'B': ['為弟兄、兒女、妻子、家產爭戰', '哀慟的人有福了', '你們各人的重擔要互相擔當',
          '將事察清乃君王的榮耀', '二人若不同心，豈能同行呢'],
    'C': ['人心籌算自己的道路', '未曾聽完先回答的', '將飄流的窮人接到你家中',
          '所求於管家的，是要他有忠心', '通達人步步謹慎'],
    'D': ['我的幫助從何而來', '你這樣問，不是出於智慧', '聽勸言的，卻有智慧',
          '取歷史來，念給他聽', '人心多有計謀'],
}
ADDED_ROLES = {
    '王室見證人員': 'EP11_ROYAL_WITNESS',
    '攤販': 'EP11_ST_ANNU_VENDOR',
    '第三團倖存騎士': 'EP11_THIRD_ORDER_SURVIVOR',
    '難民': 'EP11_TOWER_REFUGEE',
}
ep = runpy.run_path(str(ROOT / 'scripts/import-ep11-act01.py'), run_name='ep11_act02_helpers')
read, write, rows, manifest_hashes, eq, every, either = (
    ep[name] for name in ('read', 'write', 'rows', 'manifest_hashes', 'eq', 'every', 'either')
)
roles = ep['ROLES']
roles.update(ADDED_ROLES)
roles.update({
    '艾維斯': 'AIVIS', '撒拉菲尼亞': 'SERAPHINIA', '利姆斯': 'RIMUS',
    '塔瑪拉': 'TAMARA', '莎莉亞': 'SHALIA', '艾莉': 'ELIA', '卡利斯': 'KALLIS',
    '艾莉西亞': 'ALYSSIA', '與會領主': 'EP11_TOWER_LORD', '文書官': 'ROYAL_SCRIBE',
})
for name in ['奧莉維亞', '艾莉西亞', '芬利', '卡利斯']:
    roles[name + '（畫外）'] = roles[name]
roles['艾莉（旁白）'] = 'ELIA'

def flag(key, value):
    return eq('flags.' + key, value)

def history(branch, source, sacrifice):
    return every(flag('EP10_TOWER_ACT02_BRANCH', branch), flag('TOWER_DELAY_SOURCE', source),
                 flag('SHALIA_SACRIFICE', sacrifice))

INTERCEPTED = history('A', 'SHALIA', True)
NOT_INTERCEPTED = history('B', 'FINLEY', False)
SHALIA_KNOWN = either(INTERCEPTED, NOT_INTERCEPTED)
SHALIA_DEATH = 'EP11_TOWER_B_SHALIA_DEATH_CONFIRMED'


class Builder(ep['Builder']):
    def __init__(self, route):
        self.route = route
        self.directory = BASE / route
        self.source = f'sources/ep11/act02/{route}/01_FULL_SCRIPT_ZH.md'
        self.nodes, self.shots = [], []
        self.held = self.pending = None
        self.audit = {'archive': ARCHIVES[route]}
        self.images = {}
        source_hashes = manifest_hashes(self.directory / 'MANIFEST.sha256')
        scripts = ['01_FULL_SCRIPT_ZH.md', 'scene_contract.json', 'cg_manifest.csv']
        if route == 'chariot':
            scripts.append('scenes.json')
        if route == 'tower':
            scripts += [f'routes/{branch}_SCRIPT_ZH.md' for branch in 'ABCD']
        for name in scripts:
            assert hashlib.sha256((self.directory / name).read_bytes()).hexdigest() == source_hashes[name], name
        art_manifest = {r['cg_id']: r for r in rows(self.directory / 'art-cg_manifest.csv')}
        script_manifest = {r['cg_id']: r for r in rows(self.directory / 'cg_manifest.csv')}
        assert art_manifest.keys() == script_manifest.keys(), route
        art_hashes = {} if route == 'star' else manifest_hashes(self.directory / 'art-MANIFEST.sha256')
        for cg, row in art_manifest.items():
            path_in_zip = row.get('relative_path') or row.get('proposed_relative_path') or row['output_relative_path']
            filename = Path(path_in_zip).name
            assert filename == cg + '.png' and cg.startswith(row['scene_id'] + '_CG'), row
            assert row['scene_id'] == script_manifest[cg]['scene_id'], row
            path = f'assets/cg/ep11/act02/{route}/{filename}'
            data = (ROOT / path).read_bytes()
            assert hashlib.sha256(data).hexdigest() == (row.get('sha256') or art_hashes[path_in_zip]), filename
            assert data[:8] == b'\x89PNG\r\n\x1a\n' and data[16:24] == bytes.fromhex('0000078000000438'), filename
            self.images[cg] = dict(id=cg, path=path, title=row.get('title') or filename)

    def start(self, suffix='', req=None):
        self.pending = None
        number = int(self.sc.rsplit('_SC', 1)[1])
        music = {
            'chariot': ['BGM_MOTIF', 'BGM_MOTIF', 'BGM_LEDGER', 'BGM_DANCE', 'BGM_LEDGER', 'BGM_MOTIF'],
            'star': ['BGM_DANCE', 'BGM_DANCE', 'BGM_LEDGER', 'BGM_SIGIL', 'BGM_DANCE'],
            'tower': ['BGM_LEDGER', 'BGM_MOTIF', 'BGM_DANCE', 'BGM_LEDGER', 'BGM_MOTIF'],
        }[self.route]
        self.node = dict(
            id=self.sc + suffix, chapter='EP11', act='ACT02', sceneNumber=number,
            title=self.title, pov='OLIVIA', cast=['OLIVIA'], kind='narrative',
            status='DRAFT', playback='READER', scoring='NONE', source=self.source,
            version='1.0.0', planNodeId='EP11_ACT02', availableWhen=self.gate,
            entryTarot=self.route.upper(), directoryVisibleWhenLocked=True,
            requirePositivePoliticalPoints=True, segments=[], choices=[], bgm=music[number-1],
            presentation=dict(fit='contain', focusX=50, focusY=50, zoom=1, panX=0, fadeMs=700),
            knowledge=dict(knows=['本場已知的前情與當下事件。'],
                           withheld=['未發生的續篇與正式結局。']),
        )
        if self.held:
            self.node['cg'] = self.held

    def close_act(self):
        self.close(None, kind='end', completion=dict(
            scope='ACT', title='第二幕完 · ' + FILMS[self.route], nextChapterId='EP11',
            policy='NO_SCORING', pendingLabel='第三幕 · 敬請期待',
        ))


def chariot():
    b = Builder('chariot')
    contract = read(b.directory / 'scene_contract.json')
    choices = {choice['id']: choice for choice in contract['choices']}
    assert not contract['gameplay_writes']
    b.gate = eq('politicalRoute', WORLDLINES[b.route])
    for scene in read(b.directory / 'scenes.json'):
        assert scene['pov'] == 'Olivia'
        b.begin(scene['id'], scene['title'])
        for beat in scene['beats']:
            assert beat['file'] == beat['cg_id'] + '.png'
            b.cue(beat['cg_id'])
            for block in beat['blocks']:
                if block['type'] == 'line':
                    b.line(block['text'])
                else:
                    assert block['type'] == 'choice', block
                    menu = choices.pop(block['id'])
                    assert (menu['owner'] == 'Olivia' and menu['type'] == 'flavor' and
                            menu['scene_id'] == b.sc and menu['cg_id'] == b.held and
                            not menu['effects'] and len(menu['options']) == 3)
                    b.menu(menu['id'], [dict(id=x['id'], label=x['text'], response=[x['response']])
                                        for x in menu['options']])
        if scene['next'] == contract['exit']:
            b.close_act()
        else:
            b.close(scene['next'])
    assert not choices
    return b


def star():
    b = Builder('star')
    contract = read(b.directory / 'scene_contract.json')
    assert not contract['choices'] and not contract['effects']
    route_gate = eq('politicalRoute', WORLDLINES[b.route])
    crowned = every(route_gate, flag('CORONATION', 'FORMAL'))
    for scene in contract['scenes']:
        assert not scene['choices'] and scene['pov'] == 'OLIVIA'
        b.gate = crowned if scene['scene_id'].endswith('_SC05') else route_gate
        b.begin(scene['scene_id'], scene['title'])
        for beat in scene['segments']:
            cg = beat['cg_id']
            if cg == 'EP11_STAR_ACT02_SC04_CG08':
                b.finish(next=b.sc + '_AFTER_CORONATION', completionFlags={'CORONATION': 'FORMAL'})
                b.gate = crowned
                b.start('_AFTER_CORONATION')
            b.cue(cg)
            for line in beat['text']:
                if line != '【ACT02 END】':
                    b.line(line)
        if scene['next_scene_id']:
            b.close(scene['next_scene_id'])
        else:
            b.close_act()
    return b


def tower():
    b = Builder('tower')
    contract = read(b.directory / 'scene_contract.json')
    assert not contract['numeric_changes'] and not contract['ending_resolution']
    sections = {}
    for branch in 'ABCD':
        path = b.directory / f'routes/{branch}_SCRIPT_ZH.md'
        body = path.read_text(encoding='utf-8-sig')
        sections.update(dict(re.findall(r'^## (EP11_\w+)｜[^\n]+\n(.*?)(?=^## |\Z)', body, re.M | re.S)))
    assert list(sections) == [s['scene_id'] for s in contract['scenes']]
    for scene in contract['scenes']:
        sid = scene['scene_id']
        branch = scene['route'][-1]
        number = int(sid[-2:])
        assert scene['pov'] in ('OLIVIA', 'OLIVIA_FRAME_HISTORICAL_INSERT')
        assert not scene['choices'] and not scene['effects']
        assert scene['subroute'] == contract['entry']['subroutes'][branch]
        b.source = f"sources/ep11/act02/tower/{scene['script_file']}"
        b.gate = flag('TOWER_SUBROUTE', scene['subroute'])
        if branch == 'B' and number > 1:
            history_requirements = [SHALIA_KNOWN]
            if number > 2:
                history_requirements.append(flag(SHALIA_DEATH, True))
            b.gate = every(b.gate, *history_requirements)
        b.begin(sid, scene['title_zh'])
        seen = []
        condition = None
        for line in sections[sid].splitlines():
            line = line.strip()
            if not line or line.startswith(('地點／時間：','POV：','登場：','選項：','**幕內結果')):
                continue
            if match := re.fullmatch(r'【(EP11_\w+)】', line):
                seen.append(match[1])
                b.cue(match[1])
            elif line.startswith('**條件差分：'):
                assert branch == 'B' and number == 2 and not condition
                tag = line.split('：',1)[1].split('（',1)[0]
                condition = {'SHALIA_INTERCEPT_ALREADY_DEPICTED': INTERCEPTED,
                             'SHALIA_NO_INTERCEPT': NOT_INTERCEPTED}[tag]
            elif line == '**差分結束**':
                assert condition
                condition = None
            else:
                speaker, text = line.split('：',1)
                assert text
                if speaker == '旁白':
                    b.emit(text, w=condition)
                else:
                    b.emit('「' + text + '」', speaker, w=condition)
        assert not condition and seen == scene['cg_ids'], sid
        if branch == 'B' and number == 1:
            b.node.update(nextWhen=SHALIA_KNOWN, nextBlockedLabel='前情紀錄待核對，請從既有高塔線進度接續。')
        elif branch == 'B' and number == 2:
            b.node['completionFlags'] = {SHALIA_DEATH: True}
        if scene['next_scene_id']:
            b.close(scene['next_scene_id'])
        else:
            b.close_act()
    return b


def main():
    names_path = CONTENT / 'characters/index.json'
    names = read(names_path) | {key: label for label, key in ADDED_ROLES.items()}
    verse_path = ROOT / 'packages/narrative-core/scene-scriptures.json'
    verses = read(verse_path)
    sections = verses['sections']
    refs = {v['text']: v for group in sections.values() for v in group.values()}

    builds = [chariot(), star(), tower()]
    nodes = [s for b in builds for s in b.nodes]
    assert all(who in names for s in nodes for who in s['cast']), {
        who for s in nodes for who in s['cast'] if who not in names
    }
    array = [a for b in builds for a in b.entries()]
    assert len(array) == 87 and len({a['id'] for a in array}) == 87
    for s in nodes:
        parts = s['id'].split('_')
        group = parts[2] if parts[1] == 'TOWER' else parts[1].lower()
        n = s['sceneNumber']
        sections.setdefault(f'EP11_ACT02_SC{n:02}', {})[s['title']] = refs[VERSES[group][n-1]]

    file = CONTENT / 'episodes/ep11/chapter.json'
    pack = read(file)
    old = [s for s in pack['scenes'] if s['act'] != 'ACT02']
    for s in old:
        if s['act'] != 'ACT01' or not s.get('completion'):
            continue
        family = s['id'].split('_')[1].lower()
        target = s['id'].split('_ACT01_', 1)[0] + '_ACT02_SC01'
        assert any(n['id'] == target for n in nodes), target
        s['completion'].update(nextSceneId=target, nextLabel=f'第二幕〈{FILMS[family]}〉',
                               continueLabel='進入第二幕')
        s['completion'].pop('pendingLabel', None)
    pack.update(version='1.1.0', source='第十一章三條路線第一至第二幕，含高塔線四個分支。',
                scenes=old + nodes)
    write(file, pack)
    file = CONTENT / 'manifests/story.json'
    manifest = read(file)
    manifest['version'] = VERSION
    manifest['flags'][SHALIA_DEATH] = dict(initial=False, description='第十一章高塔卡巴剛得分支已在會議確認莎莉雅死訊。')
    write(file, manifest)
    file = CONTENT / 'manifests/assets.json'
    retained = [a for a in read(file) if not re.match(r'EP11_(?:STAR|CHARIOT|TOWER_[ABCD])_ACT02_', a['id'])]
    write(file, retained + array)
    write(names_path, names)
    write(verse_path, verses)
    file = ROOT / 'packages/narrative-core/act-titles.json'
    titles = read(file)
    titles.update({f'EP11_ACT02_{WORLDLINES.get(route, route.upper())}': title
                   for route, title in FILMS.items()})
    write(file, titles)
    for b in builds:
        print(b.route, len(b.nodes), 'nodes', sum(len(s['segments']) for s in b.nodes), 'segments',
              len(b.images), 'CGs')


if __name__ == '__main__':
    main()
