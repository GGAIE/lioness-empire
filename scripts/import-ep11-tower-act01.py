"""Import the four EP11 Tower openings, including the approved rescue at the closed door."""
import hashlib
import re
import runpy
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
CONTENT = ROOT / 'content'
SOURCE = 'sources/ep11/act01/tower'
BASE = CONTENT / SOURCE
ART_ZIP = 'Lioness_Empire_EP11_Tower_ACT01_34CG_1080p_v1.1.zip'
VERSION = '0.42.1-ep12-death-xiii'
FILM = 'The Great Escape'
SUBROUTE = 'TOWER_SUBROUTE'
DESTINATIONS = {'A': 'OTTERDAM', 'B': 'KABAGANGDE', 'C': 'KALADIN_DROG', 'D': 'FEIERSTONE'}
RECEIPTS = {
    'A': 'EP11_TOWER_OTTERDAM_COUNCIL_GATHERING_READY',
    'B': 'EP11_TOWER_ROYAL_CONTACT_RESTORED',
    'C': 'EP11_TOWER_KALADIN_RUMOR_OF_FRAGMENTATION',
    'D': 'EP11_TOWER_ELIA_SAFEHOUSE_ESTABLISHED',
}
VERSES = {
    'A': ['通達人步步謹慎', '所盼望的遲延未得，令人心憂',
          '忠信的使者叫差他的人心裏舒暢', '謀士眾多，所謀乃成'],
    'B': ['到天一亮，上帝必幫助這城', '你們各人的重擔要互相擔當',
          '謀士多，人便安居', '王藉公平，使國堅定'],
    'C': ['我的幫助從何而來', '凡事盼望，凡事忍耐',
          '快快地聽，慢慢地說', '將事察清乃君王的榮耀'],
    'D': ['你躺臥，睡得香甜', '喜樂的心乃是良藥',
          '人心籌算自己的道路', '滿了一把，得享安靜'],
}
NEW_CHARACTERS = {'ELIA': '艾莉', 'EP11_TOWER_RESIDENT': '居民', 'EP11_TOWER_LORD': '一位領主'}
SPEAKERS = {
    '奧莉薇雅': 'OLIVIA', '芬利': 'FINLEY', '艾莉西亞': 'ALYSSIA', '艾拉': 'ELLA',
    '艾琳達': 'ALINDA', '塔瑪拉': 'TAMARA', '卡拉': 'KARA', '蘇菲': 'SOPHIE',
    **{name: key for key, name in NEW_CHARACTERS.items()},
}
ep11 = runpy.run_path(str(ROOT / 'scripts/import-ep11-act01.py'), run_name='ep11_shared')
read, write, rows, manifest_hashes, eq, every, either = (
    ep11[name] for name in ('read', 'write', 'rows', 'manifest_hashes', 'eq', 'every', 'either')
)


def flag(key, value):
    return eq('flags.' + key, value)


def entry(branch):
    return f'EP11_TOWER_{branch}_ACT01_SC01'


