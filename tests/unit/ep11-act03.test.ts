import { beforeAll, expect, it } from 'vitest';
import { restoreSave } from '../../apps/web-vn/src/storage/saves';
import { sceneScripture } from '../../packages/narrative-core/directory';
import {
  advance,
  choose,
  completionTarget,
  continueChapter,
  currentCg,
  initialState,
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

function walk(start: GameState, answers: string[] = []) {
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
      if (line.visual === 'BLANK') {
        expect(cg).toBeUndefined();
        expect(line.text.trim()).toBeTruthy();
        blanks.add(scene.id);
      }
      if (line.speaker) speakers.add(line.speaker);
      text.push(line.text);
    }
    state = atLast(state);
    if (scene.kind === 'end') {
      expect(picked).toBe(answers.length);
      expect(state.campaign).toEqual(start.campaign);
      expect(state.clear).toEqual(start.clear);
      expect(state.endingSnapshotV46).toBeUndefined();
      expect(completionTarget(story, state)).toBeUndefined();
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
    const result = walk(s);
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
    const result = walk(s, [...picks]);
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
      const result = walk(s, [pick]);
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

it('plays the remaining Tower routes with all supplied art and no substituted image for the missing shots', () => {
  for (const [route, shots, blanks] of [
    ['TOWER_B', 10, []],
    ['TOWER_C', 6, ['01', '02', '03', '05']],
    ['TOWER_D', 8, ['03', '04', '05']],
  ] as const) {
    const s = enter(route);
    const result = walk(s);
    expect(result.sections.size).toBe(5);
    expect(result.state.flags).toEqual(s.flags);
    expect(result.art.size).toBe(shots);
    expect([...result.blanks].map((id) => id.slice(-2))).toEqual(blanks);
  }
});
