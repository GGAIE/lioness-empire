import { beforeAll, expect, it } from 'vitest';
import { restoreSave } from '../../apps/web-vn/src/storage/saves';
import { chapterDirectory, navigableScenes, sceneScripture } from '../../packages/narrative-core/directory';
import {
  advance,
  completionTarget,
  continueChapter,
  currentCg,
  initialState,
  markRead,
  visibleSegments,
} from '../../packages/narrative-core/engine';
import type { GameState } from '../../packages/narrative-core/schema';
import { loadReaderContent } from '../../scripts/load-content';

let story: Awaited<ReturnType<typeof loadReaderContent>>;
beforeAll(async () => { story = await loadReaderContent(); });

const variants = [
  { branch: 'A', exit: 'EP10_TOWER_ACT05_B_SC03_B1_COMMON', dest: 'OTTERDAM', receipt: 'OTTERDAM_COUNCIL_GATHERING_READY' },
  { branch: 'B', exit: 'EP10_TOWER_ACT05_A_SC03_A1_COMMON', dest: 'KABAGANGDE', receipt: 'ROYAL_CONTACT_RESTORED' },
  { branch: 'C', exit: 'EP10_TOWER_ACT05_A_SC03_A1_COMMON', dest: 'KALADIN_DROG', receipt: 'KALADIN_RUMOR_OF_FRAGMENTATION' },
  { branch: 'D', exit: 'EP10_TOWER_ACT02_C_SC03', dest: 'FEIERSTONE', receipt: 'ELIA_SAFEHOUSE_ESTABLISHED' },
] as const;
const prefix = (branch: string) => 'EP11_TOWER_' + branch + '_ACT01_SC';

function endOf(state: GameState) {
  return { ...state, currentSegmentIndex: visibleSegments(story, state).length - 1 };
}

it('uses existing arrival records to play all four Tower openings and 34 illustrations', () => {
  const art = new Set<string>();
  for (const origin of ['SACRED', 'WORLD'] as const)
    for (const { branch, exit, dest, receipt } of variants) {
      const state = initialState(story);
      state.currentSceneId = exit;
      state.tarotRoute = state.campaign!.tarotRoute = 'TOWER';
      state.politicalRoute = state.campaign!.politicalRoute = origin;
      state.flags.EP_INTERLUDE_EAST_ALARM_EAST_RESCUE = 'HELD';
      if (origin === 'WORLD') state.clear.shalia = 0;
      Object.assign(state.campaign!, {
        chapter: 'EP10', act: branch === 'D' ? 2 : 5, politicalPoints: 150, unrest: 80,
      });
      state.flags.TOWER_DELAY_SECURED = branch !== 'D';
      if (branch === 'D') {
        state.clear.finley = state.clear.shalia = 0;
        state.flags.EP10_TOWER_ACT02_BRANCH = 'C';
        state.flags.OLIVIA_CAPTURED = true;
      } else {
        Object.assign(state.flags, {
          EP10_TOWER_ACT04_BRANCH: branch === 'A' ? 'B' : 'A',
          EP10_TOWER_ACT04_ESCAPE_METHOD: branch === 'A' ? 'TELEPORT' : 'AIRSHIP',
          EP10_TOWER_ACT04_OTTEDAN_ARRIVED: branch === 'A',
          EP10_TOWER_ACT04_OTTEDAN_RECEIVER: branch === 'A'
            ? origin === 'SACRED' ? 'ALYSSIA' : 'ELLA'
            : 'UNSET',
          EP10_TOWER_ACT04_AIRSHIP_STATUS: branch === 'A' ? 'BLOCKED' : 'DEPARTED',
          EP10_TOWER_ACT04_ESCAPE_DEST: branch === 'B' ? 'KABAGANDE' : branch === 'C' ? dest : 'OTTEDAN',
        });
      }
      const restored = restoreSave(endOf(state), story).state;
      let current = continueChapter(story, restored);
      const id = prefix(branch);
      const settled = current.campaign;
      expect(current.currentSceneId).toBe(id + '01');
      expect(current.flags.TOWER_SUBROUTE).toBe(dest);
      expect(current.campaign!.politicalPoints).toBe(110);
      expect(current.campaign!.upkeep).toEqual([{ chapter: 'EP11', cost: 40, unrest: 80 }]);
      const available = navigableScenes(story, current);
      const act = chapterDirectory(story, [], current).find((c) => c.id === 'EP11')!.acts[0];
      expect(act.sections.map((s) => s.id)).toEqual([1, 2, 3, 4].map((n) => id + '0' + n));
      expect(available.has(id + '04')).toBe(true);
      for (const other of variants.filter((v) => v.branch !== branch))
        expect(available.has(prefix(other.branch) + '01')).toBe(false);

      for (let n = 1; n <= 4; n++) {
        expect(current.currentSceneId).toBe(id + '0' + n);
        expect(restoreSave(current, story).state).toEqual(current);
        const scene = story.scenes[current.currentSceneId];
        expect(scene.choices).toEqual([]);
        expect(sceneScripture(scene)).toBeDefined();
        const lines = visibleSegments(story, current);
        for (const [currentSegmentIndex] of lines.entries()) {
          const cg = currentCg(story, { ...current, currentSegmentIndex });
          if (cg) art.add(cg);
        }
        if (branch === 'A' && n === 1) {
          const speakers = lines.map((line) => line.speaker);
          expect(speakers).toContain(origin === 'SACRED' ? 'ALYSSIA' : 'ELLA');
          expect(speakers).not.toContain(origin === 'SACRED' ? 'ELLA' : 'ALYSSIA');
          expect(currentCg(story, current)).toBe(id + '01_CG01_' + origin);
        }
        current = n === 4 ? markRead(story, endOf(current)) : advance(story, endOf(current));
      }
      expect(current.flags['EP11_TOWER_' + receipt]).toBe(true);
      expect(current.campaign).toEqual(settled);
      expect(current.clear).toEqual(state.clear);
      expect(current.endingSnapshotV46).toBeUndefined();
      expect(current.readChapters).not.toContain('EP11');
      expect(completionTarget(story, current)).toBe('EP11_TOWER_' + branch + '_ACT02_SC01');
    }
  expect(art.size).toBe(34);
});
