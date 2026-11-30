"""Import the authored Chariot opening from the six-scene v1.1 production pack."""
import importlib.util
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location('ep09_act05', ROOT / 'scripts/import-ep09-act05.py')
act05 = importlib.util.module_from_spec(spec)
spec.loader.exec_module(act05)
base, core = act05.base, act05.core

ENTRY = 'EP10_CHARIOT_ACT01_SC01'
PREVIOUS = 'EP_INTERLUDE_EAST_ALARM'
SOURCE = 'sources/ep10/act01/chariot'
FILM = 'The Leopard'
BGM = ['BGM_SIGIL', 'BGM_SIGIL', 'BGM_SIGIL', 'BGM_MOTIF', 'BGM_LEDGER', 'BGM_DANCE']
NEW_ROLES = {
    '艾維斯': ('AIVIS', '艾維斯'),
    '諾雷拉': ('NORELA', '諾雷拉'),
    '雷昂德': ('LEONARD', '雷昂德'),
}
ASSETS = []


def eq(path, value):
    return dict(path=path, op='eq', value=value)


def world_entry_when():
    return core.both(
        eq('politicalRoute', 'WORLD'), dict(path='clear.shalia', op='gte', value=1),
        {'any': [eq('tarotRoute', 'NONE'), eq('tarotRoute', 'CHARIOT')]})


class Reader(base.Reader):
    def __init__(self, audit):
        self.folder = 'ep10-chariot'
        self.chapter, self.act, self.route = 'EP10', 'ACT01', 'WORLD'
        self.source = f'{SOURCE}/01_FULL_SCRIPT.md'
        self.audit = audit
        self.images = {row['id']: row['id'] for row in audit['images']}
        self.visited = set()

    def id(self, section, suffix=''):
        return f'EP10_CHARIOT_ACT01_SC{section:02}{suffix}'

    def start_scene(self, section, script, suffix='', image=None):
        self.start(section, suffix, image, title=script['title'])
        self.node.update(
            planNodeId='EP10_ACT01',
            version='1.1.0',
            pov={'Olivia': 'OLIVIA', 'Aivis': 'AIVIS'}[script['pov']],
            bgm=BGM[section-1],
            knowledge=dict(knows=[script['knowledge_constraints']], withheld=[]),
        )
        self.node['cast'] = [self.node['pov']]

    def menu(self, section, script, choice, line):
        assert choice['owner'] == script['pov'] == 'Olivia'
        assert choice['scene_id'] == self.id(section) and choice['kind'] == 'FLAVOR_ONLY'
        assert not any(choice[field] for field in (
            'persistent_effects', 'political_score_delta', 'turbulence_delta',
            'clear_delta', 'flags_set', 'flags_unset',
        ))
        assert choice['rejoin'] == 'RESUME_AFTER_CHOICE' and len(choice['options']) == 3
        options = []
        for option in choice['options']:
            assert not option['effects'] and option['next'] == choice['rejoin']
            options.append(self.option(option['id'], option['label'], self.id(section, '_' + option['id'])))
        self.question(choice['title'], line, options, flavor=True)
        image = self.held
        assert image == choice['cg_id'], choice['choice_id']
        for option in choice['options']:
            self.start_scene(section, script, '_' + option['id'], image)
            for row in option['lines']:
                found = re.fullmatch(r'([^：]+)：(「.+」)', row)
                assert found and found[1] in core.ROLES, row
                self.emit(found[2], line, role=found[1])
            self.finish(next=self.id(section, '_COMMON'))
        self.start_scene(section, script, '_COMMON', image)

    def read(self, parts, choices):
        checks = {row['id']: row for row in self.audit['images']}
        for section, script in enumerate(parts, 1):
            assert script['scene_id'] == self.id(section) and script['route'] == 'CHARIOT'
            assert script['next_scene_id'] == (self.id(section+1) if section<6 else 'EP10_CHARIOT_ACT02_SC01')
            assert not script['effects']
            self.start_scene(section, script)
            for line, segment in enumerate(script['segments'], 1):
                kind = segment['type']
                if kind == 'cg':
                    key = segment['cg_id']
                    assert checks[key]['scene'] == self.id(section) and key not in self.visited
                    self.visited.add(key)
                    self.cue(key, line)
                elif kind == 'choice':
                    key = segment['choice_id']
                    assert key in script['choices'] and key not in self.visited
                    self.visited.add(key)
                    self.menu(section, script, choices[key], line)
                elif kind == 'dialogue':
                    assert segment['speaker'] in core.ROLES
                    self.emit('「' + segment['text'] + '」', line, role=segment['speaker'])
                elif kind == 'narration':
                    text = segment['text']
                    # The ending card and next-act cue are rendered by the chapter UI.
                    if text not in ('**ACT01 END**', '*NEXT ACT02 — 權勢滔天*'):
                        self.emit(text, line)
                else:
                    raise ValueError(f'Unrecognized segment {kind}')
            if section < 6:
                self.finish(next=self.id(section+1))
            else:
                self.finish(kind='end', completion=dict(
                    title=f'第一幕完 · {FILM}', scope='ACT', nextChapterId=self.chapter,
                    policy='NO_SCORING', pendingLabel='第二幕 · 敬請期待'))
        assert self.visited == set(checks) | set(choices), self.visited


