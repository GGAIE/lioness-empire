"""Import EP09 ACT03 source text, choices, and the 66 approved CGs."""
import importlib.util
import re
import runpy
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location('ep07_import', ROOT / 'scripts/import-ep07.py')
base = importlib.util.module_from_spec(spec)
spec.loader.exec_module(base)
core = base.core
TITLES = {'SACRED': '繼承的代價', 'WORLD': '遺囑之外'}
FLAGS = {}
ASSETS = []
HEAD = re.compile(r'^#{2,3} (SC\d{2}(?:-[A-Z0-9]+)?)〈([^〉]+)〉')
CG = re.compile(r'^\[CG03-(\d{2})\]')
SACRED_ASK = re.compile(r'^\*\*【[^ ]+ (F\d{2}|R01|T_[AB])｜([^】]+)】')
SACRED_OPTION = re.compile(r'^- \*\*([ABC])\.\s*(.+?)\*\* → (.+)$')
WORLD_OPTION = re.compile(r'^([ABC])「([^」]+)」→')
WORLD_SOURCE_CHOICE = re.compile(r'^- \*\*M01_([ABC])：([^*]+)\*\*')
WORLD_ASK = re.compile(r'^### 【關卡 ([AH][123])｜([^】]+)】')

core.ROLES.update({
    '米椰爾': ('MIEL', '米椰爾'),
    '艾拉': ('ELLA', '艾拉'),
    '赫碧': ('HEBE', '赫碧'),
    '卡拉': ('KARA', '卡拉'),
    '特使': ('KAZIMIR_ENVOY', '卡茲米爾家族特使'),
    '驛站職員': ('INN_STATION_CLERK', '驛站職員'),
    '老闆': ('KAZIMIR_INNKEEPER', '旅店老闆'),
    '使者': ('ROYAL_MESSENGER', '使者'),
    '地方官吏': ('KAZIMIR_OFFICIAL', '地方官吏'),
})
SPEAKER = re.compile(r'^([^：]+?)(（[^）]+）)?：(.*)$')
S_ROUTE = 'EP09_S3_INVESTIGATION'
S_PAID = 'EP09_S3_CHURCH_PAID'
S_TRADE = 'EP09_S3_KAZIMIR_TRADE'
S_DELIVERED = 'EP09_S3_ALINDA_DELIVERED'
S_UNLOCK = 'EP09_S_ACT04_SECOND_HALF_UNLOCKED'
W_SOURCE = 'EP09_W3_SOURCE'
W_PAID = 'EP09_W3_AYLA_COST_PAID'
W_INFO = 'EP09_W3_INFO_SUCCESS'
W_FAILED = 'EP09_W3_SOURCE_FAILED'
W_ACTION = 'EP09_W3_FINAL_ACTION'
W_SUCCESS = 'EP09_W3_SUCCESS'
W_SELF = 'EP09_W3_SELF_SEARCH_FAILED'
W_FRICTION = 'EP09_W3_KAZIMIR_FRICTION'
SEAL = 'FINLEY_SECRETARY_SEAL'
# Provisional amounts supplied in the World production draft.
WORLD_FAILURE_COSTS = {'SC05-B': -12, 'SC05-C': -22}
WORLD_QUIZ_PROMPTS = {
    'A1': '奧莉薇雅怎麼回應艾拉？',
    'A2': '奧莉薇雅準備怎麼答應引薦的請託？',
    'A3': '奧莉薇雅要如何回答？',
    'H1': '奧莉薇雅為什麼先想到赫碧？',
    'H2': '要怎麼回應赫碧的邀請？',
    'H3': '奧莉薇雅要給什麼答覆？',
}

