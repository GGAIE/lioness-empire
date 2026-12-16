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
  actTitle,
  initialReadingState,
  openDirectorySection,
  sceneScripture,
} from '../../packages/narrative-core/directory';
import type { GameState } from '../../packages/narrative-core/schema';

let story: Awaited<ReturnType<typeof loadReaderContent>>;
beforeAll(async () => {
  story = await loadReaderContent();
});

function atLast(state: GameState): GameState {
  return { ...state, currentSegmentIndex: visibleSegments(story, state).length - 1 };
}

function fromActFour(
  route: 'SACRED' | 'WORLD',
  intermediary: 'SHALIA' | 'TAMARA' = 'SHALIA',
  points = 85,
  unrest = 30
): GameState {
  const target = 'EP09_ACT05_SC01_' + route[0];
  const from = Object.values(story.scenes).find((s) => s.completion?.nextSceneId === target)!;
  const state = initialState({ ...story, manifest: { ...story.manifest, start: from.id } });
  state.politicalRoute = state.campaign!.politicalRoute = route;
  state.campaign!.politicalPoints = points;
  state.campaign!.unrest = unrest;
  state.contentVersion = '0.28.0-ep09-act04.reader-v1';
  const sacred = route === 'SACRED';
  if (sacred) {
    for (let i = 1; i <= 5; i++) state.flags['EP09_S4_L0' + i] = 'B';
    state.flags.EP09_S4_NILS_INTERMEDIARY = intermediary;
  } else {
    state.flags.EP09_W3_SUCCESS = true;
    state.flags.EP09_W4_SUCCESS = true;
    state.flags.EP09_W4_SCORE_SETTLED = true;
  }
  for (const flag of Object.keys(state.flags))
    if (/^EP09_[SW](5_|_ACT05_COMPLETE)/.test(flag)) delete state.flags[flag];
  const next = continueChapter(story, restoreSave(atLast(state), story).state);
  expect(next.currentSceneId).toBe(target);
  expect(next.campaign!.politicalPoints).toBe(points);
  expect(next.campaign!.unrest).toBe(unrest);
  expect(next.campaign!.upkeep).toEqual([]);
  return next;
}

function play(start: GameState, picks: string, flavor = 'A') {
  let state = start;
  let i = 0;
  const images = new Set<string>();
  const visited = new Set<string>();
  let settlement: GameState | undefined;
  while (!visited.has(state.currentSceneId)) {
    const scene = story.scenes[state.currentSceneId];
    if (scene.specialEnding) return { state, images, visited, settlement };
    expect(evaluate(state, scene.availableWhen!)).toBe(true);
    expect(sceneScripture(scene)).toBeDefined();
    visited.add(scene.id);
    visibleSegments(story, state).forEach((segment, index) => {
      expect(segment.text).not.toMatch(/EP\d|SC\d|ACT\d|鏡頭|切換至|下一幕|旁白/);
      const cg = currentCg(story, { ...state, currentSegmentIndex: index });
      if (cg) images.add(cg);
    });
    state = atLast(state);
    if (scene.sumSettlementUnrest) settlement = state;
    if (scene.kind === 'end') {
      expect(i).toBe(picks.length);
      expect(visibleSegments(story, state).at(-1)).toMatchObject({ visual: 'BLACK', text: ' ' });
      state = markRead(story, state);
      expect(state.readChapters).toContain('EP09');
      expect(scene.completion).toMatchObject({
        scope: 'CHAPTER',
        nextChapterId: 'EP_INTERLUDE_EAST_ALARM',
        nextLabel: '幕間〈東線告急〉',
      });
      return { state, images, visited, settlement };
    }
    if (scene.kind === 'choice') {
      expect(visibleChoices(story, state)).toHaveLength(3);
      const dialogue = scene.choiceMode === 'DIALOGUE_FLAVOR';
      const next = choose(story, state, dialogue ? flavor : picks[i++]);
      if (dialogue) {
        expect(next.campaign).toEqual(state.campaign);
        expect(next.flags).toEqual(state.flags);
      }
      state = next;
    } else state = advance(story, state);
  }
  throw Error('Reader stalled at ' + state.currentSceneId);
}

it('plays Sacred legal outcomes, keeps the intermediary exclusive, and closes the chapter', () => {
  const shots = new Set<string>();
  for (const [person, picks, points, unrest, image, other, process] of [
    ['SHALIA', 'AAAA', 105, 41, '19', '20', 'JOINT_LIST'],
    ['TAMARA', 'BBBB', 87, 18, '20', '19', 'LOCAL_PENDING'],
    ['TAMARA', 'CCCC', 45, 66, '20', '19', 'LAWFUL_RENOMINATION'],
  ] as const) {
    const after = play(fromActFour('SACRED', person), picks);
    for (const image of after.images) shots.add(image);
    expect(after.images.has('EP09-ACT05-SACRED-CG' + image)).toBe(true);
    expect(after.images.has('EP09-ACT05-SACRED-CG' + other)).toBe(false);
    expect(after.state.flags).toMatchObject({
      EP09_S4_NILS_INTERMEDIARY: person,
      EP09_S5_LOCAL_NOMINATION_PROCESS: process,
      EP09_S5_MAVONA_MEMORIAL_HELD: true,
      EP09_S5_NOMINATION_SLOTS: 1,
      EP09_S5_CHURCH_GOVERNANCE_RATIFIED: true,
      EP09_S5_NILS_LETTER_PREPARED: true,
      EP09_S5_EASTERN_REPORT_RECEIVED: true,
      EP09_S_ACT05_COMPLETE: true,
      EP09_W5_EAST_REPORT_READ: false,
    });
    expect(after.state.campaign!.politicalPoints).toBe(points);
    expect(after.state.campaign!.unrest).toBe(unrest);
    expect(after.state.tarotRoute).toBe('NONE');
    expect(after.state.campaign!.upkeep).toEqual([]);
  }
  expect(story.scenes.EP09_ACT05_SC04_S.choices).toEqual([]);
  expect(shots.size).toBe(24);
});

