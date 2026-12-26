import { beforeAll, expect, it } from 'vitest';
import { restoreSave } from '../../apps/web-vn/src/storage/saves';
import { sceneScripture } from '../../packages/narrative-core/directory';
import { completedEndingV46, GAME_OVER_SCENE } from '../../packages/narrative-core/ending-v46';
import {
  advance,
  choose,
  completionTarget,
  continueChapter,
  currentCg,
  initialState,
  markRead,
  positionAtScene,
  visibleSegments,
} from '../../packages/narrative-core/engine';
import type { GameState } from '../../packages/narrative-core/schema';
import { loadReaderContent } from '../../scripts/load-content';

const destinations = {
  TOWER_A: 'OTTERDAM',
  TOWER_B: 'KABAGANGDE',
  TOWER_C: 'KALADIN_DROG',
  TOWER_D: 'FEIERSTONE',
} as const;
type Route = 'STAR' | 'CHARIOT' | keyof typeof destinations;
let story: Awaited<ReturnType<typeof loadReaderContent>>;
beforeAll(async () => {
  story = await loadReaderContent();
});

function atLast(state: GameState) {
  return { ...state, currentSegmentIndex: visibleSegments(story, state).length - 1 };
}

function enter(
  route: Route,
  origin: 'SACRED' | 'WORLD' = route === 'CHARIOT' ? 'WORLD' : 'SACRED'
) {
  const s = initialState(story);
  const tarot = route === 'STAR' || route === 'CHARIOT' ? route : 'TOWER';
  s.contentVersion = '0.43.0-ep11-act02.reader-v1';
  s.politicalRoute = s.campaign!.politicalRoute = origin;
  s.tarotRoute = s.campaign!.tarotRoute = tarot;
  s.currentSceneId = 'EP11_' + route + (route === 'CHARIOT' ? '_ACT02_SC06' : '_ACT02_SC05');
  Object.assign(s.campaign!, { chapter: 'EP11', act: 2, politicalPoints: 180, unrest: 67 });
  s.campaign!.upkeep.push({ chapter: 'EP11', unrest: 67, cost: 10 });
  if (route in destinations)
    s.flags.TOWER_SUBROUTE = destinations[route as keyof typeof destinations];
  if (route === 'TOWER_B') {
    s.flags.EP10_TOWER_ACT02_BRANCH = 'B';
    s.flags.TOWER_DELAY_SOURCE = 'FINLEY';
    s.flags.SHALIA_SACRIFICE = false;
    s.flags.EP11_TOWER_B_SHALIA_DEATH_CONFIRMED = true;
  }
  if (route === 'STAR') s.flags.CORONATION = 'FORMAL';
  const saved = restoreSave(atLast(s), story).state;
  expect(completionTarget(story, saved)).toBe('EP11_' + route + '_ACT03_SC01');
  const started = continueChapter(story, saved);
  expect(started.campaign).toEqual({ ...saved.campaign, act: 3 });
  return started;
}

function walk(start: GameState, answers: string[] = [], next?: string) {
  let state = start;
  let picked = 0;
  const art = new Set<string>();
  const blanks = new Set<string>();
  const text: string[] = [];
  const speakers = new Set<string>();
  const sections = new Set<number>();
  for (let i = 0; i < 24; i++) {
    const scene = story.scenes[state.currentSceneId];
    const lines = visibleSegments(story, state);
    expect(lines.length).toBeGreaterThan(0);
    expect(sceneScripture(scene)).toBeDefined();
    sections.add(scene.sceneNumber!);
    for (const [index, line] of lines.entries()) {
      const cg = currentCg(story, { ...state, currentSegmentIndex: index });
      if (cg) art.add(cg);
      if (line.visual === 'BLANK') blanks.add(scene.id);
      if (line.speaker) speakers.add(line.speaker);
      text.push(line.text);
    }
    state = atLast(state);
    if (scene.kind === 'end') {
      expect(picked).toBe(answers.length);
      expect(state.campaign).toEqual(start.campaign);
      expect(state.clear).toEqual(start.clear);
      expect(state.endingSnapshotV46).toBeUndefined();
      expect(completionTarget(story, next ? markRead(story, state) : state)).toBe(next);
      return { state, art, sections, blanks, speakers, text: text.join('\n') };
    }
    if (scene.kind === 'choice') {
      state = choose(story, state, answers[picked++]);
      expect(restoreSave(state, story).state).toEqual(state);
    } else state = advance(story, state);
  }
  throw Error('第三幕未到達第四幕接點');
}

