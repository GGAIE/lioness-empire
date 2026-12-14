"""Import the supplied EP11 Star and Chariot opening acts and connect their EP10 saves."""
import csv
import hashlib
import re
import runpy
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
CONTENT = ROOT / 'content'
BASE = CONTENT / 'sources/ep11/act01'
VERSION = '0.41.0-ep11-act01'
FILMS = {'chariot': 'A Few Good Men', 'star': 'About Time'}
WORLDLINES = {'chariot': 'WORLD', 'star': 'SACRED'}
ART_ARCHIVES = {
    'chariot': 'Lioness_Empire_EP11_Chariot_ACT01_24CG_1080p_v0.1.zip',
    'star': 'Lioness_Empire_EP11_Star_ACT01_CG_v0.1.zip',
}
BGM = {
    'chariot': ['BGM_DANCE', 'BGM_MOTIF', 'BGM_LEDGER', 'BGM_DANCE',
                'BGM_LEDGER', 'BGM_MOTIF', 'BGM_MOTIF', 'BGM_DANCE'],
    'star': ['BGM_LEDGER', 'BGM_MOTIF', 'BGM_MOTIF', 'BGM_DANCE'],
}
VERSES = {
    'chariot': ['各樣事務成就都有時候和定理', '哀慟的人有福了',
                '將事察清乃君王的榮耀', '靈巧像蛇，馴良像鴿子',
                '謀士眾多，人便得勝', '事情的終局強如事情的起頭',
                '照家譜計算', '你們各人的重擔要互相擔當'],
    'star': ['家室、宗族、人名的數目', '所盼望的遲延未得，令人心憂',
             '萬事之理，離我甚遠', '忠信的使者叫差他的人心裏舒暢'],
}
NEW_ROLES = {
    '將領': 'EP11_STAR_ORDER_OFFICER',
    '另一名將領': 'EP11_STAR_SECOND_ORDER_OFFICER',
    '盜賊': 'EP11_CHARIOT_BANDIT',
    '阿拉卡・布魯克': 'ALAKA',
}
core = runpy.run_path(str(ROOT / 'scripts/import-ep10-act03.py'), run_name='ep11_builder')
read, write, eq, every, either = (core[k] for k in ('read', 'write', 'eq', 'every', 'either'))
ROLES = core['ROLES']
ROLES.update(NEW_ROLES)
ROLES.update({
    '奧莉維亞': 'OLIVIA', '艾拉（畫外）': 'ELLA',
    '盜賊餘黨': NEW_ROLES['盜賊'], '魔法守衛': 'MAGIC_GUARD',
    '侍從': 'PALACE_ATTENDANT', '王宮侍從': 'PALACE_ATTENDANT',
})


def rows(path):
    with path.open(encoding='utf-8-sig', newline='') as stream:
        return list(csv.DictReader(stream))


def manifest_hashes(path):
    return {
        filename: digest
        for digest, filename in (
            line.split(maxsplit=1)
            for line in path.read_text(encoding='utf-8-sig').splitlines()
            if line.strip()
        )
    }


