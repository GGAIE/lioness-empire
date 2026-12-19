"""Import Star and Chariot ACT04 into the existing chapter, including their ACT03 handoffs."""
import re
import runpy
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
CONTENT = ROOT / 'content'
previous = runpy.run_path(str(ROOT / 'scripts/import-ep11-act03.py'), run_name='court_act04_helpers')
Builder, read, write, eq, every, either, flag, PREVIEW_TONE = (
    previous[k] for k in ('Builder', 'read', 'write', 'eq', 'every', 'either', 'flag', 'PREVIEW_TONE')
)
VERSION = '0.46.0-ep11-court-act04'
TITLES = {'star': '王冠的重量', 'chariot': '第一份政務'}
ARCHIVES = {
    'star': 'Lioness_Empire_EP11_Star_ACT04_16CG_1080p_v1.0.zip',
    'chariot': 'Lioness_Empire_EP11_Chariot_ACT04_36CG_1080p_v1.0.zip',
}
HANDOFFS = {
    'star': 'EP11_STAR_ACT03_SC05',
    'chariot': 'EP11_CHARIOT_ACT03_SC06_F03_COMMON',
}
NEW_ROLES = {
    '請願人': 'EP11_STAR_ACT04_PETITIONER',
    '搬運工': 'EP11_STAR_ACT04_CARRIER',
    '救護所人員': 'EP11_STAR_ACT04_AID_WORKER',
    '市民': 'EP11_STAR_ACT04_CIVILIAN',
    '承辦官': 'EP11_CHARIOT_ACT04_CLERK',
    '事務代表': 'EP11_CHARIOT_ACT04_DELEGATE',
    '城防聯絡員': 'EP11_CHARIOT_ACT04_GUARD_LIAISON',
    '學院技師': 'EP11_CHARIOT_ACT04_TECHNICIAN',
    '居民': 'EP11_CHARIOT_ACT04_RESIDENT',
    '本地工人': 'EP11_CHARIOT_ACT04_WORKER',
    '聖光會聯絡人': 'EP11_CHARIOT_ACT04_CHURCH_LIAISON',
}
previous['ROLES'].update({
    **NEW_ROLES,
    '守衛': 'PALACE_GUARD',
    '王室文官': 'ROYAL_SCRIBE',
    '艾琳達的附記': 'ALINDA',
    '地方代表': 'LOCAL_DELEGATE',
})
VERSES = {
    'star': ['你手若有行善的力量，不可推辭', '所求於管家的，是要他有忠心',
             '你們各人的重擔要互相擔當', '總要在行為和誠實上', '這事也記錄在書上'],
    'chariot': ['求你也給我水泉', '這事太重，你獨自一人辦理不了', '但要凡事察驗',
                '他使風颳起，水便流動', '拿點水來，你們洗洗腳', '事情的終局強如事情的起頭'],
}

COORDINATED = eq('historicalFlags.STAR_MAGIC_SEATS_RESOLVED', True)
UNRESOLVED = every({'not': COORDINATED}, either(*(
    eq('historicalFlags.STAR_EP10_FINLEY_RESOLUTION', v) for v in ('JOINT_FAILED', 'ROYAL_ONLY')
)))
KNOWN_STAR_CASES = {
    'finley_secretary_seal_access': [
        ('held', eq('historicalFlags.FINLEY_SECRETARY_SEAL', True)),
        ('not_held', eq('historicalFlags.FINLEY_SECRETARY_SEAL', False)),
    ],
    'academy_cooperation_and_actual_information_access': [
        ('coordinated', COORDINATED), ('unresolved', UNRESOLVED),
    ],
}
PENDING_STAR_SELECTORS = {
    'ending_tone_preview', 'shalia_information_access',
    'tamara_information_access', 'alinda_information_access',
}


def new_builder(route):
    return Builder(route, act='ACT04', archive=ARCHIVES[route])


def end_act(builder, target):
    if target:
        builder.close(target)
    else:
        builder.close(None, kind='end', completion=dict(
            scope='ACT', title='第四幕完 · ' + TITLES[builder.route], nextChapterId='EP11',
            policy='NO_SCORING', pendingLabel='第五幕 · 敬請期待',
        ))


def star_dialogue(builder, block):
    if block['type'] == 'optional':
        cond = block['condition']
        assert cond['progress_role'] in ('alinda', 'finley', 'shalia', 'tamara')
        assert cond['operator'] == '>=' and cond['value'] == 3 and not block['otherwise']
        when = dict(path='clear.' + cond['progress_role'], op='gte', value=cond['value'])
        for line in block['text']:
            builder.line(line, when)
        return

    assert block['type'] == 'exclusive_variant'
    selector = block['selector_scope']
    assert selector in KNOWN_STAR_CASES or selector in PENDING_STAR_SELECTORS, selector
    cases = KNOWN_STAR_CASES.get(selector, [])
    for case, when in cases:
        for line in block['cases'][case]:
            builder.line(line, when)
    if block['fallback']:
        # The source's neutral authorization bridge keeps CG03 and the
        # delivery sequence coherent while the ending tone is unverified.
        when = {'not': either(*(condition for _, condition in cases))} if cases else None
        for line in block['fallback']:
            builder.line(line, when)


