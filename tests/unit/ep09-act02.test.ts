import { beforeAll, expect, it } from 'vitest';
import { loadReaderContent } from '../../scripts/load-content';
import { restoreSave } from '../../apps/web-vn/src/storage/saves';
import {
  chapterDirectory,
  sceneScripture,
} from '../../packages/narrative-core/directory';
import {
  advance,
  choose,
  continueChapter,
  currentCg,
  initialState,
  markRead,
  visibleSegments,
} from '../../packages/narrative-core/engine';

let story: Awaited<ReturnType<typeof loadReaderContent>>;
beforeAll(async () => {
  story = await loadReaderContent();
});

for (const route of ['SACRED', 'WORLD'] as const) {
  it(`continues a legacy ${route} save into the new scenes with neutral dialogue choices`, () => {
    const short = route[0];
    const ending = Object.values(story.scenes).find(
      (scene) =>
        scene.act === 'ACT01' && scene.completion?.nextSceneId === `EP09_ACT02_SC01_${short}`
    )!;
    for (const option of ['A', 'B', 'C']) {
      let state = initialState({ ...story, manifest: { ...story.manifest, start: ending.id } });
      state.politicalRoute = route;
      state.campaign!.politicalRoute = route;
      state.campaign!.politicalPoints = 73;
      state.campaign!.unrest = 31;
      state.contentVersion = '0.25.0-ep09-act01.reader-v1';
      state.flags.EP09_S_ACT01_PACT_CHOICE = route === 'SACRED' ? 'A' : 'UNSET';
      state.flags.EP09_W_ACT01_M01_CHOICE = route === 'WORLD' ? 'D' : 'UNSET';
      state.flags.EP09_S_RIFT_CHURCH_PRECOMMIT = route === 'SACRED';
      state.flags.EP09_W_VALKEN_FUNDING_SOURCE = route === 'WORLD' ? 'HEBE_BRIDGE' : 'UNSET';
      state.flags.EP09_W_HEBE_FAVOR_OWED = route === 'WORLD';
      for (const flag of Object.keys(state.flags))
        if (flag.includes('ACT02') || flag.startsWith('EP09_W_SELICA')) delete state.flags[flag];
      state = markRead(story, { ...state, currentSegmentIndex: ending.segments.length - 1 });
      state = continueChapter(story, restoreSave(state, story).state);
      expect(state.currentSceneId).toBe(`EP09_ACT02_SC01_${short}`);
      const startingResources = state.campaign;
      const visited = new Set<string>();
      const sections = new Set<number>();
      const cgs = new Set<string>();
      let choices = 0;
      while (!visited.has(state.currentSceneId)) {
        visited.add(state.currentSceneId);
        const scene = story.scenes[state.currentSceneId];
        expect(scene.id).toMatch(new RegExp(`^EP09_ACT02_SC\\d{2}_${short}(?:_|$)`));
        expect(sceneScripture(scene)?.reference).toBeTruthy();
        sections.add(scene.sceneNumber!);
        const segments = visibleSegments(story, state);
        segments.forEach((line, index) => {
          const cg = currentCg(story, { ...state, currentSegmentIndex: index });
          if (cg) cgs.add(cg);
          expect(line.text).not.toMatch(/CG-0202|鏡頭|畫面切|選項收束|演出｜/);
          if (line.kind === 'dialogue' || line.kind === 'thought')
            expect(line.speaker).toBeTruthy();
        });
        state = markRead(story, { ...state, currentSegmentIndex: segments.length - 1 });
        if (scene.kind === 'end') break;
        if (scene.kind === 'choice') {
          expect(scene.choiceMode).toBe('DIALOGUE_FLAVOR');
          expect(scene.choices).toHaveLength(3);
          const after = choose(story, state, option);
          expect(after.flags).toEqual(state.flags);
          state = after;
          choices++;
        } else state = advance(story, state);
      }
      expect(story.scenes[state.currentSceneId].kind).toBe('end');
      expect(state.campaign).toEqual(startingResources);
      expect(state.flags[`EP09_${short}_ACT02_COMPLETE`]).toBe(true);
      expect(state.flags[`EP09_${short}_ROLAND_DEAD`]).toBe(true);
      expect(state.flags[`EP09_${short}_LAND_LEGALLY_TRANSFERRED`]).toBe(false);
      expect(state.flags.EP09_W_HEBE_FAVOR_OWED).toBe(route === 'WORLD');
      expect(state.flags.EP09_SACRED_ACT02_AVIDA_REFERRED_CHURCH).toBe(route === 'SACRED');
      expect(state.flags.EP09_W_SELICA_ASSAULT_REPORTED).toBe(route === 'WORLD');
      expect(sections.size).toBe(route === 'SACRED' ? 6 : 5);
      expect(cgs.size).toBe(route === 'SACRED' ? 30 : 32);
      if (route === 'WORLD')
        expect([...cgs]).toEqual(
          Array.from(
            { length: 32 },
            (_, index) => 'EP09-ACT02-WORLD-CG' + String(index + 1).padStart(2, '0')
          )
        );
      expect(choices).toBe(route === 'SACRED' ? 8 : 5);
      const directoryAct = chapterDirectory(story, [], state).find(
        (chapter) => chapter.id === 'EP09'
      )!.acts[1];
      expect(directoryAct.title).toBe(route === 'SACRED' ? 'Saving Private Ryan' : 'The Thin Red Line');
    }
  });
}
