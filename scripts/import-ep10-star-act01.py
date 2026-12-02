"""Import the seven Star scenes and the exact 25-shot v1.1 sequence."""
import importlib.util
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location('ep10_chariot', ROOT / 'scripts/import-ep10-chariot-act01.py')
chariot = importlib.util.module_from_spec(spec)
spec.loader.exec_module(chariot)
base, core, eq = chariot.base, chariot.core, chariot.eq

PREFIX = 'EP10_STAR_ACT01_'
ENTRY = PREFIX + 'SC01'
SOURCE = 'sources/ep10/act01/star'
FILM = 'A Royal Night Out'
RESCUE = chariot.PREVIOUS + '_EAST_RESCUE'
STAR_FACTS = {
    'AIVIS_TRIUMPH_RETURN': '確認艾維斯已凱旋回到王都。',
    'SHALIA_RETURNED': '確認莎莉雅與第三騎士團已返回王都。',
    'AIVIS_SUCCESSION_DEFERRED': '艾維斯暫停競爭王位，保留法定資格。',
}
PROMPTS = {1:'回應芬利', 3:'回應艾維斯', 5:'向哥哥一家道別', 6:'回應艾維斯對改革的看法'}
BGM = ['BGM_SIGIL', 'BGM_SIGIL', 'BGM_DANCE', 'BGM_SIGIL', 'BGM_MOTIF', 'BGM_LEDGER', 'BGM_MOTIF']
ROLES = {**chariot.NEW_ROLES, '米耶爾': ('MIEL', '米椰爾'),
         '副官': ('THIRD_ORDER_ADJUTANT', '副官'), '孩子': ('AIVIS_CHILD', '孩子')}


class Reader(base.Reader):
    def __init__(self, images):
        self.folder, self.chapter, self.act, self.route = 'ep10-star', 'EP10', 'ACT01', 'SACRED'
        self.source = f'{SOURCE}/01_FULL_SCRIPT.md'
        self.images = {row['id']: row['id'] for row in images}
        self.shot_order = []

    def id(self, section, suffix=''):
        return f'{PREFIX}SC{section:02}{suffix}'

    def start_part(self, section, title, suffix='', image=None):
        self.start(section, suffix, image, title=title)
        self.node.update(planNodeId='EP10_ACT01', version='1.1.0', bgm=BGM[section-1])

    def paragraph(self, text, ordinal):
        for row in text.splitlines():
            row = row.strip().replace('米耶爾', '米椰爾')
            if not row:
                continue
            match = re.fullmatch(r'([^：]+)：(「.+」)', row)
            if match and match[1] in core.ROLES:
                self.emit(match[2], ordinal, role=match[1])
            else:
                self.emit(row, ordinal)

    def menu(self, section, title, node, ordinal):
        assert section in PROMPTS and node['owner'] == 'OLIVIA'
        assert node['persist'] is False and node['merge'] == 'NEXT_NODE'
        assert len(node['options']) == 3
        replies = list(zip('ABC', node['options'], strict=True))
        choices = []
        for index, (letter, option) in enumerate(replies, 1):
            assert option['id'] == self.id(section, f'_COSMETIC_{index}')
            assert not option['effects'] and option['next'] == 'MERGE'
            choices.append(self.option(letter, option['label'], self.id(section, '_' + letter)))
        self.question(PROMPTS[section], ordinal, choices, flavor=True)
        image = self.held
        for letter, option in replies:
            self.start_part(section, title, '_' + letter, image)
            self.emit('「' + option['label'] + '」', ordinal, role='奧莉薇雅')
            self.paragraph(option['response'], ordinal)
            self.finish(next=self.id(section, '_COMMON'))
        self.start_part(section, title, '_COMMON', image)

    def render(self, scenes):
        menus, flags = set(), []
        for section, scene in enumerate(scenes, 1):
            title = scene['title']
            assert scene['scene_id'] == self.id(section) and scene['pov'] == 'OLIVIA'
            self.start_part(section, title)
            for ordinal, node in enumerate(scene['nodes'], 1):
                if node['type'] == 'cg_text':
                    cg = node['cg_id']
                    assert cg.startswith(self.id(section) + '_CG')
                    self.shot_order.append(cg)
                    self.cue(cg, ordinal)
                    self.paragraph(node['text'], ordinal)
                elif node['type'] == 'cosmetic_choice':
                    assert section not in menus
                    menus.add(section)
                    self.menu(section, title, node, ordinal)
                else:
                    raise ValueError(f"Unexpected Star node {node['type']}")
            assert scene['on_complete_flags'] == {
                2: ['AIVIS_TRIUMPH_RETURN', 'SHALIA_RETURNED'], 7: ['AIVIS_SUCCESSION_DEFERRED']
            }.get(section, [])
            if scene['on_complete_flags']:
                flags.extend(scene['on_complete_flags'])
                self.node['completionFlags'] = {'EP10_STAR_' + f: True for f in scene['on_complete_flags']}
            if section < 7:
                assert scene['next_scene_id'] == self.id(section+1)
                self.finish(next=self.id(section+1))
            else:
                assert scene['next_scene_id'] == 'EP10_STAR_ACT02_SC01'
                self.finish(kind='end', completion=dict(title=f'第一幕完 · {FILM}', scope='ACT',
                    nextChapterId='EP10', policy='NO_SCORING', pendingLabel='第二幕 · 敬請期待'))
        assert menus == PROMPTS.keys()
        assert len(flags) == len(STAR_FACTS) and set(flags) == STAR_FACTS.keys()