def star():
    b = new_builder('star')
    contract = read(b.directory / 'scene_contract.json')
    assert not contract['choices'] and not contract['effects']
    assert len(contract['scenes']) == 5 and len(b.images) == 16
    for scene in contract['scenes']:
        assert not scene['choices'] and not scene['effects']
        b.begin(scene['scene_id'], scene['title'])
        if scene['pov'] == 'CIVILIAN':
            pov = NEW_ROLES['市民']
            b.node.update(pov=pov, cast=[pov])
        else:
            assert scene['pov'] == 'OLIVIA'
        for beat in scene['segments']:
            lines = [line for line in beat['text'] if line != '【ACT04 END】']
            b.beat(beat['cg_id'], lines, title=beat['title'])
            for block in beat['dialogue_blocks']:
                star_dialogue(b, block)
        end_act(b, scene['next_scene_id'])
    return b


def chariot():
    b = new_builder('chariot')
    contract = read(b.directory / 'scene_contract.json')
    assert not contract['choices'] and not contract['gameplay_writes'] and not contract['ending_resolver_called']
    assert contract['entry'] == 'EP11_CHARIOT_ACT04_SC01' and contract['exit'] is None
    assert contract['presentation_selector']['local_interface'] == 'chariot_presentation_tier'
    slots = set(contract['variant_slots'])
    manifest = b.expected
    scenes = read(b.directory / 'scenes.json')
    assert len(scenes) == 6 and len(b.images) == 36
    for scene in scenes:
        assert scene['pov'] == 'Olivia'
        b.begin(scene['id'], scene['title'])
        for beat in scene['beats']:
            if beat.get('type') == 'variant_slot':
                slot = beat['slot_id']
                slots.remove(slot)
                assert beat['selector'] == 'chariot_presentation_tier'
                assert set(beat['variants']) == set(contract['presentation_selector']['allowed'])
                for tone, variant in beat['variants'].items():
                    cg = variant['cg_id']
                    assert manifest[cg]['variant'] == tone and manifest[cg]['slot'] == slot
                    assert all(block['type'] == 'line' for block in variant['blocks'])
                    b.beat(cg, [block['text'] for block in variant['blocks']],
                           flag(PREVIEW_TONE, tone), variant['title'])
                continue
            cg = beat['cg_id']
            assert manifest[cg]['variant'] == 'COMMON'
            b.beat(cg, [p['text'] for p in beat['blocks'] if p['type'] == 'line'], title=beat['title'])
            for block in beat['blocks']:
                if block['type'] == 'fade_out':
                    b.line('【FADE OUT】')
                elif block['type'] == 'act_end':
                    assert block['target'] is None and scene['next_scene'] is None
                else:
                    assert block['type'] == 'line', block
        end_act(b, scene['next_scene'])
    assert not slots
    return b


def main():
    builds = [star(), chariot()]
    nodes = [s for b in builds for s in b.nodes]
    assets = [a for b in builds for a in b.asset_entries()]
    assert len({s['id'] for s in nodes}) == len(nodes) == 11
    assert len({a['id'] for a in assets}) == len(assets) == 52
    names_path = CONTENT / 'characters/index.json'
    names = read(names_path) | {key: label for label, key in NEW_ROLES.items()}
    assert all(who in names for s in nodes for who in s['cast'])

    chapter_path = CONTENT / 'episodes/ep11/chapter.json'
    chapter = read(chapter_path)
    earlier = [s for s in chapter['scenes'] if not re.match(r'EP11_(STAR|CHARIOT)_ACT04_', s['id'])]
    scene_index = {s['id']: s for s in earlier}
    for b in builds:
        handoff = scene_index[HANDOFFS[b.route]]['completion']
        assert handoff['scope'] == 'ACT' and handoff['nextChapterId'] == 'EP11'
        handoff.update(nextSceneId=b.nodes[0]['id'], nextLabel=f'第四幕〈{TITLES[b.route]}〉',
                       continueLabel='進入第四幕')
        handoff.pop('pendingLabel', None)
    chapter.update(version='1.4.0', source='第十一章三條路線第一至第四幕，含高塔線四個分支。',
                   scenes=earlier + nodes)

    manifest_path = CONTENT / 'manifests/story.json'
    manifest = read(manifest_path)
    manifest['version'] = VERSION
    asset_path = CONTENT / 'manifests/assets.json'
    retained = [a for a in read(asset_path) if not re.match(r'EP11_(STAR|CHARIOT)_ACT04_', a['id'])]
    verse_path = ROOT / 'packages/narrative-core/scene-scriptures.json'
    verses = read(verse_path)
    sections = verses['sections']
    refs = {v['text']: v for group in sections.values() for v in group.values()}
    for b in builds:
        for scene in b.nodes:
            n = scene['sceneNumber']
            sections.setdefault(f'EP11_ACT04_SC{n:02}', {})[scene['title']] = refs[VERSES[b.route][n-1]]

    title_path = ROOT / 'packages/narrative-core/act-title-allusions.json'
    titles = read(title_path)
    titles.update(EP11_ACT04_SACRED=TITLES['star'], EP11_ACT04_WORLD=TITLES['chariot'])
    for path, data in [(chapter_path, chapter), (manifest_path, manifest), (asset_path, retained + assets),
                       (names_path, names), (verse_path, verses), (title_path, titles)]:
        write(path, data)
    for b in builds:
        print(b.route, len(b.nodes), 'scenes,', len(b.images), 'CGs')


if __name__ == '__main__':
    main()

