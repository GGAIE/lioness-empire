import { beforeAll, expect, it } from 'vitest';
import { restoreSave } from '../../apps/web-vn/src/storage/saves';
import { loadReaderContent } from '../../scripts/load-content';
import { openingCost } from '../../packages/narrative-core/campaign';
import {
  advance,
  choose,
  completionTarget,
  continueChapter,
  currentCg,
  enterPlayerChapter,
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
import type { GameState } from '../../packages/narrative-core/schema';

let story: Awaited<ReturnType<typeof loadReaderContent>>;
beforeAll(async () => {
  story = await loadReaderContent();
});

const exits = { CHARIOT: 'EP10_CHARIOT_ACT05_SC07', STAR: 'EP10_STAR_ACT05_SC09' };
const opening = (route: keyof typeof exits) => 'EP11_' + route + '_ACT01_SC01';
function last(state: GameState) {
  return { ...state, currentSegmentIndex: visibleSegments(story, state).length - 1 };
}

function savedExit(route: keyof typeof exits) {
  const s = initialState(story);
  s.contentVersion = '0.40.2-character-event-progress.reader-v1';
  s.currentSceneId = exits[route];
  s.tarotRoute = s.campaign!.tarotRoute = route;
  s.politicalRoute = s.campaign!.politicalRoute = route === 'STAR' ? 'SACRED' : 'WORLD';
  Object.assign(s.campaign!, { chapter: 'EP10', act: 5, unrest: 65, politicalPoints: 260 });
  if (route === 'CHARIOT') {
    Object.assign(s.flags, {
      HOLY_LIGHT_PUBLIC_SUPPORT_PROMISED: true,
      HEBE_SC09_OUTCOME: 'GOOD',
      EP10_CHARIOT_M04_01_PICK: 'A',
      EP10_CHARIOT_M04_02_PICK: 'B',
      EP10_CHARIOT_M04_03_PICK: 'C',
      CHURCH_PUBLIC_SUPPORT_OLIVIA: true,
      CHARIOT_EP10_REWARD_PAID: true,
    });
  } else {
    Object.assign(s.flags, {
      ELVIR_ABDICATION_INTENT: true,
      EP10_STAR_ACT04_FAMILY_COMMITTED: true,
      DRAGON_THROAT_PROBE_TRANSFERRED: true,
      GERHARD_DEAD: true,
      NILS_FACTION_INVOLVED: true,
      NILS_EVENT_PENDING_EP11: true,
      STAR_EP10_FINLEY_RESOLUTION: 'JOINT_SUCCESS',
    });
  }
  return last(s);
}

it.each(['STAR', 'CHARIOT'] as const)(
  '%s resumes EP10 saves, charges opening upkeep once, and hands off to ACT02',
  (route) => {
    const old = savedExit(route);
    const saved = restoreSave(old, story).state;
    const cost = openingCost(story.plan!, 'EP11', 65)!;
    expect(completionTarget(story, saved)).toBe(opening(route));
    const entered = continueChapter(story, saved);
    expect(entered.currentSceneId).toBe(opening(route));
    expect(entered.flags).toEqual(saved.flags);
    expect(entered.clear).toEqual(saved.clear);
    expect(entered.campaign!.politicalPoints).toBe(260 - cost);
    expect(entered.campaign!.upkeep.filter((r) => r.chapter === 'EP11')).toEqual([
      { chapter: 'EP11', cost, unrest: 65 },
    ]);
    expect(enterPlayerChapter(story, entered, 'EP11')).toEqual(entered);

    const exhausted = structuredClone(saved);
    exhausted.campaign!.politicalPoints = cost;
    expect(continueChapter(story, exhausted).currentSceneId).toBe(
      story.manifest.resourceExhaustionEnding!.scene
    );
    const art = new Set<string>();
    const sceneNumbers = new Set<number>();
    for (const a of ['A', 'B', 'C'])
      for (const b of ['A', 'B', 'C']) {
        let s = entered;
        const choices: string[] = [];
        const visited = new Set<string>();
        let ended = false;
        while (!visited.has(s.currentSceneId)) {
          const scene = story.scenes[s.currentSceneId];
          expect(scene.chapter).toBe('EP11');
          expect(sceneScripture(scene)).toBeDefined();
          sceneNumbers.add(scene.sceneNumber!);
          visited.add(scene.id);
          for (const [currentSegmentIndex] of visibleSegments(story, s).entries()) {
            const cg = currentCg(story, { ...s, currentSegmentIndex });
            if (cg) art.add(cg);
          }
          s = last(s);
          if (scene.kind === 'end') {
            expect(visibleSegments(story, s).at(-1)?.visual).toBe('BLACK');
            expect(scene.completion).toMatchObject({ scope: 'ACT', nextChapterId: 'EP11' });
            expect(completionTarget(story, s)).toBe('EP11_' + route + '_ACT02_SC01');
            s = markRead(story, s);
            ended = true;
            break;
          }
          if (scene.kind === 'choice') {
            expect(scene.choices.map((c) => c.effects)).toEqual([[], [], []]);
            expect(scene.pov).toBe('OLIVIA');
            const pick = choices.length === 0 ? a : b;
            choices.push(pick);
            s = choose(story, s, pick);
          } else {
            s = advance(story, s);
          }
          expect(restoreSave(s, story).state).toEqual(s);
        }
        expect(ended).toBe(true);
        expect(choices).toEqual(route === 'STAR' ? [] : [a, b]);
        expect(s.flags).toEqual(entered.flags);
        expect(s.clear).toEqual(entered.clear);
        expect(s.campaign).toEqual(entered.campaign);
        expect(s.readChapters).not.toContain('EP11');
        expect(s.endingSnapshotV46).toBeUndefined();
      }
    expect(sceneNumbers.size).toBe(route === 'STAR' ? 4 : 8);
    expect(art.size).toBe(route === 'STAR' ? 10 : 24);
  }
);

it('keeps EP11 previews separate by worldline and gates the normal directory', () => {
  for (const [worldline, route] of [
    ['SACRED', 'STAR'],
    ['WORLD', 'CHARIOT'],
  ] as const) {
    const preview = initialReadingState(story, worldline);
    expect(navigableScenes(story, preview, true, worldline)).toContain(opening(route));
    const opened = openDirectorySection(story, preview, opening(route), true, worldline);
    expect(opened.tarotRoute).toBe(route);
    expect(opened.campaign!.politicalPoints).toBe(preview.campaign!.politicalPoints);
    expect(opened.campaign!.upkeep).toEqual([]);
    const other = opening(route === 'STAR' ? 'CHARIOT' : 'STAR');
    expect(navigableScenes(story, opened, true, worldline)).not.toContain(other);
    expect(navigableScenes(story, preview)).not.toContain(opening(route));
    const tower = { ...last(savedExit(route)), tarotRoute: 'TOWER' as const };
    expect(completionTarget(story, tower)).toBeUndefined();
    expect(navigableScenes(story, tower)).not.toContain(opening(route));
  }
});
