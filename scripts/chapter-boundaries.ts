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
    EP11: {
      TOWER_SUBROUTE: ['OTTERDAM', 'KABAGANGDE', 'KALADIN_DROG', 'FEIERSTONE'],
      EP10_TOWER_ACT02_BRANCH: ['A', 'B'],
      TOWER_DELAY_SOURCE: ['SHALIA', 'FINLEY'],
      SHALIA_SACRIFICE: [true, false],
    },
    EP10: {
      FINLEY_SECRETARY_SEAL: [false, true],
      EP_INTERLUDE_EAST_ALARM_EAST_RESCUE: ['UNSET', 'DISPATCHED', 'HELD', 'NO_OFFER'],
      EP_INTERLUDE_EAST_ALARM_WORLD_VOLUNTEER_FORCE_DISPATCHED: [false, true],
    },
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

function isStarAdvisoryCondition(c: Condition): boolean {
  if ('all' in c) return c.all.every(isStarAdvisoryCondition);
  if ('any' in c) return c.any.every(isStarAdvisoryCondition);
  if ('not' in c) return isStarAdvisoryCondition(c.not);
  return (
    c.op === 'eq' &&
    /^(clear\.(alinda|finley|tamara|shalia)|historicalFlags\.FINLEY_SECRETARY_SEAL|flags\.EP09_S4_NILS_INTERMEDIARY)$/.test(
      c.path
    )
  );
}

// ACT03 F tiers affect only dialogue; the executable branch uses the
// inherited seal and the three authored political choices.
function isStarAct03TextCondition(c: Condition): boolean {
  if ('all' in c) return c.all.every(isStarAct03TextCondition);
  if ('any' in c) return c.any.every(isStarAct03TextCondition);
  if ('not' in c) return isStarAct03TextCondition(c.not);
  return (
    (c.path === 'clear.finley' && ['eq', 'gte', 'lte'].includes(c.op)) ||
    (c.path === 'historicalFlags.FINLEY_SECRETARY_SEAL' && c.op === 'eq')
  );
}

// These EP11 conditions alter the words on shared shots only. The
// later acts and the chapter checker use the same entry and exit either way.
function isEp11StarTextCondition(c: Condition): boolean {
  if ('all' in c) return c.all.every(isEp11StarTextCondition);
  if ('any' in c) return c.any.every(isEp11StarTextCondition);
  if ('not' in c) return isEp11StarTextCondition(c.not);
  return (
    (c.op === 'gte' && /^clear\.(alinda|finley|shalia|tamara)$/.test(c.path)) ||
    (c.op === 'eq' &&
      /^historicalFlags\.(FINLEY_SECRETARY_SEAL|STAR_MAGIC_SEATS_RESOLVED|STAR_EP10_FINLEY_RESOLUTION)$/.test(
        c.path
      ))
  );
}

function isTamaraTextCondition(c: Condition): boolean {
  if ('all' in c) return c.all.every(isTamaraTextCondition);
  return 'path' in c && c.path === 'clear.tamara' && ['eq', 'gte', 'lte'].includes(c.op);
}