WORLD_CUES = {
    'SC01': (('01','窗外雨水'), ('02','來訪的是艾琳達'), ('03','門關上。'),
             ('04','她又抽出一頁')),
    'SC02': (('05','地圖攤開。'), ('06','**芬利：**「那就只能'), ('07','**奧莉薇雅：**「都是')),
    'SC03-A': (('08','艾拉坐在火爐邊'), ('09','**艾拉：**「查一個人'),
               ('10','艾拉指向一頁'), ('11','艾拉端起杯子'), ('12','幾封不署名的信')),
    'SC03-B': (('13','赫碧穿著'), ('14','**赫碧：**「這名字'),
               ('15','**赫碧：**「那麼，等事情'), ('16','**赫碧：**「如果以後'),
               ('17','赫碧沿著商路')),
    'SC03-C': (('18','**奧莉薇雅：**「芬利，這次'), ('19','芬利隨後在'),
               ('20','**赫碧：**「那麼就交給我吧')),
    'SC03-FAIL': (('21','桌上的紙'),),
    'SC04': (('22','一封從私人管道'), ('23','**奧莉薇雅：**「第九團'),
             ('24','奧莉薇雅看著地圖')),
    'SC05-A': (('25','艾琳達正在看'), ('26','艾琳達接過')),
    'SC06-A1': (('27','一張質地考究'),),
    'SC06-A2': (('28','**奧莉薇雅：**「這次真的'),),
    'SC06-A3': (('29','**奧莉薇雅：**「就這樣'),),
    'SC05-B': (('30','清晨，奧莉薇雅與芬利搭接駁馬車'), ('31','第一間驛站'), ('32','**奧莉薇雅：**「芬利。」')),
    'SC05-C': (('33','卡拉讀完'), ('34','消息在地方傳開')),
}
REWRITES = {
    '蒙太奇切換到芬利與赫碧私下會面。': '芬利隨後在王都茶室與赫碧私下會面。',
    '三條管道的其中一條終於把消息送上桌。無論來源是艾拉、赫碧，還是代辦的芬利，內容都指向同一處——第九騎士團相關的卡拉・卡茲米爾領地。':
        '一封從私人管道送來的消息擺在桌上。幾份來源不同的紀錄，都指向第九騎士團治下的卡茲米爾領地。',
    '場景切到清晨的商道。奧莉薇雅低調出行，隨從和芬利帶著旅行包。她自信地拿著地圖，指向卡茲米爾的城鎮。':
        '清晨，奧莉薇雅與芬利搭接駁馬車前往飛船港。她拿著地圖，指向航線另一端的卡茲米爾城鎮。',
    '兩條路線在這裡收束。東北塔的桌上擺著卡拉家族提供的來源目錄、往來紀錄與附帶證詞。無論由家族特使交付，或是卡拉親自交付，內容都不足以立即確認尼爾斯的血緣與法律順位。':
        '東北塔的桌上擺著卡拉家族提供的來源目錄、往來紀錄與附帶證詞。這些材料仍不足以立即確認尼爾斯的血緣與法律順位。',
    '先證明您有誠意。四十點政治資源所代表的交換成本、三件事，都不能裝作沒聽見。':
        '先證明您有誠意。動用這些關係的代價，還有我接下來要提的三件事，您都得考慮清楚。',
    '四十點都花了，還要記帳？': '動員的代價都付了，還要記帳？',
    '奧莉薇雅給艾琳達留了一封私信，告知目前仍無可靠所在地，不假造調查完成。':
        '奧莉薇雅給艾琳達留了一封私信，坦承她還查不到可靠的消息。',
}


def declare(key, initial=False):
    FLAGS[key] = dict(initial=initial, description='第九章第三幕的調查、交易與結果。')
    return key


def event_flags():
    for key in (S_PAID, S_DELIVERED, S_UNLOCK, W_PAID, W_INFO, W_FAILED, W_SUCCESS, W_SELF, W_FRICTION,
                'EP09_S_ACT03_COMPLETE', 'EP09_W_ACT03_COMPLETE', 'EP09_W3_AYLA_FAVOR_PROMISED',
                'EP09_W3_HEBE_LONG_TERM_CONTACT', 'EP09_W3_ALINDA_INFORMED'):
        declare(key)
    for key in (S_ROUTE, S_TRADE, W_SOURCE, W_ACTION, 'EP09_W3_NIELS_LOCATION'):
        declare(key, 'UNSET')


def condition(key, value):
    return core.eq(key, value)


def known(key):
    return {'not': condition(key, 'UNSET')}


