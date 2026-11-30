"""Import the two EP09 ACT05 screenplays, authored choices and 54 supplied CGs."""
import importlib.util
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location('ep09_act04', ROOT / 'scripts/import-ep09-act04.py')
act04 = importlib.util.module_from_spec(spec)
spec.loader.exec_module(act04)
base, core = act04.base, act04.core

HEAD = re.compile(r'^#{1,2} (SC\d{2})〈([^〉]+)〉')
S_MENU = re.compile(r'^### 【(?:無影響選項|有效政治選項) ([FP]\d{2})｜([^】]+)】')
S_OPTION = re.compile(r'^\*\*([ABC])｜(.+?)\*\*$')
S_RESPONSE = re.compile(r'^\*\*選擇 ([ABC]) 後：\*\*$')
S_SHOT = re.compile(r'^\[CG05-(\d{2})｜')
W_MENU = re.compile(r'^\[CHOICE ([NE]\d{2})｜([^］\]]+?)(?:，政治有效)?\]$')
DIALOGUE = re.compile(r'：「([^」]*)」')
NEW_ROLES = {
    '雷蒙': ('RAYMOND_HORST', '雷蒙'),
    '盧西安': ('LUCIEN_VELLMONT', '盧西安'),
    '康拉德': ('CONRAD_DUMEL', '康拉德'),
    '奧斯卡': ('OSKAR_RAVIEN', '奧斯卡'),
    '地方聯絡員': ('RIFT_CHURCH_LIAISON', '地方聯絡員'),
    '神職人員': ('RIFT_CHURCH_CLERIC', '神職人員'),
    '地方神職人員': ('RIFT_CHURCH_CLERIC', '地方神職人員'),
    '地方聖光會代表': ('RIFT_CHURCH_DELEGATE', '地方聖光會代表'),
    '商會代表': ('PARLIAMENT_GUILD_DELEGATE', '商會代表'),
    '舊貴族代表': ('RIFT_NOBLE_DELEGATE', '舊貴族代表'),
    '議長': ('COUNCIL_SPEAKER', '議長'),
    '一名舊貴族議員': ('RIFT_COUNCIL_NOBLE', '舊貴族議員'),
    '一名議員': ('RIFT_COUNCILLOR', '議員'),
    '另一位議員': ('RIFT_COUNCILLOR', '議員'),
    '反對議員': ('RIFT_DISSENT_COUNCILLOR', '反對議員'),
    '傳令官': ('PALACE_MESSENGER', '傳令官'),
    '信使': ('ROYAL_MESSENGER', '信使'),
}
core.ROLES.update(NEW_ROLES)
ROLE = re.compile(r'(' + '|'.join(map(re.escape, sorted(core.ROLES, key=len, reverse=True)))
                  + r')(（[^）]+）)?')

# World illustrations are ordered by this exact, checksum-pinned screenplay.
WORLD_CUES = {
    14: '01', 29: '02', 51: '03', 66: '04', 76: '05',
    87: '06', 103: '07', 113: '08', 132: '09', 142: '10', 161: '11',
    169: '12', 178: '13', 181: '14', 182: '15', 199: '16', 211: '17',
    218: '18', 220: '19', 225: '20', 242: '21', 235: '22', 252: '23',
    262: '24', 264: '25', 272: '26', 296: '27', 302: '28', 311: '29', 341: '30',
}
S_NOMINATION = 'EP09_S5_LOCAL_NOMINATION_PROCESS'
S_PROCESSES = {'A': 'JOINT_LIST', 'B': 'LOCAL_PENDING', 'C': 'LAWFUL_RENOMINATION'}
W_SETTLED = 'EP09_W5_SCORE_SETTLED'
W_LEGAL_EVENTS = [
    'RIFT_UNIFIED', 'HEBE_FIEF_GRANTED', 'HEBE_FIEF_NOMINATION',
    'RAVIEN_LORDSHIP_CEDED', 'OSKAR_COUNCIL_SEAT', 'RAVIEN_FAMILY_RELOCATION', 'OLIVIA_TOWER_SOLD',
]
W_END_EVENTS = ['EAST_REPORT_READ', 'INTERMISSION_READY']
ASSETS, FLAGS = [], {}

