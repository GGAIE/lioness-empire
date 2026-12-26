import { capPoliticalPoints } from './resource-limits';
import {
  StateSchema,
  type Condition,
  type GameState,
  type Effect,
  type Story,
  type EndingRule,
  type Scene,
} from './schema';
import { createCampaign, enterChapter } from './campaign';
import {
  captureEp11EndingSnapshot,
  endingPerformanceV46,
  interludeRoute,
  isResourceGameOver,
} from './ending-v46';
import { schedulePoliticalEvent } from './political-events';
import { offerRandomAtTransition, settleRandomAct, expireRandomInvitations } from './random-acts';
export const clone = <T>(value: T): T => structuredClone(value);
export function valueAt(state: GameState, path: string): unknown {
  if (
    !/^(politicalRoute|tarotRoute|politicalScore|clear\.(alinda|finley|tamara|shalia)|(?:flags|historicalFlags)\.[A-Z][A-Z0-9_]*)$/.test(
      path
    )
  )
    return undefined;
  if (path.startsWith('historicalFlags.')) {
    const key = path.slice('historicalFlags.'.length);
    return state.unverifiedHistoryFlags?.includes(key) ? undefined : state.flags[key];
  }
  return path
    .split('.')
    .reduce<unknown>(
      (v, k) =>
        v && typeof v === 'object' && Object.hasOwn(v, k)
          ? (v as Record<string, unknown>)[k]
          : undefined,
      state
    );
}
export function evaluate(state: GameState, c: Condition): boolean {
  if ('all' in c) return c.all.every((x) => evaluate(state, x));
  if ('any' in c) return c.any.some((x) => evaluate(state, x));
  if ('not' in c) return !evaluate(state, c.not);
  const v = valueAt(state, c.path);
  if (c.op === 'exists') return v !== undefined;
  if (v === undefined || c.value === undefined) return false;
  if (c.op === 'eq') return v === c.value;
  if (c.op === 'ne') return v !== c.value;
  if (typeof v !== 'number' || typeof c.value !== 'number') return false;
  return c.op === 'gt'
    ? v > c.value
    : c.op === 'gte'
      ? v >= c.value
      : c.op === 'lt'
        ? v < c.value
        : v <= c.value;
}
export function explain(state: GameState, c: Condition): unknown {
  if ('all' in c) return { all: c.all.map((x) => explain(state, x)), passed: evaluate(state, c) };
  if ('any' in c) return { any: c.any.map((x) => explain(state, x)), passed: evaluate(state, c) };
  if ('not' in c) return { not: explain(state, c.not), passed: evaluate(state, c) };
  return { ...c, actual: valueAt(state, c.path) ?? null, passed: evaluate(state, c) };
}
export function campaignPositionForScene(story: Story, scene: Scene) {
  const after = story.manifest.chapters.find((c) => c.id === scene.chapter)?.interludeAfter;
  const chapter = story.plan?.chapters.find((c) => c.id === after);
  if (after && !chapter) throw Error('找不到幕間所屬的章節規劃。');
  return {
    chapter: chapter?.id ?? scene.chapter,
    act: chapter?.acts.length ?? (scene.interlude ? 5 : Number(scene.act.slice(3))),
  };
}

