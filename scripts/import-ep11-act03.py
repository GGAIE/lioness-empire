"""Import the authored EP11 third acts and retain intentional empty CG slots."""
import hashlib
import re
import runpy
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
CONTENT = ROOT / 'content'
BASE = CONTENT / 'sources/ep11/act03'
VERSION = '0.44.0-ep11-act03'
ACT_TITLES = {'star': '陛下的婚事', 'chariot': '母獅加冕', 'tower': '王都之外，各有去路'}
ARCHIVES = {
    'star': 'Lioness_Empire_EP11_Star_ACT03_18CG_1080p_v1.0.zip',
    'chariot': 'Lioness_Empire_EP11_Chariot_ACT03_35CG_1080p_v1.0.zip',
    'tower': 'Lioness_Empire_EP11_Tower_ACT03_44CG_1080p_v1.0.zip',
}
WORLDLINES = {'star': 'SACRED', 'chariot': 'WORLD'}
DESTINATIONS = dict(A='OTTERDAM', B='KABAGANGDE', C='KALADIN_DROG', D='FEIERSTONE')
PLAN = 'EP11_TOWER_A_PLAN'
PLANS = ('STRATEGIC_MAGIC', 'RESTORATION_COALITION')
PREVIEW_TONE = 'EP11_CHARIOT_ACT03_PREVIEW_TONE'
VERSES = {
    'star': ['各樣事務成就都有時候和定理', '所求於管家的，是要他有忠心',
             '傳舌人的言語如同美食', '忠信的使者叫差他的人心裏舒暢',
             '靜默有時，言語有時'],
    'chariot': ['充滿各樣美好寶貴的財物', '請你們到僕人家裏洗洗腳，住一夜',
                '恆常忍耐可以勸動君王', '給他戴上冠冕', '王藉公平，使國堅定',
                '喜樂的心乃是良藥'],
    'A': ['人心多有計謀', '計謀都憑籌算立定', '你要回你祖、你父之地',
          '殷勤籌劃的，足致豐裕', '靜默等候他的救恩'],
    'B': ['人心籌算自己的道路', '二人若不同心，豈能同行呢',
          '我們行善，不可喪志', '你們各人的重擔要互相擔當',
          '為弟兄、兒女、妻子、家產爭戰'],
    'C': ['根基若毀壞，義人還能做甚麼呢', '先坐下算計花費', '你的資財、物件、貨物',
          '將飄流的窮人接到你家中', '勝於守夜的，等候天亮'],
    'D': ['將事察清乃君王的榮耀', '朋友誠實的勸教也是如此', '家室、宗族、人名的數目',
          '爭戰有時，和好有時', '思量如何回答'],
}
ep = runpy.run_path(str(ROOT / 'scripts/import-ep11-act02.py'), run_name='ep11_act03_helpers')
read, write, rows, manifest_hashes, eq, every, either = (
    ep[k] for k in ('read', 'write', 'rows', 'manifest_hashes', 'eq', 'every', 'either')
)
ROLES = ep['roles']
ADDED_ROLES = {
    '受邀代表': 'EP11_CORONATION_GUEST',
    '商業代表': 'EP11_COMMERCIAL_GUEST',
    '商人': 'EP11_TOWER_MERCHANT',
}
ROLES.update(ADDED_ROLES)
ROLES.update({
    '艾琳達的私人附信': 'ALINDA', '塔瑪拉': 'TAMARA', '蘇菲': 'SOPHIE',
    '第三團代表': 'EP11_THIRD_ORDER_SURVIVOR', '第三團代表（畫外）': 'EP11_THIRD_ORDER_SURVIVOR',
    '領主（畫外）': 'EP11_TOWER_LORD', '王都守衛': 'PALACE_GUARD',
})


def flag(key, value):
    return eq('flags.' + key, value)


