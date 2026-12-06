import { beforeAll, expect, it } from 'vitest';
import { loadReaderContent } from '../../scripts/load-content';
import { restoreSave } from '../../apps/web-vn/src/storage/saves';
import { galleryEntries } from '../../apps/web-vn/src/engine/gallery';
import {
  advance,
  choose,
  continueChapter,
  completionTarget,
  currentCg,
  evaluate,
  initialState,
  markRead,
  visibleChoices,
  visibleSegments,
} from '../../packages/narrative-core/engine';
import {
  actTitle,
  chapterDirectory,
  initialReadingState,
  navigableScenes,
  openDirectorySection,
  sceneScripture,
  type ReadingRoute,
} from '../../packages/narrative-core/directory';
import type { GameState } from '../../packages/narrative-core/schema';

const chapter = 'EP_INTERLUDE_EAST_ALARM';
const rescue = chapter + '_EAST_RESCUE';
let story: Awaited<ReturnType<typeof loadReaderContent>>;
beforeAll(async () => {
  story = await loadReaderContent();
});

function previousSave(route: Exclude<ReadingRoute, 'TOWER'>, shalia: number) {
  const entry = chapter + '_ACT01_SC01_' + route[0];
  const previous = Object.values(story.scenes).find(
    (scene) => scene.completion?.nextSceneId === entry
  )!;
  expect(previous.chapter).toBe('EP09');
  const state = initialState({ ...story, manifest: { ...story.manifest, start: previous.id } });
  state.politicalRoute = state.campaign!.politicalRoute = route;
  state.campaign!.politicalPoints = 7;
  state.campaign!.unrest = 95;
  state.clear.shalia = shalia;
  const prefix = route === 'SACRED' ? 'S5_P' : 'W5_E';
  for (let i = 1; i <= (route === 'SACRED' ? 4 : 5); i++) state.flags[`EP09_${prefix}0${i}`] = 'B';
  if (route === 'WORLD') state.flags.EP09_W5_SCORE_SETTLED = true;
  state.currentSegmentIndex = visibleSegments(story, state).length - 1;
  state.contentVersion = '0.29.0-ep09-act05.reader-v1';
  for (const flag of Object.keys(state.flags)) {
    if (flag.startsWith(chapter + '_')) delete state.flags[flag];
  }
  return state;
}

function play(saved: GameState, answer = 'A', flavor = 'B') {
  let state = continueChapter(story, restoreSave(saved, story).state);
  expect(state.currentSceneId).toBe(
    chapter +
      '_ACT01_SC01_' +
      state.politicalRoute[0] +
      (state.politicalRoute === 'WORLD' && saved.clear.shalia === 0 ? '_TOWER' : '')
  );
  expect(state.readChapters).toContain('EP09');
  const visited = new Set<string>(),
    images = new Set<string>(),
    text: string[] = [];
  let dialogue = 0,
    decisions = 0;
  while (!visited.has(state.currentSceneId)) {
    expect(state.clear).toEqual(saved.clear);
    expect(state.politicalRoute).toBe(saved.politicalRoute);
    expect(state.tarotRoute).toBe(saved.tarotRoute);
    expect(state.campaign!.politicalPoints).toBe(7);
    expect(state.campaign!.unrest).toBe(95);
    expect(state.campaign!.upkeep).toEqual(saved.campaign!.upkeep);
    const scene = story.scenes[state.currentSceneId];
    expect(scene.chapter).toBe(chapter);
    expect(evaluate(state, scene.availableWhen!)).toBe(true);
    expect(sceneScripture(scene)).toBeDefined();
    visited.add(scene.id);
    const segments = visibleSegments(story, state);
    segments.forEach((item, index) => {
      text.push(item.text);
      const image = currentCg(story, { ...state, currentSegmentIndex: index });
      if (image) images.add(image);
    });
    state.currentSegmentIndex = segments.length - 1;
    if (scene.completion?.scope === 'CHAPTER') {
      expect(scene.completion.nextChapterId).toBe('EP10');
      expect(completionTarget(story, state)).toBe(
        saved.politicalRoute === 'WORLD' && saved.clear.shalia > 0
          ? 'EP10_CHARIOT_ACT01_SC01'
          : state.flags[rescue] === 'DISPATCHED'
            ? 'EP10_STAR_ACT01_SC01'
            : 'EP10_TOWER_ACT01_COMMON_SC01'
      );
      const close = markRead(story, state);
      expect(close.readChapters).toContain(chapter);
      return {
        state: close,
        images,
        text: text.join('\n'),
        decisions,
        dialogue,
        last: segments.at(-1),
      };
    }
    if (scene.kind === 'choice') {
      const flavorOnly = scene.choiceMode === 'DIALOGUE_FLAVOR';
      const choices = visibleChoices(story, state);
      if (flavorOnly) {
        dialogue++;
        expect(choices).toHaveLength(3);
        expect(choices.every((c) => c.effects.length === 0)).toBe(true);
      } else {
        decisions++;
        expect(choices).toHaveLength(2);
      }
      state = choose(story, state, flavorOnly ? flavor : answer);
    } else if (scene.completion) state = continueChapter(story, state);
    else state = advance(story, state);
  }
  throw new Error('Interlude became stuck at ' + state.currentSceneId);
}

