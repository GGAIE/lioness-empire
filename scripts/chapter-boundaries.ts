import type { Story, Scene, Condition, Effect, GameState } from '../packages/narrative-core/schema';
import {
  initialState,
  evaluate,
  applyEffects,
  chapterEntryAllowed,
  completionTarget,
  visibleSegments,
  markRead,
  continueChapter,
  enterPlayerChapter,
} from '../packages/narrative-core/engine';
import { openingCost } from '../packages/narrative-core/campaign';

// Cover every authored value of historical inputs read across chapter boundaries.
type FlagValue = GameState['flags'][string];
const externalFlagInputs: Readonly<Record<string, Readonly<Record<string, readonly FlagValue[]>>>> =
  {
    EP09: { FINLEY_SECRETARY_SEAL: [false, true] },
    EP10: { EP_INTERLUDE_EAST_ALARM_EAST_RESCUE: ['UNSET', 'DISPATCHED', 'HELD', 'NO_OFFER'] },
  };
function flagInputStates(chapter: string) {
  return Object.entries(externalFlagInputs[chapter] ?? {}).reduce<GameState['flags'][]>(
    (combinations, [key, values]) =>
      combinations.flatMap((flags) => values.map((value) => ({ ...flags, [key]: value }))),
    [{}]
  );
}

const externalClearInputs: Readonly<Partial<Record<string, keyof GameState['clear']>>> = {
  EP_INTERLUDE_EAST_ALARM: 'shalia',
  EP10: 'shalia',
};

const effectsOf = (s: Scene): Effect[] => [
  ...s.choices.flatMap((c) => [
    ...c.effects,
    ...(c.previewEffects ?? []).flatMap((p) => p.effects),
  ]),
  ...(s.settlements ?? []).flatMap((p) => p.effects),
  ...(s.completionEffects?.effects ?? []),
  ...Object.entries(s.completionFlags ?? {}).map(([key, value]) => ({
    type: 'flag' as const,
    key,
    value,
  })),
];

type GuardedEffects = { when: Condition; effects: Effect[] };

function closingGuard(
  { when, effects }: GuardedEffects,
  allEffects: Effect[],
  accepts: (key: string) => boolean = () => true
): (Condition & { path: string }) | undefined {
  if ('all' in when) {
    for (const part of when.all) {
      const guard = closingGuard({ when: part, effects }, allEffects, accepts);
      if (guard) return guard;
    }
    return;
  }
  if (!('path' in when) || when.op !== 'eq' || !when.path.startsWith('flags.')) return;
  const key = when.path.slice(6);
  if (!accepts(key)) return;
  const closing = effects.filter((e) => e.type === 'flag' && e.key === key).at(-1);
  if (
    closing?.type === 'flag' &&
    closing.value !== when.value &&
    !allEffects.some((e) => e.type === 'flag' && e.key === key && e.value === when.value)
  )
    return when;
}

export function settlementDebit(scene: Scene): number {
  const settlements = scene.settlements ?? [];
  const effects = settlements.flatMap((entry) => entry.effects);
  const exclusive = new Map<string, number>();
  let combined = 0;
  for (const entry of settlements) {
    const debit = entry.effects.reduce(
      (sum, effect) => sum + (effect.type === 'points' ? Math.max(0, -effect.delta) : 0),
      0
    );
    if (!debit) continue;
    const guard = closingGuard(entry, effects);
    if (guard) {
      const key = JSON.stringify(guard);
      exclusive.set(key, Math.max(debit, exclusive.get(key) ?? 0));
    } else combined += debit;
  }
  return combined + [...exclusive.values()].reduce((sum, debit) => sum + debit, 0);
}