class Builder(ep['Builder']):
    def __init__(self, route, *, act='ACT03', archive=None):
        self.route, self.act = route, act
        self.archive = archive or ARCHIVES[route]
        self.directory = BASE.parent / act.lower() / route
        self.source = f'sources/ep11/{act.lower()}/{route}/01_FULL_SCRIPT_ZH.md'
        self.nodes, self.shots = [], []
        self.held = self.pending = None
        self.expected = {r['cg_id']: r for r in rows(self.directory / 'cg_manifest.csv')}
        supplied = {r['cg_id']: r for r in rows(self.directory / 'art-cg_manifest.csv')}
        self.missing = set(self.expected) - set(supplied)
        pending_path = self.directory / 'art-pending_cg.csv'
        pending = {r['cg_id'] for r in rows(pending_path)} if pending_path.exists() else set()
        self.cg_conditions = {cg: row.get('condition', '') for cg, row in supplied.items()}
        assert self.missing == pending and set(supplied) <= self.expected.keys(), route
        self.images = {}
        hashes = manifest_hashes(self.directory / 'art-MANIFEST.sha256') if route != 'star' else {}
        scene_hashes = manifest_hashes(self.directory / 'MANIFEST.sha256')
        scripts = ['scene_contract.json', '01_FULL_SCRIPT_ZH.md', 'cg_manifest.csv']
        if route == 'chariot':
            scripts.append('scenes.json')
        if route == 'tower' and act == 'ACT03':
            scripts.extend(f'routes/{branch}_SCRIPT_ZH.md' for branch in DESTINATIONS)
        for file in scripts:
            assert hashlib.sha256((self.directory / file).read_bytes()).hexdigest() == scene_hashes[file], file
        for cg, row in supplied.items():
            archive_path = row.get('relative_path') or row.get('proposed_relative_path') or row.get('asset_path') or row['output_relative_path']
            filename = Path(archive_path).name
            scene = row['scene_id']
            assert filename == cg + '.png' and cg.startswith(scene + '_CG') and scene == self.expected[cg]['scene_id']
            path = f'assets/cg/ep11/{act.lower()}/{route}/{filename}'
            data = (ROOT / path).read_bytes()
            assert hashlib.sha256(data).hexdigest() == (row.get('sha256') or hashes[archive_path]), filename
            assert data[:8] == b'\x89PNG\r\n\x1a\n' and data[16:24] == bytes.fromhex('0000078000000438'), filename
            self.images[cg] = path
        if route in WORLDLINES:
            self.gate = eq('politicalRoute', WORLDLINES[route])

    def start(self, suffix='', req=None):
        number = int(self.sc.rsplit('_SC', 1)[1])
        self.node = dict(
            id=self.sc + suffix, chapter='EP11', act=self.act, sceneNumber=number,
            title=self.title, pov='OLIVIA', cast=['OLIVIA'], kind='narrative',
            status='DRAFT', playback='READER', scoring='NONE', source=self.source,
            version='1.0.0', planNodeId='EP11_' + self.act,
            availableWhen=every(*self.gate.get('all', [self.gate]), *(self.req if req is None else req)),
            entryTarot=self.route.upper(), directoryVisibleWhenLocked=True,
            requirePositivePoliticalPoints=True, segments=[], choices=[],
            bgm=('BGM_MOTIF', 'BGM_LEDGER', 'BGM_MOTIF', 'BGM_SIGIL', 'BGM_DANCE', 'BGM_DANCE')[number - 1],
            presentation=dict(fit='contain', focusX=50, focusY=50, zoom=1, panX=0, fadeMs=700),
            knowledge=dict(knows=['本場談話與已發生的前情。'],
                           withheld=['下一幕與正式結局。']),
        )
        if self.held:
            self.node['cg'] = self.held

    def line(self, text, when=None, visual='SCENE', cg=None):
        text = text.strip()
        if text == '【FADE OUT】':
            self.emit(' ', visual='BLACK', kind='caption', w=when)
            return
        text = text.removeprefix('【旁白】').removeprefix('【外景轉場】')
        assert text and not text.startswith('【'), text
        match = re.fullmatch(r'([^：]+)：(「.*」)', text)
        if match:
            self.emit(match[2], match[1], when, visual=visual, cg=cg)
        else:
            assert not re.match(r'[^：]{1,12}：「', text), text
            self.emit(text, w=when, visual=visual, cg=cg)

    def beat(self, cg, lines, when=None, title=None):
        assert cg in self.expected and cg not in self.shots and cg.startswith(self.sc + '_CG')
        assert lines and not lines[0].startswith('【FADE OUT】'), cg
        self.shots.append(cg)
        artwork = cg if cg in self.images else None
        visual = 'SCENE' if artwork else 'BLANK'
        if when is None:
            self.held = artwork
        self.expected[cg]['label'] = title or self.expected[cg].get('title') or self.title
        for i, line in enumerate(lines):
            cue = artwork if i == 0 else None
            if line == ' ':
                self.emit(line, w=when, visual=visual, kind='caption', cg=cue)
            else:
                self.line(line, when, visual, cue)

    def asset_entries(self):
        assert set(self.shots) == self.expected.keys(), (self.route, self.expected.keys() - set(self.shots))
        return [
            dict(id=cg, type='cg', src=path, label=self.expected[cg]['label'],
                 status='APPROVED', source=self.archive)
            for cg, path in self.images.items()
        ]

    def end_act(self):
        self.close(None, kind='end', completion=dict(
            scope='ACT', title='第三幕完 · ' + ACT_TITLES[self.route], nextChapterId='EP11',
            policy='NO_SCORING', pendingLabel='第四幕 · 敬請期待',
        ))


