"""Import the fifth act of the Tower route and bind its authored epilogues."""
import runpy
from pathlib import Path
from zipfile import ZipFile

ROOT = Path(__file__).resolve().parents[1]
prev = runpy.run_path(str(ROOT / 'scripts/import-ep11-tower-act04.py'), run_name='tower_act04')
epilogue = runpy.run_path(str(ROOT / 'scripts/import-ep12-tower-preview.py'), run_name='tower_epilogues')
read, write, eq, every, either, flag = (prev[k] for k in ('read', 'write', 'eq', 'every', 'either', 'flag'))
copy_verified, csv_rows, hash_list, member = (
    epilogue[k] for k in ('copy_verified', 'csv_rows', 'hash_list', 'member')
)
from hashlib import sha256

CONTENT = ROOT / 'content'
ASSETS = 'assets/cg/ep11/act05/tower'
SOURCE = 'sources/ep11/act05/tower'
TITLE = '王國的餘路'
ARCHIVE = 'Lioness_Empire_EP11_Tower_ACT05_45CG_1080p_v1.0.zip'
PREFIX = 'EP11_TOWER_'
BRANCHES = prev['DESTINATIONS']
ORIGIN = prev['ORIGIN']
OPTIONS = prev['OPTIONS']
RESULTS = prev['RESULTS']
CONDITION = dict(ALL=None, STAR=ORIGIN['SACRED'], CHARIOT=ORIGIN['WORLD'],
                 PLAN_MAGIC=OPTIONS['STRATEGIC_MAGIC'], PLAN_COALITION=OPTIONS['RESTORATION_COALITION'])
ROLES = prev['previous']['ROLES']
ROLES.update({'艾莉': 'ELIA', '赫碧': 'HEBE', '米椰爾': 'MIYER', '卡利斯': 'KALLIS',
              '傳令兵': 'TOWER_MESSENGER', '倖存騎士': 'EP11_TOWER_ACT05_SURVIVING_KNIGHT',
              '居民': 'EP11_TOWER_ACT05_RESIDENT'})
FINALES = {'A': ('OTTERDAM_EXILE', 'T02'), 'B': ('RESTORATION', 'T05'),
           'C': ('SOUTHERN_REGIME', 'T04'), 'D': ('DEATH_XIII', 'T01')}
VERSES = {
    'A': ['先前滿有人民的城，現在何竟獨坐', '先坐下算計花費', '你們各人的重擔要互相擔當',
          '殷勤籌劃的，足致豐裕', '不要為明日自誇'],
    'B': ['爭戰有時，和好有時', '計謀都憑籌算立定', '滿了一把，得享安靜',
          '為弟兄、兒女、妻子、家產爭戰', '豎立旌旗'],
    'C': ['根基若毀壞，義人還能做甚麼呢', '房屋都必有人建造', '我們行善，不可喪志',
          '智慧的泉源好像湧流的河水', '好像黎明的光'],
    'D': ['行路來到那裏', '忠信的使者叫差他的人心裏舒暢', '這事也記錄在書上',
          '喜樂的心乃是良藥', '你躺臥，睡得香甜'],
}


def extract(downloads):
    directory = CONTENT / SOURCE
    script_path = downloads / 'Lioness_Empire_EP11_Tower_ACT05_Full_Startup_v1.0.zip'
    with ZipFile(script_path) as script, ZipFile(downloads / ARCHIVE) as art:
        hashes = member(script, 'MANIFEST.sha256')
        checked = hash_list(hashes)
        for filename in ('01_FULL_SCRIPT_ZH.md', 'scene_contract.json', 'cg_manifest.csv'):
            data = member(script, filename)
            assert sha256(data).hexdigest() == checked[filename]
            copy_verified(directory / filename, data)
        copy_verified(directory / 'MANIFEST.sha256', hashes)
        art_manifest = member(art, 'cg_manifest.csv')
        art_hashes = member(art, 'MANIFEST.sha256')
        copy_verified(directory / 'art-cg_manifest.csv', art_manifest)
        copy_verified(directory / 'art-MANIFEST.sha256', art_hashes)
        checksums = hash_list(art_hashes)
        expected = {r['cg_id']: r for r in csv_rows(member(script, 'cg_manifest.csv'))}
        supplied = csv_rows(art_manifest)
        assert len(expected) == len(supplied) == 45
        for row in supplied:
            id = row['cg_id']
            assert all(row[key] == expected[id][key] for key in ('scene_id', 'condition', 'filename', 'asset_path'))
            assert row['filename'] == id + '.png'
            data = art.read(row['asset_path'])
            assert sha256(data).hexdigest() == checksums[row['asset_path']], id
            assert data[:8] == b'\x89PNG\r\n\x1a\n' and data[16:24] == bytes.fromhex('0000078000000438'), id
            copy_verified(ROOT / ASSETS / row['filename'], data)


def finish(b, branch):
    outcome, ending = FINALES[branch]
    entry = lambda id: f'EP12_TOWER_{id}_ACT01_SC01'
    completion = dict(scope='CHAPTER', title='第十一章完', nextChapterId='EP12',
                      nextSceneId=entry(ending), nextLabel='第十二章 · 尾聲', continueLabel='進入尾聲',
                      policy='NO_SCORING')
    if branch == 'A':
        completion['nextVariants'] = [dict(when=ORIGIN['WORLD'], next=entry('T03'))]
    b.close(None, kind='end', endingV46TowerOutcome=outcome, completion=completion)