it('plays all Star scenes with four independent CLEAR thresholds and the existing academy receipt', () => {
  for (let mask = 0; mask < 16; mask++) {
    const s = enter('STAR');
    for (const [i, role] of (['shalia', 'tamara', 'alinda', 'finley'] as const).entries())
      s.clear[role] = mask & (1 << i) ? 3 : 2;
    s.flags.STAR_MAGIC_SEATS_RESOLVED = mask % 2 === 0;
    const result = walk(s, [], 'EP11_STAR_ACT04_SC01');
    expect(result.sections.size).toBe(5);
    expect(result.art.size).toBe(18);
    expect(result.state.flags).toEqual(s.flags);
    for (const [i, line] of ['搶手的未婚女性', '遞請願書', '王城最近的傳聞', '雙生龍喔'].entries())
      expect(result.text.includes(line)).toBe(Boolean(mask & (1 << i)));
    expect(result.text.includes('我們依原來的安排辦')).toBe(mask % 2 === 0);
    expect(result.text).not.toContain('FADE OUT');
  }
});

it('keeps the Chariot ceremony shared and plays mutually exclusive five-shot free-reading editions', () => {
  const all = new Set<string>();
  for (const [tone, picks] of [
    ['UNSET', ['A', 'A', 'A']],
    ['GOOD', ['A', 'B', 'C']],
    ['NORMAL', ['B', 'C', 'A']],
    ['BAD', ['C', 'A', 'B']],
    ['UNREST', ['B', 'B', 'B']],
  ] as const) {
    const s = enter('CHARIOT');
    s.flags.EP11_CHARIOT_ACT03_PREVIEW_TONE = tone;
    const result = walk(s, [...picks], 'EP11_CHARIOT_ACT04_SC01');
    expect(result.sections.size).toBe(6);
    expect(result.art.size).toBe(tone === 'UNSET' ? 15 : 20);
    expect(result.state.flags).toEqual({ ...s.flags, CORONATION: 'FORMAL' });
    for (const cg of result.art) {
      all.add(cg);
      if (/_(GOOD|NORMAL|BAD|UNREST)$/.test(cg)) expect(cg.endsWith('_' + tone)).toBe(true);
    }
    expect(result.text).not.toContain('外景轉場');
  }
  expect(all.size).toBe(35);
});

it('preserves both Otterdam contacts and the chosen plan across the two variant passages', () => {
  const all = new Set<string>();
  for (const origin of ['SACRED', 'WORLD'] as const) {
    for (const [pick, plan] of [
      ['A', 'STRATEGIC_MAGIC'],
      ['B', 'RESTORATION_COALITION'],
    ] as const) {
      const s = enter('TOWER_A', origin);
      const result = walk(s, [pick], 'EP11_TOWER_A_ACT04_SC01');
      expect(result.sections.size).toBe(5);
      expect(result.state.flags).toEqual({ ...s.flags, EP11_TOWER_A_PLAN: plan });
      expect(result.speakers.has('ALYSSIA')).toBe(origin === 'SACRED');
      expect(result.speakers.has('ELLA')).toBe(origin === 'WORLD');
      expect(result.art.has('EP11_TOWER_A_ACT03_SC03_CG02')).toBe(pick === 'B');
      result.art.forEach((cg) => all.add(cg));
    }
  }
  expect(all.size).toBe(12);
});

it('restores every pending ACT03 illustration in its original scene', () => {
  for (const [route, shots] of [
    ['TOWER_B', 10],
    ['TOWER_C', 10],
    ['TOWER_D', 12],
  ] as const) {
    const s = enter(route);
    const result = walk(s, [], 'EP11_' + route + '_ACT04_SC01');
    expect(result.sections.size).toBe(5);
    expect(result.state.flags).toEqual(s.flags);
    expect(result.art.size).toBe(shots);
    expect(result.blanks.size).toBe(0);
  }
});

