"""Compile both editions of East Alarm from the supplied scripts and CG maps."""
import importlib.util
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location('ep09_act05', ROOT / 'scripts/import-ep09-act05.py')
act05 = importlib.util.module_from_spec(spec)
spec.loader.exec_module(act05)
base, core = act05.base, act05.core

CHAPTER = 'EP_INTERLUDE_EAST_ALARM'
TITLE = '幕間〈東線告急〉'
ENTRY = f'{CHAPTER}_ACT01_SC01'
RESCUE = CHAPTER + '_EAST_RESCUE'
ZERO = dict(path='clear.shalia', op='eq', value=0)
POSITIVE = dict(path='clear.shalia', op='gte', value=1)
DISPATCH = core.eq(RESCUE, 'DISPATCHED')
DEFENSE = {'any': [core.eq(RESCUE, 'HELD'), core.eq(RESCUE, 'NO_OFFER')]}
ORDINALS = '〇一二三四五'
NEW_ROLES = {
    '軍務官': ('EAST_MILITARY_OFFICER', '軍務官'),
    '領主代表甲': ('EAST_LORD_DELEGATE_A', '領主代表甲'),
    '領主代表乙': ('EAST_LORD_DELEGATE_B', '領主代表乙'),
    '聯絡官甲': ('EAST_LIAISON_A', '聯絡官甲'),
    '聯絡官乙': ('EAST_LIAISON_B', '聯絡官乙'),
}
TITLES = {
    'SACRED': ['The Post', 'The Mission', 'A Bridge Too Far', 'Darkest Hour', 'The Remains of the Day'],
    'WORLD': ['The Gathering Storm', 'The Magnificent Seven', 'The Dirty Dozen', "The King's Choice", 'The Longest Day'],
}
REWRITES = {
    '塔馬拉': '塔瑪拉',
    '封泥還完整，正是 EP09 ACT05 最後一封信。': '那封等著她親自拆閱的信，封泥仍然完整。',
    '從 ACT05 結尾的東線地圖延續，鏡頭不切往東線戰場。': '',
    '鏡頭不暗示結果。王室只啟動志願軍集結，尚未決定任何人能活著回來。': '',
    '外景先顯示艾拉・葛拉維茨': '艾拉・葛拉維茨',
    '工程資源興建的魔法浮空議事廳。圓形議場': '工程資源興建了這座魔法浮空議事廳。圓形議場',
    '，並不表示所有領主本人都瞬間出現在王都': '',
    '鏡頭回到魔法浮空議事廳外，王都軍港': '浮空議事廳外，王都軍港',
    '鏡頭不把缺乏磨合等同全軍無能。': '',
    '畫面顯示她有認真編組，無論 CLEAR 高低都不會被寫成擺爛。': '',
    '這是對一支已由領主們自願集結的志願遠征軍進行指揮確認，不是「是否支援」二選一。': '',
    '鏡頭停在桌上雙份文書：': '桌上攤著兩份文書：',
    '出征不應只有華麗軍旗，還要看見這些人的真實重量。': '',
    '畫面中有壯觀隊列，也有前一刻仍停留在碼頭的家屬，後者沒有突然因為軍樂而消失。鏡頭先讓玩家看見莎莉雅的旗幟，再慢慢把它縮成東方天空的一個點。':
        '家屬仍在碼頭眺望。莎莉雅的旗幟越來越遠，成了東方天空的一個點。',
    '鏡頭最後停在空下來的軍港停機位，以及地上尚未完全消散的浮空法陣光芒。':
        '軍港的泊位空了，地上的浮空法陣還泛著微光。',
    '沒有救援請求、沒有出兵提議，也沒有任何玩家選項。': '',
    '沒有人把第三團說成『已派往東線』，也沒有人宣布艾維斯戰死。': '',
    '……原來打贏一場仗也不會自動回血。': '……原來打贏一場仗，也不能讓人馬立刻恢復。',
    '戰爭並不提供您熟悉的那種結算獎勵。': '是啊。傷兵要養，缺的人手也得慢慢補回來。',
}
FLAGS = {
    RESCUE: dict(initial='UNSET', description='神聖線幕間的第三騎士團增援決定。'),
}
ASSETS = []


def edit_text(text):
    for original, replacement in REWRITES.items():
        text = text.replace(original, replacement)
    return act05.edit_text(text).strip()


