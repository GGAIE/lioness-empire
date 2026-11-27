"""Build EP09 ACT04 from the two approved script and CG packs."""
import importlib.util
import re
import runpy
from itertools import product
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location('act03', ROOT / 'scripts/import-ep09-act03.py')
previous = importlib.util.module_from_spec(spec)
spec.loader.exec_module(previous)
base, core = previous.base, previous.core
TITLES = {'SACRED': '消失的繼承人', 'WORLD': '卡茲米爾的秘密'}
HEAD = re.compile(r'^#{1,2} (SC\d{2}(?:-[AB])?)〈([^〉]+)〉')
SACRED_CHOICE = re.compile(r'^### 【(無影響|有效)選項 ([FLM]\d{2})｜([^】]+)】')
SACRED_OPTION = re.compile(r'^\*\*([ABC])｜(.+?)\*\*')
WORLD_CHOICE = re.compile(r'^### \[([FM]\d{2})｜[^]]+\](.*)')
WORLD_RESPONSE = re.compile(r'^【M\d{2}-([ABC])[^】]*】\s*(.*)')
DIALOGUE = re.compile(r'\*\*([^*：／]+)(?:／([^*：]+))?：\*\*\s*(「[^」]*」)')
STAGE_SACRED = re.compile(r'\[CG04-(\d{2})\]')
STAGE_WORLD = re.compile(r'\bCG(\d{2})\b')
OUTCOME_TAGS = {
    '情報成功': 'SUCCESS', '情報失敗': 'INFO_FAIL', '自尋失敗': 'SELF_FAIL',
    '施壓': 'PRESSURE_FAIL', '成功': 'SUCCESS', '施壓失敗': 'PRESSURE_FAIL',
}
SC_NOTES = {
    '四人把確定的血緣、戰前收留、過去清算與尚未確定的生死、合法繼承順位分開註記。艾琳達父親在本時點依然在世，本幕不讓她突然對質或提前獲得未來結局情報。':
        '四人把已核對的血緣、戰前收留和昔日清算分別記下。尼爾斯的生死與繼承順位，仍須另外查證。',
    '與 ACT03 商業特許不同的': '有別於上次商業特許的',
    '按 L01 的決定處理': '照方才議定的方式處理',
    '；此處不填未定里程或確切時數': '',
    '艾拉、赫碧或你的人脈確實把線索指向卡茲米爾。': '查到的線索確實指向卡茲米爾。',
}
# The Sacred source lists several groups of CGs at scene headings. Time
# their presentation to the corresponding line in the checksum-pinned script.
S_CUES = {
    92: '03', 96: '04', 131: '05', 139: '06', 163: '07',
    172: '08', 180: '09', 188: '10', 240: '11', 268: '12', 272: '13', 278: '14',
    315: '15', 319: '16', 349: '17', 388: '18', 396: '19', 442: '20',
    489: '21', 519: '22', 568: '23', 618: '24', 632: '25', 692: '26',
    699: '27', 757: '28', 836: '31', 848: '32',
}
WORLD_GAIN_PER_UNREST = 5
S_CHURCH = core.eq(previous.S_ROUTE, 'CHURCH')
S_FINLEY = {'not': S_CHURCH}
S_INTERMEDIARY = 'EP09_S4_NILS_INTERMEDIARY'
S_RESEARCH = {
    'SC04': ['KARA_JOINT_INVESTIGATION'],
    'SC05': ['NILS_ILLEGITIMATE_SON_EVIDENCE', 'KAZIMIR_LEVERAGE_DISCOVERED'],
    'SC06': ['KARA_OLD_SEARCH_DISCOVERED', 'ESCAPE_AFTER_SUCCESSION_INFERRED'],
    'SC15': ['CHURCH_LEAD_SUSPECTED', 'INTERMEDIARY_REQUEST_PREPARED'],
}
W_SETTLED = 'EP09_W4_SCORE_SETTLED'
W_RAW = 'EP09_W4_RAW_DELTA'
W_SUCCESS = 'EP09_W4_SUCCESS'
W_RECOVERY = 'EP09_W4_RECOVERY'
W_PRESSURE = core.eq(previous.W_FRICTION, True)
W_WITHDRAWN = 'EP09_W4_PRESSURE_WITHDRAWN'
W_UNRESOLVED = 'EP09_W4_KAZIMIR_FRICTION_UNRESOLVED'
W_HISTORICAL = 'EP09_W4_HISTORICAL_LEAD'
W_CURRENT = 'EP09_W4_NIELS_CURRENT_STATUS'
PRIOR = {
    'SUCCESS': core.eq(previous.W_SUCCESS, True),
    'INFO_FAIL': core.both(*(core.eq(key, False) for key in
                             (previous.W_SUCCESS, previous.W_SELF, previous.W_FRICTION))),
    'SELF_FAIL': core.eq(previous.W_SELF, True),
    'PRESSURE_FAIL': W_PRESSURE,
}
ASSETS = []
FLAGS = {}
core.ROLES['塔瑪拉'] = ('TAMARA', '塔瑪拉')
core.ROLES['塔馬拉'] = core.ROLES['塔瑪拉']