def build():
    builder = prev['previous']['Builder']('tower', act='ACT05', archive=ARCHIVE)
    contract = read(builder.directory / 'scene_contract.json')
    assert contract['cg_total'] == len(builder.images) == 45 and len(contract['scenes']) == 20
    for scene in contract['scenes']:
        id, branch = scene['scene_id'], scene['route'][-1]
        number = int(id[-2:])
        assert not scene['has_effective_choice'] and scene['pov'] == 'OLIVIA'
        assert scene['cg_ids'] == [beat['cg_id'] for beat in scene['segments']]
        requirements = [flag('TOWER_SUBROUTE', BRANCHES[branch]), either(*ORIGIN.values()), flag(RESULTS[branch][0], True)]
        if branch == 'A':
            requirements.append(either(*OPTIONS.values()))
        if branch == 'B':
            requirements.append(flag('EP11_TOWER_B_SHALIA_DEATH_CONFIRMED', True))
        builder.gate = every(*requirements)
        builder.begin(id, scene['title'])
        next_id = id[:-2] + f'{number + 1:02}'
        exclusive = (branch, number) in (('A', 3), ('D', 1))
        for beat in scene['segments']:
            key = beat['condition_key']
            condition = CONDITION[key]
            lines = []
            for part in beat['dialogue']:
                speaker, text = part['speaker'], part['text']
                if speaker == '艾利':
                    speaker = '艾莉'
                lines.append(text if speaker == '旁白' else f'{speaker}：「{text}」')
            if exclusive:
                assert key in ('CHARIOT', 'STAR')
                builder.held = None
                builder.start('_SACRED' if key == 'STAR' else '', [condition])
                builder.beat(beat['cg_id'], lines)
                builder.close(next_id)
            else:
                builder.beat(beat['cg_id'], lines, condition)
        if exclusive:
            continue
        if number == 5:
            assert scene['handoff']['type'] == 'existing_ep12_entry_or_safe_stop'
            finish(builder, branch)
        elif branch == 'A' and number == 2:
            builder.close(next_id, conditionalNext=dict(when=ORIGIN['SACRED'], next=next_id + '_SACRED'))
        else:
            builder.close(next_id)
    return builder


def main(downloads):
    extract(downloads)
    builder = build()
    assets = builder.asset_entries()
    assert len(builder.nodes) == 22
    chapter_path = CONTENT / 'episodes/ep11/chapter.json'
    chapter = read(chapter_path)
    is_new = lambda id: id.startswith(PREFIX) and '_ACT05_' in id
    scenes = [s for s in chapter['scenes'] if not is_new(s['id'])]
    links = 0
    for scene in scenes:
        id = scene['id']
        if not id.startswith(PREFIX) or '_ACT04_SC05' not in id or scene['kind'] != 'end':
            continue
        handoff = scene['completion']
        assert handoff['scope'] == 'ACT'
        branch = id.split('_')[2]
        target = f'{PREFIX}{branch}_ACT05_SC01'
        if id.endswith('_SACRED'):
            target += '_SACRED'
        handoff.update(nextSceneId=target, nextLabel=f'第五幕〈{TITLE}〉', continueLabel='進入第五幕')
        handoff.pop('pendingLabel', None)
        links += 1
    assert links == 5
    chapter.update(version='1.6.0', source='第十一章三條路線第一至第五幕，含高塔線四個分支。',
                   scenes=scenes + builder.nodes)
    write(chapter_path, chapter)

    manifest_path = CONTENT / 'manifests/story.json'
    manifest = read(manifest_path)
    if manifest['version'] == epilogue['VERSION']:
        manifest['version'] = '0.48.0-ep12-tower'
    ep12 = next(c for c in manifest['chapters'] if c['id'] == 'EP12')
    assert ep12['file'] == 'episodes/ep12/chapter.json' and not ep12.get('entry')
    ep12.pop('previewOnly', None)
    ep12.update(status='DRAFT_AVAILABLE', branchOnly=True)
    write(manifest_path, manifest)

    names_path = CONTENT / 'characters/index.json'
    names = read(names_path) | {name: label for label, name in ROLES.items() if name.startswith('EP11_TOWER_ACT05_')}
    assert all(who in names for node in builder.nodes for who in node['cast'])
    write(names_path, names)
    path = CONTENT / 'manifests/assets.json'
    write(path, [a for a in read(path) if not is_new(a['id'])] + assets)

    verse_path = ROOT / 'packages/narrative-core/scene-scriptures.json'
    verses = read(verse_path)
    sections = verses['sections']
    refs = {v['text']: v for group in sections.values() for v in group.values()}
    for scene in builder.nodes:
        number, branch = scene['sceneNumber'], scene['id'].split('_')[2]
        sections.setdefault(f'EP11_ACT05_SC{number:02}', {})[scene['title']] = refs[VERSES[branch][number - 1]]
    write(verse_path, verses)
    title_path = ROOT / 'packages/narrative-core/act-title-allusions.json'
    write(title_path, read(title_path) | {'EP11_ACT05_TOWER': TITLE})
    print(len(builder.nodes), 'nodes,', len(assets), 'CGs,',
          sum(len(s['segments']) for s in builder.nodes), 'segments')


if __name__ == '__main__':
    import sys
    main(Path(sys.argv[1]).resolve() if len(sys.argv) > 1 else ROOT.parents[1])

