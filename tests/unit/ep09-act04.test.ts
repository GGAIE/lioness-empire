import { beforeAll, expect, it } from 'vitest';
import { loadReaderContent } from '../../scripts/load-content';
import { restoreSave } from '../../apps/web-vn/src/storage/saves';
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
import {
  chapterDirectory,
  initialReadingState,
  openDirectorySection,
  sceneScripture,
} from '../../packages/narrative-core/directory';
import type { GameState } from '../../packages/narrative-core/schema';

let story: Awaited<ReturnType<typeof loadReaderContent>>;
beforeAll(async () => {
  story = await loadReaderContent();
});

function atLastLine(state: GameState): GameState {
  return { ...state, currentSegmentIndex: visibleSegments(story, state).length - 1 };
}

function opening(route: 'SACRED' | 'WORLD', flags: GameState['flags'], points = 90): GameState {
  const target = 'EP09_ACT04_SC01_' + route[0];
  const previous = Object.values(story.scenes).find((s) => s.completion?.nextSceneId === target)!;
  const state = initialState({
    ...story,
    manifest: { ...story.manifest, start: previous.id },
  });
  state.politicalRoute = state.campaign!.politicalRoute = route;
  state.campaign!.politicalPoints = points;
  state.campaign!.unrest = 30;
  state.contentVersion = '0.27.0-ep09-act03';
  for (const key of Object.keys(state.flags))
    if (/^EP09_[SW](4_|_ACT04_COMPLETE)/.test(key)) delete state.flags[key];
  if (route === 'SACRED') {
    state.flags.EP09_S3_KAZIMIR_TRADE = 'LIMITED';
    state.flags.EP09_S3_ALINDA_DELIVERED = true;
    state.flags.EP09_S_ACT04_SECOND_HALF_UNLOCKED = true;
  }
  if (route === 'WORLD' && !Object.values(flags).some(Boolean))
    state.flags.EP09_W3_SOURCE_FAILED = true;
  Object.assign(state.flags, flags);
  const next = continueChapter(story, restoreSave(atLastLine(state), story).state);
  expect(next.currentSceneId).toBe(target);
  expect(next.campaign!.upkeep).toEqual([]);
  return next;
}

function play(start: GameState, itinerary: string, flavor = 'A') {
  let state = start;
  let index = 0;
  const visited = new Set<string>();
  const images = new Set<string>();
  let settlement: GameState | undefined;
  let m02: string | undefined;
  while (!visited.has(state.currentSceneId)) {
    const scene = story.scenes[state.currentSceneId];
    visited.add(scene.id);
    if (scene.specialEnding) return { state, visited, images, settlement, m02 };
    expect(evaluate(state, scene.availableWhen!)).toBe(true);
    expect(sceneScripture(scene)).toBeDefined();
    visibleSegments(story, state).forEach((_, n) => {
      const cg = currentCg(story, { ...state, currentSegmentIndex: n });
      if (cg) images.add(cg);
    });
    state = atLastLine(state);
    if (scene.settlements?.length) settlement = state;
    if (scene.kind === 'end') {
      state = markRead(story, state);
      expect(itinerary.length).toBe(index);
      return { state, visited, images, settlement, m02 };
    }
    if (scene.kind === 'choice') {
      const flavorChoice = scene.choiceMode === 'DIALOGUE_FLAVOR';
      const answer = flavorChoice ? flavor : itinerary[index++];
      const options = visibleChoices(story, state);
      expect(options).toHaveLength(scene.id === 'EP09_ACT04_SC15_S_F20_COMMON' ? 2 : 3);
      const option = options.find((c) => c.id === answer || c.id.endsWith('_' + answer))!;
      if (options.some((c) => c.id.includes('_'))) m02 = option.id;
      const next = choose(story, state, option.id);
      if (flavorChoice) {
        expect(next.flags).toEqual(state.flags);
        expect(next.campaign).toEqual(state.campaign);
      }
      state = next;
    } else {
      state = advance(story, state);
    }
  }
  throw Error('Stalled at ' + state.currentSceneId);
}

it('plays both Sacred investigations, all three result scenes, and both intermediaries', () => {
  const allImages = new Set<string>();
  for (const [prior, picks, points, unrest, result, intermediary] of [
    ['CHURCH', 'AAAAAA', 130, 55, '29', 'SHALIA'],
    ['FINLEY', 'CCCCCB', 45, 63, '30', 'TAMARA'],
    ['FINLEY', 'BBBBBA', 90, 22, '21', 'SHALIA'],
  ] as const) {
    const after = play(opening('SACRED', { EP09_S3_INVESTIGATION: prior }), picks);
    const code = prior === 'CHURCH' ? 'A' : 'B';
    expect(after.visited.has('EP09_ACT04_SC01_S_' + code)).toBe(true);
    expect(after.visited.has('EP09_ACT04_SC14_S_' + code)).toBe(true);
    expect(after.images.has('EP09-ACT04-SACRED-CG' + result)).toBe(true);
    expect(after.state.flags).toMatchObject({
      EP09_S4_NILS_INTERMEDIARY: intermediary,
      EP09_S4_NILS_ILLEGITIMATE_SON_EVIDENCE: true,
      EP09_S_ACT04_COMPLETE: true,
      EP09_S3_INVESTIGATION: prior,
    });
    expect(after.state.campaign!.politicalPoints).toBe(points);
    expect(after.state.campaign!.unrest).toBe(unrest);
    for (const cg of after.images) allImages.add(cg);
  }
  expect(allImages.size).toBe(36);
});