it('keeps the zero-CLEAR World army home and preserves the positive deployment with all 28 illustrations', () => {
  for (const clear of [0, 6]) {
    const result = play(previousSave('WORLD', clear));
    expect(result.state.flags[rescue]).toBe('UNSET');
    expect(result.last).toMatchObject({ text: ' ', visual: 'BLACK' });
    if (clear === 0) {
      expect(result.images.size).toBe(1);
      expect(result.dialogue).toBe(0);
      expect(result.decisions).toBe(0);
      expect(result.state.flags[chapter + '_WORLD_VOLUNTEER_FORCE_DISPATCHED']).toBe(false);
      expect(result.text).toContain('沒有出征');
      continue;
    }
    expect(result.images.size).toBe(28);
    expect(result.dialogue).toBe(22);
    expect(result.decisions).toBe(0);
    for (const outcome of [
      'ASSEMBLY_STARTED',
      'FORCE_FORMED',
      'COMMAND_AUTHORIZED',
      'FORCE_DISPATCHED',
    ])
      expect(result.state.flags[chapter + '_WORLD_VOLUNTEER_' + outcome]).toBe(true);
    expect(result.state.flags[chapter + '_WORLD_EXPEDITION_COMMANDER']).toBe('SHALIA');
    expect(result.text).toContain(clear ? '主動上前核對' : '必須逐一確認');
    expect(result.text).not.toContain(clear ? '必須逐一確認' : '主動上前核對');
  }
});

it('keeps all three Sacred outcomes local to the interlude and reaches all 28 illustrations', () => {
  const allImages = new Set<string>();
  for (const [clear, answer, status, shot] of [
    [1, 'A', 'DISPATCHED', '16A'],
    [6, 'B', 'HELD', '16B'],
    [0, 'A', 'NO_OFFER', '16C'],
  ] as const) {
    const result = play(previousSave('SACRED', clear), answer);
    expect(result.state.flags[rescue]).toBe(status);
    expect(result.decisions).toBe(clear ? 1 : 0);
    expect(result.dialogue).toBe(15);
    expect(result.images.has('EAST-ALARM-SACRED-CG' + shot)).toBe(true);
    for (const image of result.images) allImages.add(image);
  }
  expect(allImages.size).toBe(28);
});

it('offers route-specific directory and film titles, with a 56-CG gallery', () => {
  const newGame = initialState(story);
  for (const route of ['SACRED', 'WORLD'] as const) {
    const read = initialReadingState(story, route);
    const directory = chapterDirectory(story, [], read, route).find((part) => part.id === chapter)!;
    expect(directory.acts).toHaveLength(5);
    expect(directory.acts.every((act) => act.sections.length === 2)).toBe(true);
    const id = chapter + '_ACT01_SC01_' + route[0];
    expect(navigableScenes(story, newGame).has(id)).toBe(false);
    expect(openDirectorySection(story, read, id, true, route).currentSceneId).toBe(id);
    expect(actTitle(chapter, 'ACT01', route)).toBe(
      route === 'SACRED' ? 'The Post' : 'The Gathering Storm'
    );
    const gallery = galleryEntries(story).filter((entry) =>
      entry.locations.some((location) => location.chapter === chapter && location.route === route)
    );
    expect(gallery).toHaveLength(28);
  }
  const read = initialReadingState(story, 'SACRED');
  expect(navigableScenes(story, read, true, 'SACRED').has(chapter + '_ACT05_SC01_S')).toBe(false);
  read.clear.shalia = 0;
  expect(navigableScenes(story, read, true, 'SACRED').has(chapter + '_ACT04_SC02_S_NO_OFFER')).toBe(
    true
  );
});
