"""Verify the supplied packs and import the five Tower epilogues for free reading."""
import csv
import hashlib
import io
import json
import re
from pathlib import Path
from zipfile import ZipFile

ROOT = Path(__file__).resolve().parents[1]
CONTENT = ROOT / 'content'
SOURCE = CONTENT / 'sources/ep12/tower'
IMAGE_ROOT = 'assets/cg/ep12/tower'
VERSION = '0.48.0-ep12-tower-preview'
SPEAKERS = {
    '奧莉維亞': 'OLIVIA', '芬利': 'FINLEY', '艾琳達': 'ALINDA', '艾莉西亞': 'ALYSSIA',
    '艾拉': 'ELLA', '卡拉': 'KARA', '地方代表': 'LOCAL_DELEGATE',
    '訪客': 'EP12_TOWER_VISITOR', '文書': 'EP12_TOWER_CLERK',
    '路恩代表': 'EP12_TOWER_RUNE_DELEGATE', '信使': 'EP12_TOWER_MESSENGER',
}
PACKS = (
    ('T01', 'T01_10CG', 4, 10),
    ('T02_T03_Otterdam', 'T02_T03_Otterdam_12CG', 8, 12),
    ('T04_T05', 'T04_T05_20CG', 8, 20),
)
BGM = dict(T01='BGM_DANCE', T02='BGM_LEDGER', T03='BGM_LEDGER', T04='BGM_MOTIF', T05='BGM_SIGIL')
VERSES = {
    'T01': ['早晨我必向你陳明我的心意', '殷勤籌劃的，足致豐裕',
            '眼見日光也是可悅的', '你躺臥，睡得香甜'],
    'T02': ['我若展開清晨的翅膀', '先坐下算計花費', '你們各人的重擔要互相擔當', '不要為明日自誇'],
    'T03': ['好像黎明的光', '聽勸言的，卻有智慧', '但要凡事察驗', '不要為明日自誇'],
    'T04': ['根基若毀壞，義人還能做甚麼呢', '這事太重，你獨自一人辦理不了',
            '我們行善，不可喪志', '智慧的泉源好像湧流的河水'],
    'T05': ['爭戰有時，和好有時', '你們各人的重擔要互相擔當',
            '將事察清乃君王的榮耀', '好像黎明的光'],
}


def read(path):
    return json.loads(path.read_text(encoding='utf-8-sig'))