class Builder(core['Builder']):
    def __init__(self, route):
        self.route = route
        self.directory = BASE / route
        self.source = f'sources/ep11/act01/{route}/01_FULL_SCRIPT_ZH.md'
        self.gate = eq('politicalRoute', WORLDLINES[route])
        self.nodes, self.shots = [], []
        self.held = self.pending = None
        self.images = {}
        script_hashes = manifest_hashes(self.directory / 'MANIFEST.sha256')
        for name in ['01_FULL_SCRIPT_ZH.md', 'scene_contract.json', 'cg_manifest.csv'] + (
            ['scenes.json'] if route == 'chariot' else []
        ):
            assert hashlib.sha256((self.directory / name).read_bytes()).hexdigest() == script_hashes[name], name
        art_hashes = manifest_hashes(self.directory / 'art-MANIFEST.sha256')
        expected = {row['cg_id']: row for row in rows(self.directory / 'cg_manifest.csv')}
        confirmed = {row['cg_id']: row for row in rows(self.directory / 'art-cg_manifest.csv')}
        assert expected.keys() == confirmed.keys(), route
        for cg_id, record in expected.items():
            filename = record['filename']
            assert (cg_id == record['scene_id'] + '_CG' + cg_id.rsplit('_CG', 1)[1]
                    and filename == cg_id + '.png'
                    and confirmed[cg_id]['filename'] == filename
                    and confirmed[cg_id]['scene_id'] == record['scene_id']), record
            path = f'assets/cg/ep11/act01/{route}/{filename}'
            data = (ROOT / path).read_bytes()
            assert hashlib.sha256(data).hexdigest() == art_hashes['cg/' + filename], filename
            assert data[16:24] == bytes.fromhex('0000078000000438'), filename
            prompt = record.get('title')
            self.images[cg_id] = {
                'id': cg_id, 'title': prompt or filename, 'path': path,
            }
        self.audit = {'archive': ART_ARCHIVES[route]}

    def start(self, suffix='', req=None):
        self.pending = None
        number = int(self.sc.rsplit('_SC', 1)[1])
        self.node = dict(
            id=self.sc + suffix, chapter='EP11', act='ACT01', sceneNumber=number,
            title=self.title, pov=self.pov, cast=[self.pov], kind='narrative',
            status='DRAFT', playback='READER', scoring='NONE', source=self.source,
            version='1.0.0', planNodeId='EP11_ACT01', availableWhen=self.gate,
            entryTarot=self.route.upper(), directoryVisibleWhenLocked=True,
            requirePositivePoliticalPoints=True, segments=[], choices=[],
            bgm=BGM[self.route][number-1],
            presentation=dict(fit='contain', focusX=50, focusY=50, zoom=1, panX=0, fadeMs=700),
            knowledge=dict(knows=['本場已知的前情與當下事件。'],
                           withheld=['未確認的責任與後續結局。']),
        )
        if self.held:
            self.node['cg'] = self.held

    def line(self, text):
        if text == '【FADE OUT】':
            self.emit(' ', visual='BLACK', kind='caption')
        elif text == '【無對白】':
            return
        else:
            self.raw(text.removeprefix('【旁白】').replace('艾拉／畫外：', '艾拉（畫外）：'))

    def beat(self, cg_id, cast):
        assert cg_id.startswith(self.sc + '_CG'), cg_id
        self.cue(cg_id)
        for role in cast:
            if role == '匿名高階將領群像':
                continue
            who = ROLES[role]
            if who not in self.node['cast']:
                self.node['cast'].append(who)

    def close_act(self):
        pending = '續篇 · 聖安奴的鐘聲 · 敬請期待' if self.route == 'star' else '第二幕 · 敬請期待'
        self.close(None, kind='end', completion=dict(
            scope='ACT', title='第一幕完 · ' + FILMS[self.route], nextChapterId='EP11',
            policy='NO_SCORING', pendingLabel=pending,
        ))


def chariot():
    builder = Builder('chariot')
    contract = read(builder.directory / 'scene_contract.json')
    choices = {choice['id']: choice for choice in contract['choices']}
    assert not contract['gameplay_writes']
    for scene in read(builder.directory / 'scenes.json'):
        builder.pov = 'FINLEY' if scene['pov'].startswith('Finley') else 'OLIVIA'
        builder.begin(scene['id'], scene['title'])
        for beat in scene['beats']:
            if beat['cg_id'].endswith('_SC05_CG15'):
                builder.finish(next=builder.sc + '_OLIVIA')
                builder.pov = 'OLIVIA'
                builder.start('_OLIVIA')
            builder.beat(beat['cg_id'], beat['cast'])
            for block in beat['blocks']:
                if block['type'] == 'line':
                    builder.line(block['text'])
                else:
                    assert block['type'] == 'choice', block
                    choice = choices.pop(block['id'])
                    assert (choice['owner'] == 'Olivia' and choice['type'] == 'flavor'
                            and choice['scene_id'] == builder.sc and choice['cg_id'] == builder.held
                            and not choice['effects']), choice
                    builder.menu(choice['id'], [
                        dict(id=option['id'], label=option['text'], response=[option['response']])
                        for option in choice['options']
                    ])
        if scene['next'] == contract['exit']:
            builder.close_act()
        else:
            builder.close(scene['next'])
    assert not choices
    return builder