class Act(base.Reader):
    def __init__(self, route):
        self.route = route
        self.chapter = 'EP09'
        self.act = 'ACT03'
        self.folder = 'act03'
        relative = f'sources/ep09/act03/{route.lower()}'
        folder = ROOT / 'content' / relative
        self.audit = core.read(folder / 'asset-audit.json')
        self.source = f"{relative}/{self.audit['script']}"
        raw = (ROOT / 'content' / self.source).read_bytes()
        assert core.sha(raw) == self.audit['scriptSha256']
        self.parts = {}
        self.titles = {}
        for line, raw_row in enumerate(raw.decode('utf-8-sig').splitlines(), 1):
            if match := HEAD.match(raw_row):
                code = match[1]
                self.titles[code] = match[2]
                self.parts[code] = []
            elif self.parts:
                self.parts[code].append((line, raw_row.strip()))
        self.images = {}
        self.image_scenes = {}
        self.used = set()
        for item in self.audit['images']:
            assert core.sha((ROOT / item['path']).read_bytes()) == item['sha256']
            self.images[item['key']] = item['id']
            self.image_scenes[item['key']] = item['scene']
            ASSETS.append(dict(id=item['id'], type='cg', src=item['path'], label=item['label'],
                               status='APPROVED', source=self.audit['archive']))
        if route == 'SACRED':
            self.flavors = core.read(folder / '04_Codex/CHOICES_AND_FLAGS.json')['flavor_choices']

    def target(self, code, suffix=''):
        variant = code[4:].replace('-', '_')
        return self.id(int(code[2:4]), variant + suffix)

    def gate(self, code):
        variant = code[4:]
        if self.route == 'SACRED':
            if variant == '-A':
                checks = [condition(S_ROUTE, 'CHURCH')]
                if code != 'SC02-A':
                    checks.append(condition(S_PAID, True))
                if code == 'SC06-A':
                    checks.append(known(S_TRADE))
                return core.both(*checks)
            if variant == '-B':
                checks = [condition(S_ROUTE, 'FINLEY')]
                if code == 'SC05-B':
                    checks.append(known(S_TRADE))
                return core.both(*checks)
            if variant == '-C':
                return known(S_TRADE)
            return None
        gates = {
            'SC03-A': condition(W_SOURCE, 'AYLA'),
            'SC03-B': condition(W_SOURCE, 'HEBE'),
            'SC03-C': core.both(condition(W_SOURCE, 'FINLEY'), condition(SEAL, True)),
            'SC03-FAIL': condition(W_FAILED, True),
            'SC04': condition(W_INFO, True),
            'SC05-A': condition(W_ACTION, 'INFORM_ALINDA'),
            'SC05-B': condition(W_ACTION, 'SELF_SEARCH'),
            'SC05-C': condition(W_ACTION, 'PRESSURE_KAZIMIR'),
            'SC07': {'any': [condition(key, True) for key in (W_SUCCESS, W_SELF, W_FRICTION, W_FAILED)]},
        }
        if code.startswith('SC06-'):
            return core.both(condition(W_SUCCESS, True),
                             condition(W_SOURCE, {'SC06-A1':'AYLA','SC06-A2':'HEBE','SC06-A3':'FINLEY'}[code]))
        return gates.get(code)

    def start_part(self, code, suffix='', image=None, extra=None):
        self.code = code
        route = base.route_is(self.route)
        gates = [gate for gate in (self.gate(code), extra) if gate is not None]
        available = core.both(route, *gates) if gates else route
        variant = code[4:].replace('-', '_')
        super().start(int(code[2:4]), variant + suffix, image, available=available, title=self.titles[code])
        self.node['planNodeId'] = 'EP09_ACT03'
        self.node['version'] = '1.0.0'

    def shot(self, key, line):
        assert self.image_scenes[key] == self.code, (key, self.code)
        assert key not in self.used, key
        self.used.add(key)
        self.cue(key, line)

    def prose(self, row, line, when=None):
        if cg := CG.match(row):
            self.shot(cg[1], line)
            return
        if not row or row.startswith(('#','>','---','【','→','**BG','**前置','**選路鎖定',
                                      '**ACT03','**正解對白','**錯誤結果')):
            return
        row = REWRITES.get(row, row).replace('德洛格', '德羅格')
        if row.startswith('**旁白：**'):
            row = row[len('**旁白：**'):]
        if self.route == 'WORLD':
            for key, prefix in WORLD_CUES.get(self.code, ()):
                if row.startswith(prefix):
                    self.shot(key, line)
                    break
        marked_speaker = row.startswith('**')
        row = row.replace('**','')
        match = SPEAKER.fullmatch(row) if marked_speaker else None
        if match:
            name, suffix, text = match.groups()
            assert name in core.ROLES, (line, row)
            line_text = REWRITES.get(text[1:-1], text[1:-1])
            self.emit(f'「{line_text}」', line, when=when, role=name, suffix=suffix)
        else:
            self.emit(row, line, when=when)

    def emit_rows(self, rows, when=None):
        for line, row in rows:
            self.prose(row, line, when)

    def finish_to(self, code, suffix='', **fields):
        self.finish(next=self.target(code, suffix), **fields)

    def finish_act(self, **fields):
        completed = f'EP09_{self.route[0]}_ACT03_COMPLETE'
        self.node.setdefault('completionFlags', {})[completed] = True
        self.finish(kind='end', completion=dict(
            title=f'第三幕完 · {TITLES[self.route]}', scope='ACT', nextChapterId='EP09',
            pendingLabel='第四幕〈安度因的選擇〉· 敬請期待', policy='NO_SCORING',
        ), **fields)

    def settlement(self, key, amount, *effects):
        self.node.update(scoring='STORY_EFFECTS', completionEffects=dict(
            when=condition(key, False),
            effects=[core.points(amount), core.flag(key, True), *effects],
        ))

    def major(self, text, line, options):
        self.node['planDecisionOverride'] = dict(source=self.source, reason='依使用者提供的第三幕分支與結算。')
        self.question(text, line, options)

    def option_to(self, letter, text, code, effects=(), suffix='', when=None, exhaustion=False):
        option = self.option(letter, text, self.target(code, suffix), effects, when=when)
        if exhaustion:
            option['pointCostPolicy'] = 'ALLOW_EXHAUSTION'
        return option

    def sacred_flavor(self, ident, prompt, options, line):
        code = self.code
        actual = next(item for item in self.flavors if item['id'] == ident)
        assert actual['scene_id'] == code
        assert [(key,label,response) for key,label,response in options] == [
            (item['key'], item['label'], item['response']) for item in actual['options']]
        self.question(prompt, line, [
            self.option_to(key, label.replace('一路坐車有點累', '一路轉乘有點累'), code, suffix=f'_{ident}_{key}')
            for key, label, _ in options
        ], flavor=True)
        image = self.held
        for key, label, response in options:
            self.start_part(code, f'_{ident}_{key}', image)
            self.emit(f'「{label.replace("一路坐車有點累", "一路轉乘有點累")}」', line, role='奧莉薇雅')
            self.prose(response, line)
            self.finish_to(code, f'_{ident}_COMMON')
        self.start_part(code, f'_{ident}_COMMON', image)

    def sacred_trade(self, options, line):
        code = self.code
        church = code == 'SC05-A'
        successor = 'SC06-A' if church else 'SC05-B'
        deals = [
            self.option_to(key, label, successor, [core.points(-10), core.flag(S_TRADE, trade)],
                           exhaustion=True)
            for (key,label,_),trade in zip(options[:2], ('LIMITED','JOINT'))
        ]
        refuse = self.option_to('C', options[2][1], code, suffix='_RETRY')
        self.major('如何安排這筆交易？', line, deals + [refuse])
        self.start_part(code, '_RETRY', self.held)
        self.emit('「我無法接受無條件交付。若殿下願意，兩個經營方案都還可以談。」', line,
                  role='特使' if church else '卡拉')
        self.major('要採用哪項經營方案？', line, deals)

    def sacred(self):
        successors = {
            'SC02-A':'SC03-A','SC03-A':'SC04-A','SC04-A':'SC05-A','SC06-A':'SC06-C',
            'SC02-B':'SC03-B','SC03-B':'SC04-B','SC05-B':'SC06-C','SC06-C':'SC07-C',
        }
        for code, rows in self.parts.items():
            self.start_part(code)
            for offset, (line,row) in enumerate(rows):
                if row.startswith('**【固定資源事件'):
                    self.settlement(S_PAID,-40)
                    self.finish_to(code,'_AFTER_COMMISSION')
                    self.start_part(code,'_AFTER_COMMISSION',self.held,condition(S_PAID,True))
                    continue
                if row.startswith('**【固定收束'):
                    self.settlement(S_DELIVERED,15,core.flag(S_UNLOCK,True))
                    continue
                if ask := SACRED_ASK.match(row):
                    options = [SACRED_OPTION.fullmatch(value) for _,value in rows[offset+1:offset+4]]
                    options = [(m[1],m[2].strip('『』'),m[3]) for m in options if m]
                    if ask[1].startswith('F'):
                        assert len(options) == 3
                        self.sacred_flavor(ask[1],ask[2],options,line)
                        continue
                    if ask[1] == 'R01':
                        assert len(options) == 2
                        self.major(ask[2], line, [
                            self.option_to(letter,label,target,[core.flag(S_ROUTE,route)])
                            for (letter,label,_),(target,route) in zip(options,
                                (('SC02-A','CHURCH'),('SC02-B','FINLEY')))
                        ])
                    else:
                        assert len(options) == 3
                        self.sacred_trade(options,line)
                    break
                if not row.startswith('- **'):
                    self.prose(row,line)
            else:
                if code == 'SC07-C':
                    self.finish_act()
                else:
                    self.finish_to(successors[code])

    def world_questions(self, code, rows):
        ally = code == 'SC03-A'
        headers = [i for i,(_,row) in enumerate(rows) if WORLD_ASK.match(row)]
        assert len(headers) == 3
        self.emit_rows(rows[:headers[0]])
        if ally:
            # Confirm the upfront payment before any of the three questions.
            line = rows[headers[0]][0]
            self.major('是否接受艾拉提出的交換條件？', line, [
                self.option_to('A', '接受艾拉的條件。', code,
                    [core.points(-40),core.flag(W_PAID,True)], '_A1', exhaustion=True)
            ])
            self.start_part(code, '_A1', self.held, condition(W_PAID,True))
        for index, position in enumerate(headers):
            stop = headers[index+1] if index+1 < len(headers) else len(rows)
            line, row = rows[position]
            question = WORLD_ASK.match(row)
            body = rows[position+1:stop]
            reply = next(i for i, (_,r) in enumerate(body) if r.startswith('**正解對白'))
            failure = next(i for i, (_,r) in enumerate(body) if r.startswith('**錯誤結果'))
            options = [(m[1],m[2]) for _,r in body[:reply] if (m:=WORLD_OPTION.match(r))]
            assert [key for key,_ in options] == list('ABC')
            self.emit_rows([(n,r) for n,r in body[:reply] if not WORLD_OPTION.match(r)])
            solutions = [m[1] for _,r in body[:reply] if '**正解。**' in r and (m:=WORLD_OPTION.match(r))]
            assert len(solutions) == 1, (code, question[1])
            correct = solutions[0]
            suffix = '_' + question[1]
            self.major(WORLD_QUIZ_PROMPTS[question[1]], line, [
                self.option_to(letter,text,code,suffix=suffix + ('_PASS' if letter==correct else '_FAIL'))
                for letter,text in options
            ])
            image = self.held
            self.start_part(code,suffix+'_FAIL',image)
            self.emit_rows(body[failure+1:])
            self.node['completionFlags'] = {W_FAILED:True, W_ACTION:'UNAVAILABLE'}
            self.finish_to('SC03-FAIL')
            self.start_part(code,suffix+'_PASS',image)
            self.emit_rows(body[reply+1:failure])
            if index == 2:
                montage = ('幾封不署名的信，循著舊貴族的交情幾經轉手，最後把線索指向卡茲米爾。'
                           if ally else '赫碧沿著商路核對保人與地方往來。幾處消息合在一起，指向卡茲米爾。')
                self.prose(montage,line)
                promise = 'EP09_W3_AYLA_FAVOR_PROMISED' if ally else 'EP09_W3_HEBE_LONG_TERM_CONTACT'
                self.node['completionFlags'] = {W_INFO:True,'EP09_W3_NIELS_LOCATION':'KAZIMIR',promise:True}
                self.finish_to('SC04')

    def world_decision(self, code, rows):
        opening = code == 'SC02'
        marker = '主要選項 M01' if opening else '最終選項 M02'
        at = next(i for i,(_,row) in enumerate(rows) if marker in row)
        line,row = rows[at]
        self.emit_rows(rows[:at])
        pattern = WORLD_SOURCE_CHOICE if opening else WORLD_OPTION
        labels = [(m[1],m[2]) for _,r in rows[at+1:] if (m:=pattern.match(r))]
        assert [key for key,_ in labels] == list('ABC')
        values = ('AYLA','HEBE','FINLEY') if opening else ('INFORM_ALINDA','SELF_SEARCH','PRESSURE_KAZIMIR')
        self.major(row.split('｜')[1].rstrip('】'), line, [
            self.option_to(key,label,('SC03-' if opening else 'SC05-')+key,
                           [core.flag(W_SOURCE if opening else W_ACTION,value)],
                           when=condition(SEAL,True) if opening and key=='C' else None)
            for (key,label),value in zip(labels,values)
        ])

    def world_inform(self, rows):
        last = max(i for i,(_,row) in enumerate(rows) if row.startswith('**艾琳達：**'))
        self.emit_rows(rows[:last])
        self.node['completionFlags'] = {W_SUCCESS:True,'EP09_W3_ALINDA_INFORMED':True}
        self.finish_to('SC05-A','_TAIL_OTHER',conditionalNext=dict(
            when=condition(W_SOURCE,'AYLA'),next=self.target('SC05-A','_TAIL_AYLA')))
        image = self.held
        for suffix,target,alternate in (('_TAIL_AYLA','SC06-A1',None),('_TAIL_OTHER','SC06-A3',
              dict(when=condition(W_SOURCE,'HEBE'),next=self.target('SC06-A2')))):
            self.start_part('SC05-A',suffix,image)
            self.emit_rows(rows[last:last+1])
            self.finish_to(target,**({'conditionalNext':alternate} if alternate else {}))

    def world(self):
        for code, rows in self.parts.items():
            self.start_part(code)
            if code in ('SC02','SC04'):
                self.world_decision(code,rows)
            elif code in ('SC03-A','SC03-B'):
                self.world_questions(code,rows)
            elif code == 'SC05-A':
                self.world_inform(rows)
            elif code == 'SC07':
                # The final office conversation uses the already established setting.
                self.node['cg'] = self.images['01']
                at = next(i for i,(_,row) in enumerate(rows) if row=='### 失敗時')
                self.emit('夜深了，攝政書房裡只剩奧莉薇雅與芬利。',rows[0][0])
                self.emit_rows(rows[:at],condition(W_SUCCESS,True))
                self.emit_rows(rows[at+1:],condition(W_SUCCESS,False))
                self.finish_act()
            else:
                self.emit_rows(rows)
                if code == 'SC01':
                    self.finish_to('SC02')
                elif code == 'SC03-C':
                    self.node['completionFlags'] = {W_INFO:True,'EP09_W3_NIELS_LOCATION':'KAZIMIR'}
                    self.finish_to('SC04')
                else:
                    if code in WORLD_FAILURE_COSTS:
                        self.settlement(W_SELF if code=='SC05-B' else W_FRICTION,WORLD_FAILURE_COSTS[code])
                    self.finish_to('SC07')


