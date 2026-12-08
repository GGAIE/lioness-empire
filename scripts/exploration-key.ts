import type { Story, Condition, GameState } from '../packages/narrative-core/schema';
import { settlementDebit } from './chapter-boundaries';
import { valueAt } from '../packages/narrative-core/engine';
// Keep only values that can still affect executable story flow. Saved player state stays intact.
export function explorationKey(story: Story, options: { independentChapters?: Set<string> } = {}) {
  const live = new Map<string, Set<string>>(),
    reachable = new Map<string, Set<string>>(),
    resources = new Map<string, Set<string>>(),
    chapters = new Map<string, Set<string>>();
  const refs = (c: Condition, set: Set<string>) => {
    if ('all' in c) c.all.forEach((x) => refs(x, set));
    else if ('any' in c) c.any.forEach((x) => refs(x, set));
    else if ('not' in c) refs(c.not, set);
    else set.add(c.path);
  };
  const edges = new Map<string, string[]>();
  for (const scene of Object.values(story.scenes)) {
    const separateEntry =
      scene.completion?.nextSceneId &&
      options.independentChapters?.has(scene.completion.nextChapterId) &&
      scene.completion.nextChapterId !== scene.chapter;
    const set = new Set<string>();
    const entry =
      scene.completion?.nextSceneId && !separateEntry
        ? story.manifest.chapters.find((chapter) => chapter.id === scene.completion?.nextChapterId)
        : undefined;
    for (const c of [
      entry?.entryWhen,
      entry?.entryEffects?.when,
      scene.availableWhen,
      scene.imageWhen,
      scene.conditionalNext?.when,
      scene.nextWhen,
      separateEntry ? undefined : scene.completion?.alternateNext?.when,
      ...(separateEntry ? [] : (scene.completion?.nextVariants ?? []).map((v) => v.when)),
      scene.completionEffects?.when,
      ...scene.segments.map((s) => s.when),
      ...scene.choices.map((c) => c.when),
      ...(scene.cgWhen ?? []).map((c) => c.when),
      ...(scene.settlements ?? []).map((s) => s.when),
      ...(scene.entryFlagSettlements ?? []).map((s) => s.when),
      ...scene.choices.flatMap((c) => c.previewEffects?.map((p) => p.when) ?? []),
    ])
      if (c) refs(c, set);
    if (scene.kind === 'end' && !scene.completion) {
      set.add('ending');
      for (const rule of story.endings)
        if (rule.when && (!scene.specialEnding || rule.id === scene.specialEnding))
          refs(rule.when, set);
    }
    for (const snapshot of [
      ...(scene.entryClearSnapshot ? [scene.entryClearSnapshot] : []),
      ...(scene.entryClearSnapshots ?? []),
    ]) {
      set.add('clear.' + snapshot.character);
      set.add('flags.' + snapshot.flag);
    }
    live.set(scene.id, set);
    chapters.set(scene.id, new Set([scene.chapter]));
    reachable.set(scene.id, new Set(scene.kind === 'choice' ? [scene.id] : []));
    const effects = [
      ...scene.choices.flatMap((c) => [
        ...c.effects,
        ...(c.survivalEffects ?? []),
        ...(c.previewEffects ?? []).flatMap((p) => p.effects),
      ]),
      ...(scene.completionEffects?.effects ?? []),
      ...(scene.settlements ?? []).flatMap((s) => s.effects),
      ...(scene.entryFlagSettlements ?? []).flatMap((s) => s.effects),
    ];
    const reads = new Set<string>();
    if (scene.requirePositivePoliticalPoints) reads.add('points');
    if (effects.some((e) => e.type === 'political' || e.type === 'reinforce'))
      set.add('politicalRoute');
    if (effects.some((e) => e.type === 'reinforce')) set.add('tarotRoute');
    if (
      effects.some(
        (e) => e.type === 'points' && (e.delta < 0 || story.manifest.resourceExhaustionEnding)
      )
    )
      reads.add('points');
    if (effects.some((e) => e.type === 'unrest' && !e.clamp)) reads.add('unrest');
    if (effects.some((e) => e.type === 'unrest')) reads.add('mutatesUnrest');
    if (
      scene.completion?.nextSceneId &&
      scene.completion.nextChapterId !== scene.chapter &&
      !separateEntry
    ) {
      reads.add('points');
      reads.add('unrest');
    }
    resources.set(scene.id, reads);
    edges.set(
      scene.id,
      [
        scene.next,
        scene.conditionalNext?.next,
        separateEntry ? undefined : scene.completion?.nextSceneId,
        separateEntry ? undefined : scene.completion?.alternateNext?.next,
        ...(separateEntry ? [] : (scene.completion?.nextVariants ?? []).map((v) => v.next)),
        ...scene.choices.map((c) => c.next),
      ].filter(Boolean) as string[]
    );
  }
  const predecessors = new Map<string, Set<string>>();
  for (const [scene, next] of edges)
    for (const target of next) {
      const incoming = predecessors.get(target) ?? new Set<string>();
      incoming.add(scene);
      predecessors.set(target, incoming);
    }

  // Propagate changes backwards so a long new branch does not require
  // repeatedly scanning unrelated scenes. Cycles still converge by set union.
  const maps = [live, reachable, resources, chapters];
  const pending = [...edges.keys()];
  const queued = new Set(pending);
  while (pending.length) {
    const scene = pending.pop()!;
    queued.delete(scene);
    for (const previous of predecessors.get(scene) ?? []) {
      let changed = false;
      for (const map of maps) {
        const before = map.get(previous)!;
        const size = before.size;
        for (const key of map.get(scene)!) before.add(key);
        changed ||= before.size !== size;
      }
      if (changed && !queued.has(previous)) {
        pending.push(previous);
        queued.add(previous);
      }
    }
  }
  // A balance above every remaining possible debit cannot change affordability.
  // Keep exact low balances; use a conservative bound that ignores all future gains.
  // Cycles retain exact balances rather than making a finite-budget assumption.
  const debitBounds = new Map<string, number>();
  const maxUpkeep = Math.max(0, ...(story.plan?.rules.resource.bands.map((b) => b.cost) ?? []));
  const debit = (effects: { type: string; delta?: number }[]) =>
    effects.reduce((sum, e) => sum + (e.type === 'points' ? Math.max(0, -(e.delta ?? 0)) : 0), 0);
  const bound = (id: string, visiting = new Set<string>(), upkeep = maxUpkeep): number => {
    const cacheKey = `${upkeep}:${id}`;
    if (debitBounds.has(cacheKey)) return debitBounds.get(cacheKey)!;
    if (visiting.has(id)) return Infinity;
    const scene = story.scenes[id];
    if (!scene) return 0;
    const chain = new Set(visiting).add(id);
    const own =
      settlementDebit(scene) +
      debit(scene.completionEffects?.effects ?? []) +
      Math.max(
        0,
        ...scene.choices.map(
          (c) => debit(c.effects) + debit(c.previewEffects?.flatMap((p) => p.effects) ?? [])
        )
      );
    const future = Math.max(
      0,
      ...(edges.get(id) ?? []).map(
        (to) =>
          bound(to, chain, upkeep) +
          ((scene.completion?.nextSceneId === to ||
            scene.completion?.alternateNext?.next === to ||
            scene.completion?.nextVariants?.some((v) => v.next === to)) &&
          scene.completion?.nextChapterId !== scene.chapter
            ? upkeep
            : 0)
      )
    );
    const value = own + future;
    debitBounds.set(cacheKey, value);
    return value;
  };
  for (const id of edges.keys()) bound(id);
  return (s: GameState) => {
    const reads = resources.get(s.currentSceneId)!;
    // Once no reachable event can change unrest, only its upkeep band can
    // affect future execution. Preserve exact unrest until that point.
    const fixedUnrest = !reads.has('mutatesUnrest');
    const fee =
      s.campaign?.unrest == null
        ? null
        : (story.plan?.rules.resource.bands.find(
            (b) => s.campaign!.unrest! >= b.min && s.campaign!.unrest! <= b.max
          )?.cost ?? null);
    const remainingDebit =
      bound(s.currentSceneId, new Set(), fixedUnrest && fee !== null ? fee : maxUpkeep) +
      (story.manifest.resourceExhaustionEnding ? 1 : 0);
    return JSON.stringify([
      s.currentSceneId,
      s.currentSegmentIndex,
      [...live.get(s.currentSceneId)!]
        .sort()
        .map((k) => [
          k,
          k.startsWith('flags.') || k.startsWith('historicalFlags.')
            ? valueAt(s, k)
            : k.startsWith('clear.')
              ? s.clear[k.slice(6) as keyof typeof s.clear]
              : k === 'politicalScore'
                ? s.politicalScore
                : null,
        ]),
      live.get(s.currentSceneId)!.has('ending') ? s.clear : null,
      s.politicalRoute,
      s.tarotRoute,
      live.get(s.currentSceneId)!.has('ending') ? s.politicalScore : null,
      s.campaign && [
        s.campaign.mode,
        s.campaign.chapter,
        s.campaign.act,
        resources.get(s.currentSceneId)!.has('points')
          ? s.campaign.politicalPoints === null
            ? null
            : Math.min(s.campaign.politicalPoints, remainingDebit)
          : null,
        reads.has('unrest') ? (fixedUnrest ? fee : s.campaign.unrest) : null,
        s.campaign.sealed,
        s.campaign.upkeep
          .filter(
            (r) =>
              r.chapter !== story.scenes[s.currentSceneId].chapter &&
              chapters.get(s.currentSceneId)!.has(r.chapter)
          )
          .map((r) => r.chapter),
      ],
      s.decisionLog.filter((e) =>
        reachable.get(s.currentSceneId)!.has(e.slice(0, e.lastIndexOf(':')))
      ),
    ]);
  };
}
