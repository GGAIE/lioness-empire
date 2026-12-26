import { beforeAll, expect, it } from 'vitest';
import { loadReaderContent } from '../../scripts/load-content';
import {
  advance,
  applyEffects,
  initialState,
  markRead,
  enterPlayerChapter,
  continueChapter,
  currentCg,
  visibleSegments,
  completionTarget,
  positionAtScene,
} from '../../packages/narrative-core/engine';
import {
  assessFinalEndingV46,
  alindaEventEvidence,
  collectedEndingIdsV46,
  completedEndingV46,
  endingCatalogV46,
  endingCard,
  GAME_OVER_SCENE,
  isEndingIdV46,
  previewEndingV46,
  towerExileCandidateV46,
  type EndingPreviewStage,
  type EndingPreviewInput,
} from '../../packages/narrative-core/ending-v46';
import { restoreSave, mergeMeta, emptyMeta } from '../../apps/web-vn/src/storage/saves';
import {
  SceneSchema,
  type GameState,
  type Scene,
  type Story,
} from '../../packages/narrative-core/schema';
import { navigableScenes } from '../../packages/narrative-core/directory';
import vectors from '../../content/sources/endings/v4.6/resolver_test_vectors.json';
import chariotVectors from '../../content/sources/ep12/chariot/resolver_test_vectors.json';
let story: Awaited<ReturnType<typeof loadReaderContent>>;
beforeAll(async () => {
  story = await loadReaderContent();
});
it('matches the legacy vectors with the current ending rules', () => {
  expect(vectors.cases).toHaveLength(65);
  // The old vectors for PS above 45 do not always supply Shalia's CLEAR.
  for (const x of vectors.cases) {
    const result = previewEndingV46(x.stage as EndingPreviewStage, x.input as EndingPreviewInput);
    const updated = {
      TOWER_DOUBLE_ZERO: 'CONTINUE',
      S_normal100: 'NEEDS_HISTORY',
      S_good101: 'NEEDS_HISTORY',
      C_normal100: 'NEEDS_HISTORY',
      C_good101: 'NEEDS_HISTORY',
      C_UNREST_90: 'NEEDS_HISTORY',
      C_multi: 'C02',
      C_all_zero: 'C04',
      S_UNREST_90: 'NEEDS_HISTORY',
      CANON_UNDEFINED: 'NEEDS_HISTORY',
      S_missing_a_low: 'S05',
      S_multi: 'S02',
      S_all_zero: 'S01',
    } as const;
    const replacement = updated[x.id as keyof typeof updated];
    expect(result, x.id).toBe(replacement ?? x.expected);
    expect(isEndingIdV46(result) ? endingCard(result).arcana.number : null, x.id).toBe(
      replacement
        ? isEndingIdV46(replacement)
          ? endingCard(replacement).arcana.number
          : null
        : x.expected_arcana_number
    );
  }
});
it('uses 22 unique upright cards in 0–21 order, never merges same-name endings or old VI', () => {
  expect(endingCatalogV46.map((e) => e.arcana.number)).toEqual(
    Array.from({ length: 22 }, (_, i) => i)
  );
  expect(new Set(endingCatalogV46.map((e) => e.id)).size).toBe(22);
  expect(endingCatalogV46.every((e) => e.arcana.orientation === 'UPRIGHT')).toBe(true);
  expect(endingCatalogV46.filter((e) => e.route === 'STAR')).toHaveLength(9);
  expect(endingCatalogV46.filter((e) => e.route === 'CHARIOT')).toHaveLength(8);
  expect(endingCatalogV46.filter((e) => e.route === 'TOWER')).toHaveLength(5);
  expect(endingCatalogV46[8].arcana.name_en).toBe('Strength');
  expect(endingCatalogV46[11].arcana.name_en).toBe('Justice');
  expect(endingCard('S02').title_zh).toBe(endingCard('C02').title_zh);
  expect(
    collectedEndingIdsV46([
      'ARCANA_06',
      'ARCANA_11',
      'REVERSED_STAR_ALINDA',
      'ARCANA_13',
      'T01',
      'T01',
    ])
  ).toEqual(['T01']);
  expect(collectedEndingIdsV46(['T02', 'T03', 'S02', 'C02', 'S02'])).toEqual([
    'T02',
    'T03',
    'S02',
    'C02',
  ]);
});
function seed(route: 'STAR' | 'CHARIOT' | 'TOWER', origin: 'SACRED' | 'WORLD' = 'SACRED') {
  const s = initialState(story);
  s.tarotRoute = s.campaign!.tarotRoute = route;
  s.politicalRoute = s.campaign!.politicalRoute = origin;
  s.campaign!.chapter = 'EP10';
  s.campaign!.act = 2;
  s.campaign!.politicalPoints = 100;
  return s;
}
it('continues the former T01 scene into the rescue and retains old collection receipts', () => {
  const s = seed('TOWER');
  s.currentSceneId = 'EP10_TOWER_ACT02_C_SC03';
  s.clear.shalia = s.clear.finley = 0;
  s.flags.EP10_TOWER_ACT02_BRANCH = 'C';
  s.flags.EP10_TOWER_ACT02_S = s.flags.EP10_TOWER_ACT02_F = 0;
  expect(completedEndingV46(story, s)).toBeUndefined();
  const last = { ...s, currentSegmentIndex: story.scenes[s.currentSceneId].segments.length - 1 };
  expect(completedEndingV46(story, last)).toBeUndefined();
  const bankrupt = structuredClone(last);
  bankrupt.campaign!.politicalPoints = 0;
  const failed = markRead(story, bankrupt);
  expect(failed.currentSceneId).toBe(GAME_OVER_SCENE);
  expect(failed.flags.EP10_TOWER_ACT02_XIII_COMMITTED).toBe(false);
  expect(completedEndingV46(story, failed)).toBeUndefined();
  const done = markRead(story, last);
  expect(done.campaign!.sealed).toBe(false);
  expect(completedEndingV46(story, done)).toBeUndefined();
  expect(continueChapter(story, done).currentSceneId).toBe('EP11_TOWER_D_ACT01_SC01');
  const legacy = structuredClone(last);
  legacy.contentVersion = '0.41.0-ep11-act01.reader-v1';
  legacy.campaign!.sealed = true;
  legacy.flags.EP10_TOWER_ACT02_XIII_COMMITTED = true;
  legacy.flags.DEATH_END_REASON = 'NO_INTERCEPTOR';
  legacy.flags.OLIVIA_CAPTURED = true;
  const { state: restored, notices } = restoreSave(legacy, story);
  expect(notices.join()).toContain('已新增艾莉救援');
  expect(restored.currentSceneId).toBe(last.currentSceneId);
  expect(restored.currentSegmentIndex).toBe(last.currentSegmentIndex);
  expect(restored.campaign!.sealed).toBe(false);
  expect(legacy.campaign!.sealed).toBe(true);
  const rescued = continueChapter(story, restored);
  expect(rescued.currentSceneId).toBe('EP11_TOWER_D_ACT01_SC01');
  expect(rescued.flags.OLIVIA_CAPTURED).toBe(false);
  expect(rescued.flags.DEATH_END_REASON).toBe('UNSET');
  const meta = { ...emptyMeta, endings: ['ARCANA_13'] };
  expect(collectedEndingIdsV46(mergeMeta(meta, rescued).endings)).toEqual(['T01']);
});
it('old VI saves are migrated by exact scene ID, original archive is kept and no gameover trophy is granted', () => {
  const old = seed('STAR');
  old.currentSceneId = 'ENDING-VI-TREATY';
  old.currentSegmentIndex = 4;
  old.contentVersion = '0.39.0-ep10-act05.reader-v1';
  old.flags.POLITICAL_POINTS_EXHAUSTED = true;
  old.campaign!.sealed = true;
  old.campaign!.politicalPoints = 0;
  const before = structuredClone(old);
  const { state, notices } = restoreSave(old, story);
  expect(old).toEqual(before);
  expect(state.currentSceneId).toBe(GAME_OVER_SCENE);
  expect(state.currentSegmentIndex).toBe(0);
  expect(notices.join()).toContain('不收藏');
  expect(completedEndingV46(story, state)).toBeUndefined();
  expect(applyEffects(state, [{ type: 'points', delta: 160 }])).toEqual(state);
  expect(positionAtScene(story, state, 'EP10_STAR_ACT05_SC01')).toEqual(state);
  expect(enterPlayerChapter(story, state, 'EP12')).toEqual(state);
});
it('detects actual Tower exile receipt independently of CLEAR, but never awards unfinished B ending', () => {
  for (const origin of ['SACRED', 'WORLD'] as const) {
    const s = seed('TOWER', origin);
    s.campaign!.act = 4;
    s.clear.tamara = 4;
    s.flags.TOWER_DELAY_SECURED = true;
    s.flags.EP10_TOWER_ACT04_T_SNAPSHOT = 0;
    s.flags.EP10_TOWER_ACT04_BRANCH = 'B';
    s.flags.EP10_TOWER_ACT04_ESCAPE_METHOD = 'TELEPORT';
    s.flags.EP10_TOWER_ACT04_OTTEDAN_ARRIVED = true;
    s.flags.EP10_TOWER_ACT04_OTTEDAN_RECEIVER = origin === 'SACRED' ? 'ALYSSIA' : 'ELLA';
    s.currentSceneId = 'EP10_TOWER_ACT05_B_SC03_B1_COMMON';
    expect(towerExileCandidateV46(s)).toBe(origin === 'SACRED' ? 'T02' : 'T03');
    expect(completedEndingV46(story, s)).toBeUndefined();
    expect(story.scenes[s.currentSceneId].completion?.nextChapterId).toBe('EP11');
    s.flags.EP10_TOWER_ACT04_OTTEDAN_RECEIVER = origin === 'SACRED' ? 'ELLA' : 'ALYSSIA';
    expect(towerExileCandidateV46(s)).toBeUndefined();
  }
});
it('does not use CLEAR as the event count or invent a Tower threshold', () => {
  const s = seed('TOWER');
  s.clear.alinda = 7;
  const e = alindaEventEvidence(story, s);
  expect(e.authoritativeCount).toBeNull();
  expect(e.approvedThreshold).toBeNull();
  expect(e.completedPlanned).toEqual([]);
  expect(e.completedRandom).toEqual([]);
});
function finalFixture(
  route: 'STAR' | 'CHARIOT' | 'TOWER',
  ps = 100,
  delta = 10
): { content: Story; state: GameState; scene: Scene } {
  const s = seed(route, route === 'CHARIOT' ? 'WORLD' : 'SACRED');
  s.campaign!.chapter = 'EP11';
  s.campaign!.act = 5;
  s.campaign!.politicalPoints = ps;
  s.campaign!.unrest = 85;
  const scene: Scene = {
    ...story.scenes['EP10_STAR_ACT05_SC09'],
    id: 'EP11_TEST_END',
    chapter: 'EP11',
    act: 'ACT05',
    kind: 'end',
    availableWhen: undefined,
    entryTarot: undefined,
    entryFlagSettlements: undefined,
    entryClearSnapshot: undefined,
    requirePositivePoliticalPoints: true,
    choices: [],
    segments: [
      { id: 'L1', text: 'Final.' },
      { id: 'L2', text: 'End.' },
    ],
    completion: { title: 'End', scope: 'CHAPTER', nextChapterId: 'EP12', policy: 'NO_SCORING' },
    completionEffects: {
      when: { path: 'flags.POLITICAL_POINTS_EXHAUSTED', op: 'eq', value: false },
      effects: [
        { type: 'points', delta },
        { type: 'unrest', delta: 6, clamp: true },
      ],
    },
  };
  const content = { ...story, scenes: { ...story.scenes, [scene.id]: scene } };
  s.currentSceneId = scene.id;
  return { content, state: s, scene };
}
it('freezes EP11 only after last effective transaction; pending EP12 has no entry, effects or collectible award', () => {
  const { content, state, scene } = finalFixture('STAR');
  const first = markRead(content, state);
  expect(first.endingSnapshotV46).toBeUndefined();
  const final = markRead(content, { ...first, currentSegmentIndex: 1 });
  expect(final.endingSnapshotV46).toMatchObject({
    PS: 110,
    UNREST: 91,
    route: 'STAR',
    origin: 'SACRED',
    sourceSceneId: scene.id,
  });
  expect(final.campaign!.sealed).toBe(true);
  expect(final.readChapters).toContain('EP11');
  expect(assessFinalEndingV46(final.endingSnapshotV46)).toMatchObject({
    candidate: 'S09',
    ready: false,
  });
  expect(assessFinalEndingV46(final.endingSnapshotV46).pending).toContain(
    'APPROVED_ENDING_SCRIPT_AND_CG'
  );
  expect(markRead(content, final)).toEqual(final);
  expect(applyEffects(final, [{ type: 'points', delta: 160 }])).toEqual(final);
  expect(completedEndingV46(content, final)).toBeUndefined();
  expect(() => enterPlayerChapter(content, final, 'EP12')).toThrow('不扣點');
  expect(SceneSchema.safeParse({ ...scene, chapter: 'EP12' }).success).toBe(false);
  const zero = finalFixture('CHARIOT', 10, -10);
  const exhausted = markRead(zero.content, { ...zero.state, currentSegmentIndex: 1 });
  expect(exhausted.currentSceneId).toBe(GAME_OVER_SCENE);
  expect(exhausted.endingSnapshotV46).toBeUndefined();
});
it('keeps Tower independent of PS bands and diagnoses the separate Star canon result', () => {
  const { content, state, scene } = finalFixture('TOWER');
  state.flags.EP10_TOWER_ACT04_BRANCH = 'A';
  state.flags.EP10_TOWER_ACT04_T_SNAPSHOT = 2;
  expect(markRead(content, { ...state, currentSegmentIndex: 1 }).endingSnapshotV46).toBeUndefined();
  state.flags.TOWER_SUBROUTE = 'KABAGANGDE';
  scene.endingV46TowerOutcome = 'RESTORATION';
  const end = markRead(content, { ...state, currentSegmentIndex: 1 });
  expect(assessFinalEndingV46(end.endingSnapshotV46)).toMatchObject({
    candidate: 'T05',
    ready: false,
  });
  const v = end.endingSnapshotV46!;
  expect(assessFinalEndingV46({ ...v, route: 'STAR', A: 0, T: 0, UNREST: 90 })).toMatchObject({
    candidate: 'S02',
    ready: false,
  });
  expect(
    assessFinalEndingV46({ ...v, route: 'STAR', A: 7, T: 3, F: 10, S: 3, PS: 100, UNREST: 50 })
  ).toMatchObject({ candidate: 'S08' });
});

