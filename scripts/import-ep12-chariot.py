"""Import the authored Chariot epilogues and verify supplied final CGs."""
import argparse
import hashlib
import re
import runpy
from pathlib import Path
from zipfile import ZipFile

ROOT = Path(__file__).resolve().parents[1]
CONTENT = ROOT / 'content'
SOURCE = CONTENT / 'sources/ep12/chariot'
ART = 'assets/cg/ep12/chariot'
PREVIEW_VERSION = '0.52.0-ep12-chariot'
VERSION = '0.53.0-ep12-chariot'
SHARED = runpy.run_path(str(ROOT / 'scripts/import-ep12-tower-preview.py'), run_name='epilogue_helpers')
read, write, member, hash_list, csv_rows, copy_verified, render_scenes = (
    SHARED[key] for key in ('read', 'write', 'member', 'hash_list', 'csv_rows', 'copy_verified', 'render_scenes')
)
SPEAKERS = {
    '奧莉維亞': 'OLIVIA', '芬利': 'FINLEY', '赫碧': 'HEBE', '文官': 'EP12_CHARIOT_CLERK',
    '塔瑪拉': 'TAMARA', '艾琳達': 'ALINDA', '莎莉亞': 'SHALIA', '使節': 'EP12_CHARIOT_ENVOY',
}
SPEECH_TAGS = {
    **{name: (name, '') for name in SPEAKERS},
    '奧莉維亞（敘述）': ('奧莉維亞', ''),
    '赫碧（庭園對白）': ('赫碧', ''),
    '奧莉維亞將茶杯放下': ('奧莉維亞', '奧莉維亞將茶杯放下。'),
    '芬利看了看桌上的急件': ('芬利', '芬利看了看桌上的急件。'),
    '芬利點頭': ('芬利', '芬利點頭。'),
    '艾琳達查看回函': ('艾琳達', '艾琳達查看回函。'),
    '奧莉維亞望向眾人': ('奧莉維亞', '奧莉維亞望向眾人。'),
    '她笑道': ('奧莉維亞', '奧莉維亞笑了笑。'),
    '奧莉維亞轉身面向同行的人': ('奧莉維亞', '奧莉維亞轉身面向同行的人。'),
    '奧莉維亞聽完，回答': ('奧莉維亞', '奧莉維亞聽完，開口回答。'),
    '奧莉維亞望著繁榮的城市': ('奧莉維亞', '奧莉維亞望著繁榮的城市。'),
    '奧莉維亞坐下': ('奧莉維亞', '奧莉維亞坐下。'),
    '赫碧將茶杯推到她面前': ('赫碧', '赫碧將茶杯推到她面前。'),
    '奧莉維亞突然說': ('奧莉維亞', '奧莉維亞突然開口。'),
    '赫碧放下茶壺': ('赫碧', '赫碧放下茶壺。'),
}
INLINE_SPEECH = re.compile(
    r'(' + '|'.join(map(re.escape, SPEECH_TAGS)) + r')：(「[^」]+」)'
)
MUSIC = dict(C01='BGM_LEDGER', C02='BGM_SIGIL', C03='BGM_DANCE', C04='BGM_LEDGER',
             C05='BGM_MOTIF', C06='BGM_DANCE', C07='BGM_MOTIF', C08='BGM_UNCLAIMED')
VERSES = {
    'C01': ['先坐下算計花費', '那地上的窮人永不斷絕', '這事太重，你獨自一人辦理不了', '所盼望的遲延未得，令人心憂'],
    'C02': ['王的心在耶和華手中', '聽勸言的，卻有智慧', '二人若不同心，豈能同行呢', '根基若毀壞，義人還能做甚麼呢'],
    'C03': ['日光之下並無新事', '行路來到那裏', '計謀都憑籌算立定', '事情的終局強如事情的起頭'],
    'C04': ['智慧人的耳求知識', '這事太重，你獨自一人辦理不了', '我們要受更重的判斷', '他們的智慧無法可施'],
    'C05': ['使我也不貧窮也不富足', '但要凡事察驗', '求你也給我水泉', '滿了一把，得享安靜'],
    'C06': ['富戶窮人在世相遇', '求你也給我水泉', '先坐下算計花費', '我們行善，不可喪志'],
    'C07': ['好像黎明的光', '殷勤籌劃的，足致豐裕', '房屋都必有人建造', '你們各人的重擔要互相擔當'],
    'C08': ['先前滿有人民的城，現在何竟獨坐', '靜默等候他的救恩', '這人可以扶起他的同伴', '將飄流的窮人接到你家中'],
}