export function initialState(story: Story): GameState {
  return StateSchema.parse({
    ...(story.plan && story.scenes[story.manifest.start].status !== 'DEMO_ONLY'
      ? {
          campaign: {
            ...createCampaign(story.plan),
            mode: 'PLAYER',
            ...campaignPositionForScene(story, story.scenes[story.manifest.start]),
          },
        }
      : {}),
    schemaVersion: 2,
    contentVersion: story.manifest.version,
    currentSceneId: story.manifest.start,
    currentSegmentIndex: 0,
    politicalRoute: 'NONE',
    tarotRoute: 'NONE',
    politicalScore: 60,
    clear: { alinda: 1, finley: 1, tamara: 1, shalia: 1 },
    flags: Object.fromEntries(Object.entries(story.manifest.flags).map(([k, v]) => [k, v.initial])),
    decisionLog: [],
    readSegments: [],
    readChapters: [],
    history: [],
  });
}
export function applyEffects(state: GameState, effects: Effect[]): GameState {
  const n = clone(state);
  if (n.endingSnapshotV46 || (n.campaign?.sealed && n.flags.POLITICAL_POINTS_EXHAUSTED === true))
    return n;
  for (const e of effects) {
    if (e.type === 'flag') {
      if (!Object.hasOwn(n.flags, e.key) || typeof n.flags[e.key] !== typeof e.value)
        throw Error(`Undeclared or wrong-type flag: ${e.key}`);
      n.flags[e.key] = e.value;
      if (n.unverifiedHistoryFlags?.includes(e.key)) {
        n.unverifiedHistoryFlags = n.unverifiedHistoryFlags.filter((k) => k !== e.key);
        if (!n.unverifiedHistoryFlags.length) delete n.unverifiedHistoryFlags;
      }
    }
    if (e.type === 'clear') {
      const cap = { alinda: 7, finley: 10, tamara: 6, shalia: 6 }[e.key];
      n.clear[e.key] =
        e.delta > 0 && e.delta <= cap && n.campaign?.mode === 'PLAYER'
          ? Math.min(cap, n.clear[e.key] + e.delta)
          : n.clear[e.key] + e.delta;
    }
    if (e.type === 'score') n.politicalScore += e.delta;
    if (e.type === 'points') {
      if (!n.campaign || n.campaign.politicalPoints === null)
        throw Error('目前無法確認政治點數，請載入有效的玩家進度。');
      if (n.campaign.politicalPoints + e.delta < 0)
        throw Error(`政治點數不足，需要 ${-e.delta} 點。`);
      n.campaign.politicalPoints = capPoliticalPoints(n.campaign.politicalPoints + e.delta);
    }
    if (e.type === 'unrest') {
      if (!n.campaign || n.campaign.unrest === null) throw Error('目前無法確認動盪值');
      const value = n.campaign.unrest + e.delta;
      if (!e.clamp && (value < 0 || value > 100)) throw Error('動盪值超出可用範圍');
      n.campaign.unrest = e.clamp ? Math.max(0, Math.min(100, value)) : value;
    }
    if (e.type === 'political') {
      if ((n.politicalRoute !== 'NONE' && n.politicalRoute !== e.value) || n.tarotRoute !== 'NONE')
        throw Error('Political route is locked');
      n.politicalRoute = e.value;
      if (n.campaign?.mode === 'PLAYER') n.campaign.politicalRoute = e.value;
    }
    if (e.type === 'reinforce') {
      if (n.tarotRoute !== 'NONE' || n.politicalRoute === 'NONE')
        throw Error('Invalid historical route transition');
      n.tarotRoute = interludeRoute(n.politicalRoute, n.clear.shalia, e.value);
      if (n.campaign?.mode === 'PLAYER') n.campaign.tarotRoute = n.tarotRoute;
    }
  }
  return StateSchema.parse(n);
}
export function choiceUnavailableReason(
  state: GameState,
  choice: Scene['choices'][number]
): string | undefined {
  let points = state.campaign?.politicalPoints;
  for (const effect of choice.effects) {
    if (effect.type !== 'points') continue;
    if (points === undefined || points === null) return '目前無法確認政治點數';
    points = capPoliticalPoints(points + effect.delta);
    if (points < 0 && choice.pointCostPolicy !== 'ALLOW_EXHAUSTION')
      return `政治點數不足，需要 ${-effect.delta} 點`;
  }
  if (choice.previewEffects) {
    try {
      let preview = applyEffects(state, choice.effects);
      for (const item of choice.previewEffects)
        if (evaluate(preview, item.when)) preview = applyEffects(preview, item.effects);
    } catch (error) {
      return error instanceof Error ? error.message : String(error);
    }
  }
  return undefined;
}
export function visibleSegments(story: Story, state: GameState) {
  return story.scenes[state.currentSceneId].segments.filter(
    (s) => !s.when || evaluate(state, s.when)
  );
}
export function visibleChoices(story: Story, state: GameState) {
  return story.scenes[state.currentSceneId].choices.filter(
    (c) => !c.when || evaluate(state, c.when)
  );
}
export function segmentKey(story: Story, state: GameState) {
  return `${state.currentSceneId}:${visibleSegments(story, state)[state.currentSegmentIndex]?.id}`;
}
export function nextSceneId(story: Story, state: GameState): string | undefined {
  const scene = story.scenes[state.currentSceneId];
  if (scene.nextWhen && !evaluate(state, scene.nextWhen)) return undefined;
  return scene.conditionalNext && evaluate(state, scene.conditionalNext.when)
    ? scene.conditionalNext.next
    : scene.next;
}
// Called only at real transaction boundaries, never by previews or raw imports.
export function finalizePointSettlement(
  story: Story,
  state: GameState,
  settled: boolean
): GameState {
  const rule = story.manifest.resourceExhaustionEnding;
  if (isResourceGameOver(story, state) || state.campaign?.sealed) return state;
  if (
    !rule ||
    !settled ||
    state.campaign?.mode !== 'PLAYER' ||
    state.campaign.politicalPoints === null ||
    state.campaign.politicalPoints > 0 ||
    state.flags[rule.flag] === true ||
    story.scenes[state.currentSceneId].status === 'DEMO_ONLY'
  )
    return state;
  const ending = story.scenes[rule.scene];
  if (!ending || ending.specialEnding !== rule.ending) throw Error('耗盡結局資料不完整。');
  const n = clone(state);
  n.campaign!.politicalPoints = 0;
  n.campaign!.sealed = true;
  n.flags[rule.flag] = true;
  if (n.politicalEvents?.active) delete n.politicalEvents.active;
  n.currentSceneId = rule.scene;
  n.currentSegmentIndex = 0;
  return n;
}

