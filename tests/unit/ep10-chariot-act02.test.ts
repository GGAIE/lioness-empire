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
  visibleChoices,
  visibleSegments,
  evaluate,
} from '../../packages/narrative-core/engine';
import {
  chapterDirectory,
  initialReadingState,
  navigableScenes,
  openDirectorySection,
  sceneScripture,
  continueCommittedChoice,
} from '../../packages/narrative-core/directory';
import { readerNames } from '../../packages/narrative-core/reader-text';
import choicesContract from '../../content/sources/ep10/act02/chariot/choices.json';
import type { GameState } from '../../packages/narrative-core/schema';

let story: Awaited<ReturnType<typeof loadReaderContent>>;
const prefix = 'EP10_CHARIOT_ACT02_';
const entry = prefix + 'SC01';
const prior = 'EP10_CHARIOT_ACT01_SC06_COMMON';
const paid = [prefix + 'SC05', prefix + 'SC05_M02_01_COMMON', prefix + 'SC05_M02_02_COMMON'];
const pickKeys = ['01', '02', '03'].map((s) => 'EP10_CHARIOT_M02_' + s + '_PICK');
const magic = 'EP10_CHARIOT_MAGIC_SUPPORT';
const hebe = 'EP10_CHARIOT_HEBE_FAMILY_INTERVENTION';
const letters = ['A', 'B', 'C'] as const;
const costs = [
  [5, 8, 10],
  [5, 8, 10],
  [5, 10, 15],
];
beforeAll(async () => {
  story = await loadReaderContent();
});