it('resumes all Tower ACT04 paths with matching art, inherited variants and a local outcome', () => {
  const outcomes = {
    TOWER_A: 'EP11_TOWER_A_OTTERDAM_NO_HOMELAND_LEFT',
    TOWER_B: 'EP11_TOWER_B_RESTORATION_OFFENSIVE_SUCCESS',
    TOWER_C: 'EP11_TOWER_C_RIFT_SEAL_EXECUTED',
    TOWER_D: 'EP11_TOWER_D_FEIERSTONE_CALM_ESTABLISHED',
  } as const;
  const all = new Set<string>();
  for (const origin of ['SACRED', 'WORLD'] as const) {
    for (const [route, picks] of [
      ['TOWER_A', ['A']],
      ['TOWER_A', ['B']],
      ['TOWER_B', []],
      ['TOWER_C', []],
      ['TOWER_D', []],
    ] as [keyof typeof outcomes, string[]][]) {
      const id = 'EP11_' + route + '_ACT04_SC01';
      const before = walk(enter(route, origin), picks, id).state;
      before.contentVersion = '0.44.0-ep11-act03.reader-v1';
      for (const key of Object.values(outcomes)) delete before.flags[key];
      const restored = restoreSave(before, story).state;
      const s = continueChapter(story, restored);
      expect(s.currentSceneId).toBe(id);
      expect(s.campaign).toEqual({ ...before.campaign, act: 4 });
      expect(s.flags.EP11_TOWER_A_PLAN).toBe(before.flags.EP11_TOWER_A_PLAN);
      const next =
        id.replace('ACT04', 'ACT05') +
        (route === 'TOWER_D' && origin === 'SACRED' ? '_SACRED' : '');
      const result = walk(s, [], next);
      expect(result.sections.size).toBe(5);
      expect(result.blanks.size).toBe(0);
      expect(result.state.flags).toEqual(s.flags);
      expect(result.state.decisionLog).toEqual(s.decisionLog);
      const finished = markRead(story, result.state);
      expect(finished.flags).toEqual({ ...s.flags, [outcomes[route]]: true });
      expect(finished.readChapters).not.toContain('EP11');
      expect(finished.endingSnapshotV46).toBeUndefined();
      expect(finished.campaign).toEqual(s.campaign);
      if (route === 'TOWER_A') {
        expect(result.art.has('EP11_TOWER_A_ACT04_SC04_CG02')).toBe(picks[0] === 'B');
        expect(result.text).toContain('暫時住在這裡耶');
        expect(result.speakers.has('ALYSSIA')).toBe(origin === 'SACRED');
        expect(result.speakers.has('ELLA')).toBe(origin === 'WORLD');
      }
      if (route === 'TOWER_B') {
        expect(result.art.has('EP11_TOWER_B_ACT04_SC04_CG04')).toBe(origin === 'SACRED');
        expect(result.speakers.has('HEBE')).toBe(origin === 'WORLD');
      }
      if (route === 'TOWER_C') {
        expect(result.speakers.has('MIYER')).toBe(origin === 'SACRED');
        expect(result.speakers.has('HEBE')).toBe(origin === 'WORLD');
      }
      if (route === 'TOWER_D') {
        expect(result.speakers.has('MIYER')).toBe(origin === 'SACRED');
        expect(result.speakers.has('ELLA')).toBe(origin === 'WORLD');
      }
      result.art.forEach((cg) => all.add(cg));
    }
  }
  expect(all.size).toBe(45);
});

