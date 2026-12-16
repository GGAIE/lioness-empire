import { beforeAll, expect, it } from 'vitest';
import { restoreSave } from '../../apps/web-vn/src/storage/saves';
import { navigableScenes, sceneScripture } from '../../packages/narrative-core/directory';
import {
  advance,
  choose,
  completionTarget,
  continueChapter,
  currentCg,
  initialState,
  markRead,
  nextSceneId,
  visibleSegments,
} from '../../packages/narrative-core/engine';
import type { GameState } from '../../packages/narrative-core/schema';
import { loadReaderContent } from '../../scripts/load-content';

let story: Awaited<ReturnType<typeof loadReaderContent>>;
beforeAll(async () => { story = await loadReaderContent(); });

const endings = {
  STAR: 'EP11_STAR_ACT01_SC04',
  CHARIOT: 'EP11_CHARIOT_ACT01_SC08_F02_COMMON',
  TOWER_A: 'EP11_TOWER_A_ACT01_SC04',
  TOWER_B: 'EP11_TOWER_B_ACT01_SC04',
  TOWER_C: 'EP11_TOWER_C_ACT01_SC04',
  TOWER_D: 'EP11_TOWER_D_ACT01_SC04',
} as const;
type Route = keyof typeof endings;
const shotCounts: Record<Route, number> = {
  STAR: 27, CHARIOT: 18, TOWER_A: 10, TOWER_B: 10, TOWER_C: 10, TOWER_D: 12,
};

function last(state: GameState) {
  return { ...state, currentSegmentIndex: visibleSegments(story, state).length - 1 };
}

function act01Save(route: Route, intercepted?: boolean) {
  const s = initialState(story);
  s.contentVersion = '0.42.1-ep12-death-xiii.reader-v1';
  s.currentSceneId = endings[route];
  const tarot = route === 'STAR' || route === 'CHARIOT' ? route : 'TOWER';
  s.tarotRoute = s.campaign!.tarotRoute = tarot;
  s.politicalRoute = s.campaign!.politicalRoute = route === 'CHARIOT' ? 'WORLD' : 'SACRED';
  Object.assign(s.campaign!, { chapter: 'EP11', act: 1, politicalPoints: 100, unrest: 63 });
  s.campaign!.upkeep.push({ chapter: 'EP11', unrest: 63, cost: 10 });
  if (tarot === 'TOWER') {
    const destinations = {
      TOWER_A: 'OTTERDAM', TOWER_B: 'KABAGANGDE', TOWER_C: 'KALADIN_DROG', TOWER_D: 'FEIERSTONE',
    };
    s.flags.TOWER_SUBROUTE = destinations[route as keyof typeof destinations];
  }
  if (route === 'TOWER_B' && intercepted !== undefined) {
    s.flags.EP10_TOWER_ACT02_BRANCH = intercepted ? 'A' : 'B';
    s.flags.TOWER_DELAY_SOURCE = intercepted ? 'SHALIA' : 'FINLEY';
    s.flags.SHALIA_SACRIFICE = intercepted;
  }
  if (route === 'STAR') {
    s.flags.FINLEY_SECRETARY_SEAL = false;
    s.flags.STAR_EP10_FINLEY_RESOLUTION = 'JOINT_FAILED';
    s.clear.alinda = 0;
    s.clear.finley = 1;
  } else if (route === 'CHARIOT') {
    s.flags.CHARIOT_EP10_REWARD_PAID = true;
  }
  return last(s);
}

function walk(start: GameState, answers: readonly string[]) {
  const art = new Set<string>(), scenes = new Set<number>(), choices: string[] = [];
  const text: string[] = [];
  let s = start;
  for (let i = 0; i < 24; i++) {
    expect(restoreSave(s, story).state).toEqual(s);
    const scene = story.scenes[s.currentSceneId];
    scenes.add(scene.sceneNumber!);
    expect(sceneScripture(scene)).toBeDefined();
    const lines = visibleSegments(story, s);
    for (const [currentSegmentIndex, line] of lines.entries()) {
      const cg = currentCg(story, { ...s, currentSegmentIndex });
      if (cg) art.add(cg);
      text.push(line.text);
      if (cg === 'EP11_STAR_ACT02_SC04_CG07')
        expect(s.flags.CORONATION).toBe('UNRESOLVED');
      if (cg === 'EP11_STAR_ACT02_SC04_CG08')
        expect(s.flags.CORONATION).toBe('FORMAL');
    }
    s = last(s);
    if (scene.kind === 'end')
      return { s: markRead(story, s), art, scenes, choices, text: text.join('\n') };
    if (scene.kind === 'choice') {
      const answer = answers[choices.length];
      choices.push(answer);
      expect(scene.choices.map((c) => c.effects)).toEqual([[], [], []]);
      s = choose(story, s, answer);
    } else {
      s = advance(story, s);
    }
  }
  throw Error('第二幕未到達章節接點');
}

it('connects every ACT01 save, reaches all 87 CGs and keeps each ACT02 branch local', () => {
  const art = new Set<string>();
  for (const route of Object.keys(endings) as Route[]) {
    const histories = route === 'TOWER_B' ? [true, false] : [undefined];
    const alternatives = route === 'CHARIOT'
      ? ['A', 'B', 'C'].flatMap((a) => ['A', 'B', 'C'].map((b) => [a,b]))
      : [[]];
    for (const prior of histories)
      for (const picks of alternatives) {
        const saved = restoreSave(act01Save(route, prior), story).state;
        const start = continueChapter(story, saved);
        expect(start.currentSceneId).toBe('EP11_' + route + '_ACT02_SC01');
        expect(start.campaign).toEqual({ ...saved.campaign, act: 2 });
        if (route === 'STAR')
          expect(navigableScenes(story, start)).not.toContain('EP11_STAR_ACT02_SC05');
        if (route === 'TOWER_B')
          expect(navigableScenes(story, start)).not.toContain('EP11_TOWER_B_ACT02_SC03');
        const result = walk(start, picks);
        result.art.forEach((id) => art.add(id));
        expect(result.scenes.size).toBe(route === 'CHARIOT' ? 6 : 5);
        expect(result.art.size).toBe(shotCounts[route]);
        expect(result.choices).toEqual(picks);
        expect(result.s.campaign).toEqual(start.campaign);
        expect(result.s.clear).toEqual(start.clear);
        expect(result.s.flags).toEqual({
          ...start.flags,
          ...(route === 'STAR' ? { CORONATION: 'FORMAL' } : {}),
          ...(route === 'TOWER_B' ? { EP11_TOWER_B_SHALIA_DEATH_CONFIRMED: true } : {}),
        });
        if (route === 'TOWER_B') {
          expect(result.text.includes('這件事我們先前就知道了')).toBe(prior);
          expect(result.text.includes('她沒能活下來')).toBe(!prior);
          expect(result.s.flags.SHALIA_SACRIFICE).toBe(prior);
        }
        expect(completionTarget(story, result.s)).toBe('EP11_' + route + '_ACT03_SC01');
        expect(result.s.endingSnapshotV46).toBeUndefined();
      }
  }
  expect(art.size).toBe(87);
});

it('holds the Tower B briefing when neither recorded interception history is established', () => {
  const opened = continueChapter(story, restoreSave(act01Save('TOWER_B'), story).state);
  const atLast = last(opened);
  expect(nextSceneId(story, atLast)).toBeUndefined();
  expect(advance(story, atLast).currentSceneId).toBe(opened.currentSceneId);
  expect(opened.flags.EP11_TOWER_B_SHALIA_DEATH_CONFIRMED).toBe(false);
});
