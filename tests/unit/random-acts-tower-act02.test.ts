import { beforeAll, expect, it } from 'vitest';
import { loadReaderContent } from '../../scripts/load-content';
import {
  initialState,
  advance,
  choose,
  markRead,
  currentCg,
  visibleSegments,
  completionTarget,
  continueChapter,
  resolveEnding,
  applyEffects,
} from '../../packages/narrative-core/engine';
import {
  offerRandomAtTransition,
  resolveRandomInvitation,
  returnFromRandomAct,
  randomCompletionCounts,
  expireRandomInvitations,
} from '../../packages/narrative-core/random-acts';
import { restoreSave } from '../../apps/web-vn/src/storage/saves';
import { galleryEntries } from '../../apps/web-vn/src/engine/gallery';
import {
  sceneScripture,
  initialReadingState,
  openDirectorySection,
} from '../../packages/narrative-core/directory';
import type { GameState } from '../../packages/narrative-core/schema';

let story: Awaited<ReturnType<typeof loadReaderContent>>;
beforeAll(async () => {
  story = await loadReaderContent();
});
function endOf(state: GameState) {
  return { ...state, currentSegmentIndex: visibleSegments(story, state).length - 1 };
}
function seedEvent(id: string) {
  const e = story.manifest.randomActs!.find((e) => e.id === id)!;
  const anchor = e.anchors[0],
    scene = story.scenes[anchor],
    resume = scene.next ?? scene.completion!.nextSceneId!;
  const s = initialState({ ...story, manifest: { ...story.manifest, start: anchor } });
  s.currentSceneId = resume;
  s.campaign!.chapter = scene.chapter as NonNullable<GameState['campaign']>['chapter'];
  s.randomActs = { deferred: { [id]: 'PREVIOUS_ELIGIBLE' }, seenAnchors: [], records: {} };
  return offerRandomAtTransition(story, s, anchor, () => 0);
}
it('plays all 108 authored matrices at normal and capped CLEAR, preserving resources and a unique receipt', () => {
  for (const e of story.manifest.randomActs!)
    for (const m of e.outcomes)
      for (const atCap of [false, true]) {
        const offered = seedEvent(e.id);
        expect(offered.randomActs!.offered?.id).toBe(e.id);
        const base = structuredClone(offered),
          cap = story.plan!.rules.clearCaps[e.character];
        offered.clear[e.character] = atCap ? cap : 0;
        let s = resolveRandomInvitation(story, offered, true),
          choices = 0;
        const art = new Set<string>();
        for (let count = 0; count < 32; count++) {
          const node = story.scenes[s.currentSceneId];
          expect(node.randomActId).toBe(e.id);
          expect(sceneScripture(node)).toBeDefined();
          const segments = visibleSegments(story, s);
          for (let i = 0; i < segments.length; i++) {
            const cg = currentCg(story, { ...s, currentSegmentIndex: i });
            if (cg) art.add(cg);
          }
          s = endOf(s);
          if (node.randomActEnd) {
            expect(s.randomActs!.records[e.id]).toBeUndefined();
            s = markRead(story, s);
            const record = s.randomActs!.records[e.id];
            expect(record).toMatchObject({
              ending: m.ending,
              success: m.success,
              first: m.first,
              second: m.second,
              clearAward: m.success && !atCap ? 1 : 0,
            });
            expect(s.clear[e.character]).toBe(atCap ? cap : m.success ? 1 : 0);
            expect(randomCompletionCounts(story, s)[e.character]).toBe(m.success ? 1 : 0);
            expect(markRead(story, s)).toEqual(s);
            expect(restoreSave(s, story).state).toEqual(s);
            s = returnFromRandomAct(story, s);
            expect(s.currentSceneId).toBe(base.currentSceneId);
            expect(s.campaign).toEqual(base.campaign);
            expect(s.randomActs!.active).toBeUndefined();
            expect(offerRandomAtTransition(story, s, e.anchors[0], () => 0)).toEqual(s);
            break;
          }
          if (node.kind === 'choice') {
            s = choose(story, s, choices++ === 0 ? m.first : m.second);
            expect(restoreSave(s, story).state).toEqual(s);
          } else s = advance(story, s);
        }
        expect(choices).toBe(2);
        expect([...art]).toEqual(
          story.assets.filter((a) => a.id.startsWith(e.id + '-')).map((a) => a.id)
        );
      }
  expect(story.manifest.randomActs).toHaveLength(12);
  expect(
    galleryEntries(story).filter((e) => e.locations.some((l) => l.chapter === 'RANDOM_ACTS'))
  ).toHaveLength(92);
}, 60000);
it('retains the draw while loading, defers without starting, and expires it outside EP04–09', () => {
  const e = story.manifest.randomActs!.find((e) => e.id === 'T-R01')!,
    s = seedEvent(e.id);
  expect(restoreSave(s, story).state).toEqual(s);
  const deferred = resolveRandomInvitation(story, s, false);
  expect(deferred.randomActs!.deferred[e.id]).toBe(e.anchors[0]);
  expect(deferred.randomActs!.active).toBeUndefined();
  expect(offerRandomAtTransition(story, deferred, e.anchors[0], () => 0)).toEqual(deferred);
  const second = e.anchors[1],
    target = story.scenes[second].next!;
  const later = { ...deferred, currentSceneId: target };
  expect(offerRandomAtTransition(story, later, second, () => 0).randomActs!.offered?.id).toBe(e.id);
  const expired = expireRandomInvitations(deferred, 'EP_INTERLUDE_EAST_ALARM');
  expect(expired.randomActs!.expired).toBe(true);
  expect(expired.randomActs!.deferred).toEqual({});
  expect(offerRandomAtTransition(story, expired, second, () => 0)).toEqual(expired);
  const cap = story.plan!.rules.clearCaps.finley;
  const max = initialState(story);
  max.clear.finley = cap;
  expect(applyEffects(max, [{ type: 'clear', key: 'finley', delta: 1 }]).clear.finley).toBe(cap);
});
const prior = 'EP10_TOWER_ACT01_COMMON_SC04_OLIVIA',
  prefix = 'EP10_TOWER_ACT02_',
  noDeploy = 'EP_INTERLUDE_EAST_ALARM_ACT01_SC01_W_TOWER';
