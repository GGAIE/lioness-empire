import { beforeAll, expect, it } from 'vitest';
import { loadReaderContent } from '../../scripts/load-content';
import {
  advance,
  choose,
  choiceUnavailableReason,
  completionTarget,
  continueChapter,
  currentCg,
  evaluate,
  initialState,
  markRead,
  nextSceneId,
  positionAtScene,
  visibleSegments,
} from '../../packages/narrative-core/engine';
import {
  continueCommittedChoice,
  initialReadingState,
  openDirectorySection,
  sceneScripture,
} from '../../packages/narrative-core/directory';
import { restoreSave } from '../../apps/web-vn/src/storage/saves';
import type { GameState, Scene } from '../../packages/narrative-core/schema';
let story: Awaited<ReturnType<typeof loadReaderContent>>;
beforeAll(async () => {
  story = await loadReaderContent();
});
const C = 'EP10_CHARIOT_ACT03_',
  S = 'EP10_STAR_ACT03_',
  T = 'EP10_TOWER_ACT03_';
const letters = ['A', 'B', 'C'] as const;
function last(s: GameState) {
  return { ...s, currentSegmentIndex: visibleSegments(story, s).length - 1 };
}
function seed(
  route: 'WORLD' | 'SACRED' | 'TOWER',
  points = 100,
  F = 1,
  A = 1,
  seal = false,
  delay = 'SHALIA'
) {
  const s = initialReadingState(story, route);
  s.campaign!.chapter = 'EP10';
  s.campaign!.act = 2;
  s.campaign!.politicalPoints = points;
  s.campaign!.unrest = 30;
  s.clear.finley = F;
  s.clear.alinda = A;
  s.flags.FINLEY_SECRETARY_SEAL = seal;
  if (route === 'TOWER') {
    s.tarotRoute = 'TOWER';
    s.campaign!.tarotRoute = 'TOWER';
    s.flags.TOWER_DELAY_SOURCE = delay;
    s.flags.TOWER_DELAY_SECURED = true;
    s.flags.EP10_TOWER_ACT02_BRANCH = delay === 'SHALIA' ? 'A' : 'B';
    s.flags.SHALIA_SACRIFICE = delay === 'SHALIA';
    s.clear.shalia = delay === 'SHALIA' ? 1 : 0;
    s.flags.EP10_TOWER_ACT02_S = s.clear.shalia;
    s.flags.EP10_TOWER_ACT02_F = F;
  }
  return openDirectorySection(
    story,
    s,
    (route === 'WORLD' ? C : route === 'SACRED' ? S : T) + 'SC01',
    true,
    route
  );
}
function play(start: GameState, answer: (n: Scene, s: GameState) => string, until?: string) {
  let s = start;
  const art = new Set<string>(),
    seen = new Set<string>(),
    text: string[] = [];
  for (let i = 0; i < 100; i++) {
    const n = story.scenes[s.currentSceneId];
    seen.add(n.id);
    if (until && n.id === until) return { s, art, seen, text };
    if (n.specialEnding) return { s, art, seen, text };
    expect(n.availableWhen ? evaluate(s, n.availableWhen) : true, n.id).toBe(true);
    expect(sceneScripture(n), n.id).toBeDefined();
    for (const [j, seg] of visibleSegments(story, s).entries()) {
      text.push(seg.text);
      const cg = currentCg(story, { ...s, currentSegmentIndex: j });
      if (cg) art.add(cg);
    }
    s = last(s);
    if (n.kind === 'end') {
      s = markRead(story, s);
      return { s, art, seen, text };
    }
    s =
      n.kind === 'choice'
        ? s.decisionLog.some((x) => x.startsWith(n.id + ':'))
          ? continueCommittedChoice(story, s)
          : choose(story, s, answer(n, s))
        : advance(story, s);
    expect(restoreSave(s, story).state).toEqual(s);
  }
  throw Error('loop');
}
it('Chariot tests all 27 negotiations and the truthful support receipt, without changing unrest or CLEAR', () => {
  const allArt = new Set<string>();
  for (const a of letters)
    for (const b of letters)
      for (const c of letters) {
        const initial = seed('WORLD');
        const picks = [a, b, c];
        let q = 0;
        const r = play(initial, (n) => (n.choiceMode === 'STORY' ? picks[q++] : 'A'));
        expect(q).toBe(3);
        expect(r.s.currentSceneId).toBe(C + 'SC07');
        expect(r.s.campaign!.politicalPoints).toBe(
          100 -
            [
              [5, 8, 10],
              [5, 8, 10],
              [5, 10, 15],
            ].reduce((sum, l, i) => sum + l[letters.indexOf(picks[i])], 0)
        );
        expect(r.s.campaign!.unrest).toBe(30);
        expect(r.s.clear).toEqual(initial.clear);
        expect(r.s.flags.EP10_CHARIOT_GREAT_LORDS_SUPPORT).toBe(true);
        expect(r.s.flags.EP10_CHARIOT_ANTI_CENTRALIZATION_PLEDGE).toBe(true);
        expect(markRead(story, r.s)).toEqual(r.s);
        expect(r.art.size).toBe(21);
        r.art.forEach((x) => allArt.add(x));
      }
  expect(allArt.size).toBe(21);
});
it('Chariot exhaustion at all three payments commits no failed receipt or pledge', () => {
  for (const points of [4, 5, 9, 10, 14, 15]) {
    const r = play(seed('WORLD', points), () => 'A');
    expect(r.s.currentSceneId).toBe(story.manifest.resourceExhaustionEnding!.scene);
    expect(r.s.campaign!.politicalPoints).toBe(0);
    expect(r.s.flags.EP10_CHARIOT_GREAT_LORDS_SUPPORT).toBe(false);
    const paid = Math.min(2, Math.floor((points - 1) / 5));
    for (let i = 1; i <= 3; i++)
      expect(r.s.flags['EP10_CHARIOT_M03_0' + i + '_PICK']).toBe(i <= paid ? 'A' : 'UNSET');
  }
});
it('Star supports both verified seal gates, truthful historical snapshot, one capped CLEAR reward, and replay', () => {
  for (let F = 0; F <= 10; F++) {
    const initial = seed('SACRED', 100, F, 1, true);
    let r = play(initial, () => 'B');
    expect(r.s.flags.STAR_EP10_FINLEY_RESOLUTION).toBe('AUTO_EXISTING_SEAL');
    expect(r.s.flags.EP10_STAR_ACT03_F_SNAPSHOT).toBe(F);
    expect(r.s.clear.finley).toBe(Math.min(F + 1, 10));
    expect(r.s.campaign!.politicalPoints).toBe(100);
    expect(r.s.flags.STAR_EP10_FINLEY_CLEAR).toBe(true);
    expect(r.art.size).toBe(13);
    const replay = play(positionAtScene(story, r.s, S + 'SC01'), () => 'C');
    expect(replay.s.clear).toEqual(r.s.clear);
    expect(replay.s.flags).toEqual(r.s.flags);
  }
  const old = seed('SACRED', 100, 3, 1, false);
  let r = play(old, (n) => (n.choiceMode === 'STORY' ? 'A' : 'B'));
  expect(r.s.flags.FINLEY_SECRETARY_SEAL).toBe(true);
  expect(r.s.flags.STAR_EP10_FINLEY_RESOLUTION).toBe('AUTO_NEW_SEAL');
  expect(r.s.campaign!.politicalPoints).toBe(80);
  expect(r.s.campaign!.unrest).toBe(25);
  expect(r.s.clear.finley).toBe(4);
  expect(r.art.size).toBe(17);
  const replay = play(positionAtScene(story, r.s, S + 'SC01'), () => 'C');
  expect(replay.s.flags).toEqual(r.s.flags);
  expect(replay.s.campaign!.politicalPoints).toBe(80);
  expect(replay.s.clear).toEqual(r.s.clear);
  const unknown = seed('SACRED');
  unknown.unverifiedHistoryFlags = ['FINLEY_SECRETARY_SEAL'];
  const gate = play(unknown, () => 'A', S + 'SC02').s;
  expect(nextSceneId(story, last(gate))).toBeUndefined();
  expect(story.scenes[gate.currentSceneId].nextBlockedLabel).toContain('尚未確認');
  const low = play(seed('SACRED', 19), () => 'A', S + 'SC03B').s;
  expect(choiceUnavailableReason(low, story.scenes[low.currentSceneId].choices[0])).toContain(
    '不足'
  );
  const zero = play(seed('SACRED', 20), () => 'A');
  expect(zero.s.currentSceneId).toBe(story.manifest.resourceExhaustionEnding!.scene);
  expect(zero.s.flags.FINLEY_SECRETARY_SEAL).toBe(false);
  expect(zero.s.flags.STAR_EP10_FINLEY_RESOLUTION).toBe('UNSET');
  expect(zero.s.flags.STAR_EP10_FINLEY_CLEAR).toBe(false);
});
it('Star jointly negotiates 27 combinations with explicit independent party results and exactly one success', () => {
  const cg = new Set<string>();
  for (const a of letters)
    for (const b of letters)
      for (const c of letters) {
        const initial = seed('SACRED', 100, 5);
        const picks = ['B', a, b, c];
        let q = 0;
        const r = play(initial, (n) => (n.choiceMode === 'STORY' ? picks[q++] : 'C'));
        expect(q).toBe(4);
        const success = a === 'A' && b === 'A' && c === 'A';
        expect(r.s.flags.STAR_EP10_FINLEY_RESOLUTION).toBe(
          success ? 'JOINT_SUCCESS' : 'JOINT_FAILED'
        );
        expect(r.s.flags.STAR_MAGIC_SEATS_RESOLVED).toBe(success);
        expect(r.s.flags.STAR_EP10_FINLEY_CLEAR).toBe(success);
        expect(r.s.flags.FINLEY_SECRETARY_SEAL).toBe(false);
        expect(r.s.clear.finley).toBe(success ? 6 : 5);
        const p = [a, b, c].reduce((n, x) => n + [-10, -3, 5][letters.indexOf(x)], 97);
        const u = [a, b, c].reduce((n, x) => n + [-5, 0, 10][letters.indexOf(x)], 30);
        expect(r.s.campaign!.politicalPoints).toBe(p);
        expect(r.s.campaign!.unrest).toBe(u);
        expect(r.art.size).toBe(29);
        r.art.forEach((x) => cg.add(x));
        const replay = play(positionAtScene(story, r.s, S + 'SC01'), () => 'A');
        expect(replay.s.clear).toEqual(r.s.clear);
        expect(replay.s.flags).toEqual(r.s.flags);
        expect(replay.s.campaign!.politicalPoints).toBe(p);
      }
  expect(cg.size).toBe(29);
  const royal = play(seed('SACRED', 50, 4), (n) => (n.choiceMode === 'STORY' ? 'C' : 'A'));
  expect(royal.s.flags.STAR_EP10_FINLEY_RESOLUTION).toBe('ROYAL_ONLY');
  expect(royal.s.clear.finley).toBe(4);
  expect(royal.s.campaign!.politicalPoints).toBe(55);
  expect(royal.s.campaign!.unrest).toBe(40);
});
it('Tower threshold 5 is fixed once after death report; both prior delays and all A values preserve resources and do not evaluate T', () => {
  let allArt = new Set<string>();
  for (const delay of ['SHALIA', 'FINLEY'])
    for (let A = 0; A <= 7; A++)
      for (const tamara of [0, 6]) {
        const initial = seed('TOWER', 50, 3, A, false, delay);
        initial.clear.tamara = tamara;
        const r = play(initial, (n) => n.choices.at(-1)!.id);
        expect(r.s.flags.EP10_TOWER_ACT03_A_SNAPSHOT).toBe(A);
        expect(r.s.flags.TOWER_RECEPTION).toBe(A >= 5 ? 'ALINDA' : 'KAZIMIR_LETTER');
        expect(r.s.flags.TOWER_PLANNED_DEST).toBe(A >= 5 ? 'KABAGANDE' : 'KALADIN_DROG');
        expect(r.s.flags.EP10_TOWER_GERHARD_DEAD).toBe(true);
        expect(r.s.flags.EP10_TOWER_ACT03_AIRSHIP_EXPECTED).toBe('NEXT_MORNING');
        expect(r.s.flags.EP10_TOWER_ACT03_ELVIR_REMAINS_KING).toBe(true);
        expect(r.s.flags.EP10_TOWER_ACT03_OLIVIA_REMAINS_REGENT).toBe(true);
        expect(r.s.campaign!.sealed).toBe(false);
        expect(r.s.clear).toEqual(initial.clear);
        expect(r.s.campaign!.politicalPoints).toBe(50);
        expect(r.s.campaign!.unrest).toBe(30);
        expect(r.art.size).toBe(15);
        r.art.forEach((x) => allArt.add(x));
        expect(r.seen.has(T + (A >= 5 ? 'A_SC04' : 'B_SC04'))).toBe(true);
        expect(r.seen.has(T + (A >= 5 ? 'B_SC04' : 'A_SC04'))).toBe(false);
        const repeat = play(positionAtScene(story, r.s, T + 'SC03'), () => 'B');
        expect(repeat.s.flags).toEqual(r.s.flags);
      }
  expect(allArt.size).toBe(18);
});
it('Second-act handoffs preserve historical locks and set the Star entry snapshot', () => {
  for (const [route, id, expected] of [
    ['WORLD', 'EP10_CHARIOT_ACT02_SC07', C + 'SC01'],
    ['SACRED', 'EP10_STAR_ACT02_SC06_COMMON', S + 'SC01'],
    ['TOWER', 'EP10_TOWER_ACT02_A_SC04_COMMON', T + 'SC01'],
    ['TOWER', 'EP10_TOWER_ACT02_B_SC04_COMMON', T + 'SC01'],
  ] as const) {
    const s = seed(route, 80, 4, 5);
    s.currentSceneId = id;
    s.campaign!.act = 2;
    if (route === 'TOWER') {
      s.flags.TOWER_DELAY_SECURED = false;
      s.flags.TOWER_DELAY_SOURCE = 'UNSET';
    }
    const n = continueChapter(story, last(s), true);
    expect(n.currentSceneId).toBe(expected);
    expect(n.campaign!.politicalPoints).toBe(80);
    if (route === 'SACRED') expect(n.flags.EP10_STAR_ACT03_F_SNAPSHOT).toBe(4);
  }
});