def split_detailed_speech(text):
    paragraphs = []
    offset = 0
    matches = list(INLINE_SPEECH.finditer(text))
    assert len(matches) == text.count('：「'), text
    for match in matches:
        name, action = SPEECH_TAGS[match[1]]
        narration = text[offset:match.start()] + action
        if narration.strip():
            paragraphs.append(narration.strip())
        paragraphs.append(name + '：' + match[2])
        offset = match.end()
    if text[offset:].strip():
        paragraphs.append(text[offset:].strip())
    return '\n'.join(paragraphs)


def load_script(path, folder):
    with ZipFile(path) as archive:
        sums = member(archive, 'SHA256SUMS.txt')
        checksums = hash_list(sums)
        for name in ('01_FULL_SCRIPT_ZH.md', '03_ENDING_RULES_ZH.md', 'scenes.json', 'scene_contract.json',
                     'ending_contract.json', 'ending_manifest.csv', 'cg_manifest.csv', 'resolver_test_vectors.json'):
            data = member(archive, name)
            assert hashlib.sha256(data).hexdigest() == checksums[name], name
            copy_verified(folder / name, data)
        copy_verified(folder / 'SHA256SUMS.txt', sums)
    return read(folder / 'scenes.json'), read(folder / 'scene_contract.json')


def load_art(path, expected, endings):
    images, files = {}, {}
    with ZipFile(path) as archive:
        manifest = member(archive, 'cg_manifest.csv')
        has_checksum_file = any(n.split('/')[-1] == 'MANIFEST.sha256' for n in archive.namelist())
        sums = member(archive, 'MANIFEST.sha256') if has_checksum_file else None
        rows = csv_rows(manifest)
        checksums = hash_list(sums) if sums else {row['file_path']: row['sha256'] for row in rows}
        assert len(rows) == 40
        assert {row['cg_id'] for row in rows} == {
            cg for cg, row in expected.items() if row['ending_ids'] in endings
        }
        assert sorted(n for n in archive.namelist() if n.endswith('.png')) == sorted(checksums)
        for row in rows:
            cg, file = row['cg_id'], row['file_path']
            script = expected[cg]
            assert file == script['file_path'] == f'cg/{cg}.png'
            assert all(row[key] == script[key] for key in ('route', 'first_use', 'ending_ids', 'width', 'height'))
            data = archive.read(file)
            if 'bytes' in row:
                assert len(data) == int(row['bytes']), file
            assert data[:8] == b'\x89PNG\r\n\x1a\n' and data[16:24] == bytes.fromhex('0000078000000438'), file
            assert hashlib.sha256(data).hexdigest() == checksums[file], file
            art_path = f'{ART}/{cg}.png'
            files[art_path] = data
            images[cg] = dict(id=cg, type='cg', src=art_path, label=row['title_zh'],
                              source=path.name, status='APPROVED')
        assert len(set(checksums.values())) == len(images) == 40
    return images, files, manifest, sums