const effectsOf = (s: Scene): Effect[] => [
  ...s.choices.flatMap((c) => [
    ...c.effects,
    ...(c.survivalEffects ?? []),
    ...(c.previewEffects ?? []).flatMap((p) => p.effects),
  ]),
  ...(s.settlements ?? []).flatMap((p) => p.effects),
  ...(s.entryFlagSettlements ?? []).flatMap((p) => p.effects),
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
    const permittedEntry = (condition: Condition): boolean => {
      if (chapter.id === 'EP10' || chapter.id === 'EP_INTERLUDE_EAST_ALARM') {
        if ('all' in condition) return condition.all.every(permittedEntry);
        if ('any' in condition) return condition.any.every(permittedEntry);
        if ('not' in condition) return permittedEntry(condition.not);
        if (!('path' in condition)) return false;
        if (condition.path === 'tarotRoute')
          return (
            condition.op === 'eq' &&
            ['NONE', 'STAR', 'CHARIOT', 'TOWER'].includes(String(condition.value))
          );
        if (condition.path === 'clear.shalia') return ['eq', 'gte', 'gt'].includes(condition.op);
        if (condition.path === 'flags.EP_INTERLUDE_EAST_ALARM_WORLD_VOLUNTEER_FORCE_DISPATCHED')
          return condition.op === 'eq' && typeof condition.value === 'boolean';
        if (condition.path === 'flags.EP_INTERLUDE_EAST_ALARM_EAST_RESCUE')
          return (
            condition.op === 'eq' &&
            condition.value !== undefined &&
            (
              externalFlagInputs.EP10.EP_INTERLUDE_EAST_ALARM_EAST_RESCUE as readonly FlagValue[]
            ).includes(condition.value)
          );
      }
      if (chapter.id === 'EP11' && 'path' in condition && condition.path === 'flags.TOWER_SUBROUTE')
        return (
          condition.op === 'eq' && externalFlagInputs.EP11.TOWER_SUBROUTE.includes(condition.value!)
        );
      return (
        'path' in condition &&
        condition.path === 'politicalRoute' &&
        condition.op === 'eq' &&
        ['SACRED', 'WORLD'].includes(String(condition.value))
      );
    };
    if (
      independentEntryScenes(story, chapter.id).some(
        (s) => s.availableWhen && !permittedEntry(s.availableWhen)
      )
    )
      continue;
    const inputDomains = externalFlagInputs[chapter.id] ?? {};
    const inputs = Object.keys(inputDomains);
    const clearInput = externalClearInputs[chapter.id];
    if (
      (clearInput &&
        scenes.some((s) =>
          effectsOf(s).some(
            (e) =>
              e.type === 'clear' &&
              (e.key === clearInput ||
                (chapter.id === 'EP10' &&
                  e.key === 'finley' &&
                  !(
                    s.id.startsWith('EP10_STAR_ACT03_') &&
                    e.delta === 1 &&
                    (s.settlements ?? []).some(
                      (settlement) =>
                        settlement.effects.includes(e) &&
                        closingGuard(
                          settlement,
                          effectsOf(s),
                          (key) => key === 'STAR_EP10_FINLEY_CLEAR'
                        )
                    )
                  )))
          )
        )) ||
      inputs.some(
        (key) =>
          !story.manifest.flags[key] ||
          inputDomains[key].some(
            (value) => typeof value !== typeof story.manifest.flags[key].initial
          ) ||
          scenes.some((scene) =>
            effectsOf(scene).some(
              (e) =>
                e.type === 'flag' &&
                e.key === key &&
                !(
                  chapter.id === 'EP10' &&
                  key === 'FINLEY_SECRETARY_SEAL' &&
                  scene.id === 'EP10_STAR_ACT03_SC03B' &&
                  e.value === true &&
                  scene.choices.some((c) => c.id === 'A' && c.survivalEffects?.includes(e))
                )
            )
          )
      )
    )
      continue;
    const ownFlag = (key: string) =>
      (key.startsWith(chapter.id + '_') ||
        (chapter.id === 'EP11' && key === 'CORONATION') ||
        (chapter.id === 'EP10' &&
          [
            'TOWER_DELAY_SOURCE',
            'TOWER_DELAY_SECURED',
            'TOWER_SUBROUTE',
            'SHALIA_SACRIFICE',
            'OLIVIA_CAPTURED',
            'DEATH_END_REASON',
            'STAR_EP10_FINLEY_CLEAR',
            'STAR_EP10_FINLEY_RESOLUTION',
            'STAR_MAGIC_SEATS_RESOLVED',
            'TOWER_RECEPTION',
            'TOWER_PLANNED_DEST',
            'HOLY_LIGHT_PUBLIC_SUPPORT_PROMISED',
            'ROYAL_MANOR_WILL_EXECUTION_STARTED',
            'OTTEDAN_CHURCH_PROJECT_ALIGNED',
            'SEVEN_LANDS_NEGOTIATION_PENDING',
            'HEBE_SC09_OUTCOME',
            'ELVIR_ABDICATION_INTENT',
            'AIVIS_ACCEPTS_OLIVIA_SUCCESSION',
            'AIVIS_FUTURE_DOMAIN',
            'AIVIS_DOMAIN_DEVELOPMENT_INTENT',
            'AIVIS_WIFE_DAUGHTERS_DEPARTED',
            'AIVIS_DEPARTED_CAPITAL',
            'CHURCH_PUBLIC_SUPPORT_OLIVIA',
            'CHARIOT_EP10_REWARD_PAID',
            'DRAGON_THROAT_PROBE_TRANSFERRED',
            'GERHARD_DEAD',
            'NILS_FACTION_INVOLVED',
            'NILS_EVENT_PENDING_EP11',
          ].includes(key))) &&
      !!story.manifest.flags[key];
    const ownCondition = (c?: Condition): boolean =>
      !c ||
      ('all' in c
        ? c.all.every(ownCondition)
        : 'any' in c
          ? c.any.every(ownCondition)
          : 'not' in c
            ? ownCondition(c.not)
            : c.path === 'politicalRoute' ||
              (['EP10', 'EP_INTERLUDE_EAST_ALARM'].includes(chapter.id) &&
                c.path === 'tarotRoute') ||
              (!!clearInput && c.path === `clear.${clearInput}`) ||
              (chapter.id === 'EP10' &&
                c.path === 'clear.finley' &&
                ['eq', 'gt'].includes(c.op) &&
                c.value === 0) ||
              (chapter.id === 'EP10' &&
                c.path === 'clear.tamara' &&
                ['eq', 'gt'].includes(c.op) &&
                c.value === 0) ||
              (chapter.id === 'EP10' &&
                c.path === 'historicalFlags.FINLEY_SECRETARY_SEAL' &&
                c.op === 'eq') ||
              (chapter.id === 'EP10' &&
                c.path === 'clear.alinda' &&
                ['eq', 'gte'].includes(c.op)) ||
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
        s.completion?.alternateNext?.next,
        ...(s.completion?.nextVariants ?? []).map((v) => v.next),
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
          (!s.specialEnding ||
            (chapter.id === 'EP10' &&
              s.id === 'EP10_TOWER_ACT02_C_SC03' &&
              s.specialEnding === 'ARCANA_13')) &&
          (!s.entryTarot ||
            (chapter.id === 'EP10' &&
              ((s.id.startsWith('EP10_STAR_ACT02_') && s.entryTarot === 'STAR') ||
                (s.id.startsWith('EP10_TOWER_ACT02_') && s.entryTarot === 'TOWER') ||
                (s.id.startsWith('EP10_STAR_ACT03_') && s.entryTarot === 'STAR') ||
                (s.id.startsWith('EP10_CHARIOT_ACT03_') && s.entryTarot === 'CHARIOT') ||
                (s.id.startsWith('EP10_TOWER_ACT03_') && s.entryTarot === 'TOWER') ||
                s.id.startsWith('EP10_' + s.entryTarot + '_ACT04_') ||
                s.id.startsWith('EP10_' + s.entryTarot + '_ACT05_'))) ||
            (chapter.id === 'EP11' &&
              s.id.startsWith('EP11_' + s.entryTarot + '_') &&
              s.availableWhen &&
              ('all' in s.availableWhen ? s.availableWhen.all : [s.availableWhen]).some(
                (condition) =>
                  'path' in condition &&
                  permittedEntry(condition) &&
                  (s.entryTarot === 'TOWER'
                    ? condition.path === 'flags.TOWER_SUBROUTE'
                    : condition.path === 'politicalRoute' &&
                      condition.value === (s.entryTarot === 'STAR' ? 'SACRED' : 'WORLD'))
              ))) &&
          (!s.entryClearSnapshot ||
            (chapter.id === 'EP10' &&
              ((s.id.startsWith('EP10_STAR_ACT03_') &&
                s.entryClearSnapshot.flag === 'EP10_STAR_ACT03_F_SNAPSHOT' &&
                s.entryClearSnapshot.character === 'finley') ||
                (s.id.startsWith('EP10_TOWER_ACT04_') &&
                  s.entryClearSnapshot.flag === 'EP10_TOWER_ACT04_T_SNAPSHOT' &&
                  s.entryClearSnapshot.character === 'tamara') ||
                (s.id.startsWith('EP10_STAR_ACT05_') &&
                  s.entryClearSnapshot.flag === 'EP10_STAR_ACT05_A_SNAPSHOT' &&
                  s.entryClearSnapshot.character === 'alinda')))) &&
          (!s.entryClearSnapshots ||
            (chapter.id === 'EP10' &&
              s.id.startsWith('EP10_STAR_ACT04_') &&
              s.entryClearSnapshots.every(
                (x) =>
                  x.flag ===
                  'EP10_STAR_ACT04_' +
                    { alinda: 'A', finley: 'F', tamara: 'T', shalia: 'S' }[x.character] +
                    '_SNAPSHOT'
              ))) &&
          (s.entryFlagSettlements ?? []).every(
            (p) =>
              p.effects.every(ownWrite) &&
              (ownCondition(p.when) ||
                // A prior contact is presentation-only on Star ACT05, never a
                // new Nils eligibility or graph edge. Targeted tests cover both contacts.
                (s.id.startsWith('EP10_STAR_ACT05_') &&
                  p.effects.every((e) => e.key === 'EP10_STAR_ACT05_INTERMEDIARY_SNAPSHOT') &&
                  'all' in p.when &&
                  p.when.all.every(
                    (c) =>
                      ownCondition(c) ||
                      ('path' in c &&
                        c.path === 'historicalFlags.EP09_S4_NILS_INTERMEDIARY' &&
                        c.op === 'eq' &&
                        ['SHALIA', 'TAMARA'].includes(String(c.value)))
                  )))
          ) &&
          Object.keys(s.completionFlags ?? {}).every(ownFlag) &&
          (!s.completionEffects || onceWrite(s.completionEffects)) &&
          (s.settlements ?? []).every(onceWrite) &&
          ownCondition(s.conditionalNext?.when) &&
          ownCondition(s.nextWhen) &&
          local(s.conditionalNext?.next) &&
          (s.completion?.nextChapterId !== chapter.id ||
            (s.completion?.nextVariants ?? []).every(
              (v) => ownCondition(v.when) && local(v.next)
            )) &&
          ownCondition(s.imageWhen) &&
          (s.cgWhen ?? []).every((p) => ownCondition(p.when)) &&
          ownCondition(s.availableWhen) &&
          s.segments.every(
            (p) =>
              ownCondition(p.when) ||
              (chapter.id === 'EP10' &&
                s.id.startsWith('EP10_TOWER_') &&
                !!p.when &&
                isTamaraTextCondition(p.when)) ||
              (chapter.id === 'EP10' &&
                s.id.startsWith('EP10_STAR_ACT02_') &&
                !!p.when &&
                isStarAdvisoryCondition(p.when)) ||
              (chapter.id === 'EP10' &&
                s.id.startsWith('EP10_STAR_ACT03_') &&
                !!p.when &&
                isStarAct03TextCondition(p.when)) ||
              (chapter.id === 'EP11' &&
                /^EP11_STAR_ACT0[345]_/.test(s.id) &&
                !!p.when &&
                isEp11StarTextCondition(p.when))
          ) &&
          local(s.next) &&
          (local(s.completion?.nextSceneId) ||
            (s.completion?.scope === 'CHAPTER' &&
              story.scenes[s.completion.nextSceneId!]?.chapter === s.completion.nextChapterId)) &&
          (s.kind !== 'end' ||
            s.completion?.scope === 'ACT' ||
            s.completion?.scope === 'CHAPTER' ||
            s.specialEnding === 'ARCANA_13') &&
          s.choices.every(
            (c) =>
              c.effects.every((e) => e.type === 'points' || e.type === 'unrest' || ownWrite(e)) &&
              (c.survivalEffects ?? []).every(
                (e) =>
                  ownWrite(e) ||
                  (chapter.id === 'EP10' &&
                    s.id === 'EP10_STAR_ACT03_SC03B' &&
                    c.id === 'A' &&
                    e.key === 'FINLEY_SECRETARY_SEAL' &&
                    e.value === true)
              ) &&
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
  // The sealed EP12 performances are explored with their EP11 source. They
  // have no independent entry, effects, choices, or edges to other chapters.
  const epilogueChapter = story.manifest.chapters.find((c) => c.id === 'EP12');
  const epilogueScenes = Object.values(story.scenes).filter((s) => s.chapter === 'EP12');
  const terminalEpilogues =
    epilogueChapter?.branchOnly &&
    !epilogueChapter.entryEffects &&
    epilogueScenes.length > 0 &&
    epilogueScenes.every(
      (s) =>
        !s.completion &&
        !s.completionEffects &&
        !s.choices.length &&
        !s.settlements?.length &&
        !s.entryFlagSettlements?.length &&
        !s.completionFlags &&
        !s.entryClearSnapshot &&
        !s.entryClearSnapshots?.length &&
        !s.randomActId &&
        !s.conditionalNext &&
        (!s.next || story.scenes[s.next]?.chapter === 'EP12')
    );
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
          !(
            terminalEpilogues &&
            s.endingV46TowerOutcome &&
            s.completion.nextChapterId === 'EP12'
          ) &&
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
      s.completion?.alternateNext?.next,
      ...(s.completion?.nextVariants ?? []).map((v) => v.next),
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
  const incoming = Object.values(story.scenes).filter(
    (s) => s.completion?.nextChapterId === chapter
  );
  return independentEntryScenes(story, chapter).flatMap((scene) => {
    const condition = scene.availableWhen;
    const states = [];
    const routes: Array<'NONE' | 'SACRED' | 'WORLD'> = condition
      ? 'path' in condition && condition.path === 'politicalRoute'
        ? [condition.value as 'SACRED' | 'WORLD']
        : ['SACRED', 'WORLD']
      : ['NONE', 'SACRED', 'WORLD'];
    for (const entryRoute of routes)
      for (let points = 0; points <= budget; points++)
        for (let unrest = 0; unrest <= 100; unrest++)
          for (const flags of inputs)
            for (const clear of clearValues)
              for (const finley of chapter === 'EP10' ? [0, 1] : [undefined])
                for (const alinda of chapter === 'EP10' && scene.id.startsWith('EP10_TOWER_')
                  ? [0, 1, 2, 3, 4, 5, 6, 7]
                  : [undefined])
                  for (const tamara of chapter === 'EP10' && scene.id.startsWith('EP10_TOWER_')
                    ? [0, 1]
                    : [undefined]) {
                    const state = initialState({
                      ...story,
                      manifest: { ...story.manifest, start: scene.id },
                    });
                    state.politicalRoute = entryRoute;
                    state.campaign!.politicalRoute = entryRoute;
                    if (chapter === 'EP11' && scene.entryTarot)
                      state.tarotRoute = state.campaign!.tarotRoute = scene.entryTarot;
                    state.campaign!.politicalPoints = points;
                    state.campaign!.unrest = unrest;
                    Object.assign(state.flags, flags);
                    if (clearInput && clear !== undefined) state.clear[clearInput] = clear;
                    if (finley !== undefined) state.clear.finley = finley;
                    if (alinda !== undefined) state.clear.alinda = alinda;
                    if (tamara !== undefined) state.clear.tamara = tamara;
                    if (parent) state.readChapters.push(parent);
                    if (
                      !chapterEntryAllowed(story, state, chapter) ||
                      (condition && !evaluate(state, condition))
                    )
                      continue;
                    if (chapter === 'EP10') {
                      const matching = incoming.find(
                        (from) =>
                          from.completion?.nextChapterId === chapter &&
                          (!from.availableWhen || evaluate(state, from.availableWhen)) &&
                          completionTarget(story, { ...state, currentSceneId: from.id }) ===
                            scene.id
                      );
                      if (!matching) continue;
                    }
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
    const towerEntry = target.chapter === 'EP11' && target.entryTarot === 'TOWER';
    const route = towerEntry
      ? 'NONE'
      : ['EP10', 'EP_INTERLUDE_EAST_ALARM'].includes(end.nextChapterId)
        ? /_W(?:_|$)/.test(from.id)
          ? 'WORLD'
          : 'SACRED'
        : condition && 'value' in condition
          ? condition.value
          : 'NONE';
    if (!['SACRED', 'WORLD', 'NONE'].includes(String(route)))
      throw Error('Unsupported independent entry');
    // Use both known arrival records for the airship, which offers two destinations.
    const towerFlags: GameState['flags'][] =
      end.nextVariants?.length && towerEntry
        ? ['KABAGANDE', 'KALADIN_DROG'].map((value) => ({
            EP10_TOWER_ACT04_ESCAPE_DEST: value,
          }))
        : [{}];
    const entryCases = towerEntry
      ? (['SACRED', 'WORLD'] as const).flatMap((origin) =>
          towerFlags.map((flags) => ({ origin, flags }))
        )
      : (target.chapter === 'EP11' ? [{}] : flagInputStates(end.nextChapterId)).map((flags) => ({
          origin: route as GameState['politicalRoute'],
          flags,
        }));
    const entry = story.manifest.chapters.find((c) => c.id === end.nextChapterId);
    const interlude = entry?.interludeAfter;
    for (let unrest = 0; unrest <= 100; unrest++) {
      const cost = interlude ? 0 : openingCost(story.plan!, end.nextChapterId, unrest);
      if (cost === null) {
        errors.push(`Unresolved independent entry fee: ${from.id}`);
        continue;
      }
      for (const { origin, flags: entryFlags } of entryCases)
        for (const shalia of ['EP10', 'EP_INTERLUDE_EAST_ALARM'].includes(end.nextChapterId)
          ? [0, 1]
          : [undefined])
          for (const points of new Set([0, Math.max(0, cost - 1), cost, cost + 1, 50])) {
            const state = initialState({
              ...story,
              manifest: { ...story.manifest, start: from.id },
            });
            state.politicalRoute = origin;
            Object.assign(state.flags, entryFlags);
            if (shalia !== undefined) state.clear.shalia = shalia;
            if (
              end.nextChapterId === 'EP10' &&
              from.availableWhen &&
              !evaluate(state, from.availableWhen)
            )
              continue;
            state.campaign!.politicalRoute = state.politicalRoute;
            if (end.nextChapterId === 'EP11' && from.entryTarot)
              state.tarotRoute = state.campaign!.tarotRoute = from.entryTarot;
            state.campaign!.politicalPoints = points;
            state.campaign!.unrest = unrest;
            state.currentSegmentIndex = visibleSegments(story, state).length - 1;
            const read = markRead(story, state);
            const destination = completionTarget(story, read);
            if (!destination) continue;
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
                next.currentSceneId !== (depleted ? exhaustion!.scene : destination) ||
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
      .flatMap((s) => [
        s.completion?.nextSceneId,
        s.completion?.alternateNext?.next,
        ...(s.completion?.nextVariants ?? []).map((v) => v.next),
      ])
  );
  return Object.values(story.scenes).filter((s) => s.chapter === chapter && incoming.has(s.id));
}
