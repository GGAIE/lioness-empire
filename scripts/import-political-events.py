"""Build the 16 authored political events from their approved data and art archives."""
import argparse
import hashlib
import json
import re
import runpy
from pathlib import Path
from zipfile import ZipFile

ROOT = Path(__file__).resolve().parents[1]
CONTENT = ROOT / 'content'
SOURCE = CONTENT / 'sources/political-events'
CHAPTER = 'POLITICAL_EVENTS'
VERSION = '0.54.0-political-events'
PACKS = {
    'Common_01_03': (1, 3),
    'Common_04_06': (4, 6),
    'Common_07_09': (7, 9),
    'Common_10_Crisis': (10, 10),
    'World_11_13': (11, 13),
    'Sacred_14_16': (14, 16),
}
SHARED = runpy.run_path(str(ROOT / 'scripts/import-ep12-tower-preview.py'), run_name='import_helpers')
read, write, csv_rows, copy_verified = (
    SHARED[key] for key in ('read', 'write', 'csv_rows', 'copy_verified')
)
SPEAKERS = {
    '芬利': 'FINLEY', '奧莉維亞': 'OLIVIA', '塔瑪拉': 'TAMARA', '艾琳達': 'ALINDA',
    '米耶爾': 'MIYER', '商會代表': 'MERCHANT_DELEGATE',
    '麵包商代表': 'RPE_BAKER_DELEGATE', '貴族使者': 'RPE_NOBLE_ENVOY',
    '地方官': 'RPE_LOCAL_OFFICIAL', '工匠代表': 'RPE_ARTISAN_DELEGATE',
    '商人': 'EP11_TOWER_MERCHANT', '居民代表': 'LOCAL_DELEGATE',
    '安置官': 'RPE_RELIEF_OFFICIAL', '軍務使者': 'RPE_MILITARY_ENVOY',
    '家族使者': 'RPE_ALONIS_ENVOY', '地方代表': 'LOCAL_DELEGATE',
}
NEW_ROLES = {id: label for label, id in SPEAKERS.items() if id.startswith('RPE_')}

# Use the reader's existing scripture edition and references for the scene headings.
VERSES = (
    ('那地上的窮人永不斷絕', '先坐下算計花費', '富戶窮人在世相遇'),
    ('在城門口與本地的長老同坐', '但鄰舍來到，就察出實情', '都要按公義判斷'),
    ('你們當站在路上察看', '不先坐下算計花費', '房屋都必有人建造'),
    ('你的話是我腳前的燈', '但要凡事察驗', '你們各人的重擔要互相擔當'),
    ('叩門，就給你們開門', '快快地聽，慢慢地說', '不可對鄰舍說：去吧，明天再來'),
    ('交給驛卒傳到王的各省', '將事察清乃君王的榮耀', '按公義的審判判斷百姓'),
    ('將飄流的窮人接到你家中', '你們各人的重擔要互相擔當', '我們行善，不可喪志'),
    ('充滿各樣美好寶貴的財物', '貪愛豐富的，也不因得利益知足', '各人要隨本心所酌定的'),
    ('清早起來', '聽勸言的，卻有智慧', '各人必擔當自己的擔子'),
    ('平安了！平安了！其實沒有平安', '計謀都憑籌算立定', '事情的終局強如事情的起頭'),
    ('在城門口與本地的長老同坐', '取歷史來，念給他聽', '都要按公義判斷'),
    ('使他將所看見的述說', '但鄰舍來到，就察出實情', '我們各人必要將自己的事在上帝面前說明'),
    ('我要說出古時的謎語', '智慧人的耳求知識', '我們要受更重的判斷'),
    ('我若展開清晨的翅膀', '未曾聽完先回答的', '但要凡事察驗'),
    ('各歸自己的纛下', '先坐下算計花費', '殷勤籌劃的，足致豐裕'),
    ('二人若不同心，豈能同行呢', '快快地聽，慢慢地說', '爭戰有時，和好有時'),
)


def read_text():
    text = (SOURCE / 'reader-script.txt').read_text(encoding='utf-8-sig')
    groups = re.split(r'^\[(RPE\d{2})\]\s*$', text, flags=re.M)
    assert not groups[0].strip()
    lines = {id: [line for line in body.splitlines() if line.strip()]
             for id, body in zip(groups[1::2], groups[2::2])}
    assert len(lines) == 16 and all(len(group) == 9 for group in lines.values())
    return lines