it('plays World from the old end with deferred effects, fixed legal results, and all 30 CGs', () => {
  const after = play(fromActFour('WORLD'), 'AAAABA');
  expect(after.images.size).toBe(30);
  expect(after.settlement!.campaign!.politicalPoints).toBe(85);
  expect(after.settlement!.campaign!.unrest).toBe(30);
  expect(after.state.campaign!.politicalPoints).toBe(125);
  expect(after.state.campaign!.unrest).toBe(47);
  expect(after.state.tarotRoute).toBe('NONE');
  expect(after.state.campaign!.upkeep).toEqual([]);
  expect(after.state.flags).toMatchObject({
    EP09_W3_SUCCESS: true,
    EP09_W4_SUCCESS: true,
    EP09_W5_SCORE_SETTLED: true,
    EP09_W5_RIFT_UNIFIED: true,
    EP09_W5_HEBE_FIEF_NOMINATION: true,
    EP09_W5_OSKAR_COUNCIL_SEAT: true,
    EP09_W5_OLIVIA_TOWER_SOLD: true,
    EP09_W5_EAST_REPORT_READ: true,
    EP09_W5_INTERMISSION_READY: true,
    EP09_W_ACT05_COMPLETE: true,
  });
  const denied = play(fromActFour('WORLD', 'SHALIA', 30), 'CCCCAC');
  expect(denied.state.currentSceneId).toBe(story.manifest.resourceExhaustionEnding!.scene);
  const restored = restoreSave(denied.settlement!, story).state;
  expect(restored.campaign!.politicalPoints).toBe(30);
  expect(advance(story, restored).currentSceneId).toBe(
    story.manifest.resourceExhaustionEnding!.scene
  );
});

it('matches all 729 authored World combinations and clamps only after totaling unrest', () => {
  const entry = play(fromActFour('WORLD'), 'AAAABA').settlement!;
  const vectors = [
    [
      [3, 2],
      [-2, -4],
      [-2, 7],
    ],
    [
      [9, 5],
      [3, 1],
      [-7, 9],
    ],
    [
      [5, 2],
      [0, -3],
      [-4, 7],
    ],
    [
      [12, 4],
      [3, 0],
      [-8, 10],
    ],
    [
      [-6, 8],
      [7, 2],
      [1, 1],
    ],
    [
      [4, 2],
      [-1, -4],
      [-3, 6],
    ],
  ];
  const flags = Object.values(story.scenes)
    .filter(
      (s) => s.id.startsWith('EP09_ACT05_') && s.id.includes('_W') && s.choiceMode === 'STORY'
    )
    .map((s) => s.choices.map((c) => c.effects.find((e) => e.type === 'flag')!));
  expect(flags).toHaveLength(vectors.length);
  for (let i = 0; i < 3 ** 6; i++) {
    const unrest = i % 3 === 0 ? 98 : 0;
    const state = {
      ...entry,
      campaign: { ...entry.campaign!, unrest },
      flags: { ...entry.flags },
      history: [],
      readSegments: [],
    };
    let politicalDelta = 0;
    let unrestDelta = 0;
    for (let j = 0; j < vectors.length; j++) {
      const answer = Math.floor(i / 3 ** j) % 3;
      const { key, value } = flags[j][answer];
      state.flags[key] = value;
      politicalDelta += vectors[j][answer][0];
      unrestDelta += vectors[j][answer][1];
    }
    const result = markRead(story, atLast(state));
    expect(result.campaign!.politicalPoints).toBe(85 + politicalDelta);
    expect(result.campaign!.unrest).toBe(Math.min(100, Math.max(0, unrest + unrestDelta)));
    if (i === 0 || i === 1 || i === 3 ** 6 - 1)
      expect(markRead(story, restoreSave(result, story).state)).toEqual(result);
  }
}, 15_000);

it('offers fifth-act free reading and does not invent a missing Sacred intermediary', () => {
  for (const route of ['SACRED', 'WORLD'] as const) {
    const state = initialReadingState(story, route);
    const id = 'EP09_ACT05_SC01_' + route[0];
    const entry = openDirectorySection(story, state, id, true, route);
    expect(entry.currentSceneId).toBe(id);
    expect(actTitle('EP09', 'ACT05', route)).toBe(
      route === 'SACRED' ? '裁決後的空席' : '領地換來的票'
    );
    if (route === 'SACRED') {
      const after = play(entry, 'BBBB');
      expect(after.state.flags.EP09_S4_NILS_INTERMEDIARY).toBe('UNSET');
      expect(after.images.has('EP09-ACT05-SACRED-CG19')).toBe(false);
      expect(after.images.has('EP09-ACT05-SACRED-CG20')).toBe(false);
    }
  }
});