def scenes_and_assets():
    contract = read(BASE / 'scene_contract.json')['scenes']
    source_checksums = manifest_hashes(BASE / 'MANIFEST.sha256')
    for name in ('scene_contract.json', '01_FULL_SCRIPT_ZH.md', 'cg_manifest.csv'):
        assert hashlib.sha256((BASE / name).read_bytes()).hexdigest() == source_checksums[name], name
    titles = dict(re.findall(r'^### (EP11_\w+)｜(.+)$',
                             (BASE / '01_FULL_SCRIPT_ZH.md').read_text(encoding='utf-8-sig'), re.M))
    script = (BASE / 'reader-script.md').read_text(encoding='utf-8-sig')
    sections = dict(re.findall(r'^## (EP11_\w+)\n(.*?)(?=^## |\Z)', script, re.M | re.S))
    assert list(sections) == [s['scene_id'] for s in contract] == list(titles)
    expected = {cg for s in contract for cg in s['cg_ids']}
    assert {r['cg_id'] for r in rows(BASE / 'cg_manifest.csv')} == expected
    art_rows = rows(BASE / 'art-cg_manifest.csv')
    assert len(art_rows) == 34 and {r['cg_id'] for r in art_rows} == expected
    art_checksums = manifest_hashes(BASE / 'art-MANIFEST.sha256')
    assets, scenes, art_ids = [], [], set()
    for row in art_rows:
        filename = Path(row['file_path']).name
        cg, variant = row['cg_id'], row['variant']
        assert cg.startswith(row['scene_id'] + '_CG')
        assert variant in (('SACRED', 'WORLD') if row['scene_id'] == entry('A') else ('',))
        cg_id = f'{cg}_{variant}' if variant else cg
        assert filename == cg_id + '.png' and cg_id not in art_ids, row
        art_ids.add(cg_id)
        path = 'assets/cg/ep11/act01/tower/' + filename
        data = (ROOT / path).read_bytes()
        assert hashlib.sha256(data).hexdigest() == art_checksums[row['file_path']], filename
        assert data[16:24] == bytes.fromhex('0000078000000438'), filename
        frame = '全景' if row['type'] == 'establishing' else '近景'
        receiver = {'SACRED': ' · 艾莉西亞', 'WORLD': ' · 艾拉'}.get(variant, '')
        assets.append(dict(id=cg_id, type='cg', status='APPROVED', source=ART_ZIP, src=path,
                           label=f"{titles[row['scene_id']]} · {frame}{receiver}"))

    used = set()
    for spec in contract:
        sid = spec['scene_id']
        branch = spec['route'][-1]
        number = int(sid[-2:])
        text = sections[sid]
        beats = re.findall(r'^### (CG\d+(?:_(?:SACRED|WORLD))?)\n(.*?)(?=^### |\Z)', text, re.M | re.S)
        assert {sid + '_' + key.split('_')[0] for key, _ in beats} == set(spec['cg_ids']), sid
        assert spec['pov'] == 'OLIVIA' and not spec['has_effective_choice']
        scene = dict(
            id=sid, chapter='EP11', act='ACT01', sceneNumber=number,
            title=titles[sid], pov='OLIVIA', cast=['OLIVIA'], kind='narrative',
            status='DRAFT', playback='READER', scoring='NONE', source=SOURCE + '/reader-script.md',
            version='1.0.0', planNodeId='EP11_ACT01', availableWhen=flag(SUBROUTE, DESTINATIONS[branch]),
            entryTarot='TOWER', directoryVisibleWhenLocked=True, requirePositivePoliticalPoints=True,
            bgm=(['BGM_DANCE', 'BGM_DANCE', 'BGM_MOTIF', 'BGM_MOTIF'] if branch == 'D' else
                 ['BGM_MOTIF', 'BGM_LEDGER', 'BGM_LEDGER', 'BGM_MOTIF'])[number-1],
            segments=[], choices=[],
            presentation=dict(fit='contain', focusX=50, focusY=50, zoom=1, panX=0, fadeMs=700),
            knowledge=dict(knows=['本場已知的前情與當下事件。'],
                           withheld=['尚未核實的戰況及未發生的續篇。']),
        )
        for beat, body in beats:
            cg_id = sid + '_' + beat
            assert cg_id in art_ids and cg_id not in used, cg_id
            used.add(cg_id)
            variant = beat.split('_')[-1] if '_' in beat else ''
            lines = body.strip().splitlines()
            assert lines
            for index, line in enumerate(lines):
                row = dict(id=f'L{len(scene["segments"])+1:03}', kind='narration',
                           visual='SCENE', text=line)
                if spoken := re.fullmatch(r'([^：]+)：(「.+」)', line):
                    name, dialogue = spoken.groups()
                    speaker = SPEAKERS[name]
                    row.update(kind='dialogue', speaker=speaker, speakerLabel=name, text=dialogue)
                    if speaker not in scene['cast']:
                        scene['cast'].append(speaker)
                if variant:
                    row['when'] = eq('politicalRoute', variant)
                if index == 0:
                    row['cg'] = cg_id
                scene['segments'].append(row)
        if sid == entry('A'):
            # Save schema needs one unconditional line. It follows both
            # paired reception CGs, inheriting whichever was actually shown.
            shared = '奧莉薇雅伸手將溫熱的杯子攏在掌心。'
            scene['segments'].append(dict(id=f'L{len(scene["segments"])+1:03}',
                                          kind='narration', visual='SCENE', text=shared))
        if number == 4:
            scene.update(kind='end', completionFlags={RECEIPTS[branch]: True}, completion=dict(
                scope='ACT', title='第一幕完 · ' + FILM, nextChapterId='EP11',
                policy='NO_SCORING', pendingLabel='第二幕 · 敬請期待',
            ))
        else:
            scene['next'] = sid[:-2] + f'{number+1:02}'
        scenes.append(scene)
    assert used == art_ids
    return scenes, assets