function towerClose(S: number, F: number, T = 1, origin: 'SACRED' | 'WORLD' = 'SACRED') {
  const s = initialState({ ...story, manifest: { ...story.manifest, start: prior } });
  s.politicalRoute = s.campaign!.politicalRoute = origin;
  s.flags.EP_INTERLUDE_EAST_ALARM_EAST_RESCUE = origin === 'SACRED' ? 'HELD' : 'UNSET';
  s.clear = { alinda: 1, finley: F, tamara: T, shalia: S };
  s.campaign!.chapter = 'EP10';
  s.campaign!.act = 1;
  s.campaign!.politicalPoints = 65;
  s.campaign!.unrest = 72;
  s.campaign!.upkeep = [{ chapter: 'EP10', unrest: 72, cost: 10 }];
  return endOf(s);
}
it('selects the correct exclusive Tower branch at every S/F total and locks its snapshot, not T', () => {
  for (let S = 0; S <= 6; S++)
    for (let F = 0; F <= 10; F++)
      for (const T of [0, 6]) {
        const s = towerClose(S, F, T),
          branch = S > 0 ? 'A' : F > 0 ? 'B' : 'C',
          n = continueChapter(story, s);
        expect(n.currentSceneId).toBe(prefix + branch + '_SC01');
        expect(n.tarotRoute).toBe('TOWER');
        expect(n.politicalRoute).toBe('SACRED');
        expect(n.flags.EP10_TOWER_ACT02_BRANCH).toBe(branch);
        expect(n.flags.EP10_TOWER_ACT02_S).toBe(S);
        expect(n.flags.EP10_TOWER_ACT02_F).toBe(F);
        expect(n.clear).toEqual(s.clear);
        expect(n.campaign!.politicalPoints).toBe(65);
        expect(n.campaign!.unrest).toBe(72);
        expect(restoreSave(n, story).state).toEqual(n);
      }
});
it('plays all 13/11/6 shots, two flavor questions in A/B, canonical sacrifice/capture, and direct XIII only after black', () => {
  for (const [S, F, branch, expected] of [
    [5, 0, 'A', 13],
    [0, 5, 'B', 11],
    [0, 0, 'C', 6],
  ] as const)
    for (const answer of ['A', 'B', 'C']) {
      const old = towerClose(S, F, 0),
        entered = continueChapter(story, old);
      let s = entered,
        menus = 0;
      const art = new Set<string>();
      for (let count = 0; count < 35; count++) {
        const scene = story.scenes[s.currentSceneId];
        expect(scene.id.startsWith(prefix + branch)).toBe(true);
        expect(sceneScripture(scene)).toBeDefined();
        expect(s.clear).toEqual(old.clear);
        expect(s.campaign!.politicalPoints).toBe(65);
        const segments = visibleSegments(story, s);
        segments.forEach((_, i) => {
          const cg = currentCg(story, { ...s, currentSegmentIndex: i });
          if (cg) art.add(cg);
        });
        s = endOf(s);
        if (scene.kind === 'end') {
          const before = s;
          s = markRead(story, s);
          expect(s.flags.SHALIA_SACRIFICE).toBe(branch === 'A');
          expect(s.flags.TOWER_DELAY_SECURED).toBe(branch !== 'C');
          expect(s.flags.OLIVIA_CAPTURED).toBe(branch === 'C');
          expect(completionTarget(story, s)).toBe(branch === 'C' ? undefined : 'EP10_TOWER_ACT03_SC01');
          if (branch === 'C') {
            expect(before.flags.EP10_TOWER_ACT02_XIII_COMMITTED).toBe(false);
            expect(segments.at(-1)).toMatchObject({ visual: 'BLACK', text: ' ' });
            expect(segments.at(-2)?.sfx).toBe('SFX_TOWER_DOOR_CLOSE');
            expect(currentCg(story, s)).toBeUndefined();
            expect(s.campaign!.sealed).toBe(true);
            expect(resolveEnding(s, story.endings)).toMatchObject({
              status: 'RESOLVED',
              candidate: { id: 'ARCANA_13' },
            });
          } else expect(s.flags.EP10_TOWER_ACT02_XIII_COMMITTED).toBe(false);
          expect(markRead(story, s)).toEqual(s);
          expect(restoreSave(s, story).state).toEqual(s);
          break;
        }
        if (scene.kind === 'choice') {
          expect(scene.pov).toBe('OLIVIA');
          expect(scene.choices.every((c) => c.effects.length === 0)).toBe(true);
          s = choose(story, s, answer);
          menus++;
        } else s = advance(story, s);
      }
      expect(menus).toBe(branch === 'C' ? 0 : 2);
      expect(art.size).toBe(expected);
    }
});
it('selects the new no-dispatch World interlude when S=0 and preserves contradictory old saves', () => {
  const s = initialState({
    ...story,
    manifest: { ...story.manifest, start: 'EP09_ACT05_SC06_W_N31_COMMON' },
  });
  s.politicalRoute = s.campaign!.politicalRoute = 'WORLD';
  s.clear.shalia = 0;
  expect(completionTarget(story, endOf(s))).toBe(noDeploy);
  s.currentSceneId = noDeploy;
  expect(story.scenes[noDeploy].segments.every((p) => !p.text.includes('出征授權'))).toBe(true);
  const legacy = towerClose(0, 1, 0, 'WORLD');
  legacy.flags.EP_INTERLUDE_EAST_ALARM_WORLD_VOLUNTEER_FORCE_DISPATCHED = true;
  expect(restoreSave(legacy, story).notices.some((n) => n.includes('舊版記錄'))).toBe(true);
  expect(completionTarget(story, legacy)).toBeUndefined();
  for (const branch of ['A', 'B', 'C']) {
    const free = initialReadingState(story, 'TOWER');
    free.clear.shalia = branch === 'A' ? 1 : 0;
    free.clear.finley = branch === 'C' ? 0 : 1;
    expect(
      openDirectorySection(story, free, prefix + branch + '_SC01', true, 'TOWER').flags
        .EP10_TOWER_ACT02_BRANCH
    ).toBe(branch);
  }
});
