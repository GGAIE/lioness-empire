"""Import Star epilogues from the supplied startup packs and production Page."""
import argparse
import hashlib
import re
import runpy
from collections import defaultdict
from pathlib import Path
from zipfile import ZipFile

ROOT = Path(__file__).resolve().parents[1]
CONTENT = ROOT / 'content'
SHARED = runpy.run_path(str(ROOT / 'scripts/import-ep12-tower-preview.py'), run_name='epilogue_helpers')
read, write, member, hash_list, csv_rows, copy_verified, render_scenes = (
    SHARED[key] for key in ('read', 'write', 'member', 'hash_list', 'csv_rows', 'copy_verified', 'render_scenes')
)
SOURCE = CONTENT / 'sources/ep12/star'
ART = 'assets/cg/ep12/star'
PREFIX = 'Lioness_Empire_EP12_Star_'
NEW_SPEAKERS = {
    '艾利': 'ELI_SCHAT_IMMANUEL',
    '另一名代表': 'EP12_STAR_SECOND_DELEGATE',
    '另一名商人': 'EP12_STAR_SECOND_MERCHANT',
    '小領主': 'EP12_STAR_PROVINCIAL_LORD',
    '店家': 'EP12_STAR_SHOPKEEPER',
    '旅客': 'EP12_STAR_TRAVELER',
    '村民': 'EP12_STAR_VILLAGER',
    '老鴇': 'EP12_STAR_S09_MADAM',
}
ROLES = {
    **NEW_SPEAKERS, '卡拉': 'KARA', '奧莉維亞': 'OLIVIA', '米耶爾': 'MIYER',
    '塔馬拉': 'TAMARA', '芬利': 'FINLEY', '商人': 'EP11_TOWER_MERCHANT', '商會代表': 'MERCHANT_DELEGATE',
    '赫碧': 'HEBE', '艾琳達': 'ALINDA', '莎莉亞': 'SHALIA', '使者': 'ROYAL_MESSENGER',
    '塔瑪拉': 'TAMARA', '艾莉': 'ELIA',
}
MUSIC = dict(S01='BGM_SIGIL', S02='BGM_LEDGER', S03='BGM_DANCE', S04='BGM_MOTIF',
             S05='BGM_SIGIL', S06='BGM_LEDGER', S07='BGM_DANCE', S08='BGM_MOTIF', S09='BGM_UNCLAIMED')
VERSES = {
    'S01': ['房屋都必有人建造', '將事察清乃君王的榮耀', '這事太重，你獨自一人辦理不了', '靜默等候他的救恩'],
    'S02': ['先坐下算計花費', '聽勸言的，卻有智慧', '二人若不同心，豈能同行呢', '求你也給我水泉'],
    'S03': ['行路來到那裏', '王的心在耶和華手中', '眼見日光也是可悅的', '好像黎明的光'],
    'S04': ['我若展開清晨的翅膀', '但要凡事察驗', '根基若毀壞，義人還能做甚麼呢', '你躺臥，睡得香甜'],
    'S05': ['行路來到那裏', '將事察清乃君王的榮耀', '萬事之理，離我甚遠', '滿了一把，得享安靜'],
    'S06': ['你手若有行善的力量，不可推辭', '你們各人的重擔要互相擔當', '總要在行為和誠實上', '我們行善，不可喪志'],
    'S07': ['眼見日光也是可悅的', '房屋都必有人建造', '和好有時', '事情的終局強如事情的起頭'],
    'S08': ['先前滿有人民的城，現在何竟獨坐', '計謀都憑籌算立定', '豎立旌旗', '爭戰有時，和好有時'],
    'S09': ['行路來到那裏', '點上燈，打掃屋子，細細地找', '這人可以扶起他的同伴', '你躺臥，睡得香甜'],
}