def main():
    scenes, assets = scenes_and_assets()
    chapter_path = CONTENT / 'episodes/ep11/chapter.json'
    chapter = read(chapter_path)
    chapter['scenes'] = [s for s in chapter['scenes'] if not s['id'].startswith('EP11_TOWER_')] + scenes
    chapter['source'] = '第十一章三條路線第一幕，含高塔線四個分支及 CG v1.1。'
    write(chapter_path, chapter)

    path = CONTENT / 'episodes/ep10/chapter.json'
    ep10 = read(path)
    by_id = {s['id']: s for s in ep10['scenes']}

    def link(scene, branch):
        end = scene.setdefault('completion', {})
        end.update(title='第十章完 · ' + ('The Last Stand' if branch == 'D' else 'The Road'),
                   scope='CHAPTER', nextChapterId='EP11', nextSceneId=entry(branch),
                   policy='NO_SCORING', nextLabel=f'第十一章 · 第一幕〈{FILM}〉',
                   continueLabel='進入第十一章')
        end.pop('pendingLabel', None)

    teleported = by_id['EP10_TOWER_ACT05_B_SC03_B1_COMMON']
    link(teleported, 'A')
    teleported['completionFlags'] = {SUBROUTE: DESTINATIONS['A']}

    flight = by_id['EP10_TOWER_ACT05_A_SC03_A1_COMMON']
    link(flight, 'B')
    flight['completion']['nextVariants'] = [
        dict(when=flag(SUBROUTE, DESTINATIONS['C']), next=entry('C')),
    ]
    flight['settlements'] = [
        dict(when=flag('EP10_TOWER_ACT04_ESCAPE_DEST', previous),
             effects=[dict(type='flag', key=SUBROUTE, value=DESTINATIONS[branch])])
        for previous, branch in [('KABAGANDE', 'B'), ('KALADIN_DROG', 'C')]
    ]

    closed_door = by_id['EP10_TOWER_ACT02_C_SC03']
    closed_door.pop('specialEnding', None)
    link(closed_door, 'D')
    closed_door.update(requirePositivePoliticalPoints=True, completionFlags={
        'TOWER_DELAY_SOURCE': 'NONE', 'TOWER_DELAY_SECURED': False,
        'SHALIA_SACRIFICE': False, 'OLIVIA_CAPTURED': False, SUBROUTE: DESTINATIONS['D'],
    })
    write(path, ep10)

    path = CONTENT / 'manifests/story.json'
    manifest = read(path)
    manifest['version'] = VERSION
    ep11_chapter = next(c for c in manifest['chapters'] if c['id'] == 'EP11')
    gates = [
        predicate for predicate in ep11_chapter['entryWhen']['any']
        if eq('tarotRoute', 'TOWER') not in predicate['all']
    ]
    gates.append(every(eq('tarotRoute', 'TOWER'),
                       either(eq('politicalRoute', 'SACRED'), eq('politicalRoute', 'WORLD'))))
    ep11_chapter['entryWhen'] = either(*gates)
    manifest['flags'][SUBROUTE] = dict(initial='UNSET', description='高塔線十章最終撤離結果，決定十一章接續地點。')
    for outcome in RECEIPTS.values():
        manifest['flags'][outcome] = dict(initial=False, description='第十一章高塔線第一幕已演出的情勢。')
    manifest['flags']['EP10_TOWER_ACT02_XIII_COMMITTED']['description'] = '舊版關門死神結局已結算的相容紀錄。'
    write(path, manifest)

    path = CONTENT / 'endings/rules.json'
    endings = read(path)
    next(e for e in endings if e['id'] == 'ARCANA_13')['reason'] = '啡爾斯敦分支接續第十一章。第十二章的死神結局依第十一章終局快照結算。'
    write(path, endings)

    path = CONTENT / 'manifests/assets.json'
    write(path, [a for a in read(path) if not a['id'].startswith('EP11_TOWER_')] + assets)
    path = CONTENT / 'characters/index.json'
    write(path, read(path) | NEW_CHARACTERS)
    path = ROOT / 'packages/narrative-core/act-titles.json'
    write(path, read(path) | {'EP11_ACT01_TOWER': FILM})
    path = ROOT / 'packages/narrative-core/scene-scriptures.json'
    scriptures = read(path)
    sections = scriptures['sections']
    verses = {v['text']: v for group in sections.values() for v in group.values()}
    for scene in scenes:
        branch = scene['id'].split('_')[2]
        n = scene['sceneNumber']
        sections.setdefault(f'EP11_ACT01_SC{n:02}', {})[scene['title']] = verses[VERSES[branch][n-1]]
    write(path, scriptures)
    print(f'EP11 Tower ACT01: {len(scenes)} scenes and {len(assets)} verified CGs.')
    if (CONTENT / 'sources/ep11/act02/tower/scene_contract.json').is_file():
        runpy.run_path(str(ROOT / 'scripts/import-ep11-act02.py'), run_name='__main__')


if __name__ == '__main__':
    main()
