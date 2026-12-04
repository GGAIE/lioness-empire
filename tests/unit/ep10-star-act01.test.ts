import { beforeAll, expect, it } from 'vitest';
import { loadReaderContent } from '../../scripts/load-content';
import { restoreSave } from '../../apps/web-vn/src/storage/saves';
import { galleryEntries } from '../../apps/web-vn/src/engine/gallery';
import {
  advance,
  choose,
  completionTarget,
  continueChapter,
  currentCg,
  initialState,
  markRead,
  visibleSegments,
} from '../../packages/narrative-core/engine';
import {
  initialReadingState,
  navigableScenes,
  openDirectorySection,
  sceneScripture,
} from '../../packages/narrative-core/directory';

let story: Awaited<ReturnType<typeof loadReaderContent>>;
const entry = 'EP10_STAR_ACT01_SC01';
const interlude = 'EP_INTERLUDE_EAST_ALARM';
const rescue = interlude + '_EAST_RESCUE';
const aivisReturned = 'EP10_STAR_AIVIS_TRIUMPH_RETURN';
const shaliaReturned = 'EP10_STAR_SHALIA_RETURNED';
const deferred = 'EP10_STAR_AIVIS_SUCCESSION_DEFERRED';
beforeAll(async () => {
  story = await loadReaderContent();
});

function sacredClose(outcome = 'DISPATCHED') {
  const end = Object.values(story.scenes).find(
    (s) =>
      s.chapter === interlude &&
      s.id.includes('_ACT05_SC02_S_') &&
      s.completion?.scope === 'CHAPTER' &&
      s.id.includes('_DEFENSE') === false &&
      (outcome === 'DISPATCHED'
        ? s.completion?.nextSceneId === entry
        : s.completion?.nextSceneId === 'EP10_TOWER_ACT01_COMMON_SC01')
  )!;
  const state = initialState({ ...story, manifest: { ...story.manifest, start: end.id } });
  state.politicalRoute = state.campaign!.politicalRoute = 'SACRED';
  state.campaign!.politicalPoints = 80;
  state.campaign!.unrest = 75;
  state.flags[rescue] = outcome;
  state.readChapters.push('EP09');
  state.currentSegmentIndex = visibleSegments(story, state).length - 1;
  state.contentVersion = '0.31.0-ep10-chariot-act01.reader-v1';
  for (const flag of [aivisReturned, shaliaReturned, deferred]) delete state.flags[flag];
  return restoreSave(state, story).state;
}

it('continues a Sacred dispatch save once at the authored fee and preserves the ACT02 tarot handoff', () => {
  const save = sacredClose();
  expect(navigableScenes(story, save).has(entry)).toBe(false);
  const next = continueChapter(story, save);
  expect(next).toMatchObject({
    currentSceneId: entry,
    tarotRoute: 'NONE',
    politicalRoute: 'SACRED',
    campaign: {
      chapter: 'EP10',
      act: 1,
      tarotRoute: 'NONE',
      politicalPoints: 70,
      unrest: 75,
      upkeep: [{ chapter: 'EP10', cost: 10 }],
    },
    flags: { [aivisReturned]: false, [shaliaReturned]: false, [deferred]: false },
  });
  expect(next.readChapters).toContain(interlude);
  expect(next.clear).toEqual(save.clear);
  expect(restoreSave(next, story).state).toEqual(next);
  expect(openDirectorySection(story, markRead(story, save), entry)).toEqual(next);
  const replay = continueChapter(story, {
    ...next,
    currentSceneId: save.currentSceneId,
    currentSegmentIndex: save.currentSegmentIndex,
  });
  expect(replay.campaign?.upkeep).toEqual(next.campaign?.upkeep);

  save.tarotRoute = save.campaign!.tarotRoute = 'STAR';
  expect(continueChapter(story, save).tarotRoute).toBe('STAR');
});

it('allows direct free reading and routes held and no-offer campaign saves to Tower', () => {
  for (const outcome of ['HELD', 'NO_OFFER']) {
    const close = sacredClose(outcome);
    expect(completionTarget(story, close)).toBe('EP10_TOWER_ACT01_COMMON_SC01');
    expect(completionTarget(story, { ...close, tarotRoute: 'STAR' })).toBeUndefined();
    expect(navigableScenes(story, markRead(story, close)).has(entry)).toBe(false);
  }
  const reading = initialReadingState(story, 'SACRED');
  const star = openDirectorySection(story, reading, entry, true, 'SACRED');
  expect(star.currentSceneId).toBe(entry);
  expect(star.flags).toEqual(reading.flags);
  expect(star.tarotRoute).toBe('NONE');
  expect(star.campaign?.upkeep).toEqual([]);
  expect(navigableScenes(story, reading, true, 'SACRED').has('EP10_CHARIOT_ACT01_SC01')).toBe(
    false
  );
});

it('plays each reply, publishes three facts at their authored moments, and displays the supplied CG order', () => {
  for (const answer of ['A', 'B', 'C']) {
    const entered = continueChapter(story, sacredClose());
    let state = entered;
    let menus = 0;
    const art = new Set<string>();
    const sections = new Set<number>();
    const seen = new Set<string>();
    let end = false;
    while (!seen.has(state.currentSceneId)) {
      seen.add(state.currentSceneId);
      const scene = story.scenes[state.currentSceneId];
      sections.add(scene.sceneNumber!);
      expect(sceneScripture(scene)).toBeDefined();
      expect(state.tarotRoute).toBe('NONE');
      expect(state.campaign).toEqual(entered.campaign);
      expect(state.clear).toEqual(entered.clear);
      expect(state.flags[aivisReturned]).toBe(scene.sceneNumber! >= 3);
      expect(state.flags[shaliaReturned]).toBe(scene.sceneNumber! >= 3);
      expect(state.flags[deferred]).toBe(false);
      const segments = visibleSegments(story, state);
      segments.forEach((seg, index) => {
        const cg = currentCg(story, { ...state, currentSegmentIndex: index });
        if (cg) art.add(cg);
        if (seg.speaker === 'AIVIS_CHILD') expect(seg.speakerLabel).toBe('孩子');
      });
      state.currentSegmentIndex = segments.length - 1;
      if (scene.kind === 'end') {
        expect(scene.completion?.scope).toBe('ACT');
        expect(completionTarget(story, state)).toBe('EP10_STAR_ACT02_SC01');
        const read = markRead(story, state);
        expect(read.flags[deferred]).toBe(true);
        expect(markRead(story, read).flags).toEqual(read.flags);
        expect(read.readChapters).not.toContain('EP10');
        end = true;
        break;
      }
      if (scene.kind === 'choice') {
        menus++;
        expect(scene.choiceMode).toBe('DIALOGUE_FLAVOR');
        expect(scene.choices).toHaveLength(3);
        const next = choose(story, state, answer);
        expect(next.flags).toEqual(state.flags);
        state = next;
      } else state = advance(story, state);
    }
    expect(end).toBe(true);
    expect(sections.size).toBe(7);
    expect(menus).toBe(4);
    const gallery = galleryEntries(story).filter(({ locations }) =>
      locations.some(
        (item) => item.chapter === 'EP10' && item.act === 'ACT01' && item.route === 'SACRED'
      )
    );
    expect(gallery).toHaveLength(25);
    expect([...art]).toEqual(gallery.map(({ asset }) => asset.id));
    for (const section of ['05', '07']) {
      const shots = [...art].filter((id) => id.includes('_SC' + section + '_'));
      expect(shots.map((id) => id.slice(-2))).toEqual(['01', '02', '04', '03']);
    }
  }
});
