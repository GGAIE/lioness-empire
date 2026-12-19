"""Add Tower ACT04 and restore the eight ACT03 shots from the complete art pack."""
import re
import runpy
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
CONTENT = ROOT / 'content'
previous = runpy.run_path(str(ROOT / 'scripts/import-ep11-act03.py'), run_name='ep11_act04_helpers')
read, write, eq, every, either, flag, tower_line = (
    previous[k] for k in ('read', 'write', 'eq', 'every', 'either', 'flag', 'tower_line')
)
PLAN, PLANS, DESTINATIONS = (previous[k] for k in ('PLAN', 'PLANS', 'DESTINATIONS'))

ACT = 'ACT04'
VERSION = '0.45.0-ep11-tower-act04'
TITLE = '王國的餘燼'
ARCHIVE = 'Lioness_Empire_EP11_Tower_ACT04_45CG_1080p_v1.0.zip'
SOURCE = 'sources/ep11/act04/tower/PLAYBACK_ZH.md'
ORIGIN = {route: eq('politicalRoute', route) for route in ('SACRED', 'WORLD')}
OPTIONS = {plan: flag(PLAN, plan) for plan in PLANS}
CONDITIONS = {
    **ORIGIN,
    **OPTIONS,
    '': None,
    'Shared CG: ROUTE_06=SACRED/WORLD': None,
    'TAROT_PATH=CHARIOT': ORIGIN['WORLD'],
    'TAROT_PATH=STAR': ORIGIN['SACRED'],
    **{'A_PLAN=' + plan: condition for plan, condition in OPTIONS.items()},
}
RESULTS = {
    'A': ('EP11_TOWER_A_OTTERDAM_NO_HOMELAND_LEFT', '奧特丹線確認王都已毀，原中央無法恢復。'),
    'B': ('EP11_TOWER_B_RESTORATION_OFFENSIVE_SUCCESS', '卡巴剛德復國聯軍反攻取得決定性戰果。'),
    'C': ('EP11_TOWER_C_RIFT_SEAL_EXECUTED', '卡拉丁・德羅格已啟動並完成地脈封鎖。'),
    'D': ('EP11_TOWER_D_FEIERSTONE_CALM_ESTABLISHED', '啡爾斯敦的日常已建立，收到訪客帶來的消息。'),
}
VERSES = {
    'A': ['忠信的使者叫差他的人心裏舒暢', '二人若不同心，豈能同行呢', '房屋都必有人建造',
          '他們用火焚燒你的聖所', '先前滿有人民的城，現在何竟獨坐'],
    'B': ['計謀都憑籌算立定', '忠信的使臣乃醫人的良藥', '這人可以扶起他的同伴',
          '為弟兄、兒女、妻子、家產爭戰', '豎立旌旗'],
    'C': ['但要凡事察驗', '他摸山，山就冒煙', '你的資財、物件、貨物',
          '地雖改變，山雖搖動到海心', '根基若毀壞，義人還能做甚麼呢'],
    'D': ['滿了一把，得享安靜', '智慧的泉源好像湧流的河水', '喜樂的心乃是良藥',
          '夜晚安歇', '行路來到那裏'],
}

previous['ROLES'].update({
    '米椰爾': 'MIYER', '艾莉西亞（畫外）': 'ALYSSIA', '艾拉（畫外）': 'ELLA',
})


def playback():
    text = (CONTENT / SOURCE).read_text(encoding='utf-8-sig')
    scenes = {}
    for block in re.split(r'^## (?=EP11_)', text, flags=re.M)[1:]:
        header, rest = block.split('\n', 1)
        sid, title = header.split('｜', 1)
        parts = re.split(r'^### (CG\d+)\s*$', rest, flags=re.M)
        assert sid not in scenes and not parts[0].strip()
        shots = []
        for cg, body in zip(parts[1::2], parts[2::2], strict=True):
            blocks = []
            for case, raw in variants(body):
                lines = [tower_line(line) for line in raw.splitlines() if line.strip()]
                blocks.append((case, lines))
            shots.append((sid + '_' + cg, blocks))
        scenes[sid] = title, shots
    return scenes


def variants(text):
    parts = re.split(r'^@([A-Z_]+)\s*$', text, flags=re.M)
    yield '', parts[0]
    yield from zip(parts[1::2], parts[2::2], strict=True)