class Interlude(act05.Act):
    def __init__(self, route):
        self.chapter = CHAPTER
        self.route = route
        self.folder = 'east-alarm'
        self.relative = f'sources/east-alarm/{route.lower()}'
        self.root = ROOT / 'content' / self.relative
        self.audit = core.read(self.root / 'asset-audit.json')
        self.choices, self.parts, self.names = {}, {}, {}
        self.images, self.image_scenes, self.used, self.written = {}, {}, set(), set()
        for image in self.audit['images']:
            assert core.sha((ROOT / image['path']).read_bytes()) == image['sha256']
            key = image['key']
            self.images[key] = image['id']
            act, scene = image['scene'].split('_')
            if route == 'SACRED':
                scene = f'SC{(int(scene[2:]) - 1) % 2 + 1:02}'
            self.image_scenes[key] = f'{act}_{scene}'
            ASSETS.append(dict(id=image['id'], type='cg', src=image['path'],
                               label=image['label'], status='APPROVED', source=self.audit['archive']))

    def read_script(self, path):
        raw = (self.root / path).read_bytes()
        assert core.sha(raw) == self.audit['sourceChecksums'][path], path
        return enumerate(raw.decode('utf-8-sig').splitlines(), 1)

    def target(self, section, suffix=''):
        act, scene = section.split('_')
        return f'{CHAPTER}_{act}_{scene}_{self.route[0]}{suffix}'

    def start_at(self, section, suffix='', image=None, gate=None):
        self.code = section
        self.act, scene = section.split('_')
        route = base.route_is(self.route)
        self.gating = gate
        base.Reader.start(self, int(scene[-2:]), suffix, image,
                          available=core.both(route, gate) if gate else route, title=self.names[section])
        del self.node['planNodeId']
        self.node['version'] = '1.1.0' if self.route == 'SACRED' else '1.2.0'

    def render_rows(self, rows, when=None):
        for line, row in rows:
            self.prose(row, line, when)

    def prose(self, row, line, when=None):
        if shot := re.match(r'^(?:【CG|\[CG-I-)(\d{2}[ABC]?)｜', row):
            key = shot[1]
            assert self.image_scenes[key] == self.code and key not in self.used, (self.code, key)
            self.used.add(key)
            self.cue(key, line, when)
            return
        if row.startswith('【黑畫面】'):
            self.emit(' ', line, when, kind='caption', visual='BLACK')
            return
        row = re.sub(r'^【(?:演出|小標轉場)】', '', row)
        if not row or row.startswith(('#', '>', '---', '【', '→', '**→', '**【',
                                      '**時點', '**ACT', '**場景', '**敘事功能',
                                      '**CG', '**章節', '**固定', '**重要', '- **寫入')):
            return
        row = edit_text(re.sub(r'^-\s+', '', row))
        if row.startswith('**旁白：**'):
            self.emit(row.removeprefix('**旁白：**').strip('「」'), line, when)
        elif row:
            self.speech(row, line, when)

    def flavor(self, ident, line, choices):
        assert ident not in self.written, ident
        self.written.add(ident)
        section, gate = self.code, self.gating
        suffix = '_' + ident.replace('-', '_')
        options = [self.option(letter, edit_text(label), self.target(section, f'{suffix}_{letter}'))
                   for letter, label, _ in choices['options']]
        self.question(edit_text(choices['prompt']), line, options, flavor=True)
        image = self.held
        for letter, label, reply in choices['options']:
            self.start_at(section, f'{suffix}_{letter}', image, gate)
            self.emit(edit_text(label), line, role='奧莉薇雅')
            for row in reply.replace('\\n', '\n').splitlines():
                self.prose(row, line)
            self.finish(next=self.target(section, f'{suffix}_COMMON'))
        self.start_at(section, f'{suffix}_COMMON', image, gate)

    def finish_section(self, suffix='', flags=None):
        act, sc = (int(self.act[-2:]), int(self.code[-2:]))
        if flags:
            self.node['completionFlags'] = flags
        if sc == 1:
            self.finish(next=self.target(f'{self.act}_SC02', suffix))
        elif act < 5:
            following = ORDINALS[act + 1]
            self.finish(kind='end', completion=dict(
                title=f'第{ORDINALS[act]}幕完 · {TITLES[self.route][act - 1]}',
                scope='ACT', policy='NO_SCORING', nextChapterId=CHAPTER,
                nextSceneId=self.target(f'ACT{act + 1:02}_SC01', suffix),
                nextLabel=f'第{following}幕〈{TITLES[self.route][act]}〉',
                continueLabel=f'進入第{following}幕'))
        else:
            self.finish(kind='end', completion=dict(
                title='幕間完 · 東線告急', scope='CHAPTER', policy='NO_SCORING',
                nextChapterId='EP10', pendingLabel='第十章〈王權的讓位〉 · 敬請期待'))

    def world(self):
        data = core.read(self.root / '05_SYSTEM/SCENE_AND_FLAG_MANIFEST.json')
        self.choices = {item['id']: dict(
            scene=item['scene_key'], prompt=item['prompt'],
            options=[(option['key'], option['text'], option['reply']) for option in item['options']])
            for item in core.read(self.root / '02_CHOICES/CHOICES.json')['choices']}
        fixed = {}
        for flag, section in data['fixed_events_at'].items():
            key = f'{CHAPTER}_{flag}'
            FLAGS[key] = dict(initial=False, description='世界線幕間中固定發生的動員事件。')
            fixed.setdefault(section, {})[key] = True
        commander = f'{CHAPTER}_WORLD_EXPEDITION_COMMANDER'
        FLAGS[commander] = dict(initial='UNSET', description='世界線志願遠征軍的總指揮。')
        fixed['ACT03_SC02'][commander] = 'SHALIA'
        for act in data['acts']:
            for scene in act['scenes']:
                section = scene['scene_key']
                self.names[section] = scene['title']
                self.source = f"{self.relative}/{scene['script_path']}"
                self.start_at(section)
                when, inside_choice, scene_choices = None, False, []
                for line, raw in self.read_script(scene['script_path']):
                    row = raw.strip()
                    if match := re.match(r'^【玩家無影響選項 (N\d{2})｜', row):
                        assert not inside_choice and self.choices[match[1]]['scene'] == section
                        inside_choice = True
                        self.flavor(match[1], line, self.choices[match[1]])
                        scene_choices.append(match[1])
                    elif row.startswith('【三選一後合流'):
                        assert inside_choice
                        inside_choice = False
                    elif not inside_choice:
                        if row.startswith('**若 '):
                            assert section == 'ACT03_SC02'
                            when = POSITIVE if '>= 1' in row else ZERO
                        elif row.startswith('**隱藏差分'):
                            when = None
                        else:
                            self.prose(row, line, when)
                assert not inside_choice and scene_choices == scene['choice_ids'], section
                self.finish_section(flags=fixed.get(section))

    def sacred_rows(self, rows, when=None):
        skipping = False
        for line, row in rows:
            if match := re.match(r'^### 【無影響選項 (F\d{2}(?:-[ST])?)｜', row):
                ident = match[1]
                assert not skipping and self.choices[ident]['scene'] == self.code
                self.flavor(ident, line, self.choices[ident])
                skipping = True
            elif row.startswith('**→ 合流'):
                assert skipping
                skipping = False
            elif not skipping:
                self.prose(row, line, when)
        assert not skipping, self.code

    def sacred_decision(self, section, positive, zero, choices):
        before, after = partition(positive, '### 【唯一有效主線選項 R01')
        line = after[0][0]
        self.start_at(section, gate=POSITIVE)
        self.render_rows(before)
        decisions = choices['branch_rule']['if_SHALIA_CLEAR_gte_1']['choices']
        self.question('第三團此刻該怎麼做？', line, [
            self.option(item['code'], edit_text(item['text_zh']), self.target(section, '_R01_' + item['code']),
                        [core.flag(RESCUE, item['set_EAST_RESCUE'])])
            for item in decisions])
        image = self.held
        _, a = partition(after, '**A｜')
        a, b = partition(a[1:], '**B｜')
        for item, rows, suffix in zip(decisions, (a, b[1:]), ('', '_DEFENSE'), strict=True):
            self.start_at(section, '_R01_' + item['code'], image, core.eq(RESCUE, item['set_EAST_RESCUE']))
            self.render_rows(rows)
            self.finish_section(suffix)
        self.start_at(section, '_NO_OFFER', gate=ZERO)
        self.render_rows(zero)
        self.finish_section('_DEFENSE', {RESCUE: 'NO_OFFER'})

    def sacred(self):
        script = self.audit['script']
        self.source = f'{self.relative}/{script}'
        for line, raw in self.read_script(script):
            if raw.startswith('## 幕間結束'):
                break
            if match := re.match(r'^## SC(\d{2})〈([^〉]+)〉', raw):
                number = int(match[1]) - 1
                section = f'ACT{number // 2 + 1:02}_SC{number % 2 + 1:02}'
                self.names[section] = match[2]
                self.parts[section] = []
            elif self.parts:
                self.parts[section].append((line, raw.strip()))
        assert len(self.parts) == 10
        data = core.read(self.root / '04_Codex/CHOICES_AND_FLAGS.json')
        for item in data['dialogue_only_choices']:
            scene = re.search(r'ACT(\d{2})_SC(\d{2})', item['scene_id'])
            section = f'ACT{scene[1]}_SC{(int(scene[2])-1) % 2 + 1:02}'
            ident = item['choice_id'] + ('-' + item['branch'] if item['branch'] != 'ALL' else '')
            self.choices[ident] = dict(
                scene=section, prompt=item['topic'],
                options=[(option['code'], option['text_zh'], option['response_zh']) for option in item['options']])
        for section, rows in self.parts.items():
            if section.startswith('ACT05'):
                _, primary = partition(rows, '### 條件一')
                primary, secondary = partition(primary[1:], '### 條件二')
                for branch, condition, lines in [('', DISPATCH, primary), ('_DEFENSE', DEFENSE, secondary[1:])]:
                    self.start_at(section, branch, gate=condition)
                    self.sacred_rows(lines)
                    self.finish_section(branch)
            elif section.startswith('ACT04'):
                before, positive = partition(rows, '**若 ' + chr(96) + 'SHALIA_CLEAR>=1')
                positive, zero = partition(positive[1:], '**若 ' + chr(96) + 'SHALIA_CLEAR==0')
                if section.endswith('SC01'):
                    self.start_at(section)
                    self.sacred_rows(before)
                    self.emit('莎莉雅低頭看著地圖。', positive[0][0])
                    self.sacred_rows(positive, POSITIVE)
                    self.sacred_rows(zero[1:], ZERO)
                    self.finish(next=self.target('ACT04_SC02'), conditionalNext=dict(
                        when=ZERO, next=self.target('ACT04_SC02', '_NO_OFFER')))
                else:
                    self.sacred_decision(section, positive, zero[1:], data)
            else:
                self.start_at(section)
                self.sacred_rows(rows)
                self.finish_section()