def star():
    b = Builder('star')
    contract = read(b.directory / 'scene_contract.json')
    assert not contract['effects'] and not contract['choices']
    coordinated = eq('historicalFlags.STAR_MAGIC_SEATS_RESOLVED', True)
    unresolved = every({'not': coordinated}, either(*(
        eq('historicalFlags.STAR_EP10_FINLEY_RESOLUTION', x) for x in ['JOINT_FAILED', 'ROYAL_ONLY']
    )))
    for scene in contract['scenes']:
        b.begin(scene['scene_id'], scene['title'])
        for beat in scene['segments']:
            b.beat(beat['cg_id'], [line for line in beat['text'] if line != '【ACT03 END】'],
                   title=beat['title'])
            for block in beat['dialogue_blocks']:
                if block['type'] == 'optional':
                    cond = block['condition']
                    assert cond['operator'] == '>=' and not block['otherwise'], cond
                    when = dict(path='clear.' + cond['progress_role'], op='gte', value=cond['value'])
                    for line in block['text']:
                        b.line(line, when)
                    continue
                assert block['type'] == 'exclusive_variant', block['type']
                # Only use information already established in the campaign. The
                # supplied neutral lines bridge beats whose selector is pending.
                cases = [(None, block['fallback'])]
                if block['selector_scope'] == 'academy_cooperation_and_actual_information_access':
                    cases = [
                        (coordinated, block['cases']['coordinated']),
                        (unresolved, block['cases']['unresolved']),
                        ({'not': either(coordinated, unresolved)}, block['fallback']),
                    ]
                for when, lines in cases:
                    for line in lines:
                        b.line(line, when)
        if scene['next_scene_id']:
            b.close(scene['next_scene_id'])
        else:
            b.end_act()
    return b


def chariot():
    b = Builder('chariot')
    contract = read(b.directory / 'scene_contract.json')
    assert not contract['gameplay_writes'] and not contract['ending_resolver_called']
    choices = {c['id']: c for c in contract['choices']}
    scenes = read(b.directory / 'scenes.json')
    for i, scene in enumerate(scenes):
        b.begin(scene['id'], scene['title'])
        for beat in scene['beats']:
            if beat.get('type') == 'variant_slot':
                assert beat['selector'] == 'chariot_presentation_tier'
                for tone, variant in beat['variants'].items():
                    assert all(x['type'] == 'line' for x in variant['blocks'])
                    b.beat(variant['cg_id'], [x['text'] for x in variant['blocks']],
                           flag(PREVIEW_TONE, tone), variant['title'])
                continue
            b.beat(beat['cg_id'], [p['text'] for p in beat['blocks'] if p['type'] == 'line'],
                   title=beat['title'])
            for block in beat['blocks']:
                if block['type'] == 'choice':
                    c = choices.pop(block['id'])
                    assert c['owner'] == 'Olivia' and c['type'] == 'flavor' and not c['effects']
                    assert c['cg_id'] == beat['cg_id'] and c['scene_id'] == b.sc
                    b.menu(c['id'], [
                        dict(id=o['id'], label=o['text'],
                             response=[f'奧莉維亞：「{o["text"]}」', o['response']]) for o in c['options']
                    ], echo=False)
                else:
                    assert block['type'] == 'line'
            if beat['cg_id'].endswith('_CG12'):
                b.finish(next=b.sc + '_CROWNED', completionFlags={'CORONATION': 'FORMAL'})
                b.start('_CROWNED')
        if i + 1 < len(scenes):
            b.close(scenes[i + 1]['id'])
        else:
            b.line('【FADE OUT】')
            b.end_act()
    assert not choices
    return b


