import { type Condition, type Story } from './schema';
import { validatePlan } from './campaign-schema';
export function validateStory(story: Story) {
  const errors: string[] = story.plan ? validatePlan(story.plan) : [],
    warnings: string[] = [],
    ids = new Set<string>(),
    assets = new Map(story.assets.map((a) => [a.id, a]));
  if (assets.size !== story.assets.length) errors.push('Duplicate asset ID');
  const ref = (id: string | undefined, kind: string) => {
    if (id && (!assets.has(id) || !kind.split('|').includes(assets.get(id)!.type)))
      errors.push(`Unknown/wrong-type ${kind}: ${id}`);
  };
  const check = (c: Condition, where: string) => {
    if ('all' in c) return c.all.forEach((x) => check(x, where));
    if ('any' in c) return c.any.forEach((x) => check(x, where));
    if ('not' in c) return check(c.not, where);
    const flagPath = /^(?:flags|historicalFlags)\.(.+)$/.exec(c.path);
    const flag = flagPath ? story.manifest.flags[flagPath[1]] : undefined;
    if (flagPath && !flag) errors.push(`${where}: undeclared flag ${c.path}`);
    const type = flag ? typeof flag.initial : c.path.includes('Route') ? 'string' : 'number';
    if (c.op !== 'exists' && typeof c.value !== type)
      errors.push(`${where}: condition type mismatch ${c.path}`);
    if (['gt', 'gte', 'lt', 'lte'].includes(c.op) && type !== 'number')
      errors.push(`${where}: numeric comparison required`);
    if (
      c.path === 'politicalRoute' &&
      c.value !== undefined &&
      !['NONE', 'SACRED', 'WORLD'].includes(String(c.value))
    )
      errors.push(`${where}: invalid political route`);
    if (
      c.path === 'tarotRoute' &&
      c.value !== undefined &&
      !['NONE', 'STAR', 'CHARIOT', 'TOWER'].includes(String(c.value))
    )
      errors.push(`${where}: invalid tarot route`);
  };
  for (const chapter of story.manifest.chapters) {
    if (
      chapter.entryAfter &&
      !story.manifest.chapters.some(
        (source) => source.id === chapter.entryAfter && source.id !== chapter.id
      )
    )
      errors.push(chapter.id + ': missing chapter prerequisite');
    if (chapter.entryWhen) check(chapter.entryWhen, chapter.id);
    if (chapter.readingEntryWhen) check(chapter.readingEntryWhen, chapter.id);
    if (chapter.entryEffects) {
      check(chapter.entryEffects.when, chapter.id);
      for (const effect of chapter.entryEffects.effects)
        if (
          effect.type === 'flag' &&
          (!story.manifest.flags[effect.key] ||
            typeof story.manifest.flags[effect.key].initial !== typeof effect.value)
        )
          errors.push(chapter.id + ': invalid chapter entry effect');
    }
    if (
      chapter.interludeAfter &&
      !story.plan?.chapters.some((parent) => parent.id === chapter.interludeAfter)
    )
      errors.push(chapter.id + ': interlude requires a campaign chapter');
  }
  for (const scene of Object.values(story.scenes)) {
    for (const item of [
      ...(scene.settlements ?? []),
      ...(scene.entryFlagSettlements ?? []),
      ...scene.choices.flatMap((c) => c.previewEffects ?? []),
    ]) {
      check(item.when, scene.id);
      for (const e of item.effects)
        if (
          e.type === 'flag' &&
          (!story.manifest.flags[e.key] ||
            typeof story.manifest.flags[e.key].initial !== typeof e.value)
        )
          errors.push(`${scene.id}: invalid settlement/preview flag ${e.key}`);
    }
    for (const item of scene.cgWhen ?? []) {
      check(item.when, scene.id);
      ref(item.cg, 'cg|background');
    }
    if (scene.availableWhen) check(scene.availableWhen, scene.id);
    if (scene.nextWhen) check(scene.nextWhen, scene.id);
    for (const snapshot of [
      ...(scene.entryClearSnapshot ? [scene.entryClearSnapshot] : []),
      ...(scene.entryClearSnapshots ?? []),
    ])
      if (story.manifest.flags[snapshot.flag]?.initial !== -1)
        errors.push(scene.id + ': entry CLEAR snapshot requires a declared -1 sentinel');
    if (scene.conditionalNext) {
      check(scene.conditionalNext.when, scene.id);
      if (!story.scenes[scene.conditionalNext.next])
        errors.push(`${scene.id}: missing conditional next`);
    }
    if (scene.completionEffects) {
      check(scene.completionEffects.when, scene.id);
      for (const e of scene.completionEffects.effects) {
        if (
          e.type === 'flag' &&
          (!story.manifest.flags[e.key] ||
            typeof story.manifest.flags[e.key].initial !== typeof e.value)
        )
          errors.push(`${scene.id}: invalid completion effect flag ${e.key}`);
      }
    }
    if (scene.choiceMode === 'DIALOGUE_FLAVOR') {
      const seen = new Set<string>();
      const returns = (id: string): boolean => {
        if (id === scene.id) return true;
        if (seen.has(id) || !story.scenes[id]) return false;
        seen.add(id);
        const target = story.scenes[id];
        return [
          target.next,
          target.completion?.nextSceneId,
          target.completion?.alternateNext?.next,
          ...(target.completion?.nextVariants ?? []).map((v) => v.next),
          ...target.choices.map((c) => c.next),
        ].some((next) => !!next && returns(next));
      };
      if (scene.choices.some((c) => returns(c.next)))
        errors.push(`${scene.id}: flavor choices must not be revisited by story flow`);
    }
    for (const [key, value] of Object.entries(scene.completionFlags ?? {}))
      if (!story.manifest.flags[key] || typeof story.manifest.flags[key].initial !== typeof value)
        errors.push(`${scene.id}: invalid completion flag ${key}`);
    if (
      story.plan &&
      (scene.status === 'CANON' || scene.status === 'DRAFT') &&
      !scene.planNodeId &&
      !story.manifest.chapters.some(
        (c) => c.id === scene.chapter && (c.libraryOnly || c.interludeAfter)
      )
    )
      errors.push(`${scene.id}: Canon scene requires a planning node`);
    if (scene.planNodeId) {
      const chapter = story.plan?.chapters.find((c) => c.id === scene.chapter);
      const act = chapter?.acts.find((a) => a.id === scene.planNodeId);
      if (!act) errors.push(`${scene.id}: unknown planning node ${scene.planNodeId}`);
      else {
        if (
          scene.act !== `ACT${String(act.number).padStart(2, '0')}` &&
          !(
            scene.interlude &&
            act.number === chapter!.acts.length &&
            scene.act === `ACT${String(act.number + 1).padStart(2, '0')}`
          )
        )
          errors.push(`${scene.id}: planning act mismatch`);
        if (
          scene.kind === 'choice' &&
          act.decision === 'NONE' &&
          !scene.planDecisionOverride &&
          (scene.choiceMode !== 'DIALOGUE_FLAVOR' || scene.choices.some((c) => c.effects.length))
        )
          errors.push(`${scene.id}: opening/result plan node forbids effective choices`);
        if (
          scene.planDecisionOverride &&
          (scene.chapter === 'PROLOGUE' ||
            scene.chapter === 'EP12' ||
            scene.planDecisionOverride.source !== scene.source)
        )
          errors.push(`${scene.id}: invalid authored decision override`);
      }
    }
    const local = new Set<string>();
    for (const s of scene.segments) {
      if (local.has(s.id)) errors.push(`${scene.id}: duplicate segment ${s.id}`);
      local.add(s.id);
      if (s.when) check(s.when, scene.id);
      ref(s.cg, 'cg|background');
      ref(s.sfx, 'sfx');
      if (s.speaker && !story.characters[s.speaker]) errors.push(`Unknown speaker ${s.speaker}`);
    }
    if (!scene.segments.some((s) => !s.when))
      errors.push(`${scene.id}: must contain an unconditional segment for save position safety`);
    if (!story.characters[scene.pov]) errors.push(`Unknown POV ${scene.pov}`);
    for (const p of scene.cast) if (!story.characters[p]) errors.push(`Unknown cast ${p}`);
    ref(scene.cg, 'cg|background');
    ref(scene.bgm, 'bgm');
    if (scene.imageWhen) check(scene.imageWhen, scene.id);
    if (scene.next && !story.scenes[scene.next])
      errors.push(`${scene.id}: missing target ${scene.next}`);
    if (
      scene.completion &&
      !story.manifest.chapters.some((c) => c.id === scene.completion!.nextChapterId)
    )
      errors.push(`${scene.id}: missing next chapter`);
    if (scene.completion?.nextSceneId) {
      const target = story.scenes[scene.completion.nextSceneId];
      if (
        !target ||
        target.chapter !== scene.completion?.nextChapterId ||
        (target.status === 'DEMO_ONLY') !== (scene.status === 'DEMO_ONLY')
      )
        errors.push(`${scene.id}: invalid completion target`);
    }
    for (const alternative of [
      ...(scene.completion?.alternateNext ? [scene.completion.alternateNext] : []),
      ...(scene.completion?.nextVariants ?? []),
    ]) {
      check(alternative.when, scene.id);
      const target = story.scenes[alternative.next];
      if (
        !scene.completion?.nextSceneId ||
        !target ||
        target.chapter !== scene.completion?.nextChapterId ||
        (target.status === 'DEMO_ONLY') !== (scene.status === 'DEMO_ONLY')
      )
        errors.push(`${scene.id}: invalid alternate completion target`);
    }
    const choices = new Set<string>();
    for (const c of scene.choices) {
      if (choices.has(c.id)) errors.push(`${scene.id}: duplicate choice ${c.id}`);
      choices.add(c.id);
      if (!story.scenes[c.next]) errors.push(`${scene.id}: missing choice target ${c.next}`);
      if (c.when) check(c.when, scene.id);
      if (
        c.pointCostPolicy &&
        (!story.manifest.resourceExhaustionEnding ||
          c.previewEffects?.length ||
          !c.effects.some((e) => e.type === 'points' && e.delta < 0))
      )
        errors.push(
          `${scene.id}: exhaustion choice requires a negative settlement and the global ending policy`
        );
      for (const e of [...c.effects, ...(c.survivalEffects ?? [])])
        if (
          e.type === 'flag' &&
          (!story.manifest.flags[e.key] ||
            typeof story.manifest.flags[e.key].initial !== typeof e.value)
        )
          errors.push(`${scene.id}: invalid effect flag ${e.key}`);
    }
    if (scene.kind === 'choice' && !scene.choices.some((c) => !c.when)) {
      const availability = scene.availableWhen;
      // A choice is guaranteed if each declared entry condition also enables an answer.
      const covered =
        availability &&
        'any' in availability &&
        availability.any.every((when) =>
          scene.choices.some((c) => JSON.stringify(c.when) === JSON.stringify(when))
        );
      if (!covered) errors.push(`${scene.id}: requires unconditional fallback choice`);
    }
    if (scene.status === 'DEMO_ONLY' && scene.chapter !== 'DEMO')
      errors.push(`${scene.id}: demo may not be assigned to a Canon chapter`);
    for (const target of [
      scene.next,
      scene.conditionalNext?.next,
      ...scene.choices.map((c) => c.next),
    ].filter(Boolean) as string[])
      if (
        story.scenes[target] &&
        (story.scenes[target].status === 'DEMO_ONLY') !== (scene.status === 'DEMO_ONLY')
      )
        errors.push(`${scene.id}: cross-boundary DEMO/Canon link`);
  }
  const randomIds = new Set<string>();
  for (const e of story.manifest.randomActs ?? []) {
    if (randomIds.has(e.id)) errors.push('Duplicate random event ' + e.id);
    randomIds.add(e.id);
    if (
      story.scenes[e.entry]?.randomActId !== e.id ||
      story.scenes[e.end]?.randomActId !== e.id ||
      !story.scenes[e.end]?.randomActEnd
    )
      errors.push('Invalid random event entry/end ' + e.id);
    for (const anchor of e.anchors) {
      const origin = story.scenes[anchor];
      const target =
        origin?.next ??
        (origin?.completion?.scope === 'ACT' ? origin.completion.nextSceneId : undefined);
      const next = target ? story.scenes[target] : undefined;
      if (!origin || !/^EP0[4-9]$/.test(origin.chapter) || !next || next.chapter !== origin.chapter)
        errors.push('Invalid contextual anchor ' + e.id + ' ' + anchor);
    }
    if (
      e.choices.some((k) => !story.manifest.flags[k]) ||
      new Set(e.outcomes.map((x) => x.first + ':' + x.second)).size !== 9
    )
      errors.push('Invalid random event decision matrix ' + e.id);
  }
  const politicalIds = new Set<string>();
  for (const event of story.manifest.politicalEvents ?? []) {
    const entry = story.scenes[event.entry];
    const decision = story.scenes[event.decision];
    const resultScenes = decision?.choices.map((choice) => story.scenes[choice.next]) ?? [];
    if (politicalIds.has(event.id)) errors.push('Duplicate political event ' + event.id);
    politicalIds.add(event.id);
    if (
      event.firstChapter > event.lastChapter ||
      !!event.crisis !== (event.id === 'RPE10') ||
      entry?.politicalEventId !== event.id ||
      entry.kind !== 'narrative' ||
      entry.next !== event.decision ||
      decision?.politicalEventId !== event.id ||
      decision.kind !== 'choice' ||
      resultScenes.length !== 3 ||
      new Set(resultScenes.map((scene) => scene?.id)).size !== 3 ||
      resultScenes.some((scene) => scene?.politicalEventId !== event.id || scene.kind !== 'end') ||
      decision.choices.some((choice) =>
        choice.effects.some(
          (effect) => effect.type !== 'points' && (effect.type !== 'unrest' || !effect.clamp)
        )
      ) ||
      !decision.choices.some((choice) =>
        choice.effects.every((effect) => effect.type !== 'points' || effect.delta >= 0)
      )
    )
      errors.push('Invalid political event flow ' + event.id);
  }
  const priorities = new Set<number>();
  for (const r of story.endings) {
    if (ids.has(r.id) || priorities.has(r.priority))
      errors.push(`Duplicate ending ID/priority ${r.id}`);
    ids.add(r.id);
    priorities.add(r.priority);
    if (r.when) check(r.when, r.id);
    if (r.status === 'APPROVED' && !r.when) errors.push(`${r.id}: approved rule needs a condition`);
    if (r.status !== 'DEMO_ONLY' && r.status !== 'APPROVED')
      warnings.push(`${r.id}: ${r.status} — Canon draft, no production award`);
  }
  if (!story.scenes[story.manifest.start]) errors.push('Missing start scene');
  const exhaustion = story.manifest.resourceExhaustionEnding;
  if (exhaustion) {
    const scene = story.scenes[exhaustion.scene],
      rule = story.endings.find((r) => r.id === exhaustion.ending);
    if (
      !scene ||
      scene.specialEnding !== exhaustion.ending ||
      scene.kind !== 'end' ||
      scene.cg ||
      scene.bgm ||
      scene.segments.some((s) => s.visual !== 'BLACK')
    )
      errors.push('Invalid resource-exhaustion scene');
    if (
      (exhaustion.ending !== 'GAME_OVER' && (!rule || rule.status !== 'APPROVED')) ||
      !story.manifest.flags[exhaustion.flag] ||
      story.manifest.flags[exhaustion.flag].initial !== false
    )
      errors.push('Invalid resource-exhaustion rule');
  }
  const chapters = new Set<string>();
  for (const c of story.manifest.chapters) {
    if (chapters.has(c.id)) errors.push(`Duplicate chapter ${c.id}`);
    chapters.add(c.id);
    if (c.status === 'NOT_YET_AVAILABLE' && (c.file || c.entry))
      errors.push(`${c.id}: unavailable chapter may not load content`);
    if (c.branchOnly && (!c.file || c.entry))
      errors.push(`${c.id}: branch-only chapter requires content without a universal entry`);
    if (c.file && !c.libraryOnly && !c.branchOnly && !story.scenes[c.entry ?? ''])
      errors.push(`${c.id}: missing chapter entry`);
    if (c.entry && story.scenes[c.entry]?.chapter !== c.id)
      errors.push(`${c.id}: entry chapter mismatch`);
  }
  for (const s of Object.values(story.scenes))
    if (!chapters.has(s.chapter)) errors.push(`${s.id}: undeclared chapter ${s.chapter}`);
  for (const [old, to] of Object.entries(story.manifest.migrations))
    if (!story.scenes[to]) errors.push(`Invalid migration ${old} -> ${to}`);
  const reached = new Set<string>();
  const visit = (id: string) => {
    if (reached.has(id) || !story.scenes[id]) return;
    reached.add(id);
    const s = story.scenes[id];
    if (s.next) visit(s.next);
    if (s.conditionalNext) visit(s.conditionalNext.next);
    if (s.completion?.nextSceneId) visit(s.completion.nextSceneId);
    if (s.completion?.alternateNext) visit(s.completion.alternateNext.next);
    for (const v of s.completion?.nextVariants ?? []) visit(v.next);
    s.choices.forEach((c) => visit(c.next));
  };
  story.manifest.chapters.forEach((c) => {
    if (c.entry) visit(c.entry);
  });
  if (story.manifest.resourceExhaustionEnding) visit(story.manifest.resourceExhaustionEnding.scene);
  for (const e of story.manifest.randomActs ?? []) visit(e.entry);
  for (const e of story.manifest.politicalEvents ?? []) visit(e.entry);
  for (const id of Object.keys(story.scenes))
    if (!reached.has(id)) warnings.push(`Unreachable scene ${id}`);
  // Detect scenes with no structural path to an end. Conditional feasibility is checked separately by exploration.
  const canEnd = new Set(
    Object.values(story.scenes)
      .filter((s) => s.kind === 'end')
      .map((s) => s.id)
  );
  let changed = true;
  while (changed) {
    changed = false;
    for (const s of Object.values(story.scenes)) {
      if (
        !canEnd.has(s.id) &&
        [s.next, s.conditionalNext?.next, ...s.choices.map((c) => c.next)].some(
          (t) => t && canEnd.has(t)
        )
      ) {
        canEnd.add(s.id);
        changed = true;
      }
    }
  }
  for (const id of reached) if (!canEnd.has(id)) errors.push(`${id}: no path to end`);
  return { errors, warnings, scenes: Object.keys(story.scenes).length };
}