// Chapters can be checked separately when all decisions depend only on
// their own newly introduced flags, the locked route, and exhaustively seeded
// resources. Incoming historical flags, character progress and route changes
// remain part of the ordinary cross-chapter graph.
export function independentChapters(story: Story): Set<string> {
  const eligible = new Set<string>();
  for (const chapter of story.manifest.chapters) {
    const scenes = Object.values(story.scenes).filter((s) => s.chapter === chapter.id);
    if (
      !scenes.length ||
      chapter.status === 'DEMO_ONLY' ||
      !Object.values(story.scenes).some(
        (s) =>
          s.chapter !== chapter.id &&
          s.completion?.nextChapterId === chapter.id &&
          s.completion.nextSceneId
      )
    )
      continue;
    const local = (id?: string) => !id || story.scenes[id]?.chapter === chapter.id;
    if (
      independentEntryScenes(story, chapter.id).some(
        (s) =>
          s.availableWhen &&
          !(
            'path' in s.availableWhen &&
            s.availableWhen.path === 'politicalRoute' &&
            s.availableWhen.op === 'eq' &&
            ['SACRED', 'WORLD'].includes(String(s.availableWhen.value))
          )
      )
    )
      continue;
    const inputDomains = externalFlagInputs[chapter.id] ?? {};
    const inputs = Object.keys(inputDomains);
    const clearInput = externalClearInputs[chapter.id];
    if (
      (clearInput &&
        scenes.some((s) => effectsOf(s).some((e) => e.type === 'clear' && e.key === clearInput))) ||
      inputs.some(
        (key) =>
          !story.manifest.flags[key] ||
          inputDomains[key].some(
            (value) => typeof value !== typeof story.manifest.flags[key].initial
          ) ||
          scenes.some((scene) => effectsOf(scene).some((e) => e.type === 'flag' && e.key === key))
      )
    )
      continue;
    const ownFlag = (key: string) =>
      key.startsWith(chapter.id + '_') && !!story.manifest.flags[key];
    const ownCondition = (c?: Condition): boolean =>
      !c ||
      ('all' in c
        ? c.all.every(ownCondition)
        : 'any' in c
          ? c.any.every(ownCondition)
          : 'not' in c
            ? ownCondition(c.not)
            : c.path === 'politicalRoute' ||
              (!!clearInput && c.path === `clear.${clearInput}`) ||
              (c.path.startsWith('flags.') &&
                (ownFlag(c.path.slice(6)) || inputs.includes(c.path.slice(6)))));
    const ownWrite = (e: Effect) => e.type === 'flag' && ownFlag(e.key);
    const chapterEffects = scenes.flatMap(effectsOf);
    const onceWrite = (p: GuardedEffects) => {
      if (!ownCondition(p.when)) return false;
      if (p.effects.every(ownWrite)) return true;
      return (
        !!closingGuard(p, chapterEffects, ownFlag) &&
        p.effects.every(
          (e) =>
            e.type === 'points' ||
            e.type === 'unrest' ||
            (e.type === 'clear' && e.delta >= 0) ||
            ownWrite(e)
        )
      );
    };
    if (
      Object.values(story.scenes).some(
        (s) =>
          s.chapter !== chapter.id && effectsOf(s).some((e) => e.type === 'flag' && ownFlag(e.key))
      )
    )
      continue;
    const visited = new Set<string>(),
      active = new Set<string>();
    const acyclic = (id: string): boolean => {
      if (active.has(id)) return false;
      if (visited.has(id)) return true;
      visited.add(id);
      active.add(id);
      const s = story.scenes[id];
      const next = [
        s.next,
        s.conditionalNext?.next,
        s.completion?.nextSceneId,
        ...s.choices.map((c) => c.next),
      ].filter((x): x is string => !!x && local(x));
      if (!next.every(acyclic)) return false;
      active.delete(id);
      return true;
    };
    if (!scenes.every((s) => acyclic(s.id))) continue;
    if (
      Object.values(story.scenes).some(
        (s) =>
          s.chapter !== chapter.id &&
          [s.next, s.conditionalNext?.next, ...s.choices.map((c) => c.next)].some(
            (id) => id && story.scenes[id]?.chapter === chapter.id
          )
      )
    )
      continue;
    if (
      scenes.every(
        (s) =>
          !s.specialEnding &&
          Object.keys(s.completionFlags ?? {}).every(ownFlag) &&
          (!s.completionEffects || onceWrite(s.completionEffects)) &&
          (s.settlements ?? []).every(onceWrite) &&
          ownCondition(s.conditionalNext?.when) &&
          local(s.conditionalNext?.next) &&
          ownCondition(s.imageWhen) &&
          (s.cgWhen ?? []).every((p) => ownCondition(p.when)) &&
          ownCondition(s.availableWhen) &&
          s.segments.every((p) => ownCondition(p.when)) &&
          local(s.next) &&
          (local(s.completion?.nextSceneId) ||
            (s.completion?.scope === 'CHAPTER' &&
              story.scenes[s.completion.nextSceneId!]?.chapter === s.completion.nextChapterId)) &&
          (s.kind !== 'end' ||
            s.completion?.scope === 'ACT' ||
            s.completion?.scope === 'CHAPTER') &&
          s.choices.every(
            (c) =>
              c.effects.every((e) => e.type === 'points' || e.type === 'unrest' || ownWrite(e)) &&
              (c.previewEffects ?? []).every(
                (p) => ownCondition(p.when) && p.effects.every((e) => e.type === 'points')
              ) &&
              ownCondition(c.when) &&
              local(c.next)
          )
      )
    )
      eligible.add(chapter.id);
  }
  // An outgoing chapter boundary is factored only if its destination has the
  // same certificate. Prune backwards so dependencies cannot escape verification.
  let changed = true;
  while (changed) {
    changed = false;
    for (const id of [...eligible]) {
      const unsafe = Object.values(story.scenes).some(
        (s) =>
          s.chapter === id &&
          s.completion?.nextSceneId &&
          s.completion.nextChapterId !== id &&
          !eligible.has(s.completion.nextChapterId)
      );
      if (unsafe) {
        eligible.delete(id);
        changed = true;
      }
    }
  }
  return eligible;
}