def script_pack(downloads, pack_name, *, lite=False, scene_titles=False):
    folder = SOURCE / pack_name.lower()
    name = PREFIX + pack_name + '_Detailed_Startup' + ('_Lite' if lite else '') + '_v1.0'
    # The supplied link downloaded a numbered copy when the original name already existed.
    downloaded = downloads / (name + ' (1).zip')
    with ZipFile(downloaded if downloaded.exists() else downloads / (name + '.zip')) as script:
        sums = member(script, 'SHA256SUMS.txt')
        checksums = hash_list(sums)
        files = ['01_FULL_SCRIPT_ZH.md', 'scenes.json', 'scene_contract.json',
                 'ending_contract.json', 'cg_manifest.csv', 'resolver_test_vectors.json']
        if pack_name == 'S08_S09':
            files.extend(['migration_contract.json', 'scene_migration.csv', 'beat_migration.csv'])
        for file in files:
            data = member(script, file)
            assert hashlib.sha256(data).hexdigest() == checksums[file], file
            copy_verified(folder / file, data)
        copy_verified(folder / 'SHA256SUMS.txt', sums)
    source = folder / '01_FULL_SCRIPT_ZH.md'
    scenes = read(folder / 'scenes.json')
    contract = read(folder / 'scene_contract.json')
    manuscript = source.read_text(encoding='utf-8-sig')
    titles = dict(re.findall(r'^#### (EP12_STAR_S0[1-9]_ACT01_SC0[1-4])｜(.+)$', manuscript, re.M))
    for scene in scenes:
        if scene_titles:
            scene['title'] = titles[scene['scene_id']]
        if scene['scene_id'] == 'EP12_STAR_S06_ACT01_SC01':
            # The narration quotes the same lord who speaks later in the epilogue.
            first = scene['beats'][0]
            quote = '「女王若一定要這批糧食，就請她自己來拿。」'
            assert first['script_zh'].count(quote) == 1
            first['script_zh'] = first['script_zh'].replace(quote, '小領主：' + quote)
        if scene['scene'] == 4:
            scene['fade_out'] = True
    assert len(scenes) == contract['scene_count']
    assert manuscript.count('【FADE OUT】') == len(contract['scene_order_by_ending'])
    return source, scenes, contract['scene_order_by_ending'], csv_rows((folder / 'cg_manifest.csv').read_bytes())


def page_pack():
    source = SOURCE / 's03_s04/production-page.json'
    data = read(source)
    scenes = {}
    planned = defaultdict(list)
    assets = []
    for row in data['rows']:
        id, ending, number = row['scene_id'], row['ending_id'], int(row['scene_id'][-2:])
        if id not in scenes:
            planned[ending].append(id)
            scenes[id] = dict(scene_id=id, ending_id=ending, act=1, scene=number,
                              title=data['scene_titles'][f'{ending}:SC{number:02}'],
                              choices=[], writes=[], beats=[], fade_out=number == 4)
        scenes[id]['beats'].append(dict(beat_id=row['beat_id'], cg_id=row['cg_id'],
                                         script_zh=row['script_zh'], player_choice=False))
        assets.append(dict(cg_id=row['cg_id'], first_use=row['beat_id'],
                           ending_ids=ending, title_zh=row['title_zh']))
    return source, list(scenes.values()), planned, assets


def build(downloads, pack_name, pack):
    source, scenes, planned, expected_rows = pack
    expected = {row['cg_id']: row for row in expected_rows}
    count = 10 * len(planned)
    archive = PREFIX + pack_name + f'_{count}CG_1080p_v1.0.zip'
    assets = {}
    with ZipFile(downloads / archive) as art:
        art_manifest = member(art, 'cg_manifest.csv')
        art_hashes = member(art, 'MANIFEST.sha256') if 'MANIFEST.sha256' in art.namelist() else None
        checksums = hash_list(art_hashes) if art_hashes else {}
        supplied = csv_rows(art_manifest)
        assert len(supplied) == len(expected) == count
        assert sorted(n for n in art.namelist() if n.lower().endswith('.png')) == sorted(
            row['file_path'] for row in supplied
        )
        for row in supplied:
            id, file = row['cg_id'], row['file_path']
            assert file == f'cg/{id}.png'
            assert all(row[key] == expected[id][key] for key in ('first_use', 'ending_ids', 'title_zh'))
            data = art.read(file)
            assert data[:8] == b'\x89PNG\r\n\x1a\n' and data[16:24] == bytes.fromhex('0000078000000438'), file
            if art_hashes or row.get('sha256'):
                digest = hashlib.sha256(data).hexdigest()
                assert not art_hashes or digest == checksums[file], file
                assert not row.get('sha256') or digest == row['sha256'], file
            path = f'{ART}/{id}.png'
            copy_verified(ROOT / path, data)
            assets[id] = dict(id=id, type='cg', src=path, label=row['title_zh'],
                              source=archive, status='APPROVED')
        assert set(assets) == set(expected)
        copy_verified(source.parent / 'art-cg_manifest.csv', art_manifest)
        if art_hashes:
            copy_verified(source.parent / 'art-MANIFEST.sha256', art_hashes)

    assert [s['scene_id'] for s in scenes] == [id for path in planned.values() for id in path]
    for scene in scenes:
        for beat in scene['beats']:
            assert beat['beat_id'] == expected[beat['cg_id']]['first_use']
    nodes = render_scenes(scenes, planned, assets, expected, source.relative_to(CONTENT).as_posix(),
                          route='STAR', speakers=ROLES, music=MUSIC,
                          beat_layouts={'S09': (2, 2, 4, 2)})
    return nodes, list(assets.values())


