import { beforeAll, expect, it, vi } from 'vitest';
import { loadReaderContent } from '../../scripts/load-content';
import {
  advance,
  choose,
  initialState,
  markRead,
  currentCg,
  visibleSegments,
} from '../../packages/narrative-core/engine';
import { GAME_OVER_SCENE } from '../../packages/narrative-core/ending-v46';
import { restoreSave } from '../../apps/web-vn/src/storage/saves';
import type { GameState } from '../../packages/narrative-core/schema';
import {
  returnFromPoliticalEvent,
  schedulePoliticalEvent,
  startPoliticalEventPreview,
} from '../../packages/narrative-core/political-events';

let story: Awaited<ReturnType<typeof loadReaderContent>>;
beforeAll(async () => {
  story = await loadReaderContent();
});

function slot(id: string, origin: GameState['politicalRoute'], ps: number, unrest: number) {
  const state = initialState(story);
  const scene = story.scenes[id];
  state.currentSceneId = id;
  state.politicalRoute = origin;
  state.tarotRoute = scene.entryTarot ?? 'NONE';
  Object.assign(state.campaign!, {
    chapter: scene.chapter,
    act: 5,
    politicalRoute: origin,
    tarotRoute: state.tarotRoute,
    politicalPoints: ps,
    unrest,
  });
  return state;
}

function readToChoice(state: GameState) {
  while (story.scenes[state.currentSceneId].kind !== 'choice') state = advance(story, state);
  return { ...state, currentSegmentIndex: visibleSegments(story, state).length - 1 };
}

it('imports the six packs and plays only the selected result CG in each of 48 choices', () => {
  const events = story.manifest.politicalEvents!;
  expect(events).toHaveLength(16);
  expect(events.filter((event) => event.route === 'COMMON')).toHaveLength(10);
  expect(story.assets.filter((a) => a.id.startsWith('RPE'))).toHaveLength(144);
  for (const event of events) {
    for (const [branch, cg] of [
      ['A', '07'],
      ['B', '08'],
      ['C', '09'],
    ]) {
      const state = readToChoice(startPoliticalEventPreview(story, initialState(story), event.id));
      const picked = story.scenes[state.currentSceneId].choices.find(
        (choice) => choice.id === branch
      )!;
      const result = choose(story, state, branch);
      expect(result.currentSceneId).toBe(event.id + '_SC03_' + branch);
      expect(currentCg(story, result)).toBe(event.id + '_CG' + cg);
      expect(result.clear).toEqual(state.clear);
      const delta = (type: 'points' | 'unrest') => {
        const effect = picked.effects.find((effect) => effect.type === type);
        return effect && 'delta' in effect ? effect.delta : 0;
      };
      expect(result.campaign!.politicalPoints).toBe(50 + delta('points'));
      expect(result.campaign!.unrest).toBe(30 + delta('unrest'));
      expect(() => choose(story, result, branch)).toThrow();
    }
  }
});

it('keeps the 40% and 70% draws, origin gates, and fail-to-draw receipts stable across loading', () => {
  const origin = 'EP09_ACT05_SC06_W_N31_COMMON';
  const ordinary = slot(origin, 'WORLD', 100, 59);
  Object.assign(ordinary.flags, {
    EP09_W5_E01: 'A',
    EP09_W5_E02: 'A',
    EP09_W5_E03: 'A',
    EP09_W5_E04: 'A',
    EP09_W5_E05: 'A',
    EP09_W5_SCORE_SETTLED: true,
  });
  const no = schedulePoliticalEvent(story, ordinary, () => 0.4);
  expect(no.politicalEvents?.regularDraws).toEqual({ EP09: null });
  const loaded = restoreSave(
    { ...no, contentVersion: '0.53.0-ep12-chariot.reader-v1' },
    story
  ).state;
  expect(schedulePoliticalEvent(story, loaded, () => 0)).toEqual(loaded);

  const rolls = vi.fn().mockReturnValueOnce(0.69).mockReturnValueOnce(0.9999);
  const world = schedulePoliticalEvent(story, slot(origin, 'WORLD', 100, 60), rolls);
  expect(world.currentSceneId).toBe('RPE13_SC01');
  expect(rolls).toHaveBeenCalledTimes(2);
  expect(restoreSave(world, story).state).toEqual(world);
  const sacred = slot('EP09_ACT05_SC06_S', 'SACRED', 100, 60);
  const sacredRolls = vi.fn().mockReturnValueOnce(0).mockReturnValueOnce(0.9999);
  const chosen = schedulePoliticalEvent(story, sacred, sacredRolls);
  expect(chosen.currentSceneId).toBe('RPE16_SC01');
  const tower = { ...sacred, tarotRoute: 'TOWER' as const };
  expect(schedulePoliticalEvent(story, tower, () => 0)).toBe(tower);
  const closed = { ...ordinary, readChapters: ['EP09'] };
  expect(schedulePoliticalEvent(story, closed, () => 0)).toBe(closed);
  const held = {
    ...ordinary,
    randomActs: {
      seenAnchors: [],
      records: {},
      deferred: {},
      active: { id: 'T-R03', chapter: 'EP09', anchor: 'pending', resume: origin },
    },
  };
  expect(schedulePoliticalEvent(story, held, () => 0)).toBe(held);
});