def threshold(raw):
    if raw == '無數值門檻':
        return {}
    unit, bound, value = re.fullmatch(r'(UR|PS) (>=|<=) (\d+)', raw).groups()
    return {'threshold': dict(resource={'UR': 'unrest', 'PS': 'politicalPoints'}[unit],
                              comparison={'<=': 'MAXIMUM', '>=': 'MINIMUM'}[bound],
                              value=int(value))}


def scene(event, number, lines, artwork, *, choice=None):
    id, route = event['id'], event['route'].upper()
    numbers = [1, 2, 3] if number == 1 else [4, 5, 6] if number == 2 else [7 + 'ABC'.index(choice)]
    name = id + f'_SC{number:02}' + (f'_{choice}' if choice else '')
    segments = []
    cast = ['OLIVIA']
    for index in numbers:
        text = lines[index - 1]
        cg = f'{id}_CG{index:02}'
        segment = dict(id=f'L{index:02}', kind='narration', visual='SCENE', text=text, cg=cg)
        label, sep, speech = text.partition('：')
        if sep and label in SPEAKERS:
            role = SPEAKERS[label]
            segment.update(kind='dialogue', speaker=role, speakerLabel=label, text=f'「{speech}」')
            if role not in cast:
                cast.append(role)
        segments.append(segment)
    node = dict(
        id=name, chapter=CHAPTER, act=id, sceneNumber=number, politicalEventId=id,
        title=event['title'], pov='OLIVIA', cast=cast,
        kind={1: 'narrative', 2: 'choice', 3: 'end'}[number],
        playback='READER', scoring='STORY_EFFECTS' if number == 2 else 'NONE',
        status='DRAFT', version='1.0.0', source='sources/political-events/reader-script.txt',
        knowledge=dict(knows=['本次呈報及現場已可查證的情況。'], withheld=[]),
        cg=segments[0]['cg'], bgm='BGM_LEDGER' if id != 'RPE10' else 'BGM_UNCLAIMED',
        choices=[], segments=segments,
        presentation=dict(fit='contain', focusX=50, focusY=50, zoom=1, panX=0, fadeMs=450),
    )
    assert all(segment['cg'] in artwork for segment in segments)
    if route != 'COMMON':
        node['availableWhen'] = dict(path='politicalRoute', op='eq', value=route)
    if number == 1:
        node['next'] = id + '_SC02'
    elif number == 2:
        assert [item['id'] for item in event['choices']] == list('ABC')
        assert any(item['ps_delta'] >= 0 for item in event['choices'])
        for option in event['choices']:
            key = option['id']
            assert option['result_cg'] == f"{id}_CG{7 + 'ABC'.index(key):02}"
            effects = []
            if option['ps_delta']:
                effects.append(dict(type='points', delta=option['ps_delta']))
            if option['ur_delta']:
                effects.append(dict(type='unrest', delta=option['ur_delta'], clamp=True))
            node['choices'].append(dict(id=key, text=option['label'], next=f'{id}_SC03_{key}', effects=effects))
    return node