export function chapterEntryStates(story: Story, entry: string) {
  const initial = initialState({ ...story, manifest: { ...story.manifest, start: entry } });
  const condition = story.scenes[entry].availableWhen;
  if (!condition || evaluate(initial, condition)) return [initial];

  // Published entry scenes can require a locked worldline. Seed each route
  // admitted by the scene, instead of traversing the story with an unset route.
  const states = (['SACRED', 'WORLD'] as const).flatMap((route) => {
    const state = initialState({ ...story, manifest: { ...story.manifest, start: entry } });
    state.politicalRoute = route;
    if (state.campaign) state.campaign.politicalRoute = route;
    return evaluate(state, condition) ? [state] : [];
  });
  if (!states.length) throw Error('No valid starting state for ' + entry);
  return states;
}

export function independentEntryStates(story: Story, chapter: string) {
  // Certified chapters are acyclic. Follow the most expensive possible path,
  // rather than adding the costs of mutually exclusive scenes. Gains are
  // ignored and all conditional debits/previews are included conservatively.
  const memo = new Map<string, number>();
  const debit = (effects: Effect[]) =>
    effects.reduce((n, e) => n + (e.type === 'points' ? Math.max(0, -e.delta) : 0), 0);
  const bound = (id: string): number => {
    if (memo.has(id)) return memo.get(id)!;
    const s = story.scenes[id];
    if (!s || s.chapter !== chapter) return 0;
    const own =
      debit(s.completionEffects?.effects ?? []) +
      settlementDebit(s) +
      Math.max(
        0,
        ...s.choices.map(
          (c) => debit(c.effects) + debit((c.previewEffects ?? []).flatMap((p) => p.effects))
        )
      );
    const next = [
      s.next,
      s.conditionalNext?.next,
      s.completion?.nextSceneId,
      ...s.choices.map((c) => c.next),
    ].filter((id): id is string => !!id);
    const total = own + Math.max(0, ...next.map(bound));
    memo.set(id, total);
    return total;
  };
  // Seed every exact low balance up to this bound, including affordability edges.
  const budget =
    Math.max(0, ...independentEntryScenes(story, chapter).map((s) => bound(s.id))) +
    (story.manifest.resourceExhaustionEnding ? 1 : 0);
  const inputs = flagInputStates(chapter);
  const clearInput = externalClearInputs[chapter];
  const clearCap = clearInput ? story.plan?.rules.clearCaps[clearInput] : undefined;
  const clearValues =
    clearCap === undefined ? [undefined] : Array.from({ length: clearCap + 1 }, (_, i) => i);
  const entry = story.manifest.chapters.find((c) => c.id === chapter);
  const parent = entry?.interludeAfter ?? entry?.entryAfter;
  return independentEntryScenes(story, chapter).flatMap((scene) => {
    const condition = scene.availableWhen;
    const route =
      condition && 'value' in condition ? (condition.value as 'SACRED' | 'WORLD') : 'NONE';
    const states = [];
    const routes: Array<'NONE' | 'SACRED' | 'WORLD'> = condition
      ? [route]
      : ['NONE', 'SACRED', 'WORLD'];
    for (const entryRoute of routes)
      for (let points = 0; points <= budget; points++)
        for (let unrest = 0; unrest <= 100; unrest++)
          for (const flags of inputs)
            for (const clear of clearValues) {
              const state = initialState({
                ...story,
                manifest: { ...story.manifest, start: scene.id },
              });
              state.politicalRoute = entryRoute;
              state.campaign!.politicalRoute = entryRoute;
              state.campaign!.politicalPoints = points;
              state.campaign!.unrest = unrest;
              Object.assign(state.flags, flags);
              if (clearInput && clear !== undefined) state.clear[clearInput] = clear;
              if (parent) state.readChapters.push(parent);
              if (!chapterEntryAllowed(story, state, chapter)) continue;
              const opening = entry?.entryEffects;
              states.push(
                opening && evaluate(state, opening.when)
                  ? applyEffects(state, opening.effects)
                  : state
              );
            }
    return states;
  });
}