it('continues Star ACT03 into the same 16 ACT04 CGs with verified administrative and character text', () => {
  const entry = 'EP11_STAR_ACT04_SC01';
  let expectedArt: string[] | undefined;
  for (const mode of ['HELD', 'NOT_HELD', 'UNKNOWN'] as const) {
    const s = enter('STAR');
    s.flags.FINLEY_SECRETARY_SEAL = mode === 'HELD';
    s.flags.STAR_MAGIC_SEATS_RESOLVED = mode === 'HELD';
    s.flags.STAR_EP10_FINLEY_RESOLUTION = mode === 'NOT_HELD' ? 'JOINT_FAILED' : 'UNSET';
    if (mode === 'UNKNOWN') s.unverifiedHistoryFlags = ['FINLEY_SECRETARY_SEAL'];
    s.clear =
      mode === 'HELD'
        ? { finley: 3, shalia: 3, tamara: 3, alinda: 3 }
        : { finley: 2, shalia: 2, tamara: 2, alinda: 2 };
    const before = walk(s, [], entry).state;
    before.contentVersion = '0.45.0-ep11-tower-act04.reader-v1';
    const started = continueChapter(story, restoreSave(before, story).state);
    expect(started.currentSceneId).toBe(entry);
    expect(started.campaign).toEqual({ ...before.campaign, act: 4 });
    const result = walk(started, [], 'EP11_STAR_ACT05_SC01');
    expect(result.sections.size).toBe(5);
    expectedArt ??= [...result.art];
    expect([...result.art]).toEqual(expectedArt);
    expect(result.art.size).toBe(16);
    expect(result.blanks.size).toBe(0);
    expect(result.text).toContain('先照這份處理第一批');
    expect(result.text.includes('用原來的秘書印辦')).toBe(mode === 'HELD');
    expect(result.text.includes('按現有程序逐案辦理')).toBe(mode === 'NOT_HELD');
    expect(result.text.includes('相關人已經接下檢查')).toBe(mode === 'HELD');
    expect(result.text.includes('有些學派還沒同意接手')).toBe(mode === 'NOT_HELD');
    for (const line of ['比較短的簽名', '總算有個不是來談婚事', '有貨要送', '利姆斯已經回來了'])
      expect(result.text.includes(line)).toBe(mode === 'HELD');
    const finished = markRead(story, result.state);
    expect(finished.flags).toEqual(s.flags);
    expect(finished.readChapters).not.toContain('EP11');
  }
});

it('carries all Chariot ACT03 preview tones and keeps the regular ACT04 playthrough shared', () => {
  const entry = 'EP11_CHARIOT_ACT04_SC01';
  const all = new Set<string>();
  for (const tone of ['UNSET', 'GOOD', 'NORMAL', 'BAD', 'UNREST']) {
    const s = enter('CHARIOT');
    s.flags.EP11_CHARIOT_ACT03_PREVIEW_TONE = tone;
    const before = walk(s, ['A', 'A', 'A'], entry).state;
    before.contentVersion = '0.45.0-ep11-tower-act04.reader-v1';
    const started = continueChapter(story, restoreSave(before, story).state);
    expect(started.flags.EP11_CHARIOT_ACT03_PREVIEW_TONE).toBe(tone);
    expect(started.currentSceneId).toBe(entry);
    expect(started.campaign).toEqual({ ...before.campaign, act: 4 });
    const result = walk(started, [], 'EP11_CHARIOT_ACT05_SC01');
    expect(result.sections.size).toBe(6);
    expect(result.art.size).toBe(tone === 'UNSET' ? 12 : 18);
    expect(result.blanks.size).toBe(0);
    expect(result.text).toContain('第一桶水接滿了');
    expect(result.state.decisionLog).toEqual(before.decisionLog);
    const artVariants = [...result.art].filter((cg) => /_(GOOD|NORMAL|BAD|UNREST)$/.test(cg));
    expect(artVariants).toHaveLength(tone === 'UNSET' ? 0 : 6);
    expect(artVariants.every((cg) => cg.endsWith('_' + tone))).toBe(true);
    result.art.forEach((cg) => all.add(cg));
    const finished = markRead(story, result.state);
    expect(finished.flags).toEqual(before.flags);
    expect(finished.readChapters).not.toContain('EP11');
  }
  expect(all.size).toBe(36);
});

function resumeAct05(route: 'STAR' | 'CHARIOT', tone = 'UNSET') {
  const saved = enter(route);
  saved.contentVersion = '0.46.0-ep11-court-act04.reader-v1';
  saved.currentSceneId = route === 'STAR' ? 'EP11_STAR_ACT04_SC05' : 'EP11_CHARIOT_ACT04_SC06';
  saved.campaign!.act = 4;
  saved.flags.EP11_CHARIOT_ACT03_PREVIEW_TONE = tone;
  expect(completionTarget(story, atLast(saved))).toBe(`EP11_${route}_ACT05_SC01`);
  return continueChapter(story, restoreSave(atLast(saved), story).state);
}