def main(script, art, detailed):
    folder = SOURCE / 'c05-c08' if detailed else SOURCE
    endings = ('C05', 'C06', 'C07', 'C08') if detailed else ('C01', 'C02', 'C03', 'C04')
    scenes, contract = load_script(script, folder)
    source = folder / '01_FULL_SCRIPT_ZH.md'
    manuscript = source.read_text(encoding='utf-8-sig')
    titles = dict(re.findall(r'^#### (EP12_CHARIOT_C0[1-8]_ACT01_SC0[1-4])｜(.+)$', manuscript, re.M))
    expected = {row['cg_id']: row for row in csv_rows((folder / 'cg_manifest.csv').read_bytes())}
    planned = contract['scene_order_by_ending']
    assert len(scenes) == len(titles) == contract['scene_count'] == (16 if detailed else 32)
    assert len(expected) == contract['unique_cg_count'] == (40 if detailed else 80)
    if detailed:
        assert set(planned) == set(endings)
    assert [scene['scene_id'] for scene in scenes] == [scene for path in planned.values() for scene in path]
    # A single source line may carry multiple consecutive, explicitly labelled speeches.
    boundary = re.compile(r'(?<=」)\s*(?=(?:' + '|'.join(SPEAKERS) + r')：「)')
    for scene in scenes:
        scene['title'] = titles[scene['scene_id']]
        for beat in scene['beats']:
            assert beat['beat_id'] == expected[beat['cg_id']]['first_use']
            text = beat['script_zh']
            beat['script_zh'] = split_detailed_speech(text) if detailed else boundary.sub('\n', text)
            if beat['beat_id'] == 'EP12_CHARIOT_C04_ACT01_SC01_B01':
                assert '在 EP11 已經登基' in beat['script_zh']
                beat['script_zh'] = beat['script_zh'].replace('在 EP11 已經登基', '已經登基')
    images, files, art_manifest, art_sums = load_art(art, expected, endings)
    nodes = render_scenes(scenes, planned, images, expected, source.relative_to(CONTENT).as_posix(),
                          route='CHARIOT', speakers=SPEAKERS, music=MUSIC)

    verses_path = ROOT / 'packages/narrative-core/scene-scriptures.json'
    verses = read(verses_path)
    sections = verses['sections']
    refs = {v['text']: v for group in sections.values() for v in group.values()}
    for scene in nodes:
        ending, number = scene['id'].split('_')[2], scene['sceneNumber']
        sections.setdefault(f'EP12_ACT01_SC{number:02}', {})[scene['title']] = refs[VERSES[ending][number - 1]]

    for path, data in files.items():
        copy_verified(ROOT / path, data)
    copy_verified(folder / 'art-cg_manifest.csv', art_manifest)
    if art_sums:
        copy_verified(folder / 'art-MANIFEST.sha256', art_sums)

    chapter_path = CONTENT / 'episodes/ep12/chapter.json'
    chapter = read(chapter_path)
    asset_path = CONTENT / 'manifests/assets.json'
    existing_art = read(asset_path)
    finalized = detailed or any(a['id'] == 'EP12_CHARIOT_C05_CG01' for a in existing_art)
    if finalized and not detailed:
        nodes = [node for node in nodes if node['id'].split('_')[2] in endings]
    by_id = {node['id']: node for node in nodes}
    chapter['scenes'] = [by_id.pop(node['id'], node) for node in chapter['scenes']] + list(by_id.values())
    chapter.update(version='1.5.0' if finalized else '1.4.0',
                   source='第十二章高塔線五個尾聲、星星線九個尾聲及戰車線八個尾聲。')
    write(chapter_path, chapter)
    write(asset_path, [a for a in existing_art if a['id'] not in images] + list(images.values()))
    names_path = CONTENT / 'characters/index.json'
    names = read(names_path)
    names['EP12_CHARIOT_CLERK'] = '文官'
    if detailed:
        names['EP12_CHARIOT_ENVOY'] = '使節'
    assert all(role in names for node in nodes for role in node['cast'])
    write(names_path, names)
    manifest_path = CONTENT / 'manifests/story.json'
    manifest = read(manifest_path)
    if detailed or not finalized:
        write(manifest_path, manifest | {'version': VERSION if detailed else PREVIEW_VERSION})
    write(verses_path, verses)
    print(len(nodes), 'scenes,', len(images), 'CGs,', len(expected) - len(images), 'pending CGs,',
          sum(len(s['segments']) for s in nodes), 'segments')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('script', type=Path)
    parser.add_argument('art', type=Path)
    parser.add_argument('--c05-c08', action='store_true', help='Merge the detailed C05–C08 release')
    args = parser.parse_args()
    main(args.script, args.art, args.c05_c08)