def connect_interlude():
    path = ROOT / 'content/episodes/east-alarm/chapter.json'
    previous = core.read(path)
    endings = [scene for scene in previous['scenes'] if '_W' in scene['id'] and
               scene.get('completion', {}).get('scope') == 'CHAPTER']
    assert len(endings) == 1, [s['id'] for s in endings]
    endings[0]['completion'].update(nextSceneId=ENTRY, nextLabel='第十章〈Viva La Vida〉',
                                    continueLabel='進入第十章')
    core.write(path, previous)


def main():
    core.scenes.clear()
    core.ROLES.update(NEW_ROLES)
    ASSETS.clear()
    folder = ROOT / 'content' / SOURCE
    audit = core.read(folder / 'asset-audit.json')
    for file, checksum in audit['sourceChecksums'].items():
        assert core.sha((folder / file).read_bytes()) == checksum, file
    for image in audit['images']:
        assert core.sha((ROOT / image['path']).read_bytes()) == image['sha256'], image['path']
        ASSETS.append(dict(id=image['id'], type='cg', src=image['path'],
                           label=image['label'], status='APPROVED', source=audit['archive']))
    reader = Reader(audit)
    parts = core.read(folder / 'scenes.json')
    choices = {item['choice_id']: item for item in core.read(folder / 'choices.json')}
    assert len(parts) == 6 and len(choices) == 5 and len(ASSETS) == 18
    reader.read(parts, choices)
    path = ROOT / 'content/episodes/ep10/chapter.json'
    path.parent.mkdir(parents=True, exist_ok=True)
    previous = core.read(path)['scenes'] if path.exists() else []
    scenes = [scene for scene in previous if not scene['id'].startswith('EP10_CHARIOT_ACT01_')]
    core.write(path, dict(schemaVersion=1, id='EP10', version='1.1.0',
                          status='DRAFT', source='戰車線第一幕 v1.1 完整劇本及 18 張 CG。', scenes=scenes+core.scenes))
    connect_interlude()

    path = ROOT / 'content/manifests/story.json'
    manifest = core.read(path)
    manifest['version'] = '0.31.0-ep10-chariot-act01'
    entry = next(chapter for chapter in manifest['chapters'] if chapter['id'] == 'EP10')
    entry.update(title='Viva La Vida', subtitle='王權的讓位', status='DRAFT_AVAILABLE',
                 file='episodes/ep10/chapter.json', entry=ENTRY, entryAfter=PREVIOUS,
                 entryWhen=world_entry_when(),
                 entryEffects=dict(when=eq('tarotRoute', 'NONE'), effects=[dict(type='reinforce', value=True)]))
    core.write(path, manifest)
    path = ROOT / 'content/manifests/assets.json'
    core.write(path, [item for item in core.read(path) if not item['id'].startswith('EP10_CHARIOT_ACT01_')]+ASSETS)
    path = ROOT / 'packages/narrative-core/act-titles.json'
    titles = core.read(path)
    titles.update(EP10_ACT01=FILM, EP10_ACT01_WORLD=FILM)
    core.write(path, titles)
    print(len(core.scenes), 'nodes', sum(len(s['segments']) for s in core.scenes), 'segments',
          sum(len(s['choices']) for s in core.scenes), 'options', len(ASSETS), 'CGs')


if __name__ == '__main__':
    main()
    if (ROOT / 'content/sources/ep10/act01/star/asset-audit.json').exists():
        import runpy
        runpy.run_path(str(ROOT / 'scripts/import-ep10-star-act01.py'), run_name='__main__')