def tower():
    b = Builder('tower')
    contract = read(b.directory / 'scene_contract.json')
    parsed = {}
    for branch in DESTINATIONS:
        source = (b.directory / f'routes/{branch}_SCRIPT_ZH.md').read_text(encoding='utf-8-sig')
        for block in re.split(r'^## (?=EP11_)', source, flags=re.M)[1:]:
            header, *rest = block.splitlines()
            sid, title = header.split('｜', 1)
            parsed[sid] = (title, rest)
    conditions = {
        'always': None, 'origin=Sacred': eq('politicalRoute', 'SACRED'),
        'origin=World': eq('politicalRoute', 'WORLD'),
        **{'plan=' + plan: flag(PLAN, plan) for plan in PLANS},
    }
    known_origin = either(conditions['origin=Sacred'], conditions['origin=World'])
    for scene in contract['scenes']:
        sid = scene['scene_id']
        branch, n = scene['route'][-1], int(sid[-2:])
        requirements = [flag('TOWER_SUBROUTE', DESTINATIONS[branch]), known_origin]
        if branch == 'B':
            requirements.append(flag('EP11_TOWER_B_SHALIA_DEATH_CONFIRMED', True))
        if branch == 'A' and n >= 3:
            requirements.append(either(*(flag(PLAN, x) for x in PLANS)))
        b.gate = every(*requirements)
        title, lines = parsed[sid]
        assert title == scene['title_zh']
        b.begin(sid, title)
        # SC03 is a short passage within the act, not a chapter-level interlude.
        beats = re.split(r'^【(EP11_[A-Z0-9_]+)】\s*$', '\n'.join(lines), flags=re.M)
        assert beats[1::2] == scene['cg_ids'], sid
        for cg, raw, shot in zip(beats[1::2], beats[2::2], scene['segments'], strict=True):
            lines = [line.strip() for line in raw.splitlines() if line.strip()
                     and not line.startswith(('【條件：', '【差分結束】', '**幕內結果：'))]
            assert cg == shot['cg_id']
            when = conditions[shot['condition']]
            if branch == 'A' and n == 3:
                # Each version of this short passage has its own guarded node
                # so a valid entry always has a visible first line.
                suffix = '' if shot['condition'] == 'plan=STRATEGIC_MAGIC' else '_COALITION'
                b.held = None
                b.start(suffix, [*b.req, when])
                b.beat(cg, [tower_line(line) for line in lines])
                b.close(scene['next_scene_id'])
                continue
            if not shot['contains_choice']:
                b.beat(cg, [tower_line(line) for line in lines], when)
                continue
            assert when is None and re.match(r'EP11_TOWER_A_ACT03_SC02_CG03', cg)
            choice_idx = lines.index('【CHOICE A_PLAN】')
            end_idx = lines.index('【END CHOICE】')
            b.beat(cg, [tower_line(line) for line in lines[:choice_idx]])
            options = []
            for i, (line, item) in enumerate(zip(lines[choice_idx+1:end_idx], scene['choices'], strict=True)):
                label, tail = line.removeprefix('- ').split(' → ', 1)
                value, reply = tail.split('；', 1)
                assert label == item['label_zh'] and value == item['value'] and value in PLANS
                options.append(dict(id='AB'[i], label=label,
                                    effects=[dict(type='flag', key=PLAN, value=value)],
                                    response=[tower_line(reply)]))
            b.menu('PLAN', options, effective=True, echo=False)
            for line in lines[end_idx+1:]:
                b.line(tower_line(line))
        if branch == 'A' and n == 3:
            continue
        if branch == 'A' and n == 2:
            b.close(scene['next_scene_id'], conditionalNext=dict(
                when=flag(PLAN, 'RESTORATION_COALITION'), next=scene['next_scene_id'] + '_COALITION',
            ))
        elif scene['next_scene_id']:
            b.close(scene['next_scene_id'])
        else:
            b.end_act()
    return b