def connect_interlude():
    path = ROOT / 'content/episodes/east-alarm/chapter.json'
    pack = core.read(path)
    dispatched = [s for s in pack['scenes'] if s['id'].startswith(chariot.PREVIOUS + '_ACT05_SC02_S_')
                  and '_DEFENSE' not in s['id'] and '_T_' not in s['id']
                  and s.get('completion', {}).get('scope') == 'CHAPTER']
    assert len(dispatched) == 1, [s['id'] for s in dispatched]
    dispatched[0]['completion'].update(nextSceneId=ENTRY, nextLabel='第十章〈Viva La Vida〉',
                                        continueLabel='進入第十章')
    core.write(path, pack)


def main():
    core.scenes.clear()
    core.ROLES.update(ROLES)
    core.ROLES['米椰爾'] = ROLES['米耶爾']
    source = ROOT / 'content' / SOURCE
    audit = core.read(source / 'asset-audit.json')
    for file, checksum in audit['sourceChecksums'].items():
        assert core.sha((source / file).read_bytes()) == checksum, file
    data = core.read(source / 'act01_content.json')
    assert data['route_requirements'] == {'ROUTE_06': 'SACRED', 'TAROT_ROUTE': 'STAR'}
    assert len(data['scenes']) == 7 and len(audit['images']) == 25
    reader = Reader(audit['images'])
    reader.render(data['scenes'])
    assert reader.shot_order == [row['id'] for row in audit['images']]
    for row in audit['images']:
        assert core.sha((ROOT / row['path']).read_bytes()) == row['sha256']

    path = ROOT / 'content/episodes/ep10/chapter.json'
    chapter = core.read(path)
    chapter.update(source='戰車線與星星線第一幕 v1.1 完整劇本及 43 張 CG。',
                   scenes=[s for s in chapter['scenes'] if not s['id'].startswith(PREFIX)] + core.scenes)
    core.write(path, chapter)
    connect_interlude()

    path = ROOT / 'content/manifests/story.json'
    manifest = core.read(path)
    manifest['version'] = '0.32.0-ep10-star-act01'
    for flag, description in STAR_FACTS.items():
        manifest['flags']['EP10_STAR_' + flag] = dict(initial=False, description=description)
    chapter = next(row for row in manifest['chapters'] if row['id'] == 'EP10')
    sacred = eq('politicalRoute', 'SACRED')
    unassigned = eq('tarotRoute', 'NONE')
    dispatched, unset = core.eq(RESCUE, 'DISPATCHED'), core.eq(RESCUE, 'UNSET')
    # The current campaign reveals the Star opening after dispatch and commits
    # the Sacred tarot route in ACT02. An already committed compatible save
    # can read the same opening.
    chapter['entryWhen'] = {'any': [chariot.world_entry_when(), core.both(sacred, {'any': [
        core.both(unassigned, dispatched),
        core.both(eq('tarotRoute', 'STAR'), {'any': [dispatched, unset]}),
    ]})]}
    chapter['readingEntryWhen'] = core.both(sacred, unassigned)
    chapter['entryEffects'] = dict(when=core.both(eq('politicalRoute', 'WORLD'), unassigned),
                                   effects=[dict(type='reinforce', value=True)])
    core.write(path, manifest)
    path = ROOT / 'content/manifests/assets.json'
    assets = [a for a in core.read(path) if not a['id'].startswith(PREFIX)]
    assets.extend(dict(id=row['id'], type='cg', src=row['path'], label=row['label'],
                       status='APPROVED', source=audit['archive']) for row in audit['images'])
    core.write(path, assets)
    path = ROOT / 'content/characters/index.json'
    characters = core.read(path)
    characters.setdefault('AIVIS_CHILD', '孩子')
    core.write(path, characters)
    path = ROOT / 'packages/narrative-core/act-titles.json'
    titles = core.read(path)
    titles['EP10_ACT01_SACRED'] = FILM
    core.write(path, titles)
    print(len(core.scenes), 'nodes', sum(len(s['segments']) for s in core.scenes), 'segments',
          sum(len(s['choices']) for s in core.scenes), 'options', len(audit['images']), 'CGs')


if __name__ == '__main__':
    main()
    if (ROOT / 'content/sources/ep10/act01/tower/asset-audit.json').exists():
        import runpy
        runpy.run_path(str(ROOT / 'scripts/import-ep10-tower-act01.py'), run_name='__main__')