def declare(key, initial=False):
    FLAGS[key] = dict(initial=initial, description='第九章第四幕的調查、選擇與結果。')


def pick(route, ident):
    return f'EP09_{route[0]}4_{ident}'


def picked(route, ident, letter):
    return core.eq(pick(route, ident), letter)


def chosen(route, ident):
    return {'not': picked(route, ident, 'UNSET')}


def all_chosen(route, letter):
    stem = 'L' if route == 'SACRED' else 'M'
    return core.both(*(picked(route, f'{stem}{i:02}', letter) for i in range(1, 6)))


def alternatives(conditions):
    return conditions[0] if len(conditions) == 1 else dict(any=conditions)


def normalize_lines(text):
    text = text.replace('塔馬拉', '塔瑪拉')
    for old, new in SC_NOTES.items():
        text = text.replace(old, new)
    return text


class Act(previous.Act):
    def __init__(self, route):
        self.route = route
        self.chapter, self.act, self.folder = 'EP09', 'ACT04', 'act04'
        relative = f'sources/ep09/act04/{route.lower()}'
        folder = ROOT / 'content' / relative
        audit = core.read(folder / 'asset-audit.json')
        self.source = f"{relative}/{audit['script']}"
        raw = (ROOT / 'content' / self.source).read_bytes()
        assert core.sha(raw) == audit['scriptSha256']
        self.parts, self.titles = {}, {}
        for line, raw_row in enumerate(raw.decode('utf-8-sig').splitlines(), 1):
            if match := HEAD.match(raw_row):
                code, title = match.groups()
                self.parts[code], self.titles[code] = [], title
            elif raw_row.startswith('## ACT04 結尾'):
                break
            elif self.parts:
                self.parts[code].append((line, raw_row.strip()))
        self.titles['SC01'] = self.titles.get('SC01', '東北塔的來信')
        self.images, self.image_scenes, self.used = {}, {}, set()
        for item in audit['images']:
            assert core.sha((ROOT / item['path']).read_bytes()) == item['sha256']
            self.images[item['key']] = item['id']
            self.image_scenes[item['key']] = item['scene']
            ASSETS.append(dict(id=item['id'], type='cg', src=item['path'], label=item['label'],
                               status='APPROVED', source=audit['archive']))
        if route == 'SACRED':
            schema = core.read(folder / '04_Codex/CHOICES_AND_FLAGS.json')
            self.flavors = {entry['id']: entry['options'] for entry in schema['choices_flavor']}
            self.decisions = {entry['id']: entry['options'] for entry in schema['choices_political']}
            self.decisions['M01'] = schema['choices_intermediary']['options']
        else:
            schema_path, = folder.rglob('CHOICE_SCHEMA.json')
            schema = core.read(schema_path)
            self.flavors = {entry['id']: entry['options'] for entry in schema['flavor_choices']}
            self.decisions = {entry['id']: entry for entry in schema['main_choices']}
        self.written = set()

    def gate(self, code):
        section = int(code[2:4])
        if self.route == 'WORLD':
            checkpoints = {
                4: [chosen(self.route, 'M01'), chosen(self.route, 'M02')],
                5: [chosen(self.route, 'M03')],
                6: [core.eq(W_SETTLED, True)],
            }
            checks = checkpoints.get(section, [])
        else:
            checks = [chosen(self.route, f'L{i:02}') for i in range(1, min(6, section - 6))]
            if code.endswith('-A'):
                checks.append(S_CHURCH)
            elif code.endswith('-B'):
                checks.append(S_FINLEY)
            if section == 16:
                checks.append({'not': core.eq(S_INTERMEDIARY, 'UNSET')})
        return core.both(*checks) if checks else None

    def start_part(self, code, suffix='', image=None, extra=None):
        super().start_part(code, suffix, image, extra)
        self.node['planNodeId'] = 'EP09_ACT04'
        self.node['version'] = '1.1.0' if self.route == 'SACRED' else '1.0.0'
        success = core.eq(W_SUCCESS, True)
        if suffix == '_RESULT_COMMON' or suffix.startswith('_F22_'):
            self.node['cgWhen'] = [
                dict(when=success, cg=self.images['35']),
                dict(when={'not': success}, cg=self.images['36']),
            ]

    def shot(self, key, line, when=None):
        assert self.image_scenes[key] == self.code, (key, self.code)
        self.used.add(key)
        self.cue(key, line, when)

    def prose(self, row, line, when=None):
        if self.route == 'SACRED' and line in S_CUES:
            self.shot(S_CUES[line], line, when)
        if not row or row.startswith(('#', '>', '---', '→', '<!--', '**【', '**選後',
                                      '**共同', '**結算時點', '**三個', '**條件：', '**END ', '|')):
            return
        if row.startswith('['):
            markers = STAGE_SACRED if self.route == 'SACRED' else STAGE_WORLD
            if self.route == 'WORLD' and not (row.startswith('[CG') or re.search(r' CG\d\d\]', row)):
                return
            for key in markers.findall(row):
                if self.route == 'WORLD' or key not in S_CUES.values():
                    self.shot(key, line, when)
            return
        row = normalize_lines(row)
        row = re.sub(r'^(?:\*\*)?(?:旁白|敘事)：(?:\*\*)?\s*', '', row)
        end = 0
        for match in DIALOGUE.finditer(row):
            if prefix := row[end:match.start()].strip():
                self.emit(prefix.replace('**', ''), line, when)
            name, note, text = match.groups()
            assert name in core.ROLES, (line, name)
            self.emit(text, line, when, name, f'（{note}）' if note else None)
            end = match.end()
        if tail := row[end:].strip():
            assert not re.match(r'^\*\*[^*：]+：', tail), (self.source, line, tail)
            self.emit(tail.replace('**', ''), line, when)

    def flavor(self, ident, prompt, line):
        self.written.add(ident)
        if self.route == 'SACRED':
            entries = [(o['key'], o['label'], o['response']) for o in self.flavors[ident]]
        else:
            entries = [(key, o['text'], o['reaction']) for key, o in self.flavors[ident].items()]
        code = self.code
        # The marked illustration is shared across the choice and its replies.
        self.question(prompt, line, [
            self.option_to(key, normalize_lines(label), code, suffix=f'_{ident}_{key}')
            for key, label, _ in entries
        ], flavor=True)
        image = self.held
        for key, label, reply in entries:
            self.start_part(code, f'_{ident}_{key}', image)
            label = label if label.startswith('「') else f'「{label}」'
            self.emit(normalize_lines(label), line, role='奧莉薇雅')
            if self.route == 'SACRED':
                name = next((n for n in sorted(core.ROLES, key=len, reverse=True)
                             if reply.startswith(n)), None)
                assert name, (ident, key, reply)
                action, reply_text = reply.split('：「', 1)
                quote, tail = reply_text.split('」', 1)
                if action != name:
                    self.emit(normalize_lines(action) + '。', line)
                self.emit('「' + normalize_lines(quote) + '」', line, role=name)
                if continuation := re.fullmatch(r'(.+?)：(「[^」]+」)', tail):
                    self.emit(normalize_lines(continuation[1]) + '。', line)
                    self.emit(normalize_lines(continuation[2]), line, role=name)
                elif tail.strip():
                    self.emit(normalize_lines(tail.strip()), line)
            else:
                self.prose(reply, line)
            self.finish_to(code, f'_{ident}_COMMON')
        self.start_part(code, f'_{ident}_COMMON', image)

    def decision(self, prompt, line, options):
        self.node['planDecisionOverride'] = dict(
            source=self.source, reason='依第四幕劇本指定的當場選項與政治結算。')
        self.question(prompt, line, options)

    def finish_act(self):
        self.node['completionFlags'] = {f'EP09_{self.route[0]}_ACT04_COMPLETE': True}
        self.finish(kind='end', completion=dict(
            title=f'第四幕完 · {TITLES[self.route]}', scope='ACT', nextChapterId='EP09',
            pendingLabel='第五幕 · 敬請期待', policy='NO_SCORING'))

    def sacred_decision(self, ident, topic, line, rows):
        self.written.add(ident)
        code = self.code
        choices = {}
        for number, row in rows:
            if match := SACRED_OPTION.match(row):
                letter, label = match.groups()
                choices[letter] = (label.split('。政治')[0].rstrip('。')+'。', [])
            elif row and not row.startswith('**選後對白') and choices:
                choices[next(reversed(choices))][1].append((number, row))
        options = []
        for item in self.decisions[ident]:
            letter = item['key']
            political, unrest = item['political_delta'], item['unrest_delta']
            key = S_INTERMEDIARY if ident == 'M01' else pick(self.route, ident)
            selected = next(iter(item['set'].values())) if ident == 'M01' else letter
            effects = [core.flag(key, selected)]
            if political:
                effects.append(core.points(political))
            if unrest:
                effects.append(base.unrest(unrest))
            options.append(self.option_to(letter, normalize_lines(choices[letter][0]), code,
                                          effects, f'_{ident}_{letter}', exhaustion=political < 0))
        prompt = '要請誰代為聯絡？' if ident == 'M01' else f'{topic}，要怎麼安排？'
        if ident != 'M01' and topic == '奧莉薇雅決定':
            prompts = {'L03': '要怎麼調度道路與車隊？', 'L04': '要如何保管與核查史料？',
                       'L05': '要如何安排後續尋人？'}
            prompt = prompts[ident]
        self.decision(prompt, line, options)
        image = self.held
        for letter, (_, speech) in choices.items():
            self.start_part(code, f'_{ident}_{letter}', image)
            self.emit_rows(speech)
            self.finish_to(code, f'_{ident}_COMMON')
        self.start_part(code, f'_{ident}_COMMON', image)

    def sacred(self):
        self.start_part('SC01')
        self.node['cgWhen'] = [
            dict(when=S_CHURCH, cg=self.images['01']),
            dict(when=S_FINLEY, cg=self.images['02']),
        ]
        self.emit('王都東北塔。芬利帶著新的文件來到奧莉薇雅的書桌前。', 9)
        self.finish_to('SC01-B', conditionalNext=dict(when=S_CHURCH, next=self.target('SC01-A')))
        result_a, result_c = (all_chosen(self.route, letter) for letter in 'AC')
        results = [('### 若五項皆 A', result_a), ('### 若五項皆 C', result_c),
                   ('### 其他組合', {'not': alternatives([result_a, result_c])})]
        next_parts = {'SC01-A': 'SC02', 'SC01-B': 'SC02', 'SC13': 'SC14-B',
                      'SC14-A': 'SC15', 'SC14-B': 'SC15'}
        for code, rows in self.parts.items():
            self.start_part(code, image='21' if code == 'SC12' else None)
            when = None
            index = 0
            while index < len(rows):
                line, row = rows[index]
                index += 1
                if match := SACRED_CHOICE.match(row):
                    mode, ident, topic = match.groups()
                    stop = '**三個選項皆合流' if mode == '無影響' else '**共同'
                    end = next(i for i in range(index, len(rows)) if rows[i][1].startswith(stop))
                    if mode == '無影響':
                        self.flavor(ident, topic, line)
                    else:
                        self.sacred_decision(ident, topic.split('；')[0], line, rows[index:end])
                    index = end + 1
                elif any(row.startswith(prefix) for prefix, _ in results):
                    when = next(cond for prefix, cond in results if row.startswith(prefix))
                elif row.startswith('<!-- END RESULT_BRANCH'):
                    self.hold()
                    when = None
                else:
                    self.prose(row, line, when)
            if code in S_RESEARCH:
                self.node['completionFlags'] = {f'EP09_S4_{flag}': True for flag in S_RESEARCH[code]}
            if code == 'SC16':
                self.finish_act()
            elif code == 'SC13':
                self.finish_to('SC14-B', conditionalNext=dict(when=S_CHURCH, next=self.target('SC14-A')))
            else:
                successor = next_parts.get(code, f'SC{int(code[2:4])+1:02}')
                self.finish_to(successor)

    def world_decision(self, ident, line, rows):
        self.written.add(ident)
        code = self.code
        data = self.decisions[ident]
        menu_cg = {'M01': '16', 'M02': '17', 'M03': '23', 'M05': '34'}.get(ident)
        if menu_cg:
            self.shot(menu_cg, line)
        options = []
        label_sets = data.get('branch_specific', {None: data.get('options')})
        conditions = {branch: core.both(base.route_is(self.route), PRIOR[branch])
                      for branch in label_sets if branch}
        if conditions:
            self.node['availableWhen'] = alternatives(list(conditions.values()))
        for branch, labels in label_sets.items():
            for key, label in labels.items():
                effects = [core.flag(pick(self.route, ident), key)]
                if ident == 'M03':
                    effects += [core.flag(W_HISTORICAL, True), core.flag(W_CURRENT, 'UNKNOWN')]
                if ident == 'M02' and branch == 'PRESSURE_FAIL':
                    effects += [core.flag(W_WITHDRAWN, key == 'A'), core.flag(W_UNRESOLVED, key != 'A')]
                options.append(self.option_to(f'{branch}_{key}' if branch else key, label, code,
                                              effects, f'_{ident}_{key}', conditions.get(branch)))
        prompts = {'M01': '奧莉維亞要如何表明來意？', 'M02': '奧莉維亞要怎麼提起上次的事？',
                   'M03': '要如何處理這份舊紀錄？', 'M04': '接下來該追查什麼？',
                   'M05': '王室、瓦肯家與第九團各自要怎麼做？'}
        self.decision(prompts[ident], line, options)
        image = self.held
        replies = {}
        for number, row in rows:
            if match := WORLD_RESPONSE.match(row):
                key, inline = match.groups()
                replies[key] = [(number, inline)] if inline else []
            elif row.startswith('**') and replies:
                replies[next(reversed(replies))].append((number, row))
        assert set(replies) == set('ABC'), (ident, replies)
        for key, speech in replies.items():
            self.start_part(code, f'_{ident}_{key}', image)
            result_cg = {('M04', 'A'): '31', ('M04', 'C'): '32'}.get((ident, key))
            if result_cg:
                self.shot(result_cg, line)
            if ident == 'M02' and key != 'A':
                self.used.add('18')
                self.node['cgWhen'] = [dict(when=W_PRESSURE, cg=self.images['18'])]
            self.emit_rows(speech)
            self.finish_to(code, f'_{ident}_COMMON')
        self.start_part(code, f'_{ident}_COMMON', image)

    def settle_world_scores(self):
        # Factor the allowed combinations by the score of each successive choice.
        decisions = list(self.decisions.values())
        score_vectors = [list(d['scores'].values()) for d in decisions]

        def conditions(index, remaining):
            if index == len(decisions):
                return [None] if remaining == 0 else []
            matches = []
            ident = decisions[index]['id']
            for letter, score in decisions[index]['scores'].items():
                deeper = conditions(index + 1, remaining - score)
                if deeper:
                    current = picked(self.route, ident, letter)
                    matches.append(current if deeper == [None] else core.both(current, alternatives(deeper)))
            return matches

        totals = sorted({sum(combination) for combination in product(*score_vectors)})
        settlements = []
        for total in totals:
            when = core.both(core.eq(W_SETTLED, False), alternatives(conditions(0, total)))
            effects = [core.flag(W_SETTLED, True), core.flag(W_RAW, total)]
            if total:
                effects.append(core.points(total))
            if total > 0:
                effects.append(base.unrest((total + WORLD_GAIN_PER_UNREST - 1) // WORLD_GAIN_PER_UNREST))
            settlements.append(dict(when=when, effects=effects))
        passed = core.both(core.eq(W_SETTLED, True), dict(path=f'flags.{W_RAW}',op='gte',value=5),
                           picked(self.route,'M05','A'),
                           alternatives([{'not': W_PRESSURE}, core.eq(W_WITHDRAWN, True)]))
        settlements += [
            dict(when=passed, effects=[core.flag(W_SUCCESS, True)]),
            dict(when=core.both(passed, core.eq(previous.W_SUCCESS, False)),
                 effects=[core.flag(W_RECOVERY, True)]),
        ]
        self.node.update(scoring='STORY_EFFECTS', settlements=settlements)

    def world_result(self, line, rows):
        code = self.code
        self.emit('芬利合上記錄簿，等卡拉與艾琳達作最後答覆。', line)
        self.settle_world_scores()
        success = core.eq(W_SUCCESS, True)
        self.finish_to(code, '_FAIL', conditionalNext=dict(when=success, next=self.target(code, '_PASS')))
        mode = None
        for number, row in rows:
            if row.startswith('#### RESULT-'):
                if mode:
                    self.finish_to(code, '_RESULT_COMMON')
                mode = 'PASS' if 'RESULT-PASS' in row else 'FAIL'
                self.start_part(code, '_' + mode, extra=success if mode == 'PASS' else {'not': success})
                self.shot('35' if mode == 'PASS' else '36', number)
            elif re.match(r'^\[若 .RAW_DELTA', row):
                self.prose(row[row.index('**'):].rstrip(']'), number,
                           dict(path=f'flags.{W_RAW}',op='gte',value=35))
            elif row.startswith('[若 ACT03 失敗且本幕通過'):
                self.emit('這一趟終於補上了上次留下的缺口。', number, core.eq(W_RECOVERY, True))
            elif mode:
                self.prose(row, number)
        self.finish_to(code, '_RESULT_COMMON')
        self.start_part(code, '_RESULT_COMMON')

    def world(self):
        for code, rows in self.parts.items():
            self.start_part(code)
            if code == 'SC01':
                self.shot('01', rows[0][0])
            index, when = 0, None
            while index < len(rows):
                line, row = rows[index]
                index += 1
                if match := WORLD_CHOICE.match(row):
                    ident, topic = match.groups()
                    if ident.startswith('F'):
                        self.flavor(ident, topic.strip().replace('「南方度假」的回應', '要怎麼回應芬利的玩笑？'), line)
                        while index < len(rows) and (not rows[index][1] or
                                re.match(r'^[ABC]「|^\[合流', rows[index][1])):
                            index += 1
                    else:
                        end = next((i for i in range(index, len(rows)) if rows[i][1].startswith(
                            ('###', '[不論', '[若是', '[三路', '[關卡'))), len(rows))
                        self.world_decision(ident, line, rows[index:end])
                        index = end
                elif row.startswith('#### [BR01-'):
                    branch = row.split('[BR01-')[1].split('｜')[0]
                    when = PRIOR[branch]
                    self.shot(STAGE_WORLD.search(row)[1], line, when)
                elif row == '[共同合流]':
                    when = None
                elif match := re.match(r'^- (?:若 ACT03 )?([^：]+)：(\*\*.*)$', row):
                    self.prose(match[2], line, PRIOR[OUTCOME_TAGS[match[1]]])
                elif row.startswith('### 結算演出'):
                    end = next(i for i in range(index, len(rows)) if rows[i][1].startswith('### [F22'))
                    self.world_result(line, rows[index:end])
                    index = end
                else:
                    self.prose(row, line, when)
            if code == 'SC06':
                self.finish_act()
            else:
                self.finish_to(f'SC{int(code[2:4])+1:02}')


def main():
    core.scenes.clear()
    ASSETS.clear()
    FLAGS.clear()
    for route in TITLES:
        declare(f'EP09_{route[0]}_ACT04_COMPLETE')
        for i in range(1, 6):
            declare(pick(route, f'{"L" if route == "SACRED" else "M"}{i:02}'), 'UNSET')
    for flags in S_RESEARCH.values():
        for key in flags:
            declare('EP09_S4_' + key)
    for key in (W_SETTLED, W_SUCCESS, W_RECOVERY, W_WITHDRAWN, W_UNRESOLVED, W_HISTORICAL):
        declare(key)
    declare(S_INTERMEDIARY, 'UNSET')
    declare(W_CURRENT, 'UNSET')
    declare(W_RAW, 0)
    for route in TITLES:
        act = Act(route)
        (act.sacred if route == 'SACRED' else act.world)()
        assert act.used == set(act.images), (route, set(act.images) - act.used)
        assert act.written == act.flavors.keys() | act.decisions.keys(), route
    chapter = ROOT / 'content/episodes/ep09/chapter.json'
    pack = core.read(chapter)
    old = [scene for scene in pack['scenes'] if scene['act'] != 'ACT04']
    for scene in old:
        if scene['act'] == 'ACT03' and (completion := scene.get('completion')):
            route = 'SACRED' if '_S_' in scene['id'] else 'WORLD'
            completion.pop('pendingLabel', None)
            completion.update(nextSceneId=f'EP09_ACT04_SC01_{route[0]}',
                              nextLabel=f'第四幕〈{TITLES[route]}〉', continueLabel='進入第四幕')
    pack.update(version='1.4.0', scenes=old+core.scenes,
                source='使用者提供神聖線與世界線第一至四幕劇本及 CG 圖包。')
    core.write(chapter, pack)
    path = ROOT / 'content/manifests/story.json'
    manifest = core.read(path)
    manifest['version'] = '0.28.0-ep09-act04'
    for key, value in FLAGS.items():
        manifest['flags'].setdefault(key, value)
    core.write(path, manifest)
    path = ROOT / 'content/manifests/assets.json'
    core.write(path, [a for a in core.read(path) if not a['id'].startswith('EP09-ACT04-')]+ASSETS)
    path = ROOT / 'content/characters/index.json'
    names = core.read(path)
    for key, name in core.ROLES.values():
        names.setdefault(key, name)
    core.write(path, names)
    print(len(core.scenes), 'nodes', sum(len(s['segments']) for s in core.scenes), 'segments', len(ASSETS), 'CGs')


if __name__ == '__main__':
    main()
    if (ROOT / 'content/sources/ep09/act05/sacred/asset-audit.json').exists():
        runpy.run_path(str(ROOT / 'scripts/import-ep09-act05.py'), run_name='__main__')