def tower_line(line):
    role, text = line.split('：', 1)
    assert text and (role == '旁白' or role in ROLES), line
    return text if role == '旁白' else role + '：「' + text + '」'


def main():
    builds = [star(), chariot(), tower()]
    nodes = [s for b in builds for s in b.nodes]
    assets = [a for b in builds for a in b.asset_entries()]
    ids = {n['id'] for n in nodes}
    assert len(ids) == len(nodes) and len({a['id'] for a in assets}) == len(assets)
    names_path = CONTENT / 'characters/index.json'
    names = read(names_path) | {key: label for label, key in ADDED_ROLES.items()}
    assert not {who for n in nodes for who in n['cast'] if who not in names}
    verse_path = ROOT / 'packages/narrative-core/scene-scriptures.json'
    verses = read(verse_path)
    sections = verses['sections']
    refs = {v['text']: v for group in sections.values() for v in group.values()}
    for s in nodes:
        parts = s['id'].split('_')
        group = parts[2] if parts[1] == 'TOWER' else parts[1].lower()
        n = s['sceneNumber']
        sections.setdefault(f'EP11_ACT03_SC{n:02}', {})[s['title']] = refs[VERSES[group][n-1]]

    chapter_path = CONTENT / 'episodes/ep11/chapter.json'
    chapter = read(chapter_path)
    earlier = [s for s in chapter['scenes'] if s['act'] != 'ACT03']
    links = set()
    for s in earlier:
        if s['act'] != 'ACT02' or not s.get('completion'):
            continue
        target = s['id'].split('_ACT02_', 1)[0] + '_ACT03_SC01'
        assert target in ids, target
        route = s['id'].split('_')[1].lower()
        s['completion'].update(nextSceneId=target, nextLabel=f'第三幕〈{ACT_TITLES[route]}〉',
                               continueLabel='進入第三幕')
        s['completion'].pop('pendingLabel', None)
        links.add(target)
    assert len(links) == 6
    chapter.update(version='1.2.0', source='第十一章三條路線第一至第三幕，含高塔線四個分支。',
                   scenes=earlier + nodes)
    manifest_path = CONTENT / 'manifests/story.json'
    manifest = read(manifest_path)
    manifest['version'] = VERSION
    manifest['flags'].update({
        PLAN: dict(initial='UNSET', description='第十一章高塔奧特丹分支的方案選擇。'),
        PREVIEW_TONE: dict(initial='UNSET', description='自由閱讀專用的戰車加冕演出試閱類型。'),
    })
    asset_path = CONTENT / 'manifests/assets.json'
    previous_assets = [a for a in read(asset_path) if not re.match(
        r'EP11_(?:STAR|CHARIOT|TOWER_[ABCD])_ACT03_', a['id'])]
    title_path = ROOT / 'packages/narrative-core/act-title-allusions.json'
    titles = read(title_path)
    titles.update({f'EP11_ACT03_{WORLDLINES.get(route, route.upper())}': title
                   for route, title in ACT_TITLES.items()})
    for path, data in [(chapter_path, chapter), (manifest_path, manifest), (asset_path, previous_assets + assets),
                       (names_path, names), (verse_path, verses), (title_path, titles)]:
        write(path, data)
    for b in builds:
        print(b.route, len(b.nodes), 'nodes', len(b.images), 'CGs', len(b.missing), 'blank slots')


if __name__ == '__main__':
    main()

