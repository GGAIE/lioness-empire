"""Compile the two EP09 ACT02 scripts and the supplied, source-pinned CGs."""
import importlib.util
import re
import runpy
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location('ep07_import', ROOT / 'scripts/import-ep07.py')
base = importlib.util.module_from_spec(spec)
spec.loader.exec_module(base)
core = base.core
TITLES = {'SACRED': '正義的反攻', 'WORLD': '落星守望'}
VERSION = '0.26.0-ep09-act02'
ASSETS = []
FLAGS = {}
core.ROLES.update({
    '阿維達': ('AVIDA', '阿維達'),
    '赫碧': ('HEBE', '赫碧'),
    '赫碧旁白': ('HEBE', '赫碧'),
    '賽莉卡': ('SELICA_SOLAMONT', '賽莉卡'),
    '莉姆斯': ('RIMUS', '莉姆斯'),
    '羅蘭': ('ROLAND_KACZYNSKI', '羅蘭・卡辛斯基'),
    '卡辛斯基': ('ROLAND_KACZYNSKI', '羅蘭・卡辛斯基'),
})
SPEECH = re.compile(
    r'(?P<speaker>' + '|'.join(sorted(map(re.escape, core.ROLES), key=len, reverse=True))
    + r')(?P<thought>心想)?：「(?P<text>[^」]*)」'
)
SCENE = re.compile(r'^## SC(\d\d)(?:｜(.+)|〈([^〉]+)〉)$')
CG = re.compile(r'【CG 劇情承載區段開始｜CG-0202-(\d\d)｜SC(\d\d)】')
CHOICE_ROW = re.compile(r'- \*\*([ABC])「([^」]+)」\*\* (.+)')
# The first matching authored paragraph carries each shot. Keeping the cues on
# existing paragraphs preserves scene IDs and saved paragraph indices.
WORLD_SHOTS = {
    1: (
        ('01', '沾著泥的家族戒指', '父親的戒指'),
        ('02', '侍從官冷冷催促', '簽下投降書'),
        ('03', '高聳廳堂', '受降廳'),
        ('04', '火焰搖晃', '無聲的命令'),
        ('05', '只剩燭火', '落地的衣帶'),
        ('06', '翌日清晨。', '翌日清晨'),
    ),
    2: (
        ('07', '赫碧家族莊園的客房', '赫碧家族莊園外景'),
        ('08', '賽莉卡披著灰藍色旅行披風', '客房裡的賽莉卡'),
        ('09', '**奧莉維亞：**「抱歉', '奧莉維亞來訪'),
        ('10', '賽莉卡愣了一下', '免禮'),
        ('11', '奧莉維亞坐到她身旁', '坐在她身旁'),
        ('12', '奧莉維亞握住她的手', '報仇的承諾'),
        ('13', '賽莉卡休息後', '走廊上的芬利'),
        ('14', '**芬利：**「……您真是個骯髒的政治家。', '走廊上的交鋒'),
    ),
    3: (
        ('15', '密封信函穿過', '夜間密函'),
        ('16', '宴席上的座位', '空出的席位'),
        ('17', '幾名舊領主代表在夜色裡', '祕密協商'),
        ('18', '芬利在王都的地圖桌上', '補給線的斷點'),
        ('19', '對面的一派領主代表卸下佩劍', '莎莉雅接受投降'),
        ('20', '一面白旗在風裡張開', '第一面白旗'),
    ),
    4: (
        ('21', '第三團接收繳械部隊', '第三團與第六團行動'),
        ('22', '第六團奔襲石橋與渡口', '控制石橋與道路'),
        ('23', '另一頭，莎莉雅站在受降桌前', '戰場上的受降名冊'),
        ('24', '一條條紅線斷開', '羅蘭的戰線收縮'),
        ('25', '最後只剩一個被圈起來的名字', '遠方的落星守望'),
    ),
    5: (
        ('26', '落星守望的高處能看見', '牆垛前的羅蘭'),
        ('27', '艾琳達走入中庭', '艾琳達進入中庭'),
        ('28', '**羅蘭：**「艾琳達・瓦肯，和我決鬥。', '羅蘭約戰'),
        ('29', '兩人的劍鋒在火光邊緣相撞', '決鬥交鋒'),
        ('30', '幾次交手後', '決鬥的轉折'),
        ('31', '羅蘭倒下', '羅蘭敗亡'),
        ('32', '戰報很快送回王都', '王都戰報'),
    ),
}
SACRED_EXTRA_CUES = {
    '她停住，喉頭': '28',
    '廳內沒有人插嘴': '09',
    '軍旗升起': '29',
}
WORLD_CHOICE_PROMPTS = (
    '回報送到東北塔時，奧莉維亞最先想到什麼？',
    '奧莉維亞要怎麼安慰賽莉卡？',
    '奧莉維亞還想向赫碧確認什麼？',
    '奧莉維亞如何看待戰局的變化？',
    '奧莉維亞讀完戰報後，會先說什麼？',
)
# The World script supplies the questions and the outcome of the meeting,
# with the three short follow-up replies left to implementation.
WORLD_HEBE_REPLIES = (
    '舊領主先鬆動。他們開始另找出路，替羅蘭擔保的商道保人也陸續退回借據。',
    '第三團可以接收繳械的人，也有能力守住撤離的道路。莎莉亞給了他們一個可以相信的停戰條件。',
    '白旗已經送出去了。就算他現在肯退讓，那些領主也不會再把家人和領民交給他。',
)