def partition(rows, prefix):
    index = next(i for i, (_, row) in enumerate(rows) if row.startswith(prefix))
    return rows[:index], rows[index:]


def main():
    core.scenes.clear()
    ASSETS.clear()
    core.ROLES.update(NEW_ROLES)
    act05.ROLE = re.compile(r'(' + '|'.join(map(re.escape, sorted(core.ROLES, key=len, reverse=True)))
                            + r')(（[^）]+）)?')
    act05.SPEECH_REWRITES.update(REWRITES)
    for route in ('SACRED', 'WORLD'):
        act = Interlude(route)
        (act.sacred if route == 'SACRED' else act.world)()
        assert act.used == set(act.images), (route, set(act.images) - act.used)
        assert act.written == act.choices.keys(), (route, act.choices.keys() - act.written)
    path = ROOT / 'content/episodes/east-alarm/chapter.json'
    path.parent.mkdir(parents=True, exist_ok=True)
    core.write(path, dict(schemaVersion=1, id=CHAPTER, status='DRAFT', version='1.2.0',
                          source='神聖線 v1.1 與世界線 v1.2 完整劇本及原圖。', scenes=core.scenes))
    path = ROOT / 'content/episodes/ep09/chapter.json'
    ep09 = core.read(path)
    incoming = []
    for scene in ep09['scenes']:
        if scene['act'] == 'ACT05' and (completion := scene.get('completion')):
            route = scene['id'].split('_')[3]
            assert route in ('S', 'W')
            incoming.append(route)
            completion.pop('pendingLabel', None)
            completion.update(nextChapterId=CHAPTER, nextSceneId=f'{ENTRY}_{route}',
                              nextLabel=TITLE, continueLabel='進入幕間')
    assert sorted(incoming) == ['S', 'W']
    core.write(path, ep09)

    path = ROOT / 'content/manifests/story.json'
    manifest = core.read(path)
    manifest['version'] = '0.30.0-east-alarm'
    chapters = [chapter for chapter in manifest['chapters'] if chapter['id'] != CHAPTER]
    chapters.insert(next(i for i, chapter in enumerate(chapters) if chapter['id'] == 'EP10'), dict(
        id=CHAPTER, title=TITLE, status='DRAFT_AVAILABLE', interludeAfter='EP09',
        file='episodes/east-alarm/chapter.json', entry=ENTRY + '_S'))
    manifest['chapters'] = chapters
    manifest['flags'].update(FLAGS)
    core.write(path, manifest)
    path = ROOT / 'content/manifests/assets.json'
    core.write(path, [item for item in core.read(path) if not item['id'].startswith('EAST-ALARM-')] + ASSETS)
    path = ROOT / 'content/characters/index.json'
    names = core.read(path)
    for key, value in NEW_ROLES.values():
        names.setdefault(key, value)
    core.write(path, names)
    path = ROOT / 'packages/narrative-core/act-titles.json'
    titles = core.read(path)
    for route, names in TITLES.items():
        for number, name in enumerate(names, 1):
            key = f'{CHAPTER}_ACT{number:02}'
            titles[f'{key}_{route}'] = name
            if route == 'WORLD':
                titles[key] = name
    core.write(path, titles)
    print(len(core.scenes), 'nodes', sum(len(s['segments']) for s in core.scenes), 'segments',
          sum(len(s['choices']) for s in core.scenes), 'options', len(ASSETS), 'CGs')


if __name__ == '__main__':
    main()
    if (ROOT / 'content/sources/ep10/act01/chariot/asset-audit.json').exists():
        import runpy
        runpy.run_path(str(ROOT / 'scripts/import-ep10-chariot-act01.py'), run_name='__main__')