SPEECH_REWRITES = {
    '依 ACT01–02 的授權': '依照先前的授權',
    '。至於過去準備藏什麼，鏡頭不揭露、不新增隱藏道具。': '。',
    '。鏡頭不顯示遺體，也不回放傷害。': '。',
    '一張沒有可讀文字的封存內頁': '一張封存的內頁',
    '您花在前面幾幕的時間，似乎被您刻意忽略了。': '您似乎刻意忽略了先前花在這些事上的時間。',
    '下一次再拿出來，或許就是 EP10。': '有新線索時，他們還會再打開那只抽屜。',
    '奧莉薇雅接過紅封，正面是艾維斯的私人軍事封蠟，不露出可讀文字。':
        '奧莉薇雅接過紅封。正面是艾維斯的私人軍事封蠟。',
    '奧莉薇雅已經在上一幕選定': '奧莉薇雅先前選定了',
}


def edit_text(text):
    text = act04.normalize_lines(text).replace('卡拉丁德羅格', '卡拉丁・德羅格')
    for old, new in SPEECH_REWRITES.items():
        text = text.replace(old, new)
    return text


def declare(key, initial=False, description='第九章第五幕的選擇與章末紀錄。'):
    FLAGS[key] = dict(initial=initial, description=description)
    return key


def choice_flag(route, ident):
    return f'EP09_{route[0]}5_{ident}'


def guard(flag):
    return {'not': core.eq(flag, 'UNSET')}


