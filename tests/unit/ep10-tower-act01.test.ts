import { beforeAll, expect, it } from 'vitest';
import { loadReaderContent } from '../../scripts/load-content';
import {
  advance,
  choose,
  completionTarget,
  continueChapter,
  currentCg,
  initialState,
  markRead,
  visibleChoices,
  visibleSegments,
  evaluate,
} from '../../packages/narrative-core/engine';
import {
  chapterDirectory,
  initialReadingState,
  navigableScenes,
  openDirectorySection,
  sceneScripture,
} from '../../packages/narrative-core/directory';
import { galleryEntries } from '../../apps/web-vn/src/engine/gallery';
import { restoreSave } from '../../apps/web-vn/src/storage/saves';
import { openingCost } from '../../packages/narrative-core/campaign';
import type { GameState } from '../../packages/narrative-core/schema';

let story: Awaited<ReturnType<typeof loadReaderContent>>;
const prefix = 'EP10_TOWER_ACT01_COMMON_';
const entry = prefix + 'SC01';
const interlude = 'EP_INTERLUDE_EAST_ALARM';
const rescue = interlude + '_EAST_RESCUE';
const endings = {
  WORLD: interlude + '_ACT01_SC01_W_TOWER',
  HELD: interlude + '_ACT05_SC02_S_F15_T_COMMON',
  NO_OFFER: interlude + '_ACT05_SC02_S_F15_T_COMMON',
};
beforeAll(async () => {
  story = await loadReaderContent();
});
function close(origin: keyof typeof endings, t: number) {
  const s = initialState({ ...story, manifest: { ...story.manifest, start: endings[origin] } });
  s.politicalRoute = s.campaign!.politicalRoute = origin === 'WORLD' ? 'WORLD' : 'SACRED';
  s.flags[rescue] = origin === 'WORLD' ? 'UNSET' : origin;
  s.clear.shalia = origin === 'HELD' ? 3 : 0;
  s.clear.tamara = t;
  s.campaign!.politicalPoints = 80;
  s.campaign!.unrest = 75;
  s.readChapters.push('EP09');
  s.currentSegmentIndex = visibleSegments(story, s).length - 1;
  s.contentVersion = '0.32.0-ep10-star-act01.reader-v1';
  return restoreSave(s, story).state;
}
function persistent(s: GameState) {
  return {
    clear: s.clear,
    flags: s.flags,
    campaign: s.campaign,
    politicalRoute: s.politicalRoute,
    tarotRoute: s.tarotRoute,
    politicalScore: s.politicalScore,
  };
}
it('continues both historical origins without a tarot resolver, and charges the existing chapter fee only once', () => {
  for (const origin of ['WORLD', 'HELD', 'NO_OFFER'] as const) {
    const source = close(origin, 3);
    expect(completionTarget(story, source)).toBe(entry);
    expect(navigableScenes(story, source).has(entry)).toBe(false);
    const entering = markRead(story, source);
    const state = continueChapter(story, source);
    expect(state.currentSceneId).toBe(entry);
    const cost = openingCost(story.plan!, 'EP10', 75);
    expect(state.campaign!.politicalPoints).toBe(80 - cost!);
    expect(state.campaign!.upkeep).toEqual([{ chapter: 'EP10', cost, unrest: 75 }]);
    expect(state.politicalRoute).toBe(source.politicalRoute);
    expect(state.tarotRoute).toBe('NONE');
    expect(state.campaign!.tarotRoute).toBe('NONE');
    expect(state.clear).toEqual(source.clear);
    expect(state.flags).toEqual(entering.flags);
    expect(openDirectorySection(story, entering, entry)).toEqual(state);
    expect(navigableScenes(story, state).has('EP10_CHARIOT_ACT01_SC01')).toBe(false);
    expect(navigableScenes(story, state).has('EP10_STAR_ACT01_SC01')).toBe(false);
    expect(restoreSave(state, story).state).toEqual(state);
    const replay = continueChapter(story, {
      ...state,
      currentSceneId: source.currentSceneId,
      currentSegmentIndex: source.currentSegmentIndex,
    });
    expect(replay.campaign!.upkeep).toEqual(state.campaign!.upkeep);
    expect(replay.campaign!.politicalPoints).toBe(state.campaign!.politicalPoints);
    const atFee = close(origin, 0);
    atFee.campaign!.politicalPoints = cost!;
    expect(continueChapter(story, atFee).currentSceneId).toBe(
      story.manifest.resourceExhaustionEnding!.scene
    );
  }
  const unconfirmed = close('HELD', 1);
  unconfirmed.flags[rescue] = 'UNSET';
  expect(completionTarget(story, unconfirmed)).toBeUndefined();
  // Already committed compatible Tower saves are accepted without overwriting the tarot.
  const locked = close('WORLD', 1);
  locked.tarotRoute = locked.campaign!.tarotRoute = 'TOWER';
  expect(continueChapter(story, locked).tarotRoute).toBe('TOWER');
});
it('plays all 168 combinations: eight reply combinations × seven T CLEAR values × three origins', () => {
  for (const origin of ['WORLD', 'HELD', 'NO_OFFER'] as const)
    for (let t = 0; t <= 6; t++)
      for (let mask = 0; mask < 8; mask++) {
        const start = continueChapter(story, close(origin, t));
        let state = start;
        const base = persistent(start),
          images = new Set<string>(),
          sections = new Set<number>();
        let menus = 0,
          tRead = 0,
          handover = 0;
        for (let count = 0; count < 25; count++) {
          const scene = story.scenes[state.currentSceneId];
          expect(scene.id.startsWith(prefix)).toBe(true);
          expect(evaluate(state, scene.availableWhen!)).toBe(true);
          expect(sceneScripture(scene)).toBeDefined();
          expect(persistent(state)).toEqual(base);
          sections.add(scene.sceneNumber!);
          expect(scene.completionFlags).toBeUndefined();
          expect(scene.completionEffects).toBeUndefined();
          expect(scene.settlements).toBeUndefined();
          const segments = visibleSegments(story, state);
          segments.forEach((p, index) => {
            const cg = currentCg(story, { ...state, currentSegmentIndex: index });
            if (cg) images.add(cg);
            if (p.text.includes('格哈德將龍喉探針交付給她')) handover++;
            if (p.when && p.speaker === 'TAMARA') {
              tRead++;
              expect(p.id).toBe(t === 0 ? 'L011' : t <= 2 ? 'L012' : t <= 4 ? 'L013' : 'L014');
            }
          });
          state.currentSegmentIndex = segments.length - 1;
          if (scene.kind === 'end') {
            expect(scene.completion?.scope).toBe('ACT');
            expect(scene.completion?.nextLabel).toContain('The Last Stand');
            expect(completionTarget(story, state)).toBe(
              origin === 'HELD' ? 'EP10_TOWER_ACT02_A_SC01' : 'EP10_TOWER_ACT02_B_SC01'
            );
            expect(segments.at(-1)).toMatchObject({ text: ' ', visual: 'BLACK' });
            expect(persistent(markRead(story, state))).toEqual(base);
            break;
          }
          if (scene.kind === 'choice') {
            expect(scene.pov).toBe('OLIVIA');
            expect(scene.choiceMode).toBe('DIALOGUE_FLAVOR');
            const choices = visibleChoices(story, state);
            expect(choices.length).toBe(2);
            expect(choices.every((c) => c.effects.length === 0)).toBe(true);
            state = choose(story, state, choices[(mask >> menus) & 1].id);
            menus++;
          } else state = advance(story, state);
        }
        expect(story.scenes[state.currentSceneId].kind).toBe('end');
        expect(menus).toBe(3);
        expect(tRead).toBe(1);
        expect(handover).toBe(1);
        expect(sections.size).toBe(4);
        expect([...images]).toEqual(
          story.assets.filter((a) => a.id.startsWith('LE_' + prefix)).map((a) => a.id)
        );
      }
}, 30000);
it('exposes four Tower sections and nine illustrations only in its own free-reading/gallery category', () => {
  const tower = initialReadingState(story, 'TOWER');
  const chapter = chapterDirectory(story, [], tower, 'TOWER').find((c) => c.id === 'EP10')!;
  expect(chapter.acts[0].title).toBe('Children of Men');
  expect(chapter.acts[0].sections).toHaveLength(4);
  const keys = navigableScenes(story, tower, true, 'TOWER');
  for (const section of chapter.acts[0].sections) expect(keys.has(section.id)).toBe(true);
  const opened = openDirectorySection(story, tower, entry, true, 'TOWER');
  expect(opened.tarotRoute).toBe('NONE');
  expect(opened.campaign!.upkeep).toEqual([]);
  for (const route of ['SACRED', 'WORLD'] as const)
    expect(navigableScenes(story, initialReadingState(story, route), true, route).has(entry)).toBe(
      false
    );
  expect(
    galleryEntries(story).filter((e) =>
      e.locations.some((l) => l.chapter === 'EP10' && l.act === 'ACT01' && l.route === 'TOWER')
    )
  ).toHaveLength(9);
});