export function verifyChapterBoundaries(story: Story, chapters: Set<string>) {
  const errors: string[] = [];
  let checks = 0;
  for (const from of Object.values(story.scenes)) {
    const end = from.completion;
    if (!end?.nextSceneId || from.chapter === end.nextChapterId || !chapters.has(end.nextChapterId))
      continue;
    const target = story.scenes[end.nextSceneId];
    const condition = target.availableWhen;
    const route = condition && 'value' in condition ? condition.value : 'NONE';
    if (!['SACRED', 'WORLD', 'NONE'].includes(String(route)))
      throw Error('Unsupported independent entry');
    const entry = story.manifest.chapters.find((c) => c.id === end.nextChapterId);
    const interlude = entry?.interludeAfter;
    for (let unrest = 0; unrest <= 100; unrest++) {
      const cost = interlude ? 0 : openingCost(story.plan!, end.nextChapterId, unrest);
      if (cost === null) {
        errors.push(`Unresolved independent entry fee: ${from.id}`);
        continue;
      }
      for (const entryFlags of flagInputStates(end.nextChapterId))
        for (const points of new Set([0, Math.max(0, cost - 1), cost, cost + 1, 50])) {
          const state = initialState({ ...story, manifest: { ...story.manifest, start: from.id } });
          state.politicalRoute = route as 'SACRED' | 'WORLD' | 'NONE';
          Object.assign(state.flags, entryFlags);
          state.campaign!.politicalRoute = state.politicalRoute;
          state.campaign!.politicalPoints = points;
          state.campaign!.unrest = unrest;
          state.currentSegmentIndex = visibleSegments(story, state).length - 1;
          const read = markRead(story, state);
          if (!completionTarget(story, read)) continue;
          checks++;
          try {
            const next = continueChapter(story, read);
            if (points < cost) throw Error('Entry allowed with insufficient points');
            const receipts = next.campaign!.upkeep.filter((r) => r.chapter === end.nextChapterId);
            const exhaustion = story.manifest.resourceExhaustionEnding;
            const depleted = !!exhaustion && cost > 0 && points === cost;
            const opening = entry?.entryEffects;
            const afterEntry =
              !depleted && opening && evaluate(read, opening.when)
                ? applyEffects(read, opening.effects)
                : read;
            const expectedFlags = depleted
              ? { ...read.flags, [exhaustion!.flag]: true }
              : afterEntry.flags;
            if (
              next.currentSceneId !== (depleted ? exhaustion!.scene : target.id) ||
              next.campaign!.politicalPoints !== points - cost ||
              next.campaign!.unrest !== unrest ||
              receipts.length !== (interlude ? 0 : 1) ||
              (!interlude && receipts[0]?.cost !== cost) ||
              enterPlayerChapter(story, next, end.nextChapterId).campaign!.politicalPoints !==
                points - cost ||
              JSON.stringify(next.flags) !== JSON.stringify(expectedFlags) ||
              next.tarotRoute !== afterEntry.tarotRoute ||
              next.campaign!.tarotRoute !== afterEntry.campaign!.tarotRoute ||
              JSON.stringify(next.clear) !== JSON.stringify(afterEntry.clear)
            )
              throw Error('Entry changed progress or applied the wrong fee');
          } catch (e) {
            if (!(points < cost && String(e).includes('點數不足處理尚未定案')))
              errors.push(`${from.id}: unrest=${unrest}, points=${points}: ${String(e)}`);
          }
        }
    }
  }
  return { chapters: [...chapters], checks, errors };
}

export function independentEntryScenes(story: Story, chapter: string): Scene[] {
  const incoming = new Set(
    Object.values(story.scenes)
      .filter((s) => s.chapter !== chapter && s.completion?.nextChapterId === chapter)
      .map((s) => s.completion?.nextSceneId)
  );
  return Object.values(story.scenes).filter((s) => s.chapter === chapter && incoming.has(s.id));
}