// Sum a formal batch before checking exhaustion: -10 followed by +10 in one
// settlement is not a bankruptcy in the middle of that same transaction.
function applySettlement(story: Story, state: GameState, effects: Effect[]): GameState {
  if (isResourceGameOver(story, state) || state.endingSnapshotV46) return state;
  if (!story.manifest.resourceExhaustionEnding || !effects.some((e) => e.type === 'points'))
    return applyEffects(state, effects);
  const delta = effects.reduce((sum, e) => sum + (e.type === 'points' ? e.delta : 0), 0);
  const other = effects.filter((e) => e.type !== 'points');
  const n = applyEffects(state, other);
  if (!n.campaign || n.campaign.politicalPoints === null) throw Error('目前無法確認政治點數');
  n.campaign.politicalPoints = capPoliticalPoints(Math.max(0, n.campaign.politicalPoints + delta));
  return n;
}
export function markRead(story: Story, state: GameState, { captureEnding = true } = {}): GameState {
  const performance =
    state.campaign?.chapter === 'EP12' &&
    endingPerformanceV46(story, state)?.scenes.has(state.currentSceneId);
  if (isResourceGameOver(story, state) || (state.endingSnapshotV46 && !performance)) return state;
  let n = clone(state);
  if (
    story.scenes[n.currentSceneId].requirePositivePoliticalPoints ||
    story.scenes[n.currentSceneId].chapter === 'EP11'
  ) {
    n = finalizePointSettlement(story, n, true);
    if (n.currentSceneId !== state.currentSceneId) return n;
  }
  const segment = visibleSegments(story, n)[n.currentSegmentIndex],
    key = segmentKey(story, n);
  if (!segment) return n;
  if (!n.readSegments.includes(key)) n.readSegments.push(key);
  if (
    segment.text.trim() &&
    !n.history.some((h) => h.sceneId === n.currentSceneId && h.segmentId === segment.id)
  )
    n.history.push({
      sceneId: n.currentSceneId,
      segmentId: segment.id,
      speaker: segment.speaker,
      speakerLabel: segment.speakerLabel,
      text: segment.text,
    });
  const last = n.currentSegmentIndex === visibleSegments(story, n).length - 1;
  if (performance) {
    if (last && story.scenes[n.currentSceneId].kind === 'end' && !n.readChapters.includes('EP12'))
      n.readChapters.push('EP12');
    return n;
  }
  if (last) {
    let pointsSettled = false;
    let deferredPoints = 0;
    let deferredUnrest = 0;
    const scene = story.scenes[n.currentSceneId];
    const completion = scene.completionEffects;
    if (completion && evaluate(n, completion.when)) {
      pointsSettled ||= completion.effects.some((e) => e.type === 'points');
      if (story.manifest.resourceExhaustionEnding) {
        deferredPoints += completion.effects.reduce(
          (sum, e) => sum + (e.type === 'points' ? e.delta : 0),
          0
        );
        n = applyEffects(
          n,
          completion.effects.filter((e) => e.type !== 'points')
        );
      } else n = applyEffects(n, completion.effects);
    }
    // Each conditional group uses the state at its boundary, preserving the
    // established flag ordering while exhaustion waits for the entire batch.
    for (const settlement of scene.settlements ?? [])
      if (evaluate(n, settlement.when)) {
        let effects = settlement.effects;
        if (scene.sumSettlementUnrest) {
          deferredUnrest += effects.reduce(
            (sum, effect) => sum + (effect.type === 'unrest' ? effect.delta : 0),
            0
          );
          effects = effects.filter((effect) => effect.type !== 'unrest');
        }
        if (story.manifest.resourceExhaustionEnding) {
          pointsSettled ||= effects.some((e) => e.type === 'points');
          deferredPoints += effects.reduce(
            (sum, e) => sum + (e.type === 'points' ? e.delta : 0),
            0
          );
          n = applyEffects(
            n,
            effects.filter((e) => e.type !== 'points')
          );
        } else n = applyEffects(n, effects);
      }
    if (deferredUnrest !== 0)
      n = applyEffects(n, [{ type: 'unrest', delta: deferredUnrest, clamp: true }]);
    if (pointsSettled && story.manifest.resourceExhaustionEnding)
      n = applySettlement(story, n, [{ type: 'points', delta: deferredPoints }]);
    for (const [key, value] of Object.entries(scene.completionFlags ?? {})) {
      if (!Object.hasOwn(n.flags, key) || typeof n.flags[key] !== typeof value)
        throw Error(`Invalid completion flag ${key}`);
      n.flags[key] = value;
      if (n.unverifiedHistoryFlags?.includes(key)) {
        n.unverifiedHistoryFlags = n.unverifiedHistoryFlags.filter((k) => k !== key);
        if (!n.unverifiedHistoryFlags.length) delete n.unverifiedHistoryFlags;
      }
    }
    n = finalizePointSettlement(story, n, pointsSettled);
    if (n.currentSceneId !== state.currentSceneId) return n;
    if (scene.randomActEnd) n = settleRandomAct(story, n);
    const ch = story.scenes[n.currentSceneId].chapter;
    if (
      !n.readChapters.includes(ch) &&
      !story.manifest.chapters.find((c) => c.id === ch)?.libraryOnly &&
      story.scenes[n.currentSceneId].kind === 'end' &&
      story.scenes[n.currentSceneId].completion?.scope !== 'ACT'
    )
      n.readChapters.push(ch);
    // EP11 ends only after the final, effective settlement and last visible line.
    const snapshot = captureEnding ? captureEp11EndingSnapshot(story, n, segment.id) : undefined;
    if (snapshot) {
      n.endingSnapshotV46 = snapshot;
      n.campaign!.sealed = true;
      if (!n.campaign!.completedChapters.includes('EP11'))
        n.campaign!.completedChapters.push('EP11');
    }
  }
  return n;
}
export function advance(story: Story, state: GameState, offerRandom = false): GameState {
  if (
    state.randomActs?.offered ||
    isResourceGameOver(story, state) ||
    (state.endingSnapshotV46 &&
      !endingPerformanceV46(story, state)?.scenes.has(state.currentSceneId))
  )
    return state;
  const scene = story.scenes[state.currentSceneId];
  let n = markRead(story, state);
  if (n.currentSceneId !== state.currentSceneId) return n;
  if (n.currentSegmentIndex < visibleSegments(story, n).length - 1) n.currentSegmentIndex++;
  else if (nextSceneId(story, n)) {
    n.currentSceneId = nextSceneId(story, n)!;
    n.currentSegmentIndex = 0;
    if (offerRandom && scene.chapter === story.scenes[n.currentSceneId].chapter) {
      n = offerRandomAtTransition(story, n, scene.id);
      n = schedulePoliticalEvent(story, n);
    }
  }
  return n;
}
export function choose(story: Story, state: GameState, id: string, offerRandom = false): GameState {
  if (state.campaign?.sealed || isResourceGameOver(story, state) || state.endingSnapshotV46)
    throw Error('這段歷史已經結束。');
  if (state.randomActs?.offered) throw Error('請先處理角色邀請。');
  const scene = story.scenes[state.currentSceneId];
  if (scene.kind !== 'choice' || scene.pov !== 'OLIVIA' || scene.chapter === 'EP12')
    throw Error('Player choice is forbidden');
  if (state.currentSegmentIndex !== visibleSegments(story, state).length - 1)
    throw Error('Read scene before choosing');
  const c = visibleChoices(story, state).find((c) => c.id === id),
    key = `${scene.id}:${id}`;
  if (!c) throw Error('Choice is unavailable');
  if (state.decisionLog.some((x) => x.startsWith(`${scene.id}:`)))
    throw Error('Choice already committed in this playthrough');
  const unavailable = choiceUnavailableReason(state, c);
  if (unavailable) throw Error(unavailable);
  const before = markRead(story, state);
  if (before.currentSceneId !== state.currentSceneId) return before;
  if (c.pointCostPolicy && !story.manifest.resourceExhaustionEnding)
    throw Error('耗盡選項缺少全域結局設定');
  let n = c.pointCostPolicy
    ? applySettlement(story, before, c.effects)
    : applyEffects(before, c.effects);
  n.decisionLog.push(key);
  const settled = finalizePointSettlement(
    story,
    n,
    c.effects.some((e) => e.type === 'points')
  );
  if (settled.currentSceneId !== state.currentSceneId) return settled;
  if (c.survivalEffects) n = applyEffects(settled, c.survivalEffects);
  n.currentSceneId = c.next;
  n.currentSegmentIndex = 0;
  return offerRandom && scene.chapter === story.scenes[c.next].chapter
    ? schedulePoliticalEvent(story, n)
    : n;
}
export function chapterEntryAllowed(
  story: Story,
  state: GameState,
  chapterId: string,
  freeDirectory = false
) {
  const chapter = story.manifest.chapters.find((entry) => entry.id === chapterId);
  return (
    !chapter?.entryWhen ||
    evaluate(state, chapter.entryWhen) ||
    (freeDirectory && !!chapter.readingEntryWhen && evaluate(state, chapter.readingEntryWhen))
  );
}
export function completionTarget(story: Story, state: GameState) {
  const completion = story.scenes[state.currentSceneId].completion;
  if (completion?.nextChapterId === 'EP12') {
    const performance = endingPerformanceV46(story, state);
    if (
      performance &&
      state.currentSceneId === state.endingSnapshotV46?.sourceSceneId &&
      chapterEntryAllowed(story, state, 'EP12') &&
      (!performance.entry.availableWhen || evaluate(state, performance.entry.availableWhen))
    )
      return performance.entry.id;
    return undefined;
  }
  if (
    state.campaign?.sealed ||
    !completion?.nextSceneId ||
    !chapterEntryAllowed(story, state, completion.nextChapterId)
  )
    return undefined;
  const chapter = story.manifest.chapters.find((entry) => entry.id === completion.nextChapterId);
  const selectedVariant = completion.nextVariants?.find((v) => evaluate(state, v.when));
  const id =
    selectedVariant?.next ??
    (completion.alternateNext && evaluate(state, completion.alternateNext.when)
      ? completion.alternateNext.next
      : completion.nextSceneId);
  const target = story.scenes[id];
  if (
    !target ||
    (target.entryTarot && state.tarotRoute !== 'NONE' && target.entryTarot !== state.tarotRoute) ||
    (chapter?.entryWhen && target.availableWhen && !evaluate(state, target.availableWhen))
  )
    return undefined;
  return id;
}
export function positionAtScene(story: Story, state: GameState, id: string): GameState {
  if (isResourceGameOver(story, state) || state.endingSnapshotV46) return state;
  if (state.politicalEvents?.active || story.scenes[id]?.politicalEventId)
    throw Error('請由章末政務插槽接續。');
  if (story.scenes[id]?.chapter === 'EP12' && story.scenes[id]?.status !== 'DEMO_ONLY')
    throw Error('第十二章須由對應章末接續。');
  const target = story.scenes[id];
  const entry =
    target.chapter !== story.scenes[state.currentSceneId].chapter
      ? story.manifest.chapters.find((chapter) => chapter.id === target.chapter)?.entryEffects
      : undefined;
  let n = entry && evaluate(state, entry.when) ? applyEffects(state, entry.effects) : clone(state);
  if (target.entryTarot && n.tarotRoute === 'NONE') {
    const route = n.politicalRoute;
    if (
      route === 'NONE' ||
      (target.entryTarot === 'STAR' && route !== 'SACRED') ||
      (target.entryTarot === 'CHARIOT' && route !== 'WORLD')
    )
      throw Error('無法確認此路線的歷史來源。');
    n = applyEffects(n, [{ type: 'reinforce', value: target.entryTarot !== 'TOWER' }]);
  }
  if (target.entryTarot && n.tarotRoute !== target.entryTarot) throw Error('路線已鎖定。');
  if (target.towerAct02Branch) {
    const branch = target.towerAct02Branch;
    const saved = n.flags.EP10_TOWER_ACT02_BRANCH;
    if (saved !== 'UNSET' && saved !== branch) throw Error('高塔線的歷史分歧已鎖定。');
    if (saved === 'UNSET') {
      n.flags.EP10_TOWER_ACT02_BRANCH = branch;
      n.flags.EP10_TOWER_ACT02_S = n.clear.shalia;
      n.flags.EP10_TOWER_ACT02_F = n.clear.finley;
    }
  }
  n = expireRandomInvitations(n, target.chapter);
  n.currentSceneId = id;
  n.currentSegmentIndex = 0;
  if (n.campaign?.mode === 'PLAYER')
    Object.assign(n.campaign, campaignPositionForScene(story, target));
  if (target.requirePositivePoliticalPoints) {
    n = finalizePointSettlement(story, n, true);
    if (n.currentSceneId !== id) return n;
  }
  const caps = { alinda: 7, finley: 10, tamara: 6, shalia: 6 };
  for (const { flag, character } of [
    ...(target.entryClearSnapshot ? [target.entryClearSnapshot] : []),
    ...(target.entryClearSnapshots ?? []),
  ]) {
    if (n.flags[flag] !== -1) continue;
    const value = n.clear[character];
    n.flags[flag] = Number.isInteger(value) && value >= 0 && value <= caps[character] ? value : -2;
  }
  for (const item of target.entryFlagSettlements ?? [])
    if (evaluate(n, item.when)) n = applyEffects(n, item.effects);
  return n;
}
export function continueChapter(
  story: Story,
  state: GameState,
  unlocked = false,
  offerRandom = false
): GameState {
  const scene = story.scenes[state.currentSceneId];
  if (
    scene.kind !== 'end' ||
    state.currentSegmentIndex !== visibleSegments(story, state).length - 1
  )
    throw Error('尚未到達可銜接的章節結尾');
  let n = markRead(story, state);
  if (n.currentSceneId !== state.currentSceneId) return n;
  const target = completionTarget(story, n);
  if (
    !target ||
    !story.scenes[target] ||
    story.scenes[target].chapter !== scene.completion?.nextChapterId ||
    (story.scenes[target].status === 'DEMO_ONLY') !== (scene.status === 'DEMO_ONLY')
  )
    throw Error('尚未到達可銜接的章節結尾');
  const destination = story.scenes[target];
  if (destination.chapter === 'EP12') {
    const ending = clone(n);
    ending.currentSceneId = target;
    ending.currentSegmentIndex = 0;
    Object.assign(ending.campaign!, campaignPositionForScene(story, destination));
    return StateSchema.parse(ending);
  }
  if (!unlocked) n = enterPlayerChapter(story, n, destination.chapter);
  if (
    story.manifest.resourceExhaustionEnding &&
    n.currentSceneId === story.manifest.resourceExhaustionEnding.scene
  )
    return n;
  if (n.campaign?.mode === 'PLAYER') {
    const finished = story.plan?.chapters.find((c) => c.id === scene.chapter);
    if (
      scene.completion?.scope !== 'ACT' &&
      finished &&
      !n.campaign.completedChapters.includes(finished.id)
    )
      n.campaign.completedChapters.push(finished.id);
  }
  n = positionAtScene(story, n, target);
  if (offerRandom && scene.completion?.scope === 'ACT') {
    n = offerRandomAtTransition(story, n, scene.id);
    n = schedulePoliticalEvent(story, n);
  }
  return StateSchema.parse(n);
}
// Charge a new chapter once; return visits use its existing receipt.
export function enterPlayerChapter(story: Story, state: GameState, chapterId: string): GameState {
  if (isResourceGameOver(story, state)) return state;
  if (chapterId === 'EP12') throw Error('第十二章由對應章末接續，不扣點。');
  if (state.endingSnapshotV46) throw Error('EP11 終局已封存。');
  if (state.randomActs?.active || state.randomActs?.offered)
    throw Error('請先完成或延後目前的角色事件。');
  if (state.politicalEvents?.active) throw Error('請先完成政務事件。');
  if (!state.campaign || state.campaign.mode !== 'PLAYER') {
    if ((story.plan?.chapters.find((c) => c.id === chapterId)?.order ?? 0) >= 2)
      throw Error('缺少可結算的玩家數值，請載入具有政治點數與動盪值的存檔。');
    return state;
  }
  const published = story.manifest.chapters.find((c) => c.id === chapterId);
  if (!chapterEntryAllowed(story, state, chapterId)) throw Error('目前路線的劇情尚未開放。');
  if (published?.interludeAfter) {
    if (!state.readChapters.includes(published.interludeAfter))
      throw Error('請先完成前一章，再進入幕間。');
    return state;
  }
  if (state.campaign.chapter === chapterId) return state;
  const plan = story.plan,
    chapter = plan?.chapters.find((c) => c.id === chapterId);
  if (!plan || !chapter) throw Error('找不到章節規劃。');
  const n = clone(state),
    campaign = n.campaign!;
  if (chapter.order <= 1 || campaign.upkeep.some((r) => r.chapter === chapterId)) {
    campaign.chapter = chapterId;
    campaign.act = 1;
    return n;
  }
  const previous = plan.chapters.find((c) => c.order === chapter.order - 1);
  if (!previous || !n.readChapters.includes(published?.entryAfter ?? previous.id))
    throw Error('請先完成前一章，再進入新的章節。');
  campaign.chapter = previous.id;
  if (!campaign.completedChapters.includes(previous.id))
    campaign.completedChapters.push(previous.id);
  const entered = enterChapter(campaign, plan, chapterId);
  if (!['APPLIED', 'UNCHANGED'].includes(entered.status)) throw Error(entered.reason);
  n.campaign = entered.state;
  return finalizePointSettlement(
    story,
    n,
    entered.state.upkeep.length > campaign.upkeep.length &&
      (entered.state.upkeep.at(-1)?.cost ?? 0) > 0
  );
}
// Historical resolver retained for legacy rule regression/author tools ONLY.
// Formal collection is written by completedEndingV46, never these old rules.
export function resolveEnding(state: GameState, rules: EndingRule[]) {
  const evaluated = [...rules]
    .sort((a, b) => a.priority - b.priority)
    .map((r) => ({
      id: r.id,
      matched: !!r.when && evaluate(state, r.when),
      trace: r.when ? explain(state, r.when) : 'UNRESOLVED: no approved condition',
    }));
  const hits = evaluated.filter((x) => x.matched),
    winner = rules.find((x) => x.id === hits[0]?.id);
  // Draft Canon is inspectable, but never awarded to the player as an approved ending.
  return {
    status: winner
      ? winner.status === 'APPROVED'
        ? 'RESOLVED'
        : winner.status === 'DEMO_ONLY'
          ? 'DEMO_ONLY'
          : 'UNRESOLVED'
      : 'UNRESOLVED',
    candidate: winner ?? null,
    reason: winner?.reason ?? 'No complete rule matched; author decision required.',
    overridden: hits.slice(1).map((x) => x.id),
    evaluated,
  };
}
export function currentCg(story: Story, state: GameState) {
  const scene = story.scenes[state.currentSceneId];
  if (scene.imageWhen && !evaluate(state, scene.imageWhen)) return undefined;
  const base = (scene.cgWhen ?? []).reduce(
    (cg, variant) => (evaluate(state, variant.when) ? variant.cg : cg),
    scene.cg
  );
  return visibleSegments(story, state)
    .slice(0, state.currentSegmentIndex + 1)
    .reduce((cg, segment) => {
      if (segment.visual === 'BLANK') return undefined;
      return segment.cg ?? (segment.visual === 'BLACK' && !segment.text.trim() ? undefined : cg);
    }, base);
}