it('runs both ACT05 routes through the final CG and seals the formal chapter without awarding an ending', () => {
  for (const route of ['STAR', 'CHARIOT'] as const) {
    const start = resumeAct05(route);
    const { state, art, text, sections, blanks } = walk(start);
    expect(art.size).toBe(route === 'STAR' ? 17 : 12);
    expect(sections.size).toBe(route === 'STAR' ? 5 : 6);
    expect(blanks.size).toBe(0);
    expect(text).not.toMatch(/FADE OUT|EP11 END|EP12_EXISTING_APPROVED_ENTRY/);
    expect(visibleSegments(story, state).at(-1)?.visual).toBe('BLACK');
    expect(currentCg(story, state)).toBeUndefined();
    const beforeFade = markRead(story, {
      ...state,
      currentSegmentIndex: state.currentSegmentIndex - 1,
    });
    expect(beforeFade.endingSnapshotV46).toBeUndefined();
    if (route === 'STAR') expect(currentCg(story, beforeFade)).toBe('EP11_STAR_ACT05_SC05_CG03');

    const end = markRead(story, { ...beforeFade, currentSegmentIndex: state.currentSegmentIndex });
    expect(end.readChapters).toContain('EP11');
    expect(end.campaign).toEqual({ ...start.campaign, sealed: true, completedChapters: ['EP11'] });
    expect(end.flags).toEqual(start.flags);
    expect(end.clear).toEqual(start.clear);
    expect(end.endingSnapshotV46?.sourceSceneId).toBe(end.currentSceneId);
    expect(restoreSave(end, story).state.endingSnapshotV46).toEqual(end.endingSnapshotV46);
    expect(completionTarget(story, end)).toBe(
      route === 'STAR' ? 'EP12_STAR_S06_ACT01_SC01' : 'EP12_CHARIOT_C06_ACT01_SC01'
    );
    expect(completedEndingV46(story, end)).toBeUndefined();
  }
});

it('reuses all 12 Chariot images with each preview tone and leaves the reader free to revisit scenes', () => {
  const samples = {
    GOOD: '早晚兩班的工作大致穩定',
    NORMAL: '居民的早晚兩段仍維持免費',
    BAD: '晨間仍舊有水',
    UNREST: '取水站有開放，擁擠時仍須暫停',
  };
  const common = walk(resumeAct05('CHARIOT'));
  for (const [tone, sample] of Object.entries(samples)) {
    const start = resumeAct05('CHARIOT', tone);
    const preview = walk(start);
    expect(preview.art).toEqual(common.art);
    expect(common.text).not.toContain(sample);
    for (const [compared, text] of Object.entries(samples))
      expect(preview.text.includes(text)).toBe(tone === compared);
    const end = markRead(story, preview.state, { captureEnding: false });
    expect(end.endingSnapshotV46).toBeUndefined();
    expect(positionAtScene(story, end, start.currentSceneId).currentSceneId).toBe(
      start.currentSceneId
    );
  }
});

it('reads Star ACT05 receipts and independent character progress from the current history', () => {
  const start = resumeAct05('STAR');
  start.flags.FINLEY_SECRETARY_SEAL = true;
  start.flags.STAR_MAGIC_SEATS_RESOLVED = true;
  start.clear = { shalia: 3, tamara: 2, alinda: 3, finley: 2 };
  const { text, speakers } = walk(start);
  expect(text).toContain('原有秘書印的登記方式');
  expect(text).toContain('已經談妥的部分可以照原先安排繼續');
  expect(text).toContain('麻煩自己找上門了');
  expect(text).toContain('希望能一起喝杯茶');
  expect(text).not.toContain('那妳什麼時候放我假');
  expect(text).not.toContain('你有沒有想過，哪天不做這份工作了');
  expect(speakers).toContain('ELVIR');
});

