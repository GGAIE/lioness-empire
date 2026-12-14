import { beforeAll, expect, it } from 'vitest';
import { loadReaderContent } from '../../scripts/load-content';
import {
  advance,
  choose,
  completionTarget,
  continueChapter,
  currentCg,
  evaluate,
  markRead,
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
import type { GameState } from '../../packages/narrative-core/schema';
let story: Awaited<ReturnType<typeof loadReaderContent>>;
beforeAll(async () => {
  story = await loadReaderContent();
});
const C = 'EP10_CHARIOT_ACT05_',
  S = 'EP10_STAR_ACT05_',
  T = 'EP10_TOWER_ACT05_';
function base(route: 'WORLD' | 'SACRED' | 'TOWER') {
  const s = initialReadingState(story, route);
  s.campaign!.chapter = 'EP10';
  s.campaign!.act = 4;
  s.campaign!.politicalPoints = 100;
  s.campaign!.unrest = 35;
  return s;
}
function last(s: GameState) {
  return { ...s, currentSegmentIndex: visibleSegments(story, s).length - 1 };
}
function play(start: GameState, pick = 'A') {
  let s = start;
  const art = new Set<string>(),
    seen = new Set<string>();
  for (let i = 0; i < 80; i++) {
    const n = story.scenes[s.currentSceneId];
    seen.add(n.id);
    expect(n.availableWhen ? evaluate(s, n.availableWhen) : true, n.id).toBe(true);
    expect(sceneScripture(n), n.id).toBeDefined();
    for (const [j] of visibleSegments(story, s).entries()) {
      const cg = currentCg(story, { ...s, currentSegmentIndex: j });
      if (cg) art.add(cg);
    }
    s = last(s);
    if (n.kind === 'end') return { s: markRead(story, s), art, seen };
    if (s.flags.CHARIOT_EP10_REWARD_PAID) expect(s.flags.CHURCH_PUBLIC_SUPPORT_OLIVIA).toBe(true);
    if (s.flags.GERHARD_DEAD) expect(s.flags.DRAGON_THROAT_PROBE_TRANSFERRED).toBe(true);
    s =
      n.kind === 'choice'
        ? s.decisionLog.some((x) => x.startsWith(n.id + ':'))
          ? continueCommittedChoice(story, s)
          : choose(story, s, pick)
        : advance(story, s);
    expect(restoreSave(s, story).state).toEqual(s);
  }
  throw Error('loop');
}
it('Chariot fifth act keeps earlier receipts, pays the fixed reward once and leads into EP11', () => {
  for (const pick of ['A', 'B', 'C']) {
    const old = base('WORLD');
    old.tarotRoute = old.campaign!.tarotRoute = 'CHARIOT';
    old.flags.EP10_CHARIOT_ANTI_CENTRALIZATION_PLEDGE = true;
    old.flags.EP10_CHARIOT_GREAT_LORDS_SUPPORT = true;
    for (const n of ['01', '02', '03']) {
      old.flags['EP10_CHARIOT_M03_' + n + '_PICK'] = 'A';
      old.flags['EP10_CHARIOT_M04_' + n + '_PICK'] = pick;
    }
    old.flags.HOLY_LIGHT_PUBLIC_SUPPORT_PROMISED = true;
    old.flags.HEBE_SC09_OUTCOME = 'GOOD';
    old.currentSceneId = 'EP10_CHARIOT_ACT04_SC09';
    const start = continueChapter(story, last(old), true);
    expect(start.currentSceneId).toBe(C + 'SC01');
    expect(start.flags.CHURCH_PUBLIC_SUPPORT_OLIVIA).toBe(false);
    const r = play(start, pick);
    expect(r.art.size).toBe(21);
    expect(r.s.campaign!.politicalPoints).toBe(260);
    expect(r.s.campaign!.unrest).toBe(35);
    expect(r.s.flags.CHURCH_PUBLIC_SUPPORT_OLIVIA).toBe(true);
    expect(r.s.flags.CHARIOT_EP10_REWARD_PAID).toBe(true);
    expect(story.scenes[r.s.currentSceneId].completion!.scope).toBe('CHAPTER');
    expect(completionTarget(story, r.s)).toBe('EP11_CHARIOT_ACT01_SC01');
    const replay = play(positionAtScene(story, r.s, start.currentSceneId), pick);
    expect(replay.s.campaign!.politicalPoints).toBe(260);
    expect(replay.s.flags).toEqual(r.s.flags);
    const zero = structuredClone(old);
    zero.campaign!.politicalPoints = 0;
    expect(continueChapter(story, last(zero), true).currentSceneId).toBe(
      story.manifest.resourceExhaustionEnding!.scene
    );
  }
});
it('Star uses only prior intermediary and CLEAR, preserves resolution and commits four fixed events once', () => {
  const art = new Set<string>();
  for (const intermediary of ['SHALIA', 'TAMARA', 'UNSET'])
    for (const a of [0, 1, 2, 3, 4, 5, 6, 7]) {
      const old = base('SACRED');
      old.tarotRoute = old.campaign!.tarotRoute = 'STAR';
      old.flags.ELVIR_ABDICATION_INTENT = true;
      old.flags.EP10_STAR_ACT04_FAMILY_COMMITTED = true;
      old.flags.EP09_S4_NILS_INTERMEDIARY = intermediary;
      old.flags.STAR_EP10_FINLEY_RESOLUTION = 'ROYAL_ONLY';
      old.clear.alinda = a;
      old.currentSceneId = 'EP10_STAR_ACT04_SC05_D04_04_COMMON';
      const start = continueChapter(story, last(old), true);
      expect(start.currentSceneId).toBe(S + 'SC01');
      expect(start.flags.EP10_STAR_ACT05_INTERMEDIARY_SNAPSHOT).toBe(
        intermediary === 'UNSET' ? 'UNKNOWN' : intermediary
      );
      expect(start.flags.EP10_STAR_ACT05_A_SNAPSHOT).toBe(a);
      const r = play(start, 'B');
      r.art.forEach((x) => art.add(x));
      expect(r.art.size).toBe(36 - (intermediary === 'UNSET' ? 2 : 1) - (a < 3 ? 1 : 0));
      for (const f of [
        'DRAGON_THROAT_PROBE_TRANSFERRED',
        'GERHARD_DEAD',
        'NILS_FACTION_INVOLVED',
        'NILS_EVENT_PENDING_EP11',
      ])
        expect(r.s.flags[f]).toBe(true);
      expect(r.s.campaign!.politicalPoints).toBe(100);
      expect(r.s.campaign!.unrest).toBe(35);
      expect(r.s.clear).toEqual(old.clear);
      expect(story.scenes[r.s.currentSceneId].completion!.scope).toBe('CHAPTER');
      const replay = play(positionAtScene(story, r.s, start.currentSceneId), 'C');
      expect(replay.s.flags).toEqual(r.s.flags);
    }
  expect(art.size).toBe(36);
});
it('Star verifies five prior resolution receipts and refuses inconsistent history', () => {
  for (const [resolution, seal, success, expected] of [
    ['AUTO_EXISTING_SEAL', true, true, 'AUTO_EXISTING_SEAL'],
    ['AUTO_NEW_SEAL', true, true, 'AUTO_NEW_SEAL'],
    ['JOINT_SUCCESS', false, true, 'JOINT_SUCCESS'],
    ['JOINT_FAILED', false, false, 'JOINT_FAILED'],
    ['ROYAL_ONLY', false, false, 'ROYAL_ONLY'],
    ['AUTO_NEW_SEAL', false, true, 'UNKNOWN'],
    ['JOINT_SUCCESS', false, false, 'UNKNOWN'],
  ] as const) {
    const old = base('SACRED');
    old.flags.STAR_EP10_FINLEY_RESOLUTION = resolution;
    old.flags.FINLEY_SECRETARY_SEAL = seal;
    old.flags.STAR_EP10_FINLEY_CLEAR = success;
    old.flags.STAR_MAGIC_SEATS_RESOLVED = success;
    old.flags.ELVIR_ABDICATION_INTENT = true;
    old.flags.EP10_STAR_ACT04_FAMILY_COMMITTED = true;
    old.tarotRoute = old.campaign!.tarotRoute = 'STAR';
    const s = positionAtScene(story, old, S + 'SC01');
    expect(s.flags.EP10_STAR_ACT05_RES_SNAPSHOT).toBe(expected);
  }
});
it('Tower follows historical A/B receipts, including distinct B worldlines and all 18 images', () => {
  const art = new Set<string>();
  for (const branch of ['A', 'B'])
    for (const origin of ['SACRED', 'WORLD'] as const)
      for (const high of [false, true]) {
        const old = base('TOWER');
        old.tarotRoute = old.campaign!.tarotRoute = 'TOWER';
        old.politicalRoute = old.campaign!.politicalRoute = origin;
        old.flags.TOWER_DELAY_SECURED = true;
        old.flags.TOWER_DELAY_SOURCE = origin === 'WORLD' ? 'FINLEY' : 'SHALIA';
        old.flags.TOWER_RECEPTION = high ? 'ALINDA' : 'KAZIMIR_LETTER';
        old.flags.EP10_TOWER_ACT04_T_SNAPSHOT = branch === 'A' ? 1 : 0;
        old.clear.tamara = branch === 'A' ? 1 : 0;
        old.clear.shalia = origin === 'WORLD' ? 0 : 1;
        old.flags.EP10_TOWER_ACT04_BRANCH = branch;
        old.flags.EP10_TOWER_ACT04_ESCAPE_METHOD = branch === 'A' ? 'AIRSHIP' : 'TELEPORT';
        old.flags.EP10_TOWER_ACT04_AIRSHIP_STATUS = branch === 'A' ? 'DEPARTED' : 'BLOCKED';
        old.flags.EP10_TOWER_ACT04_ESCAPE_DEST =
          branch === 'A' ? (high ? 'KABAGANDE' : 'KALADIN_DROG') : 'OTTEDAN';
        old.flags.EP10_TOWER_ACT04_OTTEDAN_ARRIVED = branch === 'B';
        old.flags.EP10_TOWER_ACT04_OTTEDAN_RECEIVER =
          branch === 'A' ? 'UNSET' : origin === 'SACRED' ? 'ALYSSIA' : 'ELLA';
        old.currentSceneId =
          branch === 'A' ? 'EP10_TOWER_ACT04_A_SC04_A1_COMMON' : 'EP10_TOWER_ACT04_B_SC04';
        const start = continueChapter(story, last(old), true);
        expect(start.currentSceneId).toBe(T + branch + '_SC01');
        const r = play(start, high ? 'A' : 'B');
        r.art.forEach((x) => art.add(x));
        expect(r.art.size).toBe(branch === 'A' ? 6 : origin === 'SACRED' ? 7 : 8);
        const subroute = branch === 'B' ? 'OTTERDAM' : high ? 'KABAGANGDE' : 'KALADIN_DROG';
        expect(r.s.flags).toEqual({ ...start.flags, TOWER_SUBROUTE: subroute });
        expect(completionTarget(story, r.s)).toBe(
          branch === 'B'
            ? 'EP11_TOWER_A_ACT01_SC01'
            : high ? 'EP11_TOWER_B_ACT01_SC01' : 'EP11_TOWER_C_ACT01_SC01'
        );
        expect(r.s.clear).toEqual(start.clear);
        expect(r.s.campaign!.politicalPoints).toBe(100);
        expect(story.scenes[r.s.currentSceneId].completion!.scope).toBe('CHAPTER');
      }
  expect(art.size).toBe(18);
});