def main():
    core.scenes.clear()
    ASSETS.clear()
    FLAGS.clear()
    event_flags()
    for route in TITLES:
        act = Act(route)
        if route == 'SACRED':
            act.sacred()
        else:
            act.world()
        assert act.used == set(act.images), (route,set(act.images)-act.used)
    chapter = ROOT/'content/episodes/ep09/chapter.json'
    pack = core.read(chapter)
    old = [s for s in pack['scenes'] if s['act'] != 'ACT03']
    for scene in old:
        if scene['act']=='ACT02' and (completion:=scene.get('completion')):
            route = 'SACRED' if '_S_' in scene['id'] else 'WORLD'
            completion.pop('pendingLabel',None)
            completion.update(nextSceneId=f'EP09_ACT03_SC01_{route[0]}',
                              nextLabel=f'第三幕〈{TITLES[route]}〉',continueLabel='進入第三幕')
    pack.update(version='1.3.0',scenes=old+core.scenes,
                source='使用者提供神聖線與世界線第一至三幕劇本及 CG 圖包。')
    core.write(chapter,pack)
    path = ROOT/'content/manifests/story.json'
    manifest = core.read(path)
    assert manifest['flags'][SEAL]['initial'] is False
    manifest['version'] = '0.27.0-ep09-act03'
    for key,value in FLAGS.items():
        manifest['flags'].setdefault(key,value)
    core.write(path,manifest)
    path = ROOT/'content/manifests/assets.json'
    core.write(path,[a for a in core.read(path) if not a['id'].startswith('EP09-ACT03-')]+ASSETS)
    path = ROOT/'content/characters/index.json'
    names = core.read(path)
    for key,name in core.ROLES.values():
        names.setdefault(key,name)
    core.write(path,names)
    print(len(core.scenes),'nodes',sum(len(s['segments']) for s in core.scenes),'segments',len(ASSETS),'CGs')


if __name__=='__main__':
    main()
    if (ROOT / 'content/sources/ep09/act04/sacred/asset-audit.json').exists():
        runpy.run_path(str(ROOT / 'scripts/import-ep09-act04.py'), run_name='__main__')