def import_pack(downloads, group, first, last):
    prefix = f'Lioness_Empire_RPE_{group}'
    ids = {f'RPE{i:02}' for i in range(first, last + 1)}
    folder = SOURCE / group
    script_file = downloads / f'{prefix}_Startup_v1.0.zip'
    art_file = downloads / f'{prefix}_{9 * len(ids)}CG_1080p_v1.0.zip'
    assets, sums = {}, set()
    with ZipFile(script_file) as script, ZipFile(art_file) as art:
        index = json.loads(script.read('event_index.json'))
        assert len(index) == len(ids) and {item['id'] for item in index} == ids
        original = script.read('cg_manifest.csv')
        expected = {row['cg_id']: row for row in csv_rows(original)}
        art_manifest = art.read('cg_manifest.csv')
        rows = csv_rows(art_manifest)
        assert len(rows) == len(expected) == 9 * len(ids)
        assert {row['cg_id'] for row in rows} == set(expected)
        assert sorted(name for name in art.namelist() if name.endswith('.png')) == sorted(row['path'] for row in rows)
        for row in rows:
            cg, id, file = row['cg_id'], row['event_id'], row['path']
            assert id in ids and re.fullmatch(id + r'_CG0[1-9]', cg)
            assert file == f'cg/{cg}.png'
            assert all(row[key] == expected[cg][key] for key in
                       ('event_id', 'sc', 'branch', 'filename', 'path', 'width', 'height', 'scene'))
            data = art.read(file)
            if row.get('bytes'):
                assert len(data) == int(row['bytes'])
            assert data[:8] == b'\x89PNG\r\n\x1a\n' and data[16:24] == bytes.fromhex('0000078000000438')
            digest = hashlib.sha256(data).hexdigest()
            assert digest == row['sha256'] and digest not in sums, cg
            sums.add(digest)
            path = f'assets/cg/political-events/{id}/{cg}.png'
            copy_verified(ROOT / path, data)
            assets[cg] = dict(id=cg, type='cg', src=path, label=row['scene'], status='APPROVED', source=art_file.name)
        for name in ['integration.md', 'event_index.json', 'cg_manifest.csv', *(f'events/{id}.md' for id in sorted(ids))]:
            copy_verified(folder / name, script.read(name))
        copy_verified(folder / 'art-cg_manifest.csv', art_manifest)
    return index, assets, sums


def main(downloads):
    lines = read_text()
    assets, hashes, events, scenes = {}, set(), [], []
    for group, (first, last) in PACKS.items():
        index, images, sums = import_pack(downloads, group, first, last)
        assert not hashes & sums, 'Image content duplicated between packs'
        hashes.update(sums)
        assets.update(images)
        for event in index:
            id = event['id']
            assert event['sc_count'] == 3 and event['cg_count'] == 9
            assert not event['repeat'] and event['clear_delta'] == 0
            events.append(dict(
                id=id, title=event['title'], route=event['route'].upper(),
                firstChapter=event['ep_min'], lastChapter=event['ep_max'],
                entry=id + '_SC01', decision=id + '_SC02',
                **threshold(event['condition']), **({'crisis': True} if id == 'RPE10' else {}),
            ))
            scenes.extend([scene(event, number, lines[id], images) for number in (1, 2)])
            scenes.extend([scene(event, 3, lines[id], images, choice=key) for key in 'ABC'])

    assert len(assets) == 144 and len(scenes) == 80 and len(events) == 16
    names_path = CONTENT / 'characters/index.json'
    names = read(names_path) | NEW_ROLES
    assert all(role in names for node in scenes for role in node['cast'])
    write(names_path, names)
    chapter_path = CONTENT / 'episodes/political-events/chapter.json'
    chapter_path.parent.mkdir(parents=True, exist_ok=True)
    write(chapter_path, dict(schemaVersion=1, id=CHAPTER, status='DRAFT', version='1.0.0',
                             source='依作者核准大綱改寫的十六篇政務事件。', scenes=scenes))
    asset_path = CONTENT / 'manifests/assets.json'
    write(asset_path, [asset for asset in read(asset_path) if asset['id'] not in assets] + list(assets.values()))
    path = CONTENT / 'manifests/story.json'
    manifest = read(path)
    manifest.update(version=VERSION, politicalEvents=events)
    manifest['chapters'] = [chapter for chapter in manifest['chapters'] if chapter['id'] != CHAPTER]
    manifest['chapters'].append(dict(id=CHAPTER, title='隨機政治事件', libraryOnly=True,
                                     status='DRAFT_AVAILABLE', file='episodes/political-events/chapter.json'))
    write(path, manifest)
    verse_file = ROOT / 'packages/narrative-core/scene-scriptures.json'
    verses = read(verse_file)
    sections = verses['sections']
    existing = {verse['text']: verse for group in sections.values() for verse in group.values()}
    for node in scenes:
        number = node['sceneNumber']
        event_index = int(node['politicalEventId'][3:]) - 1
        key = f"{CHAPTER}_{node['act']}_SC{number:02}"
        sections.setdefault(key, {})[node['title']] = existing[VERSES[event_index][number - 1]]
    write(verse_file, verses)
    print(len(events), 'events,', len(assets), 'verified 1080p CGs,',
          sum(len(node['segments']) for node in scenes), 'segments')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('downloads', type=Path)
    main(parser.parse_args().downloads)