class Act(act04.previous.Act):
    def __init__(self, route):
        self.route = route
        self.chapter, self.act, self.folder = 'EP09', 'ACT05', 'act05'
        relative = f'sources/ep09/act05/{route.lower()}'
        folder = ROOT / 'content' / relative
        audit = core.read(folder / 'asset-audit.json')
        self.source = f"{relative}/{audit['script']}"
        raw = (ROOT / 'content' / self.source).read_bytes()
        assert core.sha(raw) == audit['scriptSha256'], self.source
        self.parts, self.titles = {}, {}
        for number, raw_row in enumerate(raw.decode('utf-8-sig').splitlines(), 1):
            if found := HEAD.match(raw_row):
                code, title = found.groups()
                self.parts[code], self.titles[code] = [], title
            elif raw_row.startswith('## ACT05 章末'):
                break
            elif self.parts:
                self.parts[code].append((number, raw_row.strip()))
        self.images, self.image_scenes, self.used = {}, {}, set()
        for item in audit['images']:
            assert core.sha((ROOT / item['path']).read_bytes()) == item['sha256']
            self.images[item['key']] = item['id']
            self.image_scenes[item['key']] = item['scene']
            ASSETS.append(dict(id=item['id'], type='cg', src=item['path'],
                               label=item['label'], status='APPROVED', source=audit['archive']))
        self.written = set()
        if self.route == 'SACRED':
            data = core.read(folder / '04_Codex/CHOICES_AND_FLAGS.json')
            self.choices = {item['id']: item for item in data['political_choices']+data['flavor_choices']}
            self.fixed = {}
            for event in data['fixed_events_once']:
                value = event.get('value', True)
                assert event['id'].startswith('EP09_SACRED_ACT05_')
                key = declare(event['id'].replace('EP09_SACRED_ACT05_', 'EP09_S5_'),
                              False if type(value) is bool else 0, event['description'])
                self.fixed.setdefault(event['scene_id'], {})[key] = value
            declare(S_NOMINATION, 'UNSET')
        else:
            data = core.read(folder / '02_CHOICES/CHOICE_SCHEMA.json')
            self.choices = {item['id']: item for item in data['choices']}
            self.fixed = {code: {declare(f'EP09_W5_{key}'): True for key in keys}
                          for code, keys in [('SC04', W_LEGAL_EVENTS), ('SC06', W_END_EVENTS)]}

    def gate(self, code):
        # Free reading may start an act without its imported history. Choices in
        # this act still gate its own outcomes and cannot be skipped for rewards.
        section = int(code[2:4])
        if self.route == 'SACRED':
            ids = [('P01', 2), ('P02', 3), ('P03', 5), ('P04', 5)]
            conditions = [guard(choice_flag(self.route, ident)) for ident, start in ids if section >= start]
        else:
            ids = [('E01', 2), ('E02', 3), ('E03', 3), ('E04', 4), ('E05', 4)]
            conditions = [guard(choice_flag(self.route, ident)) for ident, start in ids if section >= start]
            if section >= 5:
                conditions.append(core.eq(W_SETTLED, True))
        return core.both(*conditions) if conditions else None

    def start_part(self, code, suffix='', image=None, extra=None):
        super().start_part(code, suffix, image, extra)
        self.node['planNodeId'] = 'EP09_ACT05'
        self.node['version'] = '1.0.0' if self.route == 'SACRED' else '1.2.0'

    def shot(self, key, line, when=None):
        assert self.image_scenes[key] == self.code and key not in self.used, (key, self.code)
        self.used.add(key)
        self.cue(key, line, when)

    def speech(self, row, line, when=None):
        row = edit_text(row.replace('**', '').strip())
        end = 0
        for match in DIALOGUE.finditer(row):
            prefix = row[end:match.start()].strip()
            # A preceding sentence may describe an action before the speaker.
            parts = re.split(r'(?<=[。！？])', prefix)
            separator = ''.join(parts[:-1]).strip()
            label = parts[-1].strip()
            name = ROLE.match(label)
            if not name:
                continue
            if separator:
                self.emit(separator, line, when)
            role, tone = name.groups()
            action = label[name.end():]
            if action and action not in ('答', '說', '說道', '回道'):
                self.emit(label.rstrip('。') + '。', line, when)
            self.emit('「' + match[1] + '」', line, when, role=role, suffix=tone)
            end = match.end()
        if tail := row[end:].strip():
            self.emit(tail, line, when)

    def prose(self, row, line, when=None):
        if self.route == 'WORLD' and line in WORLD_CUES:
            self.shot(WORLD_CUES[line], line, when)
        if shot := S_SHOT.match(row):
            self.shot(shot[1], line, when)
            return
        if not row or row.startswith(('#', '---', '→', '**【', '**地點', '**基調', '**條件：',
                                      '**固定後果', '**BG', '**黑畫面', '**下一段', '**系統',
                                      '【系統】', '【切換至', '鏡頭', '*【', '|')):
            return
        if line == 341 and self.route == 'WORLD':
            self.hold()
            return
        row = re.sub(r'^(?:【旁白】|【轉場】|(?:\*\*)?(?:旁白|敘事)：(?:\*\*)?|\*\*共同合流：\*\*\s*|-\s*(?:選後：)?)', '', row)
        self.speech(row, line, when)

    def menu(self, ident, prompt, line, entries, effective):
        """Every menu has authored replies and a single common continuation."""
        assert ident not in self.written, ident
        self.written.add(ident)
        code = self.code
        if effective:
            self.node['planDecisionOverride'] = dict(
                source=self.source, reason='依第五幕劇本指定的協議與資源結算。')
        options = [
            self.option_to(letter, edit_text(label), code, effects, f'_{ident}_{letter}',
                           exhaustion=self.route == 'SACRED' and any(
                               e['type'] == 'points' and e['delta'] < 0 for e in effects))
            for letter, label, replies, effects in entries
        ]
        self.question(prompt, line, options, flavor=not effective)
        image = self.held
        for letter, label, replies, effects in entries:
            self.start_part(code, f'_{ident}_{letter}', image)
            if self.route == 'WORLD':
                self.emit('「'+edit_text(label)+'」', line, role='奧莉薇雅')
            self.emit_rows(replies)
            if self.route == 'SACRED' and ident == 'P03' and letter == 'C':
                self.emit('「好，王室撤回指名。請照正式程序提出人選。」', line, role='奧莉薇雅')
            self.finish_to(code, f'_{ident}_COMMON')
        self.start_part(code, f'_{ident}_COMMON', image)

    def sacred_menu(self, ident, prompt, line, rows):
        effective = ident.startswith('P')
        bodies, key = {}, None
        for number, row in rows:
            match = S_RESPONSE.match(row) if effective else S_OPTION.match(row)
            if match:
                key = match[1]
                bodies[key] = []
            elif key and row.startswith('-'):
                bodies[key].append((number, row))
        data = self.choices[ident]
        assert set(bodies) == {'A', 'B', 'C'} and data['scene_id'] == self.code
        assert all(bodies.values()), ident
        entries = []
        for option in data['options']:
            letter, label = option['code'], option['label']
            effects = []
            if effective:
                effects = [core.flag(declare(choice_flag(self.route, ident), 'UNSET'), letter)]
                if option['political_delta']:
                    effects.append(core.points(option['political_delta']))
                if option['unrest_delta']:
                    effects.append(base.unrest(option['unrest_delta']))
                if ident == 'P03':
                    effects.append(core.flag(S_NOMINATION, S_PROCESSES[letter]))
            entries.append((letter, label, bodies[letter], effects))
        self.menu(ident, prompt, line, entries, effective)

    def sacred(self):
        intermediary = act04.S_INTERMEDIARY
        for code, rows in self.parts.items():
            self.start_part(code)
            index, when = 0, None
            while index < len(rows):
                line, row = rows[index]
                index += 1
                if match := S_MENU.match(row):
                    end = next(i for i in range(index, len(rows)) if rows[i][1].startswith('**→ 三選項'))
                    self.sacred_menu(match[1], match[2], line, rows[index:end])
                    index = end + 1
                elif row.startswith('### 分支 A｜'):
                    when = core.eq(intermediary, 'SHALIA')
                elif row.startswith('### 分支 B｜'):
                    when = core.eq(intermediary, 'TAMARA')
                elif row.startswith('### 共同對話'):
                    when = None
                elif row.startswith('**【導演提示：默哀'):
                    self.emit(' ', line, kind='caption')
                elif row.startswith('[CG05-15｜'):
                    memorial = 'EP09_S5_MAVONA_MEMORIAL_HELD'
                    self.node['completionFlags'] = {memorial: self.fixed[code].pop(memorial)}
                    self.finish_to(code, '_PROCEEDINGS')
                    self.start_part(code, '_PROCEEDINGS', self.held)
                    self.prose(row, line)
                elif row.startswith('**【EP09 END】'):
                    self.emit(' ', line, kind='caption', visual='BLACK')
                else:
                    self.prose(row, line, when)
            self.finish_section(code)

    def world_menu(self, ident, prompt, line):
        data = self.choices[ident]
        assert data['sc'] == self.code
        effective = data['type'] == 'effective'
        entries = []
        for option in data['choices']:
            letter = option['id'].split('_')[-1]
            effects = []
            if effective:
                effects = [core.flag(declare(choice_flag(self.route, ident), 'UNSET'), option['result_flag'])]
            entries.append((letter, option['label'], [(line, option['reply'])], effects))
        self.menu(ident, prompt, line, entries, effective)

    def world_settle(self):
        receipts = []
        for ident, data in self.choices.items():
            if data['type'] != 'effective':
                continue
            receipt = declare(f'EP09_W5_{ident}_SETTLED')
            for option in data['choices']:
                effects = [core.flag(receipt, True)]
                if option['political_delta']:
                    effects.append(core.points(option['political_delta']))
                if option['unrest_delta']:
                    effects.append(base.unrest(option['unrest_delta']))
                receipts.append(dict(
                    when=core.both(core.eq(receipt, False),
                                   core.eq(choice_flag(self.route, ident), option['result_flag'])),
                    effects=effects))
        declare(W_SETTLED)
        self.fixed['SC04'][W_SETTLED] = True
        self.node.update(scoring='STORY_EFFECTS', sumSettlementUnrest=True, settlements=receipts)

    def world(self):
        repairs = act04.alternatives([
            core.eq(choice_flag(self.route, ident), outcome)
            for ident, outcome in (
                ('E01', 'RECORDS_OVERSIGHT_WEAK'), ('E02', 'OSKAR_OPAQUE_DEAL'),
                ('E03', 'RAVIEN_DEBT_BAILOUT'), ('E04', 'HEBE_FIEF_PROCEDURE_DISPUTE'),
                ('E05', 'COUNCIL_SEAT_LEGALITY_DISPUTED'))])
        for code, rows in self.parts.items():
            self.start_part(code)
            for line, row in rows:
                if match := W_MENU.match(row):
                    self.world_menu(match[1], match[2], line)
                    if match[1] == 'E06':
                        self.emit('「通行稅仍須依法公告，未經程序的加徵不能執行。」', line,
                                  core.eq(choice_flag(self.route, 'E06'), 'RIFT_TAX_BACKLASH'), role='議長')
                elif row.startswith('【系統】在此一次結算'):
                    self.world_settle()
                elif row.startswith('**黑畫面字幕'):
                    self.emit(' ', line, kind='caption', visual='BLACK')
                else:
                    self.prose(row, line)
                    if line == 210:
                        self.emit('議長將有疑義的條款退回。芬利重列公產、私產與捐輸的帳目，將改妥的附則送交議會重審。', line, repairs)
            self.finish_section(code)

    def finish_section(self, code):
        self.node['completionFlags'] = self.fixed.get(code, {})
        if code == 'SC06':
            self.node['completionFlags'][declare(f'EP09_{self.route[0]}_ACT05_COMPLETE')] = True
            self.finish(kind='end', completion=dict(
                title='第九章完', scope='CHAPTER', nextChapterId='EP10',
                pendingLabel='幕間〈東線告急〉 · 敬請期待', policy='NO_SCORING'))
        else:
            self.finish_to(f'SC{int(code[2:4])+1:02}')