it('settles T01 only at the authored EP12 final line and keeps the EP11 snapshot fixed across saves', () => {
  const { content, state, scene } = finalFixture('TOWER');
  state.flags.TOWER_SUBROUTE = 'FEIERSTONE';
  state.flags.EP10_TOWER_ACT02_BRANCH = 'C';
  state.flags.EP11_TOWER_ELIA_SAFEHOUSE_ESTABLISHED = true;
  state.flags.EP10_TOWER_ACT02_S = state.flags.EP10_TOWER_ACT02_F = 0;
  state.clear.shalia = 2; // Later progress does not replace the original branch receipts.
  scene.endingV46TowerOutcome = 'DEATH_XIII';
  const last = { ...state, currentSegmentIndex: 1 };
  expect(markRead(content, state).endingSnapshotV46).toBeUndefined();
  expect(
    markRead(content, { ...last, flags: { ...last.flags, TOWER_SUBROUTE: 'KABAGANGDE' } })
      .endingSnapshotV46
  ).toBeUndefined();
  expect(previewEndingV46('EP12', { route: 'TOWER', branch: 'DEATH_XIII' })).toBe('BLOCK_EP12');

  const pending = markRead(content, last);
  expect(pending.endingSnapshotV46).toMatchObject({ towerOutcome: 'DEATH_XIII', PS: 110 });
  expect(assessFinalEndingV46(pending.endingSnapshotV46)).toMatchObject({
    candidate: 'T01',
    ready: false,
  });
  expect(endingCard('T01').stage).toBe('EP12');
  expect(restoreSave(pending, content).state).toEqual(pending);
  expect(completedEndingV46(content, pending)).toBeUndefined();
  expect(completionTarget(content, pending)).toBeUndefined();

  const performance = SceneSchema.parse({
    ...scene,
    id: 'EP12_TOWER_T01_TEST',
    chapter: 'EP12',
    act: 'ACT01',
    endingV46TowerOutcome: undefined,
    completion: undefined,
    completionEffects: undefined,
    requirePositivePoliticalPoints: undefined,
    specialEnding: 'ARCANA_13',
    segments: [
      { id: 'L1', text: 'First line.' },
      { id: 'L2', text: 'Last line.' },
    ],
  });
  content.scenes[performance.id] = performance;
  scene.completion!.nextSceneId = performance.id;
  const published = content.manifest;
  content.manifest = {
    ...published,
    chapters: published.chapters.map((chapter) =>
      chapter.id === 'EP12' ? { ...chapter, status: 'NOT_YET_AVAILABLE' } : chapter
    ),
  };
  expect(completionTarget(content, pending)).toBeUndefined();
  content.manifest = published;
  expect(navigableScenes(content, pending, true)).not.toContain(performance.id);
  expect(() => positionAtScene(content, last, performance.id)).toThrow();
  expect(() => restoreSave({ ...last, currentSceneId: performance.id }, content)).toThrow(
    '終局快照'
  );

  const first = continueChapter(content, pending);
  expect(first.currentSceneId).toBe(performance.id);
  expect(first.campaign).toEqual({ ...pending.campaign, chapter: 'EP12', act: 1 });
  expect(first.endingSnapshotV46).toEqual(pending.endingSnapshotV46);
  expect(restoreSave(first, content).state).toEqual(first);
  expect(completedEndingV46(content, first)).toBeUndefined();
  const final = advance(content, first);
  expect(completedEndingV46(content, final)).toBeUndefined();
  const done = markRead(content, final);
  expect(done.readChapters).toContain('EP12');
  expect(done.flags).toEqual(pending.flags);
  expect(done.clear).toEqual(pending.clear);
  expect(done.campaign).toEqual(first.campaign);
  expect(done.endingSnapshotV46).toEqual(pending.endingSnapshotV46);
  expect(restoreSave(done, content).state).toEqual(done);
  expect(completedEndingV46(content, done)).toBe('T01');
  expect(markRead(content, done)).toEqual(done);
  const collected = mergeMeta(emptyMeta, done, undefined, completedEndingV46(content, done));
  expect(mergeMeta(collected, done, undefined, completedEndingV46(content, done)).endings).toEqual([
    'T01',
  ]);
});

