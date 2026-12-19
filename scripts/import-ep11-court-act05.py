"""Import the two EP11 ACT05 routes and connect their ACT04 saves."""
import re
import runpy
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
CONTENT = ROOT / 'content'
court = runpy.run_path(str(ROOT / 'scripts/import-ep11-court-act04.py'), run_name='court_act05_helpers')
Builder, read, write, flag, PREVIEW_TONE, star_dialogue = (
    court[key] for key in ('Builder', 'read', 'write', 'flag', 'PREVIEW_TONE', 'star_dialogue')
)

VERSION = '0.47.0-ep11-court-act05'
TITLES = {'star': '女王的明日', 'chariot': '王國的明天'}
ARCHIVES = {
    'star': 'Lioness_Empire_EP11_Star_ACT05_17CG_1080p_v1.0.zip',
    'chariot': 'Lioness_Empire_EP11_Chariot_ACT05_12CG_1080p_v1.0.zip',
}
HANDOFFS = {'star': 'EP11_STAR_ACT04_SC05', 'chariot': 'EP11_CHARIOT_ACT04_SC06'}
NEW_ROLES = {'議事代表': 'EP11_CHARIOT_ACT05_COUNCIL_DELEGATE'}
court['previous']['ROLES'].update({**NEW_ROLES, '艾爾維爾': 'ELVIR'})
VERSES = {
    'star': ['早晨我必向你陳明我的心意', '聽勸言的，卻有智慧', '父親是兒女的榮耀',
             '眼見日光也是可悅的', '不要為明日自誇'],
    'chariot': ['所求於管家的，是要他有忠心', '智慧的泉源好像湧流的河水',
                '但要凡事察驗', '王的心在耶和華手中', '好像黎明的光',
                '事情的終局強如事情的起頭'],
}
ACT05_PREFIX = re.compile(r'^EP11_(STAR|CHARIOT)_ACT05_')


def close(builder, target):
    if target:
        builder.close(target)
    else:
        assert builder.node['segments'][-1]['visual'] == 'BLACK'
        builder.close(None, kind='end', completion=dict(
            scope='CHAPTER', title='第十一章完 · ' + TITLES[builder.route],
            nextChapterId='EP12', policy='NO_SCORING', pendingLabel='第十二章 · 敬請期待',
        ))


def star():
    b = Builder('star', act='ACT05', archive=ARCHIVES['star'])
    contract = read(b.directory / 'scene_contract.json')
    assert not contract['choices'] and not contract['effects']
    assert len(contract['scenes']) == 5 and len(b.images) == 17
    for scene in contract['scenes']:
        assert scene['pov'] == 'OLIVIA' and not scene['choices'] and not scene['effects']
        b.begin(scene['scene_id'], scene['title'])
        for beat in scene['segments']:
            lines = [text for text in beat['text'] if text != '【EP11 END】']
            if lines == ['【FADE OUT】']:
                # Give the final city view its own advance before the blackout.
                assert scene['next_scene_id'] is None and not beat['dialogue_blocks']
                b.beat(beat['cg_id'], [' '], title=beat['title'])
                b.line(lines[0])
            else:
                b.beat(beat['cg_id'], lines, title=beat['title'])
                for block in beat['dialogue_blocks']:
                    star_dialogue(b, block)
        close(b, scene['next_scene_id'])
    return b