def star():
    builder = Builder('star')
    contract = read(builder.directory / 'scene_contract.json')
    assert not contract['choices'] and not contract['effects']
    for scene in contract['scenes']:
        assert not scene['choices']
        builder.pov = scene['pov']
        builder.begin(scene['scene_id'], scene['title'])
        for beat in scene['segments']:
            builder.beat(beat['cg_id'], beat['cast'])
            for line in beat['text']:
                builder.line(line)
        if scene['next_scene_id']:
            builder.close(scene['next_scene_id'])
        else:
            builder.line('【FADE OUT】')
            builder.close_act()
    return builder


def main():
    builders = [chariot(), star()]
    nodes = [node for builder in builders for node in builder.nodes]
    assets = [asset for builder in builders for asset in builder.entries()]
    manifest_path = CONTENT / 'manifests/story.json'
    manifest = read(manifest_path)
    ch = next(ch for ch in manifest['chapters'] if ch['id'] == 'EP11')
    chapter_file = 'episodes/ep11/chapter.json'
    entry = {builder.route: builder.nodes[0]['id'] for builder in builders}
    ch.update(
        title='The Show Must Go On', subtitle='母獅加冕',
        status='DRAFT_AVAILABLE', file=chapter_file, entry=entry['chariot'], entryAfter='EP10',
        entryWhen=either(*(every(builder.gate, eq('tarotRoute', builder.route.upper()))
                           for builder in builders)),
        readingEntryWhen=every(eq('tarotRoute', 'NONE'), either(*(b.gate for b in builders))),
    )
    manifest['version'] = VERSION

    previous_path = CONTENT / 'episodes/ep10/chapter.json'
    previous = read(previous_path)
    for route, last_scene in [('chariot', 'EP10_CHARIOT_ACT05_SC07'),
                              ('star', 'EP10_STAR_ACT05_SC09')]:
        end = next(s['completion'] for s in previous['scenes'] if s['id'] == last_scene)
        end.update(
            title='第十章完 · ' + end['title'].split(' · ', 1)[1],
            scope='CHAPTER', nextChapterId='EP11', nextSceneId=entry[route],
            nextLabel=f'第十一章 · 第一幕〈{FILMS[route]}〉', continueLabel='進入第十一章',
        )
        end.pop('pendingLabel', None)

    write(CONTENT / chapter_file, dict(
        schemaVersion=1, id='EP11', version='1.0.0', status='DRAFT',
        source='星星線及戰車線第一幕完整劇本 v1.0 配 CG v0.1。', scenes=nodes,
    ))
    write(previous_path, previous)
    write(manifest_path, manifest)
    asset_path = CONTENT / 'manifests/assets.json'
    old = [a for a in read(asset_path) if not re.match(r'EP11_(STAR|CHARIOT)_ACT01_', a['id'])]
    write(asset_path, old + assets)
    names = CONTENT / 'characters/index.json'
    write(names, read(names) | {pid: label for label, pid in NEW_ROLES.items()})
    titles_path = ROOT / 'packages/narrative-core/act-titles.json'
    titles = read(titles_path)
    titles.update({f'EP11_ACT01_{WORLDLINES[r]}': film for r, film in FILMS.items()})
    write(titles_path, titles)
    scripture_path = ROOT / 'packages/narrative-core/scene-scriptures.json'
    scripture = read(scripture_path)
    sections = scripture['sections']
    verses = {v['text']: v for group in sections.values() for v in group.values()}
    for builder in builders:
        for s in builder.nodes:
            n = s['sceneNumber']
            sections.setdefault(f'EP11_ACT01_SC{n:02}', {})[s['title']] = verses[VERSES[builder.route][n-1]]
    write(scripture_path, scripture)
    print(f'EP11 Star and Chariot ACT01: {len(nodes)} playable nodes, {len(assets)} verified CGs.')
    if (BASE / 'tower/reader-script.md').is_file():
        runpy.run_path(str(ROOT / 'scripts/import-ep11-tower-act01.py'), run_name='__main__')


if __name__ == '__main__':
    main()