def write(path, data):
    path.write_text(json.dumps(data, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')


def member(archive, filename):
    name, = [item for item in archive.namelist() if item == filename or item.endswith('/' + filename)]
    return archive.read(name)


def hash_list(data):
    return {path.lstrip('*'): sha for sha, path in (
        line.split(maxsplit=1) for line in data.decode('utf-8-sig').splitlines() if line.strip()
    )}


def csv_rows(data):
    return list(csv.DictReader(io.StringIO(data.decode('utf-8-sig'), newline='')))


def copy_verified(path, data):
    path.parent.mkdir(parents=True, exist_ok=True)
    if path.exists():
        assert data == path.read_bytes(), path
        return
    path.write_bytes(data)


def import_pack(downloads, script_name, art_name, scene_count, image_count):
    stem = 'Lioness_Empire_EP12_Tower_'
    script_file = downloads / f'{stem}{script_name}_Detailed_Startup_v1.0.zip'
    art_file = downloads / f'{stem}{art_name}_1080p_v1.0.zip'
    folder = SOURCE / script_name.lower()
    images = {}
    with ZipFile(script_file) as script, ZipFile(art_file) as art:
        hashes = member(script, 'SHA256SUMS.txt')
        checked = hash_list(hashes)
        for name in ('01_FULL_SCRIPT_ZH.md', 'scenes.json', 'scene_contract.json', 'ending_contract.json',
                     'cg_manifest.csv', 'staging.json', 'resolver_test_vectors.json'):
            data = member(script, name)
            assert hashlib.sha256(data).hexdigest() == checked[name], name
            copy_verified(folder / name, data)
        copy_verified(folder / 'SHA256SUMS.txt', hashes)
        art_hashes = member(art, 'MANIFEST.sha256')
        art_manifest = member(art, 'cg_manifest.csv')
        copy_verified(folder / 'art-MANIFEST.sha256', art_hashes)
        copy_verified(folder / 'art-cg_manifest.csv', art_manifest)
        expected = {row['cg_id']: row for row in csv_rows(member(script, 'cg_manifest.csv'))}
        provided = csv_rows(art_manifest)
        assert len(provided) == len(expected) == image_count
        for row in provided:
            cg, filename = row['cg_id'], row['file_path']
            assert row['first_use'] == expected[cg]['first_use']
            assert row['ending_ids'] == expected[cg]['ending_ids']
            assert filename == f'cg/{cg}.png'
            data = art.read(filename)
            assert data[:8] == b'\x89PNG\r\n\x1a\n' and data[16:24] == bytes.fromhex('0000078000000438'), cg
            assert hashlib.sha256(data).hexdigest() == hash_list(art_hashes)[filename], cg
            path = f'{IMAGE_ROOT}/{cg}.png'
            copy_verified(ROOT / path, data)
            images[cg] = dict(id=cg, type='cg', src=path, label=expected[cg]['title_zh'],
                              source=art_file.name, status='APPROVED')
        assert set(images) == set(expected)
        if script_name == 'T02_T03_Otterdam':
            with ZipFile(downloads / f'{stem}T02_Detailed_Startup_v1.0.zip') as single:
                assert json.loads(member(single, 'scenes.json')) == read(folder / 'scenes.json')[:4]
        if script_name != 'T01':
            usage = member(script, 'cg_usage_map.csv')
            assert hashlib.sha256(usage).hexdigest() == checked['cg_usage_map.csv']
            copy_verified(folder / 'cg_usage_map.csv', usage)
            served_usage = csv_rows(member(art, 'cg_usage_map.csv')) if script_name == 'T02_T03_Otterdam' else []
            if served_usage:
                keys = lambda rows: {(r['beat_id'], r['cg_id']) for r in rows}
                assert keys(csv_rows(usage)) == keys(served_usage)

    source = (folder / '01_FULL_SCRIPT_ZH.md').relative_to(CONTENT).as_posix()
    scenes = read(folder / 'scenes.json')
    assert len(scenes) == scene_count
    contract = read(folder / 'scene_contract.json')
    planned = contract['scene_order_by_ending']
    assert [s['scene_id'] for s in scenes] == [id for path in planned.values() for id in path]
    assert len(images) == contract['unique_cg_count']
    assert sum(len(s['beats']) for s in scenes) == contract['cg_use_count']
    rendered = render_scenes(scenes, planned, images, expected, source,
                             route='TOWER', speakers=SPEAKERS, music=BGM)
    return rendered, list(images.values())


def render_scenes(scenes, planned, images, expected, source, *, route, speakers, music, beat_layouts=None):
    used = set()
    rendered = []
    for scene in scenes:
        id, ending = scene['scene_id'], scene['ending_id']
        position = planned[ending].index(id)
        assert scene['act'] == 1 and scene['scene'] == position + 1
        layout = (beat_layouts or {}).get(ending, (2, 3, 3, 2))
        assert len(scene['beats']) == layout[position]
        assert not scene['choices'] and not scene['writes']
        first_cg = scene['beats'][0]['cg_id']
        node = dict(id=id, chapter='EP12', act='ACT01', sceneNumber=position + 1,
                    title=scene.get('title', expected[first_cg]['title_zh']), kind='narrative' if position < 3 else 'end',
                    pov='OLIVIA', cast=['OLIVIA'], status='DRAFT', version='1.0.0',
                    playback='READER', scoring='NONE', source=source, entryTarot=route, planNodeId='EP12_ACT01',
                    knowledge=dict(knows=['本尾聲的已發生前情。'], withheld=[]),
                    bgm=music[ending], choices=[], segments=[],
                    presentation=dict(fit='contain', focusX=50, focusY=50, zoom=1, panX=0, fadeMs=650))
        if first_cg in images:
            node['cg'] = first_cg
        if position < 3:
            node['next'] = planned[ending][position + 1]
        for beat in scene['beats']:
            cg = beat['cg_id']
            assert not beat['player_choice'] and ending in expected[cg]['ending_ids'].split(';')
            used.add(cg)
            for i, paragraph in enumerate(p.strip() for p in beat['script_zh'].splitlines() if p.strip()):
                segment = dict(id=f'L{len(node["segments"]) + 1:03}', kind='narration',
                               text=paragraph, visual='SCENE' if cg in images else 'BLANK')
                dialogue = re.fullmatch(r'([^：]+)：(「.+」)', paragraph)
                if dialogue:
                    label, text = dialogue.groups()
                    role = speakers[label]
                    segment.update(kind='dialogue', speaker=role, speakerLabel=label, text=text)
                    if role not in node['cast']:
                        node['cast'].append(role)
                if not i and cg in images:
                    segment['cg'] = cg
                node['segments'].append(segment)
        if scene.get('fade_out'):
            assert node['kind'] == 'end'
            node['segments'].append(dict(id=f'L{len(node["segments"]) + 1:03}', kind='caption',
                                         text=' ', visual='BLACK'))
        rendered.append(node)
    assert used == set(expected)
    return rendered


def main(downloads):
    builds = [import_pack(downloads, *pack) for pack in PACKS]
    nodes = [scene for scenes, _ in builds for scene in scenes]
    assets = [asset for _, images in builds for asset in images]
    assert len({s['id'] for s in nodes}) == len(nodes) == 20
    assert len({a['id'] for a in assets}) == len(assets) == 42

    chapter_path = CONTENT / 'episodes/ep12/chapter.json'
    if chapter_path.exists():
        existing = read(chapter_path)
        retained = [s for s in existing['scenes'] if not s['id'].startswith('EP12_TOWER_')]
        write(chapter_path, {**existing, 'scenes': nodes + retained})
    else:
        write(chapter_path, dict(schemaVersion=1, id='EP12', status='DRAFT',
                                 version='1.0.0', source='第十二章高塔線五個尾聲。', scenes=nodes))
    manifest_path = CONTENT / 'manifests/story.json'
    manifest = read(manifest_path)
    chapter = next(chapter for chapter in manifest['chapters'] if chapter['id'] == 'EP12')
    assert not chapter.get('entry')
    chapter.pop('previewOnly', None)
    chapter.update(file='episodes/ep12/chapter.json', status='DRAFT_AVAILABLE', branchOnly=True)
    if not manifest['version'].startswith(('0.48.0-ep12-tower', '0.49.0-ep12-star', '0.50.0-ep12-star', '0.51.0-ep12-star')):
        manifest['version'] = VERSION
    write(manifest_path, manifest)

    asset_path = CONTENT / 'manifests/assets.json'
    write(asset_path, [a for a in read(asset_path) if not a['src'].startswith(IMAGE_ROOT + '/')] + assets)
    names_path = CONTENT / 'characters/index.json'
    write(names_path, read(names_path) | {role: name for name, role in SPEAKERS.items() if role.startswith('EP12_')})
    verses_path = ROOT / 'packages/narrative-core/scene-scriptures.json'
    verses = read(verses_path)
    sections = verses['sections']
    refs = {v['text']: v for group in sections.values() for v in group.values()}
    for scene in nodes:
        number = scene['sceneNumber']
        ending = scene['id'].split('_')[2]
        sections.setdefault(f'EP12_ACT01_SC{number:02}', {})[scene['title']] = refs[VERSES[ending][number - 1]]
    write(verses_path, verses)
    print(f'{len(nodes)} scenes, {len(assets)} CGs, {sum(len(s["segments"]) for s in nodes)} segments')


if __name__ == '__main__':
    import sys
    main(Path(sys.argv[1]).resolve() if len(sys.argv) > 1 else ROOT.parents[1])