def chariot():
    b = Builder('chariot', act='ACT05', archive=ARCHIVES['chariot'])
    contract = read(b.directory / 'scene_contract.json')
    handoff = read(b.directory / 'ep12_handoff.json')
    selector = contract['presentation_selector']
    assert selector['local_interface'] == 'chariot_presentation_tier'
    assert not contract['choices'] and not contract['gameplay_writes'] and not contract['ending_resolver_called']
    assert contract['entry_from'] == HANDOFFS[b.route]
    assert contract['exit_is_symbolic'] and contract['exit'] == handoff['destination']
    slots = {row['slot_id']: row['at_cg'] for row in contract['text_variant_slots']}
    scenes = read(b.directory / 'scenes.json')
    assert scenes[0]['id'] == contract['entry'] and len(scenes) == 6 and len(b.images) == 12
    for scene in scenes:
        assert scene['pov'] == 'Olivia'
        b.begin(scene['id'], scene['title'])
        for beat in scene['beats']:
            cg = beat['cg_id']
            assert b.expected[cg]['variant'] == 'COMMON'
            first, *remaining = beat['blocks']
            assert first['type'] == 'line'
            b.beat(cg, [first['text']], title=beat['title'])
            for block in remaining:
                match block['type']:
                    case 'line':
                        b.line(block['text'])
                    case 'text_variant':
                        assert block['reuse_current_cg'] and slots.pop(block['slot_id']) == cg
                        assert block['selector'] == selector['local_interface']
                        assert set(block['variants']) == set(selector['allowed'])
                        for tone, lines in block['variants'].items():
                            for line in lines:
                                assert line['type'] == 'line'
                                b.line(line['text'], flag(PREVIEW_TONE, tone))
                    case 'fade_out':
                        b.line('【FADE OUT】')
                    case 'chapter_end':
                        assert block['handoff'] == handoff['destination']
                        assert cg == handoff['final_beat'] and scene['next_scene'] is None
                    case _:
                        raise ValueError(block['type'])
        close(b, scene['next_scene'])
    assert not slots
    return b


def main():
    builds = [star(), chariot()]
    nodes = [scene for b in builds for scene in b.nodes]
    assets = [asset for b in builds for asset in b.asset_entries()]
    assert len({scene['id'] for scene in nodes}) == len(nodes) == 11
    assert len({asset['id'] for asset in assets}) == len(assets) == 29

    names_path = CONTENT / 'characters/index.json'
    names = read(names_path) | {key: label for label, key in NEW_ROLES.items()}
    assert all(who in names for scene in nodes for who in scene['cast'])

    chapter_path = CONTENT / 'episodes/ep11/chapter.json'
    chapter = read(chapter_path)
    earlier = [scene for scene in chapter['scenes'] if not ACT05_PREFIX.match(scene['id'])]
    scene_index = {scene['id']: scene for scene in earlier}
    for b in builds:
        handoff = scene_index[HANDOFFS[b.route]]['completion']
        assert handoff['scope'] == 'ACT' and handoff['nextChapterId'] == 'EP11'
        handoff.update(nextSceneId=b.nodes[0]['id'], nextLabel=f'第五幕〈{TITLES[b.route]}〉',
                       continueLabel='進入第五幕')
        handoff.pop('pendingLabel', None)
    chapter.update(version='1.5.0', source='第十一章星星線、戰車線第一至第五幕，另含高塔線四個分支。',
                   scenes=earlier + nodes)

    manifest_path = CONTENT / 'manifests/story.json'
    manifest = read(manifest_path)
    manifest['version'] = VERSION
    asset_path = CONTENT / 'manifests/assets.json'
    retained = [asset for asset in read(asset_path) if not ACT05_PREFIX.match(asset['id'])]
    verse_path = ROOT / 'packages/narrative-core/scene-scriptures.json'
    verses = read(verse_path)
    sections = verses['sections']
    refs = {v['text']: v for group in sections.values() for v in group.values()}
    for b in builds:
        for scene in b.nodes:
            number = scene['sceneNumber']
            sections.setdefault(f'EP11_ACT05_SC{number:02}', {})[scene['title']] = refs[VERSES[b.route][number - 1]]

    title_path = ROOT / 'packages/narrative-core/act-title-allusions.json'
    titles = read(title_path)
    titles.update(EP11_ACT05_SACRED=TITLES['star'], EP11_ACT05_WORLD=TITLES['chariot'])
    for path, data in [(chapter_path, chapter), (manifest_path, manifest), (asset_path, retained + assets),
                       (names_path, names), (verse_path, verses), (title_path, titles)]:
        write(path, data)
    for b in builds:
        print(b.route, len(b.nodes), 'scenes,', len(b.images), 'CGs,',
              sum(len(scene['segments']) for scene in b.nodes), 'segments')


if __name__ == '__main__':
    main()

