import { beforeAll, expect, it } from 'vitest';
import { loadReaderContent } from '../../scripts/load-content';
import {
  advance,
  choose,
  completionTarget,
  continueChapter,
  currentCg,
  evaluate,
  initialState,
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
import type { GameState, Scene } from '../../packages/narrative-core/schema';
import source from '../../content/sources/ep10/act04/star/act04_content.json';
import { readerNames } from '../../packages/narrative-core/reader-text';
let story: Awaited<ReturnType<typeof loadReaderContent>>;
beforeAll(async () => {
  story = await loadReaderContent();
});
const C = 'EP10_CHARIOT_ACT04_',
  S = 'EP10_STAR_ACT04_',
  T = 'EP10_TOWER_ACT04_';
const letters = ['A', 'B', 'C'] as const;
const successFlags = [
  'HOLY_LIGHT_PUBLIC_SUPPORT_PROMISED',
  'ROYAL_MANOR_WILL_EXECUTION_STARTED',
  'OTTEDAN_CHURCH_PROJECT_ALIGNED',
  'SEVEN_LANDS_NEGOTIATION_PENDING',
];
const familyFlags = [
  'ELVIR_ABDICATION_INTENT',
  'AIVIS_ACCEPTS_OLIVIA_SUCCESSION',
  'AIVIS_DOMAIN_DEVELOPMENT_INTENT',
  'AIVIS_WIFE_DAUGHTERS_DEPARTED',
];
function last(s: GameState) {
  return { ...s, currentSegmentIndex: visibleSegments(story, s).length - 1 };
}
function base(route: 'WORLD' | 'SACRED' | 'TOWER', points = 100) {
  const s = initialReadingState(story, route);
  s.campaign!.chapter = 'EP10';
  s.campaign!.act = 3;
  s.campaign!.politicalPoints = points;
  s.campaign!.unrest = 35;
  return s;
}
function chariot(points = 100) {
  return openDirectorySection(story, base('WORLD', points), C + 'SC01', true, 'WORLD');
}
function star(
  res: string,
  seal: boolean,
  clear: GameState['clear'] = { alinda: 3, finley: 4, tamara: 2, shalia: 5 },
  points = 100,
  unknown = false
) {
  const s = base('SACRED', points);
  s.flags.FINLEY_SECRETARY_SEAL = seal;
  s.flags.STAR_EP10_FINLEY_RESOLUTION = res;
  if (unknown) s.unverifiedHistoryFlags = ['FINLEY_SECRETARY_SEAL'];
  s.clear = clear;
  return openDirectorySection(story, s, S + 'SC01', true, 'SACRED');
}
function tower(Tvalue: number, A: number, origin: 'SACRED' | 'WORLD', F: number, points = 100) {
  const s = base('TOWER', points);
  s.tarotRoute = s.campaign!.tarotRoute = 'TOWER';
  s.politicalRoute = s.campaign!.politicalRoute = origin;
  s.clear.alinda = A;
  s.clear.tamara = Tvalue;
  s.clear.finley = F;
  s.clear.shalia = origin === 'WORLD' ? 0 : 1;
  s.flags.TOWER_DELAY_SECURED = true;
  s.flags.TOWER_DELAY_SOURCE = origin === 'WORLD' ? 'FINLEY' : 'SHALIA';
  s.flags.TOWER_RECEPTION = A >= 5 ? 'ALINDA' : 'KAZIMIR_LETTER';
  s.flags.TOWER_PLANNED_DEST = A >= 5 ? 'KABAGANDE' : 'KALADIN_DROG';
  s.flags.EP10_TOWER_ACT03_A_SNAPSHOT = A;
  s.flags.EP10_TOWER_ACT03_AIRSHIP_EXPECTED = 'NEXT_MORNING';
  return s;
}
function play(start: GameState, answer: (n: Scene, s: GameState) => string, until?: string) {
  let s = start;
  const art = new Set<string>(),
    seen = new Set<string>(),
    text: string[] = [];
  for (let i = 0; i < 95; i++) {
    const n = story.scenes[s.currentSceneId];
    seen.add(n.id);
    if (n.id === until || n.specialEnding) return { s, art, seen, text };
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
it('Chariot plays all 27 paid matrices, records only the promised public support and correct Hebe reaction', () => {
  const costs = [
    [15, 20, 25],
    [20, 25, 35],
    [15, 20, 30],
  ];
  for (const a of letters)
    for (const b of letters)
      for (const c of letters) {
        const initial = chariot(100);
        const picks = [a, b, c];
        let q = 0;
        const r = play(initial, (n) => (n.choiceMode === 'STORY' ? picks[q++] : 'B'));
        expect(q).toBe(3);
        expect(r.s.currentSceneId).toBe(C + 'SC09');
        expect(r.art.size).toBe(27);
        expect(r.s.campaign!.politicalPoints).toBe(
          100 - costs.reduce((n, l, i) => n + l[letters.indexOf(picks[i])], 0)
        );
        expect(r.s.campaign!.unrest).toBe(35);
        expect(r.s.clear).toEqual(initial.clear);
        successFlags.forEach((k) => expect(r.s.flags[k]).toBe(true));
        const outcome = b === 'C' || c === 'C' ? 'WARN' : b === 'A' && c === 'A' ? 'GOOD' : 'MIXED';
        expect(r.s.flags.HEBE_SC09_OUTCOME).toBe(outcome);
        expect(r.text.join('')).toContain(
          {
            GOOD: '我還挺高興殿下這次替家裡帶回這樣的合作機會',
            MIXED: '其實……殿下不需要特別做到這個程度',
            WARN: '下不為例',
          }[outcome]
        );
        expect(r.art.has(C + 'SC09_CG26')).toBe(true);
        const replay = play(positionAtScene(story, r.s, C + 'SC01'), () => 'C');
        expect(replay.s.campaign!.politicalPoints).toBe(r.s.campaign!.politicalPoints);
        expect(replay.s.flags).toEqual(r.s.flags);
      }
});
it('Each Chariot payment can invoke VI without recording failed choice, promise or Hebe result', () => {
  for (const points of [1, 14, 15, 34, 35, 49, 50]) {
    const r = play(chariot(points), () => 'A');
    expect(r.s.currentSceneId).toBe(story.manifest.resourceExhaustionEnding!.scene);
    expect(r.s.campaign!.politicalPoints).toBe(0);
    successFlags.forEach((k) => expect(r.s.flags[k]).toBe(false));
    expect(r.s.flags.HEBE_SC09_OUTCOME).toBe('UNSET');
    const paid = points <= 15 ? 0 : points <= 35 ? 1 : 2;
    for (let i = 1; i <= 3; i++)
      expect(r.s.flags['EP10_CHARIOT_M04_0' + i + '_PICK']).toBe(i <= paid ? 'A' : 'UNSET');
  }
});
it('Star reads five verified resolutions and unknown history, performs four cosmetic choices and commits family intentions once', () => {
  for (const [res, seal, expected, unknown] of [
    ['AUTO_EXISTING_SEAL', true, 'AUTO_EXISTING_SEAL', false],
    ['AUTO_NEW_SEAL', true, 'AUTO_NEW_SEAL', false],
    ['JOINT_SUCCESS', false, 'JOINT_SUCCESS', false],
    ['JOINT_FAILED', false, 'JOINT_FAILED', false],
    ['ROYAL_ONLY', false, 'ROYAL_ONLY', false],
    ['UNSET', false, 'UNKNOWN', false],
    ['AUTO_EXISTING_SEAL', false, 'UNKNOWN', false],
    ['JOINT_SUCCESS', true, 'UNKNOWN', false],
    ['AUTO_NEW_SEAL', true, 'UNKNOWN', true],
  ] as const) {
    const s = star(res, seal, undefined, 100, unknown);
    expect(s.flags.EP10_STAR_ACT04_RES_SNAPSHOT).toBe(expected);
    const r = play(s, () => 'C');
    expect(r.art.size).toBe(20);
    expect(r.s.decisionLog.length).toBe(4);
    expect(r.s.clear).toEqual(s.clear);
    expect(r.s.campaign!.politicalPoints).toBe(100);
    expect(r.s.campaign!.unrest).toBe(35);
    familyFlags.forEach((k) => expect(r.s.flags[k]).toBe(true));
    expect(r.s.flags.AIVIS_FUTURE_DOMAIN).toBe('ISEIS');
    expect(r.s.flags.AIVIS_DEPARTED_CAPITAL).toBe(false);
    expect(r.s.flags.FINLEY_SECRETARY_SEAL).toBe(seal);
    expect(r.s.flags.STAR_EP10_FINLEY_RESOLUTION).toBe(res);
    const node = source.scenes[0].nodes.find((n) => n.type === 'variant') as {
      variants: Record<string, { speaker: string; text: string }[]>;
    };
    expect(r.text.join('')).toContain(readerNames(node.variants[expected][0].text));
    const later = structuredClone(r.s);
    later.flags.AIVIS_DEPARTED_CAPITAL = true;
    later.clear.alinda = 7;
    later.flags.STAR_EP10_FINLEY_RESOLUTION = 'ROYAL_ONLY';
    const reread = play(positionAtScene(story, later, S + 'SC01'), () => 'A');
    expect(reread.s.flags).toEqual(later.flags);
    expect(reread.s.flags.EP10_STAR_ACT04_A_SNAPSHOT).toBe(3);
    expect(reread.s.clear.alinda).toBe(7);
  }
});
it('Star aggregate and individual reminders cover each of the 625 known and unknown tier combinations', () => {
  const variantNodes = source.scenes[2].nodes.filter((n) => n.type === 'variant') as {
    id: string;
    variants: Record<string, { speaker: string; text: string }[]>;
  }[];
  const tiers = ['ZERO', 'WEAK', 'STABLE', 'CORE', 'UNKNOWN'] as const;
  const snapshotNames = ['A', 'F', 'T', 'S'];
  const values = [
    [0, 1, 3, 5, -2],
    [0, 1, 3, 6, -2],
    [0, 1, 3, 5, -2],
    [0, 1, 3, 5, -2],
  ];
  const s = star('JOINT_SUCCESS', false);
  s.currentSceneId = S + 'SC03';
  for (let a = 0; a < 5; a++)
    for (let f = 0; f < 5; f++)
      for (let t = 0; t < 5; t++)
        for (let h = 0; h < 5; h++) {
          const vs = [a, f, t, h];
          const chosen = vs.map((i, x) => {
            s.flags['EP10_STAR_ACT04_' + snapshotNames[x] + '_SNAPSHOT'] = values[x][i];
            return tiers[i];
          });
          const zero = chosen.filter((v) => v === 'ZERO').length;
          const summary = chosen.includes('UNKNOWN')
            ? 'UNKNOWN'
            : zero >= 2
              ? 'MULTI_ZERO'
              : zero === 1
                ? 'SINGLE_ZERO'
                : chosen.includes('WEAK')
                  ? 'SOME_WEAK'
                  : 'STABLE';
          const visible = visibleSegments(story, s).map((x) => x.text);
          for (let i = 0; i < 5; i++) {
            const v = variantNodes[i + 1],
              selected = i === 4 ? summary : chosen[i];
            for (const row of v.variants[selected])
              expect(visible).toContain('「' + readerNames(row.text) + '」');
          }
        }
});
it('Tower selects T only, retains previous destination, and renders original-route-specific three CG pairs', () => {
  const allArt = new Set<string>();
  for (let t = 0; t <= 6; t++)
    for (const a of [4, 5])
      for (const origin of ['SACRED', 'WORLD'] as const)
        for (const f of [0, 10]) {
          const old = tower(t, a, origin, f);
          old.currentSceneId = 'EP10_TOWER_ACT03_SC05';
          old.campaign!.act = 3;
          const start = continueChapter(story, last(old), true);
          expect(start.currentSceneId).toBe(T + (t > 0 ? 'A' : 'B') + '_SC01');
          expect(start.flags.EP10_TOWER_ACT04_T_SNAPSHOT).toBe(t);
          const r = play(start, () => 'A');
          expect(r.art.size).toBe(t > 0 ? 14 : 15);
          r.art.forEach((x) => allArt.add(x));
          expect(r.s.flags.EP10_TOWER_ACT04_BRANCH).toBe(t > 0 ? 'A' : 'B');
          expect(r.s.flags.EP10_TOWER_ACT04_ESCAPE_METHOD).toBe(t > 0 ? 'AIRSHIP' : 'TELEPORT');
          expect(r.s.flags.EP10_TOWER_ACT04_AIRSHIP_STATUS).toBe(t > 0 ? 'DEPARTED' : 'BLOCKED');
          expect(r.s.flags.EP10_TOWER_ACT04_ESCAPE_DEST).toBe(
            t > 0 ? (a >= 5 ? 'KABAGANDE' : 'KALADIN_DROG') : 'OTTEDAN'
          );
          expect(r.s.flags.EP10_TOWER_ACT04_ALINDA_LEFT_BEFORE_DAWN).toBe(a >= 5);
          expect(r.s.flags.EP10_TOWER_ACT04_DRAGON_EMPRESS_LEFT_EYE_WOUNDED).toBe(t > 0);
          expect(r.s.flags.EP10_TOWER_ACT04_OTTEDAN_ARRIVED).toBe(t === 0);
          expect(r.s.flags.EP10_TOWER_ACT04_OTTEDAN_RECEIVER).toBe(
            t > 0 ? 'UNSET' : origin === 'SACRED' ? 'ALYSSIA' : 'ELLA'
          );
          expect(r.s.flags.TOWER_PLANNED_DEST).toBe(old.flags.TOWER_PLANNED_DEST);
          expect(r.s.clear).toEqual(old.clear);
          expect(r.s.campaign!.politicalPoints).toBe(100);
          expect(r.s.campaign!.unrest).toBe(35);
          if (t === 0) {
            for (let i = 2; i <= 4; i++) {
              const name = 'LE_CG_' + T + 'B_SC04_IMG0' + i + '_';
              expect(r.art.has(name + (origin === 'SACRED' ? 'S' : 'W') + '_v1.0')).toBe(true);
              expect(r.art.has(name + (origin === 'SACRED' ? 'W' : 'S') + '_v1.0')).toBe(false);
            }
          }
          const replay = play(positionAtScene(story, r.s, start.currentSceneId), () => 'A');
          expect(replay.s.flags).toEqual(r.s.flags);
        }
  expect(allArt.size).toBe(32);
});
it('Fourth act opens from three ACT03 continuations without upkeep, and zero-entry or imported zero state invokes VI', () => {
  for (const [route, id, to] of [
    ['WORLD', 'EP10_CHARIOT_ACT03_SC07', C + 'SC01'],
    ['SACRED', 'EP10_STAR_ACT03_SC08_D03_02_COMMON', S + 'SC01'],
    ['TOWER', 'EP10_TOWER_ACT03_SC05', T + 'A_SC01'],
  ] as const) {
    const old = route === 'TOWER' ? tower(1, 5, 'SACRED', 0) : base(route);
    old.currentSceneId = id;
    if (route === 'WORLD') {
      old.tarotRoute = old.campaign!.tarotRoute = 'CHARIOT';
      for (const k of ['01', '02', '03']) old.flags['EP10_CHARIOT_M03_' + k + '_PICK'] = 'A';
      old.flags.EP10_CHARIOT_ANTI_CENTRALIZATION_PLEDGE = true;
      old.flags.EP10_CHARIOT_GREAT_LORDS_SUPPORT = true;
    } else if (route === 'SACRED') {
      old.tarotRoute = old.campaign!.tarotRoute = 'STAR';
      old.flags.STAR_EP10_FINLEY_RESOLUTION = 'ROYAL_ONLY';
    }
    const n = continueChapter(story, last(old), true);
    expect(n.currentSceneId).toBe(to);
    expect(n.campaign!.politicalPoints).toBe(100);
    expect(n.campaign!.upkeep).toEqual(old.campaign!.upkeep);
    expect(n.campaign!.act).toBe(4);
    const zero = structuredClone(old);
    zero.campaign!.politicalPoints = 0;
    expect(continueChapter(story, last(zero), true).currentSceneId).toBe(
      story.manifest.resourceExhaustionEnding!.scene
    );
    n.campaign!.politicalPoints = 0;
    expect(restoreSave(n, story).state.currentSceneId).toBe(
      story.manifest.resourceExhaustionEnding!.scene
    );
  }
});