it('loads World history variations and never changes earlier outcomes', () => {
  const allImages = new Set<string>();
  for (const [prior, flags, shot, picks, points, unrest, passed] of [
    ['SUCCESS', { EP09_W3_SUCCESS: true }, '02', 'AAAAA', 130, 38, true],
    ['INFO_FAIL', { EP09_W3_SOURCE_FAILED: true }, '03', 'AABBA', 110, 34, true],
    ['SELF_FAIL', { EP09_W3_SELF_SEARCH_FAILED: true }, '04', 'BBBCB', 80, 30, false],
    ['PRESSURE_FAIL', { EP09_W3_KAZIMIR_FRICTION: true }, '05', 'ABAAA', 125, 37, false],
    ['PRESSURE_FAIL', { EP09_W3_KAZIMIR_FRICTION: true }, '05', 'AAAAA', 130, 38, true],
  ] as const) {
    const after = play(opening('WORLD', { ...flags }), picks, 'B');
    expect(after.images.has('EP09-ACT04-WORLD-CG' + shot)).toBe(true);
    expect(after.images.has('EP09-ACT04-WORLD-CG' + (passed ? '35' : '36'))).toBe(true);
    expect(after.m02).toBe(prior + '_' + picks[1]);
    expect(after.settlement!.campaign!.politicalPoints).toBe(90);
    expect(after.settlement!.campaign!.unrest).toBe(30);
    expect(after.state.campaign!.politicalPoints).toBe(points);
    expect(after.state.campaign!.unrest).toBe(unrest);
    expect(after.state.flags).toMatchObject({
      ...flags,
      EP09_W4_SUCCESS: passed,
      EP09_W4_RECOVERY: passed && prior !== 'SUCCESS',
      EP09_W4_PRESSURE_WITHDRAWN: prior === 'PRESSURE_FAIL' && picks[1] === 'A',
      EP09_W4_HISTORICAL_LEAD: true,
      EP09_W4_NIELS_CURRENT_STATUS: 'UNKNOWN',
      EP09_W_ACT04_COMPLETE: true,
    });
    for (const cg of after.images) allImages.add(cg);
  }
  expect(allImages.size).toBe(42);
});

it('settles each possible World score once, applies the pass conditions, and restores before exhaustion', () => {
  const dangers = story.manifest.resourceExhaustionEnding!;
  const initial = play(opening('WORLD', {}), 'AAAAA').settlement!;
  const scoreRows = [
    [5, 0, -5],
    [5, 0, -10],
    [10, 0, -10],
    [10, 0, -10],
    [10, 0, -15],
  ];
  for (const friction of [false, true]) {
    for (let i = 0; i < 3 ** 5; i++) {
      const selectors = scoreRows.map((_, row) => Math.floor(i / 3 ** row) % 3);
      const score = scoreRows.reduce((total, table, row) => total + table[selectors[row]], 0);
      const flags: GameState['flags'] = { ...initial.flags, EP09_W3_KAZIMIR_FRICTION: friction };
      selectors.forEach((answer, row) => (flags['EP09_W4_M0' + (row + 1)] = 'ABC'[answer]));
      flags.EP09_W4_PRESSURE_WITHDRAWN = friction && selectors[1] === 0;
      const settled = markRead(story, { ...initial, flags });
      expect(settled.flags.EP09_W4_RAW_DELTA).toBe(score);
      expect(settled.flags.EP09_W4_SUCCESS).toBe(
        score >= 5 && selectors[4] === 0 && (!friction || selectors[1] === 0)
      );
      expect(settled.campaign!.politicalPoints).toBe(90 + score);
      expect(settled.campaign!.unrest).toBe(30 + Math.max(0, Math.ceil(score / 5)));
      expect(markRead(story, settled)).toEqual(settled);
    }
  }
  const exhausted = play(opening('WORLD', {}, 50), 'CCCCC');
  expect(exhausted.state.currentSceneId).toBe(dangers.scene);
  expect(exhausted.images.has('EP09-ACT04-WORLD-CG36')).toBe(false);
  const restored = restoreSave(exhausted.settlement!, story).state;
  expect(restored.flags.EP09_W4_SCORE_SETTLED).toBe(false);
  expect(restored.campaign!.politicalPoints).toBe(50);
  expect(advance(story, restored).currentSceneId).toBe(dangers.scene);
});

it('opens the new act for both free-reading routes with a fresh route state', () => {
  for (const route of ['SACRED', 'WORLD'] as const) {
    const state = initialReadingState(story, route);
    const section = 'EP09_ACT04_SC01_' + route[0];
    expect(openDirectorySection(story, state, section, true, route).currentSceneId).toBe(section);
    const act = chapterDirectory(story, [], state, route)
      .find((ch) => ch.id === 'EP09')!
      .acts.find((a) => a.id === 'ACT04')!;
    expect(act.title).toBe(route === 'SACRED' ? 'Secrets & Lies' : 'The Third Man');
    expect(act.sections).toHaveLength(route === 'SACRED' ? 16 : 6);
  }
});