it('plays every Tower fifth-act history and unlocks only its own epilogue after the final line', () => {
  const knownArt = new Set<string>();
  const knownEpilogueArt = new Set<string>();
  for (const origin of ['SACRED', 'WORLD'] as const) {
    for (const branch of ['A', 'B', 'C', 'D'] as const) {
      for (const answers of branch === 'A' ? [['A'], ['B']] : [[]]) {
        const route = `TOWER_${branch}` as const;
        const s = enter(route, origin);
        s.flags.TOWER_DELAY_SECURED = true;
        if (branch === 'D') {
          s.flags.EP10_TOWER_ACT02_BRANCH = 'C';
          s.flags.EP10_TOWER_ACT02_S = s.flags.EP10_TOWER_ACT02_F = 0;
          s.flags.EP11_TOWER_ELIA_SAFEHOUSE_ESTABLISHED = true;
        } else if (branch === 'A') {
          s.flags.EP10_TOWER_ACT04_T_SNAPSHOT = 0;
          s.flags.EP10_TOWER_ACT04_BRANCH = 'B';
          s.flags.EP10_TOWER_ACT04_ESCAPE_METHOD = 'TELEPORT';
          s.flags.EP10_TOWER_ACT04_OTTEDAN_ARRIVED = true;
          s.flags.EP10_TOWER_ACT04_OTTEDAN_RECEIVER = origin === 'SACRED' ? 'ALYSSIA' : 'ELLA';
        } else {
          s.flags.EP10_TOWER_ACT04_T_SNAPSHOT = 2;
          s.flags.EP10_TOWER_ACT04_BRANCH = 'A';
        }
        const fourthId = `EP11_${route}_ACT04_SC01`;
        const fourth = continueChapter(story, walk(s, answers, fourthId).state);
        const fifthId =
          `EP11_${route}_ACT05_SC01` + (branch === 'D' && origin === 'SACRED' ? '_SACRED' : '');
        const old = walk(fourth, [], fifthId).state;
        old.contentVersion = '0.47.0-ep11-court-act05.reader-v1';
        const fifth = continueChapter(story, restoreSave(old, story).state);
        const read = walk(fifth);
        expect(read.sections.size).toBe(5);
        expect(read.blanks.size).toBe(0);
        expect(read.state.flags).toEqual(fifth.flags);
        if (branch === 'A') {
          expect(read.speakers.has('ALYSSIA')).toBe(origin === 'SACRED');
          expect(read.speakers.has('ELLA')).toBe(origin === 'WORLD');
          expect(read.art.has('EP11_TOWER_A_ACT05_SC01_CG02')).toBe(answers[0] === 'A');
        }
        read.art.forEach((id) => knownArt.add(id));
        const pending = markRead(story, read.state);
        const id = { A: origin === 'SACRED' ? 'T02' : 'T03', B: 'T05', C: 'T04', D: 'T01' }[branch];
        const first = continueChapter(story, restoreSave(pending, story).state);
        expect(first.currentSceneId).toBe(`EP12_TOWER_${id}_ACT01_SC01`);
        expect(first.campaign).toEqual({ ...pending.campaign, chapter: 'EP12', act: 1 });
        expect(first.endingSnapshotV46).toEqual(pending.endingSnapshotV46);
        expect(completedEndingV46(story, first)).toBeUndefined();

        const art = new Set<string>();
        let state = first;
        let last = false;
        for (let i = 0; i < 180; i++) {
          expect(state.currentSceneId).toContain(`EP12_TOWER_${id}_`);
          const cg = currentCg(story, state);
          if (cg) art.add(cg);
          expect(completedEndingV46(story, state)).toBeUndefined();
          if (
            story.scenes[state.currentSceneId].sceneNumber === 2 &&
            state.currentSegmentIndex === 1
          )
            expect(restoreSave(state, story).state).toEqual(state);
          if (
            story.scenes[state.currentSceneId].kind === 'end' &&
            state.currentSegmentIndex === visibleSegments(story, state).length - 1
          ) {
            last = true;
            break;
          }
          state = advance(story, state, true);
        }
        expect(last).toBe(true);
        expect(art.size).toBe(10);
        art.forEach((cg) => knownEpilogueArt.add(cg));
        const end = markRead(story, state);
        expect(completedEndingV46(story, end)).toBe(id);
        expect(end.flags).toEqual(first.flags);
        expect(end.campaign).toEqual(first.campaign);
        expect(end.clear).toEqual(first.clear);
        expect(end.randomActs?.offered).toBeUndefined();
        expect(restoreSave(end, story).state).toEqual(end);
        expect(markRead(story, end)).toEqual(end);

        if (branch === 'A') {
          const other = id === 'T02' ? 'T03' : 'T02';
          expect(() =>
            restoreSave({ ...end, currentSceneId: `EP12_TOWER_${other}_ACT01_SC04` }, story)
          ).toThrow('終局快照');
          expect(art.has(`EP12_TOWER_${id}_CG05`)).toBe(true);
          expect(art.has(`EP12_TOWER_${other}_CG05`)).toBe(false);
          const empty = structuredClone(read.state);
          empty.campaign!.politicalPoints = 0;
          expect(markRead(story, empty).currentSceneId).toBe(GAME_OVER_SCENE);
        }
      }
    }
  }
  expect(knownArt.size).toBe(45);
  expect(knownEpilogueArt.size).toBe(42);
});