function endOf(s: GameState) {
  return { ...s, currentSegmentIndex: visibleSegments(story, s).length - 1 };
}
function close(points = 60) {
  const s = initialState({ ...story, manifest: { ...story.manifest, start: prior } });
  s.politicalRoute = s.campaign!.politicalRoute = 'WORLD';
  s.tarotRoute = s.campaign!.tarotRoute = 'CHARIOT';
  s.campaign!.chapter = 'EP10';
  s.campaign!.act = 1;
  s.campaign!.politicalPoints = points;
  s.campaign!.unrest = 75;
  s.campaign!.upkeep = [{ chapter: 'EP10', cost: 10, unrest: 75 }];
  return endOf(s);
}
function start(points = 60) {
  return continueChapter(story, close(points));
}
it('migrates ACT01 completion and continues without a repeated chapter fee or changed prior history', () => {
  const old = close();
  old.contentVersion = '0.33.0-ep10-tower-act01.reader-v1';
  for (const k of [...pickKeys, magic, hebe]) delete old.flags[k];
  const s = restoreSave(old, story).state;
  expect(completionTarget(story, s)).toBe(entry);
  const n = continueChapter(story, s);
  expect(n.currentSceneId).toBe(entry);
  expect(n.campaign).toEqual({ ...s.campaign, act: 2 });
  expect(n.clear).toEqual(s.clear);
  expect(n.flags).toEqual(s.flags);
  expect(pickKeys.map((k) => n.flags[k])).toEqual(['UNSET', 'UNSET', 'UNSET']);
  expect(n.flags[magic]).toBe(false);
  expect(n.flags[hebe]).toBe(false);
});
it('plays all 27 political combinations, all flavor answers, and authored outcome differences', () => {
  for (const a of letters)
    for (const b of letters)
      for (const c of letters) {
        const answers = [a, b, c];
        let s = start();
        const base = structuredClone(s);
        const images = new Set<string>(),
          sections = new Set<number>();
        let menus = 0,
          invoices = 0,
          balance = 60;
        for (let steps = 0; steps < 40; steps++) {
          const scene = story.scenes[s.currentSceneId];
          expect(scene.id.startsWith(prefix)).toBe(true);
          expect(evaluate(s, scene.availableWhen!)).toBe(true);
          expect(sceneScripture(scene)).toBeDefined();
          sections.add(scene.sceneNumber!);
          expect(s.clear).toEqual(base.clear);
          expect(s.tarotRoute).toBe('CHARIOT');
          expect(s.campaign!.unrest).toBe(75);
          expect(s.campaign!.upkeep).toEqual(base.campaign!.upkeep);
          expect(s.campaign!.politicalPoints).toBe(balance);
          const rows = visibleSegments(story, s);
          rows.forEach((row, index) => {
            const cg = currentCg(story, { ...s, currentSegmentIndex: index });
            if (cg) images.add(cg);
          });
          s = endOf(s);
          if (scene.id === prefix + 'SC06') {
            expect(s.flags[magic]).toBe(false);
            expect(s.flags[hebe]).toBe(false);
            const results = choicesContract.filter((q) => q.kind === 'political');
            expect(rows.filter((r) => r.when).map((r) => r.text)).toEqual(
              results.flatMap((q, i) =>
                q.options
                  .find((o) => o.id === answers[i])!
                  .result_lines.map((line) => readerNames(line.slice(line.indexOf('：') + 1)))
              )
            );
            expect(markRead(story, s).flags[magic]).toBe(true);
            expect(markRead(story, s).flags[hebe]).toBe(a === 'A');
          }
          if (scene.kind === 'end') {
            expect(s.flags[magic]).toBe(true);
            expect(s.flags[hebe]).toBe(a === 'A');
            expect(rows.at(-1)).toMatchObject({ text: ' ', visual: 'BLACK' });
            expect(completionTarget(story, s)).toBe('EP10_CHARIOT_ACT03_SC01');
            expect(scene.completion?.scope).toBe('ACT');
            break;
          }
          if (scene.kind === 'choice') {
            const letter = answers[menus < 4 ? menus % 3 : invoices];
            const options = visibleChoices(story, s);
            expect(options).toHaveLength(3);
            const next = choose(story, s, letter);
            if (scene.choiceMode === 'DIALOGUE_FLAVOR') {
              expect(options.every((o) => o.effects.length === 0)).toBe(true);
              expect(next.flags).toEqual(s.flags);
              expect(next.campaign).toEqual(s.campaign);
            } else {
              const answer = answers[invoices];
              expect(letter).toBe(answer);
              balance -= costs[invoices][letters.indexOf(answer)];
              expect(next.campaign!.politicalPoints).toBe(balance);
              expect(next.flags).toEqual(s.flags);
              expect(next.decisionLog).toContain(scene.id + ':' + answer);
              const restored = restoreSave(next, story).state;
              expect(restored).toEqual(next);
              const replay = endOf({ ...restored, currentSceneId: scene.id });
              expect(() => choose(story, replay, answer)).toThrow(/already committed/);
              expect(continueCommittedChoice(story, replay).campaign!.politicalPoints).toBe(
                balance
              );
              invoices++;
            }
            menus++;
            s = next;
          } else s = advance(story, s);
        }
        expect(menus).toBe(7);
        expect(invoices).toBe(3);
        expect(story.scenes[s.currentSceneId].kind).toBe('end');
        expect(s.flags).toEqual({
          ...base.flags,
          [pickKeys[0]]: a,
          [pickKeys[1]]: b,
          [pickKeys[2]]: c,
          [magic]: true,
          [hebe]: a === 'A',
        });
        expect(balance).toBe(
          60 - answers.reduce((sum, answer, i) => sum + costs[i][letters.indexOf(answer)], 0)
        );
        expect(sections.size).toBe(7);
        expect([...images]).toEqual(
          story.assets.filter((a) => a.id.startsWith(prefix)).map((a) => a.id)
        );
      }
}, 30000);
it('settles one debit at a time and stops before any reply, including equal balance and insufficient funds', () => {
  for (const [i, id] of paid.entries())
    for (const [j, letter] of letters.entries())
      for (const offset of [-1, 0, 1]) {
        const s = start(costs[i][j] + offset);
        s.currentSceneId = id;
        for (let q = 0; q < i; q++) s.flags[pickKeys[q]] = 'A';
        const ready = endOf(s);
        expect(evaluate(ready, story.scenes[id].availableWhen!)).toBe(true);
        const n = choose(story, ready, letter);
        expect(n.flags[magic]).toBe(false);
        expect(n.flags[hebe]).toBe(false);
        expect(n.flags[pickKeys[i]]).toBe('UNSET');
        expect(n.campaign!.unrest).toBe(75);
        expect(n.campaign!.politicalPoints).toBe(Math.max(0, offset));
        if (offset <= 0) {
          expect(n.currentSceneId).toBe(story.manifest.resourceExhaustionEnding!.scene);
          expect(n.campaign!.sealed).toBe(true);
          expect(currentCg(story, n)).toBeUndefined();
          const final = visibleSegments(story, n).at(-1)!;
          expect(final.speaker).toBeUndefined();
          expect(final.text.trim()).toBe('');
          expect(story.scenes[n.currentSceneId].specialEnding).toBe('GAME_OVER');
        } else {
          expect(n.currentSceneId).toBe(prefix + 'SC05_M02_0' + (i + 1) + '_' + letter);
          expect(markRead(story, endOf(n)).flags[pickKeys[i]]).toBe(letter);
        }
      }
});
it('gates subsequent sections on survived picks, preserves an older family intervention and separates gallery routes', () => {
  const free = initialReadingState(story, 'WORLD');
  const chapter = chapterDirectory(story, [], free, 'WORLD').find((ch) => ch.id === 'EP10')!;
  const act = chapter.acts.find((a) => a.id === 'ACT02')!;
  expect(act.title).toBe('Elizabeth');
  expect(act.sections).toHaveLength(7);
  const available = navigableScenes(story, free, true, 'WORLD');
  expect(act.sections.slice(0, 5).every((s) => available.has(s.id))).toBe(true);
  expect(act.sections.slice(5).every((s) => !available.has(s.id))).toBe(true);
  expect(openDirectorySection(story, free, entry, true, 'WORLD').tarotRoute).toBe('CHARIOT');
  for (const route of ['SACRED', 'TOWER'] as const)
    expect(navigableScenes(story, initialReadingState(story, route), true, route).has(entry)).toBe(
      false
    );
  const older = start();
  older.currentSceneId = prefix + 'SC06';
  pickKeys.forEach((k) => (older.flags[k] = 'B'));
  older.flags[hebe] = true;
  expect(markRead(story, endOf(older)).flags[hebe]).toBe(true);
  expect(
    galleryEntries(story).filter((e) =>
      e.locations.some((l) => l.chapter === 'EP10' && l.act === 'ACT02' && l.route === 'WORLD')
    )
  ).toHaveLength(21);
});
