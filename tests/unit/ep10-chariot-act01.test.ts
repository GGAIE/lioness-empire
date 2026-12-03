import { beforeAll, expect, it } from 'vitest';
import { loadReaderContent } from '../../scripts/load-content';
import { restoreSave } from '../../apps/web-vn/src/storage/saves';
import { galleryEntries } from '../../apps/web-vn/src/engine/gallery';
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
} from '../../packages/narrative-core/engine';
import { openingCost } from '../../packages/narrative-core/campaign';
import {
  initialReadingState,
  navigableScenes,
  openDirectorySection,
  sceneScripture,
} from '../../packages/narrative-core/directory';

let story: Awaited<ReturnType<typeof loadReaderContent>>;
const entry = 'EP10_CHARIOT_ACT01_SC01';
const previous = 'EP_INTERLUDE_EAST_ALARM';
beforeAll(async () => {
  story = await loadReaderContent();
});

function worldClose(clear = 1) {
  const end = Object.values(story.scenes).find((scene) => scene.completion?.nextSceneId === entry)!;
  const state = initialState({ ...story, manifest: { ...story.manifest, start: end.id } });
  state.politicalRoute = state.campaign!.politicalRoute = 'WORLD';
  state.clear.shalia = clear;
  state.readChapters.push('EP09');
  state.campaign!.politicalPoints = 80;
  state.campaign!.unrest = 75;
  state.currentSegmentIndex = visibleSegments(story, state).length - 1;
  state.contentVersion = '0.30.0-east-alarm.reader-v1';
  return state;
}

it('reveals Chariot when entering from a completed World interlude, with one chapter fee', () => {
  const saved = worldClose();
  const restored = restoreSave(saved, story).state;
  expect(restored.tarotRoute).toBe('NONE');
  expect(navigableScenes(story, restored).has(entry)).toBe(false);
  const next = continueChapter(story, restored);
  const cost = openingCost(story.plan!, 'EP10', 75);
  expect(cost).toBeGreaterThan(0);
  expect(next).toMatchObject({
    currentSceneId: entry,
    politicalRoute: 'WORLD',
    tarotRoute: 'CHARIOT',
    campaign: {
      chapter: 'EP10',
      tarotRoute: 'CHARIOT',
      act: 1,
      politicalPoints: 80 - cost!,
      unrest: 75,
      upkeep: [{ chapter: 'EP10', cost }],
    },
  });
  expect(next.readChapters).toContain(previous);
  expect(next.clear).toEqual(saved.clear);
  expect(
    continueChapter(story, {
      ...next,
      currentSceneId: saved.currentSceneId,
      currentSegmentIndex: saved.currentSegmentIndex,
    }).campaign!.upkeep
  ).toEqual(next.campaign!.upkeep);
  expect(openDirectorySection(story, markRead(story, restored), entry)).toEqual(next);
});

it('hands zero CLEAR to Tower and preserves the existing point exhaustion ending', () => {
  const zero = worldClose(0);
  expect(completionTarget(story, zero)).toBe('EP10_TOWER_ACT01_COMMON_SC01');
  expect(continueChapter(story, zero).currentSceneId).toBe('EP10_TOWER_ACT01_COMMON_SC01');
  expect(navigableScenes(story, markRead(story, zero)).has(entry)).toBe(false);
  const tower = { ...worldClose(), tarotRoute: 'TOWER' as const };
  expect(completionTarget(story, tower)).toBeUndefined();
  const sacred = initialReadingState(story, 'SACRED');
  expect(navigableScenes(story, sacred, true, 'SACRED').has(entry)).toBe(false);
  const atFee = worldClose();
  atFee.campaign!.politicalPoints = openingCost(story.plan!, 'EP10', 75)!;
  const exhausted = continueChapter(story, atFee);
  expect(exhausted.currentSceneId).toBe(story.manifest.resourceExhaustionEnding!.scene);
  expect(exhausted.tarotRoute).toBe('NONE');
  const belowFee = worldClose();
  belowFee.campaign!.politicalPoints = atFee.campaign!.politicalPoints - 1;
  expect(() => continueChapter(story, belowFee)).toThrow(/點數不足/);
});

it('plays the six scenes and each alternative response with the original pictures and unchanged resources', () => {
  for (const answer of ['A', 'B', 'C']) {
    const preview = initialReadingState(story, 'WORLD');
    let state = openDirectorySection(story, preview, entry, true, 'WORLD');
    expect(state.tarotRoute).toBe('CHARIOT');
    expect(state.campaign!.upkeep).toEqual([]);
    const photos = new Set(),
      sections = new Set();
    let choices = 0;
    while (true) {
      const scene = story.scenes[state.currentSceneId];
      sections.add(scene.sceneNumber);
      expect(sceneScripture(scene)).toBeDefined();
      for (let index = 0; index < visibleSegments(story, state).length; index++)
        photos.add(currentCg(story, { ...state, currentSegmentIndex: index }));
      state.currentSegmentIndex = visibleSegments(story, state).length - 1;
      if (scene.kind === 'end') {
        expect(scene.completion?.scope).toBe('ACT');
        expect(completionTarget(story, state)).toBe('EP10_CHARIOT_ACT02_SC01');
        break;
      }
      if (scene.kind === 'choice') {
        choices++;
        expect(scene.sceneNumber).not.toBe(4);
        expect(visibleChoices(story, state)).toHaveLength(3);
        const next = choose(story, state, answer);
        expect(next.flags).toEqual(state.flags);
        expect(next.campaign).toEqual(state.campaign);
        expect(next.clear).toEqual(state.clear);
        expect(next.tarotRoute).toBe('CHARIOT');
        state = next;
      } else {
        if (scene.sceneNumber === 4) expect(scene.pov).toBe('AIVIS');
        state = advance(story, state);
      }
    }
    expect(choices).toBe(5);
    expect(sections.size).toBe(6);
    expect([...photos].filter(Boolean)).toHaveLength(18);
  }
  expect(
    galleryEntries(story).filter((entry) =>
      entry.locations.some((l) => l.chapter === 'EP10' && l.act === 'ACT01' && l.route === 'WORLD')
    )
  ).toHaveLength(18);
});
