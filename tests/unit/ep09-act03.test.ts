import { beforeAll, expect, it } from 'vitest';
import { loadReaderContent } from '../../scripts/load-content';
import { restoreSave } from '../../apps/web-vn/src/storage/saves';
import { sceneScripture } from '../../packages/narrative-core/directory';
import {
  advance,
  choose,
  continueChapter,
  currentCg,
  evaluate,
  initialState,
  markRead,
  visibleChoices,
  visibleSegments,
} from '../../packages/narrative-core/engine';
import type { GameState } from '../../packages/narrative-core/schema';

let story: Awaited<ReturnType<typeof loadReaderContent>>;
beforeAll(async () => {
  story = await loadReaderContent();
});

function start(route: 'WORLD' | 'SACRED', points = 100, seal = false) {
  const target = `EP09_ACT03_SC01_${route[0]}`;
  const end = Object.values(story.scenes).find((s) => s.completion?.nextSceneId === target)!;
  const old = initialState({ ...story, manifest: { ...story.manifest, start: end.id } });
  old.politicalRoute = route;
  old.campaign!.politicalRoute = route;
  old.campaign!.politicalPoints = points;
  old.flags.FINLEY_SECRETARY_SEAL = seal;
  old.contentVersion = '0.26.0-ep09-act02.reader-v1';
  for (const name of Object.keys(old.flags))
    if (/^EP09_[SW]3_|ACT03_COMPLETE|ACT04_SECOND_HALF/.test(name)) delete old.flags[name];
  old.currentSegmentIndex = visibleSegments(story, old).length - 1;
  const next = continueChapter(story, restoreSave(old, story).state);
  expect(next.currentSceneId).toBe(target);
  expect(next.campaign!.politicalPoints).toBe(points);
  expect(next.campaign!.upkeep).toEqual([]);
  return next;
}

function play(starting: GameState, choices: string[], flavor = 'A') {
  let state = starting;
  let index = 0;
  const visits = new Set<string>();
  const images = new Set<string>();
  const offered: Record<string, string[]> = {};
  while (!visits.has(state.currentSceneId)) {
    const scene = story.scenes[state.currentSceneId];
    visits.add(scene.id);
    if (scene.specialEnding) break;
    expect(sceneScripture(scene)?.reference).toBeTruthy();
    expect(scene.availableWhen && evaluate(state, scene.availableWhen)).toBe(true);
    const segments = visibleSegments(story, state);
    segments.forEach((line, n) => {
      const cg = currentCg(story, { ...state, currentSegmentIndex: n });
      if (cg) images.add(cg);
      expect(line.text).not.toMatch(/SC0|ACT0|點政治資源|正解|蒙太奇切換/);
    });
    state = markRead(story, { ...state, currentSegmentIndex: segments.length - 1 });
    if (state.currentSceneId !== scene.id) continue;
    expect(markRead(story, state).campaign).toEqual(state.campaign);
    if (scene.kind === 'end') break;
    if (scene.kind === 'choice') {
      const selected = scene.choiceMode === 'DIALOGUE_FLAVOR' ? flavor : choices[index++];
      offered[scene.id] = visibleChoices(story, state).map((choice) => choice.id);
      const chosen = choose(story, state, selected);
      if (scene.choiceMode === 'DIALOGUE_FLAVOR') {
        expect(chosen.campaign).toEqual(state.campaign);
        expect(chosen.flags).toEqual(state.flags);
      }
      state = chosen;
    } else state = advance(story, state);
  }
  expect(index).toBe(choices.length);
  expect(story.scenes[state.currentSceneId].kind).toBe('end');
  expect(state.campaign!.unrest).toBe(starting.campaign!.unrest);
  expect(state.clear).toEqual(starting.clear);
  expect(state.tarotRoute).toBe('NONE');
  return { state, visits, images, offered };
}

