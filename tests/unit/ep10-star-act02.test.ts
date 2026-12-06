import { beforeAll, expect, it } from 'vitest';
import { loadReaderContent } from '../../scripts/load-content';
import { restoreSave } from '../../apps/web-vn/src/storage/saves';
import { galleryEntries } from '../../apps/web-vn/src/engine/gallery';
import {
  advance,
  applyEffects,
  choose,
  choiceUnavailableReason,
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
import type { GameState } from '../../packages/narrative-core/schema';
import rules from '../../content/sources/ep10/act02/star/character_clear_check.json';
import data from '../../content/sources/ep10/act02/star/act02_content.json';

let story: Awaited<ReturnType<typeof loadReaderContent>>;
const prefix = 'EP10_STAR_ACT02_',
  prior = 'EP10_STAR_ACT01_SC07',
  entry = prefix + 'SC01';
const seal = 'FINLEY_SECRETARY_SEAL',
  contact = 'EP09_S4_NILS_INTERMEDIARY',
  rescue = 'EP_INTERLUDE_EAST_ALARM_EAST_RESCUE';
const letters = ['A', 'B', 'C'] as const,
  deltas = [
    [-10, -5],
    [-3, 0],
    [5, 10],
  ];
const keys = ['A', 'F', 'T', 'S'] as const,
  clearKeys = ['alinda', 'finley', 'tamara', 'shalia'] as const;
const caps = [7, 10, 6, 6];
beforeAll(async () => {
  story = await loadReaderContent();
});
function endOf(s: GameState) {
  return { ...s, currentSegmentIndex: visibleSegments(story, s).length - 1 };
}
function close(points = 60, unrest = 75) {
  const s = initialState({ ...story, manifest: { ...story.manifest, start: prior } });
  s.politicalRoute = s.campaign!.politicalRoute = 'SACRED';
  s.flags[rescue] = 'DISPATCHED';
  s.decisionLog = Object.values(story.scenes)
    .filter((scene) => scene.id.startsWith('EP10_STAR_ACT01_') && scene.kind === 'choice')
    .map((scene) => scene.id + ':A');
  s.campaign!.chapter = 'EP10';
  s.campaign!.act = 1;
  s.campaign!.politicalPoints = points;
  s.campaign!.unrest = unrest;
  s.campaign!.upkeep = [{ chapter: 'EP10', cost: 10, unrest: 75 }];
  return endOf(s);
}
function start(points = 60, unrest = 75) {
  return continueChapter(story, close(points, unrest));
}
function textOf(lines: string | string[]) {
  return (typeof lines === 'string' ? lines.split('\n') : lines).map((l) =>
    readerNames('「' + l.split('｜')[1] + '」')
  );
}
function sourceCondition(cond: string) {
  const n = data.scenes[5].nodes.find(
    (n) => n.type === 'conditional_lines' && n.condition === cond
  );
  if (!n || !('lines' in n) || !n.lines) throw Error('Missing contract condition ' + cond);
  return textOf(n.lines);
}
function conditionalText(s: GameState, scene: string) {
  return visibleSegments(story, { ...s, currentSceneId: scene })
    .filter((p) => p.when)
    .map((p) => p.text);
}
function tier(i: number, v: number) {
  if (!Number.isInteger(v) || v < 0 || v > caps[i]) return 'UNKNOWN';
  return v === 0 ? 'ZERO' : v <= 2 ? 'WEAK' : v < (i === 1 ? 6 : 5) ? 'STABLE' : 'CORE';
}
it('commits STAR at the act handoff, preserves history and pays no second chapter fee', () => {
  const old = close();
  old.contentVersion = '0.34.0-ep10-chariot-act02.reader-v1';
  const s = restoreSave(old, story).state;
  expect(completionTarget(story, s)).toBe(entry);
  const base = markRead(story, s);
  const n = continueChapter(story, s);
  expect(n).toMatchObject({ currentSceneId: entry, politicalRoute: 'SACRED', tarotRoute: 'STAR' });
  expect(n.campaign).toEqual({ ...s.campaign, act: 2, tarotRoute: 'STAR' });
  expect(n.flags).toEqual(base.flags);
  expect(n.clear).toEqual(s.clear);
  expect(restoreSave(n, story).state).toEqual(n);
  expect(openDirectorySection(story, base, entry)).toEqual(n);
  const replay = continueChapter(story, {
    ...n,
    currentSceneId: prior,
    currentSegmentIndex: s.currentSegmentIndex,
  });
  expect(replay.campaign).toEqual(n.campaign);
});
it('executes all 27 political combinations and all answers with the correct 28/28/27 CG paths', () => {
  const assetIds = story.assets.filter((a) => a.id.startsWith(prefix)).map((a) => a.id);
  for (const a of letters)
    for (const b of letters)
      for (const c of letters) {
        const responses = [a, b, c],
          intermediary = ['SHALIA', 'TAMARA', 'UNSET'][letters.indexOf(b)];
        let s = start(),
          balance = 60,
          unrest = 75,
          paid = 0,
          flavor = 0;
        s.flags[contact] = intermediary;
        s.flags[seal] = a === 'A';
        s.clear = { alinda: 0, finley: 6, tamara: 3, shalia: 5 };
        const base = structuredClone(s),
          images = new Set<string>(),
          sections = new Set<number>();
        for (let steps = 0; steps < 40; steps++) {
          const scene = story.scenes[s.currentSceneId];
          expect(scene.id.startsWith(prefix)).toBe(true);
          expect(evaluate(s, scene.availableWhen!)).toBe(true);
          expect(sceneScripture(scene)).toBeDefined();
          sections.add(scene.sceneNumber!);
          expect(s.clear).toEqual(base.clear);
          expect(s.flags).toEqual(base.flags);
          expect(s.tarotRoute).toBe('STAR');
          expect(s.campaign!.upkeep).toEqual(base.campaign!.upkeep);
          expect(s.campaign!.politicalPoints).toBe(balance);
          expect(s.campaign!.unrest).toBe(unrest);
          visibleSegments(story, s).forEach((_, i) => {
            const cg = currentCg(story, { ...s, currentSegmentIndex: i });
            if (cg) images.add(cg);
          });
          s = endOf(s);
          if (scene.kind === 'end') {
            expect(completionTarget(story, s)).toBe('EP10_STAR_ACT03_SC01');
            expect(scene.completion?.scope).toBe('ACT');
            expect(markRead(story, s).flags).toEqual(base.flags);
            break;
          }
          if (scene.kind === 'choice') {
            expect(visibleChoices(story, s)).toHaveLength(3);
            const cosmetic = scene.choiceMode === 'DIALOGUE_FLAVOR',
              answer = responses[cosmetic ? flavor++ : paid];
            const n = choose(story, s, answer);
            if (cosmetic) expect(n.campaign).toEqual(s.campaign);
            else {
              const [p, u] = deltas[letters.indexOf(answer)];
              balance += p;
              unrest = Math.max(0, Math.min(100, unrest + u));
              paid++;
              expect(n.campaign!.politicalPoints).toBe(balance);
              expect(n.campaign!.unrest).toBe(unrest);
              expect(restoreSave(n, story).state).toEqual(n);
              const replay = endOf({ ...n, currentSceneId: scene.id });
              expect(() => choose(story, replay, answer)).toThrow(/already committed/);
              expect(continueCommittedChoice(story, replay).campaign).toEqual(n.campaign);
            }
            s = n;
          } else s = advance(story, s);
        }
        expect(story.scenes[s.currentSceneId].kind).toBe('end');
        expect(paid).toBe(3);
        expect(flavor).toBe(3);
        expect(sections.size).toBe(6);
        expect([...images]).toEqual(
          assetIds.filter(
            (id) =>
              (id !== prefix + 'SC06_CG03' || intermediary === 'SHALIA') &&
              (id !== prefix + 'SC06_CG04' || intermediary === 'TAMARA')
          )
        );
      }
}, 30000);
it('plays every authored CLEAR boundary, unknown and mutually exclusive warning tier, without awarding or deciding endings', () => {
  const lines = sourceCondition;
  const summary = rules.summary,
    s = start();
  // Each legal value, invalid values and a missing field select exactly one local tier.
  for (let i = 0; i < 4; i++) {
    for (const v of [
      -1,
      ...Array.from({ length: caps[i] + 1 }, (_, j) => j),
      caps[i] + 1,
      1.5,
      NaN,
    ]) {
      s.clear[clearKeys[i]] = v;
      const expected = textOf(rules.variants[keys[i]][tier(i, v)]);
      const scene = i === 0 ? 'SC04' : i === 1 ? 'SC06' : 'SC02';
      const local = conditionalText(s, prefix + scene);
      expect(expected.every((l) => local.includes(l))).toBe(true);
    }
    s.clear[clearKeys[i]] = 1;
  }
  // Five equivalence classes per character × three seal states; exact tier
  // boundaries were separately checked above. Assert exact advisory line order.
  const representatives = [0, 1, 3, 6, -1];
  for (const a of representatives)
    for (const f of representatives)
      for (const t of representatives)
        for (const h of representatives)
          for (const authorization of [true, false, undefined]) {
            s.clear = { alinda: a, finley: f, tamara: t, shalia: h };
            if (authorization === undefined) delete s.flags[seal];
            else s.flags[seal] = authorization;
            s.flags[contact] = 'UNSET';
            const values = [a, f, t, h],
              tiers = values.map((v, i) => tier(i, v));
            const expected = [
              ...lines('INTERMEDIARY_UNKNOWN'),
              ...textOf(rules.variants.F[tiers[1]]),
              ...lines(
                authorization === undefined
                  ? 'SEAL_UNKNOWN'
                  : authorization
                    ? 'SEAL_TRUE'
                    : 'SEAL_FALSE'
              ),
            ];
            for (const [i, k] of keys.entries()) {
              if (tiers[i] === 'ZERO') expected.push(...textOf(summary.per_zero[k]));
              if (tiers[i] === 'WEAK') expected.push(...textOf(summary.per_weak[k]));
            }
            const zero = tiers.filter((t) => t === 'ZERO').length,
              weak = tiers.filter((t) => t === 'WEAK').length;
            const allKnown = !tiers.includes('UNKNOWN');
            const result = !allKnown
              ? 'UNKNOWN'
              : zero >= 2
                ? 'MULTI_ZERO'
                : zero === 1
                  ? 'SINGLE_ZERO'
                  : weak === 4
                    ? 'ALL_WEAK'
                    : weak
                      ? 'SOME_WEAK'
                      : 'STABLE';
            expected.push(...textOf(summary.aggregate[result]));
            if (allKnown && zero === 1 && tiers[1] === 'CORE' && authorization !== undefined)
              expected.push(
                ...textOf(authorization ? summary.reverse_hint : summary.seal_missing_hint)
              );
            expect(conditionalText(s, prefix + 'SC06')).toEqual(expected);
          }
}, 30000);
it('never infers an omitted seal or Vellmont outcome, and preserves the legacy game flag independently', () => {
  const old = close();
  delete old.flags[seal];
  const restored = restoreSave(old, story).state;
  expect(restored.flags[seal]).toBe(false);
  expect(restored.unverifiedHistoryFlags).toContain(seal);
  const s = continueChapter(story, restored);
  s.clear = { alinda: 0, finley: 6, tamara: 4, shalia: 4 };
  s.flags.EP09_S5_VELLMONT_SOUGHT_KAZIMIR = true;
  expect(conditionalText(s, prefix + 'SC06')).toContain(sourceCondition('SEAL_UNKNOWN')[0]);
  expect(conditionalText(s, prefix + 'SC06')).not.toContain(
    textOf(rules.summary.seal_missing_hint)[0]
  );
  expect(conditionalText(s, prefix + 'SC06')).not.toContain(textOf(rules.summary.reverse_hint)[0]);
  expect(
    story.scenes[prefix + 'SC04'].segments.some((p) => p.text.includes('這部分先留在原卷宗'))
  ).toBe(true);
  const authorized = applyEffects(s, [{ type: 'flag', key: seal, value: true }]);
  expect(authorized.unverifiedHistoryFlags).toBeUndefined();
  expect(conditionalText(authorized, prefix + 'SC06')).toContain(
    textOf(rules.summary.reverse_hint)[0]
  );
  expect(
    restoreSave({ ...s, currentSceneId: prefix + 'SC06' }, story).state.unverifiedHistoryFlags
  ).toContain(seal);
  const missing = structuredClone(s);
  delete (missing.clear as Partial<GameState['clear']>).alinda;
  expect(() => restoreSave(missing, story)).toThrow(); // invalid saves are never silently coerced to zero.
});
it('honors ordinary affordability, exact-zero ending and unrest bounds at every political menu', () => {
  for (const sceneId of ['SC02', 'SC03', 'SC04'])
    for (const [index, answer] of letters.entries()) {
      const [p, u] = deltas[index],
        s = start(p < 0 ? -p : 1, u < 0 ? 1 : 99);
      s.currentSceneId = prefix + sceneId;
      const ready = endOf(s),
        choice = visibleChoices(story, ready)[index];
      if (p < 0) {
        const low = { ...ready, campaign: { ...ready.campaign!, politicalPoints: -p - 1 } };
        expect(choiceUnavailableReason(low, choice)).toContain('政治點數不足');
        expect(() => choose(story, low, answer)).toThrow(/點數不足/);
      }
      const n = choose(story, ready, answer);
      expect(n.campaign!.unrest).toBe(Math.max(0, Math.min(100, ready.campaign!.unrest! + u)));
      expect(n.campaign!.politicalPoints).toBe(ready.campaign!.politicalPoints! + p);
      expect(n.flags[seal]).toBe(ready.flags[seal]);
      if (p < 0) expect(n.currentSceneId).toBe(story.manifest.resourceExhaustionEnding!.scene);
      else expect(n.currentSceneId).toBe(prefix + sceneId + '_' + answer);
    }
});
it('opens six Sacred sections from independent free reading and adds all 29 CGs without merging routes', () => {
  const free = initialReadingState(story, 'SACRED');
  const act = chapterDirectory(story, [], free, 'SACRED')
    .find((c) => c.id === 'EP10')!
    .acts.find((a) => a.id === 'ACT02')!;
  expect(act.title).toBe('The Great Gatsby');
  expect(act.sections).toHaveLength(6);
  expect(
    act.sections.every((section) => navigableScenes(story, free, true, 'SACRED').has(section.id))
  ).toBe(true);
  const open = openDirectorySection(story, free, prefix + 'SC06', true, 'SACRED');
  expect(open.tarotRoute).toBe('STAR');
  expect(open.campaign!.upkeep).toEqual([]);
  expect(open.flags).toEqual(free.flags);
  for (const route of ['WORLD', 'TOWER'] as const)
    expect(navigableScenes(story, initialReadingState(story, route), true, route).has(entry)).toBe(
      false
    );
  expect(
    galleryEntries(story).filter((e) =>
      e.locations.some((l) => l.chapter === 'EP10' && l.act === 'ACT02' && l.route === 'SACRED')
    )
  ).toHaveLength(29);
});