it('routes saved Star finales by unrest, low points, F/A/T and total CLEAR, and awards only finished performances', () => {
  const cases = [
    { PS: 0, UNREST: 91, F: 8, A: 0, T: 0, expected: 'MAIN_MENU' },
    { PS: 44, UNREST: 91, F: 8, A: 0, T: 0, expected: 'S09' },
    { PS: 44, UNREST: 90, F: 8, A: 0, T: 0, expected: 'S05' },
    { PS: 44, UNREST: 90, F: 7, A: 0, T: 0, expected: 'S01' },
    { PS: 45, UNREST: 90, F: 0, A: 0, T: 0, expected: 'S03' },
    { PS: 45, UNREST: 90, F: 8, A: 0, T: 0, expected: 'S02' },
    { PS: 45, UNREST: 90, F: 8, A: 1, T: 0, expected: 'S04' },
    { PS: 45, UNREST: 90, F: 8, A: 1, T: 1, expected: 'S06' },
    { PS: 46, UNREST: 90, F: 3, A: 1, T: 3, expected: 'S06' },
    { PS: 46, UNREST: 90, F: 3, A: 2, T: 3, expected: 'S07' },
    { PS: 300, UNREST: 90, F: 3, A: 1, T: 3, expected: 'S06' },
    { PS: 300, UNREST: 91, F: 3, A: 2, T: 3, expected: 'S09' },
    { PS: 100, UNREST: 50, F: 10, A: 7, T: 3, expected: 'S08' },
    { PS: 99, UNREST: 50, F: 10, A: 7, T: 3, expected: 'S07' },
    { PS: 100, UNREST: 51, F: 10, A: 7, T: 3, expected: 'S07' },
    { PS: 100, UNREST: 50, F: 9, A: 7, T: 3, expected: 'S07' },
    { PS: 100, UNREST: 50, F: 10, A: 6, T: 3, expected: 'S07' },
    { PS: 100, UNREST: 50, F: 10, A: 7, T: 2, expected: 'S07' },
    { PS: 100, UNREST: 50, F: 10, A: 7, T: 3, S: 2, expected: 'S07' },
    { PS: 100, UNREST: 91, F: 10, A: 7, T: 3, expected: 'S09' },
  ];
  for (const { expected, PS, UNREST, F, A, T, S = 3 } of cases) {
    const start = seed('STAR');
    start.currentSceneId = 'EP11_STAR_ACT05_SC05';
    start.contentVersion = '0.49.0-ep12-star.reader-v1';
    Object.assign(start.campaign!, {
      chapter: 'EP11',
      act: 5,
      politicalPoints: PS,
      unrest: UNREST,
    });
    Object.assign(start.clear, { finley: F, alinda: A, tamara: T, shalia: S });
    start.currentSegmentIndex = visibleSegments(story, start).length - 1;
    expect(previewEndingV46('EP12', { route: 'STAR', PS, UNREST, A, F, T, S })).toBe(expected);
    const saved = restoreSave(start, story).state;
    const final = markRead(story, saved);
    expect(completedEndingV46(story, final)).toBeUndefined();
    if (expected === 'MAIN_MENU') {
      expect(final.currentSceneId).toBe(GAME_OVER_SCENE);
      expect(final.endingSnapshotV46).toBeUndefined();
      continue;
    }
    expect(final.endingSnapshotV46).toMatchObject({ PS, UNREST, A, F, T, S });
    const previousChapterSave = restoreSave(
      { ...final, contentVersion: start.contentVersion },
      story
    ).state;
    expect(previousChapterSave.endingSnapshotV46).toEqual(final.endingSnapshotV46);
    let state = continueChapter(story, previousChapterSave);
    expect(state.currentSceneId).toBe(`EP12_STAR_${expected}_ACT01_SC01`);
    expect(state.campaign).toEqual({ ...final.campaign, chapter: 'EP12', act: 1 });
    const assets = new Set<string>();
    for (let i = 0; i < 180; i++) {
      const scene = story.scenes[state.currentSceneId];
      expect(scene.id).toContain(`EP12_STAR_${expected}_`);
      expect(completedEndingV46(story, state)).toBeUndefined();
      const cg = currentCg(story, state);
      if (cg) assets.add(cg);
      if (scene.sceneNumber === 2 && state.currentSegmentIndex === 1)
        expect(restoreSave(state, story).state).toEqual(state);
      if (
        scene.kind === 'end' &&
        state.currentSegmentIndex === visibleSegments(story, state).length - 1
      )
        break;
      state = advance(story, state, true);
    }
    expect(assets.size).toBe(10);
    expect(visibleSegments(story, state).at(-1)?.visual).toBe('BLACK');
    const end = markRead(story, state);
    expect(completedEndingV46(story, end)).toBe(expected);
    expect(end.campaign).toEqual(state.campaign);
    expect(end.flags).toEqual(final.flags);
    expect(end.clear).toEqual(final.clear);
    expect(restoreSave(end, story).state).toEqual(end);
    const collection = mergeMeta(emptyMeta, end, undefined, completedEndingV46(story, end));
    expect(mergeMeta(collection, end, undefined, expected).endings).toEqual([expected]);
    expect(() =>
      restoreSave({ ...end, currentSceneId: 'EP12_TOWER_T01_ACT01_SC01' }, story)
    ).toThrow('終局快照');
  }
});