def main():
    core.scenes.clear()
    ASSETS.clear()
    FLAGS.clear()
    for route in ('SACRED', 'WORLD'):
        act = Act(route)
        (act.sacred if route == 'SACRED' else act.world)()
        assert act.used == set(act.images), (route, set(act.images) - act.used)
        assert act.written == act.choices.keys(), (route, act.choices.keys()-act.written)
    chapter = ROOT / 'content/episodes/ep09/chapter.json'
    data = core.read(chapter)
    old = [s for s in data['scenes'] if s['act'] != 'ACT05']
    for scene in old:
        if scene['act'] == 'ACT04' and (completion := scene.get('completion')):
            route = 'S' if '_S_' in scene['id'] else 'W'
            completion.pop('pendingLabel', None)
            completion.update(nextSceneId=f'EP09_ACT05_SC01_{route}',
                              nextLabel='第五幕〈王國的新席位〉', continueLabel='進入第五幕')
    data.update(version='1.5.0', scenes=old+core.scenes,
                source='使用者提供神聖線與世界線第一至五幕劇本及 CG 圖包。')
    core.write(chapter, data)

    path = ROOT / 'content/manifests/story.json'
    manifest = core.read(path)
    manifest['version'] = '0.29.0-ep09-act05'
    for key, definition in FLAGS.items():
        manifest['flags'].setdefault(key, definition)
    core.write(path, manifest)
    path = ROOT / 'content/manifests/assets.json'
    core.write(path, [a for a in core.read(path) if not a['id'].startswith('EP09-ACT05-')]+ASSETS)
    path = ROOT / 'content/characters/index.json'
    names = core.read(path)
    for key, name in NEW_ROLES.values():
        names.setdefault(key, name)
    core.write(path, names)
    print(len(core.scenes), 'nodes', sum(len(s['segments']) for s in core.scenes), 'segments', len(ASSETS), 'CGs')


if __name__ == '__main__':
    main()
    if (ROOT / 'content/sources/east-alarm/world/asset-audit.json').exists():
        import runpy
        runpy.run_path(str(ROOT / 'scripts/import-east-alarm.py'), run_name='__main__')
