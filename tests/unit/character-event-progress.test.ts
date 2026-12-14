import { beforeAll, expect, it } from 'vitest';
import { loadReaderContent } from '../../scripts/load-content';
import { characterEventProgress } from '../../packages/narrative-core/character-event-progress';
import { initialState, markRead, visibleSegments } from '../../packages/narrative-core/engine';
import { restoreSave } from '../../apps/web-vn/src/storage/saves';
import { startRandomPreview, settleRandomAct } from '../../packages/narrative-core/random-acts';
import type { GameState } from '../../packages/narrative-core/schema';
let story: Awaited<ReturnType<typeof loadReaderContent>>;
beforeAll(async () => {
  story = await loadReaderContent();
});
const progress = (s: GameState) => characterEventProgress(story, s);
const group = (s: GameState, key: GameState['clear'] extends infer X ? keyof X : never) =>
  progress(s).characters.find((c) => c.key === key)!;
it('does not count starting CLEAR, reading arbitrary scenes, or flag defaults as completed events', () => {
  const s = initialState(story);
  expect(progress(s).total).toBe(0);
  expect(progress(s).characters.map((c) => c.clear)).toEqual([1, 1, 1, 1]);
  s.clear = { alinda: 7, finley: 10, tamara: 6, shalia: 6 };
  expect(progress(s).total).toBe(0);
  expect(progress(s).characters.every((c) => c.events.length === 0)).toBe(true);
});
it('counts the actual F1 finale even though CLEAR is unchanged and never recounts after replay/load', () => {
  const s = initialState(story);
  s.currentSceneId = 'EP04_ACT04_SC05';
  s.campaign!.chapter = 'EP04';
  s.campaign!.act = 4;
  s.flags.FINLEY_RESEARCH_F1_STATE = 'MATERIAL_OBTAINED';
  s.campaign!.politicalPoints = 40;
  expect(group(s, 'finley').total).toBe(0);
  const final = markRead(story, {
    ...s,
    currentSegmentIndex: visibleSegments(story, s).length - 1,
  });
  expect(final.flags.FINLEY_RESEARCH_F1_STATE).toBe('CLEARED');
  expect(final.clear.finley).toBe(s.clear.finley);
  expect(group(final, 'finley')).toMatchObject({ main: 1, random: 0, total: 1, clear: 1 });
  const saved = restoreSave(final, story).state;
  expect(group(markRead(story, saved), 'finley').total).toBe(1);
  expect(progress(saved)).toEqual(progress(final));
});
it('recognises source-backed successes across both worlds without merging route-specific histories or counting failures', () => {
  const s = initialState(story);
  s.politicalRoute = 'WORLD';
  Object.assign(s.flags, {
    A1_STATUS: 'SUCCESS',
    ALINDA_A2_CLEAR: true,
    EP08_WORLD_EIRINDA_SURVEY_RESULT: 'SUCCESS',
    EP08_SACRED_ALINDA_EVENT_CLEAR_GRANTED: true,
    FINLEY_RESEARCH_F1_STATE: 'CLEARED',
    F2_RESOLVED: true,
    F2_CLEAR: true,
    F3_CLEAR: true,
    F3_RESOLUTION: 'LIMITED_OVERSIGHT_AGREEMENT',
    EP07_T2_F4_RESOLVED: true,
    F4_CLEAR: false,
    T2_CLEAR: true,
    EP08_WORLD_ACT05_F5_COMPLETE: true,
    EP08_WORLD_ACT05_F5_CHOICE: 'A',
    EP08_SACRED_ACT05_F5_CLEAR_GRANTED: true,
    T1_STATUS: 'SUCCESS',
    S1_STATUS: 'FAILED',
    S2_REFUGEE_OUTCOME: 'SUCCESS',
    S3_CLEAR: true,
    EP08_WORLD_SHALIA_ACT04_EVENT: 'COMPLETE',
    EP08_SACRED_SHALIA_ACT04_EVENT: 'COMPLETE',
  });
  expect(progress(s).characters.map((c) => [c.main, c.supplemental])).toEqual([
    [3, 0],
    [4, 0],
    [2, 0],
    [2, 1],
  ]);
  expect(progress(s).total).toBe(11);
  expect(group(s, 'finley').events.find((e) => e.id === 'F4')?.outcome).toBe('FAILED');
  expect(group(s, 'shalia').events.find((e) => e.id === 'S1')?.outcome).toBe('FAILED');
  // A flag whose provenance is missing is not a confirmed success.
  s.unverifiedHistoryFlags = ['A1_STATUS'];
  expect(group(s, 'alinda').total).toBe(2);
  s.politicalRoute = 'SACRED';
  s.flags.EP08_SACRED_ALINDA_EVENT_CLEAR_GRANTED = false;
  expect(group(s, 'alinda').main).toBe(1);
});
it('keeps multi-chapter Nils investigations in progress, deduplicates explicit legacy event parts', () => {
  const s = initialState(story);
  s.politicalRoute = 'WORLD';
  s.flags.EP09_W3_SUCCESS = true;
  s.flags.EP09_W4_SUCCESS = true;
  s.flags.EP09_W4_SCORE_SETTLED = true;
  s.campaign!.eventParts['A4_PART1'] = 'SUCCEEDED';
  expect(group(s, 'alinda').total).toBe(0);
  expect(group(s, 'alinda').events.find((e) => e.id === 'A4')?.outcome).toBe('IN_PROGRESS');
  s.flags.NILS_EVENT_PENDING_EP11 = true;
  s.campaign!.eventParts['A4_PART2'] = 'SUCCEEDED';
  expect(group(s, 'alinda').total).toBe(0);
  s.flags.A1_STATUS = 'SUCCESS';
  s.campaign!.eventParts['A1_PART1'] = 'SUCCEEDED';
  expect(group(s, 'alinda').total).toBe(1);
});
it('counts a truly completed random event once, even at CLEAR cap, and keeps preview data isolated', () => {
  const source = initialState(story);
  const event = story.manifest.randomActs!.find((e) => e.character === 'alinda')!;
  const success = event.outcomes.find((o) => o.success)!;
  const failed = event.outcomes.find((o) => !o.success)!;
  for (const outcome of [success, failed]) {
    const seed = structuredClone(source);
    seed.clear.alinda = 7;
    const s = startRandomPreview(story, seed, event.id);
    s.flags[event.choices[0]] = outcome.first;
    s.flags[event.choices[1]] = outcome.second;
    s.currentSceneId = event.end;
    const before = progress(s);
    expect(before.total).toBe(0);
    const settled = settleRandomAct(story, s);
    expect(settled.clear.alinda).toBe(7);
    expect(group(settled, 'alinda').random).toBe(outcome.success ? 1 : 0);
    expect(group(settled, 'alinda').events.find((e) => e.id === event.id)?.outcome).toBe(
      outcome.success ? 'COMPLETE' : 'FAILED'
    );
    expect(progress(settleRandomAct(story, settled))).toEqual(progress(settled));
  }
  expect(progress(source).total).toBe(0);
});
it('Finley coordination only counts final actual success and never doubles the old event ledger', () => {
  const s = initialState(story);
  s.politicalRoute = 'SACRED';
  s.tarotRoute = 'STAR';
  s.flags.FINLEY_SECRETARY_SEAL = true;
  s.flags.STAR_EP10_FINLEY_RESOLUTION = 'AUTO_NEW_SEAL';
  expect(group(s, 'finley').total).toBe(0);
  s.flags.STAR_EP10_FINLEY_CLEAR = true;
  s.flags.STAR_MAGIC_SEATS_RESOLVED = true;
  s.campaign!.eventParts['F7_PART1'] = 'SUCCEEDED';
  expect(group(s, 'finley').total).toBe(1);
});