class Act(base.Reader):
    def __init__(self, route):
        self.route = route
        self.act = 'ACT02'
        self.chapter = 'EP09'
        self.folder = 'act02'
        self.choice_count = 0
        self.used = set()
        relative = f'sources/ep09/act02/{route.lower()}'
        folder = ROOT / 'content' / relative
        self.audit = core.read(folder / 'asset-audit.json')
        self.source = f"{relative}/{self.audit['script']}"
        raw = (ROOT / 'content' / self.source).read_bytes()
        assert core.sha(raw) == self.audit['scriptSha256'], self.source
        self.rows = [''] + raw.decode('utf-8-sig').splitlines()
        self.titles = {}
        self.headings = []
        for line, row in enumerate(self.rows):
            if match := SCENE.fullmatch(row):
                self.titles[int(match[1])] = match[2] or match[3]
                self.headings.append(line)
        self.images = {}
        self.sacred_options = []
        if route == 'SACRED':
            self.sacred_options = core.read(folder / '04_Codex/CHOICES_AND_FLAGS.json')['choices']
            manifest = core.read(folder / '03_CG_Prompts/CG_MANIFEST.json')
            art = manifest['shots']
            assert len(art) == 30
            labels = {item['id'][-2:]: item['title_zh'] for item in art}
        else:
            labels = {key: label for shots in WORLD_SHOTS.values() for key, _, label in shots}
            placements = {key: f'SC{section:02}' for section, shots in WORLD_SHOTS.items()
                          for key, _, _ in shots}
            prompts = (folder / '02_CG/PROMPTS_EN.md').read_text(encoding='utf-8-sig')
            assert dict(re.findall(r'^## CG(\d{2}) \| (SC\d{2}) \| ', prompts, re.M)) == placements
            assert {item['key']: item['scene'] for item in self.audit['images']} == placements
        for item in self.audit['images']:
            assert core.sha((ROOT / item['path']).read_bytes()) == item['sha256'], item['path']
            key = item['key']
            self.images[key] = item['id']
            ASSETS.append(dict(
                id=item['id'], type='cg', src=item['path'], label=labels[key], status='APPROVED',
                source=self.audit['archive'],
            ))

    def start(self, section, suffix='', image=None):
        super().start(section, suffix, image)
        self.node.update(planNodeId='EP09_ACT02', version=self.audit['version'])

    def cue(self, key, line):
        self.used.add(key)
        super().cue(key, line)

    def record(self, *flags):
        for flag in flags:
            FLAGS.setdefault(flag, dict(initial=False, description=f'第九章第二幕：{TITLES[self.route]}的固定事件。'))
            self.node.setdefault('completionFlags', {})[flag] = True

    def prose(self, row, line):
        row = row.strip().replace('**', '')
        cursor = 0
        for match in SPEECH.finditer(row):
            if prefix := row[cursor:match.start()].strip():
                self.emit(prefix, line)
            self.emit('「' + match['text'] + '」', line, role=match['speaker'],
                      suffix='（心聲）' if match['thought'] else None)
            cursor = match.end()
        if text := row[cursor:].strip():
            self.emit(text, line)

    def flavor(self, code, prompt, options, line):
        section = self.section
        common = self.id(section, f'_{code}_COMMON')
        self.question(prompt, line, [
            self.option(key, label, self.id(section, f'_{code}_{key}'))
            for key, label, _ in options
        ], flavor=True)
        self.choice_count += 1
        image = self.held
        for key, _, replies in options:
            self.start(section, f'_{code}_{key}', image)
            for reply in replies:
                self.prose(reply, line)
            self.finish(next=common)
        self.start(section, f'_{code}_COMMON', image)

    def sacred_prose(self, row, line):
        if marker := CG.search(row):
            assert int(marker[2]) == self.section, (line, row)
            if marker[1] == '17':
                return  # The same CG begins at the immediately preceding authored cut.
            self.prose(row[:marker.start()], line)
            self.cue(marker[1], line)
            return
        if row.startswith(('**場所**', '**人物**', '**氣氛**', '【AI Studio', '【選項收束', '>', '---',
                           '這一場可用較多旁白')):
            return
        if row.startswith('【演出｜CUT'):
            cut, row = row.split('】', 1)
            if cut.endswith('01'):
                self.cue('17', line)
            elif cut.endswith('06'):
                return
            row = row.replace('鏡頭迅速略過一具倒下的旗桿與無人再領取的補給。', '一具倒下的旗桿旁，補給已無人再領取。')
        if row.startswith('卡辛斯基第一次發現，自己居然必須向部下確認：'):
            narration, quote = row.split('：', 1)
            self.prose(narration + '。', line)
            self.prose('卡辛斯基：' + quote, line)
            return
        for needle, key in SACRED_EXTRA_CUES.items():
            if row.startswith(needle):
                self.cue(key, line)
                break
        self.prose(row, line)

    def sacred_scene(self, start, stop):
        line = start
        while line < stop:
            row = self.rows[line].strip()
            if row.startswith('### CHOICE '):
                head, prompt = row.split('｜', 1)
                code = head.rsplit(' ', 1)[-1].replace('-', '_')
                options = []
                for offset in range(1, 4):
                    match = CHOICE_ROW.fullmatch(self.rows[line + offset].strip())
                    assert match, self.rows[line + offset]
                    key, text, reply = match.groups()
                    options.append((key, f'「{text}」', (f'奧莉薇雅：「{text}」', reply)))
                expected = self.sacred_options[self.choice_count]['options']
                assert [dict(key=key, label=label[1:-1], effects={}) for key, label, _ in options] == expected
                self.flavor(code, prompt.split('（', 1)[0], options, line)
                line += 4
                continue
            self.sacred_prose(row, line)
            line += 1
        if self.section == 6:
            # The v1.2 art adds a visual coda. It makes no decision for the Church.
            self.cue('30', stop)
        fixed = {
            2: ('EP09_SACRED_ACT02_AVIDA_ARRIVED', 'EP09_SACRED_ACT02_REVENGE_PROMISED'),
            3: ('EP09_SACRED_ACT02_SECOND_TESTIMONY', 'EP09_SACRED_ACT02_COUNTEROFFENSIVE'),
            5: ('EP09_S_ROLAND_DEAD',),
            6: ('EP09_SACRED_ACT02_AVIDA_REFERRED_CHURCH',),
        }
        self.record(*fixed.get(self.section, ()))

    def world_prose(self, row, line):
        if row == '畫面切黑。':
            self.emit(' ', line, kind='caption', visual='BLACK')
            return
        rewrites = {
            '畫面切換。': '',
            '她獨自站著。鏡頭只留下背影。': '她獨自站著。',
            '接著，鏡頭不再停留於她身上。': '',
            '再亮起時，已是翌日。': '翌日清晨。',
            '轉場。': '',
            '音樂在此收緊。': '',
        }
        row = rewrites.get(row, row)
        for key, needle, _ in WORLD_SHOTS[self.section]:
            if row.startswith(needle):
                assert key not in self.used, (key, line)
                self.cue(key, line)
                break
        self.prose(row, line)

    def world_scene(self, start, stop):
        section = self.section
        first = next(n + 1 for n in range(start, stop) if self.rows[n].startswith('### 正文'))
        choices_at = next(n for n in range(first, stop) if self.rows[n].startswith('### 無影響選項'))
        labels = [
            match[1] for n in range(choices_at, stop)
            if (match := re.fullmatch(r'\d\. 「([^」]+)」', self.rows[n].strip()))
        ]
        assert len(labels) == 3, (section, labels)
        anchor = {
            2: '奧莉維亞握住她的手。',
            3: '轉場。',
            5: '芬利沒有否定。',
        }.get(section)
        choice_line = next(
            n for n in range(first, choices_at + 1)
            if n == choices_at or anchor and self.rows[n].startswith(anchor)
        )
        options = []
        for index, label in enumerate(labels):
            quote = f'「{label}」'
            if section in (1, 4):
                replies = (f'奧莉維亞心想：{quote}',)
            else:
                replies = (f'奧莉維亞：{quote}',)
            if section == 3:
                replies += (f'赫碧：「{WORLD_HEBE_REPLIES[index]}」',)
            options.append(('ABC'[index], quote, replies))
        if section == 5:
            self.node.update(pov='ALINDA', cast=['ALINDA'])
        for line in range(first, choices_at + 1):
            row = self.rows[line].strip()
            if row == '#### 戰後收束':
                after = self.id(section, '_AFTERMATH')
                self.record('EP09_W_ROLAND_LAST_STAND', 'EP09_W_ROLAND_DEAD', 'EP09_W_ROLAND_DEFEATED')
                self.finish(next=after)
                self.start(section, '_AFTERMATH')
            if line == choice_line:
                self.flavor(f'F{section:02}', WORLD_CHOICE_PROMPTS[section - 1], options, line)
            if not row.startswith('#'):
                self.world_prose(row, line)
        fixed = {
            1: ('EP09_W_SELICA_INTRODUCED', 'EP09_W_SELICA_ASSAULT_REPORTED'),
            2: ('EP09_W_OLIVIA_PROMISED_REVENGE', 'EP09_W_FINLEY_DIRTY_POLITICIAN_LINE'),
            3: ('EP09_W_KASINSKI_FACTION_SPLIT', 'EP09_W_SHALIA_ACCEPTED_SURRENDER'),
            5: ('EP09_W_HEBE_BEGINS_NOBLE_ABSORPTION',),
        }
        self.record(*fixed.get(section, ()))

    def compile(self):
        sections = len(self.headings)
        assert sections == (6 if self.route == 'SACRED' else 5)
        for section, heading in enumerate(self.headings, 1):
            self.start(section)
            if section < sections:
                stop = self.headings[section]
            elif self.route == 'SACRED':
                stop = next(n for n in range(heading + 1, len(self.rows))
                            if self.rows[n].startswith('## 尾聲製作鎖定'))
            else:
                stop = len(self.rows)
            if self.route == 'SACRED':
                self.sacred_scene(heading + 1, stop)
            else:
                self.world_scene(heading + 1, stop)
            if section < sections:
                self.finish(next=self.id(section + 1))
            else:
                self.record(f'EP09_{self.route[0]}_ACT02_COMPLETE')
                self.finish(kind='end', completion=dict(
                    title=f'第二幕完 · {TITLES[self.route]}', scope='ACT', nextChapterId='EP09',
                    pendingLabel='第三幕〈不應存在的繼承人〉· 敬請期待', policy='NO_SCORING',
                ))
        assert self.choice_count == (8 if self.route == 'SACRED' else 5), self.route
        assert self.used == set(self.images), (self.route, self.used)