def tower():
    b = previous['Builder']('tower', act=ACT, archive=ARCHIVE)
    b.source = SOURCE
    scenes = playback()
    contract = read(b.directory / 'scene_contract.json')
    assert contract['cg_total'] == len(b.images) == 45
    assert {s['scene_id'] for s in contract['scenes']} == scenes.keys()
    for scene in contract['scenes']:
        sid = scene['scene_id']
        branch, number = scene['route'][-1], int(sid[-2:])
        assert not scene['has_effective_choice'] and scene['pov'] == 'OLIVIA'
        gate = [flag('TOWER_SUBROUTE', DESTINATIONS[branch]), either(*ORIGIN.values())]
        if branch == 'A':
            gate.append(either(*OPTIONS.values()))
        if branch == 'B':
            gate.append(flag('EP11_TOWER_B_SHALIA_DEATH_CONFIRMED', True))
        b.gate = every(*gate)
        title, shots = scenes[sid]
        assert title == scene['title'] and {cg for cg, _ in shots} == set(scene['cg_ids'])
        b.begin(sid, title)
        for cg, blocks in shots:
            condition = CONDITIONS[b.cg_conditions[cg]]
            common_case, lines = blocks[0]
            assert common_case == ''
            if branch == 'D' and number == 5:
                # Entire visitor scene is exclusive. It needs a stable save
                # node and an unconditional first line in either worldline.
                assert condition in ORIGIN.values() and len(blocks) == 1
                suffix = '_SACRED' if condition == ORIGIN['SACRED'] else ''
                b.held = None
                b.start(suffix, [condition])
                b.beat(cg, lines)
                end_act(b, branch)
            else:
                b.beat(cg, lines, condition)
                for case, replies in blocks[1:]:
                    assert condition is None and case in CONDITIONS
                    for reply in replies:
                        b.line(reply, CONDITIONS[case])
        if branch == 'D' and number == 5:
            continue
        if number == 5:
            end_act(b, branch)
        else:
            target = sid[:-2] + f'{number+1:02}'
            if branch == 'D' and number == 4:
                b.close(target, conditionalNext=dict(when=ORIGIN['SACRED'], next=target + '_SACRED'))
            else:
                b.close(target)
    return b


def end_act(builder, branch):
    builder.close(None, kind='end', completionFlags={RESULTS[branch][0]: True}, completion=dict(
        scope='ACT', title='第四幕完 · ' + TITLE, nextChapterId='EP11',
        policy='NO_SCORING', pendingLabel='第五幕 · 敬請期待',
    ))


def main():
    b = tower()
    assets = b.asset_entries()
    ids = {s['id'] for s in b.nodes}
    assert len(ids) == len(b.nodes) == 21
    names = read(CONTENT / 'characters/index.json')
    assert all(who in names for n in b.nodes for who in n['cast'])

    # Rebuild the preceding act from the complete CG manifest, preserving every
    # scene ID and dialogue segment index so existing saves resume in place.
    previous['main']()
    chapter_path = CONTENT / 'episodes/ep11/chapter.json'
    chapter = read(chapter_path)
    scenes = [s for s in chapter['scenes'] if s['act'] != ACT]
    links = set()
    for scene in scenes:
        if scene['act'] != 'ACT03' or not scene['id'].startswith('EP11_TOWER_') or not scene.get('completion'):
            continue
        target = scene['id'].split('_ACT03_', 1)[0] + '_ACT04_SC01'
        assert target in ids
        scene['completion'].update(nextSceneId=target, nextLabel=f'第四幕〈{TITLE}〉', continueLabel='進入第四幕')
        scene['completion'].pop('pendingLabel', None)
        links.add(target)
    assert len(links) == 4
    chapter.update(version='1.3.0', source='第十一章第一至第三幕，另含高塔線第四幕的四個分支。',
                   scenes=scenes + b.nodes)

    manifest_path = CONTENT / 'manifests/story.json'
    manifest = read(manifest_path)
    manifest['version'] = VERSION
    manifest['flags'].update({key: dict(initial=False, description=description)
                              for key, description in RESULTS.values()})
    asset_path = CONTENT / 'manifests/assets.json'
    retained_assets = [a for a in read(asset_path) if not re.match(r'EP11_TOWER_[ABCD]_ACT04_', a['id'])]
    verse_path = ROOT / 'packages/narrative-core/scene-scriptures.json'
    verses = read(verse_path)
    sections = verses['sections']
    references = {v['text']: v for group in sections.values() for v in group.values()}
    for s in b.nodes:
        number, branch = s['sceneNumber'], s['id'].split('_')[2]
        sections.setdefault(f'EP11_ACT04_SC{number:02}', {})[s['title']] = references[VERSES[branch][number-1]]
    title_path = ROOT / 'packages/narrative-core/act-title-allusions.json'
    titles = read(title_path)
    titles['EP11_ACT04_TOWER'] = TITLE
    for path, data in [(chapter_path, chapter), (manifest_path, manifest), (asset_path, retained_assets + assets),
                       (verse_path, verses), (title_path, titles)]:
        write(path, data)
    print('Tower ACT04:', len(b.nodes), 'nodes,', len(assets), 'CGs')


if __name__ == '__main__':
    main()