def main(downloads, batch):
    if batch:
        lite = batch == 'S05_S06_S07'
        nodes, assets = build(downloads, batch, script_pack(downloads, batch, lite=lite, scene_titles=True))
        scene_count, image_count = (12, 30) if lite else (8, 20)
    else:
        first, first_assets = build(downloads, 'S01_S02', script_pack(downloads, 'S01_S02'))
        second, second_assets = build(downloads, 'S03_S04', page_pack())
        nodes, assets = first + second, first_assets + second_assets
        scene_count, image_count = 16, 40
    scene_ids = {s['id'] for s in nodes}
    asset_ids = {a['id'] for a in assets}
    assert len(scene_ids) == len(nodes) == scene_count
    assert len(asset_ids) == len(assets) == image_count

    chapter_path = CONTENT / 'episodes/ep12/chapter.json'
    chapter = read(chapter_path)
    chapter['scenes'] = [s for s in chapter['scenes'] if s['id'] not in scene_ids] + nodes
    available = {s['id'] for s in chapter['scenes']}
    if 'EP12_STAR_S09_ACT01_SC01' in available:
        chapter.update(version='1.3.0', source='第十二章高塔線五個尾聲及星星線九個尾聲。')
    elif batch == 'S05_S06_S07':
        chapter.update(version='1.2.0', source='第十二章高塔線五個尾聲及星星線七個尾聲。')
    write(chapter_path, chapter)

    asset_path = CONTENT / 'manifests/assets.json'
    write(asset_path, [a for a in read(asset_path) if a['id'] not in asset_ids] + assets)
    names_path = CONTENT / 'characters/index.json'
    names = read(names_path) | {id: label for label, id in NEW_SPEAKERS.items()}
    assert all(id in names for node in nodes for id in node['cast'])
    write(names_path, names)
    path = CONTENT / 'manifests/story.json'
    if batch == 'S08_S09':
        write(path, read(path) | {'version': '0.51.0-ep12-star'})
    elif batch == 'S05_S06_S07' and 'EP12_STAR_S09_ACT01_SC01' not in available:
        write(path, read(path) | {'version': '0.50.0-ep12-star'})
    elif read(path)['version'].startswith('0.48.0-ep12-tower'):
        write(path, read(path) | {'version': '0.49.0-ep12-star'})

    verse_path = ROOT / 'packages/narrative-core/scene-scriptures.json'
    verses = read(verse_path)
    sections = verses['sections']
    refs = {v['text']: v for group in sections.values() for v in group.values()}
    for scene in nodes:
        ending, number = scene['id'].split('_')[2], scene['sceneNumber']
        sections.setdefault(f'EP12_ACT01_SC{number:02}', {})[scene['title']] = refs[VERSES[ending][number - 1]]
    write(verse_path, verses)
    print(len(nodes), 'scenes,', len(assets), 'CGs,', sum(len(s['segments']) for s in nodes), 'segments')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('downloads', nargs='?', type=Path, default=ROOT.parents[1])
    batch = parser.add_mutually_exclusive_group()
    batch.add_argument('--s05-s07', dest='batch', action='store_const', const='S05_S06_S07',
                       help='Import only S05, S06 and S07')
    batch.add_argument('--s08-s09', dest='batch', action='store_const', const='S08_S09',
                       help='Import only S08 and S09')
    args = parser.parse_args()
    main(args.downloads.resolve(), args.batch)