it('handles a guaranteed crisis before any draw, uses updated values, and seals EP11 later', () => {
  const resume = 'EP11_CHARIOT_ACT05_SC06';
  const before = slot(resume, 'WORLD', 100, 80);
  before.currentSceneId = 'EP11_CHARIOT_ACT05_SC05';
  before.currentSegmentIndex = visibleSegments(story, before).length - 1;
  const crisis = advance(story, before, true);
  expect(crisis.currentSceneId).toBe('RPE10_SC01');
  expect(crisis.politicalEvents?.regularDraws).toEqual({});
  expect(crisis.endingSnapshotV46).toBeUndefined();
  const decision = readToChoice(crisis);
  const picked = choose(story, decision, 'A');
  expect(picked.campaign).toMatchObject({ politicalPoints: 80, unrest: 60 });
  const resumedResult = restoreSave(picked, story).state;
  expect(resumedResult).toEqual(picked);
  expect(() => returnFromPoliticalEvent(story, resumedResult)).toThrow('讀完');
  const normal = returnFromPoliticalEvent(story, markRead(story, resumedResult), () => 0);
  expect(normal.currentSceneId).toBe('RPE05_SC01');
  expect(normal.politicalEvents?.regularDraws).toEqual({ EP11: 'RPE05' });
  const outcome = choose(story, readToChoice(normal), 'A');
  const finale = returnFromPoliticalEvent(story, markRead(story, outcome), () => 0);
  expect(finale.currentSceneId).toBe(resume);
  expect(finale.campaign).toMatchObject({ politicalPoints: 74, unrest: 50 });
  expect(schedulePoliticalEvent(story, finale, () => 0)).toEqual(finale);
  expect(finale.clear).toEqual(before.clear);
  expect(finale.randomActs).toEqual(before.randomActs);
  expect(finale.endingSnapshotV46).toBeUndefined();
  const sealed = markRead(story, {
    ...finale,
    currentSegmentIndex: visibleSegments(story, finale).length - 1,
  });
  expect(sealed.endingSnapshotV46).toMatchObject({ PS: 74, UNREST: 50 });
});

it('reuses the normal insufficient points and exact exhaustion rules', () => {
  const id = 'EP11_CHARIOT_ACT05_SC06';
  const exhausted = choose(
    story,
    readToChoice(schedulePoliticalEvent(story, slot(id, 'WORLD', 20, 80))),
    'A'
  );
  expect(exhausted.currentSceneId).toBe(GAME_OVER_SCENE);
  expect(exhausted.campaign).toMatchObject({ politicalPoints: 0, unrest: 60, sealed: true });
  expect(exhausted.politicalEvents?.active).toBeUndefined();
  const cannotPay = readToChoice(schedulePoliticalEvent(story, slot(id, 'WORLD', 5, 90)));
  expect(() => choose(story, cannotPay, 'A')).toThrow('政治點數不足');
  expect(choose(story, cannotPay, 'C').campaign).toMatchObject({ politicalPoints: 5, unrest: 100 });
});