it('settles each Sacred investigation and both contracts once, including refusal and retry', () => {
  const images = new Set<string>();
  for (const [source, expected, absent] of [
    ['A', 65, 'KARA'],
    ['B', 105, 'KAZIMIR_ENVOY'],
  ] as const) {
    for (const [deal, flavor] of [
      ['A', 'A'],
      ['B', 'B'],
      ['C', 'C'],
    ] as const) {
      const {
        state,
        visits,
        images: seen,
      } = play(start('SACRED'), [source, deal, ...(deal === 'C' ? ['B'] : [])], flavor);
      expect(state.campaign!.politicalPoints).toBe(expected);
      expect(state.flags.EP09_S_ACT04_SECOND_HALF_UNLOCKED).toBe(true);
      expect(state.flags.EP09_S3_ALINDA_DELIVERED).toBe(true);
      expect(state.flags.EP09_S3_CHURCH_PAID).toBe(source === 'A');
      expect(state.flags.EP09_S3_KAZIMIR_TRADE).toBe(deal === 'A' ? 'LIMITED' : 'JOINT');
      expect([...visits].some((id) => id.endsWith('_RETRY'))).toBe(deal === 'C');
      expect([...visits].some((id) => story.scenes[id].cast.includes(absent))).toBe(false);
      for (const cg of seen) images.add(cg);
    }
  }
  expect(images.size).toBe(32);
  const exhausted = play(start('SACRED', 50), ['A', 'A']).state;
  expect(story.scenes[exhausted.currentSceneId].specialEnding).toBe('ARCANA_06');
  expect(exhausted.flags.EP09_S_ACT04_SECOND_HALF_UNLOCKED).toBe(false);
});

it('keeps the World information test, withheld seal and eight terminal possibilities separate', () => {
  const images = new Set<string>();
  for (const [quiz, fee, tail] of [
    [['A', 'A', 'B', 'B', 'C'], 40, 'SC06_W_A1'],
    [['B', 'B', 'B', 'B'], 0, 'SC06_W_A2'],
    [['C'], 0, 'SC06_W_A3'],
  ] as const) {
    const seal = quiz[0] === 'C';
    for (const [last, surcharge] of [
      ['A', 0],
      ['B', 12],
      ['C', 22],
    ] as const) {
      const after = play(start('WORLD', 100, seal), [...quiz, last]);
      expect(after.offered.EP09_ACT03_SC02_W).toEqual(seal ? ['A', 'B', 'C'] : ['A', 'B']);
      expect(after.state.campaign!.politicalPoints).toBe(100 - fee - surcharge);
      expect(after.state.flags.EP09_W3_INFO_SUCCESS).toBe(true);
      expect(after.state.flags.EP09_W3_NIELS_LOCATION).toBe('KAZIMIR');
      expect(after.state.flags.EP09_W3_SUCCESS).toBe(last === 'A');
      expect(after.state.flags.EP09_W3_KAZIMIR_FRICTION).toBe(last === 'C');
      expect(after.state.flags.EP09_W3_SELF_SEARCH_FAILED).toBe(last === 'B');
      expect(after.visits.has('EP09_ACT03_' + tail)).toBe(last === 'A');
      for (const cg of after.images) images.add(cg);
    }
  }
  for (const [attempt, fee] of [
    [['A', 'A', 'A'], 40],
    [['A', 'A', 'B', 'A'], 40],
    [['A', 'A', 'B', 'B', 'A'], 40],
    [['B', 'A'], 0],
    [['B', 'B', 'A'], 0],
    [['B', 'B', 'B', 'A'], 0],
  ] as const) {
    const after = play(start('WORLD'), [...attempt]);
    expect(after.state.campaign!.politicalPoints).toBe(100 - fee);
    expect(after.state.flags.EP09_W3_INFO_SUCCESS).toBe(false);
    expect(after.state.flags.EP09_W3_FINAL_ACTION).toBe('UNAVAILABLE');
    expect(after.visits.has('EP09_ACT03_SC04_W')).toBe(false);
    for (const cg of after.images) images.add(cg);
  }
  expect(images.size).toBe(34);
});

it('stops World investigation and follow-up at exhaustion boundaries', () => {
  for (const [points, answers] of [
    [40, ['A', 'A']],
    [39, ['A', 'A']],
    [52, ['A', 'A', 'B', 'B', 'C', 'B']],
    [62, ['A', 'A', 'B', 'B', 'C', 'C']],
  ] as const) {
    const { state } = play(start('WORLD', points), [...answers]);
    expect(story.scenes[state.currentSceneId].specialEnding).toBe('ARCANA_06');
    expect(state.campaign!.politicalPoints).toBe(0);
  }
});