it('uses S08 for an unentered Star finale and preserves a legacy S07 already in progress', () => {
  const origin = seed('STAR');
  origin.currentSceneId = 'EP11_STAR_ACT05_SC05';
  origin.currentSegmentIndex = visibleSegments(story, origin).length - 1;
  origin.clear = { alinda: 7, finley: 10, shalia: 3, tamara: 3 };
  Object.assign(origin.campaign!, { chapter: 'EP11', act: 5, politicalPoints: 100, unrest: 50 });
  const finale = markRead(story, origin);
  finale.contentVersion = '0.50.0-ep12-star.reader-v1';
  const source = restoreSave(finale, story).state;
  expect(completionTarget(story, source)).toBe('EP12_STAR_S08_ACT01_SC01');
  expect(source.endingSnapshotV46?.legacyStarS07).toBeUndefined();

  const alreadyStarted = structuredClone(finale);
  alreadyStarted.campaign!.chapter = 'EP12';
  alreadyStarted.campaign!.act = 1;
  alreadyStarted.currentSceneId = 'EP12_STAR_S07_ACT01_SC02';
  alreadyStarted.currentSegmentIndex = 1;
  const migrated = restoreSave(alreadyStarted, story);
  expect(migrated.state.currentSceneId).toBe(alreadyStarted.currentSceneId);
  expect(migrated.state.currentSegmentIndex).toBe(1);
  expect(migrated.state.endingSnapshotV46?.legacyStarS07).toBe(true);
  expect(migrated.notices.some((n) => n.includes('母獅的時代'))).toBe(true);
  expect(restoreSave(migrated.state, story).state).toEqual(migrated.state);
  expect(advance(story, migrated.state).currentSegmentIndex).toBe(2);
  expect(completedEndingV46(story, migrated.state)).toBeUndefined();

  const last = { ...migrated.state, currentSceneId: 'EP12_STAR_S07_ACT01_SC04' };
  last.currentSegmentIndex = visibleSegments(story, last).length - 1;
  const completed = markRead(story, last);
  expect(completedEndingV46(story, completed)).toBe('S07');
  expect(restoreSave(completed, story).state).toEqual(completed);
  expect(() =>
    restoreSave({ ...migrated.state, currentSceneId: 'EP12_STAR_S08_ACT01_SC01' }, story)
  ).toThrow('終局快照');
});