def main():
    core.scenes.clear()
    ASSETS.clear()
    FLAGS.clear()
    for route in TITLES:
        Act(route).compile()
    chapter = ROOT / 'content/episodes/ep09/chapter.json'
    content = core.read(chapter)
    has_act03 = any(scene['act'] == 'ACT03' for scene in content['scenes'])
    scenes = [scene for scene in content['scenes'] if scene['act'] != 'ACT02']
    for scene in scenes:
        if scene['act'] == 'ACT01' and (completion := scene.get('completion')):
            route = next(route for route in TITLES if scene['id'].startswith(f'EP09_ACT01_SC05_{route[0]}'))
            completion.pop('pendingLabel', None)
            completion.update(nextSceneId=f'EP09_ACT02_SC01_{route[0]}', nextChapterId='EP09',
                              nextLabel=f'第二幕〈{TITLES[route]}〉', continueLabel='進入第二幕')
    content.update(version='1.2.1', scenes=scenes + core.scenes,
                   source='使用者提供神聖線與世界線第一、二幕劇本及 CG 圖包。')
    core.write(chapter, content)
    manifest = ROOT / 'content/manifests/story.json'
    story = core.read(manifest)
    story['version'] = VERSION
    for key, value in FLAGS.items():
        story['flags'].setdefault(key, value)
    core.write(manifest, story)
    manifest = ROOT / 'content/manifests/assets.json'
    core.write(manifest, [item for item in core.read(manifest) if not item['id'].startswith('EP09-ACT02-')] + ASSETS)
    characters = ROOT / 'content/characters/index.json'
    names = core.read(characters)
    for person in ('阿維達', '賽莉卡', '羅蘭'):
        key, name = core.ROLES[person]
        names.setdefault(key, name)
    core.write(characters, names)
    print(len(core.scenes), 'nodes', sum(len(scene['segments']) for scene in core.scenes), 'segments', len(ASSETS), 'CGs')

    if has_act03:
        runpy.run_path(str(ROOT / 'scripts/import-ep09-act03.py'), run_name='__main__')


if __name__ == '__main__':
    main()