it('matches the Chariot production vectors and never treats missing CLEAR as zero', () => {
  for (const { case: name, input, expected } of chariotVectors.tests) {
    expect(
      previewEndingV46('EP12', { ...input, route: 'CHARIOT', A: input.A ?? undefined }),
      name
    ).toBe(
      expected === 'SOURCE_REQUIRED'
        ? 'NEEDS_HISTORY'
        : expected === 'BAD_UNRESOLVED'
          ? 'C02' // A and T both zero in the supplied case. A now has priority.
          : expected
    );
  }
});

it('resumes old Chariot chapter-end saves and only awards fully illustrated endings', () => {
  const cases = [
    { id: 'C01', PS: 44, A: 1, T: 1, F: 7 },
    { id: 'C02', PS: 44, A: 0, T: 1, F: 8 },
    { id: 'C03', PS: 150, A: 1, T: 0, F: 1 },
    { id: 'C04', PS: 150, A: 1, T: 1, F: 0 },
    { id: 'C05', PS: 44, A: 1, T: 1, F: 8 },
    { id: 'C06', PS: 45, A: 3, T: 3, F: 3 },
    { id: 'C06', PS: 300, A: 2, T: 3, F: 3 },
    { id: 'C07', PS: 46, A: 3, T: 3, F: 3 },
    { id: 'C08', PS: 44, A: 0, T: 0, F: 0, UNREST: 91 },
    { id: 'C08', PS: 44, A: 1, T: 1, F: 8, UNREST: 91 },
    { id: 'C02', PS: 46, A: 0, T: 0, F: 1 },
    { id: 'C04', PS: 46, A: 0, T: 0, F: 0 },
  ];
  for (const { id, PS, A, T, F, UNREST = 90 } of cases) {
    const prior = seed('CHARIOT', 'WORLD');
    prior.contentVersion = '0.52.0-ep12-chariot.reader-v1';
    prior.currentSceneId = 'EP11_CHARIOT_ACT05_SC06';
    prior.currentSegmentIndex = visibleSegments(story, prior).length - 1;
    Object.assign(prior.campaign!, {
      chapter: 'EP11',
      act: 5,
      politicalPoints: PS,
      unrest: UNREST,
    });
    Object.assign(prior.clear, { alinda: A, tamara: T, finley: F, shalia: 2 });
    const sealed = markRead(story, restoreSave(prior, story).state);
    expect(sealed.endingSnapshotV46).toMatchObject({ route: 'CHARIOT', PS, A, T, F, UNREST });
    expect(completedEndingV46(story, sealed)).toBeUndefined();
    const restored = restoreSave({ ...sealed, contentVersion: prior.contentVersion }, story).state;
    expect(restored).toEqual(sealed);
    expect(completionTarget(story, restored)).toBe(`EP12_CHARIOT_${id}_ACT01_SC01`);
    if (id === 'C08') {
      const missingArt = {
        ...story,
        assets: story.assets.filter((asset) => asset.id !== 'EP12_CHARIOT_C08_CG10'),
      };
      expect(completionTarget(missingArt, restored)).toBeUndefined();
    }

    let state = continueChapter(story, restored);
    expect(state.campaign).toEqual({ ...sealed.campaign, chapter: 'EP12', act: 1 });
    const art = new Set<string>();
    const scenes = new Set<string>();
    for (let i = 0; i < 100; i++) {
      const scene = story.scenes[state.currentSceneId];
      scenes.add(scene.id);
      expect(scene.id).toContain(`EP12_CHARIOT_${id}_`);
      expect(completedEndingV46(story, state)).toBeUndefined();
      const cg = currentCg(story, state);
      if (cg) art.add(cg);
      if (scene.kind === 'end' && state.currentSegmentIndex === scene.segments.length - 1) break;
      state = advance(story, state, true);
    }
    expect(scenes.size).toBe(4);
    expect(art).toEqual(
      new Set(
        Array.from(
          { length: 10 },
          (_, i) => `EP12_CHARIOT_${id}_CG${String(i + 1).padStart(2, '0')}`
        )
      )
    );
    const end = markRead(story, state);
    expect(completedEndingV46(story, end)).toBe(id);
    expect(end.campaign).toEqual({ ...sealed.campaign, chapter: 'EP12', act: 1 });
    expect(end.clear).toEqual(sealed.clear);
    expect(end.flags).toEqual(sealed.flags);
    expect(restoreSave(end, story).state).toEqual(end);
    const awarded = mergeMeta(emptyMeta, end, undefined, id);
    expect(mergeMeta(awarded, end, undefined, id).endings).toEqual([id]);
  }
});
